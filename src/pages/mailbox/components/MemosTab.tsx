import { View, Text } from '@tarojs/components'
import type { MemoItem } from '../types'

interface MemosTabProps {
  memos: MemoItem[]
  memosLoading: boolean
  onMemoToggle: (item: MemoItem) => void
  onNewMemo: () => void
  onEditMemo: (item: MemoItem) => void
  onDeleteRequest: (collection: string, id: string, label: string) => void
}

export default function MemosTab({
  memos,
  memosLoading,
  onMemoToggle,
  onNewMemo,
  onEditMemo,
  onDeleteRequest,
}: MemosTabProps) {
  return (
    <View>
      {memosLoading ? (
        <View className='mailbox-empty'>
          <Text className='mailbox-empty-text'>加载中...</Text>
        </View>
      ) : (
        <>
          <View className='memo-list'>
            {memos.length === 0 && (
              <View className='mailbox-empty'>
                <View className='mailbox-empty-icon'>📝</View>
                <Text className='mailbox-empty-text'>还没有备忘录</Text>
                <Text className='mailbox-empty-hint'>记下共同的待办，不再遗忘</Text>
                <View className='mailbox-empty-btn' onClick={onNewMemo}>
                  <Text className='mailbox-empty-btn-icon'>✎</Text>
                  <Text className='mailbox-empty-btn-text'>记一笔</Text>
                </View>
              </View>
            )}
            {memos.map((memo) => (
              <View
                key={memo._id}
                className='memo-item'
                onLongPress={() => onDeleteRequest('memos', memo._id, '备忘录')}
              >
                <View
                  className={`memo-checkbox ${memo.done ? 'done' : ''}`}
                  onClick={() => onMemoToggle(memo)}
                >
                  {memo.done && <Text className='memo-check-icon'>✓</Text>}
                </View>
                <View className='memo-info' onClick={() => onEditMemo(memo)}>
                  <Text className={`memo-title ${memo.done ? 'done' : ''}`}>{memo.title}</Text>
                  {memo.description ? <Text className='memo-desc'>{memo.description}</Text> : null}
                  {memo.remindAt ? <Text className='memo-remind'>🔔 {memo.remindAt}</Text> : null}
                </View>
                <View className='memo-edit-btn' onClick={() => onEditMemo(memo)}>
                  <Text className='memo-edit-icon'>✎</Text>
                </View>
              </View>
            ))}
          </View>

          <View className='letter-add-btn' onClick={onNewMemo}>
            <Text className='letter-add-icon'>✎</Text>
          </View>
        </>
      )}
    </View>
  )
}
