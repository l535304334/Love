const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()

const ALLOWED_COLLECTIONS = ['memos', 'photos', 'anniversaries', 'wishes', 'pickup_reminders', 'together_records']

exports.main = async (event, context) => {
  const { action, collection, id, data } = event
  const openId = cloud.getWXContext().OPENID
  if (!openId) return { code: 1001, message: '未登录' }
  if (!action || !collection) return { code: 1001, message: '缺少必要参数' }
  if (!ALLOWED_COLLECTIONS.includes(collection)) return { code: 1002, message: '不允许的集合' }

  try {
    const userRes = await db.collection('users').where({ openId }).limit(1).get()
    if (!userRes.data.length) return { code: 2001, message: '用户不存在' }
    const user = userRes.data[0]
    if (!user.pairId) return { code: 2002, message: '尚未配对' }

    // ── add: 创建新记录（无需 id，服务端注入 pairId/openId/createdBy）──
    if (action === 'add') {
      if (!data || typeof data !== 'object') return { code: 1001, message: '缺少数据' }
      const ADD_ALLOWED_FIELDS = {
        photos: ['note', 'fileID'],
        wishes: ['title', 'description'],
        anniversaries: ['name', 'date', 'type'],
        together_records: ['type', 'content'],
        memos: ['title', 'description', 'remindAt'],
        pickup_reminders: ['type', 'address', 'pickupTime', 'itemContent', 'warmTip', 'description'],
      }
      const allowed = ADD_ALLOWED_FIELDS[collection] || []
      const safeData = { pairId: user.pairId, _openid: openId, createdBy: user._id, createdAt: db.serverDate() }
      for (const key of Object.keys(data)) {
        if (allowed.includes(key)) {
          safeData[key] = data[key]
        }
      }
      // 特定集合的默认值
      if (collection === 'memos') { safeData.done = false; safeData.deletedBy = []; safeData.creatorId = user._id }
      if (collection === 'photos') { safeData.createdBy = user._id }
      if (collection === 'pickup_reminders') { safeData.status = 'pending'; safeData.deletedBy = []; safeData.creatorId = user._id }
      if (collection === 'wishes') { safeData.status = 'pending'; safeData.donePhoto = ''; safeData.createdAt = db.serverDate() }
      if (collection === 'anniversaries') { safeData.createdBy = user._id; safeData.createdAt = db.serverDate() }
      if (collection === 'together_records') { safeData.createdBy = user._id; safeData.createdAt = db.serverDate() }

      const result = await db.collection(collection).add({ data: safeData })
      return { code: 0, message: '创建成功', data: { _id: result._id } }
    }

    // 以下操作需要 id
    if (!id) return { code: 1001, message: '缺少 id 参数' }

    const recordRes = await db.collection(collection).doc(id).get()
    const record = recordRes.data
    if (!record) return { code: 3001, message: '记录不存在' }
    if (record.pairId !== user.pairId) return { code: 3002, message: '无权访问该记录' }

    if (action === 'get') {
      return { code: 0, message: 'success', data: record }
    }

    if (action === 'delete') {
      if (record.createdBy && record.createdBy !== user._id) {
        return { code: 3002, message: '只能删除自己创建的记录' }
      }
      await db.collection(collection).doc(id).remove()
      if (collection === 'photos' && record.fileID) {
        try { await cloud.deleteFile({ fileList: [record.fileID] }) } catch (e) {}
      }
      return { code: 0, message: '已删除' }
    }

    if (action === 'update') {
      if (!data || typeof data !== 'object') return { code: 1001, message: '缺少更新数据' }
      const ALLOWED_FIELDS = {
        memos: ['title', 'description', 'remindAt', 'done', 'deletedBy'],
        photos: ['note'],
        anniversaries: ['name', 'date', 'type'],
        wishes: ['title', 'description', 'status', 'donePhoto'],
        pickup_reminders: ['type', 'address', 'pickupTime', 'itemContent', 'warmTip', 'description', 'status', 'deletedBy'],
        together_records: ['type', 'content'],
      }
      const allowed = ALLOWED_FIELDS[collection] || []
      const safeData = {}
      for (const key of Object.keys(data)) {
        if (allowed.includes(key)) {
          safeData[key] = data[key]
        }
      }
      if (Object.keys(safeData).length === 0) return { code: 1001, message: '没有可更新的字段' }
      await db.collection(collection).doc(id).update({ data: safeData })
      return { code: 0, message: '已更新' }
    }

    return { code: 1003, message: '不支持的操作' }
  } catch (err) {
    console.error(`[manageRecord] ${action} ${collection} 失败:`, err)
    return { code: 5000, message: '操作失败，请稍后重试' }
  }
}
