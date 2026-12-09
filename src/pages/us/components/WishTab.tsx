import { useCallback, useEffect, useState } from 'react'
import { View, Text, ScrollView } from '@tarojs/components'
import Taro from '@tarojs/taro'
import AiButton from '../../../components/AiButton/index'
import AiSuggestionModal from '../../../components/AiSuggestionModal/index'
import type { WishItem } from './types'
import { formatTime } from './utils'
import { aiSuggestWish, deleteRecord, updateRecord } from '../../../services/api'
import { listWishes } from '../../../services/db'
import { ok } from '../../../services/cloud'
import { CODE } from '../../../types/cloud'
import { confirmDialog } from '../../../utils/dialog'
import { toastError } from '../../../utils/toast'

interface Props {
  pairId: string
  userId: string
  refreshTrigger: number
}

/** 生成愿望完成照片的云存储路径（模块级定义，避免在组件作用域调用非纯函数） */
function makeWishPhotoPath(pairId: string, userId: string): string {
  return `wishes/${pairId}/${Date.now()}_${userId}.jpg`
}

// 愿望 tab：进度卡片 + 愿望列表，支持标记完成（可选附照片）、撤销、编辑、删除 + AI 建议
export default function WishTab({ pairId, userId, refreshTrigger }: Props) {
  const [wishes, setWishes] = useState<WishItem[]>([])
  const [loading, setLoading] = useState(true)
  const [aiLoading, setAiLoading] = useState(false)
  const [aiModalVisible, setAiModalVisible] = useState(false)
  const [aiSuggestion, setAiSuggestion] = useState('')

  // loading 仅覆盖首次加载；后续 didShow/操作后的静默刷新不再闪加载态
  const loadData = useCallback(async () => {
    if (!pairId) return
    try {
      setWishes(await listWishes(pairId))
    } catch (err) {
      console.error('[WishTab] 加载失败:', err)
    } finally {
      setLoading(false)
    }
  }, [pairId])

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- 取数 effect：setState 均在 await 之后异步执行，不会级联渲染
    loadData()
  }, [loadData, refreshTrigger])

  const doWishToggle = async (wish: WishItem, newStatus: 'done' | 'pending', donePhoto: string) => {
    const res = await updateRecord('wishes', wish._id, { status: newStatus, donePhoto })
    if (res.code !== CODE.SUCCESS) return toastError('操作失败')

    // 撤销时删除已上传的云存储文件（失败不影响主流程）
    if (newStatus === 'pending' && wish.donePhoto) {
      try { await Taro.cloud.deleteFile({ fileList: [wish.donePhoto] }) } catch (_e) { /* 忽略 */ }
    }

    setWishes((prev) => prev.map((w) => (w._id === wish._id ? { ...w, status: newStatus, donePhoto } : w)))
    Taro.showToast({ title: newStatus === 'done' ? '已完成 ❤' : '已撤销', icon: 'none', duration: 1000 })
  }

  const doWishToggleWithPhoto = async (wish: WishItem) => {
    try {
      const chooseRes = await Taro.chooseMedia({
        count: 1,
        mediaType: ['image'],
        sourceType: ['album', 'camera'],
        sizeType: ['compressed'],
      })
      const tempFilePath = chooseRes.tempFiles[0].tempFilePath
      const compressRes = await Taro.compressImage({ src: tempFilePath, quality: 80 })
      const uploadRes = await Taro.cloud.uploadFile({
        cloudPath: makeWishPhotoPath(pairId, userId),
        filePath: compressRes.tempFilePath || tempFilePath,
      })
      doWishToggle(wish, 'done', uploadRes.fileID)
    } catch (e) {
      const errMsg = (e as { errMsg?: string }).errMsg || ''
      if (errMsg.includes('cancel')) {
        // 用户取消选图，仍允许直接完成
        doWishToggle(wish, 'done', '')
      } else {
        toastError('图片上传失败')
      }
    }
  }

  const handleWishToggle = (wish: WishItem) => {
    if (wish.createdBy !== userId) return toastError('只能操作自己的愿望')

    // 撤销完成：直接清空
    if (wish.status === 'done') {
      doWishToggle(wish, 'pending', '')
      return
    }

    // 标记完成：弹窗询问是否添加纪念照片（不强制跳转相册）
    Taro.showActionSheet({
      itemList: ['📷 添加纪念照片', '✅ 直接完成'],
      success: (res) => {
        if (res.tapIndex === 0) doWishToggleWithPhoto(wish)
        else if (res.tapIndex === 1) doWishToggle(wish, 'done', '')
      },
    })
  }

  const handleWishDelete = async (wish: WishItem) => {
    if (wish.createdBy !== userId) return toastError('只能删除自己的愿望')
    const confirmed = await confirmDialog({
      title: '删除愿望',
      content: `确定删除"${wish.title}"吗？`,
      confirmText: '删除',
      danger: true,
    })
    if (!confirmed) return
    const res = await deleteRecord('wishes', wish._id)
    if (res.code !== CODE.SUCCESS) return toastError('删除失败')
    if (wish.donePhoto) {
      try { await Taro.cloud.deleteFile({ fileList: [wish.donePhoto] }) } catch (_e) { /* 删除失败不阻断 */ }
    }
    setWishes((prev) => prev.filter((w) => w._id !== wish._id))
    Taro.showToast({ title: '已删除', icon: 'none', duration: 1000 })
  }

  const handleWishEdit = (wish: WishItem) => {
    if (wish.createdBy !== userId) return toastError('只能编辑自己的愿望')
    Taro.navigateTo({ url: `/pages/wish-add/index?id=${wish._id}` })
  }

  const handleAddWish = () => Taro.navigateTo({ url: '/pages/wish-add/index' })

  const handleAiSuggest = async () => {
    setAiLoading(true)
    const res = await aiSuggestWish()
    setAiLoading(false)
    if (!ok(res)) return toastError('获取建议失败')
    setAiSuggestion(res.data.text || '')
    setAiModalVisible(true)
  }

  if (loading) {
    return (
      <View className='us-empty'>
        <Text className='us-empty-text'>加载中...</Text>
      </View>
    )
  }

  const doneCount = wishes.filter((w) => w.status === 'done').length
  const totalCount = wishes.length
  const progress = totalCount > 0 ? Math.round((doneCount / totalCount) * 100) : 0

  return (
    <View className='wishes-tab'>
      {wishes.length === 0 ? (
        <View className='us-empty'>
          <View className='us-empty-icon'>⭐</View>
          <Text className='us-empty-text'>还没有愿望</Text>
          <Text className='us-empty-hint'>写下想一起完成的心愿{'\n'}一个个去实现它们吧</Text>
          <View className='us-empty-btn' onClick={handleAddWish}>
            <Text className='us-empty-btn-icon'>+</Text>
            <Text className='us-empty-btn-text'>许个愿</Text>
          </View>
        </View>
      ) : (
        <ScrollView className='wishes-scroll' scrollY>
          {/* 愿望进度卡片 */}
          <View className='wish-progress-card'>
            <View className='wish-progress-bg' />
            <View className='wish-progress-content'>
              <View className='wish-progress-info'>
                <Text className='wish-progress-done'>{doneCount}</Text>
                <Text className='wish-progress-sep'>/</Text>
                <Text className='wish-progress-total'>{totalCount}</Text>
              </View>
              <View className='wish-progress-bar-wrap'>
                <View className='wish-progress-bar' style={`width:${progress}%`} />
              </View>
              <Text className='wish-progress-label'>已实现 {progress}%</Text>
            </View>
          </View>

          {wishes.map((wish) => {
            const isOwner = wish.createdBy === userId
            return (
              <View key={wish._id} className={`wish-card ${wish.status === 'done' ? 'wish-card--done' : ''}`}>
                <View className='wish-card-top'>
                  <Text className='wish-card-title'>{wish.title}</Text>
                  <Text className={`wish-card-status ${wish.status === 'done' ? 'done' : ''}`}>
                    {wish.status === 'done' ? '✓ 已完成' : '进行中'}
                  </Text>
                </View>
                {wish.description ? <Text className='wish-card-desc'>{wish.description}</Text> : null}
                <View className='wish-card-footer'>
                  <Text className='wish-card-time'>{formatTime(wish.createdAt)}</Text>
                  <View className='wish-card-actions'>
                    {isOwner && wish.status === 'pending' && (
                      <Text className='wish-card-action' onClick={() => handleWishToggle(wish)}>
                        标记完成
                      </Text>
                    )}
                    {isOwner && wish.status === 'done' && (
                      <Text className='wish-card-action wish-card-action--undo' onClick={() => handleWishToggle(wish)}>
                        撤销
                      </Text>
                    )}
                    {isOwner && (
                      <Text className='wish-card-action wish-card-action--edit' onClick={() => handleWishEdit(wish)}>
                        编辑
                      </Text>
                    )}
                    {isOwner && (
                      <Text className='wish-card-action wish-card-action--delete' onClick={() => handleWishDelete(wish)}>
                        删除
                      </Text>
                    )}
                  </View>
                </View>
              </View>
            )
          })}
          <View style='height:100px' />
        </ScrollView>
      )}

      <View className='us-float-btn' onClick={handleAddWish}>
        <Text className='us-float-btn-icon'>+</Text>
      </View>

      {/* AI 建议 */}
      <View className='us-float-ai-btn'>
        <AiButton loading={aiLoading} text='AI 建议' onClick={handleAiSuggest} />
      </View>

      <AiSuggestionModal
        visible={aiModalVisible}
        title='AI 愿望建议'
        icon='🌟'
        suggestion={aiSuggestion}
        mode='view'
        onClose={() => setAiModalVisible(false)}
      />
    </View>
  )
}
