import { useState } from 'react'
import { View, Text, Input, Picker } from '@tarojs/components'
import Taro, { useLoad } from '@tarojs/taro'
import { useUserStore } from '../../stores/useUserStore'
import type { AnniversaryItem, AnniversaryType } from '../../types/models'
import { addRecord, deleteRecord, getRecord, updateRecord } from '../../services/api'
import { ok } from '../../services/cloud'
import { CODE } from '../../types/cloud'
import { confirmDialog } from '../../utils/dialog'
import { toastError, toastSuccess } from '../../utils/toast'
import './index.scss'

// 用户可创建的纪念日类型：仅"自定义"
// "在一起"和"生日"由系统从个人信息自动同步，不可手动创建
const USER_TYPE_LABELS: { value: AnniversaryType; label: string }[] = [
  { value: 'custom', label: '自定义' },
]

export default function AnniversaryAdd() {
  const [editId, setEditId] = useState<string | null>(null)
  const [name, setName] = useState('')
  const [date, setDate] = useState('')
  const [type, setType] = useState<AnniversaryType>('custom')
  const [saving, setSaving] = useState(false)
  const [deleting, setDeleting] = useState(false)

  useLoad(async () => {
    const id = Taro.getCurrentInstance().router?.params?.id
    if (!id) return
    const res = await getRecord<AnniversaryItem>('anniversaries', id)
    if (!ok(res)) return toastError('加载失败')
    Taro.setNavigationBarTitle({ title: '编辑纪念日' })
    setEditId(id)
    setName(res.data.name || '')
    setDate(res.data.date || '')
    setType(res.data.type || 'custom')
  })

  const handleSave = async () => {
    if (!name.trim()) return toastError('请输入纪念日名称')
    if (!date) return toastError('请选择日期')
    const { userId, pairId } = useUserStore.getState()
    if (!userId || !pairId) return toastError('请先配对')
    if (saving) return

    setSaving(true)
    try {
      if (editId) {
        const res = await updateRecord('anniversaries', editId, { name: name.trim(), date, type })
        if (res.code !== CODE.SUCCESS) throw new Error(res.message)
        toastSuccess('已更新', 1000)
      } else {
        // 经 manageRecord 创建（服务端鉴权 + 字段白名单，pairId/createdBy 由服务端注入）
        const res = await addRecord('anniversaries', { name: name.trim(), date, type })
        if (res.code !== CODE.SUCCESS) throw new Error(res.message)
        toastSuccess('已添加', 1000)
      }
      setTimeout(() => Taro.navigateBack(), 1000)
    } catch (err) {
      console.error('[AnniversaryAdd] 保存失败:', err)
      toastError('保存失败')
      setSaving(false)
    }
  }

  const handleDelete = async () => {
    if (!editId || deleting) return
    const confirmed = await confirmDialog({
      title: '删除纪念日',
      content: `确定要删除「${name}」吗？此操作不可撤销。`,
      confirmText: '删除',
      danger: true,
    })
    if (!confirmed) return
    setDeleting(true)
    const res = await deleteRecord('anniversaries', editId)
    if (res.code !== CODE.SUCCESS) {
      toastError(res.message || '删除失败')
      setDeleting(false)
      return
    }
    toastSuccess('已删除', 1000)
    setTimeout(() => Taro.navigateBack(), 1000)
  }

  return (
    <View className='anniversary-add-page'>
      <View className='card'>
        {/* 名称 */}
        <View className='anni-field'>
          <Text className='anni-label'>纪念日名称</Text>
          <View className='anni-input-wrap'>
            <Input
              className='anni-input'
              placeholder='如：第一次约会'
              value={name}
              onInput={(e) => setName(e.detail.value)}
            />
          </View>
        </View>

        {/* 日期 */}
        <View className='anni-field'>
          <Text className='anni-label'>日期</Text>
          <Picker mode='date' value={date} onChange={(e) => setDate(e.detail.value)}>
            <View className='anni-date-btn'>
              <Text className={`anni-date-text ${!date ? 'placeholder' : ''}`}>
                {date || '选择日期'}
              </Text>
            </View>
          </Picker>
        </View>

        {/* 类型 — 仅"自定义"可选，在一起/生日由系统自动同步 */}
        <View className='anni-field'>
          <Text className='anni-label'>类型</Text>
          <View className='anni-type-row'>
            {USER_TYPE_LABELS.map((t) => (
              <View
                key={t.value}
                className={`anni-type-select ${type === t.value ? 'active' : ''}`}
                onClick={() => setType(t.value)}
              >
                <Text className='anni-type-text'>{t.label}</Text>
              </View>
            ))}
          </View>
        </View>

        {/* 保存 */}
        <View className='anni-save-area'>
          <View className='anni-save-btn' onClick={handleSave}>
            <Text className='anni-save-text'>
              {saving ? '保存中...' : editId ? '更新' : '保存'}
            </Text>
          </View>
          {editId && (
            <View className='anni-delete-btn' onClick={handleDelete}>
              <Text className='anni-delete-text'>
                {deleting ? '删除中...' : '删除此纪念日'}
              </Text>
            </View>
          )}
        </View>
      </View>
    </View>
  )
}
