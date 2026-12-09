const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()
const _ = db.command

/**
 * 计算指定日期的 ISO 周号（如 "2026-W26"），用于周报幂等
 */
function getISOWeekKey(date) {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()))
  const dayNum = d.getUTCDay() || 7
  d.setUTCDate(d.getUTCDate() + 4 - dayNum)
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1))
  const weekNum = Math.ceil(((d - yearStart) / 86400000 + 1) / 7)
  return `${d.getUTCFullYear()}-W${String(weekNum).padStart(2, '0')}`
}

/**
 * 判断当前时间是否为上课时段
 * 优先读 schedule_templates，无模板则回退默认 8-12 / 14-17
 */
async function isClassTime(pairId, now) {
  const hour = now.getHours()
  try {
    const pairRes = await db.collection('pairs').doc(pairId).get()
    const pair = pairRes.data
    if (!pair) {
      return (hour >= 8 && hour < 12) || (hour >= 14 && hour < 17)
    }

    const userIds = [pair.userA, pair.userB].filter(Boolean)
    if (userIds.length === 0) {
      return (hour >= 8 && hour < 12) || (hour >= 14 && hour < 17)
    }

    const tplRes = await db.collection('schedule_templates')
      .where({ userId: _.in(userIds) })
      .limit(1)
      .get()

    if (tplRes.data.length === 0) {
      return (hour >= 8 && hour < 12) || (hour >= 14 && hour < 17)
    }

    const tpl = tplRes.data[0]
    const [startH, startM] = (tpl.startTime || '08:00').split(':').map(Number)
    const totalMinutes = startH * 60 + startM +
      (tpl.periodsPerDay * tpl.periodDuration) +
      (Math.max(0, tpl.periodsPerDay - 1) * tpl.breakDuration)
    const endH = Math.floor(totalMinutes / 60)

    // 上午 [startH, 12) + 下午 [14, endH)，午休 [12, 14)
    if (hour >= startH && hour < 12) return true
    if (hour >= 14 && hour < Math.max(endH, 14)) return true
    return false
  } catch (e) {
    // 查询失败时回退默认
    return (hour >= 8 && hour < 12) || (hour >= 14 && hour < 17)
  }
}

// 订阅消息模板 ID（从云开发控制台环境变量获取）
const TEMPLATE_ID_PERIOD = process.env.TEMPLATE_ID_PERIOD
const TEMPLATE_ID_LETTER = process.env.TEMPLATE_ID_LETTER
const TEMPLATE_ID_MEMO = process.env.TEMPLATE_ID_MEMO

/**
 * 获取用户 openId
 */
async function getUserOpenId(userId) {
  if (!userId) return null
  try {
    const res = await db.collection('users').doc(userId).get()
    return res.data?.openId || null
  } catch (e) {
    return null
  }
}

/**
 * 发送订阅消息（失败静默降级，不阻断主流程）
 */
async function pushSubscribeMessage(openId, templateId, page, data) {
  if (!openId || !templateId) return
  try {
    await cloud.openapi.subscribeMessage.send({
      touser: openId,
      templateId,
      page,
      data,
      miniprogramState: process.env.MINI_PROGRAM_STATE || 'formal',
    })
  } catch (e) {
    console.warn('[scheduledTasks] 推送失败:', e.errMsg || e.message)
  }
}

exports.main = async (event, context) => {
  const startTime = Date.now()
  let processedPairs = 0
  let periodPushed = 0
  let lettersDelivered = 0
  let memosReminded = 0
  let codesCleaned = 0
  let reportsGenerated = 0
  const errors = []

  try {
    // 1. 查询所有已配对的 pairs
    const pairRes = await db.collection('pairs')
      .where({ codeUsed: true })
      .get()

    const pairs = pairRes.data
    const now = new Date()
    const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`

    // 2. 对每个配对执行任务
    for (const pair of pairs) {
      processedPairs++
      const pairId = pair._id

      try {
        // ── a) 经期推送（避开上课时段）──
        // D4: spec 要求"预测经期前一天 + 当天"推送
        const classTime = await isClassTime(pairId, now)
        if (!classTime) {
          const periodRes = await db.collection('period_data')
            .where({ pairId })
            .orderBy('createdAt', 'desc')
            .limit(1)
            .get()

          if (periodRes.data.length > 0) {
            const period = periodRes.data[0]
            if (period.startDate && period.endDate) {
              const lastStart = new Date(period.startDate)
              const predictNext = new Date(lastStart.getTime() + 28 * 24 * 60 * 60 * 1000)
              const today = new Date()
              today.setHours(0, 0, 0, 0)
              predictNext.setHours(0, 0, 0, 0)

              // D4: 预测日是今天（当天推送）或明天（前一天推送）
              const tomorrow = new Date(today)
              tomorrow.setDate(tomorrow.getDate() + 1)

              const shouldPushToday = predictNext.getTime() === today.getTime()
              const shouldPushTomorrow = predictNext.getTime() === tomorrow.getTime()

              if (shouldPushToday || shouldPushTomorrow) {
                // 幂等检查：notification_logs 查重（按推送日期去重）
                const logRes = await db.collection('notification_logs')
                  .where({ pairId, type: 'period', targetDate: todayStr })
                  .limit(1)
                  .get()

                if (logRes.data.length === 0) {
                  periodPushed++
                  console.log(`[scheduledTasks] 经期提醒: pairId=${pairId} 预测日=${shouldPushToday ? '今天' : '明天'}`)
                  // 推送经期提醒给男方（非经期记录者）
                  const periodPartnerId = period.userId === pair.userA ? pair.userB : pair.userA
                  if (periodPartnerId) {
                    const periodOpenId = await getUserOpenId(periodPartnerId)
                    await pushSubscribeMessage(periodOpenId, TEMPLATE_ID_PERIOD, 'pages/care/index', {
                      thing1: { value: '经期关怀提醒' },
                      thing2: { value: shouldPushToday ? '今天可能来经期，多关心她' : '明天可能来经期，提前准备' },
                    })
                  }
                  // 记录推送日志，防止当天重复推送
                  await db.collection('notification_logs').add({
                    data: {
                      pairId,
                      type: 'period',
                      targetDate: todayStr,
                      createdAt: db.serverDate(),
                    },
                  })
                }
              }
            }
          }
        }

        // ── b) 定时书信送达 ──
        // 已送达的书信 isScheduled 会置 false，所以只需查 isScheduled=true 且到时间
        const lettersRes = await db.collection('letters')
          .where({
            pairId,
            isScheduled: true,
            scheduledAt: _.lte(now),
          })
          .get()

        for (const letter of lettersRes.data) {
          await db.collection('letters').doc(letter._id).update({
            data: { isScheduled: false, deliveredAt: db.serverDate() }
          })
          lettersDelivered++
          console.log(`[scheduledTasks] 定时书信送达: letterId=${letter._id}`)
          // 推送书信到达通知给接收方
          const letterReceiverId = letter.senderId === pair.userA ? pair.userB : pair.userA
          if (letterReceiverId) {
            const letterOpenId = await getUserOpenId(letterReceiverId)
            await pushSubscribeMessage(letterOpenId, TEMPLATE_ID_LETTER, 'pages/mailbox/index', {
              thing1: { value: (letter.title || '无标题').slice(0, 20) },
              thing2: { value: '你收到一封定时书信' },
            })
          }
        }

        // ── c) 备忘录提醒 ──
        // D5: remindAt 可能是 "YYYY-MM-DD" 或 "YYYY-MM-DD HH:mm"，统一用 Date 对象比较
        // S20: 加 reminded 字段幂等，避免每 5 分钟重复推送
        const memosRes = await db.collection('memos')
          .where({
            pairId,
            done: false,
            reminded: _.neq(true),
          })
          .get()

        for (const memo of memosRes.data) {
          if (!memo.remindAt) continue
          // D5: 兼容 "YYYY-MM-DD" 和 "YYYY-MM-DD HH:mm" 两种格式
          // 用 / 替换 - 避免 iOS/小程序环境下的 UTC 解析问题
          const remindDate = new Date(String(memo.remindAt).replace(/-/g, '/'))
          if (isNaN(remindDate.getTime())) continue
          if (remindDate.getTime() > now.getTime()) continue  // 还未到提醒时间

          memosReminded++
          console.log(`[scheduledTasks] 备忘录提醒: memoId=${memo._id}`)
          // 推送备忘录提醒给备忘录创建者
          // 注：createMemo 写入字段名为 creatorId（非 createdBy）
          if (memo.creatorId) {
            const memoOpenId = await getUserOpenId(memo.creatorId)
            await pushSubscribeMessage(memoOpenId, TEMPLATE_ID_MEMO, 'pages/mailbox/index', {
              thing1: { value: (memo.title || '备忘提醒').slice(0, 20) },
              thing2: { value: '到时间啦，别忘了哦' },
            })
          }
          // 标记已提醒，避免重复推送
          await db.collection('memos').doc(memo._id).update({
            data: { reminded: true, remindedAt: db.serverDate() }
          })
        }

        // ── d) 周报/月报生成（幂等）──
        const dayOfWeek = now.getDay()    // 0=Sun
        const dayOfMonth = now.getDate()
        const reportHour = now.getHours()

        if (dayOfWeek === 1 && reportHour === 8) {
          // 周一 8 点 → 生成周报（幂等：查 reports 集合）
          const weekKey = getISOWeekKey(now)
          const existRes = await db.collection('reports')
            .where({ pairId, type: 'weekly', periodKey: weekKey })
            .limit(1)
            .get()

          if (existRes.data.length === 0) {
            reportsGenerated++
            console.log(`[scheduledTasks] 周报生成: pairId=${pairId} week=${weekKey}`)
            await db.collection('reports').add({
              data: {
                pairId,
                type: 'weekly',
                periodKey: weekKey,
                createdAt: db.serverDate(),
              },
            })
          }
        }

        if (dayOfMonth === 1 && reportHour === 8) {
          // 每月 1 号 8 点 → 生成月报（幂等）
          const monthKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`
          const existRes = await db.collection('reports')
            .where({ pairId, type: 'monthly', periodKey: monthKey })
            .limit(1)
            .get()

          if (existRes.data.length === 0) {
            reportsGenerated++
            console.log(`[scheduledTasks] 月报生成: pairId=${pairId} month=${monthKey}`)
            await db.collection('reports').add({
              data: {
                pairId,
                type: 'monthly',
                periodKey: monthKey,
                createdAt: db.serverDate(),
              },
            })
          }
        }

      } catch (pairErr) {
        console.error(`[scheduledTasks] pairId=${pairId} 处理失败:`, pairErr.message || pairErr)
        errors.push(`pairId=${pairId.substring(0, 8)}...: 处理失败`)
      }
    }

    // ── e) 配对码过期清理 ──
    const expiredRes = await db.collection('pairs')
      .where({
        codeUsed: false,
        codeExpireAt: _.lte(new Date()),
      })
      .get()

    for (const expired of expiredRes.data) {
      await db.collection('pairs').doc(expired._id).update({
        data: { expired: true }
      })
      codesCleaned++
    }

  } catch (err) {
    errors.push(`Fatal: ${err.message}`)
  }

  const duration = Date.now() - startTime

  return {
    code: 0,
    message: 'scheduled tasks completed',
    data: {
      duration,
      processedPairs,
      periodPushed,
      lettersDelivered,
      memosReminded,
      codesCleaned,
      reportsGenerated,
      errors: errors.length > 0 ? errors : undefined,
    }
  }
}
