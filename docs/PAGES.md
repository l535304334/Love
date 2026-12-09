# 页面说明

> 所有页面均为函数组件 + Taro hooks；数据访问统一经由 `src/services/`（api.ts 云函数 / db.ts 客户端直查），
> 下文"数据源"中的云函数与集合名即对应 service 层的类型化入口。

## 路由结构

```
Tab 页面（5 个，switchTab）
├── pages/home/index        — 首页 Dashboard
├── pages/my-today/index    — 我的今天
├── pages/mailbox/index     — 信箱
├── pages/us/index          — 我们
└── pages/care/index        — 关怀

子页面（15 个，navigateTo）
├── pages/guide/index       — 引导页
├── pages/login/index       — 登录
├── pages/register/index    — 注册填写资料
├── pages/pair-code/index   — 配对码（生成/输入）
├── pages/letter-compose/index — 写信
├── pages/letter-detail/index  — 书信详情
├── pages/pickup-compose/index — 取件编辑
├── pages/memo-compose/index   — 备忘编辑
├── pages/photo-detail/index   — 照片详情
├── pages/anniversary-add/index — 纪念日编辑
├── pages/wish-add/index    — 愿望编辑
├── pages/settings/index    — 设置
├── pages/course-editor/index  — 课程编辑
├── pages/privacy/index     — 隐私政策
└── pages/article-detail/index — 科普文章详情
```

## Tab 页面详解

### 1. 首页 `pages/home/`

**功能**: 对方状态总览 + 快捷入口  
**数据源**: 
- `getMailbox(getPartnerMood)` — 对方心情
- `getMailbox(unreadCount)` — 未读数
- `getMailbox(getAnniversaries)` — 纪念日
- `getWeather` — 对方城市天气
- `db.checkin_records` + `db.checkin_items` — 对方打卡
- `db.courses` — 双方课程

**组件**: `CountdownDisplay`, `MoodStatus`, `WeatherCard`, `CourseCard`, `UserBar`, `NetworkBanner`
**交互**: 下拉刷新、折叠/展开速览区、快捷入口（记心情/留言/取件/一起）
**分享**: 动态标题（含对方昵称）+ 朋友圈分享
**天气卡片**: 订阅 `usePartnerStore` 变化自动刷新；获取失败显示重试提示

### 2. 我的今天 `pages/my-today/`

**功能**: 记录每日心情 + 查看历史 + 课程入口
**数据源**:
- `db.moods.where({userId, createdAt >= yesterday})` — 心情历史（仅今天和昨天）
- `saveMood` — 保存心情
- `saveMood.delete` — 删除心情
- `saveMood.cleanup` — 页面加载时主动清理两天前旧记录

**组件**: `MoodStatus` (editable), `NetworkBanner`
**交互**: Emoji 选择、文字输入、时间线显示日期(MM-DD HH:mm)、长按删除、下拉刷新

### 3. 信箱 `pages/mailbox/`

**功能**: 留言/书信/取件/备忘录 四合一 Tab  
**子 Tab**: HomeTab(入口卡片) → NotesTab / LettersTab / PickupsTab / MemosTab  
**数据源**:
- `getMailbox(list)` — 各 Tab 列表
- `getMailbox(unreadCount)` — 未读数
- `sendNote` — 发送留言（乐观更新）
- `updateMessage(markRead/delete/toggle/toggleMemo/editNote)` — 状态管理

**特性**: 
- 留言乐观更新（发送即显示，失败回滚）
- 已读状态联动（切换 Tab 自动标记已读）
- per-user 软删除
- 长按编辑/删除

### 4. 我们 `pages/us/`

**功能**: 情侣共同回忆管理（5 个子 Tab）  
**子 Tab**:
- `CheckinTab` — 每日打卡（创建/删除打卡项，统计连续天数）
- `AnniversaryTab` — 纪念日管理（倒计时/已过天数）
- `WishTab` — 愿望清单（待完成/已完成，上传完成照片）
- `PhotoTab` — 相册（上传→压缩→云存储，图文浏览）
- `TogetherTab` — 一起看/听（跳转腾讯视频/酷狗音乐小程序）

**数据源**: `db.checkin_items/records`, `db.wishes`, `db.photos`, `db.anniversaries`, `db.together_records`  
**特性**: refreshTrigger 模式（父组件通知子组件重新加载）

### 5. 关怀 `pages/care/`

**功能**: 经期关怀 + 提醒中心 + 健康科普
**子视图**:
- `HomeView` — 卡片入口（经期状态/提醒数量/文章数量/AI 建议按钮）
- `PeriodView` — 经期日历（选择日期范围、自定义周期长度、记录编辑/删除）
- `AlertCenter` — 提醒开关（经期/留言/书信/取件/备忘）
- `ArticleList` — AI 生成科普文章（每日 4 篇，支持重新生成）

**数据源**: `updatePeriod(list/delete/addNote)`, `aiGenerateArticle`, `aiHealthAdvice`
**特性**: 日历双击选期、男方关怀备注（addNote）、pendingConfirm 机制、记录编辑/删除

## 关键子页面

### 登录/注册流程

```
guide → login (wx.login 获取 code)
  ├── 新用户 → register (填写资料) → pair-code?mode=generate
  └── 老用户 → 已配对? home : pair-code?mode=input
```

### 配对流程

```
generatePairCode → 生成 6 位数字码（24h 有效）
  → 对方输入配对码 → joinPair → 原子更新（防并发）
  → 预置打卡项 → 配对成功
```

### 书信发送流程

```
letter-compose
  ├── 填写标题/正文
  ├── AI 润色 → aiPolishLetter(polish)
  ├── AI 开头 → aiPolishLetter(start)
  ├── AI 诗歌 → aiGeneratePoem
  ├── AI 语感 → aiCheckTone
  ├── 定时发送（选择未来时间）
  └── 发送 → sendLetter → 信封动画 → 订阅消息推送
```

### 设置页

`pages/settings/`
- 头像上传（微信头像/自定义图片 → 云存储）
- 昵称编辑
- 隐私政策
- 关于信息

## 页面配置

每个页面有独立的 `index.config.ts`:
```typescript
export default definePageConfig({
  navigationBarTitleText: '页面标题',
})
```

全局窗口配置在 `app.config.ts`:
```typescript
window: {
  navigationBarTitleText: '两地 Love',
  navigationBarBackgroundColor: '#FFF5F8',
  backgroundColor: '#FFF5F8',
}
```

5 个 Tab 页面（home/my-today/mailbox/us/care）使用微信默认导航栏，通过 `navigationBarTitleText` 配置页面标题。

TabBar 使用 `custom: true` 自定义实现（`src/custom-tab-bar/`），用 Emoji 替代图标，含未读 badge 和头像入口。
