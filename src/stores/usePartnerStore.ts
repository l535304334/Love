import { create } from 'zustand'
import type { CourseItem, WeatherData } from '../types/models'

interface MoodData {
  emoji: string
  mood: string
  activity: string
  updatedAt: number
}

// 对方今日打卡的展示数据（denormalized view-model，与 DB 层 CheckinRecord 不同）
interface TodayCheckin {
  itemId: string
  itemName: string
  icon: string
  date: string
}

interface PartnerState {
  mood: MoodData | null
  weather: WeatherData | null
  courses: CourseItem[]
  todayCheckins: TodayCheckin[]

  // Actions
  setMood: (mood: MoodData) => void
  setWeather: (weather: WeatherData) => void
  setCourses: (courses: CourseItem[]) => void
  setTodayCheckins: (checkins: TodayCheckin[]) => void
  reset: () => void
}

export const usePartnerStore = create<PartnerState>((set) => ({
  mood: null,
  weather: null,
  courses: [],
  todayCheckins: [],

  setMood: (mood) => set({ mood }),
  setWeather: (weather) => set({ weather }),
  setCourses: (courses) => set({ courses: [...courses] }),
  setTodayCheckins: (todayCheckins) => set({ todayCheckins }),
  reset: () => set({ mood: null, weather: null, courses: [], todayCheckins: [] }),
}))
