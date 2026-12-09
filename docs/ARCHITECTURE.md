# 系统架构文档

## 整体架构

```
┌─────────────────────────────────────────────────────────┐
│                    微信小程序客户端                        │
│  ┌─────────┐ ┌─────────┐ ┌─────────┐ ┌─────────┐       │
│  │  Home   │ │My-Today │ │ Mailbox │ │   Us    │ Care │  │
│  │  首页   │ │ 我的今天│ │  信箱   │ │  我们   │ 关怀 │  │
│  └────┬────┘ └────┬────┘ └────┬────┘ └────┬────┘ ┌──┘   │
│       │           │           │           │       │      │
│  ┌────┴───────────┴───────────┴───────────┴───────┴──┐   │
│  │              Zustand Store Layer                   │   │
│  │  useUserStore │ usePartnerStore │ useUnreadStore  │   │
│  └──────────────────────┬─────────────────────────────┘   │
│                         │                                  │
│  ┌──────────────────────┼─────────────────────────────┐   │
│  │            Service Layer (src/services)            │   │
│  │  api.ts 类型化云函数入口 │ db.ts 客户端直查 │ cloud.ts │   │
│  └──────────────────────┬─────────────────────────────┘   │
│                         │                                  │
│  ┌──────────────────────┼─────────────────────────────┐   │
│  │              Taro.cloud API                         │   │
│  │    callFunction()  │  database()  │  uploadFile()   │   │
│  └──────────────────────┼─────────────────────────────┘   │
└─────────────────────────┼─────────────────────────────────┘
                          │
          ┌───────────────┴───────────────┐
          │        微信云开发 CloudBase     │
          │                               │
          │  ┌─────────────────────────┐   │
          │  │    26 个云函数           │   │
          │  │  ┌──────┐ ┌──────────┐  │   │
          │  │  │鉴权层│ │ 业务逻辑层│  │   │
          │  │  │OpenID│ │sendLetter│  │   │
          │  │  │pairId│ │getMailbox│  │   │
          │  │  └──────┘ │saveMood  │  │   │
          │  │           │manageRec │  │   │
          │  │  ┌──────┐ └──────────┘  │   │
          │  │  │AI 层 │               │   │
          │  │  │9 函数 │              │   │
          │  │  │DeepSk│               │   │
          │  │  └──────┘               │   │
          │  └─────────────────────────┘   │
          │               │                │
          │  ┌────────────┴────────────┐   │
          │  │     云数据库 (22 集合)    │   │
          │  └────────────┬────────────┘   │
          │               │                │
          │  ┌────────────┴────────────┐   │
          │  │     云存储 (照片/头像)    │   │
          │  └─────────────────────────┘   │
          └─────────────────────────────────┘
                          │
          ┌───────────────┴───────────────┐
          │         外部 API               │
          │  ┌─────────┐  ┌───────────┐   │
          │  │ DeepSeek│  │ 和风天气   │   │
          │  │ Chat API│  │ Weather   │   │
          │  └─────────┘  └───────────┘   │
          └───────────────────────────────┘
```

## 数据流

### 鉴权流程

```
用户打开小程序
  ↓
wx.login() → 获取 code
  ↓
云函数 login → code2Session → 获取 openId
  ↓
查/建 users 记录 → 返回 userId + pairId
  ↓
存储到 useUserStore → 持久化到 Storage
  ↓
所有后续云函数调用 → cloud.getWXContext().OPENID 鉴权
```

### 数据读取流程（首页为例）

```
useDidShow()
  ↓
isFresh()? — 30s 新鲜度窗口内直接复用现有数据（下拉刷新不受限）
  ↓ 否
useUserStore.syncFromCloud() — 跨端同步用户资料
  ↓
useHomeData().loadData() → Promise.allSettled([
  api.getPartnerMood()      → usePartnerStore.setMood()
  api.getPartnerCheckins()  → usePartnerStore.setTodayCheckins()
  api.getWeather(city)      → usePartnerStore.setWeather() / setSelfWeather
  api.getTodayCourses(dow)  → setSelfCourses + usePartnerStore.setCourses()
  api.getPartnerInfo()      → useUserStore.setPartner()（性别/生日缺失时补齐）
  api.getUnreadCount()      → useUnreadStore.setUnread()
  api.getMailboxList()      → setRecentNotes / setRecentLetter
])
```

### Service 层约定

- **`services/cloud.ts`**：`callCloud<T>(name, data)` 统一入口。永不 throw，
  网络异常映射为 `{ code: -1 }`；`ok(res)` 类型守卫收窄 `res.data`。
- **`services/api.ts`**：每个云函数一个类型化函数（约 45 个），请求/响应类型
  与 `cloudfunctions/` 契约一一对应，页面禁止直接 `Taro.cloud.callFunction`。
- **`services/db.ts`**：客户端数据库直查（走 `_openid`/安全规则），
  页面禁止直接 `Taro.cloud.database()`。

### 写操作流程（发送书信为例）

```
用户点击发送
  ↓
client: 乐观更新 UI (sending: true)
  ↓
client: requestSubscribeMessage (授权推送)
  ↓
client: Taro.cloud.callFunction('sendLetter', { pairId, format, title, content })
  ↓
云函数 sendLetter:
  1. cloud.getWXContext().OPENID → 获取调用者身份
  2. users.where({openId}) → 查到发送者 userId + pairId
  3. 校验 sender.pairId === pairId (防止越权)
  4. cloud.openapi.security.msgSecCheck(content) → 内容安全
  5. letters.add({ pairId, senderId, content, readBy: [senderId], ... })
  6. pushLetterToReceiver() → 订阅消息推送
  7. 返回 { code: 0, data: { letterId } }
  ↓
client: 更新本地 _id (tempId → 真实 letterId)
```

## 组件树

```
<App>
  <ErrorBoundary>
    <FloatingTabBar />  ← 自定义浮动 TabBar
    <Home>              ← Tab 1（useHomeData 编排数据）
      <NetworkBanner />
      <UserBar />
      <MoodStatus />
      <WeatherCard />
      <CountdownDisplay />
      <CourseCard />
      <OverviewSection />   ← 速览折叠区
      <QuickActions />      ← 快捷入口
    </Home>
    <MyToday>           ← Tab 2
      <MoodStatus editable />
      <SkeletonLoader />
    </MyToday>
    <Mailbox>           ← Tab 3
      <HomeTab />
      <NotesTab />  <LettersTab />  <PickupsTab />  <MemosTab />
      <DeleteModal />
    </Mailbox>
    <UsPage>            ← Tab 4
      <TopTabs />
      <CheckinTab />  <AnniversaryTab />  <WishTab />  <PhotoTab />  <TogetherTab />
    </UsPage>
    <Care>              ← Tab 5
      <HomeView />  <PeriodView />  <AlertCenter />  <ArticleList />
      <NoteModal />  <CareAiModal />
    </Care>
    <GuestPlaceholder /> ← 信箱/我们页游客模式共用空状态
  </ErrorBoundary>
</App>
```

## 技术决策记录

| 决策 | 选择 | 理由 |
|------|------|------|
| 框架 | Taro 4 + React 18 | 微信小程序原生开发体验差，Taro 支持 H5 复用 |
| 状态管理 | Zustand | 比 Redux 轻量，TS 支持好，无 Provider 包裹 |
| 组件模式 | 全量 Function + Hooks | 页面用 Taro hooks（useDidShow/useLoad/useShareAppMessage），Zustand selector 原生响应；唯一例外 ErrorBoundary（componentDidCatch 仅 class 支持） |
| 数据访问 | services 三件套 | api.ts（云函数）/ db.ts（客户端直查）/ cloud.ts（callCloud 核心），页面零裸调用 |
| 云函数鉴权 | 服务端 openId 推导 | 不信任前端传入 userId，防止越权 |
| AI 调用 | 云函数中转 | API Key 不暴露到客户端，可添加频率限制 |
| 软删除 | per-user deletedBy[] | 配对双方独立删除，互不影响 |
| 内容安全 | msgSecCheck | 微信内容安全 API，仅 errCode 87014 阻断 |
| 模板消息 | 发送时授权 | 符合微信订阅消息规范（用户主动触发 → 授权） |
