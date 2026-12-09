# 开发指南

面向要修改或扩展本项目的开发者。部署上线流程见 [DEPLOYMENT.md](DEPLOYMENT.md)。

## 环境要求

| 工具 | 版本 | 说明 |
|------|------|------|
| Node.js | 18+（推荐 22） | 构建与测试 |
| 微信开发者工具 | 最新稳定版 | 小程序预览/调试/云函数上传 |
| 微信云开发环境 | — | 已开通 CloudBase 的小程序账号 |

## 安装与脚本

```bash
npm install
```

| 命令 | 作用 |
|------|------|
| `npm run dev:weapp` | 小程序开发模式（watch 编译到 `dist/`） |
| `npm run build:weapp` | 小程序生产构建 |
| `npm run dev:h5` / `npm run build:h5` | H5 端开发/构建 |
| `npm run typecheck` | TypeScript strict 全量检查（提交前必须 0 error） |
| `npm run lint` / `npm run lint:fix` | ESLint 检查/自动修复 |
| `npm test` | Vitest 单元测试 |
| `npm run test:coverage` | 测试覆盖率 |

开发流程：`npm run dev:weapp` 编译后，用微信开发者工具**导入 `dist/` 目录**（AppID 填自己的），云函数目录 `cloudfunctions/` 在 `project.config.json` 中已配置。

## 目录与分层约定

```
页面 (src/pages)  →  Store (src/stores)  →  Service 层 (src/services)  →  Taro.cloud
```

### Service 层（数据访问的唯一入口）

这是本项目最重要的工程约定：

- **页面/组件禁止直接调用** `Taro.cloud.callFunction` 和 `Taro.cloud.database()`。
- 云函数调用 → 在 [src/services/api.ts](../src/services/api.ts) 里找或新增一个类型化函数。
- 客户端数据库直查/直写 → 在 [src/services/db.ts](../src/services/db.ts) 里找或新增。
- [src/services/cloud.ts](../src/services/cloud.ts) 提供 `callCloud<T>()`（**永不 throw**，网络异常映射为 `{ code: -1 }`）和 `ok()` 类型守卫：

```ts
const res = await getMailboxList('notes', pairId)
if (ok(res)) {
  // 此处 res.data 已收窄为 { list: NoteItem[] }
}
```

新增云函数调用的完整链路：
1. `cloudfunctions/<name>/` 实现云函数（返回 `{ code, message, data? }`，`code === 0` 表示成功）
2. `src/types/cloud.ts` 定义响应 payload 类型
3. `src/services/api.ts` 添加类型化入口
4. 页面通过入口调用，用 `ok()` / `CODE` 常量判断结果

### 页面组件约定

- **全部使用函数组件 + Hooks**（唯一例外：`ErrorBoundary` 需要 `componentDidCatch`）。
- Taro 生命周期用官方 hooks：`useLoad`（路由参数读取）、`useDidShow`（每次显示刷新）、`useShareAppMessage`。
- Tab 页必须调用 `useTabPage(index)` 同步自定义 TabBar 高亮；带下拉刷新的页面用 `usePullRefresh(reload)`。
- Zustand 一律用 selector 订阅（`useUserStore((s) => s.pairId)`）；事件回调里读最新值用 `useUserStore.getState()`。
- 确认弹窗用 `confirmDialog()`（[src/utils/dialog.ts](../src/utils/dialog.ts)），Toast 用 [src/utils/toast.ts](../src/utils/toast.ts)。

### 样式与 design tokens

- 颜色、圆角、阴影、字号、动效时长全部使用 CSS Variables，定义在
  [src/styles/variables.scss](../src/styles/variables.scss)（**单一来源，禁止在页面 SCSS 里硬编码品牌色**）。
- 全局可复用样式（`.card` / `.btn-primary` / 动画）在 `src/styles/` partials，经 `global.scss` 全局注入。
- 单位使用 `px`，Taro 按 750 设计稿自动转 rpx（`config/index.js` 的 `designWidth: 750`）。

### 类型约定

- 领域模型（消息/打卡/愿望/经期…）定义在 [src/types/models.ts](../src/types/models.ts)。
- 云函数请求/响应契约在 [src/types/cloud.ts](../src/types/cloud.ts)。
- 禁止 `any`；Taro API 类型缺口处使用 `as any` 必须附带 `eslint-disable-next-line` + 原因注释（现存 18 处，全部有注释）。

## 测试

```bash
npm test
```

- 测试文件与被测代码同目录（`*.test.ts`），当前覆盖日期工具、动画工具、打卡连续天数算法（28 用例）。
- 新增纯函数逻辑（日期计算、数据变换、业务规则）时**必须**补断言测试；UI 组件不强制。

## 常见开发任务

**加一个页面**：
1. `src/pages/<name>/index.tsx` + `index.config.ts` + `index.scss`
2. 在 `src/app.config.ts` 的 `pages` 数组注册
3. 数据访问走 services，样式用 tokens

**加一个云函数**：
1. 复制任一现有函数目录结构（`index.js` + `package.json` + `config.json`）
2. 鉴权模板：`cloud.getWXContext().OPENID` → 查 `users` → 校验 `pairId`
3. AI 函数需引入 `../common/deepseek` 与 `../common/rateLimit`（部署注意事项见 [CLOUD_FUNCTIONS.md](CLOUD_FUNCTIONS.md#部署注意事项)）
4. 在 `docs/CLOUD_FUNCTIONS.md` 补一行清单

**改主题色**：只改 `src/styles/variables.scss` 中的 token 值。

## 本地 MCP 服务器（可选）

`mcp-servers/` 内置两个开发期 MCP 服务器（DeepSeek 对话、和风天气查询），供 AI 编码助手在本地调试时直接调用外部 API 验证效果，与小程序运行时无关。需要环境变量 `DEEPSEEK_API_KEY` / `HEFENG_API_KEY`。
