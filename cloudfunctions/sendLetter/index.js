const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()
const lettersCollection = db.collection('letters')
const pairsCollection = db.collection('pairs')
const usersCollection = db.collection('users')

/**
 * 发送书信
 * 入参: { pairId, format, title, content, scheduledAt? }  (senderId 从 openId 推导)
 * 出参: { code: 0, data: { letterId } }
 * 流程: openId 校验 → 内容安全 → 写入 letters → 即时推送/定时不推送
 */
exports.main = async (event, context) => {
  const { pairId, format, title, content, scheduledAt } = event
  const wxContext = cloud.getWXContext()
  const openId = wxContext.OPENID

  if (!openId) {
    return { code: 1001, message: '未登录' }
  }
  if (!pairId || !content) {
    return { code: 1001, message: '缺少必要参数' }
  }
  if (!['letter', 'poem'].includes(format)) {
    return { code: 1002, message: '无效的书信格式' }
  }
  if (content.length > 2000) {
    return { code: 1001, message: '书信不能超过2000字' }
  }

  // 定时时间校验：必须为未来时间
  let scheduledDate = null
  if (scheduledAt) {
    scheduledDate = new Date(scheduledAt)
    if (isNaN(scheduledDate.getTime())) {
      return { code: 1001, message: '定时时间格式错误' }
    }
    if (scheduledDate.getTime() <= Date.now()) {
      return { code: 1001, message: '定时发送时间必须晚于当前时间' }
    }
  }

  try {
    // 1. 通过 openId 查发送者，校验归属该 pair
    const senderQuery = await usersCollection.where({ openId }).limit(1).get()
    if (senderQuery.data.length === 0) {
      return { code: 1001, message: '用户不存在，请重新登录' }
    }
    const sender = senderQuery.data[0]
    if (sender.pairId !== pairId) {
      return { code: 1001, message: '无权操作该配对' }
    }

    // 2. 内容安全校验（仅 errCode 87014 阻断，其他异常放行）
    try {
      await cloud.openapi.security.msgSecCheck({ content })
      if (title) await cloud.openapi.security.msgSecCheck({ content: title })
    } catch (secErr) {
      if (secErr.errCode === 87014) {
        return { code: 3001, message: '内容包含敏感信息，请修改' }
      }
      console.warn('[sendLetter] msgSecCheck 跳过:', secErr.errMsg || secErr.message)
    }

    // 3. 写入 letters 集合
    const isScheduled = !!scheduledDate

    const result = await lettersCollection.add({
      data: {
        pairId,
        senderId: sender._id,
        _openid: openId,
        format,
        title: title || '',
        content,
        readBy: [sender._id],
        deletedBy: [],
        isScheduled,
        scheduledAt: isScheduled ? scheduledDate : null,
        deliveredAt: isScheduled ? null : db.serverDate(),
        createdAt: db.serverDate(),
      },
    })

    // 4. 即时发送才推送（定时由 scheduledTasks 触发时推送）
    if (!isScheduled) {
      await pushLetterToReceiver(pairId, sender._id, title, content)
    }

    return {
      code: 0,
      message: isScheduled ? '定时书信已设置' : '发送成功',
      data: { letterId: result._id },
    }
  } catch (err) {
    console.error('[sendLetter] 发送失败:', err)
    return { code: 5001, message: '发送失败' }
  }
}

/**
 * 推送书信通知给接收方
 * 失败静默降级，不阻断发送流程
 */
async function pushLetterToReceiver(pairId, senderId, title, content) {
  const templateId = process.env.TEMPLATE_ID_LETTER
  if (!templateId) {
    console.warn('[sendLetter] 未配置 TEMPLATE_ID_LETTER，跳过推送')
    return
  }

  try {
    const pairRes = await pairsCollection.doc(pairId).get()
    const pair = pairRes.data
    if (!pair) return

    const receiverId = pair.userA === senderId ? pair.userB : pair.userA
    if (!receiverId) return

    const receiverRes = await usersCollection.doc(receiverId).get()
    const receiver = receiverRes.data
    if (!receiver || !receiver.openId) return

    await cloud.openapi.subscribeMessage.send({
      touser: receiver.openId,
      templateId,
      page: 'pages/mailbox/index',
      data: {
        thing1: { value: (title || '无标题').slice(0, 20) },
        thing2: { value: content.slice(0, 20) },
      },
      miniprogramState: process.env.MINI_PROGRAM_STATE || 'formal',
    })
  } catch (pushErr) {
    console.warn('[sendLetter] 推送失败（不阻断发送）:', pushErr.errMsg || pushErr.message)
  }
}
