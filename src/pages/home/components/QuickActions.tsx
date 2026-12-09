import { View, Text } from '@tarojs/components'

export type QuickActionKey = 'mood' | 'note' | 'pickup' | 'together'

export const QUICK_ACTIONS: { key: QuickActionKey; icon: string; label: string; name: string }[] = [
  { key: 'mood', icon: '🎭', label: '记心情', name: '记录心情' },
  { key: 'note', icon: '💬', label: '留言', name: '发送留言' },
  { key: 'pickup', icon: '📦', label: '取件', name: '创建取件提醒' },
  { key: 'together', icon: '🤝', label: '一起', name: '记录一起看/听' },
]

interface QuickActionsProps {
  onAction: (key: QuickActionKey) => void
}

/** 首页快捷入口四宫格 */
export default function QuickActions({ onAction }: QuickActionsProps) {
  return (
    <View className='quick-actions'>
      {QUICK_ACTIONS.map((a) => (
        <View key={a.key} className='quick-action' onClick={() => onAction(a.key)}>
          <Text className='quick-action-icon'>{a.icon}</Text>
          <Text className='quick-action-label'>{a.label}</Text>
        </View>
      ))}
    </View>
  )
}
