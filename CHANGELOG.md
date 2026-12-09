# Changelog

## [2.1.0] - 2026-07-26 — Post-Release Hardening

### Security
- **客户端直写收敛**：`wishes` / `anniversaries` / `together_records` 的创建从客户端 `db.add` 迁移到 `manageRecord` 云函数（服务端鉴权 + 字段白名单 + pairId/createdBy 服务端注入）；三个集合的数据库安全规则客户端写可收紧为 `false`，`services/db.ts` 删除对应 3 个写入函数

### Performance
- **首页 30s 新鲜度窗口**：`useHomeData` 记录上次全量拉取时间，30s 内切回首页跳过 `syncFromCloud` + 7 路云函数调用（下拉刷新不受限）——Tab 高频切换场景的云调用量显著下降

### Code Quality
- **ESLint 清零**：修复升级版 `eslint-plugin-react-hooks` v7 揭示的 13 处问题——us 五个子 Tab 与信箱页的「effect 内同步 setState」重构为首载-only loading（顺带消除每次切回 Tab 的加载态闪烁）；`Date.now()` 相关非纯调用提升为模块级工具函数（配对码倒计时、乐观打卡记录、照片路径）
- **测试 28 → 42 用例**：新增 `services/cloud.test.ts`（callCloud 网络异常映射/结构校验/ok 类型守卫，mock Taro.cloud）与 `utils/date.test.ts`（Date|number 双入参、isToday/isYesterday 边界）

### Chore
- 版本号对齐：`package.json` 1.0.0 → 2.1.0
- 新增 GitHub Issue / PR 模板（`.github/`）
- 清理已有内容目录的 5 个 `.gitkeep` 占位文件
- `.gitignore` 补充 AI 工具链本地状态与个人截图素材目录（隐私保护）

## [2.0.0] - 2026-07-26 — Architecture Modernization

### Architecture
- **全量 Hooks 化**：28 个 class 组件（20 页面 + 6 个 us Tab + custom-tab-bar + App）全部改写为函数组件 + Taro hooks（useDidShow/useLoad/useShareAppMessage），移除 `subscribe + forceUpdate` 手写订阅 hack，Zustand 改用原生 selector 订阅；唯一保留 class 的是 ErrorBoundary（componentDidCatch 仅 class 支持）
- **新增 Service 层**（`src/services/`）：
  - `cloud.ts`：`callCloud<T>()` 统一云函数入口（永不 throw，网络异常映射为 code=-1）+ `ok()` 类型守卫
  - `api.ts`：约 45 个类型化云函数入口，与 cloudfunctions 契约一一对应，消灭页面里 69 处裸 `Taro.cloud.callFunction`
  - `db.ts`：客户端数据库直查收敛（打卡/愿望/相册/课程/模板等约 20 个类型化查询），消灭页面里 20 处裸 `Taro.cloud.database()`
- **类型收敛**：信箱消息/心情/文章/提醒设置等模型统一到 `types/models.ts`，删除 `types/cloud.ts` 中 5 个死类型与页面本地重复定义；`LoginData`/`PairResultData`/`UserProfileData` 按云函数真实响应补全

### Refactoring
- 首页 931 行 → 拆为 index + useHomeData（数据编排 hook）+ OverviewSection + QuickActions + mock.ts，游客模式与正式模式共用同一渲染树（删除约 180 行复制的 renderGuestMode）
- 新增共享组件 GuestPlaceholder（信箱/我们两页的游客空状态从各自 60 行 SCSS 收敛为一个组件）
- 新增 hooks：useTabPage（TabBar 高亮同步）、usePullRefresh（下拉刷新样板）
- 新增 utils/dialog.ts `confirmDialog()`：Promise 化确认弹窗，统一品牌确认色，替换 10+ 处 showModal 回调样板
- letter-compose 四个 AI 动作合并为配置表驱动的单个 `runAi()`
- 日期工具补充 `isToday`/`isYesterday`，`formatTimeMD/HM` 兼容云数据库 Date 对象

### Design System
- 页面/组件 SCSS 全量接入 design tokens：品牌色字面量（#FF8FAB 等 13 色，约 600 处）替换为 `var(--color-*)` CSS 变量

### Cloud Functions
- 全量审计 26 个云函数：鉴权/白名单/频控/内容安全/幂等已齐备，无需结构改动；已知问题记录：getWeather 城市 Location ID 映射表存在少量重复键与可疑映射（低影响，建议后续以和风官方 CSV 重建）

### Documentation
- **文档体系全量重构**：新增 docs/README（文档中心导航）、DEVELOPMENT（开发指南）、DEPLOYMENT（部署指南）、SECURITY（安全设计总览）、TROUBLESHOOTING（排障）、ROADMAP（路线图与已知限制）、CONTRIBUTING（贡献指南）
- README 重写：Mermaid 架构图、准确的工程数字（20 页面 / 26 云函数 / 22 集合 / 15 组件）、文档导航
- RELEASE.md 重写为 v2.0.0 发布说明 + 版本历史索引；Roadmap 独立成篇并更新完成项
- 修正文档与代码不一致：DATABASE.md 补齐缺失的 `memos`/`pickup_reminders` 两张表；DATABASE_SECURITY_RULES.md 修正 wishes/anniversaries/together_records「写已迁移」失实声明（创建实为客户端直写，规则须放行否则功能报错）；页面数 18→15、云函数 27→26 等数字统一
- 历史阶段产物（9 份 specs/测试报告 + v1.1.0 发布审查报告）归档至 docs/archive/ 并附免责说明；database-security-rules.md 更名 DATABASE_SECURITY_RULES.md 统一命名
- .env.example 补全全部 8 个云函数环境变量；LICENSE 年份修正（2024→2026）；清理构建日志等仓库垃圾文件

## [1.1.2] - 2026-07-08 — Navigation Rollback & Weather Fix

### Bug Fixes
- 修复天气获取失败：和风天气 GeoAPI 返回 403 Security Restriction，改为跳过 GeoAPI，使用预置 300+ 中国城市 Location ID 映射表直接查询天气 API；同时修复 API 认证方式（仅用 X-QW-Api-Key 头）、Gzip 解压、超时处理、错误响应日志

### Reverted
- 回滚五个主页面（首页/我的今天/信箱/我们/关怀）顶部导航栏样式升级，恢复微信默认导航栏；删除 CustomNavBar 组件和 navBar.ts 工具

## [1.1.1] - 2026-07-08 — Bug Fixes & UX Enhancements

### Bug Fixes
- 修复天气卡片更新城市后不显示天气数据：首页未订阅 usePartnerStore 导致对方天气更新后 UI 不重渲染；新增 weatherError 状态和重试 UI
- 修复心情历史记录不显示具体日期：时间轴从 HH:mm 改为 MM-DD HH:mm
- 修复心情历史记录未清除两天前旧数据：saveMood 云函数新增 cleanup action，前端查询添加日期过滤

### New Features
- 经期管理记录支持编辑/删除：updatePeriod 云函数新增 delete action；PeriodView 每条记录添加编辑/删除按钮

### Reverted
- ~~五个主页面导航栏样式升级~~（见 [1.1.2] 回滚）

### Changes
- 项目名称从"两地书 Love"改为"两地 Love"，保留《两地书》文学引用

## [1.1.0-rc] - 2026-07-08 — Release Candidate

### Privacy & Compliance
- 用户主动勾选《用户服务协议》和《隐私政策》，未勾选时登录按钮禁用
- 引导页提供微信登录、配对码配对、游客浏览三种入口
- 游客模式：未登录可浏览功能预览（模拟数据），支持随时退出并登录

### Bug Fixes
- 修复首页纪念日卡片不显示具体天数：改为直接从 store 计算恋爱天数 + 对方生日倒计时
- 修复 aiGenerateArticle regenerate 不清理当天旧记录导致 DB 无限膨胀
- 修复游客模式下信箱/我们页面一直加载问题
- 修复游客模式速览卡片无法收起问题
- 修复首页纪念日卡片与纪念日页面数据不同步问题

### Refactoring
- 首页 4 处前端直查 DB 替换为 getMailbox 云函数调用（权限收敛到 admin）
- 新增 getMailbox 三个 action：getPartnerCheckins / getTodayCourses / getPartnerInfo
- 消除 home/index.tsx 全部 `as any`（7 处），统一使用 `CloudResult<T>` 类型守卫
- 新增 partnerBirthday 字段贯通 store → 云函数 → 前端
- 科普文章 AI 不可用时返回 fallback 文章，避免显示更新失败

### Type Safety
- 启用 TypeScript `strict: true`（含 strictFunctionTypes / strictPropertyInitialization / noImplicitThis / useUnknownInCatchVariables 等）
- 移除被 strict 覆盖的冗余选项（noImplicitAny / strictNullChecks）
- 验证：typecheck 0 error、lint 0 error、28 tests 全部通过

### Documentation
- 更新 README：新增游客模式、隐私合规、对方生日倒计时等功能说明
- 修正云函数数量（27 → 26）
- 更新 CLOUD_FUNCTIONS.md：getMailbox 新增 action 说明、getUserProfile 返回 partnerBirthday
- GitHub 仓库描述与 topics 标签更新

## [1.0.0] - 2026-07-04 — Initial Release

### Security (5 Critical)
- **C1**: Extracted `callDeepSeek` to shared module `cloudfunctions/common/deepseek.js`, eliminating ~300 lines of duplication across 9 AI cloud functions
- **C2**: Replaced hardcoded admin token in `migrateReadState` with `process.env.ADMIN_SECRET`
- **C3**: Added creator ownership check to `manageRecord.delete` — partners can no longer delete each other's records/photos
- **C4**: Added per-collection field whitelists to `manageRecord.update` to prevent overwriting system fields
- **C5**: Fixed `_openid` → `openId` query inconsistency in `manageRecord` (now matches all other cloud functions)

### Fixed (10 High)
- **H1**: Unified `getMailbox` pairId validation across all actions (getPartnerMood, getAnniversaries)
- **H2**: Fixed Home page double-load on initial mount (componentDidMount + componentDidShow race)
- **H3**: Removed error message leakage in `saveProfile` and `aiGenerateArticle` cloud functions
- **H4**: Fixed `HomeTab` stale unread badges — replaced `getState()` with Zustand hook selectors
- **H5**: Fixed Care page nested `setState` callback chain (collapsed 2 layers → 1)
- **H6**: Removed invalid `notesLoading: true` in Mailbox `loadTabData` (never rendered due to batching)
- **H7**: Replaced `key={i}` with stable keys in `CourseCard`
- **H8**: Removed redundant API key check in `getWeather` cloud function
- **H9**: Fixed `CourseItem` type duplication — unified import from `models.ts`
- **H10**: Fixed `WeatherData` type duplication — extracted to `models.ts`

### Improved (7 Medium/Low)
- **M1**: Extracted shared date utilities to `src/utils/date.ts` (9 functions), eliminated 7 duplicate implementations
- **M2**: Added `readonly` modifier to `PERSIST_KEYS` / `SYNC_KEYS` in `useUserStore`
- **M3**: Simplified `useUnreadStore` clear* methods (reduced boilerplate)
- **M4**: Removed `Record<string, any>` pattern from `useUserStore`
- **M5**: Added explanatory comments to previously-empty catch blocks
- **M6**: Removed dead `onAnimationEnd={() => {}}` handler in `letter-compose`
- **M7**: Removed unused `MINI_PROGRAM_APPIDS` constant (restored — TogetherTab uses it)

### Technical Notes
- All cloud function behavior preserved; only security hardening and code deduplication
- No UI changes, no business logic changes
- Backward compatible: existing data and API contracts unchanged
- All TypeScript checks, builds, and 28 tests pass

---

## [1.0.0] - Initial Release

- 5 tab pages: Home, My Today, Mailbox, Us, Care
- 18 sub-pages
- 27 cloud functions
- Partner pairing, mood tracking, letter/note exchange
- Period tracking with health articles
- AI-powered letter polish, poem generation, mood analysis
- Course schedule management
- Anniversary countdown, wishlist, photo sharing
