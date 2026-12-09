#!/usr/bin/env node
/**
 * 和风天气 MCP Server
 * 提供实时天气查询和预报功能
 *
 * 环境变量:
 *   HEFENG_API_KEY - 和风天气 API Key (https://dev.qweather.com)
 */

const https = require('https');

const API_KEY = process.env.HEFENG_API_KEY || '';
const HEFENG_BASE = 'devapi.qweather.com';

// ---------- 和风天气 API 封装 ----------

function fetchQWeather(path) {
  return new Promise((resolve, reject) => {
    const url = `https://${HEFENG_BASE}${path}&key=${API_KEY}`;
    https.get(url, (res) => {
      let data = '';
      res.on('data', (chunk) => (data += chunk));
      res.on('end', () => {
        try {
          resolve(JSON.parse(data));
        } catch (e) {
          reject(new Error(`Parse error: ${data.slice(0, 200)}`));
        }
      });
    }).on('error', reject);
  });
}

// 城市名称 -> 城市ID (LocationID)
function getCityId(city) {
  return new Promise((resolve, reject) => {
    const url = `https://geoapi.qweather.com/v2/city/lookup?location=${encodeURIComponent(city)}&key=${API_KEY}`;
    https.get(url, (res) => {
      let data = '';
      res.on('data', (chunk) => (data += chunk));
      res.on('end', () => {
        try {
          const result = JSON.parse(data);
          if (result.code === '200' && result.location && result.location.length > 0) {
            resolve(result.location[0].id);
          } else {
            reject(new Error(`City not found: ${city}`));
          }
        } catch (e) {
          reject(new Error(`Parse error: ${data.slice(0, 200)}`));
        }
      });
    }).on('error', reject);
  });
}

// ---------- 工具定义 ----------

const TOOLS = [
  {
    name: 'get_current_weather',
    description: '获取指定城市的实时天气信息',
    inputSchema: {
      type: 'object',
      properties: {
        city: { type: 'string', description: '城市名称，如 "北京"、"上海"、"广州"' }
      },
      required: ['city']
    }
  },
  {
    name: 'get_weather_forecast',
    description: '获取指定城市未来3天的天气预报',
    inputSchema: {
      type: 'object',
      properties: {
        city: { type: 'string', description: '城市名称，如 "北京"、"上海"、"广州"' }
      },
      required: ['city']
    }
  }
];

// ---------- 工具处理函数 ----------

async function handleToolCall(name, args) {
  if (!API_KEY) {
    return { content: [{ type: 'text', text: '错误: 未配置 HEFENG_API_KEY。请先在 Trae Settings > MCP 中配置环境变量。' }], isError: true };
  }

  const city = args.city;
  if (!city) {
    return { content: [{ type: 'text', text: '错误: 请提供城市名称' }], isError: true };
  }

  try {
    const cityId = await getCityId(city);

    switch (name) {
      case 'get_current_weather': {
        const data = await fetchQWeather(`/v7/weather/now?location=${cityId}`);
        if (data.code !== '200') {
          return { content: [{ type: 'text', text: `查询失败: ${data.code}` }], isError: true };
        }
        const now = data.now;
        return {
          content: [{
            type: 'text',
            text: [
              `📍 ${city} 当前天气`,
              `━━━━━━━━━━━━━━━`,
              `🌡️ 温度: ${now.temp}°C (体感 ${now.feelsLike}°C)`,
              `☁️ 天气: ${now.text}`,
              `💧 湿度: ${now.humidity}%`,
              `🌬️ 风向: ${now.windDir} ${now.windScale}级`,
              `👁️ 能见度: ${now.vis}km`,
              `🕐 更新时间: ${now.obsTime}`
            ].join('\n')
          }]
        };
      }

      case 'get_weather_forecast': {
        const data = await fetchQWeather(`/v7/weather/3d?location=${cityId}`);
        if (data.code !== '200') {
          return { content: [{ type: 'text', text: `查询失败: ${data.code}` }], isError: true };
        }
        const lines = [`📍 ${city} 未来3天天气预报`, `━━━━━━━━━━━━━━━`];
        for (const day of data.daily) {
          lines.push(
            `\n📅 ${day.fxDate}`,
            `   ☁️ ${day.textDay} / ${day.textNight}`,
            `   🌡️ ${day.tempMin}°C ~ ${day.tempMax}°C`,
            `   🌬️ ${day.windDirDay} ${day.windScaleDay}级`,
            `   💧 湿度: ${day.humidity}%`,
            `   ☀️ 日出 ${day.sunrise} / 日落 ${day.sunset}`
          );
        }
        return { content: [{ type: 'text', text: lines.join('\n') }] };
      }

      default:
        return { content: [{ type: 'text', text: `未知工具: ${name}` }], isError: true };
    }
  } catch (err) {
    return { content: [{ type: 'text', text: `错误: ${err.message}` }], isError: true };
  }
}

// ---------- MCP JSON-RPC 协议处理 ----------

const serverInfo = { name: 'hefeng-weather', version: '1.0.0' };

function sendMessage(msg) {
  const line = JSON.stringify(msg);
  process.stdout.write(line + '\n');
}

function handleMessage(msg) {
  const { id, method, params } = msg;

  // 通知类消息不需要回复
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

// 发送初始日志（stderr 不会被 MCP 协议干扰）
process.stderr.write('和风天气 MCP Server 已启动\n');
