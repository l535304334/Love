import { useCallback, useRef, useState } from 'react'
import { useUserStore } from '../../stores/useUserStore'
import { useUnreadStore } from '../../stores/useUnreadStore'
import { usePartnerStore } from '../../stores/usePartnerStore'
import {
  getMailboxList,
  getPartnerCheckins,
  getPartnerInfo,
  getPartnerMood,
  getTodayCourses,
  getUnreadCount,
  getWeather,
} from '../../services/api'
import { ok } from '../../services/cloud'
import type { CourseItem, LetterItem, NoteItem, WeatherData } from '../../types/models'

// 数据新鲜度窗口：30s 内重复进入首页不再全量拉取（下拉刷新不受限）
const FRESH_WINDOW_MS = 30_000

/**
 * 首页数据编排：并发拉取心情/打卡/天气/课程/未读/速览，
 * 共享数据写入 store，页面私有数据留在本地 state
 */
export function useHomeData() {
  const [loading, setLoading] = useState(true)
  const [weatherLoading, setWeatherLoading] = useState(false)
  const [weatherError, setWeatherError] = useState(false)
  const [selfWeather, setSelfWeather] = useState<WeatherData | null>(null)
  const [selfCourses, setSelfCourses] = useState<CourseItem[]>([])
  const [recentNotes, setRecentNotes] = useState<NoteItem[]>([])
  const [recentLetter, setRecentLetter] = useState<LetterItem | null>(null)
  const firstLoadDone = useRef(false)
  const lastLoadTs = useRef(0)

  /** 数据是否仍在新鲜度窗口内（onShow 时用于跳过重复拉取） */
  const isFresh = useCallback(() => Date.now() - lastLoadTs.current < FRESH_WINDOW_MS, [])

  const loadData = useCallback(async (isRefresh = false) => {
    if (!isRefresh && !firstLoadDone.current) setLoading(true)
    const userStore = useUserStore.getState()
    const tasks: Promise<unknown>[] = []

    if (userStore.pairId) {
      // 对方最新心情
      tasks.push(
        getPartnerMood().then((res) => {
          if (ok(res) && res.data.mood) {
            const mood = res.data.mood
            usePartnerStore.getState().setMood({
              emoji: mood.emoji,
              mood: mood.mood,
              activity: mood.activity || '',
              updatedAt: new Date(mood.createdAt).getTime(),
            })
          }
        }),
      )

      // 对方今日打卡
      tasks.push(
        getPartnerCheckins().then((res) => {
          if (ok(res)) usePartnerStore.getState().setTodayCheckins(res.data.checkins)
        }),
      )

      // 未读数
      tasks.push(
        getUnreadCount(userStore.pairId).then((res) => {
          if (ok(res)) useUnreadStore.getState().setUnread(res.data)
        }),
      )

      // 最近留言（速览取最近 2 条）
      tasks.push(
        getMailboxList('notes', userStore.pairId).then((res) => {
          if (ok(res)) setRecentNotes(res.data.list.slice(0, 2))
        }),
      )

      // 最近书信（速览取最近 1 封）
      tasks.push(
        getMailboxList('letters', userStore.pairId).then((res) => {
          if (ok(res)) setRecentLetter(res.data.list[0] || null)
        }),
      )
    }

    // 天气：对方城市优先，否则自身城市
    const weatherCity = userStore.partnerCity || userStore.city
    if (weatherCity) {
      setWeatherLoading(true)
      setWeatherError(false)
      const isPartnerCity = !!userStore.partnerCity
      tasks.push(
        getWeather(weatherCity)
          .then((res) => {
            if (ok(res)) {
              if (isPartnerCity) usePartnerStore.getState().setWeather(res.data)
              else setSelfWeather(res.data)
            } else {
              setWeatherError(true)
            }
          })
          .finally(() => setWeatherLoading(false)),
      )
    }

    if (userStore.userId) {
      // 今日课程（自己 + 对方）
      const today = new Date()
      const dayOfWeek = today.getDay() === 0 ? 7 : today.getDay()
      tasks.push(
        getTodayCourses(dayOfWeek).then((res) => {
          if (ok(res)) {
            setSelfCourses(res.data.selfCourses)
            usePartnerStore.getState().setCourses(res.data.partnerCourses)
          } else {
            setSelfCourses([])
            usePartnerStore.getState().setCourses([])
          }
        }),
      )

      // 补齐对方资料（性别/生日缺失时，用于"她/他"称呼 + 生日倒计时）
      if (userStore.partnerId && (!userStore.partnerGender || !userStore.partnerBirthday)) {
        tasks.push(
          getPartnerInfo().then((res) => {
            if (ok(res) && res.data) {
              useUserStore.getState().setPartner({
                partnerId: res.data.partnerId,
                partnerNickname: res.data.partnerNickname || userStore.partnerNickname,
                partnerCity: res.data.partnerCity || userStore.partnerCity,
                partnerGender: res.data.partnerGender,
                partnerAvatar: res.data.partnerAvatar || userStore.partnerAvatar,
                partnerBirthday: res.data.partnerBirthday || null,
              })
            }
          }),
        )
      }
    }

    await Promise.allSettled(tasks)
    firstLoadDone.current = true
    lastLoadTs.current = Date.now()
    setLoading(false)
  }, [])

  return {
    loading,
    weatherLoading,
    weatherError,
    selfWeather,
    selfCourses,
    recentNotes,
    recentLetter,
    loadData,
    isFresh,
  }
}
