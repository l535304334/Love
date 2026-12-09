const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()
const pairsCollection = db.collection('pairs')
const usersCollection = db.collection('users')

/**
 * 加入配对
 * 入参: { code }  (userId 从 openId 推导，不信任前端传入)
 * 出参: { code: 0, data: { pairId, partnerNickname } }
 * 错误码: 4001=无效码 4002=已过期 4003=已被用
 */
exports.main = async (event, context) => {
  const { code } = event
  const wxContext = cloud.getWXContext()
  const openId = wxContext.OPENID

  if (!openId || !code) {
    return { code: 1001, message: '缺少参数' }
  }

  try {
    // 通过 openId 查当前用户（不信任前端传入的 userId）
    const userQuery = await usersCollection.where({ openId }).limit(1).get()
    if (userQuery.data.length === 0) {
      return { code: 1001, message: '用户不存在，请重新登录' }
    }
    const userId = userQuery.data[0]._id

    // 查询配对码
    const pairQuery = await pairsCollection
      .where({ code })
      .limit(1)
      .get()

    if (pairQuery.data.length === 0) {
      return { code: 4001, message: '配对码不正确' }
    }

    const pair = pairQuery.data[0]

    // 不允许自己和自己配对
    if (pair.userA === userId) {
      return { code: 4001, message: '不能使用自己的配对码' }
    }

    // 检查是否过期
    const now = new Date()
    const expireAt = new Date(pair.codeExpireAt)
    if (expireAt < now) {
      return { code: 4002, message: '配对码已过期，请让对方重新生成' }
    }

    // 检查是否已被使用
    if (pair.codeUsed) {
      return { code: 4003, message: '配对码已被使用' }
    }

    // M9: 检查加入方是否已配对（防止重复配对）
    const userB = userQuery.data[0]
    if (userB?.pairId) {
      try {
        const existingPairRes = await pairsCollection.doc(userB.pairId).get()
        const existingPair = existingPairRes.data
        if (existingPair?.codeUsed === true && existingPair?.userB) {
          return { code: 4003, message: '你已配对，请先解除配对' }
        }
      } catch (e) {
        // pair 文档不存在，视为未配对，继续
      }
    }

    // M9: 原子更新——只有 codeUsed:false 才能更新，避免并发 race
    const updateRes = await pairsCollection
      .where({ _id: pair._id, codeUsed: false })
      .update({
        data: {
          userB: userId,
          codeUsed: true,
          pairedAt: db.serverDate(),
        },
      })

    if (updateRes.stats.updated === 0) {
      // 并发时被抢
      return { code: 4003, message: '配对码已被使用' }
    }

    // 更新发起方 users 记录
    await usersCollection.doc(pair.userA).update({
      data: { pairId: pair._id, role: 'A' },
    })

    // 获取发起方信息（昵称、城市、性别、头像、在一起日）
    const userAQuery = await usersCollection.doc(pair.userA).get()
    const userA = userAQuery.data
    const partnerNickname = userA?.nickname || 'TA'
    const partnerCity = userA?.city || ''
    const partnerGender = userA?.gender || null
    const partnerAvatar = userA?.avatar || ''
    const togetherDate = userA?.togetherDate || null

    // 更新加入方 users 记录，同步 togetherDate
    await usersCollection.doc(userId).update({
      data: { pairId: pair._id, role: 'B', togetherDate: togetherDate || null },
    })

    // 插入预置打卡项（新配对首次建立时）
    const DEFAULT_CHECKIN_ITEMS = [
      { name: '早安', icon: '🌅', type: 'daily' },
      { name: '晚安', icon: '🌙', type: 'daily' },
      { name: '今日运动', icon: '🏃', type: 'free' },
      { name: '今日学习', icon: '📖', type: 'free' },
    ]
    const checkinCollection = db.collection('checkin_items')
    for (const item of DEFAULT_CHECKIN_ITEMS) {
      await checkinCollection.add({
        data: {
          pairId: pair._id,
          name: item.name,
          icon: item.icon,
          type: item.type,
          createdBy: 'system',
          _openid: '',
        },
      })
    }

    return {
      code: 0,
      message: '配对成功',
      data: {
        pairId: pair._id,
        partnerNickname,
        partnerCity,
        partnerGender,
        partnerAvatar,
        partnerId: pair.userA,
        togetherDate,
        role: 'B',
      },
    }
  } catch (err) {
    console.error('[joinPair] 配对失败:', err)
    return { code: 5001, message: '配对失败，请重试' }
  }
}
