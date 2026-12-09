import { useState } from 'react'
import { View, Text, Picker, Input } from '@tarojs/components'
import { useLoad } from '@tarojs/taro'
import { useUserStore } from '../../stores/useUserStore'
import CourseForm from './components/CourseForm'
import CourseList from './components/CourseList'
import type { Course, CourseFormField, ScheduleTemplate, WeekType } from './constants'
import { SEMESTER_OPTIONS, DEFAULT_COLOR } from './constants'
import {
  addCourse,
  getScheduleTemplate,
  listPairCourses,
  removeCourse,
  updateCourse,
  upsertScheduleTemplate,
} from '../../services/db'
import { confirmDialog } from '../../utils/dialog'
import { toastError, toastSuccess } from '../../utils/toast'
import './index.scss'

interface CourseFormState {
  formDayOfWeek: number
  formName: string
  formStartPeriod: string
  formEndPeriod: string
  formLocation: string
  formTeacher: string
  formWeeks: string
  formWeekType: WeekType
  formColor: string
  formCategory: string
  formCredit: string
}

const EMPTY_COURSE_FORM: CourseFormState = {
  formDayOfWeek: 1,
  formName: '',
  formStartPeriod: '',
  formEndPeriod: '',
  formLocation: '',
  formTeacher: '',
  formWeeks: '1-16',
  formWeekType: 'all',
  formColor: DEFAULT_COLOR,
  formCategory: '必修',
  formCredit: '',
}

export default function CourseEditor() {
  // 模板
  const [template, setTemplate] = useState<ScheduleTemplate | null>(null)
  const [showTemplateForm, setShowTemplateForm] = useState(false)
  const [savingTemplate, setSavingTemplate] = useState(false)
  const [formStartTime, setFormStartTime] = useState('08:00')
  const [formPeriodDuration, setFormPeriodDuration] = useState('45')
  const [formBreakDuration, setFormBreakDuration] = useState('10')
  const [formPeriodsPerDay, setFormPeriodsPerDay] = useState('12')

  // 课程
  const [courses, setCourses] = useState<Course[]>([])
  const [currentSemester, setCurrentSemester] = useState(SEMESTER_OPTIONS[0])
  const [form, setForm] = useState<CourseFormState>(EMPTY_COURSE_FORM)
  const [savingCourse, setSavingCourse] = useState(false)
  const [editingCourseId, setEditingCourseId] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)

  useLoad(async () => {
    const { userId, pairId } = useUserStore.getState()
    if (!userId || !pairId) {
      toastError('请先配对')
      setLoading(false)
      return
    }

    try {
      const [tpl, courseList] = await Promise.all([
        getScheduleTemplate<ScheduleTemplate & { _id: string }>(userId),
        listPairCourses<Course>(pairId),
      ])

      setTemplate(tpl)
      setCourses(courseList)
      // 推断当前学期：取最近一条课程的 semester，否则用默认
      setCurrentSemester(courseList[0]?.semester || SEMESTER_OPTIONS[0])
      if (tpl) {
        setFormStartTime(tpl.startTime || '08:00')
        setFormPeriodDuration(String(tpl.periodDuration ?? 45))
        setFormBreakDuration(String(tpl.breakDuration ?? 10))
        setFormPeriodsPerDay(String(tpl.periodsPerDay ?? 12))
      }
      setShowTemplateForm(!tpl)
    } catch (err) {
      console.error('[CourseEditor] 加载失败:', err)
      toastError('加载失败')
    } finally {
      setLoading(false)
    }
  })

  // ==================== 模板操作 ====================

  const handleSaveTemplate = async () => {
    const periodDuration = parseInt(formPeriodDuration, 10)
    const breakDuration = parseInt(formBreakDuration, 10)
    const periodsPerDay = parseInt(formPeriodsPerDay, 10)

    if (isNaN(periodDuration) || periodDuration <= 0) return toastError('请输入有效的每节时长')
    if (isNaN(breakDuration) || breakDuration < 0) return toastError('请输入有效的课间休息')
    if (isNaN(periodsPerDay) || periodsPerDay <= 0) return toastError('请输入有效的一天节数')

    const userId = useUserStore.getState().userId
    if (!userId) return toastError('请先登录')

    setSavingTemplate(true)
    const data = { userId, startTime: formStartTime, periodDuration, breakDuration, periodsPerDay }
    try {
      await upsertScheduleTemplate(template?._id, data)
      setTemplate({ ...data, _id: template?._id })
      setShowTemplateForm(false)
      toastSuccess('模板已保存')
    } catch (err) {
      console.error('[CourseEditor] 保存模板失败:', err)
      toastError('保存失败')
    } finally {
      setSavingTemplate(false)
    }
  }

  // ==================== 课程表单 ====================

  const handleFieldChange = (field: CourseFormField, value: string | number) => {
    setForm((prev) => ({ ...prev, [field]: value }))
  }

  const resetForm = () => {
    setForm(EMPTY_COURSE_FORM)
    setEditingCourseId(null)
  }

  const handleEditCourse = (course: Course) => {
    if (course.userId !== useUserStore.getState().userId) {
      return toastError('只能编辑自己添加的课程')
    }
    setEditingCourseId(course._id)
    setForm({
      formDayOfWeek: course.dayOfWeek,
      formName: course.name,
      formStartPeriod: String(course.startPeriod),
      formEndPeriod: String(course.endPeriod),
      formLocation: course.location,
      formTeacher: course.teacher || '',
      formWeeks: course.weeks || '1-16',
      formWeekType: course.weekType || 'all',
      formColor: course.color || DEFAULT_COLOR,
      formCategory: course.category || '必修',
      formCredit: course.credit != null ? String(course.credit) : '',
    })
  }

  const handleSubmitCourse = async () => {
    if (!form.formName.trim()) return toastError('请输入课程名')

    const startPeriod = parseInt(form.formStartPeriod, 10)
    // 结束节次为选填：未填则默认等于起始节次（单节课程）
    const endPeriod = form.formEndPeriod.trim() ? parseInt(form.formEndPeriod, 10) : startPeriod

    if (isNaN(startPeriod) || startPeriod <= 0) return toastError('请输入有效的起始节次')
    if (isNaN(endPeriod) || endPeriod < startPeriod) return toastError('结束节次不能小于起始节次')

    const { userId, pairId } = useUserStore.getState()
    if (!userId || !pairId) return toastError('请先配对')

    const credit = form.formCredit ? parseFloat(form.formCredit) : undefined
    if (form.formCredit && (isNaN(credit as number) || (credit as number) < 0)) {
      return toastError('请输入有效的学分')
    }

    setSavingCourse(true)
    const courseData = {
      userId,
      pairId,
      dayOfWeek: form.formDayOfWeek,
      startPeriod,
      endPeriod,
      name: form.formName.trim(),
      location: form.formLocation.trim(),
      semester: currentSemester,
      teacher: form.formTeacher.trim(),
      weeks: form.formWeeks.trim(),
      weekType: form.formWeekType,
      color: form.formColor,
      category: form.formCategory,
      credit: credit != null ? credit : null,
    }

    try {
      if (editingCourseId) {
        await updateCourse(editingCourseId, courseData)
        setCourses((prev) => prev.map((c) => (c._id === editingCourseId ? { ...c, ...courseData } : c)))
        toastSuccess('已更新')
      } else {
        const newId = await addCourse(courseData)
        setCourses((prev) => [...prev, { _id: newId, ...courseData }])
        toastSuccess('已添加')
      }
      resetForm()
    } catch (err) {
      console.error('[CourseEditor] 保存课程失败:', err)
      toastError('保存失败')
    } finally {
      setSavingCourse(false)
    }
  }

  const handleDeleteCourse = async (courseId: string) => {
    const userId = useUserStore.getState().userId
    const target = courses.find((c) => c._id === courseId)
    if (!target) return toastError('课程不存在')
    if (target.userId !== userId) return toastError('只能删除自己添加的课程')

    const confirmed = await confirmDialog({
      title: '删除课程',
      content: `确定删除「${target.name}」吗？`,
      confirmText: '删除',
    })
    if (!confirmed) return

    try {
      await removeCourse(courseId)
      setCourses((prev) => prev.filter((c) => c._id !== courseId))
      if (editingCourseId === courseId) resetForm()
      toastSuccess('已删除')
    } catch (err) {
      console.error('[CourseEditor] 删除课程失败:', err)
      toastError('删除失败')
    }
  }

  // ==================== 渲染 ====================

  if (loading) {
    return (
      <View className='course-editor-page'>
        <View className='editor-loading'>
          <Text className='editor-loading-text'>加载中...</Text>
        </View>
      </View>
    )
  }

  const templateSection = (
    <View className='editor-section card'>
      <Text className='editor-section-title'>节次模板设置</Text>

      {showTemplateForm ? (
        <View className='editor-template-form'>
          <View className='editor-field'>
            <Text className='editor-label'>第一节开始时间</Text>
            <View className='editor-input-wrap'>
              <Picker mode='time' value={formStartTime} onChange={(e) => setFormStartTime(e.detail.value)}>
                <View className='editor-picker-btn'>
                  <Text className='editor-picker-text'>{formStartTime}</Text>
                </View>
              </Picker>
            </View>
          </View>

          <View className='editor-field-row'>
            <View className='editor-field editor-field-half'>
              <Text className='editor-label'>每节时长（分钟）</Text>
              <View className='editor-input-wrap'>
                <Input
                  className='editor-input'
                  type='number'
                  value={formPeriodDuration}
                  onInput={(e) => setFormPeriodDuration(e.detail.value)}
                />
              </View>
            </View>
            <View className='editor-field editor-field-half'>
              <Text className='editor-label'>课间休息（分钟）</Text>
              <View className='editor-input-wrap'>
                <Input
                  className='editor-input'
                  type='number'
                  value={formBreakDuration}
                  onInput={(e) => setFormBreakDuration(e.detail.value)}
                />
              </View>
            </View>
          </View>

          <View className='editor-field'>
            <Text className='editor-label'>一天节数</Text>
            <View className='editor-input-wrap'>
              <Input
                className='editor-input'
                type='number'
                value={formPeriodsPerDay}
                onInput={(e) => setFormPeriodsPerDay(e.detail.value)}
              />
            </View>
          </View>

          <View className='editor-save-area'>
            <View className='editor-save-btn' onClick={handleSaveTemplate}>
              <Text className='editor-save-text'>{savingTemplate ? '保存中...' : '保存模板'}</Text>
            </View>
          </View>
        </View>
      ) : template ? (
        <View className='editor-template-info'>
          <View className='editor-template-item'>
            <Text className='editor-template-label'>开始时间</Text>
            <Text className='editor-template-value'>{template.startTime}</Text>
          </View>
          <View className='editor-template-item'>
            <Text className='editor-template-label'>每节时长</Text>
            <Text className='editor-template-value'>{template.periodDuration} 分钟</Text>
          </View>
          <View className='editor-template-item'>
            <Text className='editor-template-label'>课间休息</Text>
            <Text className='editor-template-value'>{template.breakDuration} 分钟</Text>
          </View>
          <View className='editor-template-item'>
            <Text className='editor-template-label'>一天节数</Text>
            <Text className='editor-template-value'>{template.periodsPerDay} 节</Text>
          </View>
          <View className='editor-reset-area'>
            <View className='editor-reset-btn' onClick={() => setShowTemplateForm(true)}>
              <Text className='editor-reset-text'>重新设置</Text>
            </View>
          </View>
        </View>
      ) : null}
    </View>
  )

  // 课程表单作为 formSlot 注入 CourseList，保持原 DOM 结构（表单位于卡片内部底部）
  const formSlot = (
    <CourseForm
      editingCourseId={editingCourseId}
      {...form}
      savingCourse={savingCourse}
      onFieldChange={handleFieldChange}
      onSubmit={handleSubmitCourse}
      onCancel={resetForm}
    />
  )

  return (
    <View className='course-editor-page'>
      {templateSection}
      <CourseList
        courses={courses}
        currentSemester={currentSemester}
        editingCourseId={editingCourseId}
        userId={useUserStore.getState().userId}
        onSemesterChange={(e) => setCurrentSemester(SEMESTER_OPTIONS[parseInt(String(e.detail.value), 10)])}
        onEditCourse={handleEditCourse}
        onDeleteCourse={handleDeleteCourse}
        formSlot={formSlot}
      />
    </View>
  )
}
