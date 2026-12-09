import { memo } from 'react'
import { View, Text } from '@tarojs/components'
import './index.scss'

interface Props {
  loading?: boolean
  text?: string
  onClick?: () => void
}

function AiButton({ loading = false, text = 'AI', onClick }: Props) {
  return (
    <View
      className={`ai-button ${loading ? 'loading' : ''}`}
      onClick={loading ? undefined : onClick}
    >
      <Text className={`ai-star ${loading ? 'spinning' : ''}`}>✦</Text>
      <Text className='ai-text'>{loading ? '处理中...' : text}</Text>
    </View>
  )
}

export default memo(AiButton)
