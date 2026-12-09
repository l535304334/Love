import { useState } from 'react'
import { View, Text, Textarea } from '@tarojs/components'
import { addPeriodNote } from '../../../services/api'
import { CODE } from '../../../types/cloud'
import { toastError, toastSuccess } from '../../../utils/toast'
import { PeriodRecord } from '../types'

interface NoteModalProps {
  visible: boolean
  latestPeriod: PeriodRecord | null
  onClose: () => void
  onSaved: () => void
}

// 关怀备注弹窗（男方）：自管理输入内容 + 保存状态。
// 云函数以本人 nickname 标注备注作者并做内容安全校验。
export default function NoteModal(props: NoteModalProps) {
  const { visible, latestPeriod, onClose, onSaved } = props
  const [noteContent, setNoteContent] = useState('')
  const [savingNote, setSavingNote] = useState(false)

  if (!visible) return null

  const handleSave = async () => {
    if (!noteContent.trim()) return toastError('请输入备注内容')
    if (!latestPeriod) return toastError('暂无经期记录可备注')

    setSavingNote(true)
    const res = await addPeriodNote(latestPeriod._id, noteContent.trim())
    if (res.code !== CODE.SUCCESS) {
      toastError(res.message || '保存失败')
      setSavingNote(false)
      return
    }
    toastSuccess('备注已添加', 1000)
    onClose()
    onSaved()
  }

  return (
    <View className='modal-overlay' onClick={onClose}>
      <View className='modal-content' onClick={(e) => e.stopPropagation()}>
        <Text className='modal-title'>添加关怀备注</Text>
        <Textarea
          className='modal-textarea'
          placeholder='写下你想对她说的关怀话语...'
          value={noteContent}
          onInput={(e) => setNoteContent(e.detail.value)}
          maxlength={500}
        />
        <View className='modal-actions'>
          <View className='modal-btn modal-btn-cancel' onClick={onClose}>
            <Text>取消</Text>
          </View>
          <View
            className={`modal-btn modal-btn-confirm ${savingNote ? 'saving' : ''}`}
            onClick={handleSave}
          >
            <Text>{savingNote ? '保存中...' : '确定'}</Text>
          </View>
        </View>
      </View>
    </View>
  )
}
