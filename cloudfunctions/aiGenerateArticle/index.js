const cloud = require('wx-server-sdk')
const { callDeepSeek } = require('./common/deepseek')
const { checkAiRateLimit } = require('./common/rateLimit')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()

function getTodayStr() {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

const TOPICS = [
  { key: 'cycle', title: '了解月经周期', prompt: '介绍月经周期的四个阶段（卵泡期、排卵期、黄体期、月经期），每个阶段的身体变化和感受' },
  { key: 'pain', title: '经期疼痛缓解', prompt: '介绍缓解经期疼痛的实用方法，包括饮食、运动、热敷、按摩等自然方法' },
  { key: 'nutrition', title: '经期营养饮食', prompt: '介绍经期前后应该补充哪些营养素，推荐适合的食物和应避免的食物' },
  { key: 'emotion', title: '经期情绪管理', prompt: '介绍经期前后的情绪波动原因（PMS），以及如何调节情绪、保持心情平稳' },
  { key: 'ovulation', title: '排卵期知识', prompt: '介绍排卵期的身体信号、计算方法，以及排卵期常见的身体反应' },
  { key: 'exercise', title: '经期运动指南', prompt: '介绍经期适合和不适合的运动类型，以及运动强度建议' },
  { key: 'sleep', title: '经期睡眠改善', prompt: '介绍经期影响睡眠的原因，以及改善睡眠质量的实用方法' },
  { key: 'skin', title: '经期皮肤护理', prompt: '介绍经期前后皮肤变化的原因，以及针对性的护肤建议' },
  { key: 'hygiene', title: '经期卫生护理', prompt: '介绍经期卫生用品的选择和使用注意事项，保持私处清洁健康' },
  { key: 'irregular', title: '月经不调调理', prompt: '介绍月经不调的常见原因，以及日常生活中如何调理周期' },
  { key: 'fertility', title: '生育健康知识', prompt: '介绍备孕期间的身体健康管理，叶酸补充、最佳受孕时间等' },
  { key: 'menopause', title: '更年期保健', prompt: '介绍更年期的常见症状和保健方法，帮助平稳度过' },
]

exports.main = async (event, context) => {
  const { action } = event
  const wxContext = cloud.getWXContext()
  const openId = wxContext.OPENID
  if (!openId) return { code: 1001, message: '未登录' }

  const rateCheck = await checkAiRateLimit(openId)
  if (!rateCheck.allowed) return { code: 4003, message: '请求过于频繁，请稍后再试' }

  // AI 服务是否可用
  const aiEnabled = !!process.env.DEEPSEEK_API_KEY

  try {
    const today = getTodayStr()

    if (action === 'list' || !action) {
      const existing = await db.collection('knowledge_articles')
        .where({ dateStr: today })
        .orderBy('createdAt', 'asc')
        .limit(10)
        .get()

      if (existing.data.length > 0) {
        return { code: 0, data: { list: existing.data, generated: false } }
      }

      // AI 不可用时返回 fallback 文章
      if (!aiEnabled) {
        return { code: 0, data: { list: getFallbackArticles(today), generated: false } }
      }

      const generated = await generateTodayArticles(today)
      return { code: 0, data: { list: generated, generated: true } }
    }

    if (action === 'regenerate') {
      // AI 不可用时返回 fallback 文章
      if (!aiEnabled) {
        return { code: 0, data: { list: getFallbackArticles(today), generated: false } }
      }
      // 生成新文章前清理当天已有记录，避免 DB 无限膨胀
      const deleteRes = await db.collection('knowledge_articles').where({ dateStr: today }).remove()
      console.log('[aiGenerateArticle] regenerate 清理当天旧记录:', deleteRes.stats.removed)
      const generated = await generateTodayArticles(today)
      return { code: 0, data: { list: generated, generated: true } }
    }

    if (action === 'detail') {
      const { articleId } = event
      if (!articleId) return { code: 1001, message: '缺少 articleId' }
      const res = await db.collection('knowledge_articles').doc(articleId).get()
      return { code: 0, data: { article: res.data } }
    }

    return { code: 1001, message: '无效的 action' }
  } catch (err) {
    console.error('[aiGenerateArticle] 失败:', err)
    console.error('[aiGenerateArticle] 失败详情:', err.message || err)
    return { code: 5001, message: '生成失败，请稍后重试' }
  }
}

async function generateTodayArticles(today) {
  const dayMs = new Date(today).getTime()
  const seed = Math.floor(dayMs / (1000 * 60 * 60 * 24))
  const count = 4
  const picked = []
  const used = new Set()
  for (let i = 0; i < count; i++) {
    const idx = (seed + i * 3) % TOPICS.length
    if (used.has(idx)) continue
    used.add(idx)
    picked.push(TOPICS[idx])
  }

  const results = []
  for (const topic of picked) {
    try {
      const article = await generateOneArticle(topic, today)
      if (article) results.push(article)
    } catch (e) {
      console.warn(`[aiGenerateArticle] 生成 ${topic.key} 失败:`, e.message)
    }
  }

  if (results.length === 0) {
    return getFallbackArticles(today)
  }
  return results
}

async function generateOneArticle(topic, today) {
  const messages = [
    {
      role: 'system',
      content: '你是一位专业的女性健康科普作者。请根据主题生成一篇通俗易懂的科普小短文。要求：1) 标题吸引人；2) 内容400-600字；3) 包含实用的建议；4) 语气温暖友好；5) 严格输出 JSON 格式：{"title":"...","summary":"...","content":"..."}，summary 不超过 60 字，content 用 \\n 分段。'
    },
    {
      role: 'user',
      content: `今天的主题：${topic.title}。请围绕"${topic.prompt}"生成一篇科普短文。日期：${today}。`
    },
  ]

  const text = await callDeepSeek(messages, { temperature: 0.85, maxTokens: 1600, timeout: 15000 })
  let parsed
  try {
    const jsonMatch = text.match(/\{[\s\S]*\}/)
    parsed = JSON.parse(jsonMatch ? jsonMatch[0] : text)
  } catch {
    parsed = { title: topic.title, summary: text.slice(0, 50), content: text }
  }

  try {
    await cloud.openapi.security.msgSecCheck({ content: String(parsed.title + parsed.summary + parsed.content).slice(0, 600) })
  } catch (secErr) {
    if (secErr.errCode === 87014) {
      return null
    }
    console.warn('[aiGenerateArticle] msgSecCheck 跳过:', secErr.errMsg || secErr.message)
  }

  const addRes = await db.collection('knowledge_articles').add({
    data: {
      title: parsed.title || topic.title,
      summary: parsed.summary || '',
      content: parsed.content || '',
      topicKey: topic.key,
      dateStr: today,
      createdAt: db.serverDate(),
    },
  })

  return {
    _id: addRes._id,
    title: parsed.title || topic.title,
    summary: parsed.summary || '',
    content: parsed.content || '',
    topicKey: topic.key,
    dateStr: today,
  }
}

function getFallbackArticles(today) {
  return [
    {
      title: '了解你的月经周期',
      summary: '月经周期是女性身体的重要节律，了解它有助于更好地照顾自己。',
      content: '月经周期通常为28天左右，分为四个阶段：\n\n1. 月经期（第1-5天）：子宫内膜脱落，出现经血。此时身体较为疲惫，应注意休息，避免剧烈运动。\n\n2. 卵泡期（第6-13天）：卵泡发育成熟，雌激素水平上升，精力逐渐恢复，皮肤状态较好。\n\n3. 排卵期（第14天前后）：卵子释放，部分女性会感到轻微腹痛。此时身体状态最佳，适合运动和社交。\n\n4. 黄体期（第15-28天）：孕激素水平升高，部分女性会出现PMS症状，如情绪波动、乳房胀痛等。\n\n记录周期有助于了解自己的身体节律，及时发现异常。',
      topicKey: 'cycle',
      dateStr: today,
    },
    {
      title: '经期疼痛的缓解方法',
      summary: '通过饮食、热敷、适度运动等自然方法可以有效缓解经期不适。',
      content: '经期疼痛是许多女性的常见困扰，以下是一些缓解方法：\n\n1. 热敷：用热水袋敷在小腹部，能促进血液循环，缓解子宫收缩引起的疼痛。\n\n2. 饮食调理：多喝温水，避免生冷、辛辣食物。可以喝些红糖姜茶、热牛奶。\n\n3. 适度运动：轻柔的瑜伽、散步有助于缓解疼痛，但避免剧烈运动。\n\n4. 按摩：轻柔按摩小腹部和腰部，能放松肌肉。\n\n5. 充足休息：保证睡眠，避免熬夜。\n\n如果疼痛严重影响生活，建议就医检查，排除子宫内膜异位症等疾病。',
      topicKey: 'pain',
      dateStr: today,
    },
  ]
}
