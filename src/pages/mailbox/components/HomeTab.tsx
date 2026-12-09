import { View, Text } from '@tarojs/components'
import { useUnreadStore } from '../../../stores/useUnreadStore'
import { useMemo } from 'react'
import type { MailboxTabKey } from '../types'

type EntryKey = Exclude<MailboxTabKey, 'home'>

interface HomeEntry {
  key: EntryKey
  label: string
  desc: string
  icon: string
  color: string
  count: number
}

interface HomeTabProps {
  onEnterTab: (key: EntryKey) => void
}

export default function HomeTab({ onEnterTab }: HomeTabProps) {
  // 使用 Zustand hook selector 订阅 badge 数字变化（替代 getState() 一次性读取）
  const notesCount = useUnreadStore((s) => s.notes)
  const lettersCount = useUnreadStore((s) => s.letters)
  const pickupsCount = useUnreadStore((s) => s.pickups)
  const memosCount = useUnreadStore((s) => s.memos)

  const entries: HomeEntry[] = useMemo(() => [
    { key: 'notes', label: '留言', desc: '一句想说的话', icon: '💬', color: 'pink', count: notesCount },
    { key: 'letters', label: '书信', desc: '见字如面', icon: '✉️', color: 'blue', count: lettersCount },
    { key: 'pickups', label: '取件提醒', desc: '帮 TA 取个快递', icon: '📦', color: 'yellow', count: pickupsCount },
    { key: 'memos', label: '备忘录', desc: '共同的待办', icon: '📝', color: 'purple', count: memosCount },
  ], [notesCount, lettersCount, pickupsCount, memosCount])

  return (
    <View className='mailbox-home'>
      <View className='mailbox-home-header'>
        <Text className='mailbox-home-title'>信箱</Text>
        <Text className='mailbox-home-subtitle'>和 TA 的日常通信</Text>
      </View>

      <View className='mailbox-entries'>
        {entries.map((entry) => (
          <View
            key={entry.key}
            className={`mailbox-entry mailbox-entry--${entry.color}`}
            onClick={() => onEnterTab(entry.key)}
          >
            <View className='mailbox-entry-icon-wrap'>
              <Text className='mailbox-entry-icon'>{entry.icon}</Text>
              {entry.count > 0 && (
                <View className='mailbox-entry-badge'>
                  <Text className='mailbox-entry-badge-text'>{entry.count > 99 ? '99+' : entry.count}</Text>
                </View>
              )}
            </View>
            <View className='mailbox-entry-info'>
              <Text className='mailbox-entry-label'>{entry.label}</Text>
              <Text className='mailbox-entry-desc'>{entry.desc}</Text>
            </View>
            <Text className='mailbox-entry-arrow'>›</Text>
          </View>
        ))}
      </View>

      <View className='mailbox-home-tip'>
        <Text className='mailbox-home-tip-text'>💡 长按消息可删除（仅对你隐藏）</Text>
      </View>
    </View>
  )
}
