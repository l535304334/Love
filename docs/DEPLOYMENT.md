# 部署指南

从零把「两地 Love」部署到自己的微信云开发环境的完整流程。本地开发约定见 [DEVELOPMENT.md](DEVELOPMENT.md)。

## 前置条件

- 已注册微信小程序（获得 AppID），并在小程序后台开通**云开发 CloudBase**
- DeepSeek API Key（AI 功能，[platform.deepseek.com](https://platform.deepseek.com)）
- 和风天气 API Key（天气功能，[dev.qweather.com](https://dev.qweather.com)）

## 1. 配置云环境 ID

修改 [src/config/cloud.ts](../src/config/cloud.ts)：

```ts
export const CLOUD_ENV_ID = '你的云环境ID'   // 云开发控制台 → 概览 → 环境 ID
```

同文件中的 `TEMPLATE_IDS`（订阅消息模板）与 `MINI_PROGRAM_APPIDS`（一起看/听跳转目标）也需替换为你自己的值（见第 5、6 节）。

## 2. 配置云函数环境变量

云开发控制台 → 云函数 → 各函数 → 配置 → 环境变量（也可在「环境变量」统一设置）：

| 变量 | 必需 | 用途 |
|------|------|------|
| `DEEPSEEK_API_KEY` | AI 功能必需 | 9 个 AI 云函数调用 DeepSeek |
| `HEFENG_API_KEY` | 天气必需 | `getWeather` 调用和风天气 |
| `HEFENG_API_HOST` | 可选 | 和风 API 私有域名（不设则用 `devapi.qweather.com`） |
| `ADMIN_SECRET` | 维护函数必需 | `migrateReadState` 管理员鉴权 |
| `TEMPLATE_ID_PERIOD` | 推送必需 | 定时任务：经期提醒模板 |
| `TEMPLATE_ID_LETTER` | 推送必需 | 定时任务：定时书信送达模板 |
| `TEMPLATE_ID_MEMO` | 推送必需 | 定时任务：备忘提醒模板 |
| `MINI_PROGRAM_STATE` | 可选 | 订阅消息跳转版本：`formal`（默认）/ `trial` / `developer` |

> 密钥只存在于云函数环境变量，**绝不写入代码或提交到仓库**。参考 [.env.example](../.env.example)。

## 3. 创建数据库集合与安全规则

1. 云开发控制台 → 数据库 → 逐个创建 [DATABASE.md](DATABASE.md) 中的 **22 个集合**
2. 按 [DATABASE_SECURITY_RULES.md](DATABASE_SECURITY_RULES.md) 逐集合配置安全规则（**上线前必须完成，直接决定数据隔离**）
3. `rate_limits` 集合为 `timestamp` 字段添加 **TTL 索引（60 秒过期）**
4. 按 [DATABASE.md](DATABASE.md#索引建议) 创建查询索引

## 4. 部署云函数

微信开发者工具 → 打开本项目 → `cloudfunctions/` 目录：

1. 对 26 个函数目录逐个右键 →「上传并部署：云端安装依赖」
2. **`common/` 共享模块注意**：`aiCheckTone` 等 AI 函数通过 `require('../common/...')` 引用共享模块，
   微信打包上传时**只打包函数自身目录**。两种处理方式任选：
   - 上传前把 `common/` 目录复制进每个 AI 函数目录（仓库中 `aiGenerateArticle/common/` 即此模式的示例）；
   - 或在开发者工具中对 AI 函数勾选「上传时排除 node_modules 之外全部合并上传」策略后手动携带。
   部署后在云端测试任一 AI 函数，返回 `code: 0` 即共享模块就位。
3. `scheduledTasks` 配置**定时触发器**：云开发控制台 → 云函数 → scheduledTasks → 触发器：

```json
{
  "triggers": [
    { "name": "every5min", "type": "timer", "config": "0 */5 * * * * *" }
  ]
}
```

## 5. 订阅消息模板

微信公众平台 → 功能 → 订阅消息 → 公共模板库，选用 5 类模板（留言/书信/取件/经期/备忘），
将模板 ID 分别填入：

- 前端 [src/config/cloud.ts](../src/config/cloud.ts) 的 `TEMPLATE_IDS`（发送时向用户请求授权）
- 云函数环境变量 `TEMPLATE_ID_*`（定时任务推送用）

> 模板字段需与 `scheduledTasks/index.js` 中的 `thing1`/`thing2` 结构匹配，不匹配会推送失败（静默降级，不影响主流程）。

## 6. 关联外部小程序（可选）

「一起看/听」跳转腾讯视频/酷狗音乐：微信公众平台 → 设置 → 关联小程序，添加目标 AppID
（默认值见 `src/config/cloud.ts` 的 `MINI_PROGRAM_APPIDS`）。不配置则跳转时提示失败，不影响其他功能。

## 7. 构建与发布

```bash
npm install
npm run build:weapp        # 产物在 dist/
```

1. 微信开发者工具导入 `dist/`，填写你的 AppID
2. 真机预览验证核心链路：登录 → 配对 → 发留言 → 收推送
3. 上传代码 → 微信公众平台提交审核 → 发布

### 发布前检查清单

- [ ] `npm run typecheck` / `npm run lint` / `npm test` 全绿
- [ ] 26 个云函数全部部署成功，AI 函数云端测试通过
- [ ] 数据库安全规则全部配置（对照 [DATABASE_SECURITY_RULES.md](DATABASE_SECURITY_RULES.md) 检查清单）
- [ ] `rate_limits` TTL 索引已建
- [ ] `scheduledTasks` 定时触发器已启用
- [ ] 订阅消息模板 ID 前后端均已配置
- [ ] 隐私政策页内容与实际收集信息一致（微信审核要求）

## 环境说明

本项目单环境部署（一个云环境同时服务开发与生产）。如需隔离，创建第二个云环境并在
`src/config/cloud.ts` 按构建变量切换 `CLOUD_ENV_ID`（Taro `defineConstants` 注入）。
