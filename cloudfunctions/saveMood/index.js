const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()
const _ = db.command
const usersCollection = db.collection('users')

/**
 * 保存心情记录
 * 通过 openId 推导 userId，避免前端直接写 moods 集合的权限问题
 * 入参: { emoji, mood, activity }
 * 出参: { code: 0, data: { moodId } }
 */
exports.main = async (event, context) => {
  const { emoji, mood, activity, action, moodId } = event
  const wxContext = cloud.getWXContext()
  const openId = wxContext.OPENID

  if (!openId) {
    return { code: 1001, message: '获取用户身份失败' }
  }

  try {
    // 通过 openId 查用户记录
    const userQuery = await usersCollection.where({ openId }).limit(1).get()
    if (userQuery.data.length === 0) {
      return { code: 1001, message: '用户不存在' }
    }
    const user = userQuery.data[0]

    // ── delete: 删除心情记录（仅创建者可删）──
    if (action === 'delete') {
      if (!moodId) return { code: 1001, message: '缺少 moodId' }
      const moodRes = await db.collection('moods').doc(moodId).get()
      const moodDoc = moodRes.data
      if (!moodDoc) return { code: 3001, message: '记录不存在' }
      if (moodDoc.userId !== user._id) return { code: 3002, message: '只能删除自己的心情记录' }
      await db.collection('moods').doc(moodId).remove()
      return { code: 0, message: '已删除' }
    }

    // ── cleanup: 主动清理两天前的旧记录（页面加载时调用）──
    if (action === 'cleanup') {
      try {
        const twoDaysAgo = new Date()
        twoDaysAgo.setHours(0, 0, 0, 0)
        twoDaysAgo.setDate(twoDaysAgo.getDate() - 1)
        const oldRecords = await db.collection('moods')
          .where({
            userId: user._id,
            createdAt: _.lt(twoDaysAgo),
          })
          .limit(100)
          .get()
        const deletePromises = oldRecords.data.map((record) =>
          db.collection('moods').doc(record._id).remove()
        )
        await Promise.all(deletePromises)
        return { code: 0, message: '清理完成', data: { deleted: oldRecords.data.length } }
      } catch (cleanErr) {
        console.warn('[saveMood] cleanup 失败:', cleanErr)
        return { code: 0, message: '清理跳过', data: { deleted: 0 } }
      }
    }

    // ── save: 保存心情记录 ──
    if (!emoji) {
      return { code: 1001, message: '请选择表情' }
    }

    // 内容安全校验（仅 errCode 87014 阻断，其他异常放行）
    try {
      const textToCheck = [mood, activity].filter(Boolean).join(' ')
      if (textToCheck) {
        await cloud.openapi.security.msgSecCheck({ content: textToCheck })
      }
    } catch (secErr) {
      if (secErr.errCode === 87014) {
        return { code: 3001, message: '内容包含敏感信息，请修改' }
      }
      console.warn('[saveMood] msgSecCheck 跳过（非敏感内容错误）:', secErr.errMsg || secErr.message)
    }

    const result = await db.collection('moods').add({
      data: {
        userId: user._id,
        pairId: user.pairId || null,
        _openid: openId,
        emoji,
        mood: (mood || '').trim(),
        activity: (activity || '').trim(),
        createdAt: db.serverDate(),
      },
    })

    // 自动清理：仅保留今天和昨天的记录，更早的自动删除
    try {
      const twoDaysAgo = new Date()
      twoDaysAgo.setHours(0, 0, 0, 0)
      twoDaysAgo.setDate(twoDaysAgo.getDate() - 1)
      const oldRecords = await db.collection('moods')
        .where({
          userId: user._id,
          createdAt: _.lt(twoDaysAgo),
        })
        .limit(100)
        .get()
      const deletePromises = oldRecords.data.map((record) =>
        db.collection('moods').doc(record._id).remove()
      )
      await Promise.all(deletePromises)
    } catch (cleanErr) {
      console.warn('[saveMood] 清理旧记录失败（不影响保存）:', cleanErr)
    }

    return {
      code: 0,
      message: 'success',
      data: {
        moodId: result._id,
        createdAt: Date.now(),
      },
    }
  } catch (err) {
    console.error('[saveMood] 失败:', err)
    return { code: 5001, message: '保存失败' }
  }
}
