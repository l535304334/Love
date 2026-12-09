// 游客模式演示数据：让游客体验真实功能界面
import type { CourseItem, NoteItem, TodayCheckin, WeatherData } from '../../types/models'

export const MOCK_MOOD = { emoji: '😊', mood: '开心', activity: '图书馆', updatedAt: Date.now() }

export const MOCK_WEATHER: WeatherData = { city: '北京', temp: '25', weather: '晴', icon: '☀️' }

export const MOCK_SELF_COURSES: CourseItem[] = [
  { dayOfWeek: 1, startPeriod: 1, endPeriod: 2, name: '高等数学', location: '教1-301' },
  { dayOfWeek: 1, startPeriod: 3, endPeriod: 4, name: '大学英语', location: '教2-201' },
]

export const MOCK_PARTNER_COURSES: CourseItem[] = [
  { dayOfWeek: 1, startPeriod: 1, endPeriod: 2, name: '数据结构', location: '理科楼-105' },
  { dayOfWeek: 1, startPeriod: 5, endPeriod: 6, name: '线性代数', location: '理科楼-203' },
]

export const MOCK_NOTES: NoteItem[] = [
  { _id: 'mock-1', senderId: 'partner', content: '今天的晚霞好美，想和你分享 🌅', createdAt: Date.now() },
  { _id: 'mock-2', senderId: 'partner', content: '记得按时吃饭，不要熬夜哦 ❤️', createdAt: Date.now() },
]

export const MOCK_CHECKINS: TodayCheckin[] = [
  { itemId: 'mock-c1', itemName: '考研复习', icon: '📚', date: '' },
  { itemId: 'mock-c2', itemName: '喝水', icon: '💧', date: '' },
  { itemId: 'mock-c3', itemName: '运动', icon: '🏃', date: '' },
]

export const MOCK_COUNTDOWNS = { together: 128, birthday: 23 }
