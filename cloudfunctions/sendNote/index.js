const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()
const notesCollection = db.collection('notes')
const pairsCollection = db.collection('pairs')
const usersCollection = db.collection('users')

/**
 * 发送留言
 * 入参: { pairId, content }  (senderId 从 openId 推导，防伪造)
 * 出参: { code: 0, data: { noteId } }
 * 流程: openId 校验 → 内容安全 → 写入 notes → 推送接收方
 */
exports.main = async (event, context) => {
  const { pairId, content } = event
  const wxContext = cloud.getWXContext()
  const openId = wxContext.OPENID

  if (!openId) {
    return { code: 1001, message: '未登录' }
  }
  if (!pairId || !content) {
    return { code: 1001, message: '缺少必要参数' }
  }
  if (content.length > 500) {
    return { code: 1001, message: '留言不能超过500字' }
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
    } catch (secErr) {
      if (secErr.errCode === 87014) {
        return { code: 3001, message: '内容包含敏感信息，请修改' }
      }
      console.warn('[sendNote] msgSecCheck 跳过（非敏感内容错误）:', secErr.errMsg || secErr.message)
    }

    // 3. 写入 notes 集合
    // _openid 让发送方前端也能直查到自己的留言
    // readBy: 发送者自动加入（发送者已"阅"过自己写的内容，不计入自己的未读）
    // deletedBy: per-user 软删除数组
    const result = await notesCollection.add({
      data: {
        pairId,
        senderId: sender._id,
        _openid: sender.openId,
        content,
        readBy: [sender._id],
        deletedBy: [],
        createdAt: db.serverDate(),
      },
    })

    // 4. 推送订阅消息给接收方
    await pushNoteToReceiver(pairId, sender._id, content)

    return {
      code: 0,
      message: '发送成功',
      data: { noteId: result._id },
    }
  } catch (err) {
    console.error('[sendNote] 发送失败:', err)
    return { code: 5001, message: '发送失败' }
  }
}

/**
 * 推送留言通知给接收方
 * 失败静默降级，不阻断发送流程
 */
async function pushNoteToReceiver(pairId, senderId, content) {
  const templateId = process.env.TEMPLATE_ID_NOTE
  if (!templateId) {
    console.warn('[sendNote] 未配置 TEMPLATE_ID_NOTE，跳过推送')
    return
  }

  try {
    // 查 pair 获取接收方 userId
    const pairRes = await pairsCollection.doc(pairId).get()
    const pair = pairRes.data
    if (!pair) return

    const receiverId = pair.userA === senderId ? pair.userB : pair.userA
    if (!receiverId) return

    // 查接收方 openId
    const receiverRes = await usersCollection.doc(receiverId).get()
    const receiver = receiverRes.data
    if (!receiver || !receiver.openId) return

    await cloud.openapi.subscribeMessage.send({
      touser: receiver.openId,
      templateId,
      page: 'pages/mailbox/index',
      data: {
        thing1: { value: content.slice(0, 20) },
        thing2: { value: '收到一条新留言' },
      },
      miniprogramState: process.env.MINI_PROGRAM_STATE || 'formal',
    })
  } catch (pushErr) {
    console.warn('[sendNote] 推送失败（不阻断发送）:', pushErr.errMsg || pushErr.message)
  }
}
