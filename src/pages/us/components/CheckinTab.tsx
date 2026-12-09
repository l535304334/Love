import { useCallback, useEffect, useRef, useState } from 'react'
import { View, Text, ScrollView } from '@tarojs/components'
import Taro from '@tarojs/taro'
import AiButton from '../../../components/AiButton/index'
import AiSuggestionModal from '../../../components/AiSuggestionModal/index'
import { hapticLight } from '../../../utils/animation'
import type { CheckinItem, CheckinRecord } from './types'
import { computeStreak, formatDateDisplay, getTodayString } from './utils'
import { aiSuggestCheckin } from '../../../services/api'
import {
  addCheckinItem,
  addCheckinRecord,
  listCheckinItems,
  listCheckinRecords,
  removeCheckinItem,
  removeCheckinRecord,
} from '../../../services/db'
import { ok } from '../../../services/cloud'
import { confirmDialog } from '../../../utils/dialog'
import { toastError, toastSuccess } from '../../../utils/toast'
import CheckinAddForm from './CheckinAddForm'

interface Props {
  pairId: string
  userId: string
  refreshTrigger: number
}

/** 生成乐观更新用的临时打卡记录（模块级定义，避免在组件作用域调用非纯函数） */
function makeOptimisticRecord(pairId: string, userId: string, itemId: string, date: string): CheckinRecord {
  return { _id: `temp_${Date.now()}`, pairId, userId, itemId, date, createdAt: Date.now() }
}

// 打卡 tab：每日打卡 + 自由打卡 + 连续天数里程碑 + AI 建议
export default function CheckinTab({ pairId, userId, refreshTrigger }: Props) {
  const [dailyItems, setDailyItems] = useState<CheckinItem[]>([])
  const [freeItems, setFreeItems] = useState<CheckinItem[]>([])
  const [allRecords, setAllRecords] = useState<CheckinRecord[]>([])
  const [loading, setLoading] = useState(true)
  const [showAddForm, setShowAddForm] = useState(false)
  const [bounceItemId, setBounceItemId] = useState<string | null>(null)
  const [bounceFreeItemId, setBounceFreeItemId] = useState<string | null>(null)
  const [aiLoading, setAiLoading] = useState(false)
  const [aiModalVisible, setAiModalVisible] = useState(false)
  const [aiSuggestion, setAiSuggestion] = useState('')

  // 已通知的最高里程碑（storage 持久化，避免每次进页面重复弹窗）
  const lastMilestoneRef = useRef<number>(Taro.getStorageSync('lastMilestoneNotified') || 0)
  const bounceTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => () => {
    if (bounceTimer.current) clearTimeout(bounceTimer.current)
  }, [])

  // loading 仅覆盖首次加载；后续 didShow/操作后的静默刷新不再闪加载态
  const loadData = useCallback(async () => {
    if (!pairId) return
    try {
      const [allItems, records] = await Promise.all([
        listCheckinItems(pairId),
        listCheckinRecords(pairId),
      ])
      const streakCount = computeStreak(records, userId || '')
      if (streakCount > lastMilestoneRef.current) {
        lastMilestoneRef.current = streakCount
      }
      setDailyItems(allItems.filter((i) => i.type === 'daily'))
      setFreeItems(allItems.filter((i) => i.type === 'free'))
      setAllRecords(records)
    } catch (err) {
      console.error('[CheckinTab] 加载失败:', err)
    } finally {
      setLoading(false)
    }
  }, [pairId, userId])

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- 取数 effect：setState 均在 await 之后异步执行，不会级联渲染
    loadData()
  }, [loadData, refreshTrigger])

  const today = getTodayString()
  const todayRecords = allRecords.filter((r) => r.date === today)
  const isItemCheckedToday = (itemId: string) =>
    todayRecords.some((r) => r.itemId === itemId && r.userId === userId)
  const getFreeCheckinCount = (itemId: string) =>
    userId ? todayRecords.filter((r) => r.itemId === itemId && r.userId === userId).length : 0

  // 里程碑检测：7天Toast / 30天卡片 / 100天彩蛋
  const checkMilestone = (streakCount: number) => {
    if (streakCount <= 0 || streakCount <= lastMilestoneRef.current) return
    if (![7, 30, 100].includes(streakCount)) return

    lastMilestoneRef.current = streakCount
    Taro.setStorageSync('lastMilestoneNotified', streakCount)

    if (streakCount === 7) {
      Taro.showToast({ title: `🎉 已连续打卡 ${streakCount} 天！`, icon: 'none', duration: 2000 })
    } else if (streakCount === 30) {
      Taro.showModal({
        title: '🎉 里程碑达成！',
        content: `你们已连续打卡 ${streakCount} 天！\n坚持的力量真了不起。`,
        showCancel: false,
        confirmText: '继续加油',
      })
    } else if (streakCount === 100) {
      Taro.showModal({
        title: '🎊 百日庆典！',
        content: `天哪，你们已经连续打卡 ${streakCount} 天！\n这是属于你们的百日纪念，每一份坚持都闪闪发光。`,
        showCancel: false,
        confirmText: '✨ 太棒了',
      })
    }
  }

  const handleDailyCheckin = async (item: CheckinItem) => {
    if (!userId || !pairId) return
    hapticLight()

    if (isItemCheckedToday(item._id)) {
      // 取消打卡：乐观移除，失败回滚
      const existing = allRecords.find(
        (r) => r.itemId === item._id && r.userId === userId && r.date === today,
      )
      if (!existing) return
      const original = allRecords
      const next = original.filter((r) => r._id !== existing._id)
      setAllRecords(next)
      try {
        await removeCheckinRecord(existing._id)
      } catch (err) {
        console.error('[CheckinTab] 取消打卡失败:', err)
        setAllRecords(original)
        toastError('操作失败')
        return
      }
      checkMilestone(computeStreak(next, userId))
      return
    }

    // 打卡：乐观添加 + 弹跳动画，失败回滚
    const optimistic = makeOptimisticRecord(pairId, userId, item._id, today)
    const tempId = optimistic._id
    const next = [...allRecords, optimistic]
    setAllRecords(next)
    setBounceItemId(item._id)
    if (bounceTimer.current) clearTimeout(bounceTimer.current)
    bounceTimer.current = setTimeout(() => setBounceItemId(null), 400)

    try {
      const newId = await addCheckinRecord(pairId, userId, item._id, today)
      setAllRecords((prev) => prev.map((r) => (r._id === tempId ? { ...r, _id: newId } : r)))
    } catch (err) {
      console.error('[CheckinTab] 打卡失败:', err)
      setAllRecords((prev) => prev.filter((r) => r._id !== tempId))
      setBounceItemId(null)
      toastError('操作失败')
      return
    }
    checkMilestone(computeStreak(next, userId))
  }

  const handleFreeCheckin = async (item: CheckinItem) => {
    if (!userId || !pairId) return
    hapticLight()
    const optimistic = makeOptimisticRecord(pairId, userId, item._id, today)
    const tempId = optimistic._id
    setAllRecords((prev) => [...prev, optimistic])
    setBounceFreeItemId(item._id)
    setTimeout(() => setBounceFreeItemId(null), 600)

    try {
      const newId = await addCheckinRecord(pairId, userId, item._id, today)
      setAllRecords((prev) => prev.map((r) => (r._id === tempId ? { ...r, _id: newId } : r)))
      Taro.showToast({ title: `${item.icon} ${item.name} +1`, icon: 'none', duration: 800 })
    } catch (err) {
      console.error('[CheckinTab] 自由打卡失败:', err)
      setAllRecords((prev) => prev.filter((r) => r._id !== tempId))
      toastError('打卡失败')
    }
  }

  const handleDeleteCheckinItem = async (item: CheckinItem) => {
    const confirmed = await confirmDialog({
      title: '删除打卡项',
      content: `确定删除"${item.name}"吗？相关打卡记录将保留。`,
      confirmText: '删除',
      danger: true,
    })
    if (!confirmed) return
    try {
      await removeCheckinItem(item._id)
      toastSuccess('已删除', 1000)
      loadData()
    } catch (err) {
      console.error('[CheckinTab] 删除打卡项失败:', err)
      toastError('删除失败')
    }
  }

  const handleAddItem = async (name: string, type: 'daily' | 'free', emoji: string) => {
    if (!userId || !pairId) return
    if (!name.trim()) return toastError('请输入打卡项名称')
    try {
      await addCheckinItem(pairId, userId, name.trim(), emoji, type)
      toastSuccess('添加成功', 1000)
      setShowAddForm(false)
      loadData()
    } catch (err) {
      console.error('[CheckinTab] 添加打卡项失败:', err)
      toastError('添加失败')
    }
  }

  const handleAiSuggest = async () => {
    setAiLoading(true)
    const res = await aiSuggestCheckin(JSON.stringify(dailyItems))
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

  const streakCount = computeStreak(allRecords, userId || '')

  return (
    <View className='checkins-tab'>
      <View className='streak-hero'>
        <View className='streak-hero-bg' />
        <View className='streak-hero-content'>
          <View className='streak-hero-flame'>
            <Text className='streak-hero-flame-icon'>
              {streakCount >= 30 ? '🔥' : streakCount >= 7 ? '✨' : '🌱'}
            </Text>
          </View>
          <View className='streak-hero-info'>
            <Text className='streak-hero-count'>{streakCount}</Text>
            <Text className='streak-hero-label'>天连续打卡</Text>
          </View>
          <Text className='streak-hero-date'>{formatDateDisplay(today)}</Text>
        </View>
      </View>

      <ScrollView className='checkins-scroll' scrollY>
        <View className='checkins-section'>
          <Text className='checkins-section-title'>每日打卡</Text>
          {dailyItems.length === 0 ? (
            <Text className='checkins-empty-hint'>还没有每日打卡项，点击下方添加</Text>
          ) : (
            dailyItems.map((item) => {
              const checked = isItemCheckedToday(item._id)
              return (
                <View
                  key={item._id}
                  className={`checkin-item${bounceItemId === item._id ? ' checkin-bounce' : ''}`}
                  onClick={() => handleDailyCheckin(item)}
                  onLongPress={() => handleDeleteCheckinItem(item)}
                >
                  <Text className='checkin-item-icon'>{item.icon}</Text>
                  <Text className='checkin-item-name'>{item.name}</Text>
                  <View className={`checkin-checkbox ${checked ? 'checked' : ''}`}>
                    {checked && <Text className='checkin-check-icon'>✓</Text>}
                  </View>
                </View>
              )
            })
          )}
        </View>

        <View className='checkins-section'>
          <Text className='checkins-section-title'>自由打卡</Text>
          {freeItems.length === 0 ? (
            <Text className='checkins-empty-hint'>还没有自由打卡项，点击下方添加</Text>
          ) : (
            <View className='checkins-free-grid'>
              {freeItems.map((item) => {
                const todayCount = getFreeCheckinCount(item._id)
                return (
                  <View
                    key={item._id}
                    className={`checkin-free-item${bounceFreeItemId === item._id ? ' checkin-bounce' : ''}${todayCount > 0 ? ' checkin-free-item--checked' : ''}`}
                    onClick={() => handleFreeCheckin(item)}
                    onLongPress={() => handleDeleteCheckinItem(item)}
                  >
                    <Text className='checkin-free-icon'>{item.icon}</Text>
                    <Text className='checkin-free-name'>{item.name}</Text>
                    {todayCount > 0 && (
                      <View className='checkin-free-badge'>
                        <Text className='checkin-free-badge-text'>×{todayCount}</Text>
                      </View>
                    )}
                  </View>
                )
              })}
            </View>
          )}
        </View>

        <View className='checkins-add-btn' onClick={() => setShowAddForm(true)}>
          <Text className='checkins-add-icon'>+</Text>
          <Text className='checkins-add-text'>添加打卡项</Text>
        </View>

        <View className='checkins-ai-wrap'>
          <AiButton loading={aiLoading} text='AI 建议' onClick={handleAiSuggest} />
        </View>

        {showAddForm && (
          <CheckinAddForm onClose={() => setShowAddForm(false)} onAdd={handleAddItem} />
        )}

        <View style='height:40px' />
      </ScrollView>

      <AiSuggestionModal
        visible={aiModalVisible}
        title='AI 打卡建议'
        icon='✦'
        suggestion={aiSuggestion}
        mode='view'
        onClose={() => setAiModalVisible(false)}
      />
    </View>
  )
}
