import { memo } from 'react'
import { View, Text } from '@tarojs/components'
import './index.scss'

interface Props {
  text?: string
  icon?: string
  actionText?: string
  onAction?: () => void
}

function EmptyState({
  text = '暂无内容',
  icon = '📭',
  actionText,
  onAction,
}: Props) {
  return (
    <View className='empty-state'>
      <Text className='empty-icon'>{icon}</Text>
      <Text className='empty-text'>{text}</Text>
      {actionText && onAction ? (
        <View className='empty-action-btn' onClick={onAction}>
          <Text className='empty-action-text'>{actionText}</Text>
        </View>
      ) : null}
    </View>
  )
}

export default memo(EmptyState)
