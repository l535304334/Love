# 数据库设计文档

## 集合总览（22 个集合）

### 用户与配对

#### `users` — 用户信息
| 字段 | 类型 | 说明 |
|------|------|------|
| `_id` | string | 用户 ID（自动生成） |
| `_openid` | string | 微信 OpenID |
| `openId` | string | 微信 OpenID（冗余，查询用） |
| `nickname` | string | 昵称 |
| `avatar` | string | 头像 URL |
| `gender` | 'male' \| 'female' \| null | 性别 |
| `city` | string | 城市 |
| `birthday` | string \| null | 生日 (YYYY-MM-DD) |
| `pairId` | string \| null | 所属配对 ID |
| `role` | 'A' \| 'B' \| null | 配对角色（A=发起方） |
| `togetherDate` | string \| null | 在一起日期 |
| `nextMeetDate` | string \| null | 下次见面日期 |
| `nextMeetInfo` | string \| null | 下次见面信息 |
| `createdAt` | Date | 创建时间 |
| `updatedAt` | Date | 更新时间 |

#### `pairs` — 配对关系
| 字段 | 类型 | 说明 |
|------|------|------|
| `_id` | string | 配对 ID |
| `code` | string | 6 位数字配对码 |
| `userA` | string | 发起方 userId |
| `userB` | string \| null | 加入方 userId |
| `codeExpireAt` | Date | 配对码过期时间（24h） |
| `codeUsed` | boolean | 配对码是否已使用 |
| `pairedAt` | Date | 配对成功时间 |
| `nextMeetDate` | string \| null | 下次见面日期 |
| `nextMeetInfo` | string \| null | 下次见面信息 |
| `togetherDate` | string \| null | 在一起日期 |
| `expired` | boolean | 是否已清理标记 |
| `createdAt` | Date | 创建时间 |

**安全级别**: 🔴 HIGHEST — 客户端不可读写

### 通信

#### `notes` — 留言
| 字段 | 类型 | 说明 |
|------|------|------|
| `_id` | string | 留言 ID |
| `pairId` | string | 所属配对 |
| `senderId` | string | 发送者 userId |
| `content` | string | 留言内容（≤500字） |
| `readBy` | string[] | 已读用户 ID 列表（发送者自动加入） |
| `deletedBy` | string[] | 已删除用户 ID 列表（per-user 软删除） |
| `createdAt` | Date | 创建时间 |

#### `letters` — 书信
| 字段 | 类型 | 说明 |
|------|------|------|
| `_id` | string | 书信 ID |
| `pairId` | string | 所属配对 |
| `senderId` | string | 发送者 userId |
| `title` | string | 标题 |
| `content` | string | 正文（≤2000字） |
| `format` | 'letter' \| 'poem' | 格式 |
| `readBy` | string[] | 已读用户 ID 列表 |
| `deletedBy` | string[] | 已删除用户 ID 列表 |
| `isScheduled` | boolean | 是否定时发送 |
| `scheduledAt` | Date \| null | 定时发送时间 |
| `deliveredAt` | Date \| null | 实际送达时间 |
| `createdAt` | Date | 创建时间 |

#### `pickup_reminders` — 取件提醒
| 字段 | 类型 | 说明 |
|------|------|------|
| `_id` | string | 提醒 ID |
| `pairId` | string | 所属配对 |
| `creatorId` | string | 创建者 userId |
| `type` | string | 类型（外卖/快递/其他） |
| `address` | string | 取件地址 |
| `pickupTime` | string \| null | 取件时间（YYYY-MM-DD HH:mm） |
| `itemContent` | string | 商品内容 |
| `warmTip` | string | 温馨提示 |
| `status` | 'pending' \| 'done' | 状态 |
| `deletedBy` | string[] | 已删除用户 ID 列表（per-user 软删除） |
| `createdAt` | Date | 创建时间 |
| `updatedAt` | Date | 更新时间 |

#### `memos` — 共享备忘录
| 字段 | 类型 | 说明 |
|------|------|------|
| `_id` | string | 备忘 ID |
| `pairId` | string | 所属配对 |
| `creatorId` | string | 创建者 userId |
| `title` | string | 标题 |
| `description` | string | 描述 |
| `remindAt` | string \| null | 提醒时间（YYYY-MM-DD 或 YYYY-MM-DD HH:mm） |
| `done` | boolean | 是否完成 |
| `reminded` | boolean | 是否已推送提醒（定时任务幂等标记） |
| `remindedAt` | Date \| null | 推送时间 |
| `deletedBy` | string[] | 已删除用户 ID 列表（per-user 软删除） |
| `createdAt` | Date | 创建时间 |
| `updatedAt` | Date | 更新时间 |

### 生活记录

#### `moods` — 心情记录
| 字段 | 类型 | 说明 |
|------|------|------|
| `userId` | string | 用户 ID |
| `pairId` | string \| null | 所属配对 |
| `emoji` | string | 表情 |
| `mood` | string | 心情描述 |
| `activity` | string | 正在做的事 |
| `createdAt` | Date | 创建时间 |

#### `period_data` — 经期记录
| 字段 | 类型 | 说明 |
|------|------|------|
| `pairId` | string | 所属配对 |
| `userId` | string | 记录者（女方） |
| `startDate` | string | 开始日期 |
| `endDate` | string | 结束日期 |
| `symptoms` | string | 症状 |
| `notes` | string | 备注（男方关怀） |
| `notesBy` | string | 备注者 userId |
| `pendingConfirm` | boolean | 是否有待确认修改 |
| `pendingUpdate` | object \| null | 待确认的修改内容 |
| `createdAt` | Date | 创建时间 |

#### `courses` — 课程
| 字段 | 类型 | 说明 |
|------|------|------|
| `userId` | string | 用户 ID |
| `pairId` | string | 所属配对 |
| `dayOfWeek` | number | 星期几（1-7） |
| `startPeriod` | number | 开始节数 |
| `endPeriod` | number | 结束节数 |
| `name` | string | 课程名称 |
| `location` | string | 上课地点 |
| `weeks` | string \| null | 周次 |
| `weekType` | string \| null | 单双周 |
| `color` | string \| null | 课程颜色 |

#### `schedule_templates` — 课程表模板
| 字段 | 类型 | 说明 |
|------|------|------|
| `userId` | string | 用户 ID |
| `startTime` | string | 第一节课开始时间 |
| `periodDuration` | number | 每节课时长（分钟） |
| `breakDuration` | number | 课间休息（分钟） |
| `periodsPerDay` | number | 每天节数 |

### 社交功能

#### `checkin_items` — 打卡项
| 字段 | 类型 | 说明 |
|------|------|------|
| `pairId` | string | 所属配对 |
| `name` | string | 打卡名称 |
| `icon` | string | 图标 Emoji |
| `type` | 'daily' \| 'free' | 打卡类型 |
| `createdBy` | string | 创建者 |

#### `checkin_records` — 打卡记录
| 字段 | 类型 | 说明 |
|------|------|------|
| `pairId` | string | 所属配对 |
| `userId` | string | 打卡用户 |
| `itemId` | string | 打卡项 ID |
| `date` | string | 打卡日期 |
| `createdAt` | Date | 打卡时间 |

#### `wishes` — 愿望清单
| 字段 | 类型 | 说明 |
|------|------|------|
| `pairId` | string | 所属配对 |
| `title` | string | 愿望名称 |
| `description` | string | 愿望描述 |
| `status` | 'pending' \| 'done' | 状态 |
| `donePhoto` | string | 完成照片 fileID |
| `createdBy` | string | 创建者 |
| `createdAt` | Date | 创建时间 |

#### `anniversaries` — 纪念日
| 字段 | 类型 | 说明 |
|------|------|------|
| `pairId` | string | 所属配对 |
| `name` | string | 纪念日名称 |
| `date` | string | 日期 (MM-DD) |
| `type` | 'together' \| 'birthday' \| 'custom' | 类型 |
| `createdBy` | string | 创建者 |
| `autoGenerated` | boolean | 是否自动生成 |
| `userId` | string \| null | 关联用户（生日纪念日） |

#### `photos` — 照片
| 字段 | 类型 | 说明 |
|------|------|------|
| `pairId` | string | 所属配对 |
| `fileID` | string | 云存储文件 ID |
| `note` | string | 照片备注 |
| `createdBy` | string | 上传者 |
| `createdAt` | Date | 上传时间 |

#### `together_records` — 一起记录
| 字段 | 类型 | 说明 |
|------|------|------|
| `pairId` | string | 所属配对 |
| `type` | 'watch' \| 'listen' | 类型 |
| `content` | string | 内容描述 |
| `createdBy` | string | 创建者 |
| `createdAt` | Date | 创建时间 |

### 系统

#### `notification_settings` — 通知设置
| 字段 | 类型 | 说明 |
|------|------|------|
| `userId` | string | 用户 ID |
| `pairId` | string | 所属配对 |
| `periodAlert` | boolean | 经期提醒 |
| `moodAlertList` | string[] | 心情提醒列表 |
| `noteAlert` | boolean | 留言提醒 |
| `letterAlert` | boolean | 书信提醒 |
| `pickupAlert` | boolean | 取件提醒 |
| `memoAlert` | boolean | 备忘提醒 |

#### `notification_logs` — 推送日志
| 字段 | 类型 | 说明 |
|------|------|------|
| `pairId` | string | 所属配对 |
| `type` | string | 推送类型 |
| `targetDate` | string | 目标日期（幂等去重） |
| `createdAt` | Date | 推送时间 |

#### `knowledge_articles` — 科普文章
| 字段 | 类型 | 说明 |
|------|------|------|
| `title` | string | 标题 |
| `summary` | string | 摘要 |
| `content` | string | 正文 |
| `topicKey` | string | 主题 key |
| `dateStr` | string | 生成日期（每日去重） |
| `createdAt` | Date | 生成时间 |

#### `reports` — 周报/月报
| 字段 | 类型 | 说明 |
|------|------|------|
| `pairId` | string | 所属配对 |
| `type` | 'weekly' \| 'monthly' | 报告类型 |
| `periodKey` | string | 周期标识（ISO 周号 / YYYY-MM） |
| `createdAt` | Date | 生成时间 |

#### `weather_cache` — 天气缓存
| 字段 | 类型 | 说明 |
|------|------|------|
| `city` | string | 城市名 |
| `data` | object | 天气数据 |
| `updatedAt` | Date | 更新时间 |

#### `rate_limits` — 频率限制
| 字段 | 类型 | 说明 |
|------|------|------|
| `openId` | string | 用户 OpenID |
| `type` | string | 限制类型 |
| `timestamp` | number | 请求时间戳 |

> ⚠️ 需要设置 `timestamp` 字段 TTL 索引（60s）

### 索引建议

| 集合 | 索引 | 类型 |
|------|------|------|
| `users` | `openId` | 唯一索引 |
| `pairs` | `code` + `codeUsed` | 复合索引 |
| `notes` / `letters` | `pairId` + `createdAt` | 复合索引 |
| `moods` | `userId` + `createdAt` | 复合索引 |
| `period_data` | `pairId` + `createdAt` | 复合索引 |
| `checkin_records` | `pairId` + `date` | 复合索引 |
| `courses` | `userId` + `dayOfWeek` | 复合索引 |
| `knowledge_articles` | `dateStr` | 单字段索引 |
| `rate_limits` | `openId` + `timestamp` | 复合索引 + TTL |
