# 云函数说明

## 鉴权架构

所有云函数统一通过 `cloud.getWXContext().OPENID` 获取调用者身份，**不信任前端传入的 userId**。

```
1. cloud.getWXContext().OPENID → 获取微信 OpenID
2. users.where({openId}).get() → 查到 userId + pairId
3. 校验 pairId 归属 → 防止跨配对越权
4. 执行数据操作
```

## 函数清单（26 个）

### 认证与用户

| 函数 | 说明 | 入参 | 出参 |
|------|------|------|------|
| `login` | 微信登录，查/建用户 | `{ code }` | `{ userId, isNewUser, nickname, ... }` |
| `getUserProfile` | 获取用户+配对+对方完整信息 | `{}` | `{ userId, pairId, partnerId, partnerBirthday, isPaired, ... }` |
| `saveProfile` | 保存个人资料+关系信息 | `{ nickname, birthday, togetherDate, ... }` | `{ userId, pairId, partner }` |
| `generatePairCode` | 生成 6 位配对码（24h 过期） | `{}` | `{ code, pairId, codeExpireAt }` |
| `joinPair` | 使用配对码加入 | `{ code }` | `{ pairId, partnerNickname, ... }` |

### 通信

| 函数 | 说明 | 入参 | 出参 | 安全审查 |
|------|------|------|------|---------|
| `sendLetter` | 发送书信（支持定时） | `{ pairId, format, title, content, scheduledAt? }` | `{ letterId }` | ✅ msgSecCheck |
| `sendNote` | 发送留言 | `{ pairId, content }` | `{ noteId }` | ✅ msgSecCheck |
| `getMailbox` | 信箱数据查询 | `{ action, tab?, pairId?, letterId?, dayOfWeek? }` | `{ list, unreadCounts, letter, mood, checkins, courses, partnerInfo }` | — |
| `updateMessage` | 消息状态更新 | `{ action, collection, messageId, pairId? }` | `{ status, done }` | — |
| `migrateReadState` | 一次性数据迁移 | `{ adminSecret }` | `{ migrated }` | 🔐 ADMIN_SECRET |

### 生活记录

| 函数 | 说明 | 入参 | 安全审查 |
|------|------|------|---------|
| `saveMood` | 保存/删除/清理心情 | `{ emoji, mood, activity }` 或 `{ action: 'delete', moodId }` 或 `{ action: 'cleanup' }` | ✅ msgSecCheck |
| `updatePeriod` | 经期数据管理（含删除） | `{ recordId?, startDate, endDate, symptoms, notes, action }` action: list/delete/addNote | ✅ msgSecCheck |
| `createPickup` | 创建/编辑取件提醒 | `{ pickupId?, type, address, ... }` | ✅ msgSecCheck |
| `createMemo` | 创建/编辑备忘录 | `{ memoId?, title, description, remindAt }` | ✅ msgSecCheck |
| `manageRecord` | 通用记录 CRUD | `{ action, collection, id?, data? }` | ✅ 字段白名单 + 创建者校验 |

### 工具

| 函数 | 说明 | 外部依赖 |
|------|------|---------|
| `getWeather` | 获取城市天气（5min 缓存，300+ 城市 ID 映射） | 和风天气 API |
| `scheduledTasks` | 定时任务（每 5min） | — |

### AI 功能

| 函数 | 说明 | 频率限制 |
|------|------|---------|
| `aiCheckTone` | 书信语感检查 | ✅ |
| `aiPolishLetter` | 书信润色 + 开头生成 | ✅ |
| `aiExtractMemo` | 自然语言提取备忘 | ✅ |
| `aiGeneratePoem` | 异地恋诗歌生成 | ✅ |
| `aiGenerateReport` | 周报/月报生成 | ✅ |
| `aiHealthAdvice` | 经期健康建议 | ✅ |
| `aiSuggestCheckin` | 打卡项推荐 | ✅ |
| `aiSuggestWish` | 愿望推荐 | ✅ |
| `aiGenerateArticle` | 科普文章生成（每日 4 篇） | ✅ |

> AI 函数详细说明见 [`docs/AI_MODULES.md`](AI_MODULES.md)

## 错误码规范

| 码 | 含义 |
|----|------|
| `0` | 成功 |
| `1001` | 未登录 / 参数缺失 |
| `1002` | 无效参数 / 未配对 |
| `1003` | 不支持的操作 |
| `2001` | 用户不存在 |
| `2002` | 未配对 |
| `3001` | 记录不存在 / 内容违规 |
| `3002` | 无权限 |
| `4001` | AI 不可用 |
| `4002` | AI 解析失败 |
| `4003` | 频率限制 / 配对码无效 |
| `5000` | 服务器错误 |
| `5001` | 服务未配置 |
| `6001` | 待确认 |

## 定时任务 (scheduledTasks)

| 任务 | 触发条件 | 说明 |
|------|---------|------|
| 经期提醒 | 预测日前一天 + 当天（避开上课时段） | 推送订阅消息给男方 |
| 定时书信送达 | `scheduledAt ≤ now` | 标记 deliveredAt + 推送通知 |
| 备忘录提醒 | `remindAt ≤ now` | 推送订阅消息，标记 reminded |
| 周报生成 | 周一 8:00 | 幂等（按 ISO 周号去重） |
| 月报生成 | 每月 1 日 8:00 | 幂等（按 YYYY-MM 去重） |
| 配对码清理 | 每次执行 | 标记过期配对码 |

## 共享模块

| 模块 | 路径 | 功能 |
|------|------|------|
| `deepseek.js` | `cloudfunctions/common/` | AI API 调用封装（9 个函数共享） |
| `rateLimit.js` | `cloudfunctions/common/` | 滑动窗口频率限制（AI 函数共享） |

## 部署注意事项

- AI 函数通过 `require('../common/deepseek')` 引用共享模块，但微信上传云函数时**只打包函数自身目录**。
  部署 AI 函数前需将 `common/` 复制进该函数目录（仓库中 `aiGenerateArticle/common/` 即此模式的示例），
  否则云端报 `Cannot find module '../common/deepseek'`。完整部署流程见 [DEPLOYMENT.md](DEPLOYMENT.md#4-部署云函数)。
- `scheduledTasks` 需在控制台配置定时触发器（每 5 分钟：`0 */5 * * * * *`）。
- 各函数 `config.json` 已配置超时时间，云端安装依赖上传即可（`wx-server-sdk ~2.6.3`）。
