import { memo } from 'react'
import { View, Text } from '@tarojs/components'
import './index.scss'

interface Props {
  count: number
  max?: number
  dot?: boolean
}

function NoticeBadge({ count, max = 99, dot = false }: Props) {
  if (count <= 0 && !dot) return null
  if (dot) {
    return <View className='notice-badge notice-badge--dot' />
  }
  return (
    <View className='notice-badge'>
      <Text className='notice-badge__text'>{count > max ? `${max}+` : count}</Text>
    </View>
  )
}

export default memo(NoticeBadge)
