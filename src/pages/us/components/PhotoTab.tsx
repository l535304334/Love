import { useCallback, useEffect, useState } from 'react'
import { View, Text, ScrollView, Image } from '@tarojs/components'
import Taro from '@tarojs/taro'
import type { PhotoItem } from './types'
import { formatTime } from './utils'
import { addRecord } from '../../../services/api'
import { listPhotos } from '../../../services/db'
import { CODE } from '../../../types/cloud'
import { toastError, toastSuccess } from '../../../utils/toast'

interface Props {
  pairId: string
  userId: string
  refreshTrigger: number
}

// 循环压缩的目标大小上限（compressImage 不保证 ≤500KB）
const MAX_PHOTO_SIZE = 500 * 1024
const COMPRESS_ROUNDS = 3

// 相册 tab：照片网格 + 上传（循环压缩到 500KB 以内）
export default function PhotoTab({ pairId, userId, refreshTrigger }: Props) {
  const [photos, setPhotos] = useState<PhotoItem[]>([])
  const [loading, setLoading] = useState(true)
  const [uploading, setUploading] = useState(false)

  // loading 仅覆盖首次加载；后续 didShow/操作后的静默刷新不再闪加载态
  const loadData = useCallback(async () => {
    if (!pairId) return
    try {
      setPhotos(await listPhotos(pairId))
    } catch (err) {
      console.error('[PhotoTab] 加载失败:', err)
    } finally {
      setLoading(false)
    }
  }, [pairId])

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- 取数 effect：setState 均在 await 之后异步执行，不会级联渲染
    loadData()
  }, [loadData, refreshTrigger])

  const handleUploadPhoto = async () => {
    if (!userId || !pairId) return

    try {
      const chooseRes = await Taro.chooseMedia({
        count: 1,
        mediaType: ['image'],
        sourceType: ['album', 'camera'],
        sizeType: ['compressed'],
      })
      const tempFilePath = chooseRes.tempFiles[0].tempFilePath

      setUploading(true)

      // 循环压缩到 500KB 以内
      let compressedPath = tempFilePath
      let quality = 80
      for (let i = 0; i < COMPRESS_ROUNDS; i++) {
        try {
          const info = (await Taro.getFileInfo({ filePath: compressedPath })) as { size: number }
          if (info.size <= MAX_PHOTO_SIZE) break
          const compressRes = await Taro.compressImage({ src: compressedPath, quality })
          compressedPath = compressRes.tempFilePath
          quality = Math.max(20, quality - 20)
        } catch (_e) {
          break
        }
      }

      // 上传到云存储
      const cloudPath = `photos/${pairId}/${Date.now()}_${userId}.jpg`
      const uploadRes = await Taro.cloud.uploadFile({ cloudPath, filePath: compressedPath })

      // 保存记录（通过云函数服务端鉴权，不信任前端 pairId）
      const addRes = await addRecord('photos', { fileID: uploadRes.fileID, note: '' })
      if (addRes.code !== CODE.SUCCESS) throw new Error(addRes.message)

      toastSuccess('上传成功', 1000)
      loadData()
    } catch (err) {
      const errMsg = (err as { errMsg?: string }).errMsg || ''
      if (errMsg.includes('cancel')) return
      console.error('[PhotoTab] 上传照片失败:', err)
      toastError('上传失败')
    } finally {
      setUploading(false)
    }
  }

  if (loading) {
    return (
      <View className='us-empty'>
        <Text className='us-empty-text'>加载中...</Text>
      </View>
    )
  }

  return (
    <View className='photos-tab'>
      {photos.length === 0 ? (
        <View className='us-empty'>
          <View className='us-empty-icon'>📸</View>
          <Text className='us-empty-text'>还没有照片</Text>
          <Text className='us-empty-hint'>上传第一张合影吧{'\n'}定格属于你们的瞬间</Text>
          <View className='us-empty-btn' onClick={handleUploadPhoto}>
            <Text className='us-empty-btn-icon'>+</Text>
            <Text className='us-empty-btn-text'>上传照片</Text>
          </View>
        </View>
      ) : (
        <ScrollView className='photos-scroll' scrollY>
          <View className='photos-grid'>
            {photos.map((photo) => (
              <View
                key={photo._id}
                className='photo-item'
                onClick={() => Taro.navigateTo({ url: `/pages/photo-detail/index?id=${photo._id}` })}
              >
                <Image className='photo-thumb' src={photo.fileID} mode='aspectFill' />
                <View className='photo-info'>
                  <Text className='photo-date'>{formatTime(photo.createdAt)}</Text>
                  {photo.note ? <Text className='photo-note-preview'>{photo.note}</Text> : null}
                </View>
              </View>
            ))}
          </View>
          <View style='height:100px' />
        </ScrollView>
      )}

      {/* 上传按钮 */}
      <View className={`us-float-btn ${uploading ? 'uploading' : ''}`} onClick={handleUploadPhoto}>
        <Text className='us-float-btn-icon'>{uploading ? '...' : '+'}</Text>
      </View>
    </View>
  )
}
