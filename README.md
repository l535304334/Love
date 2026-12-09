# 两地 Love 💌

> 异地恋大学生日常陪伴小程序 — 见字如面，远距离的温暖陪伴

[![Taro 4.2](https://img.shields.io/badge/Taro-4.2.0-6782E3?logo=taro)](https://taro.jd.com/)
[![React 18](https://img.shields.io/badge/React-18.2-61DAFB?logo=react)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.3_strict-3178C6?logo=typescript)](https://www.typescriptlang.org/)
[![Zustand](https://img.shields.io/badge/Zustand-4.5-9966CC)](https://zustand-demo.pmnd.rs/)
[![CloudBase](https://img.shields.io/badge/CloudBase-WX-07C160?logo=wechat)](https://cloud.weixin.qq.com/)
[![DeepSeek](https://img.shields.io/badge/AI-DeepSeek-536DFE)](https://deepseek.com/)
[![License](https://img.shields.io/badge/License-MIT-green)](./LICENSE)

## 项目简介

**两地 Love** 是一款基于微信小程序的异地恋情侣陪伴工具。通过**书信交流、心情记录、经期关怀、AI 智能助手**等功能，帮助异地情侣建立日常连接，让距离不再成为障碍。

项目名称灵感来源于鲁迅与许广平的通信集《两地书》——"见字如面，纸短情长"。

## 项目背景

本项目是面向异地恋大学生的微信小程序实践：以书信、留言、纪念日、经期关怀、共享备忘等轻量功能，解决异地情侣日常陪伴与信息同步的问题。项目采用 Taro + React + 微信云开发，业务数据与 AI 能力均通过云函数访问；仓库不包含任何真实云环境配置，使用者需自行创建环境后运行。

### 核心亮点

- 🏗️ **分层架构** — 页面（函数组件 + Hooks）→ Zustand Store → Service 层（类型化云函数/DB 入口）→ CloudBase，页面零裸调用
- 🤖 **AI 深度集成** — 9 个 AI 云函数（DeepSeek），涵盖书信润色、诗歌生成、备忘提取、健康建议等
- 🔒 **安全优先** — 全量云函数服务端鉴权（OpenID）、字段白名单、内容安全审核、AI 频率限制、Prompt 注入防护
- 🔐 **隐私合规** — 用户主动勾选《用户服务协议》和《隐私政策》，游客模式可先体验再登录
- 🎨 **设计系统** — 马卡龙视觉语言，全量 CSS Variables design tokens（改主题只需改一个文件）
- 📦 **工程化** — TypeScript strict 0 error，ESLint，Vitest，Terser 生产优化

## 系统架构

```mermaid
flowchart TB
    subgraph client["微信小程序客户端 (Taro 4 + React 18)"]
        pages["20 个页面（5 Tab + 15 子页）<br/>函数组件 + Taro Hooks"]
        stores["Zustand Store × 4<br/>user / partner / unread / tab"]
        services["Service 层 src/services/<br/>api.ts 类型化云函数入口 · db.ts 客户端直查 · cloud.ts 统一错误处理"]
        pages --> stores --> services
    end
    subgraph cloud["微信云开发 CloudBase"]
        fns["26 个云函数<br/>17 业务 + 9 AI"]
        db[("云数据库 × 22 集合")]
        storage[("云存储<br/>照片 / 头像")]
        fns --> db
    end
    services --> fns
    services -->|"安全规则约束的直查"| db
    services --> storage
    fns --> deepseek["DeepSeek Chat API"]
    fns --> hefeng["和风天气 API"]
```

**关键设计决策**（详见 [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)）：

| 决策 | 选择 | 理由 |
|------|------|------|
| 鉴权 | 服务端 OpenID 推导 | 不信任前端传入 userId，防止越权 |
| 数据访问 | Service 层单点收敛 | 页面禁止裸调 `callFunction`/`database()`，错误处理统一 |
| AI 调用 | 云函数中转 | API Key 不落客户端，可加频控与内容安全 |
| 消息删除 | per-user `deletedBy[]` 软删除 | 配对双方独立删除，互不影响 |
| 状态管理 | Zustand selector 订阅 | 轻量、精确重渲染、无 Provider |

## 技术栈

| 层级 | 技术 | 说明 |
|------|------|------|
| 框架 | Taro 4.2 + React 18 | 跨端小程序开发（weapp + h5） |
| 语言 | TypeScript 5.3 (strict) | 类型安全，0 error |
| 状态管理 | Zustand 4.5 | 轻量响应式 |
| 样式 | SCSS + CSS Variables | 马卡龙设计系统，design tokens |
| 后端 | 微信云开发 CloudBase | 云函数 + 云数据库 + 云存储 |
| AI | DeepSeek Chat API | 9 个 AI 场景 |
| 天气 | 和风天气 API | 对方城市天气 |
| 测试 | Vitest | 单元测试（42 用例，覆盖工具函数与 Service 核心） |
| 构建 | Webpack 5 + Terser | Tree-shaking + console 移除 |

## 功能一览

| 模块 | 能力 |
|------|------|
| 📮 书信交流 | 撰写/定时发送、AI 润色/开头/语感检查/诗歌生成、已读回执、per-user 软删除 |
| 💬 日常留言 | 即时留言（乐观更新）、编辑已发留言、订阅消息推送 |
| 😊 心情记录 | Emoji + 文字 + 活动、历史时间线、对方心情实时展示、自动清理旧记录 |
| 📅 纪念日 & 打卡 | 恋爱天数/生日倒计时、自定义纪念日、每日/自由打卡、连续天数里程碑、AI 建议 |
| 🤰 经期关怀 | 经期日历、预测提醒（避开上课时段）、男方关怀备注、AI 健康建议、每日科普文章 |
| 📦 取件提醒 | 外卖/快递提醒、常用地址/商品收藏、状态切换 |
| 📝 共享备忘录 | 待办管理、精确到分钟的提醒、AI 自然语言提取 |
| 📸 照片分享 | 相册上传（循环压缩至 500KB）、照片备注 |
| 🎵 一起看/听 | 记录 + 跳转腾讯视频/酷狗音乐小程序 |
| 📚 课程管理 | 节次模板、课程表编辑、对方课程同步展示 |

## 项目结构

```
ldr-app/
├── src/
│   ├── pages/                  # 20 个页面（5 Tab + 15 子页），全部函数组件
│   ├── components/             # 15 个共享组件
│   ├── services/               # 数据访问层 ★
│   │   ├── cloud.ts            #   callCloud<T>() 统一入口 + ok() 类型守卫
│   │   ├── api.ts              #   ~45 个类型化云函数入口（与后端契约一一对应）
│   │   └── db.ts               #   ~20 个客户端数据库直查/直写封装
│   ├── stores/                 # Zustand store × 4
│   ├── hooks/                  # useTabPage / usePullRefresh / useNetworkStatus
│   ├── types/                  # 共享类型（models.ts 领域模型 / cloud.ts API 契约）
│   ├── utils/                  # date / toast / dialog / animation / guest
│   ├── styles/                 # 设计系统（variables.scss = design tokens 单一来源）
│   ├── custom-tab-bar/         # 自定义浮动 TabBar
│   └── config/                 # 云环境 ID、订阅消息模板 ID
├── cloudfunctions/             # 26 个云函数（17 业务 + 9 AI）
│   └── common/                 # 共享模块（deepseek.js / rateLimit.js）
├── config/                     # Taro 构建配置
├── docs/                       # 📚 完整文档（见下方导航）
├── mcp-servers/                # 本地 MCP 服务器（开发期 AI 工具链）
└── project.config.json         # 微信小程序配置
```

## 快速启动

**环境要求**：Node.js ≥ 20、npm ≥ 10、微信开发者工具；云开发环境需自行创建。

```bash
# 1. 安装依赖
npm ci

# 2. 微信小程序开发模式（产物在 dist/，用微信开发者工具导入）
npm run dev:weapp

# 3. 质量检查
npm run typecheck && npm run lint && npm test
```

首次运行需要配置云环境（环境 ID、云函数环境变量、数据库安全规则、订阅消息模板）——
**完整步骤见 [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md)**，本地开发约定见 [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md)。

### 本仓库的配置状态

本仓库是**配置模板**，不包含任何真实环境：

- `project.config.json` 中的 `appid` 为 `YOUR_APP_ID`，需替换为你的小程序 AppID。
- `src/config/cloud.ts` 中的 `CLOUD_ENV_ID` 为 `YOUR_CLOUDBASE_ENV_ID`，订阅消息模板与第三方小程序 AppID 也均为占位符。
- `.env.example` 列出云函数所需的环境变量（DeepSeek、和风天气、管理密钥、模板 ID），真实值只配置在云开发控制台。
- 未完成上述配置时，小程序无法连接云环境，页面可构建但不能正常读写云端数据；这是预期行为，不是运行故障。

## 测试

```bash
npm ci
npm run typecheck   # TypeScript 类型检查
npm run lint        # ESLint
npm test            # Vitest 单元测试
npm run build:weapp # 微信小程序生产构建
```

> 当前仓库未配置真实 AppID/CloudBase 环境，因此上述命令只验证代码、类型、单元测试与构建产物；真机云端联调需在你自己的环境中完成。

## 📚 文档导航

| 文档 | 内容 |
|------|------|
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | 系统架构、数据流、Service 层约定、技术决策记录 |
| [docs/PAGES.md](docs/PAGES.md) | 20 个页面的功能、数据源与关键流程 |
| [docs/CLOUD_FUNCTIONS.md](docs/CLOUD_FUNCTIONS.md) | 26 个云函数清单、鉴权架构、错误码、定时任务 |
| [docs/DATABASE.md](docs/DATABASE.md) | 22 个集合的字段设计与索引建议 |
| [docs/AI_MODULES.md](docs/AI_MODULES.md) | 9 个 AI 云函数的 Prompt 设计与防护 |
| [docs/SECURITY.md](docs/SECURITY.md) | 安全设计总览（鉴权/越权防护/内容安全/隐私合规） |
| [docs/DATABASE_SECURITY_RULES.md](docs/DATABASE_SECURITY_RULES.md) | 数据库安全规则配置清单（部署必读） |
| [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md) | 开发指南：环境、脚本、编码约定、常见任务 |
| [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) | 部署指南：云环境、环境变量、云函数、触发器 |
| [docs/TROUBLESHOOTING.md](docs/TROUBLESHOOTING.md) | 常见问题排查 |
| [docs/ROADMAP.md](docs/ROADMAP.md) | 版本规划与已知限制 |
| [CONTRIBUTING.md](CONTRIBUTING.md) | 贡献指南与提交规范 |
| [CHANGELOG.md](CHANGELOG.md) | 版本历史 |
| [RELEASE.md](RELEASE.md) | 当前版本发布说明 |
| [docs/archive/](docs/archive/) | 历史设计规格与阶段报告（不再维护） |

## 界面截图

> 截图中的昵称、头像、日期、位置、课程、关系天数与经期日历均为演示用虚构数据，作者已确认可公开；截图不含真实账号、密码、Token 或二维码。截图仅用于展示页面结构，不代表任何真实用户。

### 引导页

<p align="center">
  <img src="docs/assets/screenshots/ldr-app-guide-1.png" width="260" alt="引导页 - 写给远方的你" />
  <img src="docs/assets/screenshots/ldr-app-guide-2.png" width="260" alt="引导页 - 分享日常" />
  <img src="docs/assets/screenshots/ldr-app-guide-3.png" width="260" alt="引导页 - 一起倒数" />
</p>

### 首页 · 信箱 · 写信

<p align="center">
  <img src="docs/assets/screenshots/ldr-app-home.png" width="260" alt="首页 Dashboard" />
  <img src="docs/assets/screenshots/ldr-app-mailbox.png" width="260" alt="信箱页" />
  <img src="docs/assets/screenshots/ldr-app-letter-compose.png" width="260" alt="写信页（AI 功能）" />
</p>

### 登录 · 经期关怀 · 打卡

<p align="center">
  <img src="docs/assets/screenshots/ldr-app-login.png" width="260" alt="登录页" />
  <img src="docs/assets/screenshots/ldr-app-care.png" width="260" alt="经期关怀" />
  <img src="docs/assets/screenshots/ldr-app-checkin.png" width="260" alt="打卡页面" />
</p>

### 游客模式

<p align="center">
  <img src="docs/assets/screenshots/ldr-app-guest-home.png" width="260" alt="游客模式首页" />
</p>

## 已知限制

- 本仓库未配置真实小程序 AppID、CloudBase 环境 ID 或 API Key，克隆后不能直接连接云端；需按 `docs/DEPLOYMENT.md` 自行创建环境。
- 9 个 AI 云函数依赖 `DEEPSEEK_API_KEY`，天气功能依赖 `HEFENG_API_KEY`；未配置时相关功能不可用。
- 订阅消息、微信登录、支付/订阅类能力需要在微信公众平台完成配置，无法在纯本地构建中验证。
- 截图与 `samples` 类演示数据为虚构内容，不对应真实用户或真实业务数据。
- 真机预览、云函数触发器与数据库安全规则需要在微信开发者工具/云控制台验证；本仓库只提供代码与配置模板。

## License

[MIT](./LICENSE) © 2026 l535304334

---

**两地 Love** — 见字如面，让距离不再是问题 ❤️
