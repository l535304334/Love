const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()
const usersCollection = db.collection('users')
const pairsCollection = db.collection('pairs')

/**
 * 创建取件提醒（含内容安全校验）
 * 通过 openId 推导 userId 和 pairId，不信任前端传入
 * 创建后立即推送 PICKUP 订阅消息给对方（非创建者）
 * 入参: { type, address, pickupTime, itemContent, warmTip, description }
 *   - type: 取件类型（外卖/快递/其他）
 *   - address: 取件地址
 *   - pickupTime: 取件时间（YYYY-MM-DD HH:mm）
 *   - itemContent: 商品内容
 *   - warmTip: 温馨提示
 *   - description: 兼容旧版的简短描述
 */
exports.main = async (event, context) => {
  const { pickupId, type, address, pickupTime, itemContent, warmTip, description } = event
  const wxContext = cloud.getWXContext()
  const openId = wxContext.OPENID

  if (!openId) {
    return { code: 1001, message: '未登录' }
  }

  // 必填字段：address 或 description 至少一个
  if (!address && !description && !itemContent) {
    return { code: 1001, message: '请填写取件内容' }
  }

  try {
    // 通过 openId 查用户记录
    const userQuery = await usersCollection.where({ openId }).limit(1).get()
    if (userQuery.data.length === 0) {
      return { code: 1001, message: '用户不存在' }
    }
    const user = userQuery.data[0]
    if (!user.pairId) {
      return { code: 1002, message: '未配对' }
    }

    // 内容安全校验（仅 errCode 87014 阻断，其他异常放行）
    const textToCheck = [type, address, itemContent, warmTip, description].filter(Boolean).join(' ')
    try {
      await cloud.openapi.security.msgSecCheck({ content: textToCheck })
    } catch (secErr) {
      if (secErr.errCode === 87014) {
        return { code: 3001, message: '内容包含敏感信息，请修改' }
      }
      console.warn('[createPickup] msgSecCheck 跳过:', secErr.errMsg || secErr.message)
    }

    // 拼接描述（兼容旧版字段，优先使用新字段）
    const finalDesc = description || [itemContent, warmTip].filter(Boolean).join(' · ')

    // 编辑模式：更新已有取件提醒（不重新推送）
    if (pickupId) {
      const existingRes = await db.collection('pickup_reminders').doc(pickupId).get()
      const existing = existingRes.data
      if (!existing) {
        return { code: 5001, message: '取件提醒不存在' }
      }
      if (existing.pairId !== user.pairId) {
        return { code: 1002, message: '无权操作此取件提醒' }
      }

      await db.collection('pickup_reminders').doc(pickupId).update({
        data: {
          type: type || '其他',
          address: (address || '').trim(),
          pickupTime: pickupTime || null,
          itemContent: (itemContent || '').trim(),
          warmTip: (warmTip || '').trim(),
          description: finalDesc.trim(),
        },
      })

      return { code: 0, message: 'success', data: { pickupId } }
    }

    // 新建模式
    const result = await db.collection('pickup_reminders').add({
      data: {
        pairId: user.pairId,
        creatorId: user._id,
        _openid: openId,
        type: type || '其他',
        address: (address || '').trim(),
        pickupTime: pickupTime || null,
        itemContent: (itemContent || '').trim(),
        warmTip: (warmTip || '').trim(),
        description: finalDesc.trim(),
        status: 'pending',
        deletedBy: [],
        createdAt: db.serverDate(),
      },
    })

    // 推送 PICKUP 订阅消息给对方（非创建者）
    await pushPickupToPartner(user.pairId, user._id, type || '其他', finalDesc.trim())

    return { code: 0, message: 'success', data: { pickupId: result._id } }
  } catch (err) {
    console.error('[createPickup] 失败:', err)
    return { code: 5001, message: '创建失败' }
  }
}

/**
 * 推送取件提醒给对方（非创建者）
 * 失败静默降级，不阻断创建流程
 */
async function pushPickupToPartner(pairId, creatorId, type, description) {
  const templateId = process.env.TEMPLATE_ID_PICKUP
  if (!templateId) {
    console.warn('[createPickup] 未配置 TEMPLATE_ID_PICKUP，跳过推送')
    return
  }

  try {
    const pairRes = await pairsCollection.doc(pairId).get()
    const pair = pairRes.data
    if (!pair) return

    const receiverId = pair.userA === creatorId ? pair.userB : pair.userA
    if (!receiverId) return

    const receiverRes = await usersCollection.doc(receiverId).get()
    const receiver = receiverRes.data
    if (!receiver || !receiver.openId) return

    await cloud.openapi.subscribeMessage.send({
      touser: receiver.openId,
      templateId,
      page: 'pages/mailbox/index',
      data: {
        thing1: { value: `${type}待取`.slice(0, 20) },
        thing2: { value: (description || '请尽快取件').slice(0, 20) },
      },
      miniprogramState: process.env.MINI_PROGRAM_STATE || 'formal',
    })
  } catch (pushErr) {
    console.warn('[createPickup] 推送失败（不阻断创建）:', pushErr.errMsg || pushErr.message)
  }
}
