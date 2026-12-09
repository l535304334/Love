import { memo } from 'react'
import { View } from '@tarojs/components'
import './index.scss'

interface Props {
  rows?: number
  type?: 'card' | 'list' | 'text'
}

function SkeletonLoader({ rows = 3, type = 'card' }: Props) {
  if (type === 'text') {
    return (
      <View className='skeleton-loader'>
        {Array.from({ length: rows }).map((_, i) => (
          <View key={i} className='skeleton-row' style={{ width: `${70 + (i * 13) % 30}%` }} />
        ))}
      </View>
    )
  }

  if (type === 'list') {
    return (
      <View className='skeleton-loader'>
        {Array.from({ length: rows }).map((_, i) => (
          <View key={i} className='skeleton-list-item'>
            <View className='skeleton-avatar' />
            <View className='skeleton-list-content'>
              <View className='skeleton-row' style={{ width: '60%' }} />
              <View className='skeleton-row' style={{ width: '40%', height: '20px' }} />
            </View>
          </View>
        ))}
      </View>
    )
  }

  // card type (default)
  return (
    <View className='skeleton-loader'>
      {Array.from({ length: rows }).map((_, i) => (
        <View key={i} className='skeleton-card'>
          <View className='skeleton-row' style={{ width: '50%' }} />
          <View className='skeleton-row' style={{ width: '80%', height: '20px' }} />
          <View className='skeleton-row' style={{ width: '30%', height: '20px' }} />
        </View>
      ))}
    </View>
  )
}

export default memo(SkeletonLoader)
