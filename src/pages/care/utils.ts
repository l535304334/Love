import { PeriodRecord, PeriodStatus } from './types'
import { formatDateISO } from '../../utils/date'

export { formatDateISO as formatDate, formatDateCN } from '../../utils/date'

function formatDate(date: Date): string {
  return formatDateISO(date)
}

export function calcPeriodStatus(record: PeriodRecord | null): PeriodStatus | null {
  if (!record) return null
  const today = new Date()
  const todayStr = formatDate(today)

  if (todayStr >= record.startDate && todayStr <= record.endDate) {
    const start = new Date(record.startDate)
    const dayNum = Math.floor((today.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)) + 1
    return { text: `经期第${dayNum}天`, days: dayNum }
  } else if (todayStr < record.startDate) {
    const start = new Date(record.startDate)
    const daysUntil = Math.ceil((start.getTime() - today.getTime()) / (1000 * 60 * 60 * 24))
    return { text: `预计${daysUntil}天后开始`, days: daysUntil }
  } else {
    return { text: '生理期', days: 0 }
  }
}
