const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()

/**
 * 获取当前用户完整信息（跨端同步用）
 * 通过 openId 查询用户、配对、对方信息
 * 出参: { code: 0, data: { userId, nickname, city, birthday, gender, avatar,
 *                         pairId, role, togetherDate, nextMeetDate, nextMeetInfo,
 *                         partnerId, partnerNickname, partnerCity, partnerGender, partnerAvatar, partnerBirthday,
 *                         isPaired } }
 */
exports.main = async (event, context) => {
  const wxContext = cloud.getWXContext()
  const openId = wxContext.OPENID

  if (!openId) {
    return { code: 1001, message: '未登录' }
  }

  try {
    // 1. 查当前用户
    const userQuery = await db.collection('users').where({ openId }).limit(1).get()
    if (userQuery.data.length === 0) {
      return { code: 1002, message: '用户不存在，请重新注册' }
    }
    const user = userQuery.data[0]

    const data = {
      userId: user._id,
      openId: user.openId,
      nickname: user.nickname || '',
      city: user.city || '',
      birthday: user.birthday || null,
      gender: user.gender || null,
      avatar: user.avatar || '',
      pairId: user.pairId || null,
      role: user.role || null,
      togetherDate: user.togetherDate || null,
      nextMeetDate: user.nextMeetDate || null,
      nextMeetInfo: user.nextMeetInfo || null,
      isPaired: false,
      partnerId: null,
      partnerNickname: '',
      partnerCity: '',
      partnerGender: null,
      partnerAvatar: '',
      partnerBirthday: null,
    }

    // 2. 查配对信息和对方信息
    if (user.pairId) {
      const pairRes = await db.collection('pairs').doc(user.pairId).get().catch(() => null)
      if (pairRes && pairRes.data) {
        const pair = pairRes.data
        data.isPaired = true

        // 确定对方 userId
        const partnerId = pair.userA === user._id ? pair.userB : pair.userA
        if (partnerId) {
          data.partnerId = partnerId
          const partnerRes = await db.collection('users').doc(partnerId).get().catch(() => null)
          if (partnerRes && partnerRes.data) {
            const partner = partnerRes.data
            data.partnerNickname = partner.nickname || ''
            data.partnerCity = partner.city || ''
            data.partnerGender = partner.gender || null
            data.partnerAvatar = partner.avatar || ''
            data.partnerBirthday = partner.birthday || null
          }
        }

        // 同步 togetherDate / nextMeetDate / nextMeetInfo（以 pair 为准）
        if (pair.togetherDate) data.togetherDate = pair.togetherDate
        if (pair.nextMeetDate) data.nextMeetDate = pair.nextMeetDate
        if (pair.nextMeetInfo) data.nextMeetInfo = pair.nextMeetInfo
      }
    }

    return { code: 0, data }
  } catch (err) {
    console.error('[getUserProfile] 查询失败:', err)
    return { code: 5001, message: '获取用户信息失败' }
  }
}
