import { View, Text } from '@tarojs/components'
import type { CourseItem } from '../../types/models'
import './index.scss'

interface Props {
  selfCourses: CourseItem[]
  partnerCourses: CourseItem[]
  partnerGender?: 'female' | 'male' | null
}

export default function CourseCard(props: Props) {
  const { selfCourses, partnerCourses, partnerGender } = props
  const partnerTitle = partnerGender === 'female' ? '她' : partnerGender === 'male' ? '他' : 'TA'

  const renderCourseCol = (courses: CourseItem[], title: string) => {
    return (
      <View className='course-col'>
        <Text className='course-col-title'>{title}</Text>
        {courses.length === 0 ? (
          <View className='course-empty'>
            <Text className='course-empty-text'>今日无课</Text>
          </View>
        ) : (
          courses.map((c, i) => (
            <View key={`${c.name}-${c.startPeriod}-${i}`} className='course-item'>
              <View className='course-time'>
                <Text className='course-period'>
                  {c.startPeriod}-{c.endPeriod}节
                </Text>
              </View>
              <View className='course-info'>
                <Text className='course-name'>{c.name}</Text>
                <Text className='course-location'>{c.location}</Text>
              </View>
            </View>
          ))
        )}
      </View>
    )
  }

  return (
    <View className='course-card'>
      {renderCourseCol(selfCourses, '我')}
      <View className='course-divider' />
      {renderCourseCol(partnerCourses, partnerTitle)}
    </View>
  )
}
