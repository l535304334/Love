# 常见问题排查

按症状查找。涉及部署配置的问题优先对照 [DEPLOYMENT.md](DEPLOYMENT.md) 的检查清单。

## 构建与本地开发

**`npm run dev:weapp` 编译成功但开发者工具白屏**
- 确认导入的是 `dist/` 目录而不是项目根目录
- 确认开发者工具「本地设置」勾选了「不校验合法域名」（开发期）

**TypeScript 报错但代码看起来没问题**
- 本项目开启 `strict` + `noUnusedLocals` + `noUnusedParameters`，未使用的导入/变量会直接报错
- Taro API 类型缺口（`showModal editable` 等）按现有模式加 `eslint-disable-next-line` + 原因注释

**H5 端云能力报错**
- `Taro.cloud` 仅微信环境可用；`app.tsx` 中已按 `process.env.TARO_ENV === 'weapp'` 守卫，
  新增云调用不要放在 H5 会执行的无守卫路径

## 云函数

**AI 函数返回 `code: 5001`（服务未配置）**
- 云函数环境变量缺 `DEEPSEEK_API_KEY`，配置后需重新部署该函数生效

**AI 函数部署后报 `Cannot find module '../common/deepseek'`**
- 微信上传只打包函数自身目录，`common/` 没被带上
- 处理：把 `cloudfunctions/common/` 复制进该函数目录再上传（参考 `aiGenerateArticle/common/` 的做法），
  详见 [DEPLOYMENT.md](DEPLOYMENT.md#4-部署云函数)

**AI 函数返回 `code: 4003`（请求过于频繁）**
- 触发 10 次/分钟频控，等待 60 秒；确认 `rate_limits` 集合的 TTL 索引已建（否则记录不过期，会一直限流）

**天气获取失败 / `code: 2002`**
- 检查 `HEFENG_API_KEY` 是否配置、Key 是否绑定了正确的项目
- 和风免费版必须走 `devapi.qweather.com`（默认值），商业版设置 `HEFENG_API_HOST`
- 曾出现 GeoAPI 403（Security Restriction）：当前实现已跳过 GeoAPI，用内置 300+ 城市 ID 映射表；
  不在映射表中的城市会直接以城市名请求，可能失败——属已知限制

**`scheduledTasks` 没有执行**
- 检查云函数触发器是否已创建并启用（`0 */5 * * * * *`）
- 云开发控制台 → 云函数 → 日志 可查看每次执行的统计输出

## 订阅消息

**对方收不到推送**
- 订阅消息是**一次性授权**：每次发送前的授权弹窗用户必须点"允许"，拒绝则本次不推送（静默降级，属微信机制）
- 检查模板 ID 三处一致：公众平台模板库、`src/config/cloud.ts`、云函数环境变量 `TEMPLATE_ID_*`
- 模板字段结构必须匹配代码中的 `thing1`/`thing2`，不匹配时云函数日志会有 `subscribeMessage.send` 报错

## 配对与账号

**输入配对码提示"配对码不正确/已过期"**
- 配对码 24 小时有效且一次性；让发起方回到配对页重新生成（未过期的旧码会自动回显）
- 不能使用自己生成的配对码

**提示"你已配对，请先解除配对"**
- 加入方已有生效配对。当前版本未提供自助解绑，需在数据库中处理 `pairs`/`users` 记录（谨慎操作）

**换手机后数据还在吗**
- 在。身份基于微信 OpenID，登录即恢复；本地仅缓存资料副本（`userData`），云端为准

## 数据

**列表数据不刷新**
- Tab 页在 `useDidShow` 里拉取数据（每次切回都会刷新）；下拉刷新也会强制拉取
- 我们页的子 Tab 依赖 `refreshTrigger` 递增触发，排查时确认父组件 `useDidShow` 有执行

**删除的留言对方还能看到**
- 这是设计行为：留言/书信是 per-user 软删除（只对自己隐藏），双方数据独立

**客户端直写集合报权限错误（wishes/checkin 等）**
- 控制台安全规则与 [DATABASE_SECURITY_RULES.md](DATABASE_SECURITY_RULES.md) 不一致，
  重点核对"客户端写"列为「允许（pairId 校验）」的集合
