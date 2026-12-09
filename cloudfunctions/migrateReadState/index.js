const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()
const _ = db.command

/**
 * 一次性迁移：为旧记录补全 readBy 和 deletedBy 字段
 *
 * 规则:
 *   notes / letters:
 *     - 无 readBy 字段 → readBy: [senderId]（若旧 isRead=true，则同时加入接收方，需查 pair）
 *     - 无 deletedBy 字段 → deletedBy: []
 *   pickup_reminders / memos:
 *     - 无 deletedBy 字段 → deletedBy: []
 *
 * 调用: { action: 'run' }
 * 出参: { code: 0, data: { migrated: { notes, letters, pickups, memos } } }
 */
exports.main = async (event, context) => {
  // 一次性维护函数：通过环境变量 ADMIN_SECRET 鉴权（MCP/定时器），或正常用户登录调用
  const wxContext = cloud.getWXContext()
  const openId = wxContext.OPENID
  const adminSecret = event.adminSecret

  if (!openId && (!adminSecret || adminSecret !== process.env.ADMIN_SECRET)) {
    return { code: 1001, message: '未登录或无权调用' }
  }

  const stats = { notes: 0, letters: 0, pickups: 0, memos: 0 }

  try {
    // 预加载所有 pairs，构建 userId → partnerId 映射
    const pairsRes = await db.collection('pairs').limit(100).get()
    const partnerMap = {}
    for (const pair of pairsRes.data) {
      if (pair.userA && pair.userB) {
        partnerMap[pair.userA] = pair.userB
        partnerMap[pair.userB] = pair.userA
      }
    }

    // ── notes 迁移 ──
    const oldNotes = await db.collection('notes')
      .where({ readBy: _.exists(false) })
      .limit(100)
      .get()
    for (const note of oldNotes.data) {
      const readBy = [note.senderId]
      // 旧 isRead=true 表示接收方已读，加入 partner
      if (note.isRead === true && partnerMap[note.senderId]) {
        readBy.push(partnerMap[note.senderId])
      }
      await db.collection('notes').doc(note._id).update({
        data: { readBy, deletedBy: [] },
      })
      stats.notes++
    }

    // ── letters 迁移 ──
    const oldLetters = await db.collection('letters')
      .where({ readBy: _.exists(false) })
      .limit(100)
      .get()
    for (const letter of oldLetters.data) {
      const readBy = [letter.senderId]
      if (letter.isRead === true && partnerMap[letter.senderId]) {
        readBy.push(partnerMap[letter.senderId])
      }
      await db.collection('letters').doc(letter._id).update({
        data: { readBy, deletedBy: [] },
      })
      stats.letters++
    }

    // ── pickup_reminders 迁移 ──
    const oldPickups = await db.collection('pickup_reminders')
      .where({ deletedBy: _.exists(false) })
      .limit(100)
      .get()
    for (const pickup of oldPickups.data) {
      await db.collection('pickup_reminders').doc(pickup._id).update({
        data: { deletedBy: [] },
      })
      stats.pickups++
    }

    // ── memos 迁移 ──
    const oldMemos = await db.collection('memos')
      .where({ deletedBy: _.exists(false) })
      .limit(100)
      .get()
    for (const memo of oldMemos.data) {
      await db.collection('memos').doc(memo._id).update({
        data: { deletedBy: [] },
      })
      stats.memos++
    }

    return {
      code: 0,
      message: '迁移完成',
      data: { migrated: stats },
    }
  } catch (err) {
    console.error('[migrateReadState] 迁移失败:', err)
    return { code: 5001, message: '迁移失败，请稍后重试' }
  }
}
