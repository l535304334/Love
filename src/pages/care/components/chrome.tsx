import { View, Text, ScrollView } from '@tarojs/components'
import AiSuggestionModal from '../../../components/AiSuggestionModal'

// 子页头部（返回按钮 + 标题）
export function SubHeader({ title, onBack }: { title: string; onBack: () => void }) {
  return (
    <View className='care-sub-header'>
      <View className='care-back-btn' onClick={onBack}>
        <Text className='care-back-icon'>‹</Text>
      </View>
      <Text className='care-sub-title'>{title}</Text>
    </View>
  )
}

// 加载骨架屏
export function Skeleton() {
  return (
    <ScrollView className='care-page'>
      <View className='skeleton-block' style='height: 160px' />
      <View className='skeleton-block' style='height: 120px' />
      <View className='skeleton-block' style='height: 200px' />
    </ScrollView>
  )
}

// AI 关怀建议弹窗（固定 props 封装）
export function CareAiModal({
  visible,
  suggestion,
  onClose,
}: {
  visible: boolean
  suggestion: string
  onClose: () => void
}) {
  return (
    <AiSuggestionModal
      visible={visible}
      title='AI 关怀建议'
      icon='🌸'
      hint='基于近期经期数据生成的专属关怀建议，供您参考。'
      mode='view'
      suggestion={suggestion}
      onClose={onClose}
    />
  )
}
