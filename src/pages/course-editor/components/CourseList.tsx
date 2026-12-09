import { ReactNode } from 'react'
import { View, Text, Picker } from '@tarojs/components'
import {
  Course,
  DAY_LABELS, DAY_OPTIONS, WEEK_TYPE_OPTIONS, DEFAULT_COLOR, SEMESTER_OPTIONS,
} from '../constants'

interface CourseListProps {
  courses: Course[]
  currentSemester: string
  editingCourseId: string | null
  userId: string | null
  onSemesterChange: (e: { detail: { value: string | number } }) => void
  onEditCourse: (course: Course) => void
  onDeleteCourse: (courseId: string) => void
  formSlot: ReactNode
}

// 课程管理区：学期切换 + 按星期分组的课程列表 + 课程表单（通过 formSlot 注入）
export default function CourseList(props: CourseListProps) {
  const {
    courses, currentSemester, editingCourseId, userId,
    onSemesterChange, onEditCourse, onDeleteCourse, formSlot,
  } = props

  // 按学期过滤 + 按星期分组
  const semesterCourses = courses.filter(
    (c) => !c.semester || c.semester === currentSemester,
  )

  const grouped: Record<number, Course[]> = {}
  for (let i = 1; i <= 7; i++) {
    grouped[i] = []
  }
  semesterCourses.forEach((c) => {
    if (grouped[c.dayOfWeek]) {
      grouped[c.dayOfWeek].push(c)
    }
  })

  return (
    <View className='editor-section card'>
      <View className='editor-courses-header'>
        <Text className='editor-section-title'>课程管理</Text>
        <Picker
          mode='selector'
          range={SEMESTER_OPTIONS}
          value={SEMESTER_OPTIONS.indexOf(currentSemester)}
          onChange={onSemesterChange}
        >
          <View className='editor-semester-picker'>
            <Text className='editor-semester-text'>{currentSemester}</Text>
            <Text className='editor-semester-arrow'>▾</Text>
          </View>
        </Picker>
      </View>

      {/* 课程列表 */}
      <View className='editor-day-list'>
        {DAY_OPTIONS.map((day) => (
          <View key={day} className='editor-day-group'>
            <Text className='editor-day-label'>{DAY_LABELS[day]}</Text>
            {grouped[day].length === 0 ? (
              <Text className='editor-empty-text'>暂无课程</Text>
            ) : (
              grouped[day].map((course) => {
                const isSelf = course.userId === userId
                const isEditing = editingCourseId === course._id
                return (
                  <View
                    key={course._id}
                    className={`editor-course-item ${isEditing ? 'editing' : ''} ${!isSelf ? 'partner' : ''}`}
                  >
                    <View
                      className='editor-course-color-bar'
                      style={{ background: course.color || DEFAULT_COLOR }}
                    />
                    <View className='editor-course-info'>
                      <View className='editor-course-title-row'>
                        <Text className='editor-course-name'>{course.name}</Text>
                        {course.category && (
                          <Text
                            className='editor-course-tag'
                            style={{ background: (course.color || DEFAULT_COLOR) + '22', color: course.color || DEFAULT_COLOR }}
                          >
                            {course.category}
                          </Text>
                        )}
                      </View>
                      <Text className='editor-course-meta'>
                        {course.startPeriod}-{course.endPeriod} 节
                        {course.location ? ` · ${course.location}` : ''}
                        {course.teacher ? ` · ${course.teacher}` : ''}
                      </Text>
                      <Text className='editor-course-sub'>
                        {course.weeks ? `${course.weeks}周` : ''}
                        {course.weekType && course.weekType !== 'all'
                          ? ` · ${WEEK_TYPE_OPTIONS.find((w) => w.value === course.weekType)?.label}`
                          : ' · 每周'}
                        {course.credit ? ` · ${course.credit}学分` : ''}
                        {!isSelf ? ' · TA的' : ''}
                      </Text>
                    </View>
                    {isSelf && (
                      <View className='editor-course-actions'>
                        <View
                          className='editor-edit-btn'
                          onClick={() => onEditCourse(course)}
                        >
                          <Text className='editor-edit-text'>编辑</Text>
                        </View>
                        <View
                          className='editor-delete-btn'
                          onClick={() => onDeleteCourse(course._id)}
                        >
                          <Text className='editor-delete-text'>删除</Text>
                        </View>
                      </View>
                    )}
                  </View>
                )
              })
            )}
          </View>
        ))}
      </View>

      {/* 添加/编辑课程表单（由容器通过 formSlot 注入，保持原 DOM 结构） */}
      {formSlot}
    </View>
  )
}
