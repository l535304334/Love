const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()
const _ = db.command

/**
 * 消息状态更新（admin 权限，绕过 _openid 限制）
 *
 * 入参:
 *   { action: 'markRead', collection, messageId }   — 将当前用户加入 readBy
 *   { action: 'delete', collection, messageId }     — 将当前用户加入 deletedBy（per-user 软删除）
 *   { action: 'markAllRead', collection, pairId }   — 批量标记该 pair 下所有未读为已读
 *   { action: 'togglePickup', messageId }           — 切换取件提醒状态 pending/done
 *   { action: 'toggleMemo', messageId }             — 切换备忘录完成状态 done/undone
 *   { action: 'editNote', messageId, content }      — 编辑自己发送的留言内容
 *
 * collection 可选: 'notes' | 'letters' | 'pickup_reminders' | 'memos'
 *
 * 出参: { code: 0, message, data? }
 */
exports.main = async (event, context) => {
  const { action, collection, messageId, pairId } = event
  const wxContext = cloud.getWXContext()
  const openId = wxContext.OPENID

  if (!openId) return { code: 1001, message: '未登录' }

  // 允许的集合白名单
  const ALLOWED = ['notes', 'letters', 'pickup_reminders', 'memos']
  if (!ALLOWED.includes(collection) && action !== 'togglePickup' && action !== 'toggleMemo' && action !== 'editNote') {
    return { code: 1001, message: '无效的集合名' }
  }

  try {
    // 查当前用户
    const userQuery = await db.collection('users').where({ openId }).limit(1).get()
    if (userQuery.data.length === 0) {
      return { code: 1001, message: '用户不存在' }
    }
    const user = userQuery.data[0]
    const userId = user._id
    const userPairId = user.pairId

    if (action === 'markRead' || action === 'delete') {
      if (!messageId) return { code: 1001, message: '缺少 messageId' }
      // 校验该消息属于当前用户的 pair（防止跨 pair 越权）
      const docRes = await db.collection(collection).doc(messageId).get()
      const doc = docRes.data
      if (!doc || doc.pairId !== userPairId) {
        return { code: 1003, message: '无权操作此消息' }
      }
      const field = action === 'markRead' ? 'readBy' : 'deletedBy'
      await db.collection(collection).doc(messageId).update({
        data: { [field]: _.addToSet(userId) },
      })
      return { code: 0, message: action === 'markRead' ? '已标记已读' : '已删除' }
    }

    if (action === 'markAllRead') {
      if (!pairId) return { code: 1001, message: '缺少 pairId' }
      if (pairId !== userPairId) return { code: 1003, message: '无权操作' }
      // 分页循环标记所有未读
      let marked = 0
      while (true) {
        const unreadRes = await db.collection(collection).where({
          pairId,
          readBy: _.nin([userId]),
          deletedBy: _.nin([userId]),
        }).limit(100).get()
        if (unreadRes.data.length === 0) break
        const tasks = unreadRes.data.map((doc) =>
          db.collection(collection).doc(doc._id).update({
            data: { readBy: _.addToSet(userId) },
          }),
        )
        await Promise.all(tasks)
        marked += tasks.length
        if (unreadRes.data.length < 100) break
      }
      return { code: 0, message: `已标记 ${marked} 条为已读` }
    }

    if (action === 'togglePickup') {
      if (!messageId) return { code: 1001, message: '缺少 messageId' }
      const docRes = await db.collection('pickup_reminders').doc(messageId).get()
      const doc = docRes.data
      if (!doc || doc.pairId !== userPairId) {
        return { code: 1003, message: '无权操作' }
      }
      const newStatus = doc.status === 'done' ? 'pending' : 'done'
      await db.collection('pickup_reminders').doc(messageId).update({
        data: { status: newStatus, updatedAt: db.serverDate() },
      })
      return { code: 0, message: '已更新', data: { status: newStatus } }
    }

    if (action === 'toggleMemo') {
      if (!messageId) return { code: 1001, message: '缺少 messageId' }
      const docRes = await db.collection('memos').doc(messageId).get()
      const doc = docRes.data
      if (!doc || doc.pairId !== userPairId) {
        return { code: 1003, message: '无权操作' }
      }
      const newDone = !doc.done
      await db.collection('memos').doc(messageId).update({
        data: { done: newDone, updatedAt: db.serverDate() },
      })
      return { code: 0, message: '已更新', data: { done: newDone } }
    }

    if (action === 'editNote') {
      const { content: newContent } = event
      if (!messageId) return { code: 1001, message: '缺少 messageId' }
      if (!newContent || !newContent.trim()) return { code: 1001, message: '内容不能为空' }
      if (newContent.length > 500) return { code: 1001, message: '留言不能超过500字' }

      const docRes = await db.collection('notes').doc(messageId).get()
      const doc = docRes.data
      if (!doc || doc.pairId !== userPairId) {
        return { code: 1003, message: '无权操作' }
      }
      // 仅发送者可编辑自己的留言
      if (doc.senderId !== userId) {
        return { code: 1003, message: '只能编辑自己的留言' }
      }

      // 内容安全校验
      try {
        await cloud.openapi.security.msgSecCheck({ content: newContent })
      } catch (secErr) {
        if (secErr.errCode === 87014) {
          return { code: 3001, message: '内容包含敏感信息，请修改' }
        }
        console.warn('[updateMessage] editNote msgSecCheck 跳过:', secErr.errMsg || secErr.message)
      }

      await db.collection('notes').doc(messageId).update({
        data: { content: newContent.trim(), updatedAt: db.serverDate() },
      })
      return { code: 0, message: '已更新' }
    }

    return { code: 1001, message: '无效的 action 参数' }
  } catch (err) {
    console.error('[updateMessage] 操作失败:', err)
    return { code: 5001, message: '操作失败' }
  }
}
