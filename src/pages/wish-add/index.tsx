import { useState } from 'react'
import { View, Text, Input, Textarea } from '@tarojs/components'
import Taro, { useLoad } from '@tarojs/taro'
import { useUserStore } from '../../stores/useUserStore'
import { addRecord, getRecord, updateRecord } from '../../services/api'
import { ok } from '../../services/cloud'
import { CODE } from '../../types/cloud'
import { toastError, toastSuccess } from '../../utils/toast'
import './index.scss'

export default function WishAdd() {
  const [editId, setEditId] = useState<string | null>(null)
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [saving, setSaving] = useState(false)

  useLoad(async () => {
    const id = Taro.getCurrentInstance().router?.params?.id
    if (!id) return
    setEditId(id)
    const res = await getRecord<{ title: string; description: string }>('wishes', id)
    if (!ok(res)) return toastError('加载失败')
    setTitle(res.data.title || '')
    setDescription(res.data.description || '')
    Taro.setNavigationBarTitle({ title: '编辑愿望' })
  })

  const handleSave = async () => {
    if (!title.trim()) return toastError('请输入愿望标题')
    const { userId, pairId } = useUserStore.getState()
    if (!userId || !pairId) return toastError('请先配对')
    if (saving) return

    setSaving(true)
    try {
      if (editId) {
        const res = await updateRecord('wishes', editId, {
          title: title.trim(),
          description: description.trim(),
        })
        if (res.code !== CODE.SUCCESS) throw new Error(res.message)
        toastSuccess('已保存', 1000)
      } else {
        // 经 manageRecord 创建（服务端鉴权 + 字段白名单，pairId/createdBy 由服务端注入）
        const res = await addRecord('wishes', { title: title.trim(), description: description.trim() })
        if (res.code !== CODE.SUCCESS) throw new Error(res.message)
        toastSuccess('已添加', 1000)
      }
      setTimeout(() => Taro.navigateBack(), 1000)
    } catch (err) {
      console.error('[WishAdd] 保存失败:', err)
      toastError('保存失败')
      setSaving(false)
    }
  }

  return (
    <View className='wish-add-page'>
      <View className='card'>
        {/* 标题 */}
        <View className='wish-field'>
          <Text className='wish-label'>愿望标题</Text>
          <View className='wish-input-wrap'>
            <Input
              className='wish-input'
              placeholder='写下你的愿望'
              value={title}
              maxlength={50}
              onInput={(e) => setTitle(e.detail.value)}
            />
          </View>
          <Text className='wish-count'>{title.length}/50</Text>
        </View>

        {/* 描述 */}
        <View className='wish-field'>
          <Text className='wish-label'>描述（可选）</Text>
          <View className='wish-textarea-wrap'>
            <Textarea
              className='wish-textarea'
              placeholder='更多细节...'
              value={description}
              maxlength={200}
              onInput={(e) => setDescription(e.detail.value)}
              autoHeight
            />
          </View>
          <Text className='wish-count'>{description.length}/200</Text>
        </View>

        {/* 保存 */}
        <View className='wish-save-area'>
          <View className='wish-save-btn' onClick={handleSave}>
            <Text className='wish-save-text'>
              {saving ? '保存中...' : editId ? '保存修改' : '保存'}
            </Text>
          </View>
        </View>
      </View>
    </View>
  )
}
