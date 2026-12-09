import { useCallback, useEffect, useState } from 'react'
import { View, Text, ScrollView } from '@tarojs/components'
import Taro from '@tarojs/taro'
import { useUserStore } from '../../../stores/useUserStore'
import type { AnniversaryItem } from './types'
import { formatDateDisplay, getCountdown, getElapsedDays } from './utils'
import { deleteRecord } from '../../../services/api'
import { listAnniversaries } from '../../../services/db'
import { CODE } from '../../../types/cloud'
import { confirmDialog } from '../../../utils/dialog'
import { toastError, toastSuccess } from '../../../utils/toast'

interface Props {
  pairId: string
  userId: string
  refreshTrigger: number
}

// 纪念日 tab：在一起日 + 生日 + 自定义纪念日，支持编辑/删除
export default function AnniversaryTab({ pairId, refreshTrigger }: Props) {
  const togetherDate = useUserStore((s) => s.togetherDate)
  const [anniversaries, setAnniversaries] = useState<AnniversaryItem[]>([])
  const [loading, setLoading] = useState(true)

  // loading 仅覆盖首次加载；后续 didShow/操作后的静默刷新不再闪加载态
  const loadData = useCallback(async () => {
    if (!pairId) return
    try {
      setAnniversaries(await listAnniversaries(pairId))
    } catch (err) {
      console.error('[AnniversaryTab] 加载失败:', err)
    } finally {
      setLoading(false)
    }
  }, [pairId])

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- 取数 effect：setState 均在 await 之后异步执行，不会级联渲染
    loadData()
  }, [loadData, refreshTrigger])

  // 在一起日置顶（优先用 store，回退数据库），其余按倒计时升序
  const customItems = anniversaries.filter((a) => a.type !== 'together')
  customItems.sort((a, b) => getCountdown(a.date) - getCountdown(b.date))
  const togetherItem = anniversaries.find((a) => a.type === 'together')
  const sorted: AnniversaryItem[] = []
  if (togetherDate) {
    sorted.push({ _id: '__together__', pairId: '', name: '在一起', date: togetherDate, type: 'together', createdBy: '' })
  } else if (togetherItem) {
    sorted.push(togetherItem)
  }
  sorted.push(...customItems)

  const handleAdd = () => Taro.navigateTo({ url: '/pages/anniversary-add/index' })

  const handleEdit = (item: AnniversaryItem) => {
    if (item.type === 'together' || item.type === 'birthday') return
    Taro.navigateTo({ url: `/pages/anniversary-add/index?id=${item._id}` })
  }

  const handleDelete = async (item: AnniversaryItem) => {
    if (item.type === 'together' || item.type === 'birthday') return
    const confirmed = await confirmDialog({
      title: '删除纪念日',
      content: `确定要删除「${item.name}」吗？此操作不可撤销。`,
      confirmText: '删除',
      danger: true,
    })
    if (!confirmed) return
    const res = await deleteRecord('anniversaries', item._id)
    if (res.code !== CODE.SUCCESS) return toastError(res.message || '删除失败')
    toastSuccess('已删除', 1000)
    loadData()
  }

  if (loading) {
    return (
      <View className='us-empty'>
        <Text className='us-empty-text'>加载中...</Text>
      </View>
    )
  }

  return (
    <View className='anniversaries-tab'>
      {sorted.length === 0 ? (
        <View className='us-empty'>
          <View className='us-empty-icon'>🎂</View>
          <Text className='us-empty-text'>还没有纪念日</Text>
          <Text className='us-empty-hint'>记录你们的特别日子{'\n'}在一起的每一天都值得纪念</Text>
          <View className='us-empty-btn' onClick={handleAdd}>
            <Text className='us-empty-btn-icon'>+</Text>
            <Text className='us-empty-btn-text'>添加纪念日</Text>
          </View>
        </View>
      ) : (
        <ScrollView className='anniversaries-scroll' scrollY>
          {sorted.map((item, index) => {
            const isTogether = item.type === 'together'
            const canEdit = !isTogether && item.type !== 'birthday'
            const days = isTogether ? getElapsedDays(item.date) + 1 : getCountdown(item.date)

            return (
              <View key={item._id || index} className={`anni-card ${isTogether ? 'anni-card--together' : ''}`}>
                {isTogether && <View className='anni-card-badge'>❤️</View>}
                <View className='anni-card-header'>
                  <Text className='anni-card-name'>{item.name}</Text>
                  {!isTogether && (
                    <Text className='anni-card-countdown'>
                      {days >= 0 ? `还有 ${days} 天` : `已过 ${Math.abs(days)} 天`}
                    </Text>
                  )}
                </View>
                <Text className='anni-card-date'>{formatDateDisplay(item.date)}</Text>
                {isTogether && <Text className='anni-card-elapsed'>在一起 {days} 天</Text>}
                {canEdit && (
                  <View className='anni-card-actions'>
                    <View className='anni-card-action' onClick={() => handleEdit(item)}>
                      <Text className='anni-card-action-icon'>✎</Text>
                      <Text className='anni-card-action-text'>编辑</Text>
                    </View>
                    <View className='anni-card-action anni-card-action--danger' onClick={() => handleDelete(item)}>
                      <Text className='anni-card-action-icon'>🗑</Text>
                      <Text className='anni-card-action-text'>删除</Text>
                    </View>
                  </View>
                )}
              </View>
            )
          })}
          <View style='height:100px' />
        </ScrollView>
      )}

      <View className='us-float-btn' onClick={handleAdd}>
        <Text className='us-float-btn-icon'>+</Text>
      </View>
    </View>
  )
}
