import { create } from 'zustand'
import Taro from '@tarojs/taro'
import { useUnreadStore } from './useUnreadStore'
import { usePartnerStore } from './usePartnerStore'
import { callCloud } from '../services/cloud'
import type { CloudResult } from '../types/cloud'

// 仅数据字段（不含 action 方法），用于类型安全的 setter
interface UserData {
  userId: string | null
  openId: string | null
  nickname: string
  city: string
  birthday: string | null
  avatar: string
  gender: 'female' | 'male' | null
  pairId: string | null
  role: 'A' | 'B' | null
  partnerId: string | null
  partnerNickname: string
  partnerCity: string
  partnerGender: 'female' | 'male' | null
  partnerAvatar: string
  partnerBirthday: string | null
  togetherDate: string | null
  nextMeetDate: string | null
  nextMeetInfo: string | null
  isLoggedIn: boolean
  isPaired: boolean
  isGuest: boolean
}

interface UserState extends UserData {
  // Actions
  setUser: (user: Partial<UserData>) => void
  setPartner: (partner: { partnerId: string; partnerNickname: string; partnerCity: string; partnerGender?: 'female' | 'male' | null; partnerAvatar?: string; partnerBirthday?: string | null }) => void
  setPairInfo: (info: { pairId: string; role: 'A' | 'B'; togetherDate: string }) => void
  setMeetInfo: (nextMeetDate: string, nextMeetInfo: string) => void
  guestLogin: () => void
  exitGuest: () => void
  persist: () => void
  restore: () => void
  syncFromCloud: () => Promise<CloudResult<Partial<UserData>>>
  logout: () => void
}

const initialState: UserData = {
  userId: null,
  openId: null,
  nickname: '',
  city: '',
  birthday: null,
  avatar: '',
  gender: null,
  pairId: null,
  role: null,
  partnerId: null,
  partnerNickname: '',
  partnerCity: '',
  partnerGender: null,
  partnerAvatar: '',
  partnerBirthday: null,
  togetherDate: null,
  nextMeetDate: null,
  nextMeetInfo: null,
  isLoggedIn: false,
  isPaired: false,
  isGuest: false,
}

// 持久化到 storage 的字段（仅数据字段，不含 action）
const PERSIST_KEYS: readonly (keyof UserData)[] = [
  'userId', 'openId', 'nickname', 'city', 'birthday', 'gender', 'avatar',
  'pairId', 'role', 'partnerId', 'partnerNickname', 'partnerCity', 'partnerGender', 'partnerAvatar', 'partnerBirthday',
  'togetherDate', 'nextMeetDate', 'nextMeetInfo', 'isPaired',
]

// syncFromCloud 允许写入的字段白名单（防止云函数返回多余字段污染 store）
const SYNC_KEYS: readonly (keyof UserData)[] = [
  'userId', 'openId', 'nickname', 'city', 'birthday', 'gender', 'avatar',
  'pairId', 'role', 'partnerId', 'partnerNickname', 'partnerCity', 'partnerGender', 'partnerAvatar', 'partnerBirthday',
  'togetherDate', 'nextMeetDate', 'nextMeetInfo', 'isPaired',
]

export const useUserStore = create<UserState>((set, get) => ({
  ...initialState,

  setUser: (user) =>
    set({
      ...user,
      isLoggedIn: true,
      isGuest: false,
    }),

  setPartner: (partner) =>
    set({ ...partner }),

  setPairInfo: (info) =>
    set({ ...info, isPaired: true }),

  setMeetInfo: (nextMeetDate, nextMeetInfo) =>
    set({ nextMeetDate, nextMeetInfo }),

  // 进入游客模式：可浏览多数功能，但不会存储记录
  guestLogin: () =>
    set({
      isGuest: true,
      nickname: '游客',
      gender: null,
      city: '',
      avatar: '',
    }),

  // 退出游客模式
  exitGuest: () =>
    set({ ...initialState }),

  // 将当前 store 状态持久化到 storage，供下次启动恢复
  persist: () => {
    const state = get()
    if (!state.userId) return
    const data: Record<string, unknown> = {}
    for (const key of PERSIST_KEYS) {
      data[key] = state[key]
    }
    Taro.setStorageSync('userData', data)
  },

  // 从 storage 恢复 store 状态（app.tsx 启动时调用）
  restore: () => {
    try {
      const userData = Taro.getStorageSync('userData')
      if (userData && userData.userId) {
        // 白名单过滤，防止旧 schema 或损坏数据污染 store
        const filtered: Partial<UserData> = {}
        for (const key of PERSIST_KEYS) {
          if (userData[key] !== undefined) {
            filtered[key] = userData[key]
          }
        }
        set({ ...filtered, isLoggedIn: true })
      }
    } catch (e) {
      console.error('[useUserStore] 恢复用户状态失败:', e)
    }
  },

  // 从云端同步最新用户信息（跨端同步用，页面 onShow 调用）
  syncFromCloud: async () => {
    try {
      const result = await callCloud<Partial<UserData>>('getUserProfile')
      if (result.code === 0 && result.data) {
        // 白名单过滤：仅写入允许的字段，防止云函数返回多余字段覆盖 action
        const data = result.data
        const filtered: Partial<UserData> = {}
        for (const key of SYNC_KEYS) {
          if (data[key] !== undefined) {
            (filtered as Record<string, unknown>)[key] = data[key]
          }
        }
        set({ ...filtered, isLoggedIn: true })
        get().persist()
      }
      return result
    } catch (err) {
      console.error('[useUserStore] syncFromCloud 失败:', err)
      return { code: 5001, message: '同步失败' }
    }
  },

  logout: () => {
    Taro.removeStorageSync('userData')
    Taro.removeStorageSync('userId')
    Taro.removeStorageSync('isGuest')
    set({ ...initialState })
    // 清理其他 store，防止跨账号数据残留
    useUnreadStore.getState().clearAll()
    usePartnerStore.getState().reset()
  },
}))
