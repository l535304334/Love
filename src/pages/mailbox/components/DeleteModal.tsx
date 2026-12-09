import { View, Text } from '@tarojs/components'
import type { DeleteTarget } from '../types'

interface DeleteModalProps {
  deleteTarget: DeleteTarget | null
  deleting: boolean
  onCancel: () => void
  onConfirm: () => void
}

export default function DeleteModal({
  deleteTarget,
  deleting,
  onCancel,
  onConfirm,
}: DeleteModalProps) {
  if (!deleteTarget) return null

  return (
    <View className='delete-modal-overlay' onClick={onCancel}>
      <View className='delete-modal' catchMove>
        <View className='delete-modal-icon'>🗑️</View>
        <Text className='delete-modal-title'>删除这{deleteTarget.label}？</Text>
        <Text className='delete-modal-hint'>仅从你的信箱移除，对方仍可见</Text>
        <View className='delete-modal-actions'>
          <View className='delete-modal-cancel' onClick={onCancel}>
            <Text>取消</Text>
          </View>
          <View
            className={`delete-modal-confirm ${deleting ? 'disabled' : ''}`}
            onClick={onConfirm}
          >
            <Text>{deleting ? '删除中...' : '删除'}</Text>
          </View>
        </View>
      </View>
    </View>
  )
}
