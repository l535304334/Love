# 两地 Love — 开发补充指南

> **日期：** 2026-06-28  
> **说明：** 补充设计规格、路由表、云函数清单中缺失的开发细节

---

## 一、组件拆分方案

### 1.1 复用组件清单

| 组件名 | 使用位置 | 说明 |
|--------|---------|------|
| `FloatingTabBar` | 全局底部栏 | 自定义悬浮Tab栏，圆角14px，不上贴底 | ✅ 已实现 |
| `TopTabs` | 信箱页、我们页 | 顶部滑动页签，支持动态数量 | ✅ 已实现 |
| `LetterCard` | 书信列表、留言列表、书信详情 | 信纸风格卡片，米白底+邮戳式时间。props: `{ type, title?, content, senderName, time, isRead, format? }` | ✅ 已实现（信箱页内联） |
| `CountdownDisplay` | 首页倒计时区 | 天数字体大，支持翻页动画。props: `{ days, label, subtitle? }` | ✅ 已实现 |
| `MoodStatus` | 首页对方状态、我的今天心情选择 | 只读模式：展示表情+文字；编辑模式：可切换表情+预设词。props: `{ emoji, mood, activity, editable }` | ✅ 已实现 |
| `WeatherCard` | 首页天气 | 城市+温度+天气icon+预报简版。props: `{ city, temp, weather, icon }` | ✅ 已实现 |
| `CourseCard` | 首页今日课程 | 分对方/自己两栏。props: `{ selfCourses[], partnerCourses[] }` | ✅ 已实现 |
| `EmptyState` | 全局空状态 | 淡彩速写插图+一行提示文字。props: `{ icon, text }` | ✅ 已实现 |
| `SkeletonLoader` | 首页、列表加载 | 骨架屏，圆角卡片灰色占位 | ✅ 已实现 |
| `AiButton` | 备忘录、书信、打卡等处 | 星形图标+文字，loading状态切换。props: `{ loading, onClick }` | ✅ 已实现 |
| `CheckinItem` | 打卡页签、首页打卡速览 | 图标+名称+今日状态+连续天数。props: `{ icon, name, checked, streak }` | ✅ 已实现（我们页内联） |
| `NoticeBadge` | 信箱Tab、未读汇总 | 红色小圆点/数字。props: `{ count }` | ✅ 已实现 |
| `PickupCard` | 取件提醒页签 | 与信纸视觉区隔的实用卡片。props: `{ type, description, status }` | ✅ 已实现（信箱页内联） |
| `MemoItem` | 备忘录页签 | 标题+描述+时间+完成勾选。props: `{ title, description, remindAt, done }` | ✅ 已实现（信箱页内联） |
| `PairCodeDisplay` | 配对码页面 | 6位数字放大展示，带倒计时。props: `{ code, expireAt }` | ✅ 已实现 |
| `PeriodStatusBadge` | 首页、关怀Tab | 经期状态标签。props: `{ status }` | ✅ 已实现（关怀页内联） |

**总计：16 个复用组件**

---

## 二、状态管理方案

### 2.1 方案选择

**Zustand** — 轻量、无 Provider 包裹、与 Taro 兼容好。

### 2.2 Store 定义

#### `useUserStore`

```ts
interface UserStore {
  userId: string | null
  openId: string | null
  pairId: string | null
  role: 'A' | 'B' | null    // A=发起方, B=加入方
  nickname: string
  city: string
  birthday: string | null
  avatar: string
  partnerId: string | null
  partnerNickname: string
  partnerCity: string
  togetherDate: string | null
  nextMeetDate: string | null
  nextMeetInfo: string | null
  isLoggedIn: boolean
  isPaired: boolean
}
```

- 登录成功后写入
- 配对成功后更新 partner 相关字段
- 设置页修改后同步更新
- **实现状态**: ✅ `src/stores/useUserStore.ts`

#### `useUnreadStore`

```ts
interface UnreadStore {
  notes: number       // 未读留言
  letters: number     // 未读书信
  pickups: number     // 未取件提醒
  memos: number       // 未完成备忘录
  total: number       // 总数（Tab角标用）
}
```

- 首页加载时拉取
- 进入信箱对应页签时清零对应项
- 收到新推送时+1
- **实现状态**: ✅ `src/stores/useUnreadStore.ts`

#### `usePartnerStore`

```ts
interface PartnerStore {
  mood: { emoji: string, mood: string, activity: string, updatedAt: number } | null
  weather: { city: string, temp: number, weather: string, icon: string } | null
  courses: CourseItem[]
  todayCheckins: CheckinRecord[]
}
```

- 首页加载时拉取对方最新一条心情
- 每次进首页刷新天气（或5分钟缓存）
- **实现状态**: ✅ `src/stores/usePartnerStore.ts`

### 2.3 本地状态（不存全局）

以下仅在页面内用 `useState`：

- 表单输入（写信内容、备忘录文本、注册问卷）
- 页面内页签切换（信箱4页签、我们5页签）
- 弹窗/Modal 开关
- 折叠区展开状态

---

## 三、页面传参约定

| 跳转 | 传参 |
|------|------|
| 首页 → 书信详情 | `?letterId=xxx` |
| 首页 → 留言列表 | 无（信箱页默认留言页签） |
| 信箱 → 写书信 | 无 |
| 信箱 → 书信详情 | `?letterId=xxx` |
| 信箱 → 创建备忘录 | 无（或 `?memoId=xxx` 编辑已有） |
| 我们 → 添加纪念日 | 无（或 `?id=xxx` 编辑已有） |
| 我们 → 添加愿望 | 无 |
| 我们 → 照片查看 | `?photoId=xxx` |
| 我的今天 → 课程编辑 | 无 |
| 关怀 → 文章详情 | `?articleId=xxx` |
| 设置 → 隐私协议 | 无 |

---

## 四、关键交互流程

以下列举包含 loading、空、错误、边界的多步骤流程。

### 4.1 登录 → 配对完整流程

```
启动App
  │
  ├─ 检查本地缓存 pairId + userId
  │    ├─ 有 → 直接进首页 [跳过引导+登录]
  │    │
  │    └─ 无 → 进入引导页
  │             │
  │             ├─ [Swiper 3页] → 点击"开始"
  │             │
  │             └─ 登录页
  │                  ├─ 点击"微信授权"
  │                  ├─ wx.login() → 云函数 login
  │                  │
  │                  ├─ [loading] "正在登录..."
  │                  │
  │                  ├─ [成功] isNewUser?
  │                  │    ├─ true → 注册问卷
  │                  │    │         ├─ 填写昵称/在一起日/生日/城市
  │                  │    │         ├─ [校验] 在一起日不晚于今天
  │                  │    │         └─ 提交 → 跳转配对码页(生成模式)
  │                  │    │
  │                  │    └─ false → isPaired?
  │                  │              ├─ true → 直接进首页
  │                  │              └─ false → 跳转配对码页(输入模式)
  │                  │
  │                  └─ [失败] "登录失败，请重试" [重试按钮]
  │
  └─ 配对码页
       ├─ 生成模式：
       │    ├─ 点击"生成" → 云函数 generatePairCode
       │    ├─ [loading]
       │    ├─ [成功] 展示6位数字 + 24h倒计时 + 微信分享按钮
       │    └─ [等待对方加入] 每10秒轮询配对状态
       │              ├─ 配对成功 → 跳转首页
       │              └─ 倒计时结束未配对 → [失效提示] "配对码已过期，重新生成？"
       │
       └─ 输入模式：
            ├─ 6格数字输入框
            ├─ 填满6位自动提交
            ├─ [loading] "正在配对..."
            ├─ [成功] → 跳转首页 [Toast "配对成功！"]
            └─ [失败] → [错误提示]
                 ├─ 配对码错误 → "配对码不正确" [重新输入]
                 └─ 配对码过期 → "配对码已过期，请让对方重新生成"
```

### 4.2 AI 提取备忘录

```
备忘录创建页
  │
  ├─ [手动模式] 输入标题+描述+选提醒时间 → 保存 → 写入DB → 返回
  │
  └─ [AI模式]
       ├─ 用户输入自然语言 "明天下午3点体检，带身份证空腹"
       ├─ 点"AI提取"
       │
       ├─ [loading状态]
       │    └─ AiButton 变旋转图标
       │    └─ 输入框下方显示 "AI正在识别..."
       │
       ├─ [成功]
       │    ├─ 自动回填表单：
       │    │    标题：体检
       │    │    描述：带身份证，空腹
       │    │    提醒时间：明天 15:00
       │    ├─ 用户确认/修改
       │    ├─ 保存 → 写入DB → [Toast "已添加"] → 返回信箱-备忘录页签
       │
       ├─ [AI 返回空/无法解析]
       │    └─ [提示] "没有识别到待办信息，请手动填写或换个说法试试"
       │
       └─ [AI 调用失败]
            └─ [提示] "AI暂时不可用，请手动填写" [降级为手动模式]
```

### 4.3 写信 + AI 润色 + 定时发送

```
写信页
  │
  ├─ 顶部选择格式：信件 / 诗歌
  │
  ├─ 信件模式：
  │    ├─ 标题输入（可选）
  │    ├─ 正文输入（必填，<2000字）
  │    ├─ [空白] → 占位文字 "写点什么..." 信纸风格
  │    │
  │    ├─ 底部工具栏：
  │    │    [AI写开头] [AI润色] [定时发送] [发送]
  │    │
  │    ├─ AI写开头：
  │    │    ├─ [loading] "正在生成..."
  │    │    ├─ [成功] 内容追加到编辑器开头 → [Toast "已生成，可以继续编辑"]
  │    │    └─ [失败] "生成失败，请稍后再试"
  │    │
  │    ├─ AI润色：
  │    │    ├─ 正文为空 → [提示] "请先写内容"
  │    │    ├─ [loading] "正在润色..."
  │    │    ├─ [成功] 替换正文内容
  │    │    └─ [失败] "润色失败，请稍后再试"
  │    │
  │    ├─ 定时发送：
  │    │    ├─ 弹出日期时间选择器
  │    │    ├─ 只能选未来时间
  │    │    └─ 确认后 → 发送按钮文案变成 "定时发送 · 明天 8:00"
  │    │
  │    └─ 发送：
  │         ├─ [校验] 正文为空 → "请写点什么"
  │         ├─ [loading] → 云函数 sendLetter
  │         ├─ [成功] → [Toast "已发送"/"已设置定时"] → 返回
  │         └─ [失败]
  │              ├─ 内容安全不通过 → "内容包含敏感信息，请修改"
  │              └─ 网络错误 → "发送失败，请重试"
  │
  └─ 诗歌模式：
       └─ 与信件模式相同，但：
           编辑器分行输入，字号稍小，行间距大
           AI写诗替代AI写开头/AI润色
```

### 4.4 经期数据编辑（含男女权限）

```
关怀Tab → 经期区域
  │
  ├─ [她看到]：
  │    ├─ 完整日历视图
  │    ├─ 点击某天 → 标记/修改经期
  │    ├─ 云函数 updatePeriod（直接写入，无冲突检查）
  │    └─ [成功] 更新日历 + [Toast]
  │
  └─ [他看到]：
       ├─ 状态标签：经期第X天 / 预计X天后 / 排卵期 / 安全期
       ├─ "添加关怀备注" 按钮
       │    └─ 弹出输入框 → 云函数 updatePeriod(仅notes字段) → [Toast "已记录"]
       │
       └─ 若他尝试编辑经期日期：
            └─ [提示弹窗] "修改日期需要她确认，确定要修改吗？"
                 ├─ [确定] → 云函数 updatePeriod → pendingConfirm: true
                 │              └─ 她下次打开关怀Tab时收到确认提示
                 └─ [取消]
```

### 4.5 打卡管理

```
我们Tab → 打卡页签
  │
  ├─ [顶部] 今日日期 + "连续打卡X天"里程碑提示
  │
  ├─ [每日打卡区]
  │    ├─ 打卡项列表：图标+名称+今日checkbox（各自独立）
  │    ├─ 点击打卡：客户端直接写 checkin_records
  │    │    ├─ [成功] checkbox打勾+小弹跳动画
  │    │    └─ [已打卡] 不可取消
  │    │
  │    └─ [里程碑检测]
  │         ├─ 7天 → [Toast] "互道晚安已连续7天，温暖的习惯 🎈"
  │         ├─ 30天 → [卡片提示] "一个月了，每一天都在说晚安"
  │         └─ 100天 → [全屏彩蛋] 淡彩速写插画 + "100天的坚持"
  │
  ├─ [自由打卡区]
  │    ├─ 时间线展示过往自由打卡记录
  │    └─ 点击 → 弹窗选择打卡项 → 确认 → 写DB
  │
  ├─ [管理打卡项]
  │    ├─ 添加：名称+选emoji+选类型(每日/自由) → 写 checkin_items
  │    └─ 删除：确认弹窗 → 删除打卡项 + 关联记录
  │
  └─ [AI建议入口]
       └─ 云函数 aiSuggestCheckin → [loading] → 展示推荐列表 → 点"添加"
```

### 4.6 一起看/听

```
首页快捷入口"一起" 或 我们Tab → 一起页签
  │
  ├─ 点击"一起看" 或 "一起听"
  │
  ├─ 弹窗：[输入框] "要看/听什么？"（可跳过）
  │    └─ [确认] 或 [直接开始]
  │
  ├─ 客户端写 together_records：{ type, content?, createdAt }
  │    └─ [失败静默] 记录失败不影响跳转
  │
  ├─ wx.navigateToMiniProgram({ appId, path })
  │    ├─ [成功] 跳转腾讯视频/酷狗音乐小程序
  │    └─ [失败]
  │         └─ "跳转失败，请确认已安装该应用"
  │
  └─ 返回本小程序后：
       └─ [可选提示] "上次你们一起看了..."（轻提示，不弹窗）
```

---

## 五、AI Prompt 模板

### 5.1 备忘录提取

```
你是备忘录助手。从以下文字中提取待办事项，返回JSON格式。
如果无法提取，返回 null。

规则：
1. title: 简短标题（最多10字）
2. description: 备注信息
3. remindAt: ISO8601时间格式，基于当前时间 {currentTime} 推算。
   如果没有明确时间，该字段为 null。

用户输入：{text}

返回JSON：{"title": "...", "description": "...", "remindAt": "..."} 或 null
```

### 5.2 书信润色

```
你是一位温暖的朋友，帮人优化一段写给恋人的文字。
保持原意、语气温暖自然、不肉麻、不做作。
只润色表达，不要改变内容。

原文：{content}

润色后：
```

### 5.3 AI 写诗

```
为异地恋情侣写一首短诗，8-12行。
意象参考：{keywords}
风格：温暖、含蓄、现代诗感，不古风、不矫情。
```

### 5.4 AI 写开头

```
帮人写一封书信的开头，给异地恋的恋人。
风格：温暖、自然、生活化，像日常说话但更用心。
参考主题：{content || "表达思念和关心"}
2-3句话即可，留白给写信人继续写。
```

### 5.5 经期健康建议

```
根据以下经期数据，给出1-2条温暖的关怀建议。
语气：关心但不紧张，像朋友提醒。

经期数据：{periodData}
```

### 5.6 打卡建议

```
根据以下情侣的打卡记录，推荐1-2个新的打卡项。
给出名称和推荐理由。

现有打卡项：{checkinItems}
近期打卡频率：{stats}
```

### 5.7 语气检查

```
分析以下文字的语感，判断是否有可能让对方误解的地方。
如果有，温和提示；如果没有，回复"听起来很温暖"。

原文：{content}
```

### 5.8 月度/周度报告

```
根据以下数据，生成一份温暖的{weekly|monthly}恋爱回顾报告。
模板：
---
这个{周|月}，你们交换了{letterCount}封信，
其中{poemCount}首小诗。
{checkinHighlight}
你的心情大多是{moodSummary}，
而TA{moodSummaryPartner}。
{closingLine}
---
数据：{reportData}
```

---

## 六、错误码规范

### 6.1 云函数统一返回格式

```ts
interface CloudResult<T> {
  code: number       // 0=成功
  message: string    // 人类可读
  data?: T
}
```

### 6.2 错误码表

| code | 场景 | 前端处理 |
|------|------|---------|
| `0` | 成功 | — |
| `1001` | 未登录 | 跳转登录页 |
| `1002` | 未配对 | 跳转配对页 |
| `2001` | 配对码不存在 | Toast "配对码不正确" |
| `2002` | 配对码已过期 | Toast "配对码已过期，请让对方重新生成" |
| `2003` | 配对码已被使用 | Toast "该配对码已失效" |
| `3001` | 内容安全不通过 | Toast "内容包含敏感信息，请修改" |
| `4001` | AI服务不可用 | Toast "AI暂时不可用，请稍后再试" |
| `4002` | AI解析失败 | Toast "没有识别到信息，请换个说法试试" |
| `5001` | 数据库写入失败 | Toast "操作失败，请重试" |
| `5002` | 天气服务不可用 | 天气区域显示"--"，不阻断 |
| `6001` | 经期数据冲突（待确认） | 提示"修改已提交，等待她确认" |

### 6.3 前端兜底原则

- 所有云函数调用必须 try-catch
- 网络超时（>10s）统一 "网络不稳定，请重试"
- 不影响核心流程的失败（天气、AI建议）——静默降级，不弹窗

---

## 七、全局常量

```ts
// 配对码
PAIR_CODE_EXPIRE_HOURS = 24
PAIR_CODE_POLL_INTERVAL = 10000  // 10秒轮询

// 打卡里程碑
CHECKIN_MILESTONES = [7, 30, 100, 365]

// 首页天气缓存（毫秒）
WEATHER_CACHE_DURATION = 5 * 60 * 1000

// 经期提醒提前
PERIOD_ALERT_DAYS_BEFORE = 1

// 心情预设词
MOOD_PRESETS = [
  '上课', '考研复习', '图书馆', '运动', '游戏', '社团',
  '休息', '吃好吃的', '备考中', '考试周', '写论文', '不想说话'
]

// 默认打卡项
DEFAULT_CHECKIN_ITEMS = [
  { name: '今天联系了', icon: '💬', type: 'daily' },
  { name: '互道晚安', icon: '🌙', type: 'daily' },
  { name: '一起看了点什么', icon: '🎬', type: 'daily' },
  { name: '吃了早餐', icon: '🍳', type: 'daily' },
]
```

---

## 八、文档体系总览

| 文档 | 定位 | 谁看 |
|------|------|------|
| [design-spec](2026-06-28-ldr-app-design-spec.md) | 产品 & DB & UI 全貌 | 所有人 |
| [routes](2026-06-28-ldr-app-routes.md) | 页面结构 & 跳转 | 前端 |
| [cloud-functions](2026-06-28-ldr-app-cloud-functions.md) | 云函数接口 | 前端+后端 |
| [dev-guide](2026-06-28-ldr-app-dev-guide.md) ← 本文件 | 组件/状态/交互/AI/错误 | 前端 |
