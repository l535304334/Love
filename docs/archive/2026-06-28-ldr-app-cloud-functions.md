# 两地 Love — 云函数接口清单

> **日期：** 2026-06-28

---

## 前置说明

### 哪些走云函数，哪些不走

| 操作类型 | 方式 | 原因 |
|---------|------|------|
| **简单 CRUD**（心情、课表、打卡、纪念日、愿望、相册、备忘录增删、提醒设置等） | **客户端直接读写云数据库** | 微信云开发 SDK 原生支持，无需云函数包裹 |
| **登录/配对** | 云函数 | 需要服务端生成配对码、校验配对关系 |
| **需要内容安全检查**（留言、书信） | 云函数 | 微信内容安全 API 仅可在服务端调用 |
| **需要推送通知** | 云函数 | 模板消息推送需要 access_token，仅服务端可获取 |
| **AI 调用** | 云函数 | API 密钥不能暴露在前端 |
| **外部 API**（天气） | 云函数 | API 密钥不能暴露在前端 |
| **定时任务** | 云函数（定时触发） | 唯一方式 |

---

## 云函数清单

### 一、登录与配对

#### 1. `login` ✅ 已实现

| 项目 | 内容 |
|------|------|
| **触发** | 用户点击微信授权 |
| **入参** | `code`（wx.login 返回的临时凭证） |
| **出参** | `{ userId, openId, isNewUser, pairId (if paired) }` |
| **逻辑** | 1. `code2Session` 换取 openId<br>2. 查 users 集合是否存在<br>3. 新用户创建记录 → isNewUser: true<br>4. 老用户返回 pairId（如有） → 决定进引导页还是首页 |

#### 2. `generatePairCode` ✅ 已实现

| 项目 | 内容 |
|------|------|
| **触发** | 发起方完成注册问卷 |
| **入参** | `{ userId }` |
| **出参** | `{ code }`（6位数字） |
| **逻辑** | 1. 生成6位随机数字<br>2. 写入 pair 集合：code + codeExpireAt（24h后）<br>3. 返回配对码 |

#### 3. `joinPair` ✅ 已实现

| 项目 | 内容 |
|------|------|
| **触发** | 加入方输入配对码 |
| **入参** | `{ userId, code }` |
| **出参** | `{ pairId, partnerNickname }` |
| **逻辑** | 1. 查询 pair 集合验证配对码有效性（未过期、未使用）<br>2. 更新 pair 记录：userB + codeUsed: true<br>3. 更新双方 users 记录：绑定 pairId<br>4. 返回配对成功信息 |

---

### 二、信箱（含安全检查 + 推送）

#### 4. `sendNote` ✅ 已实现

| 项目 | 内容 |
|------|------|
| **触发** | 用户在留言页签发送留言 |
| **入参** | `{ senderId, pairId, content }` |
| **出参** | `{ noteId }` |
| **逻辑** | 1. 调用微信 `security.msgSecCheck` 检查内容<br>2. 写入 notes 集合<br>3. 发送模板消息推送至对方<br>4. 返回 noteId |

#### 5. `sendLetter` ✅ 已实现

| 项目 | 内容 |
|------|------|
| **触发** | 用户在写书信页点击发送 |
| **入参** | `{ senderId, pairId, format, title, content, scheduledAt (可选) }` |
| **出参** | `{ letterId }` |
| **逻辑** | 1. 调用微信 `security.msgSecCheck` 检查内容<br>2. 写入 letters 集合<br>3. 若为即时发送 → 推送模板消息<br>4. 若为定时发送 → 不推送（定时任务触发时推送）<br>5. 返回 letterId |

#### 6. `sendPickupReminder`

> ⚠️ 当前实现：取件提醒已实现，但采用**客户端直写 pickup_reminders 集合**方式，不经过云函数。如需模板消息推送，后续可升级为云函数版本。

| 项目 | 内容 |
|------|------|
| **触发** | 用户在取件提醒页签发起提醒 |
| **入参** | `{ senderId, pairId, type, description }` |
| **出参** | `{ reminderId }` |
| **逻辑** | 1. 写入 pickup_reminders 集合<br>2. 推送模板消息至对方<br>3. 返回 reminderId |

---

### 三、经期数据

#### 7. `updatePeriod` ✅ 已实现

| 项目 | 内容 |
|------|------|
| **触发** | 用户在关怀Tab编辑经期数据 |
| **入参** | `{ userId, pairId, startDate, endDate, symptoms, notes }` |
| **出参** | `{ success, pendingConfirm }` |
| **逻辑** | 1. 判断 editor 角色<br>2. 若是女方 → 直接更新核心数据<br>3. 若是男方编辑核心日期 → 标记"待她确认"，不直接写入<br>4. 若是男方仅添加备注 → 直接写入 notes 字段 |

---

### 四、外部服务

#### 8. `getWeather` ✅ 已实现

| 项目 | 内容 |
|------|------|
| **触发** | 首页加载时 |
| **入参** | `{ city }`（城市名） |
| **出参** | `{ temp, weather, icon, forecast[] }` |
| **逻辑** | 1. 调用和风天气 API 查询城市天气<br>2. 返回实时温度、天气状况、3日预报 |

---

### 五、AI 能力

#### 9. `aiExtractMemo`

| 项目 | 内容 |
|------|------|
| **触发** | 用户自然语言输入 → 点AI提取 |
| **入参** | `{ text }` |
| **出参** | `{ title, description, remindAt (可选) }` |
| **逻辑** | 1. 构造 prompt 发给 DeepSeek<br>2. AI 解析自然语言，提取待办标题、描述、时间<br>3. 返回结构化结果（用户确认后客户端负责写入DB） |

#### 10. `aiPolishLetter`

| 项目 | 内容 |
|------|------|
| **触发** | 写书信时点击"AI润色"/"帮我写开头" |
| **入参** | `{ content, action: "polish" / "start" }` |
| **出参** | `{ polishedContent }` |
| **逻辑** | 1. 根据 action 构造不同 prompt<br>2. 调用 DeepSeek<br>3. 返回润色结果 |

#### 11. `aiGeneratePoem`

| 项目 | 内容 |
|------|------|
| **触发** | 写书信选"诗歌"格式 → 点击AI写诗 |
| **入参** | `{ keywords }` |
| **出参** | `{ poem }` |
| **逻辑** | 1. 用关键词构造 prompt<br>2. 调用 DeepSeek 生成短诗 |

#### 12. `aiHealthAdvice`

| 项目 | 内容 |
|------|------|
| **触发** | 关怀Tab中AI入口 |
| **入参** | `{ pairId, userId (女方) }` |
| **出参** | `{ advice }` |
| **逻辑** | 1. 查询近期经期数据<br>2. 构造 prompt 含周期规律<br>3. AI 生成个性化健康提示 |

#### 13. `aiSuggestCheckin`

| 项目 | 内容 |
|------|------|
| **触发** | 打卡页AI入口 |
| **入参** | `{ pairId }` |
| **出参** | `{ suggestions: [{ name, reason }] }` |
| **逻辑** | 1. 查询近期打卡记录模式<br>2. AI 推荐新打卡项 |

#### 14. `aiSuggestWish`

| 项目 | 内容 |
|------|------|
| **触发** | 愿望页AI入口 |
| **入参** | `{ pairId }` |
| **出参** | `{ suggestions: [{ title, reason }] }` |
| **逻辑** | 1. 查询愿望清单 + 一起记录 + 城市信息<br>2. AI 推荐愿望 |

#### 15. `aiCheckTone`

| 项目 | 内容 |
|------|------|
| **触发** | 书信发送前可选触发 |
| **入参** | `{ content }` |
| **出参** | `{ tone, suggestion (可选) }` |
| **逻辑** | 1. AI 分析书信语气<br>2. 若有可改善之处给出温和提示 |

#### 16. `aiGenerateReport`

| 项目 | 内容 |
|------|------|
| **触发** | 定时任务调用 / 用户手动触发 |
| **入参** | `{ pairId, period: "weekly" / "monthly" }` |
| **出参** | `{ report }`（Markdown格式） |
| **逻辑** | 1. 聚合周期内数据：信件数、打卡天、心情变化、一起记录<br>2. AI 生成温暖总结性文字<br>3. 存入可展示记录（前端读取展示） |

---

### 六、定时任务

#### 17. `scheduledTasks`

| 项目 | 内容 |
|------|------|
| **触发** | 微信云函数定时触发器（每5分钟执行） |
| **入参** | 无 |
| **出参** | 无 |
| **逻辑** | 执行以下检测并处理：<br><br>1. **经期提醒**：预测经期前一天/当天 → 推送模板消息至男方（避开她的上课时段）<br>2. **定时书信**：检查 scheduledAt 已到的书信 → 标记为已送达 + 推送<br>3. **备忘录提醒**：检查 remindAt 已到的备忘 → 推送至双方<br>4. **月度报告**：每周/每月定时 → 调用 `aiGenerateReport` → 存入报告记录<br>5. **配对码过期清理**：清理超过24h未使用的配对码<br>6. **纪念日**：不推送（首页显示） |

---

## 总结

| 类别 | 云函数 | 实现状态 |
|------|--------|---------|
| 登录配对 | `login`, `generatePairCode`, `joinPair` | ✅ 全部已实现 |
| 信箱 | `sendNote`, `sendLetter` | ✅ 已实现；`sendPickupReminder` ⚠️ 直写DB |
| 经期 | `updatePeriod` | ✅ 已实现 |
| 外部服务 | `getWeather` | ✅ 已实现 |
| AI | `aiExtractMemo`, `aiPolishLetter`, `aiGeneratePoem`, `aiHealthAdvice`, `aiSuggestCheckin`, `aiSuggestWish`, `aiCheckTone`, `aiGenerateReport` | ✅ 已实现 |
| 定时 | `scheduledTasks` | ✅ 已实现 |
| **合计** | **规划 17 个，已实现 16 个** | |

### 不需要云函数的操作（客户端直连云数据库）

- 心情更新 / 查询
- 课表模板 & 课程 CRUD
- 备忘录增删改（不含AI提取）
- 打卡项管理 & 打卡操作
- 纪念日增删改
- 愿望增删改 & 完成确认
- 相册上传（`wx.cloud.uploadFile`）/ 删除 / 查看
- 一起记录写入
- 提醒设置修改
- 用户设置修改
- 经期数据查询（写操作走云函数处理权限）
- 科普文章查询
