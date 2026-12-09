import { useCallback, useState } from 'react'
import { View, Text, ScrollView } from '@tarojs/components'
import Taro, { useDidShow, useShareAppMessage } from '@tarojs/taro'
import { useUserStore } from '../../stores/useUserStore'
import { usePartnerStore } from '../../stores/usePartnerStore'
import MoodStatus from '../../components/MoodStatus/index'
import NetworkBanner from '../../components/NetworkBanner/index'
import { cleanupMoods, deleteMood, getPartnerMood, getTodayCourses, saveMood } from '../../services/api'
import { listMyRecentMoods } from '../../services/db'
import { ok } from '../../services/cloud'
import { CODE } from '../../types/cloud'
import type { CourseItem, MoodRecord } from '../../types/models'
import { formatTimeHM, formatTimeMD, isToday, isYesterday } from '../../utils/date'
import { confirmDialog } from '../../utils/dialog'
import { toastError, toastSuccess } from '../../utils/toast'
import { useTabPage } from '../../hooks/useTabPage'
import { usePullRefresh } from '../../hooks/usePullRefresh'
import './index.scss'

function getGreeting(): string {
  const hour = new Date().getHours()
  if (hour < 6) return '夜深了，注意休息'
  if (hour < 12) return '早安，新的一天'
  if (hour < 14) return '午安，记得吃饭'
  if (hour < 18) return '下午好，加油'
  if (hour < 22) return '晚安前，放松一下'
  return '晚安，好梦'
}

export default function MyToday() {
  const isPaired = useUserStore((s) => s.isPaired)
  const partnerGender = useUserStore((s) => s.partnerGender)
  const partnerMood = usePartnerStore((s) => s.mood)

  const [saving, setSaving] = useState(false)
  const [moodHistory, setMoodHistory] = useState<MoodRecord[]>([])
  const [historyLoading, setHistoryLoading] = useState(true)
  const [selfCourses, setSelfCourses] = useState<CourseItem[]>([])
  const [coursesLoading, setCoursesLoading] = useState(true)

  useTabPage(1)

  useShareAppMessage(() => ({
    title: '记录每一天 - 两地 Love',
    path: '/pages/home/index',
  }))

  const loadPartnerMood = useCallback(async () => {
    if (!useUserStore.getState().pairId) return
    const res = await getPartnerMood()
    if (ok(res) && res.data.mood) {
      const mood = res.data.mood
      usePartnerStore.getState().setMood({
        emoji: mood.emoji,
        mood: mood.mood,
        activity: mood.activity || '',
        updatedAt: new Date(mood.createdAt).getTime(),
      })
    }
  }, [])

  const loadTodayCourses = useCallback(async () => {
    if (!useUserStore.getState().userId) {
      setCoursesLoading(false)
      return
    }
    const today = new Date()
    const dayOfWeek = today.getDay() === 0 ? 7 : today.getDay()
    const res = await getTodayCourses(dayOfWeek)
    setCoursesLoading(false)
    if (ok(res)) setSelfCourses(res.data.selfCourses)
  }, [])

  const loadMoodHistory = useCallback(async () => {
    const userId = useUserStore.getState().userId
    if (!userId) {
      setHistoryLoading(false)
      return
    }
    // 先异步清理两天前的旧记录（失败不阻塞）
    cleanupMoods()
    try {
      setMoodHistory(await listMyRecentMoods(userId))
    } catch (err) {
      console.error('[MyToday] 加载心情历史失败:', err)
    } finally {
      setHistoryLoading(false)
    }
  }, [])

  const loadAll = useCallback(
    () => Promise.all([loadMoodHistory(), loadTodayCourses(), loadPartnerMood()]),
    [loadMoodHistory, loadTodayCourses, loadPartnerMood],
  )

  const { refreshing, onRefresh } = usePullRefresh(loadAll)

  useDidShow(() => {
    loadAll()
  })

  const handleMoodUpdate = async (data: { emoji: string; mood: string; activity: string }) => {
    if (!useUserStore.getState().userId) return
    setSaving(true)
    const res = await saveMood(data.emoji, data.mood, data.activity)
    setSaving(false)
    if (res.code !== CODE.SUCCESS) return toastError(res.message || '更新失败，请重试')
    toastSuccess('心情已更新', 1000)
    loadMoodHistory()
  }

  const handleDeleteMood = async (item: MoodRecord) => {
    const confirmed = await confirmDialog({
      title: '删除心情记录',
      content: '确定要删除这条心情记录吗？',
      confirmText: '删除',
      danger: true,
    })
    if (!confirmed) return
    const res = await deleteMood(item._id)
    if (res.code !== CODE.SUCCESS) return toastError(res.message || '删除失败')
    toastSuccess('已删除', 1000)
    loadMoodHistory()
  }

  const today = new Date()
  const dateStr = `${today.getFullYear()}年${today.getMonth() + 1}月${today.getDate()}日`
  const weekday = ['日', '一', '二', '三', '四', '五', '六'][today.getDay()]

  // 回显今日已记录的心情（取今日最新一条）
  const todayMood = moodHistory.find((m) => isToday(m.createdAt))
  const partnerGenderLabel = partnerGender === 'female' ? '她' : partnerGender === 'male' ? '他' : 'TA'

  return (
    <ScrollView
      className='my-today-page'
      refresherEnabled
      refresherTriggered={refreshing}
      onRefresherRefresh={onRefresh}
      refresherDefaultStyle='black'
    >
      <NetworkBanner />

      {/* ── Hero 头部卡片 ── */}
      <View className='my-today-hero'>
        <View className='hero-date-row'>
          <View className='hero-date-info'>
            <Text className='hero-date'>{dateStr}</Text>
            <Text className='hero-weekday'>星期{weekday}</Text>
          </View>
          <Text className='hero-greeting'>{getGreeting()}</Text>
        </View>
        {todayMood && (
          <View className='hero-mood-badge'>
            <Text className='hero-mood-emoji'>{todayMood.emoji}</Text>
            <Text className='hero-mood-text'>今日心情 · {todayMood.mood || '未标注'}</Text>
          </View>
        )}
      </View>

      {/* ── 心情编辑 ── */}
      <View className='my-today-section'>
        <View className='section-header'>
          <Text className='section-title'>记录此刻心情</Text>
          {saving ? (
            <View className='saving-hint'>
              <View className='loading-spinner-sm' />
              <Text className='saving-text'>保存中</Text>
            </View>
          ) : null}
        </View>
        <MoodStatus
          emoji={todayMood?.emoji || '😊'}
          mood={todayMood?.mood || ''}
          activity={todayMood?.activity || ''}
          editable
          onUpdate={handleMoodUpdate}
        />
      </View>

      {/* ── 对方心情（若已配对）── */}
      {isPaired && partnerMood && (
        <View className='my-today-section'>
          <View className='section-header'>
            <Text className='section-title'>{partnerGenderLabel} 的心情</Text>
          </View>
          <View className='partner-mood-card'>
            <Text className='partner-mood-emoji'>{partnerMood.emoji}</Text>
            <View className='partner-mood-info'>
              <Text className='partner-mood-text'>{partnerMood.mood || '未标注'}</Text>
              {partnerMood.activity ? (
                <Text className='partner-mood-activity'>正在 {partnerMood.activity}</Text>
              ) : null}
              <Text className='partner-mood-time'>更新于 {formatTimeHM(partnerMood.updatedAt)}</Text>
            </View>
          </View>
        </View>
      )}

      {/* ── 今日课程速览 ── */}
      <View className='my-today-section'>
        <View className='section-header'>
          <Text className='section-title'>今日课程</Text>
          <Text className='section-link' onClick={() => Taro.navigateTo({ url: '/pages/course-editor/index' })}>
            编辑 <Text className='section-link-icon'>›</Text>
          </Text>
        </View>
        {coursesLoading ? (
          <View className='course-preview-loading'>
            <Text className='course-preview-loading-text'>加载中...</Text>
          </View>
        ) : selfCourses.length === 0 ? (
          <View
            className='course-preview-empty'
            onClick={() => Taro.navigateTo({ url: '/pages/course-editor/index' })}
          >
            <Text className='course-preview-empty-icon'>📚</Text>
            <Text className='course-preview-empty-text'>今日无课，点击设置课程</Text>
          </View>
        ) : (
          <View className='course-preview-list'>
            {selfCourses.map((c, i) => (
              <View key={`${c.name}-${c.startPeriod}-${i}`} className='course-preview-item'>
                <View className='course-preview-time'>
                  <Text className='course-preview-period'>{c.startPeriod}-{c.endPeriod}节</Text>
                </View>
                <View className='course-preview-detail'>
                  <Text className='course-preview-name'>{c.name}</Text>
                  {c.location ? <Text className='course-preview-location'>{c.location}</Text> : null}
                </View>
              </View>
            ))}
          </View>
        )}
      </View>

      {/* ── 心情历史时间线（今天 + 昨天）── */}
      <View className='my-today-section'>
        <View className='section-header'>
          <Text className='section-title'>心情记录</Text>
          {moodHistory.length > 0 && (
            <Text className='section-count'>共 {moodHistory.length} 条</Text>
          )}
        </View>
        <View className='mood-timeline'>
          {historyLoading ? (
            <View className='timeline-empty'>
              <Text className='timeline-empty-emoji'>🌸</Text>
              <Text className='timeline-empty-text'>加载中...</Text>
            </View>
          ) : moodHistory.length === 0 ? (
            <View className='timeline-empty'>
              <Text className='timeline-empty-emoji'>📝</Text>
              <Text className='timeline-empty-text'>还没有心情记录</Text>
              <Text className='timeline-empty-hint'>点击上方"记录此刻心情"开始吧</Text>
            </View>
          ) : (
            moodHistory.map((item) => {
              const label = isToday(item.createdAt) ? '今天' : isYesterday(item.createdAt) ? '昨天' : '更早'
              return (
                <View
                  key={item._id}
                  className='timeline-item'
                  onLongPress={() => handleDeleteMood(item)}
                >
                  <View className='timeline-time-row'>
                    <Text className='timeline-time'>{formatTimeMD(item.createdAt)}</Text>
                    <Text className='timeline-day-label'>{label}</Text>
                  </View>
                  <View className='timeline-content'>
                    <Text className='timeline-emoji'>{item.emoji}</Text>
                    <Text className='timeline-mood'>{item.mood}</Text>
                    {item.activity ? (
                      <Text className='timeline-activity'>{item.activity}</Text>
                    ) : null}
                  </View>
                </View>
              )
            })
          )}
        </View>
      </View>
    </ScrollView>
  )
}
