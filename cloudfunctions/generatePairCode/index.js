const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()
const pairsCollection = db.collection('pairs')
const usersCollection = db.collection('users')

/**
 * 生成配对码
 * 入参: {}  (userId 从 openId 推导，不信任前端传入)
 * 出参: { code: 0, data: { code } }
 */
exports.main = async (event, context) => {
  const wxContext = cloud.getWXContext()
  const openId = wxContext.OPENID

  if (!openId) {
    return { code: 1001, message: '未登录' }
  }

  try {
    // 通过 openId 查当前用户（不信任前端传入的 userId）
    const userQuery = await usersCollection.where({ openId }).limit(1).get()
    if (userQuery.data.length === 0) {
      return { code: 1001, message: '用户不存在，请重新登录' }
    }
    const user = userQuery.data[0]
    const userId = user._id

    // 校验用户是否已配对成功（已有有效 pair 则拒绝重复生成）
    if (user.pairId) {
      try {
        const existingPairRes = await pairsCollection.doc(user.pairId).get()
        const existingPair = existingPairRes.data
        if (existingPair?.codeUsed === true && existingPair?.userB) {
          return { code: 4003, message: '你已配对，请先解除配对' }
        }
      } catch (e) {
        // pair 文档不存在，继续
      }
    }

    // 检查用户是否已有有效配对码
    const existingPair = await pairsCollection
      .where({
        userA: userId,
        codeExpireAt: db.command.gt(db.serverDate()),
        codeUsed: false,
      })
      .limit(1)
      .get()

    if (existingPair.data.length > 0) {
      // 已有有效配对码，直接返回
      const existing = existingPair.data[0]
      return {
        code: 0,
        message: '已有有效配对码',
        data: { code: existing.code, pairId: existing._id, codeExpireAt: existing.codeExpireAt },
      }
    }

    // 生成 6 位数字配对码，仅与「未使用且未过期」的有效码去重，已用/过期的码可复用
    let code = ''
    let isUnique = false
    while (!isUnique) {
      code = String(Math.floor(100000 + Math.random() * 900000))
      const duplicate = await pairsCollection
        .where({
          code,
          codeUsed: false,
          codeExpireAt: db.command.gt(db.serverDate()),
        })
        .limit(1)
        .get()
      isUnique = duplicate.data.length === 0
    }

    // 写入 pair 集合，24h 过期
    const now = new Date()
    const expireAt = new Date(now.getTime() + 24 * 60 * 60 * 1000)

    const result = await pairsCollection.add({
      data: {
        code,
        userA: userId,
        _openid: openId,
        userB: null,
        codeExpireAt: expireAt,
        codeUsed: false,
        createdAt: db.serverDate(),
      },
    })

    // 更新用户 pairId 和 role（A=发起方）
    await usersCollection.doc(userId).update({
      data: { pairId: result._id, role: 'A' },
    })

    return {
      code: 0,
      message: '配对码生成成功',
      data: { code, pairId: result._id, codeExpireAt: expireAt },
    }
  } catch (err) {
    console.error('[generatePairCode] 生成失败:', err)
    return { code: 5001, message: '配对码生成失败' }
  }
}
