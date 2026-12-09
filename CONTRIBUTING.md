# 贡献指南

感谢关注「两地 Love」。参与开发前请读完本文（5 分钟），环境搭建见 [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md)。

## 开发流程

1. Fork / 新建分支（不要直接在 `main` 上开发）：
   - 功能：`feature/<简述>`　修复：`fix/<简述>`
2. 开发，并保持三绿：

```bash
npm run typecheck && npm run lint && npm test
```

3. 提交（规范见下）→ 推送 → 发起 Pull Request，说明动机与验证方式

## Commit 规范

```
<type>: <description>

<optional body>
```

| type | 用途 |
|------|------|
| `feat` | 新功能 |
| `fix` | Bug 修复 |
| `refactor` | 重构（不改变行为） |
| `docs` | 文档 |
| `test` | 测试 |
| `chore` | 构建/工具/依赖 |
| `perf` | 性能 |
| `ci` | CI 配置 |

示例：`fix: 天气卡片在城市未设置时不再报错`

## 代码红线（PR 必查）

- **分层**：页面/组件不得直接调用 `Taro.cloud.callFunction` / `Taro.cloud.database()`，
  一律经 `src/services/`（约定详见 [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md#service-层数据访问的唯一入口)）
- **组件**：函数组件 + Hooks；Taro 生命周期用官方 hooks
- **类型**：TypeScript strict 0 error；禁止无注释的 `any`
- **样式**：品牌色/圆角/阴影用 `var(--*)` tokens，不硬编码
- **错误处理**：写操作检查 `res.code`，失败必须给用户可见反馈；禁止吞错误
- **安全**：云函数新增入口必须走 OpenID 鉴权 + `pairId` 归属校验；密钥只进环境变量
- **测试**：新增纯函数逻辑必须带断言测试
- **文档**：改动云函数/集合/页面时，同步更新 `docs/` 对应文档（文档以代码为准）

## 云函数变更额外要求

- 返回结构统一 `{ code, message, data? }`，错误码遵循 [docs/CLOUD_FUNCTIONS.md](docs/CLOUD_FUNCTIONS.md#错误码规范)
- 用户生成内容必须过 `msgSecCheck`
- 涉及共享模块（`common/`）时在 PR 中注明部署注意事项

## 报告问题

提 Issue 时请包含：复现步骤、期望/实际行为、环境（微信版本/开发者工具版本）、云函数日志（如相关）。
安全漏洞请勿公开 Issue，直接邮件联系维护者（见 LICENSE 署名）。
