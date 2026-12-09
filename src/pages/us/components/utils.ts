// us 页面各 Tab 共享的时间/日期工具函数
// 日期工具统一从 src/utils/date 导入，本文件仅保留 us 专用逻辑

import type { CheckinRecord } from './types'
import { getTodayString, formatDateISO } from '../../../utils/date'

export { formatTimeMD as formatTime, getTodayString, formatDateCN as formatDateDisplay, getCountdown, getElapsedDays, formatDateISO } from '../../../utils/date'

// 计算用户的连续打卡天数
// 从今天或昨天开始往前回溯连续日期，断档即停止
export function computeStreak(records: CheckinRecord[], userId: string): number {
  const userDates = [
    ...new Set(
      records
        .filter((r) => r.userId === userId)
        .map((r) => r.date),
    ),
  ]
  userDates.sort().reverse()

  if (userDates.length === 0) return 0

  const today = getTodayString()
  const yesterdayD = new Date(today)
  yesterdayD.setDate(yesterdayD.getDate() - 1)
  const yesterday = formatDateISO(yesterdayD)

  // 必须从今天或昨天开始才算连续
  const startDate = userDates[0]
  if (startDate !== today && startDate !== yesterday) return 0

  let streak = 0
  let checkDate = new Date(startDate)

  for (let i = 0; i < userDates.length; i++) {
    const expected = formatDateISO(checkDate)
    if (userDates[i] === expected) {
      streak++
      checkDate.setDate(checkDate.getDate() - 1)
    } else {
      break
    }
  }

  return streak
}
