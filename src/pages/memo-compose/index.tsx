import { useState } from 'react'
import { View, Text, Input, Textarea, Picker } from '@tarojs/components'
import Taro, { useLoad } from '@tarojs/taro'
import { useUserStore } from '../../stores/useUserStore'
import { TEMPLATE_IDS } from '../../config/cloud'
import AiButton from '../../components/AiButton/index'
import { aiExtractMemo, createMemo, deleteRecord, getRecord } from '../../services/api'
import { ok } from '../../services/cloud'
import { CODE } from '../../types/cloud'
import type { MemoItem } from '../../types/models'
import { toastError, toastSuccess } from '../../utils/toast'
import { confirmDialog } from '../../utils/dialog'
import './index.scss'

// 将 ISO8601 或 "YYYY-MM-DD HH:mm" 拆分为 [date, time]
function splitRemindAt(raw: string | null | undefined): [string, string] {
  if (!raw) return ['', '']
  const normalized = raw.replace('T', ' ')
  const [datePart, timeRaw] = normalized.split(' ')
  if (!timeRaw) return [datePart || '', '']
  return [datePart || '', timeRaw.slice(0, 5)]
}

export default function MemoCompose() {
  const [editId, setEditId] = useState<string | null>(null)
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  // 日期 + 时间拆分，支持精确到分钟的提醒
  const [remindDate, setRemindDate] = useState('')
  const [remindTime, setRemindTime] = useState('')
  const [saving, setSaving] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [aiExtractLoading, setAiExtractLoading] = useState(false)
  const [showAiPanel, setShowAiPanel] = useState(false)
  const [aiInputText, setAiInputText] = useState('')

  useLoad(async () => {
    const id = Taro.getCurrentInstance().router?.params?.id
    if (!id) return
    const res = await getRecord<MemoItem>('memos', id)
    if (!ok(res)) return toastError('加载失败')
    Taro.setNavigationBarTitle({ title: '编辑备忘' })
    const [date, time] = splitRemindAt(res.data.remindAt)
    setEditId(id)
    setTitle(res.data.title || '')
    setDescription(res.data.description || '')
    setRemindDate(date)
    setRemindTime(time)
  })

  const handleAiExtract = async () => {
    if (!aiInputText.trim()) return toastError('请输入描述')
    setAiExtractLoading(true)
    const res = await aiExtractMemo(aiInputText, new Date().toISOString())
    setAiExtractLoading(false)
    if (!ok(res)) return toastError(res.message || '提取失败')

    const [date, time] = splitRemindAt(res.data.remindAt)
    if (res.data.title) setTitle(res.data.title)
    if (res.data.description) setDescription(res.data.description)
    if (date) setRemindDate(date)
    if (time) setRemindTime(time)
    setShowAiPanel(false)
    setAiInputText('')
    toastSuccess('已提取')
  }

  const handleSave = async () => {
    if (!title.trim()) return toastError('请输入标题')
    const { userId, pairId } = useUserStore.getState()
    if (!userId || !pairId) return toastError('请先配对')
    if (saving) return

    // 拼装 remindAt 为 "YYYY-MM-DD HH:mm"（仅有日期时为 "YYYY-MM-DD"）
    const remindAt = remindDate ? (remindTime ? `${remindDate} ${remindTime}` : remindDate) : null

    setSaving(true)

    // 仅新建时请求订阅消息授权（编辑不重新推送，授权失败静默降级）
    if (!editId) {
      try {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any -- Taro API: requestSubscribeMessage 类型定义不完整
        await Taro.requestSubscribeMessage({ tmplIds: [TEMPLATE_IDS.MEMO] } as any)
      } catch (_e) { /* 忽略 */ }
    }

    const res = await createMemo({
      memoId: editId || undefined,
      title: title.trim(),
      description: description.trim(),
      remindAt,
    })
    if (res.code !== CODE.SUCCESS) {
      toastError(res.message || '保存失败')
      setSaving(false)
      return
    }
    toastSuccess(editId ? '已更新' : '已添加', 1000)
    setTimeout(() => Taro.navigateBack(), 1000)
  }

  const handleDelete = async () => {
    if (!editId || deleting) return
    const confirmed = await confirmDialog({
      title: '删除备忘',
      content: `确定要删除「${title}」吗？`,
      confirmText: '删除',
      danger: true,
    })
    if (!confirmed) return

    setDeleting(true)
    const res = await deleteRecord('memos', editId)
    if (res.code !== CODE.SUCCESS) {
      toastError(res.message || '删除失败')
      setDeleting(false)
      return
    }
    toastSuccess('已删除', 1000)
    setTimeout(() => Taro.navigateBack(), 1000)
  }

  return (
    <View className='memo-compose-page'>
      {/* 返回按钮 */}
      <View className='compose-back-btn' onClick={() => Taro.navigateBack()}>
        <Text className='compose-back-icon'>←</Text>
      </View>

      {/* 头部 */}
      <View className='memo-header'>
        <Text className='memo-title'>{editId ? '编辑备忘' : '新建备忘'}</Text>
        <Text className='memo-subtitle'>记下共同的待办，不再遗忘</Text>
      </View>

      {/* AI 智能提取（仅新建时显示）*/}
      {!editId && (
        <View className='memo-compose-field'>
          <AiButton
            loading={aiExtractLoading}
            text='AI 智能提取'
            onClick={() => setShowAiPanel((v) => !v)}
          />
        </View>
      )}

      {!editId && showAiPanel && (
        <View className='memo-compose-field memo-compose-ai-area'>
          <Text className='memo-compose-label'>输入自然语言描述</Text>
          <View className='memo-compose-textarea-wrap'>
            <Textarea
              className='memo-compose-textarea'
              placeholder='例如：明天下午3点去图书馆还书'
              value={aiInputText}
              onInput={(e) => setAiInputText(e.detail.value)}
              autoHeight
            />
          </View>
          <View className='memo-compose-ai-submit' onClick={handleAiExtract}>
            <Text className='memo-compose-ai-submit-text'>
              {aiExtractLoading ? '提取中...' : '提取信息'}
            </Text>
          </View>
        </View>
      )}

      {/* 标题 */}
      <View className='memo-compose-field'>
        <Text className='memo-compose-label'>标题</Text>
        <View className='memo-compose-input-wrap'>
          <Input
            className='memo-compose-input'
            placeholder='备忘标题'
            value={title}
            onInput={(e) => setTitle(e.detail.value)}
          />
        </View>
      </View>

      {/* 描述 */}
      <View className='memo-compose-field'>
        <Text className='memo-compose-label'>描述（可选）</Text>
        <View className='memo-compose-textarea-wrap'>
          <Textarea
            className='memo-compose-textarea'
            placeholder='更多细节...'
            value={description}
            onInput={(e) => setDescription(e.detail.value)}
            autoHeight
          />
        </View>
      </View>

      {/* 提醒日期 + 时间并排 */}
      <View className='memo-compose-field'>
        <Text className='memo-compose-label'>提醒时间（可选，精确到分钟）</Text>
        <View className='memo-compose-datetime-row'>
          <Picker mode='date' value={remindDate} onChange={(e) => setRemindDate(e.detail.value)}>
            <View className={`memo-compose-date-btn ${!remindDate ? 'placeholder' : ''}`}>
              <Text className='memo-compose-date-icon'>📅</Text>
              <Text className='memo-compose-date-text'>{remindDate || '选择日期'}</Text>
            </View>
          </Picker>
          <Picker mode='time' value={remindTime || '09:00'} onChange={(e) => setRemindTime(e.detail.value)}>
            <View className={`memo-compose-date-btn ${!remindTime ? 'placeholder' : ''}`}>
              <Text className='memo-compose-date-icon'>⏰</Text>
              <Text className='memo-compose-date-text'>{remindTime || '选择时间'}</Text>
            </View>
          </Picker>
        </View>
        {remindDate && (
          <View
            className='memo-compose-datetime-clear'
            onClick={() => { setRemindDate(''); setRemindTime('') }}
          >
            <Text className='memo-compose-datetime-clear-text'>清除提醒</Text>
          </View>
        )}
      </View>

      {/* 保存 + 删除 */}
      <View className='memo-compose-save-area'>
        <View className={`memo-compose-save-btn ${saving ? 'disabled' : ''}`} onClick={handleSave}>
          <Text className='memo-compose-save-icon'>✓</Text>
          <Text className='memo-compose-save-text'>
            {saving ? '保存中...' : editId ? '更新备忘' : '保存备忘'}
          </Text>
        </View>
        {editId && (
          <View className={`memo-compose-delete-btn ${deleting ? 'disabled' : ''}`} onClick={handleDelete}>
            <Text className='memo-compose-delete-text'>{deleting ? '删除中...' : '删除此备忘'}</Text>
          </View>
        )}
      </View>
    </View>
  )
}
