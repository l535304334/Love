import { useCallback } from 'react'
import { View, Text, ScrollView } from '@tarojs/components'
import './index.scss'

interface Props {
  visible: boolean
  title: string
  icon?: string
  suggestion: string
  hint?: string
  mode?: 'replace' | 'append' | 'view'
  onClose: () => void
  onAdopt?: (text: string, action: 'replace' | 'append') => void
}

export default function AiSuggestionModal(props: Props) {
  const {
    visible,
    title,
    icon = '✨',
    suggestion,
    hint,
    mode = 'view',
    onClose,
    onAdopt,
  } = props

  const handleReplace = useCallback(() => {
    onAdopt?.(suggestion, 'replace')
  }, [onAdopt, suggestion])

  const handleAppend = useCallback(() => {
    onAdopt?.(suggestion, 'append')
  }, [onAdopt, suggestion])

  if (!visible) return null

  return (
    <View className='ai-modal-overlay' onClick={onClose}>
      <View className='ai-modal-card' onClick={(e) => e.stopPropagation()}>
        {/* 头部 */}
        <View className='ai-modal-header'>
          <View className='ai-modal-icon-wrap'>
            <Text className='ai-modal-icon'>{icon}</Text>
          </View>
          <View className='ai-modal-title-wrap'>
            <Text className='ai-modal-title'>{title}</Text>
            <Text className='ai-modal-subtitle'>AI 智能建议</Text>
          </View>
          <View className='ai-modal-close' onClick={onClose}>
            <Text className='ai-modal-close-icon'>×</Text>
          </View>
        </View>

        {/* 提示 */}
        {hint && (
          <View className='ai-modal-hint'>
            <Text className='ai-modal-hint-icon'>💡</Text>
            <Text className='ai-modal-hint-text'>{hint}</Text>
          </View>
        )}

        {/* 建议内容 */}
        <ScrollView scrollY className='ai-modal-body'>
          <Text className='ai-modal-suggestion'>{suggestion || '暂无建议'}</Text>
        </ScrollView>

        {/* 操作按钮 */}
        <View className='ai-modal-actions'>
          {mode === 'view' && (
            <View className='ai-modal-btn ai-modal-btn--primary' onClick={onClose}>
              <Text className='ai-modal-btn-text'>知道了</Text>
            </View>
          )}
          {mode === 'replace' && (
            <>
              <View className='ai-modal-btn ai-modal-btn--ghost' onClick={onClose}>
                <Text className='ai-modal-btn-text'>放弃</Text>
              </View>
              <View className='ai-modal-btn ai-modal-btn--primary' onClick={handleReplace}>
                <Text className='ai-modal-btn-text'>采纳替换</Text>
              </View>
            </>
          )}
          {mode === 'append' && (
            <>
              <View className='ai-modal-btn ai-modal-btn--ghost' onClick={onClose}>
                <Text className='ai-modal-btn-text'>放弃</Text>
              </View>
              <View className='ai-modal-btn ai-modal-btn--primary' onClick={handleAppend}>
                <Text className='ai-modal-btn-text'>追加到正文</Text>
              </View>
            </>
          )}
        </View>
      </View>
    </View>
  )
}
