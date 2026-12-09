import { useState } from 'react'
import { View, Text, Image } from '@tarojs/components'
import Taro, { useLoad } from '@tarojs/taro'
import { deleteRecord, getRecord, updateRecord } from '../../services/api'
import { ok } from '../../services/cloud'
import { CODE } from '../../types/cloud'
import type { PhotoItem } from '../../types/models'
import { confirmDialog } from '../../utils/dialog'
import { toastError, toastSuccess } from '../../utils/toast'
import './index.scss'

function formatDate(dateVal: number | Date): string {
  const d = new Date(dateVal)
  const h = String(d.getHours()).padStart(2, '0')
  const min = String(d.getMinutes()).padStart(2, '0')
  return `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日 ${h}:${min}`
}

export default function PhotoDetail() {
  const [loading, setLoading] = useState(true)
  const [photo, setPhoto] = useState<PhotoItem | null>(null)

  useLoad(async () => {
    const params = Taro.getCurrentInstance().router?.params || {}
    const photoId = params.id || params.photoId
    if (!photoId) {
      setLoading(false)
      return toastError('参数错误')
    }
    const res = await getRecord<PhotoItem>('photos', photoId)
    setLoading(false)
    if (!ok(res)) return toastError('照片不存在')
    setPhoto(res.data)
  })

  const handleDelete = async () => {
    if (!photo) return
    const confirmed = await confirmDialog({
      title: '确认删除',
      content: '确定要删除这张照片吗？',
      danger: true,
    })
    if (!confirmed) return
    const res = await deleteRecord('photos', photo._id)
    if (res.code !== CODE.SUCCESS) return toastError('删除失败')
    toastSuccess('已删除', 1000)
    setTimeout(() => Taro.navigateBack(), 1000)
  }

  const handleEditNote = () => {
    if (!photo) return
    Taro.showModal({
      title: '编辑备注',
      editable: true,
      placeholderText: '为这张照片写点什么…',
      content: photo.note || '',
      success: async (res: { confirm: boolean; content?: string; text?: string }) => {
        if (!res.confirm) return
        const newNote = (res.content || res.text || '').trim()
        const r = await updateRecord('photos', photo._id, { note: newNote })
        if (r.code !== CODE.SUCCESS) return toastError('保存失败')
        setPhoto({ ...photo, note: newNote })
        toastSuccess('已保存', 1000)
      },
      // eslint-disable-next-line @typescript-eslint/no-explicit-any -- Taro API: showModal editable 类型定义不完整
    } as any)
  }

  if (loading) {
    return (
      <View className='photo-detail-page'>
        <View className='photo-loading'>加载中...</View>
      </View>
    )
  }

  if (!photo) {
    return (
      <View className='photo-detail-page'>
        <View className='photo-loading'>照片不存在</View>
      </View>
    )
  }

  return (
    <View className='photo-detail-page'>
      {/* 大图 */}
      <View className='photo-image-wrap'>
        <Image className='photo-image' src={photo.fileID} mode='widthFix' />
      </View>

      {/* 信息 */}
      <View className='photo-info-card'>
        <View className='photo-info-row photo-info-row--note' onClick={handleEditNote}>
          <View className='photo-note-head'>
            <Text className='photo-info-label'>备注</Text>
            <Text className='photo-note-edit'>✏️ 编辑</Text>
          </View>
          <Text className={`photo-info-value ${!photo.note ? 'empty' : ''}`}>
            {photo.note || '点击添加备注，记录这份美好…'}
          </Text>
        </View>
        <View className='photo-info-row'>
          <Text className='photo-info-label'>创建时间</Text>
          <Text className='photo-info-value'>{formatDate(photo.createdAt)}</Text>
        </View>
      </View>

      {/* 操作按钮 */}
      <View className='photo-actions'>
        <View className='photo-edit-btn' onClick={handleEditNote}>
          <Text className='photo-edit-text'>编辑备注</Text>
        </View>
        <View className='photo-delete-btn' onClick={handleDelete}>
          <Text className='photo-delete-text'>删除照片</Text>
        </View>
      </View>
    </View>
  )
}
