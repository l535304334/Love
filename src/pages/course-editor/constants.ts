export interface ScheduleTemplate {
  _id?: string
  startTime: string
  periodDuration: number
  breakDuration: number
  periodsPerDay: number
}

export type WeekType = 'all' | 'odd' | 'even'

export interface Course {
  _id: string
  userId: string
  pairId: string
  dayOfWeek: number
  startPeriod: number
  endPeriod: number
  name: string
  location: string
  // 扩展字段
  semester?: string
  teacher?: string
  weeks?: string
  weekType?: WeekType
  color?: string
  category?: string
  credit?: number | null
}

// 课程表单字段名（用于通用 onFieldChange 回调）
export type CourseFormField =
  | 'formDayOfWeek'
  | 'formName'
  | 'formStartPeriod'
  | 'formEndPeriod'
  | 'formLocation'
  | 'formTeacher'
  | 'formWeeks'
  | 'formWeekType'
  | 'formColor'
  | 'formCategory'
  | 'formCredit'

export const DAY_LABELS: Record<number, string> = {
  1: '周一',
  2: '周二',
  3: '周三',
  4: '周四',
  5: '周五',
  6: '周六',
  7: '周日',
}

export const DAY_OPTIONS = [1, 2, 3, 4, 5, 6, 7]

export const COURSE_COLORS = [
  { key: 'pink', value: '#FF8FAB', label: '蜜桃粉' },
  { key: 'blue', value: '#8AC6D1', label: '天空蓝' },
  { key: 'yellow', value: '#FFD66B', label: '暖阳黄' },
  { key: 'purple', value: '#B6A0FF', label: '薰衣草' },
  { key: 'green', value: '#98D8AA', label: '薄荷绿' },
  { key: 'orange', value: '#FFB088', label: '蜜橙' },
]

export const COURSE_CATEGORIES = ['必修', '选修', '公共', '专业', '实验', '体育']

export const WEEK_TYPE_OPTIONS: { value: WeekType; label: string }[] = [
  { value: 'all', label: '每周' },
  { value: 'odd', label: '单周' },
  { value: 'even', label: '双周' },
]

export const SEMESTER_OPTIONS: string[] = (() => {
  const now = new Date()
  const year = now.getFullYear()
  const month = now.getMonth() + 1
  // 2-7月为春季学期，8-次年1月为秋季学期
  const isSpring = month >= 2 && month <= 7
  const curYear = isSpring ? year : year
  const nextYear = curYear + 1
  return [
    `${curYear}春`,
    `${curYear}秋`,
    `${nextYear}春`,
    `${nextYear}秋`,
  ]
})()

export const DEFAULT_COLOR = COURSE_COLORS[0].value
