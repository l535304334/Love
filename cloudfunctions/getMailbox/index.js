const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()
const _ = db.command

/**
 * 查询信箱消息列表与未读数（admin 权限，绕过 _openid 限制）
 *
 * per-user 已阅状态：notes/letters 使用 readBy: string[]，发送者自动加入 readBy
 * per-user 软删除：所有集合使用 deletedBy: string[]，仅对本人隐藏
 * pickups/memos 的"未读"= 待处理任务（creatorId != 当前用户）
 *
 * 入参: { action: 'list' | 'unreadCount' | 'getLetter', tab?, pairId?, letterId? }
 * 出参: { code: 0, data: { list?, notes?, letters?, pickups?, memos?, letter? } }
 */
exports.main = async (event, context) => {
  const { action, tab, pairId, letterId } = event
  const wxContext = cloud.getWXContext()
  const openId = wxContext.OPENID

  if (!openId) return { code: 1001, message: '未登录' }

  try {
    // 校验调用者身份
    const userQuery = await db.collection('users').where({ openId }).limit(1).get()
    if (userQuery.data.length === 0) {
      return { code: 1001, message: '用户不存在' }
    }
    const user = userQuery.data[0]
    const userId = user._id
    const userPairId = user.pairId

    if (action === 'getLetter') {
      if (!letterId) return { code: 1001, message: '缺少 letterId' }
      const letterRes = await db.collection('letters').doc(letterId).get()
      const letter = letterRes.data
      if (!letter) return { code: 1002, message: '书信不存在' }
      if (letter.pairId !== userPairId) return { code: 1003, message: '无权查看' }
      return { code: 0, data: { letter } }
    }

    // 查询对方最新心情（admin 权限绕过 _openid 限制）
    if (action === 'getPartnerMood') {
      if (!userPairId) return { code: 0, data: { mood: null } }
      // 校验传入的 pairId 与用户实际 pairId 一致（如有传入）
      if (pairId && pairId !== userPairId) return { code: 1003, message: '无权访问该配对' }
      const pairRes = await db.collection('pairs').doc(userPairId).get()
      const pair = pairRes.data
      if (!pair) return { code: 0, data: { mood: null } }
      const partnerId = pair.userA === userId ? pair.userB : pair.userA
      if (!partnerId) return { code: 0, data: { mood: null } }

      const moodRes = await db.collection('moods')
        .where({ userId: partnerId })
        .orderBy('createdAt', 'desc')
        .limit(1)
        .get()
      const mood = moodRes.data.length > 0 ? moodRes.data[0] : null
      return { code: 0, data: { mood, partnerId } }
    }

    // 查询纪念日列表（admin 权限绕过 _openid 限制）
    if (action === 'getAnniversaries') {
      if (!userPairId) return { code: 0, data: { list: [] } }
      // 校验传入的 pairId 与用户实际 pairId 一致（如有传入）
      if (pairId && pairId !== userPairId) return { code: 1003, message: '无权访问该配对' }
      const anniRes = await db.collection('anniversaries')
        .where({ pairId: userPairId })
        .orderBy('date', 'asc')
        .limit(50)
        .get()
      return { code: 0, data: { list: anniRes.data } }
    }

    // 查询对方今日打卡 + 打卡项目（admin 权限绕过 _openid 限制）
    // 入参: { action: 'getPartnerCheckins' }
    // 出参: { code: 0, data: { checkins: TodayCheckin[], partnerId } }
    if (action === 'getPartnerCheckins') {
      if (!userPairId) return { code: 0, data: { checkins: [], partnerId: null } }
      if (pairId && pairId !== userPairId) return { code: 1003, message: '无权访问该配对' }
      const pairRes = await db.collection('pairs').doc(userPairId).get()
      const pair = pairRes.data
      if (!pair) return { code: 0, data: { checkins: [], partnerId: null } }
      const partnerId = pair.userA === userId ? pair.userB : pair.userA
      if (!partnerId) return { code: 0, data: { checkins: [], partnerId: null } }

      const today = new Date()
      const dateStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`

      const [recordsRes, itemsRes] = await Promise.all([
        db.collection('checkin_records').where({ userId: partnerId, date: dateStr }).limit(5).get(),
        db.collection('checkin_items').where({ pairId: userPairId }).get(),
      ])

      const itemMap = new Map()
      itemsRes.data.forEach((it) => itemMap.set(it._id, it))
      const checkins = recordsRes.data.map((r) => {
        const item = itemMap.get(r.itemId) || {}
        return { itemId: r.itemId, itemName: item.name || '打卡', icon: item.icon || '✓', date: r.date }
      })

      return { code: 0, data: { checkins, partnerId } }
    }

    // 查询今日课程（自己 + 对方，admin 权限绕过 _openid 限制）
    // 入参: { action: 'getTodayCourses', dayOfWeek }
    // 出参: { code: 0, data: { selfCourses: CourseItem[], partnerCourses: CourseItem[] } }
    if (action === 'getTodayCourses') {
      const dayOfWeek = event.dayOfWeek
      if (!dayOfWeek) return { code: 1001, message: '缺少 dayOfWeek' }

      const selfCoursesRes = await db.collection('courses').where({ userId, dayOfWeek }).get()
      const result = { selfCourses: selfCoursesRes.data, partnerCourses: [] }

      if (userPairId) {
        const pairRes = await db.collection('pairs').doc(userPairId).get()
        const pair = pairRes.data
        if (pair) {
          const partnerId = pair.userA === userId ? pair.userB : pair.userA
          if (partnerId) {
            const partnerCoursesRes = await db.collection('courses').where({ userId: partnerId, dayOfWeek }).get()
            result.partnerCourses = partnerCoursesRes.data
          }
        }
      }

      return { code: 0, data: result }
    }

    // 查询对方用户信息（admin 权限绕过 _openid 限制）
    // 入参: { action: 'getPartnerInfo' }
    // 出参: { code: 0, data: { partnerId, partnerNickname, partnerCity, partnerGender, partnerAvatar, partnerBirthday } | null }
    if (action === 'getPartnerInfo') {
      if (!userPairId) return { code: 0, data: null }
      if (pairId && pairId !== userPairId) return { code: 1003, message: '无权访问该配对' }
      const pairRes = await db.collection('pairs').doc(userPairId).get()
      const pair = pairRes.data
      if (!pair) return { code: 0, data: null }
      const partnerId = pair.userA === userId ? pair.userB : pair.userA
      if (!partnerId) return { code: 0, data: null }

      const partnerRes = await db.collection('users').doc(partnerId).get()
      const partner = partnerRes.data
      if (!partner) return { code: 0, data: null }

      return {
        code: 0,
        data: {
          partnerId,
          partnerNickname: partner.nickname || '',
          partnerCity: partner.city || '',
          partnerGender: partner.gender || null,
          partnerAvatar: partner.avatar || '',
          partnerBirthday: partner.birthday || null,
        },
      }
    }

    if (!pairId) return { code: 1001, message: '缺少 pairId' }
    if (pairId !== userPairId) {
      return { code: 1003, message: '无权访问该配对' }
    }

    if (action === 'unreadCount') {
      // 各集合未读数：只统计对方发来/对方创建且自己未读/未处理的
      const [notes, letters, pickups, memos] = await Promise.all([
        // notes: readBy 不包含自己（发送者已在 readBy 中，自动排除自己的消息）
        db.collection('notes').where({
          pairId,
          readBy: _.nin([userId]),
          deletedBy: _.nin([userId]),
        }).count(),
        // letters: 同 notes
        db.collection('letters').where({
          pairId,
          readBy: _.nin([userId]),
          deletedBy: _.nin([userId]),
        }).count(),
        // pickups: 对方创建的待处理任务
        db.collection('pickup_reminders').where({
          pairId,
          status: 'pending',
          creatorId: _.neq(userId),
          deletedBy: _.nin([userId]),
        }).count(),
        // memos: 对方创建的未完成备忘
        db.collection('memos').where({
          pairId,
          done: false,
          creatorId: _.neq(userId),
          deletedBy: _.nin([userId]),
        }).count(),
      ])
      return {
        code: 0,
        data: {
          notes: notes.total,
          letters: letters.total,
          pickups: pickups.total,
          memos: memos.total,
        },
      }
    }

    if (action === 'list') {
      const collectionMap = {
        notes: 'notes',
        letters: 'letters',
        pickups: 'pickup_reminders',
        memos: 'memos',
      }
      const collectionName = collectionMap[tab]
      if (!collectionName) return { code: 1001, message: '无效的 tab 参数' }

      // 过滤掉当前用户已软删除的记录
      const res = await db
        .collection(collectionName)
        .where({
          pairId,
          deletedBy: _.nin([userId]),
        })
        .orderBy('createdAt', 'desc')
        .limit(50)
        .get()

      return { code: 0, data: { list: res.data } }
    }

    return { code: 1001, message: '无效的 action 参数' }
  } catch (err) {
    console.error('[getMailbox] 查询失败:', err)
    return { code: 5001, message: '查询失败' }
  }
}
