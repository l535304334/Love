const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()
const _ = db.command
const usersCollection = db.collection('users')
const pairsCollection = db.collection('pairs')
const anniversariesCollection = db.collection('anniversaries')

/**
 * 保存个人资料 + 关系信息（用 admin 权限绕过 _openid 限制）
 * 入参: { nickname, city, birthday, gender, avatar, togetherDate, nextMeetDate, nextMeetInfo }
 * 出参: { code: 0, data: { userId, pairId, partner } }
 *
 * 副作用：当 birthday 传入时，自动同步 type='birthday' 的纪念日记录
 *         当 togetherDate 传入时，自动同步 type='together' 的纪念日记录
 */
exports.main = async (event, context) => {
  const {
    nickname, city, birthday, gender, avatar,
    togetherDate, nextMeetDate, nextMeetInfo,
  } = event

  const wxContext = cloud.getWXContext()
  const openId = wxContext.OPENID

  if (!openId) {
    return { code: 1001, message: '未登录' }
  }

  try {
    // 1. 查当前用户
    const userQuery = await usersCollection.where({ openId }).limit(1).get()
    if (userQuery.data.length === 0) {
      return { code: 1001, message: '用户不存在，请重新登录' }
    }
    const user = userQuery.data[0]
    const userId = user._id
    const pairId = user.pairId

    // 2. 更新 users 集合（仅传入的字段才更新）
    const userUpdateData = { updatedAt: db.serverDate() }
    if (nickname !== undefined) userUpdateData.nickname = (nickname || '').trim()
    if (city !== undefined) userUpdateData.city = (city || '').trim()
    if (birthday !== undefined) userUpdateData.birthday = birthday || null
    if (gender !== undefined) userUpdateData.gender = gender || null
    if (avatar !== undefined) userUpdateData.avatar = avatar || ''
    await usersCollection.doc(userId).update({ data: userUpdateData })

    // 3. 更新 pairs 集合（仅传入的字段）
    const pairUpdateData = { updatedAt: db.serverDate() }
    if (togetherDate) pairUpdateData.togetherDate = togetherDate
    if (nextMeetDate !== undefined) pairUpdateData.nextMeetDate = nextMeetDate || null
    if (nextMeetInfo !== undefined) pairUpdateData.nextMeetInfo = nextMeetInfo || null

    if (pairId && Object.keys(pairUpdateData).length > 1) {
      // 校验用户归属该 pair
      const pairRes = await pairsCollection.doc(pairId).get()
      const pair = pairRes.data
      if (pair && (pair.userA === userId || pair.userB === userId)) {
        await pairsCollection.doc(pairId).update({ data: pairUpdateData })
      }
    }

    // 4. 同步生日纪念日（仅当 birthday 字段传入时）
    if (birthday !== undefined && pairId) {
      const effectiveNickname = (nickname !== undefined ? nickname : user.nickname) || ''
      const effectiveGender = gender !== undefined ? gender : user.gender
      await syncBirthdayAnniversary(pairId, userId, birthday, effectiveNickname, effectiveGender)
    }

    // 5. 同步"在一起"纪念日（仅当 togetherDate 字段传入时）
    if (togetherDate && pairId) {
      await syncTogetherAnniversary(pairId, togetherDate)
    }

    // 6. 查对方信息（跨端同步用）
    let partner = null
    if (pairId) {
      const pairRes = await pairsCollection.doc(pairId).get()
      const pair = pairRes.data
      if (pair) {
        const partnerId = pair.userA === userId ? pair.userB : pair.userA
        if (partnerId) {
          const partnerRes = await usersCollection.doc(partnerId).get()
          const partnerUser = partnerRes.data
          if (partnerUser) {
            partner = {
              partnerId: partnerUser._id,
              partnerNickname: partnerUser.nickname || '',
              partnerCity: partnerUser.city || '',
              partnerGender: partnerUser.gender || null,
              partnerAvatar: partnerUser.avatar || '',
            }
          }
        }
      }
    }

    return {
      code: 0,
      message: '保存成功',
      data: {
        userId,
        pairId: pairId || null,
        nickname: userUpdateData.nickname !== undefined ? userUpdateData.nickname : user.nickname,
        city: userUpdateData.city !== undefined ? userUpdateData.city : user.city,
        birthday: userUpdateData.birthday !== undefined ? userUpdateData.birthday : user.birthday,
        gender: userUpdateData.gender !== undefined ? userUpdateData.gender : user.gender,
        avatar: userUpdateData.avatar !== undefined ? userUpdateData.avatar : user.avatar,
        togetherDate: togetherDate || null,
        nextMeetDate: nextMeetDate || null,
        nextMeetInfo: nextMeetInfo || null,
        partner,
      },
    }
  } catch (err) {
    console.error('[saveProfile] 失败:', err)
    console.error('[saveProfile] 失败详情:', err.message || err)
    return { code: 5001, message: '保存失败，请稍后重试' }
  }
}

// 同步生日纪念日：每个用户一条 type='birthday' 记录，通过 userId 字段唯一标识
async function syncBirthdayAnniversary(pairId, userId, birthday, nickname, gender) {
  const existing = await anniversariesCollection
    .where({ pairId, userId, type: 'birthday' })
    .limit(1)
    .get()

  // 生日为空 → 删除已有记录
  if (!birthday) {
    if (existing.data.length > 0) {
      await anniversariesCollection.doc(existing.data[0]._id).remove()
    }
    return
  }

  // 名字：优先用昵称，无昵称按性别
  const name = nickname
    ? `${nickname}的生日`
    : (gender === 'male' ? '他的生日' : gender === 'female' ? '她的生日' : '生日')

  if (existing.data.length > 0) {
    await anniversariesCollection.doc(existing.data[0]._id).update({
      data: { name, date: birthday, updatedAt: db.serverDate() },
    })
  } else {
    await anniversariesCollection.add({
      data: {
        pairId,
        userId,
        name,
        date: birthday,
        type: 'birthday',
        createdBy: userId,
        autoGenerated: true,
        createdAt: db.serverDate(),
      },
    })
  }
}

// 同步"在一起"纪念日：每对 pair 一条 type='together' 记录
async function syncTogetherAnniversary(pairId, togetherDate) {
  const existing = await anniversariesCollection
    .where({ pairId, type: 'together' })
    .limit(1)
    .get()

  if (existing.data.length > 0) {
    await anniversariesCollection.doc(existing.data[0]._id).update({
      data: { date: togetherDate, updatedAt: db.serverDate() },
    })
  } else {
    await anniversariesCollection.add({
      data: {
        pairId,
        name: '我们在一起',
        date: togetherDate,
        type: 'together',
        autoGenerated: true,
        createdAt: db.serverDate(),
      },
    })
  }
}
