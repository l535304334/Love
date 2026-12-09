const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()
const usersCollection = db.collection('users')

/**
 * 创建备忘录（含内容安全校验）
 * 通过 openId 推导 userId 和 pairId，不信任前端传入
 */
exports.main = async (event, context) => {
  const { memoId, title, description, remindAt } = event
  const wxContext = cloud.getWXContext()
  const openId = wxContext.OPENID

  if (!title || !openId) {
    return { code: 1001, message: '缺少必要参数' }
  }

  try {
    // 通过 openId 查用户记录
    const userQuery = await usersCollection.where({ openId }).limit(1).get()
    if (userQuery.data.length === 0) {
      return { code: 1001, message: '用户不存在' }
    }
    const user = userQuery.data[0]
    if (!user.pairId) {
      return { code: 1002, message: '未配对' }
    }

    // 内容安全校验（仅 errCode 87014 阻断，其他异常放行）
    try {
      await cloud.openapi.security.msgSecCheck({
        content: title + ' ' + (description || ''),
      })
    } catch (secErr) {
      if (secErr.errCode === 87014) {
        return { code: 3001, message: '内容包含敏感信息，请修改' }
      }
      console.warn('[createMemo] msgSecCheck 跳过:', secErr.errMsg || secErr.message)
    }

    // 编辑模式：更新已有备忘录
    if (memoId) {
      const existingRes = await db.collection('memos').doc(memoId).get()
      const existing = existingRes.data
      if (!existing) {
        return { code: 5001, message: '备忘录不存在' }
      }
      if (existing.pairId !== user.pairId) {
        return { code: 1002, message: '无权操作此备忘录' }
      }

      await db.collection('memos').doc(memoId).update({
        data: {
          title: title.trim(),
          description: (description || '').trim(),
          remindAt: remindAt || null,
        },
      })

      return { code: 0, message: 'success', data: { memoId } }
    }

    // 新建模式
    const result = await db.collection('memos').add({
      data: {
        pairId: user.pairId,
        creatorId: user._id,
        _openid: openId,
        title: title.trim(),
        description: (description || '').trim(),
        remindAt: remindAt || null,
        done: false,
        deletedBy: [],
        createdAt: db.serverDate(),
      },
    })

    return { code: 0, message: 'success', data: { memoId: result._id } }
  } catch (err) {
    console.error('[createMemo] 失败:', err)
    return { code: 5001, message: '保存失败' }
  }
}
