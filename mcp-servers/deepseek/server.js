#!/usr/bin/env node
/**
 * DeepSeek MCP Server
 * 提供 AI 对话、书信润色、诗歌生成等功能
 *
 * 环境变量:
 *   DEEPSEEK_API_KEY - DeepSeek API Key (https://platform.deepseek.com)
 */

const https = require('https');

const API_KEY = process.env.DEEPSEEK_API_KEY || '';
const DEEPSEEK_API = 'api.deepseek.com';

// ---------- DeepSeek API 调用 ----------

function chatCompletion(messages, options = {}) {
  return new Promise((resolve, reject) => {
    const body = JSON.stringify({
      model: options.model || 'deepseek-chat',
      messages,
      temperature: options.temperature ?? 0.7,
      max_tokens: options.max_tokens || 2048,
      stream: false
    });

    const req = https.request(
      {
        hostname: DEEPSEEK_API,
        path: '/chat/completions',
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${API_KEY}`,
          'Content-Length': Buffer.byteLength(body)
        }
      },
      (res) => {
        let data = '';
        res.on('data', (chunk) => (data += chunk));
        res.on('end', () => {
          try {
            const parsed = JSON.parse(data);
            if (parsed.error) {
              reject(new Error(`DeepSeek API 错误: ${parsed.error.message || JSON.stringify(parsed.error)}`));
            } else if (parsed.choices && parsed.choices.length > 0) {
              resolve(parsed.choices[0].message.content);
            } else {
              reject(new Error(`响应格式异常: ${data.slice(0, 200)}`));
            }
          } catch (e) {
            reject(new Error(`解析响应失败: ${data.slice(0, 200)}`));
          }
        });
      }
    );

    req.on('error', reject);
    req.write(body);
    req.end();
  });
}

// ---------- 工具定义 ----------

const TOOLS = [
  {
    name: 'chat',
    description: '与 DeepSeek AI 自由对话',
    inputSchema: {
      type: 'object',
      properties: {
        message: { type: 'string', description: '用户输入的消息' },
        system_prompt: { type: 'string', description: '系统提示词（可选）' }
      },
      required: ['message']
    }
  },
  {
    name: 'polish_letter',
    description: '润色书信内容，使其更温暖、优美',
    inputSchema: {
      type: 'object',
      properties: {
        content: { type: 'string', description: '原始书信内容' },
        tone: {
          type: 'string',
          description: '语气风格',
          enum: ['温暖', '浪漫', '简洁', '幽默']
        }
      },
      required: ['content']
    }
  },
  {
    name: 'generate_poem',
    description: '根据关键词生成一首短诗',
    inputSchema: {
      type: 'object',
      properties: {
        keywords: { type: 'string', description: '关键词，如 "思念 远方 秋天"' },
        format: {
          type: 'string',
          description: '诗歌格式',
          enum: ['现代诗', '古风诗', '短歌']
        }
      },
      required: ['keywords']
    }
  },
  {
    name: 'smart_memo',
    description: '将自然语言转换为结构化备忘录（提取待办事项和提醒时间）',
    inputSchema: {
      type: 'object',
      properties: {
        text: { type: 'string', description: '自然语言描述，如 "明天下午3点记得取快递"' }
      },
      required: ['text']
    }
  }
];

// ---------- 工具处理函数 ----------

async function handleToolCall(name, args) {
  if (!API_KEY) {
    return { content: [{ type: 'text', text: '错误: 未配置 DEEPSEEK_API_KEY。请先在 Trae Settings > MCP 中配置环境变量。' }], isError: true };
  }

  try {
    switch (name) {
      case 'chat': {
        const messages = [];
        if (args.system_prompt) {
          messages.push({ role: 'system', content: args.system_prompt });
        }
        messages.push({ role: 'user', content: args.message });
        const reply = await chatCompletion(messages);
        return { content: [{ type: 'text', text: reply }] };
      }

      case 'polish_letter': {
        const tone = args.tone || '温暖';
        const messages = [
          {
            role: 'system',
            content: `你是一个温馨的书信助手。请帮用户润色以下书信内容，保持原意但使表达更${tone}、自然。返回润色后的完整书信。`
          },
          { role: 'user', content: args.content }
        ];
        const reply = await chatCompletion(messages);
        return { content: [{ type: 'text', text: reply }] };
      }

      case 'generate_poem': {
        const format = args.format || '现代诗';
        const messages = [
          {
            role: 'system',
            content: `你是一个温暖的诗人。请根据关键词创作一首${format}，主题与异地恋、思念、温暖相关。诗歌要优美自然，不肉麻。`
          },
          { role: 'user', content: `关键词: ${args.keywords}` }
        ];
        const reply = await chatCompletion(messages, { temperature: 0.9, max_tokens: 1024 });
        return { content: [{ type: 'text', text: reply }] };
      }

      case 'smart_memo': {
        const messages = [
          {
            role: 'system',
            content: '你是一个备忘录解析助手。从用户的自然语言中提取待办事项和提醒时间，以JSON格式返回：{"title": "事项标题", "description": "详细描述", "remindAt": "提醒时间（ISO格式或相对时间描述）"}。如果无法确定时间，remindAt设为null。只返回JSON，不要其他文字。'
          },
          { role: 'user', content: args.text }
        ];
        const reply = await chatCompletion(messages, { temperature: 0.3, max_tokens: 512 });
        return { content: [{ type: 'text', text: reply }] };
      }

      default:
        return { content: [{ type: 'text', text: `未知工具: ${name}` }], isError: true };
    }
  } catch (err) {
    return { content: [{ type: 'text', text: `错误: ${err.message}` }], isError: true };
  }
}

// ---------- MCP JSON-RPC 协议处理 ----------

const serverInfo = { name: 'deepseek', version: '1.0.0' };

function sendMessage(msg) {
  const line = JSON.stringify(msg);
  process.stdout.write(line + '\n');
}

function handleMessage(msg) {
  const { id, method, params } = msg;

  if (method === 'notifications/initialized' || method.startsWith('notifications/')) {
    return;
  }

  switch (method) {
    case 'initialize':
      sendMessage({
        jsonrpc: '2.0',
        id,
        result: {
          protocolVersion: '2024-11-05',
          capabilities: { tools: {} },
          serverInfo
        }
      });
      break;

    case 'tools/list':
      sendMessage({
        jsonrpc: '2.0',
        id,
        result: { tools: TOOLS }
      });
      break;

    case 'tools/call': {
      const { name, arguments: args } = params;
      handleToolCall(name, args || {}).then((result) => {
        sendMessage({
          jsonrpc: '2.0',
          id,
          result: {
            content: result.content,
            isError: result.isError
          }
        });
      });
      break;
    }

    default:
      sendMessage({
        jsonrpc: '2.0',
        id,
        error: { code: -32601, message: `Method not found: ${method}` }
      });
  }
}

// ---------- 启动 ----------

let buffer = '';
process.stdin.on('data', (chunk) => {
  buffer += chunk.toString();
  const lines = buffer.split('\n');
  buffer = lines.pop() || '';
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    try {
      handleMessage(JSON.parse(trimmed));
    } catch (e) {
      // 忽略解析错误
    }
  }
});

process.stdin.on('end', () => {
  process.exit(0);
});

process.stderr.write('DeepSeek MCP Server 已启动\n');
