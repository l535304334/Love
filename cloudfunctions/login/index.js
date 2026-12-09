const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()
const usersCollection = db.collection('users')
const pairsCollection = db.collection('pairs')

/**
 * 登录云函数
 * 使用微信 code2Session 换取 openId，查/建用户记录
 */
exports.main = async (event, context) => {
  const { code } = event
  const wxContext = cloud.getWXContext()
  const openId = wxContext.OPENID

  if (!openId) {
    return { code: 1001, message: '获取用户身份失败' }
  }

  try {
    // 查 users 集合中是否存在该 openId
    const userQuery = await usersCollection
      .where({ openId })
      .limit(1)
      .get()

    const existingUser = userQuery.data.length > 0 ? userQuery.data[0] : null

    if (existingUser) {
      // 老用户：判断是否真正配对（pairId 存在不代表已配对，发起方生成码时即写入 pairId）
      let isPaired = false
      let nextMeetDate = null
      let nextMeetInfo = null
      let togetherDate = existingUser.togetherDate || null

      if (existingUser.pairId) {
        try {
          const pairRes = await pairsCollection.doc(existingUser.pairId).get()
          const pair = pairRes.data
          // codeUsed=true 且 userB 存在才是真正配对成功
          isPaired = !!(pair && pair.codeUsed === true && pair.userB)
          if (pair) {
            // M5: 从 pair 文档读取下次见面信息，登录即同步到前端 store
            nextMeetDate = pair.nextMeetDate || null
            nextMeetInfo = pair.nextMeetInfo || null
            if (pair.togetherDate) togetherDate = pair.togetherDate
          }
        } catch (e) {
          // pair 文档不存在，视为未配对
          isPaired = false
        }
      }

      return {
        code: 0,
        message: '登录成功',
        data: {
          userId: existingUser._id,
          openId,
          isNewUser: false,
          nickname: existingUser.nickname || '',
          city: existingUser.city || '',
          birthday: existingUser.birthday || null,
          gender: existingUser.gender || null,
          avatar: existingUser.avatar || '',
          togetherDate,
          nextMeetDate,
          nextMeetInfo,
          role: existingUser.role || null,
          pairId: existingUser.pairId || null,
          isPaired,
        },
      }
    }

    // 新用户：创建记录
    const result = await usersCollection.add({
      data: {
        openId,
        _openid: openId,
        nickname: '',
        city: '',
        birthday: null,
        gender: null,
        avatar: '',
        pairId: null,
        role: null,
        togetherDate: null,
        nextMeetDate: null,
        nextMeetInfo: null,
        createdAt: db.serverDate(),
      },
    })

    return {
      code: 0,
      message: '新用户已创建',
      data: {
        userId: result._id,
        openId,
        isNewUser: true,
        pairId: null,
        isPaired: false,
      },
    }
  } catch (err) {
    console.error('[login] 数据库操作失败:', err)
    return { code: 5001, message: '数据库写入失败' }
  }
}
