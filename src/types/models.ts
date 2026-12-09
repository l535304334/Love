// 共享数据模型类型
// 这些类型在多个页面或组件间使用，统一定义在此避免重复

// ── 纪念日 ──
export type AnniversaryType = 'together' | 'birthday' | 'custom'

export interface AnniversaryItem {
  _id: string
  pairId: string
  name: string
  date: string
  type: AnniversaryType
  createdBy: string
}

// ── 打卡 ──
export interface CheckinItem {
  _id: string
  pairId: string
  name: string
  icon: string
  type: 'daily' | 'free'
  createdBy: string
}

export interface CheckinRecord {
  _id: string
  pairId: string
  userId: string
  itemId: string
  date: string
  createdAt: number
}

/** 对方今日打卡的展示数据（denormalized view-model） */
export interface TodayCheckin {
  itemId: string
  itemName: string
  icon: string
  date: string
}

// ── 愿望 ──
export interface WishItem {
  _id: string
  pairId: string
  title: string
  description: string
  status: 'pending' | 'done'
  donePhoto: string
  createdBy: string
  createdAt: number
}

// ── 照片 ──
export interface PhotoItem {
  _id: string
  pairId: string
  fileID: string
  note: string
  createdBy: string
  createdAt: number
}

// ── 一起记录 ──
export interface TogetherRecord {
  _id: string
  pairId: string
  type: 'watch' | 'listen'
  content: string
  createdBy: string
  createdAt: number
}

// ── 经期记录 ──
export interface PeriodRecord {
  _id: string
  pairId: string
  userId: string
  startDate: string
  endDate: string
  symptoms?: string
  notes?: string
  notesBy?: string
  createdAt: number
}

// ── 课程 ──
export interface CourseItem {
  dayOfWeek: number
  startPeriod: number
  endPeriod: number
  name: string
  location: string
}

// ── 天气 ──
export interface WeatherData {
  city: string
  temp: string
  weather: string
  icon: string
}

// ── 心情 ──
export interface MoodRecord {
  _id: string
  userId: string
  pairId: string | null
  emoji: string
  mood: string
  activity: string
  createdAt: number | Date
}

// ── 信箱消息（per-user 已阅 readBy / 软删除 deletedBy）──
export interface NoteItem {
  _id: string
  senderId: string
  content: string
  readBy?: string[]
  isRead?: boolean // 旧字段兼容
  createdAt: number
}

export interface LetterItem {
  _id: string
  title: string
  content: string
  format: 'letter' | 'poem'
  senderId: string
  readBy?: string[]
  isRead?: boolean // 旧字段兼容
  isScheduled: boolean
  scheduledAt: string | null
  createdAt: number
}

export interface PickupItem {
  _id: string
  type: string
  description: string
  address?: string
  pickupTime?: string | null
  itemContent?: string
  warmTip?: string
  status: 'pending' | 'done'
  creatorId: string
  createdAt: number
}

export interface MemoItem {
  _id: string
  title: string
  description: string
  remindAt: string | null
  done: boolean
  creatorId: string
  createdAt: number
}

// ── 消息提醒设置 ──
export interface NotificationSettings {
  _id?: string
  userId: string
  pairId: string
  periodAlert: boolean
  moodAlertList: string[]
  noteAlert?: boolean
  letterAlert?: boolean
  pickupAlert?: boolean
  memoAlert?: boolean
}

// ── 知识科普文章 ──
export interface KnowledgeArticle {
  _id: string
  title: string
  summary: string
  content: string
  createdAt: number
}
