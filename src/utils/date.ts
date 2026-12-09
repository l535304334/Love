/**
 * 共享日期时间工具函数
 */

/** 获取今日日期字符串 YYYY-MM-DD */
export function getTodayString(): string {
  const d = new Date()
  return formatDateISO(d)
}

/** 格式化 Date 为 ISO 字符串 YYYY-MM-DD */
export function formatDateISO(d: Date): string {
  const y = d.getFullYear()
  const m = (d.getMonth() + 1).toString().padStart(2, '0')
  const day = d.getDate().toString().padStart(2, '0')
  return `${y}-${m}-${day}`
}

/** 格式化时间戳为 MM-DD HH:mm（兼容云数据库返回的 Date 对象） */
export function formatTimeMD(timestamp: number | Date): string {
  const d = new Date(timestamp)
  const month = (d.getMonth() + 1).toString().padStart(2, '0')
  const day = d.getDate().toString().padStart(2, '0')
  const hour = d.getHours().toString().padStart(2, '0')
  const min = d.getMinutes().toString().padStart(2, '0')
  return `${month}-${day} ${hour}:${min}`
}

/** 格式化时间戳为 HH:mm（兼容云数据库返回的 Date 对象） */
export function formatTimeHM(timestamp: number | Date): string {
  const d = new Date(timestamp)
  const hour = d.getHours().toString().padStart(2, '0')
  const min = d.getMinutes().toString().padStart(2, '0')
  return `${hour}:${min}`
}

/** 判断时间戳是否属于今天 */
export function isToday(timestamp: number | Date): boolean {
  const d = new Date(timestamp)
  const today = new Date()
  return (
    d.getFullYear() === today.getFullYear() &&
    d.getMonth() === today.getMonth() &&
    d.getDate() === today.getDate()
  )
}

/** 判断时间戳是否属于昨天 */
export function isYesterday(timestamp: number | Date): boolean {
  const d = new Date(timestamp)
  const yesterday = new Date()
  yesterday.setDate(yesterday.getDate() - 1)
  return (
    d.getFullYear() === yesterday.getFullYear() &&
    d.getMonth() === yesterday.getMonth() &&
    d.getDate() === yesterday.getDate()
  )
}

/** 格式化日期字符串为中文显示：MM月DD日 */
export function formatDateCN(dateStr: string): string {
  const d = new Date(dateStr.replace(/-/g, '/'))
  const month = (d.getMonth() + 1).toString().padStart(2, '0')
  const day = d.getDate().toString().padStart(2, '0')
  return `${month}月${day}日`
}

/** 计算倒计时天数（目标日期 - 今天，可能为负表示已过） */
export function getCountdown(dateStr: string): number {
  const target = new Date(dateStr.replace(/-/g, '/'))
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  target.setHours(0, 0, 0, 0)
  const diff = target.getTime() - today.getTime()
  return Math.ceil(diff / (1000 * 60 * 60 * 24))
}

/** 计算已过天数（今天 - 目标日期） */
export function getElapsedDays(dateStr: string): number {
  const target = new Date(dateStr.replace(/-/g, '/'))
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  target.setHours(0, 0, 0, 0)
  const diff = today.getTime() - target.getTime()
  return Math.floor(diff / (1000 * 60 * 60 * 24))
}

/** 纪念日倒计时：计算下一次到来（今年或明年的同一 MM-DD 日期） */
export function calcAnniversaryCountdown(dateStr: string | Date | number): number {
  if (!dateStr) return 0

  let month: number
  let day: number

  if (dateStr instanceof Date) {
    month = dateStr.getMonth() + 1
    day = dateStr.getDate()
  } else if (typeof dateStr === 'number') {
    const d = new Date(dateStr)
    if (isNaN(d.getTime())) return 0
    month = d.getMonth() + 1
    day = d.getDate()
  } else {
    const parts = String(dateStr).split('-').map(Number)
    month = parts[1] || 1
    day = parts[2] || 1
  }

  if (!Number.isFinite(month) || !Number.isFinite(day) || month < 1 || month > 12 || day < 1 || day > 31) {
    return 0
  }

  const now = new Date()
  now.setHours(0, 0, 0, 0)

  let next = new Date(now.getFullYear(), month - 1, day)
  next.setHours(0, 0, 0, 0)

  if (next < now) {
    next = new Date(now.getFullYear() + 1, month - 1, day)
    next.setHours(0, 0, 0, 0)
  }

  const diff = next.getTime() - now.getTime()
  const days = Math.ceil(diff / (1000 * 60 * 60 * 24))
  return Number.isFinite(days) && days >= 0 ? days : 0
}
