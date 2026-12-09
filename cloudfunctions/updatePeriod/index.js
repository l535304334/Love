const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()
const _ = db.command
const usersCollection = db.collection('users')
const periodsCollection = db.collection('period_data')

/**
 * 经期数据更新（含男女权限校验、内容安全）
 *
 * 场景：
 *  0. action='list' → 查询当前 pair 的经期记录（admin 权限绕过 _openid 限制）
 *  1. 无 recordId → 女方创建新记录
 *  2. action='addNote' → 男方添加关怀备注（仅 notes 字段）
 *  3. 有 recordId 且女方 → 直接修改日期/症状
 *  4. 有 recordId 且男方 → 进入 pendingConfirm 流程（错误码 6001）
 */
exports.main = async (event, context) => {
  const { recordId, startDate, endDate, symptoms, notes, action } = event
  const wxContext = cloud.getWXContext()
  const openId = wxContext.OPENID

  if (!openId) {
    return { code: 1001, message: '未登录' }
  }

  try {
    const userQuery = await usersCollection.where({ openId }).limit(1).get()
    if (userQuery.data.length === 0) {
      return { code: 1001, message: '用户不存在' }
    }
    const user = userQuery.data[0]
    if (!user.pairId) {
      return { code: 1002, message: '未配对' }
    }

    // 场景0：查询经期记录列表（admin 权限，绕过 _openid 限制）
    if (action === 'list') {
      const res = await periodsCollection
        .where({ pairId: user.pairId })
        .orderBy('createdAt', 'desc')
        .limit(20)
        .get()
      return { code: 0, data: { list: res.data } }
    }

    // 场景0b：删除经期记录（仅记录创建者可删）
    if (action === 'delete') {
      if (!recordId) return { code: 1001, message: '缺少 recordId' }
      const recordRes = await periodsCollection.doc(recordId).get()
      const record = recordRes.data
      if (!record) return { code: 5001, message: '记录不存在' }
      if (record.pairId !== user.pairId) return { code: 1002, message: '无权操作此记录' }
      if (record.userId !== user._id) return { code: 3002, message: '只能删除自己创建的记录' }
      await periodsCollection.doc(recordId).remove()
      return { code: 0, message: '已删除' }
    }

    // 内容安全校验（仅 errCode 87014 阻断，其他异常放行）
    const textToCheck = [symptoms, notes].filter(Boolean).join(' ')
    if (textToCheck) {
      try {
        await cloud.openapi.security.msgSecCheck({ content: textToCheck })
      } catch (secErr) {
        if (secErr.errCode === 87014) {
          return { code: 3001, message: '内容包含敏感信息，请修改' }
        }
        console.warn('[updatePeriod] msgSecCheck 跳过:', secErr.errMsg || secErr.message)
      }
    }

    // 场景1：创建新记录（当前用户即为经期记录者）
    if (!recordId) {
      if (!startDate || !endDate) {
        return { code: 1001, message: '请选择开始和结束日期' }
      }
      if (new Date(endDate) < new Date(startDate)) {
        return { code: 1001, message: '结束日期不能早于开始日期' }
      }

      const result = await periodsCollection.add({
        data: {
          pairId: user.pairId,
          userId: user._id,
          startDate,
          endDate,
          symptoms: (symptoms || '').trim(),
          notes: '',
          notesBy: '',
          pendingConfirm: false,
          createdAt: db.serverDate(),
        },
      })

      return { code: 0, message: 'success', data: { recordId: result._id } }
    }

    // 场景2：更新现有记录
    const recordRes = await periodsCollection.doc(recordId).get()
    const record = recordRes.data
    if (!record) {
      return { code: 5001, message: '记录不存在' }
    }
    if (record.pairId !== user.pairId) {
      return { code: 1002, message: '无权操作此记录' }
    }

    const isOwner = record.userId === user._id

    // 场景2a：男方添加关怀备注（仅 notes 字段）
    if (action === 'addNote') {
      if (!notes || !notes.trim()) {
        return { code: 1001, message: '备注内容不能为空' }
      }
      const existingNotes = record.notes || ''
      const authorName = user.nickname || 'TA'
      const newNote = `[${authorName}]: ${notes.trim()}`
      const updatedNotes = existingNotes ? `${existingNotes}\n${newNote}` : newNote

      await periodsCollection.doc(recordId).update({
        data: {
          notes: updatedNotes,
          notesBy: user._id,
        },
      })

      return { code: 0, message: 'success' }
    }

    // 场景2b：修改日期/症状
    if (!isOwner) {
      // 男方不能直接改日期，提交待确认请求
      await periodsCollection.doc(recordId).update({
        data: {
          pendingConfirm: true,
          pendingUpdate: {
            startDate,
            endDate,
            symptoms: (symptoms || '').trim(),
            requestedBy: user._id,
            requestedAt: db.serverDate(),
          },
        },
      })
      return { code: 6001, message: '修改已提交，等待她确认' }
    }

    // 女方直接修改；若有 pendingConfirm，一并清除
    const updateData = {
      pendingConfirm: false,
    }
    if (startDate) updateData.startDate = startDate
    if (endDate) updateData.endDate = endDate
    if (symptoms !== undefined) updateData.symptoms = symptoms.trim()
    if (record.pendingConfirm) {
      updateData.pendingUpdate = _.remove()
    }

    await periodsCollection.doc(recordId).update({ data: updateData })

    return { code: 0, message: 'success' }
  } catch (err) {
    console.error('[updatePeriod] 失败:', err)
    return { code: 5001, message: '保存失败' }
  }
}
