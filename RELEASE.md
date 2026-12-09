# Release Notes — v2.1.0

## 版本信息

- **版本**: 2.1.0 — Post-Release Hardening
- **日期**: 2026-07-26
- **类型**: 安全加固 + 性能优化 + 质量收口（含 v2.0.0 架构升级，二者同日发布）

## v2.1.0 变更摘要

- 🔒 **安全**：愿望/纪念日/一起记录的创建迁移到 `manageRecord` 云函数，对应集合客户端写规则可收紧为 `false`
- ⚡ **性能**：首页 30s 数据新鲜度窗口，Tab 高频切换不再重复全量拉取（下拉刷新不受限）
- ✅ **质量**：ESLint 0 error（修复 react-hooks v7 新规则揭示的 13 处问题，顺带消除 Tab 切回加载闪烁）；测试 28 → 42 用例（新增 Service 核心与日期工具契约测试）
- 🧰 **工程**：版本号对齐 2.1.0、GitHub Issue/PR 模板、`.gitignore` 隐私保护补充

**部署提示**：本版本云函数无改动；前端重新构建发布即可。可选动作：将 `wishes`/`anniversaries`/`together_records` 三个集合的客户端写规则收紧为 `false`（见 [docs/DATABASE_SECURITY_RULES.md](docs/DATABASE_SECURITY_RULES.md)）。

---

# v2.0.0 — Architecture Modernization（同日发布）

## 本次发布内容

v2.0.0 是一次**全量架构现代化**，在不改变产品行为的前提下重写了前端工程底座：

### 架构

- **全量 Hooks 化**：28 个 class 组件（20 页面 + 6 个子 Tab + TabBar + App）全部改写为
  函数组件 + Taro hooks；移除手写 `subscribe/forceUpdate` 订阅，Zustand 改用原生 selector
- **新增 Service 层**（`src/services/`）：`cloud.ts` 统一云调用入口（永不 throw）+
  `api.ts` 约 45 个类型化云函数入口 + `db.ts` 约 20 个客户端直查封装，
  消灭页面中 69 处裸 `callFunction` 与 20 处裸 `database()`
- **类型收敛**：领域模型统一至 `types/models.ts`，删除 5 个死类型与页面级重复定义

### 代码质量

- 首页 931 行拆分为数据编排 hook + 展示组件，游客/正式模式共用同一渲染树
- `any` 从 53 处降至 18 处（剩余均为 Taro API 类型缺口，带注释豁免）
- 净变化 **−3045 行**（+4952 / −7997），在新增完整 service 层的同时完成
- TypeScript strict 全量检查 **0 error**

### 设计系统

- 全部 34 个 SCSS 文件的品牌色（约 600 处字面量）接入 CSS Variables design tokens，
  主题色修改收敛到 `src/styles/variables.scss` 单文件

### 文档体系

- 文档全量重构：新增开发/部署/安全/排障/路线图五份指南与文档中心导航，
  历史阶段产物归档至 `docs/archive/`，全部文档与当前代码逐项核对

完整明细见 [CHANGELOG.md](CHANGELOG.md)。

## 升级说明

- 对已部署环境**无需数据迁移**：数据库结构、云函数契约、安全规则均未变化
- 云函数代码本次未改动，无需重新部署；仅前端重新构建发布即可

## 已知限制

见 [docs/ROADMAP.md](docs/ROADMAP.md)（技术/安全/产品限制均如实列出）。

## 历史版本

| 版本 | 日期 | 主题 |
|------|------|------|
| 2.1.0 | 2026-07-26 | 发布后加固（直写收敛 + 首页节流 + 质量收口） |
| 2.0.0 | 2026-07-26 | 架构现代化（Hooks + Service 层 + design tokens） |
| 1.1.2 | 2026-07-08 | 导航栏回滚 + 天气修复 |
| 1.1.1 | 2026-07-08 | Bug 修复与体验增强 |
| 1.1.0 | 2026-07-08 | 隐私合规 + 游客模式（发布审查报告见 [docs/archive/](docs/archive/RELEASE_REVIEW_REPORT-v1.1.0.md)） |
| 1.0.0 | 2026-07-04 | 首次正式发布 |

各版本完整变更见 [CHANGELOG.md](CHANGELOG.md)。
