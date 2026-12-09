# CloudBase 数据库安全规则配置参考

> 本文档定义所有集合的安全规则，需在[微信云开发控制台](https://console.cloud.tencent.com/tcb) → 数据库 → 安全规则中逐一配置。
> 规则未部署到生产环境前，项目不可上线。

## 规则总览

| 集合 | 客户端读 | 客户端写 | 说明 |
|------|---------|---------|------|
| `users` | `doc._openid == auth.openid` | `false` | 仅本人可读，写操作由云函数管理 |
| `pairs` | `false` | `false` | 最高安全级别，所有操作由云函数管理 |
| `notes` | `false` | `false` | 所有操作由 `sendNote`/`getMailbox`/`updateMessage` 管理 |
| `letters` | `false` | `false` | 所有操作由 `sendLetter`/`getMailbox`/`updateMessage` 管理 |
| `pickup_reminders` | `false` | `false` | 所有操作由 `createPickup`/`manageRecord` 管理 |
| `period_data` | `false` | `false` | 所有操作由 `updatePeriod` 管理 |
| `memos` | `doc.pairId == auth.openId`（通过 pairId 间接） | `false` | 读需通过云函数，客户端写已迁移到 `manageRecord.add` |
| `moods` | `doc.userId == auth.uid`（通过 _openid 间接） | `false` | 读通过 `saveMood`/直接查询，写/删已迁移到 `saveMood` |
| `photos` | `doc.pairId == auth.openId`（需跨表查 pairId） | `false` | 新建/删除均由 `manageRecord` 管理 |
| `anniversaries` | `doc.pairId == auth.openId`（需跨表查 pairId） | `false` | v2.1.0 起创建/更新/删除均由 `manageRecord` 管理 |
| `wishes` | `doc.pairId == auth.openId`（需跨表查 pairId） | `false` | v2.1.0 起创建/更新/删除均由 `manageRecord` 管理 |
| `together_records` | `doc.pairId == auth.openId`（需跨表查 pairId） | `false` | v2.1.0 起创建由 `manageRecord` 管理 |
| `checkin_items` | `doc.pairId == auth.openId`（需跨表查 pairId） | `doc.pairId == auth.openId` | CRUD 由客户端管理，需严格 pairId 隔离 |
| `checkin_records` | `doc.pairId == auth.openId`（需跨表查 pairId） | `doc.pairId == auth.openId` | CRUD 由客户端管理，需严格 pairId 隔离 |
| `courses` | `doc.userId == auth.uid` | `doc.userId == auth.uid` | 用户仅操作自己的课程 |
| `schedule_templates` | `doc.userId == auth.uid` | `doc.userId == auth.uid` | 用户仅操作自己的模板 |
| `notification_settings` | `doc.userId == auth.uid` | `doc.userId == auth.uid` | 用户仅操作自己的通知设置 |
| `weather_cache` | `true` | `false` | 公开只读缓存，写由 `getWeather` 管理 |
| `knowledge_articles` | `true` | `false` | 公开科普文章，写由 `aiGenerateArticle` 管理 |
| `reports` | `doc.pairId == auth.openId`（需跨表查 pairId） | `false` | 仅读，写由 `scheduledTasks` 管理 |
| `notification_logs` | `false` | `false` | 由 `scheduledTasks` 管理 |
| `rate_limits` | `false` | `false` | 由 `common/rateLimit.js` 管理，需设置 `timestamp` TTL 索引（60s） |

## 部署前检查清单

- [ ] `pairs` 集合：客户端读写均为 `false`
- [ ] `notes` / `letters` / `pickup_reminders` / `period_data`：客户端读写均为 `false`
- [ ] `users` 集合：仅 `doc._openid == auth.openid` 可读
- [ ] `checkin_items` / `checkin_records`：pairId 级读写隔离
- [ ] `courses` / `schedule_templates` / `notification_settings`：userId 级读写隔离
- [ ] `wishes` / `anniversaries` / `together_records`：客户端读为 pairId 隔离，写为 `false`（v2.1.0 起写操作全部经云函数）
- [ ] `weather_cache` / `knowledge_articles`：公开读，写为 `false`
- [ ] `rate_limits` 集合已创建，`timestamp` 字段有 TTL 索引（过期时间 60s）

## 风险说明

- 目前由客户端直接写入的集合共 5 类（全量 CRUD）：`checkin_items`、`checkin_records`、`courses`、`schedule_templates`、`notification_settings`。
  这些集合依赖 CloudBase 控制台配置的安全规则，无法从源代码审计；配置不当可能导致越权访问。
- `wishes` / `anniversaries` / `together_records` 自 v2.1.0 起创建已迁移到 `manageRecord`（服务端鉴权 + 字段白名单），客户端写可安全配置为 `false`。
- 长期方向：将剩余客户端直写迁移到云函数管理，见 [ROADMAP.md](ROADMAP.md)。
