/**
 * AI API 频率限制公共模块
 *
 * 使用 CloudBase 数据库记录每次 AI 调用，按 openId + 1 分钟滑动窗口限制。
 * DB 失败时 fail-open（允许通过），避免限流服务故障阻塞正常用户。
 */

const AI_MAX_CALLS_PER_MINUTE = 10
const AI_WINDOW_MS = 60 * 1000

/**
 * 检查 AI API 调用频率
 * @param {string} openId - 用户 openId
 * @returns {Promise<{allowed: boolean, remaining: number}>}
 */
async function checkAiRateLimit(openId) {
  const cloud = require('wx-server-sdk')
  cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
  const db = cloud.database()
  const _ = db.command
  const now = Date.now()
  const windowStart = now - AI_WINDOW_MS

  try {
    const countRes = await db.collection('rate_limits')
      .where({ openId, type: 'ai', timestamp: _.gte(windowStart) })
      .count()

    if (countRes.total >= AI_MAX_CALLS_PER_MINUTE) {
      return { allowed: false, remaining: 0 }
    }

    await db.collection('rate_limits').add({
      data: { openId, type: 'ai', timestamp: now },
    })

    return { allowed: true, remaining: AI_MAX_CALLS_PER_MINUTE - countRes.total - 1 }
  } catch (e) {
    // 限流检查失败时 fail-open，避免阻止正常用户
    console.warn('[rateLimit] 检查失败，放行:', e.message || e)
    return { allowed: true, remaining: -1 }
  }
}

module.exports = { checkAiRateLimit }
