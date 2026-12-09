## 变更说明

<!-- 做了什么、为什么 -->

## 变更类型

- [ ] feat（新功能）
- [ ] fix（Bug 修复）
- [ ] refactor（重构，不改变行为）
- [ ] perf（性能）
- [ ] docs（文档）
- [ ] test / chore

## 自查清单（对应 [CONTRIBUTING.md](../CONTRIBUTING.md) 代码红线）

- [ ] `npm run typecheck && npm run lint && npm test` 三绿
- [ ] 数据访问经 `src/services/`，无裸 `Taro.cloud.callFunction` / `database()`
- [ ] 样式使用 design tokens（`var(--*)`），无硬编码品牌色
- [ ] 写操作检查 `res.code` 并有用户可见的失败反馈
- [ ] 涉及云函数/集合/页面的改动已同步更新 `docs/` 对应文档
- [ ] 新增纯函数逻辑已附断言测试

## 验证方式

<!-- 如何验证这个改动（真机/开发者工具/测试用例） -->
