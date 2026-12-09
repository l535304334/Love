/**
 * DeepSeek AI 调用公共模块
 *
 * 所有 AI 云函数共享此模块，避免 callDeepSeek 实现重复。
 * 部署时需确保 cloudfunctions/common/ 目录被包含在函数包中。
 *
 * @param {object} messages - Chat messages array [{role, content}, ...]
 * @param {object} [options]
 * @param {number} [options.temperature=0.8]
 * @param {number} [options.maxTokens=1024]
 * @param {number} [options.timeout=10000] - 请求超时 ms
 * @returns {Promise<string>} AI 返回的文本内容
 * @throws {Error} NETWORK_ERROR | AI_API_ERROR | PARSE_ERROR
 */
function callDeepSeek(messages, options = {}) {
  const {
    temperature = 0.8,
    maxTokens = 1024,
    timeout = 10000,
  } = options

  const https = require('https')

  return new Promise((resolve, reject) => {
    const data = JSON.stringify({
      model: 'deepseek-chat',
      messages,
      temperature,
      max_tokens: maxTokens,
    })
    const req = https.request({
      hostname: 'api.deepseek.com',
      path: '/v1/chat/completions',
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${process.env.DEEPSEEK_API_KEY}`,
      },
    }, (res) => {
      let body = ''
      res.on('data', chunk => body += chunk)
      res.on('end', () => {
        try {
          const json = JSON.parse(body)
          if (json.error) {
            reject(new Error('AI_API_ERROR'))
            return
          }
          resolve(json.choices?.[0]?.message?.content || '')
        } catch { reject(new Error('PARSE_ERROR')) }
      })
    })
    req.on('error', () => reject(new Error('NETWORK_ERROR')))
    req.setTimeout(timeout, () => {
      req.destroy()
      reject(new Error('NETWORK_ERROR'))
    })
    req.write(data)
    req.end()
  })
}

module.exports = { callDeepSeek }
