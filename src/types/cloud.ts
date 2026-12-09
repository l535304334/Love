// 云函数统一返回结构
// 所有云函数应返回 { code, message, data? } 格式
// code === 0 表示成功，其他为错误码

import type { CourseItem, MoodRecord, TodayCheckin, WeatherData } from './models'

export interface CloudResult<T = unknown> {
  code: number
  message: string
  data?: T
}

// ── 错误码常量 ──
export const CODE = {
  SUCCESS: 0,
  /** 前端网络异常/云函数调用失败（本地生成，非服务端返回） */
  NETWORK_ERROR: -1,
  NOT_LOGIN: 1001,
  INVALID_PARAM: 1002,
  UNSUPPORTED_ACTION: 1003,
  USER_NOT_FOUND: 2001,
  NOT_PAIRED: 2002,
  RECORD_NOT_FOUND: 3001,
  NO_PERMISSION: 3002,
  /** updatePeriod：男方修改已提交待确认 */
  PENDING_CONFIRM: 6001,
  SERVER_ERROR: 5000,
  SERVICE_NOT_CONFIGURED: 5001,
} as const

// ── 云函数返回的具体 data 类型 ──

// login
export interface LoginData {
  userId: string
  openId: string
  isNewUser: boolean
  nickname?: string
  city?: string
  birthday?: string | null
  gender?: 'female' | 'male' | null
  avatar?: string
  togetherDate?: string | null
  nextMeetDate?: string | null
  nextMeetInfo?: string | null
  role?: 'A' | 'B' | null
  pairId: string | null
  isPaired: boolean
}

// joinPair / generatePairCode
export interface PairResultData {
  pairId: string
  code?: string
  codeExpireAt?: string | number
  togetherDate?: string
  partnerId?: string
  partnerNickname?: string
  partnerCity?: string
  partnerGender?: 'female' | 'male' | null
  partnerAvatar?: string
}

// getUserProfile（配对轮询用到的字段子集）
export interface UserProfileData {
  pair: { codeUsed?: boolean; userB?: string | null; togetherDate?: string } | null
  partner: {
    partnerId?: string
    partnerNickname?: string
    partnerCity?: string
    partnerGender?: 'female' | 'male' | null
    partnerAvatar?: string
  } | null
}

// getMailbox
export interface ListData<T> {
  list: T[]
}

export interface UnreadCountData {
  notes: number
  letters: number
  pickups: number
  memos: number
}

export interface PartnerMoodData {
  mood: MoodRecord | null
  partnerId?: string
}

export interface PartnerCheckinsData {
  checkins: TodayCheckin[]
  partnerId: string | null
}

export interface TodayCoursesData {
  selfCourses: CourseItem[]
  partnerCourses: CourseItem[]
}

export interface PartnerInfoData {
  partnerId: string
  partnerNickname: string
  partnerCity: string
  partnerGender: 'female' | 'male' | null
  partnerAvatar: string
  partnerBirthday: string | null
}

// getWeather
export type WeatherResultData = WeatherData

// AI 云函数返回
export interface AiResultData {
  text: string
}
