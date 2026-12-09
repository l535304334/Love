import { View, Text, Input, Picker } from '@tarojs/components'
import {
  WeekType, CourseFormField,
  DAY_LABELS, DAY_OPTIONS, COURSE_COLORS, COURSE_CATEGORIES, WEEK_TYPE_OPTIONS,
} from '../constants'

interface CourseFormProps {
  editingCourseId: string | null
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
  savingCourse: boolean
  onFieldChange: (field: CourseFormField, value: string | number) => void
  onSubmit: () => void
  onCancel: () => void
}

// 课程添加/编辑表单
export default function CourseForm(props: CourseFormProps) {
  const {
    editingCourseId,
    formDayOfWeek, formName, formStartPeriod, formEndPeriod, formLocation,
    formTeacher, formWeeks, formWeekType, formColor, formCategory, formCredit,
    savingCourse,
    onFieldChange, onSubmit, onCancel,
  } = props

  const isEditing = !!editingCourseId

  return (
    <View className='editor-form-card'>
      <View className='editor-form-header'>
        <Text className='editor-form-title'>
          {isEditing ? '✏️ 编辑课程' : '➕ 添加课程'}
        </Text>
        {isEditing && (
          <View className='editor-form-cancel' onClick={onCancel}>
            <Text className='editor-form-cancel-text'>取消</Text>
          </View>
        )}
      </View>

      {/* 周几 + 课程名 */}
      <View className='editor-field-row'>
        <View className='editor-field editor-field-half'>
          <Text className='editor-label'>周几</Text>
          <View className='editor-input-wrap'>
            <Picker
              mode='selector'
              range={DAY_OPTIONS}
              value={formDayOfWeek - 1}
              onChange={(e) =>
                onFieldChange('formDayOfWeek', DAY_OPTIONS[parseInt(String(e.detail.value), 10)])
              }
            >
              <View className='editor-picker-btn'>
                <Text className='editor-picker-text'>{DAY_LABELS[formDayOfWeek]}</Text>
              </View>
            </Picker>
          </View>
        </View>
        <View className='editor-field editor-field-half'>
          <Text className='editor-label'>课程名<Text className='editor-required-mark'>*</Text></Text>
          <View className='editor-input-wrap'>
            <Input
              className='editor-input'
              placeholder='如：高等数学'
              value={formName}
              onInput={(e) => onFieldChange('formName', e.detail.value)}
            />
          </View>
        </View>
      </View>

      {/* 起始节次 + 结束节次 */}
      <View className='editor-field-row'>
        <View className='editor-field editor-field-half'>
          <Text className='editor-label'>起始节次<Text className='editor-required-mark'>*</Text></Text>
          <View className='editor-input-wrap'>
            <Input
              className='editor-input'
              type='number'
              placeholder='1'
              value={formStartPeriod}
              onInput={(e) => onFieldChange('formStartPeriod', e.detail.value)}
            />
          </View>
        </View>
        <View className='editor-field editor-field-half'>
          <Text className='editor-label'>结束节次<Text className='editor-optional-mark'>（选填）</Text></Text>
          <View className='editor-input-wrap'>
            <Input
              className='editor-input'
              type='number'
              placeholder='2'
              value={formEndPeriod}
              onInput={(e) => onFieldChange('formEndPeriod', e.detail.value)}
            />
          </View>
        </View>
      </View>

      {/* 教室 + 老师 */}
      <View className='editor-field-row'>
        <View className='editor-field editor-field-half'>
          <Text className='editor-label'>教室<Text className='editor-optional-mark'>（选填）</Text></Text>
          <View className='editor-input-wrap'>
            <Input
              className='editor-input'
              placeholder='如：A101'
              value={formLocation}
              onInput={(e) => onFieldChange('formLocation', e.detail.value)}
            />
          </View>
        </View>
        <View className='editor-field editor-field-half'>
          <Text className='editor-label'>老师<Text className='editor-optional-mark'>（选填）</Text></Text>
          <View className='editor-input-wrap'>
            <Input
              className='editor-input'
              placeholder='如：王老师'
              value={formTeacher}
              onInput={(e) => onFieldChange('formTeacher', e.detail.value)}
            />
          </View>
        </View>
      </View>

      {/* 周次 + 单双周 */}
      <View className='editor-field-row'>
        <View className='editor-field editor-field-half'>
          <Text className='editor-label'>周次<Text className='editor-optional-mark'>（选填）</Text></Text>
          <View className='editor-input-wrap'>
            <Input
              className='editor-input'
              placeholder='如：1-16'
              value={formWeeks}
              onInput={(e) => onFieldChange('formWeeks', e.detail.value)}
            />
          </View>
        </View>
        <View className='editor-field editor-field-half'>
          <Text className='editor-label'>单双周</Text>
          <View className='editor-input-wrap'>
            <Picker
              mode='selector'
              range={WEEK_TYPE_OPTIONS}
              rangeKey='label'
              value={WEEK_TYPE_OPTIONS.findIndex((w) => w.value === formWeekType)}
              onChange={(e) =>
                onFieldChange('formWeekType', WEEK_TYPE_OPTIONS[parseInt(String(e.detail.value), 10)].value)
              }
            >
              <View className='editor-picker-btn'>
                <Text className='editor-picker-text'>
                  {WEEK_TYPE_OPTIONS.find((w) => w.value === formWeekType)?.label}
                </Text>
              </View>
            </Picker>
          </View>
        </View>
      </View>

      {/* 类型 + 学分 */}
      <View className='editor-field-row'>
        <View className='editor-field editor-field-half'>
          <Text className='editor-label'>课程类型</Text>
          <View className='editor-input-wrap'>
            <Picker
              mode='selector'
              range={COURSE_CATEGORIES}
              value={COURSE_CATEGORIES.indexOf(formCategory)}
              onChange={(e) =>
                onFieldChange('formCategory', COURSE_CATEGORIES[parseInt(String(e.detail.value), 10)])
              }
            >
              <View className='editor-picker-btn'>
                <Text className='editor-picker-text'>{formCategory}</Text>
              </View>
            </Picker>
          </View>
        </View>
        <View className='editor-field editor-field-half'>
          <Text className='editor-label'>学分<Text className='editor-optional-mark'>（选填）</Text></Text>
          <View className='editor-input-wrap'>
            <Input
              className='editor-input'
              type='digit'
              placeholder='如：3'
              value={formCredit}
              onInput={(e) => onFieldChange('formCredit', e.detail.value)}
            />
          </View>
        </View>
      </View>

      {/* 颜色选择 */}
      <View className='editor-field'>
        <Text className='editor-label'>课程颜色</Text>
        <View className='editor-color-row'>
          {COURSE_COLORS.map((c) => (
            <View
              key={c.key}
              className={`editor-color-chip ${formColor === c.value ? 'active' : ''}`}
              style={{ background: c.value }}
              onClick={() => onFieldChange('formColor', c.value)}
            >
              {formColor === c.value && <Text className='editor-color-check'>✓</Text>}
            </View>
          ))}
        </View>
      </View>

      {/* 提交 */}
      <View className='editor-save-area'>
        <View
          className={`editor-save-btn ${savingCourse ? 'disabled' : ''}`}
          onClick={onSubmit}
        >
          <Text className='editor-save-text'>
            {savingCourse ? '保存中...' : isEditing ? '保存修改' : '添加课程'}
          </Text>
        </View>
      </View>
    </View>
  )
}
