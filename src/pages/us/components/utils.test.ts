import { describe, test, expect } from 'vitest'
import {
  formatTime,
  getTodayString,
  formatDateDisplay,
  getCountdown,
  getElapsedDays,
  formatDateISO,
  computeStreak,
} from './utils'
import type { CheckinRecord } from './types'

describe('formatTime', () => {
  test('正确格式化时间戳为 MM-DD HH:mm', () => {
    // 2026-07-01 14:30:00 UTC
    const ts = Date.UTC(2026, 6, 1, 14, 30)
    const result = formatTime(ts)
    // 月份从 1 开始，时区相关，但格式应正确
    expect(result).toMatch(/^\d{2}-\d{2} \d{2}:\d{2}$/)
  })

  test('补零正确', () => {
    // 2026-01-05 09:05:00 UTC
    const ts = Date.UTC(2026, 0, 5, 9, 5)
    const result = formatTime(ts)
    expect(result).toMatch(/^\d{2}-\d{2} \d{2}:\d{2}$/)
  })
})

describe('getTodayString', () => {
  test('返回 YYYY-MM-DD 格式', () => {
    const result = getTodayString()
    expect(result).toMatch(/^\d{4}-\d{2}-\d{2}$/)
  })

  test('与当前日期一致', () => {
    const now = new Date()
    const y = now.getFullYear()
    const m = (now.getMonth() + 1).toString().padStart(2, '0')
    const d = now.getDate().toString().padStart(2, '0')
    expect(getTodayString()).toBe(`${y}-${m}-${d}`)
  })
})

describe('formatDateDisplay', () => {
  test('正确格式化为 M月D日', () => {
    expect(formatDateDisplay('2026-07-01')).toBe('07月01日')
    expect(formatDateDisplay('2026-12-25')).toBe('12月25日')
    expect(formatDateDisplay('2026-01-05')).toBe('01月05日')
  })
})

describe('getCountdown', () => {
  test('未来日期返回正数', () => {
    const today = new Date()
    today.setHours(0, 0, 0, 0)
    today.setDate(today.getDate() + 10)
    const future = formatDateISO(today)
    expect(getCountdown(future)).toBe(10)
  })

  test('过去日期返回负数', () => {
    const today = new Date()
    today.setHours(0, 0, 0, 0)
    today.setDate(today.getDate() - 5)
    const past = formatDateISO(today)
    expect(getCountdown(past)).toBe(-5)
  })

  test('今天返回 0', () => {
    expect(getCountdown(getTodayString())).toBe(0)
  })
})

describe('getElapsedDays', () => {
  test('过去日期返回正数', () => {
    const today = new Date()
    today.setHours(0, 0, 0, 0)
    today.setDate(today.getDate() - 5)
    const past = formatDateISO(today)
    expect(getElapsedDays(past)).toBe(5)
  })

  test('今天返回 0', () => {
    expect(getElapsedDays(getTodayString())).toBe(0)
  })

  test('未来日期返回负数', () => {
    const today = new Date()
    today.setHours(0, 0, 0, 0)
    today.setDate(today.getDate() + 3)
    const future = formatDateISO(today)
    expect(getElapsedDays(future)).toBe(-3)
  })
})

describe('formatDateISO', () => {
  test('正确格式化 Date 对象', () => {
    const d = new Date(2026, 6, 1) // 2026-07-01
    expect(formatDateISO(d)).toBe('2026-07-01')
  })

  test('补零正确', () => {
    const d = new Date(2026, 0, 5) // 2026-01-05
    expect(formatDateISO(d)).toBe('2026-01-05')
  })
})

describe('computeStreak', () => {
  const today = getTodayString()
  const yesterdayDate = new Date(today)
  yesterdayDate.setDate(yesterdayDate.getDate() - 1)
  const yesterday = formatDateISO(yesterdayDate)
  const twoDaysAgoDate = new Date(today)
  twoDaysAgoDate.setDate(twoDaysAgoDate.getDate() - 2)
  const twoDaysAgo = formatDateISO(twoDaysAgoDate)

  test('空记录返回 0', () => {
    expect(computeStreak([], 'user1')).toBe(0)
  })

  test('今天打卡返回 1', () => {
    const records: CheckinRecord[] = [
      { _id: '1', pairId: 'p1', userId: 'user1', itemId: 'i1', date: today, createdAt: Date.now() },
    ]
    expect(computeStreak(records, 'user1')).toBe(1)
  })

  test('今天和昨天打卡返回 2', () => {
    const records: CheckinRecord[] = [
      { _id: '1', pairId: 'p1', userId: 'user1', itemId: 'i1', date: today, createdAt: Date.now() },
      { _id: '2', pairId: 'p1', userId: 'user1', itemId: 'i1', date: yesterday, createdAt: Date.now() },
    ]
    expect(computeStreak(records, 'user1')).toBe(2)
  })

  test('三天连续打卡返回 3', () => {
    const records: CheckinRecord[] = [
      { _id: '1', pairId: 'p1', userId: 'user1', itemId: 'i1', date: today, createdAt: Date.now() },
      { _id: '2', pairId: 'p1', userId: 'user1', itemId: 'i1', date: yesterday, createdAt: Date.now() },
      { _id: '3', pairId: 'p1', userId: 'user1', itemId: 'i1', date: twoDaysAgo, createdAt: Date.now() },
    ]
    expect(computeStreak(records, 'user1')).toBe(3)
  })

  test('仅昨天打卡（今天未打）返回 1', () => {
    const records: CheckinRecord[] = [
      { _id: '1', pairId: 'p1', userId: 'user1', itemId: 'i1', date: yesterday, createdAt: Date.now() },
    ]
    expect(computeStreak(records, 'user1')).toBe(1)
  })

  test('仅前天打卡（断档）返回 0', () => {
    const records: CheckinRecord[] = [
      { _id: '1', pairId: 'p1', userId: 'user1', itemId: 'i1', date: twoDaysAgo, createdAt: Date.now() },
    ]
    expect(computeStreak(records, 'user1')).toBe(0)
  })

  test('过滤其他用户的记录', () => {
    const records: CheckinRecord[] = [
      { _id: '1', pairId: 'p1', userId: 'user2', itemId: 'i1', date: today, createdAt: Date.now() },
      { _id: '2', pairId: 'p1', userId: 'user1', itemId: 'i1', date: today, createdAt: Date.now() },
    ]
    expect(computeStreak(records, 'user1')).toBe(1)
  })

  test('同一天多次打卡只算 1 天', () => {
    const records: CheckinRecord[] = [
      { _id: '1', pairId: 'p1', userId: 'user1', itemId: 'i1', date: today, createdAt: Date.now() },
      { _id: '2', pairId: 'p1', userId: 'user1', itemId: 'i2', date: today, createdAt: Date.now() },
      { _id: '3', pairId: 'p1', userId: 'user1', itemId: 'i3', date: today, createdAt: Date.now() },
    ]
    expect(computeStreak(records, 'user1')).toBe(1)
  })
})
