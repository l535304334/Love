# Roadmap 与已知限制

> 更新于 v2.1.0（2026-07-26）。已完成项会移入 [CHANGELOG](../CHANGELOG.md)。

## 已知限制

### 技术限制

| 限制 | 说明 |
|------|------|
| Taro API 类型缺口 | `requestSubscribeMessage` / `showModal(editable)` / `db.doc()` 写操作类型不完整，现存 18 处注释豁免的 `as any`，等待上游修复 |
| `scheduledTasks` 串行遍历 | 当前 <100 对配对可接受；用户量增长前需改为批量查询 |
| 首页多路并发调用 | 每次进入触发 ~7 路云函数；有 30s stale-while-revalidate 缓存优化空间 |
| `getWeather` 城市映射表 | 内置 300+ 城市 ID 存在少量重复键与可疑映射，建议以和风官方城市 CSV 重建 |

### 安全限制（详见 [SECURITY.md](SECURITY.md#已知限制如实披露)）

- 打卡×2/课程/模板/通知设置 5 类集合客户端可写，依赖控制台安全规则
- AI 频控在限流库故障时 fail-open
- 文件上传无服务端类型/大小校验

### 产品限制

- 仅简体中文；无暗色模式；无离线缓存；推送失败无重试队列
- 配对关系无自助解绑入口

## v2.1 — 体验与加固（✅ 已发布 2026-07-26）

- [x] 首页数据 30s 新鲜度窗口（Tab 切换不再全量重拉，下拉刷新不受限）
- [x] wishes/anniversaries/together_records 创建迁移到 `manageRecord`（客户端写规则可收紧为 false）
- [x] Service 层核心契约测试（`callCloud`/`ok`，mock `Taro.cloud`）+ 日期工具测试（28 → 42 用例）
- [x] GitHub Issue/PR 模板

### 顺延到 v2.2

- [ ] 照片上传服务端类型/大小校验
- [ ] 消息推送失败重试队列
- [ ] `getWeather` 城市映射表重建
- [ ] 圆角/阴影/字号第二轮 design tokens 化（色彩已完成）

## v2.2 — 功能增强（中期）

- [ ] 配对解绑自助流程（含数据处理策略）
- [ ] 纪念日推送提醒
- [ ] 情侣成就系统
- [ ] 数据导出（JSON/CSV）
- [ ] 视频通话预约（腾讯云 TRTC）

## v3.0 — 平台扩展（长期）

- [ ] H5 版本正式上线（Taro 已支持双端构建）
- [ ] 暗色模式（design tokens 已就绪，补一套暗色变量即可）
- [ ] 国际化（English）
- [ ] 单元测试覆盖率 ≥ 80%
- [ ] 数据可视化（情绪曲线、打卡热力图）
- [ ] WebSocket 实时通信替代轮询
- [ ] 支付宝小程序适配
