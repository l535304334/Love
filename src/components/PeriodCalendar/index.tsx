import { useState, useCallback } from 'react'
import { View, Text, Input } from '@tarojs/components'
import Taro from '@tarojs/taro'
import type { PeriodRecord } from '../../types/models'
import './index.scss'

interface Props {
  records: PeriodRecord[]
  cycleLength: number
  periodLength: number
  onCycleChange?: (cycle: number) => void
  onPeriodLengthChange?: (len: number) => void
  onSelectRange?: (start: string, end: string) => void
}

type Phase = 'period' | 'ovulation' | 'follicular' | 'luteal' | 'safe' | 'future'

const WEEK_HEADERS = ['日', '一', '二', '三', '四', '五', '六']

function pad(n: number): string {
  return String(n).padStart(2, '0')
}

function toISO(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

function daysInMonth(year: number, month: number): number {
  return new Date(year, month + 1, 0).getDate()
}

function parseISO(s: string): Date {
  const parts = s.split('-').map(Number)
  return new Date(parts[0], (parts[1] || 1) - 1, parts[2] || 1)
}

// 统一日期为 YYYY-MM-DD 字符串，兼容空值
function normalizeDate(d: string): string {
  if (!d) return ''
  return d
}

// 计算某一天的周期阶段
function getPhaseForDate(
  date: Date,
  records: PeriodRecord[],
  cycleLength: number,
  periodLength: number,
): Phase {
  const dateStr = toISO(date)
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const dateOnly = new Date(date)
  dateOnly.setHours(0, 0, 0, 0)

  // 1. 命中已记录的经期区间
  for (const r of records) {
    const rs = normalizeDate(r.startDate)
    const re = normalizeDate(r.endDate)
    if (rs && re && dateStr >= rs && dateStr <= re) {
      return 'period'
    }
  }

  // 2. 基于最近一次经期开始日推算
  const pastStarts = records
    .map((r) => normalizeDate(r.startDate))
    .filter((s) => s && s <= dateStr)
    .sort((a, b) => b.localeCompare(a))

  if (pastStarts.length === 0) {
    return dateOnly > today ? 'future' : 'safe'
  }

  const latestStartStr = pastStarts[0]
  const latestStart = parseISO(latestStartStr)
  latestStart.setHours(0, 0, 0, 0)
  const dayOffset = Math.round((dateOnly.getTime() - latestStart.getTime()) / (1000 * 60 * 60 * 24))

  if (dayOffset < 0) return 'future'

  // 当前周期内
  if (dayOffset < cycleLength) {
    const ovulationDay = cycleLength - 14
    const ovulationStart = ovulationDay - 5
    const ovulationEnd = ovulationDay + 4

    if (dayOffset < periodLength) return 'period'
    if (dayOffset >= ovulationStart && dayOffset <= ovulationEnd) return 'ovulation'
    if (dayOffset > ovulationEnd) return 'luteal'
    return 'follicular'
  }

  // 预测下一周期
  const nextCycleStart = new Date(latestStart)
  nextCycleStart.setDate(nextCycleStart.getDate() + cycleLength)
  const nextCycleOffset = Math.round(
    (dateOnly.getTime() - nextCycleStart.getTime()) / (1000 * 60 * 60 * 24),
  )
  if (nextCycleOffset >= 0 && nextCycleOffset < periodLength) return 'period'
  if (dateOnly > today) return 'future'
  return 'safe'
}

export default function PeriodCalendar(props: Props) {
  const {
    records,
    cycleLength,
    periodLength,
    onCycleChange,
    onPeriodLengthChange,
    onSelectRange,
  } = props

  const [viewYear, setViewYear] = useState<number>(() => new Date().getFullYear())
  const [viewMonth, setViewMonth] = useState<number>(() => new Date().getMonth())
  const [selectingStart, setSelectingStart] = useState<string | null>(null)

  const handlePrevMonth = useCallback(() => {
    let m = viewMonth - 1
    let y = viewYear
    if (m < 0) { m = 11; y -= 1 }
    setViewMonth(m)
    setViewYear(y)
    setSelectingStart(null)
  }, [viewMonth, viewYear])

  const handleNextMonth = useCallback(() => {
    let m = viewMonth + 1
    let y = viewYear
    if (m > 11) { m = 0; y += 1 }
    setViewMonth(m)
    setViewYear(y)
    setSelectingStart(null)
  }, [viewMonth, viewYear])

  const handleToday = useCallback(() => {
    const now = new Date()
    setViewYear(now.getFullYear())
    setViewMonth(now.getMonth())
    setSelectingStart(null)
  }, [])

  const handleSelectDay = useCallback((day: number) => {
    const dateStr = `${viewYear}-${pad(viewMonth + 1)}-${pad(day)}`
    const today = new Date()
    today.setHours(0, 0, 0, 0)
    const clickedDate = new Date(viewYear, viewMonth, day)
    clickedDate.setHours(0, 0, 0, 0)

    // 限制：不允许选择1个月以前的日期
    const oneMonthAgo = new Date(today)
    oneMonthAgo.setMonth(oneMonthAgo.getMonth() - 1)
    if (clickedDate < oneMonthAgo) {
      Taro.showToast({ title: '仅支持记录近1个月的经期', icon: 'none', duration: 1500 })
      return
    }

    // 不允许选择未来太远的日期（1个月后）
    const oneMonthLater = new Date(today)
    oneMonthLater.setMonth(oneMonthLater.getMonth() + 1)
    if (clickedDate > oneMonthLater) {
      return
    }

    if (!selectingStart) {
      // 第一次点击：设置开始日期
      setSelectingStart(dateStr)
      return
    }

    if (dateStr === selectingStart) {
      // 取消选择
      setSelectingStart(null)
      return
    }

    if (dateStr < selectingStart) {
      // 第二次点击的日期更早，交换
      onSelectRange?.(dateStr, selectingStart)
    } else {
      onSelectRange?.(selectingStart, dateStr)
    }
    setSelectingStart(null)
  }, [viewYear, viewMonth, selectingStart, onSelectRange])

  const today = new Date()
  const todayStr = toISO(today)

  const totalDays = daysInMonth(viewYear, viewMonth)
  const firstWeekday = new Date(viewYear, viewMonth, 1).getDay()

  const cells: (number | null)[] = []
  for (let i = 0; i < firstWeekday; i++) cells.push(null)
  for (let d = 1; d <= totalDays; d++) cells.push(d)

  const monthLabel = `${viewYear}年${viewMonth + 1}月`

  return (
    <View className='period-calendar'>
      {/* 月份导航 */}
      <View className='cal-nav'>
        <View className='cal-nav-btn' onClick={handlePrevMonth}>
          <Text className='cal-nav-arrow'>‹</Text>
        </View>
        <View className='cal-nav-title' onClick={handleToday}>
          <Text className='cal-nav-month'>{monthLabel}</Text>
          <Text className='cal-nav-today'>回到今天</Text>
        </View>
        <View className='cal-nav-btn' onClick={handleNextMonth}>
          <Text className='cal-nav-arrow'>›</Text>
        </View>
      </View>

      {/* 选择提示 */}
      <View className='cal-hint'>
        <Text className='cal-hint-text'>
          {selectingStart
            ? `已选开始：${selectingStart}，请点击结束日期`
            : '点击日期选择经期起止（先点开始，再点结束）'}
        </Text>
        {selectingStart && (
          <Text
            className='cal-hint-cancel'
            onClick={() => setSelectingStart(null)}
          >
            取消
          </Text>
        )}
      </View>

      {/* 星期表头 */}
      <View className='cal-week-header'>
        {WEEK_HEADERS.map((w) => (
          <View key={w} className='cal-week-cell'>
            <Text className='cal-week-text'>{w}</Text>
          </View>
        ))}
      </View>

      {/* 日期网格 */}
      <View className='cal-grid'>
        {cells.map((day, idx) => {
          if (day === null) {
            return <View key={`blank-${idx}`} className='cal-cell cal-cell--blank' />
          }
          const dateObj = new Date(viewYear, viewMonth, day)
          const dateStr = toISO(dateObj)
          const phase = getPhaseForDate(dateObj, records, cycleLength, periodLength)
          const isToday = dateStr === todayStr
          const isFuture = dateObj > today
          const isSelectingStart = dateStr === selectingStart

          return (
            <View
              key={`day-${day}`}
              className={`cal-cell cal-cell--${phase} ${isToday ? 'is-today' : ''} ${isFuture ? 'is-future' : ''} ${isSelectingStart ? 'is-selecting' : ''}`}
              onClick={() => handleSelectDay(day)}
            >
              <Text className='cal-day-num'>{day}</Text>
            </View>
          )
        })}
      </View>

      {/* 图例 */}
      <View className='cal-legend'>
        <View className='legend-item'>
          <View className='legend-color legend-color--period' />
          <Text className='legend-text'>经期</Text>
        </View>
        <View className='legend-item'>
          <View className='legend-color legend-color--follicular' />
          <Text className='legend-text'>卵泡期</Text>
        </View>
        <View className='legend-item'>
          <View className='legend-color legend-color--ovulation' />
          <Text className='legend-text'>排卵期</Text>
        </View>
        <View className='legend-item'>
          <View className='legend-color legend-color--luteal' />
          <Text className='legend-text'>黄体期</Text>
        </View>
      </View>

      {/* 自定义周期设置 */}
      <View className='cal-settings'>
        <View className='cal-setting-item'>
          <Text className='cal-setting-label'>预估周期</Text>
          <View className='cal-setting-input-wrap'>
            <Input
              className='cal-setting-input'
              type='number'
              value={String(cycleLength)}
              onInput={(e) => {
                const v = parseInt(e.detail.value, 10)
                if (!isNaN(v) && v >= 21 && v <= 40) {
                  onCycleChange?.(v)
                }
              }}
            />
            <Text className='cal-setting-unit'>天</Text>
          </View>
        </View>
        <View className='cal-setting-item'>
          <Text className='cal-setting-label'>经期天数</Text>
          <View className='cal-setting-input-wrap'>
            <Input
              className='cal-setting-input'
              type='number'
              value={String(periodLength)}
              onInput={(e) => {
                const v = parseInt(e.detail.value, 10)
                if (!isNaN(v) && v >= 3 && v <= 8) {
                  onPeriodLengthChange?.(v)
                }
              }}
            />
            <Text className='cal-setting-unit'>天</Text>
          </View>
        </View>
      </View>
    </View>
  )
}
