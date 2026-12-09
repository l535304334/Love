import { describe, it, expect } from 'vitest'
import { formatTimeMD, formatTimeHM, isToday, isYesterday } from './date'

describe('formatTimeMD / formatTimeHM（兼容 number 与 Date 入参）', () => {
  const ts = new Date(2026, 6, 26, 9, 5).getTime()

  it('number 时间戳格式化为 MM-DD HH:mm', () => {
    expect(formatTimeMD(ts)).toBe('07-26 09:05')
  })

  it('Date 对象与 number 时间戳结果一致', () => {
    expect(formatTimeMD(new Date(ts))).toBe(formatTimeMD(ts))
    expect(formatTimeHM(new Date(ts))).toBe(formatTimeHM(ts))
  })

  it('formatTimeHM 输出 HH:mm 并补零', () => {
    expect(formatTimeHM(new Date(2026, 0, 1, 8, 3))).toBe('08:03')
  })
})

describe('isToday / isYesterday', () => {
  it('当前时刻属于今天', () => {
    expect(isToday(Date.now())).toBe(true)
    expect(isToday(new Date())).toBe(true)
  })

  it('昨天的时间属于昨天而非今天', () => {
    const y = new Date()
    y.setDate(y.getDate() - 1)
    expect(isYesterday(y)).toBe(true)
    expect(isYesterday(y.getTime())).toBe(true)
    expect(isToday(y)).toBe(false)
  })

  it('前天既不是今天也不是昨天', () => {
    const d = new Date()
    d.setDate(d.getDate() - 2)
    expect(isToday(d)).toBe(false)
    expect(isYesterday(d)).toBe(false)
  })
})
