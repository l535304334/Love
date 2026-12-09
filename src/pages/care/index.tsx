import { useCallback, useState } from 'react'
import { View, ScrollView } from '@tarojs/components'
import Taro, { useDidShow, useShareAppMessage } from '@tarojs/taro'
import { useUserStore } from '../../stores/useUserStore'
import { useTabStore } from '../../stores/useTabStore'
import { TEMPLATE_IDS } from '../../config/cloud'
import HomeView from './components/HomeView'
import PeriodView from './components/PeriodView'
import AlertCenter from './components/AlertCenter'
import ArticleList from './components/ArticleList'
import NoteModal from './components/NoteModal'
import { SubHeader, Skeleton, CareAiModal } from './components/chrome'
import type { CareView, KnowledgeArticle, NotificationSettings, PeriodRecord, PeriodStatus } from './types'
import {
  aiArticleList,
  aiArticleRegenerate,
  aiHealthAdvice,
  deletePeriod,
  listPeriods,
  savePeriod,
} from '../../services/api'
import { getNotificationSettings } from '../../services/db'
import { ok } from '../../services/cloud'
import { CODE } from '../../types/cloud'
import { calcPeriodStatus } from './utils'
import { confirmDialog } from '../../utils/dialog'
import { toastError, toastSuccess } from '../../utils/toast'
import { upsertNotificationField, requestSubscribeTemplate } from './notification-service'
import { useTabPage } from '../../hooks/useTabPage'
import { usePullRefresh } from '../../hooks/usePullRefresh'
import './index.scss'

type MessageType = 'note' | 'letter' | 'pickup' | 'memo'
type AlertField = 'noteAlert' | 'letterAlert' | 'pickupAlert' | 'memoAlert'

const MESSAGE_FIELD_MAP: Record<MessageType, AlertField> = {
  note: 'noteAlert',
  letter: 'letterAlert',
  pickup: 'pickupAlert',
  memo: 'memoAlert',
}

const MESSAGE_TEMPLATE_MAP: Record<MessageType, string> = {
  note: TEMPLATE_IDS.NOTE,
  letter: TEMPLATE_IDS.LETTER,
  pickup: TEMPLATE_IDS.PICKUP,
  memo: TEMPLATE_IDS.MEMO,
}

const VIEW_TITLES: Record<Exclude<CareView, 'home'>, string> = {
  period: '经期管理',
  alerts: '提醒中心',
  articles: '知识科普',
}

interface AlertFlags {
  periodAlert: boolean
  noteAlert: boolean
  letterAlert: boolean
  pickupAlert: boolean
  memoAlert: boolean
}

const EMPTY_ALERTS: AlertFlags = {
  periodAlert: false,
  noteAlert: false,
  letterAlert: false,
  pickupAlert: false,
  memoAlert: false,
}

function loadPeriodSettings(): { cycleLength: number; periodLength: number } {
  try {
    const saved = Taro.getStorageSync('periodSettings')
    if (saved) {
      return { cycleLength: saved.cycleLength || 28, periodLength: saved.periodLength || 5 }
    }
  } catch { /* getStorageSync 失败时使用默认值 */ }
  return { cycleLength: 28, periodLength: 5 }
}

export default function Care() {
  const [currentView, setCurrentView] = useState<CareView>('home')
  const [loading, setLoading] = useState(true)

  // 经期
  const [latestPeriod, setLatestPeriod] = useState<PeriodRecord | null>(null)
  const [periodStatus, setPeriodStatus] = useState<PeriodStatus | null>(null)
  const [periodRecords, setPeriodRecords] = useState<PeriodRecord[]>([])
  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState('')
  const [symptoms, setSymptoms] = useState('')
  const [savingPeriod, setSavingPeriod] = useState(false)
  const [noteModalVisible, setNoteModalVisible] = useState(false)
  const [{ cycleLength, periodLength }, setCycleSettings] = useState(loadPeriodSettings)

  // 提醒设置
  const [notificationSettings, setNotificationSettings] = useState<NotificationSettings | null>(null)
  const [alerts, setAlerts] = useState<AlertFlags>(EMPTY_ALERTS)
  const [moodAlertList, setMoodAlertList] = useState<string[]>([])
  const [savingNotification, setSavingNotification] = useState(false)

  // 科普 + AI
  const [articles, setArticles] = useState<KnowledgeArticle[]>([])
  const [aiLoading, setAiLoading] = useState(false)
  const [aiModalVisible, setAiModalVisible] = useState(false)
  const [aiSuggestion, setAiSuggestion] = useState('')

  useTabPage(4)

  useShareAppMessage(() => ({
    title: '两地 Love - 贴心关怀',
    path: '/pages/home/index',
  }))

  // ==================== 数据加载 ====================

  const loadAllData = useCallback(async (isRefresh = false) => {
    if (!isRefresh) setLoading(true)
    const { userId, pairId } = useUserStore.getState()

    try {
      if (pairId) {
        // 1. 经期数据（云函数 admin 权限查询）
        const periodRes = await listPeriods()
        if (ok(periodRes)) {
          const periods = periodRes.data.list
          const latest = periods[0] || null
          setLatestPeriod(latest)
          setPeriodStatus(calcPeriodStatus(latest))
          setPeriodRecords(periods)
          setStartDate(latest?.startDate || '')
          setEndDate(latest?.endDate || '')
          setSymptoms(latest?.symptoms || '')
        }

        // 2. 通知设置
        if (userId) {
          const settings = await getNotificationSettings(userId)
          setNotificationSettings(settings)
          setAlerts({
            periodAlert: settings?.periodAlert || false,
            noteAlert: settings?.noteAlert || false,
            letterAlert: settings?.letterAlert || false,
            pickupAlert: settings?.pickupAlert || false,
            memoAlert: settings?.memoAlert || false,
          })
          setMoodAlertList(settings?.moodAlertList || [])
        }
      }

      // 3. 科普文章（当日已生成则直接返回，否则自动生成）
      const articleRes = await aiArticleList()
      if (ok(articleRes)) setArticles(articleRes.data.list)
    } catch (err) {
      console.error('[Care] 加载数据失败:', err)
      toastError('数据加载失败')
    } finally {
      setLoading(false)
    }
  }, [])

  const { refreshing, onRefresh } = usePullRefresh(() => loadAllData(true))

  useDidShow(() => {
    // 检查跨页跳转请求（设置页"消息提醒设置"入口跳来）
    const pendingView = useTabStore.getState().pendingCareView
    if (pendingView) {
      setCurrentView(pendingView)
      useTabStore.getState().setPendingCareView(null)
    }
    loadAllData()
  })

  // ==================== 经期管理 ====================

  const submitPeriod = async (record: { recordId: string | null; startDate: string; endDate: string; symptoms: string }) => {
    setSavingPeriod(true)
    const res = await savePeriod({
      recordId: record.recordId || undefined,
      startDate: record.startDate,
      endDate: record.endDate,
      symptoms: record.symptoms,
    })
    setSavingPeriod(false)

    if (res.code === CODE.PENDING_CONFIRM) {
      // 男方修改已提交，等待她确认
      Taro.showToast({ title: res.message, icon: 'none', duration: 1500 })
    } else if (res.code !== CODE.SUCCESS) {
      return toastError(res.message || '保存失败，请重试')
    } else {
      toastSuccess('周期已保存', 1000)
    }
    loadAllData()
  }

  const handleSavePeriod = async () => {
    const { userId, pairId } = useUserStore.getState()
    if (!startDate || !endDate) return toastError('请选择开始和结束日期')
    if (endDate < startDate) return toastError('结束日期不能早于开始日期')
    if (!userId || !pairId) return toastError('请先完成配对')

    // 仅经期记录者（女方）可直接保存；男方走 pendingConfirm 流程
    const isOwner = !latestPeriod || latestPeriod.userId === userId
    if (!isOwner) {
      const confirmed = await confirmDialog({
        title: '修改日期需要她确认',
        content: '确定要提交修改请求吗？',
        confirmText: '提交',
      })
      if (!confirmed) return
    }
    await submitPeriod({ recordId: latestPeriod?._id || null, startDate, endDate, symptoms })
  }

  // 日历双击选期：选择开始和结束日期后自动保存（创建新记录）
  const handleSelectRange = (start: string, end: string) => {
    const { userId } = useUserStore.getState()
    const isWoman = periodRecords.length === 0 || periodRecords[0].userId === userId
    if (!isWoman) return toastError('仅她可记录经期')

    setStartDate(start)
    setEndDate(end)
    setSymptoms('')
    setLatestPeriod(null)
    submitPeriod({ recordId: null, startDate: start, endDate: end, symptoms: '' })
  }

  const handleDeletePeriod = async (recordId: string) => {
    const confirmed = await confirmDialog({
      title: '删除经期记录',
      content: '确定要删除这条经期记录吗？删除后日历上的标注也会消失。',
      confirmText: '删除',
      danger: true,
    })
    if (!confirmed) return
    const res = await deletePeriod(recordId)
    if (res.code !== CODE.SUCCESS) return toastError(res.message || '删除失败')
    toastSuccess('已删除', 1000)
    loadAllData()
  }

  // 编辑经期记录：将选中记录的数据载入表单
  const handleEditPeriod = (record: PeriodRecord) => {
    setLatestPeriod(record)
    setStartDate(record.startDate)
    setEndDate(record.endDate)
    setSymptoms(record.symptoms || '')
    Taro.showToast({ title: '已载入，修改后点击保存', icon: 'none', duration: 1500 })
  }

  const handleCycleChange = (cycle: number) => {
    setCycleSettings((prev) => {
      const next = { ...prev, cycleLength: cycle }
      Taro.setStorageSync('periodSettings', next)
      return next
    })
  }

  const handlePeriodLengthChange = (len: number) => {
    setCycleSettings((prev) => {
      const next = { ...prev, periodLength: len }
      Taro.setStorageSync('periodSettings', next)
      return next
    })
  }

  // ==================== 提醒设置 ====================

  const handlePeriodAlertChange = async (value: boolean) => {
    const prevValue = alerts.periodAlert
    setAlerts((a) => ({ ...a, periodAlert: value }))
    setSavingNotification(true)

    const { userId, pairId } = useUserStore.getState()
    if (!userId || !pairId) {
      setSavingNotification(false)
      setAlerts((a) => ({ ...a, periodAlert: prevValue }))
      return
    }

    // 开启经期提醒时，请求订阅消息授权（PERIOD 模板）
    if (value) await requestSubscribeTemplate(TEMPLATE_IDS.PERIOD)

    try {
      // 注意：原实现 add 后不回写 _id（保持一致），故忽略返回值
      await upsertNotificationField({
        settings: notificationSettings,
        field: 'periodAlert',
        value,
        userId,
        pairId,
        createData: { periodAlert: value, moodAlertList },
      })
    } catch (err) {
      console.error('[Care] 更新提醒设置失败:', err)
      toastError('设置失败')
      setAlerts((a) => ({ ...a, periodAlert: prevValue }))
    } finally {
      setSavingNotification(false)
    }
  }

  // 消息提醒（留言/书信/取件/备忘）：开启时请求接收方订阅授权
  const handleMessageAlertChange = async (type: MessageType, value: boolean) => {
    const field = MESSAGE_FIELD_MAP[type]
    const prevValue = alerts[field]
    setAlerts((a) => ({ ...a, [field]: value }))
    setSavingNotification(true)

    if (value) await requestSubscribeTemplate(MESSAGE_TEMPLATE_MAP[type])

    const { userId, pairId } = useUserStore.getState()
    if (!userId || !pairId) {
      setSavingNotification(false)
      setAlerts((a) => ({ ...a, [field]: prevValue }))
      return
    }

    try {
      const result = await upsertNotificationField({
        settings: notificationSettings,
        field,
        value,
        userId,
        pairId,
        createData: {
          noteAlert: type === 'note' ? value : false,
          letterAlert: type === 'letter' ? value : false,
          pickupAlert: type === 'pickup' ? value : false,
          memoAlert: type === 'memo' ? value : false,
          periodAlert: false,
          moodAlertList: [],
        },
      })
      if (!notificationSettings?._id && result?._id) {
        setNotificationSettings(result)
      }
    } catch (err) {
      console.error('[Care] 更新消息提醒失败:', err)
      toastError('设置失败')
      setAlerts((a) => ({ ...a, [field]: prevValue }))
    } finally {
      setSavingNotification(false)
    }
  }

  // ==================== AI 关怀 / 知识科普 ====================

  const handleAiHealthAdvice = async () => {
    setAiLoading(true)
    const res = await aiHealthAdvice(JSON.stringify(periodRecords))
    setAiLoading(false)
    if (!ok(res)) return toastError('获取建议失败')
    setAiSuggestion(res.data.text || '')
    setAiModalVisible(true)
  }

  const handleRegenerateArticles = async () => {
    if (aiLoading) return
    setAiLoading(true)
    const res = await aiArticleRegenerate()
    setAiLoading(false)
    if (!ok(res)) return toastError(res.message || '更新失败，请稍后再试')
    setArticles(res.data.list)
    toastSuccess('已更新文章', 1000)
  }

  // ==================== 渲染 ====================

  if (loading) {
    return (
      <View>
        <Skeleton />
      </View>
    )
  }

  const aiModal = (
    <CareAiModal
      visible={aiModalVisible}
      suggestion={aiSuggestion}
      onClose={() => setAiModalVisible(false)}
    />
  )

  // 卡片入口首页
  if (currentView === 'home') {
    const alertCount = Object.values(alerts).filter(Boolean).length
    return (
      <View className='care-page-wrap'>
        <ScrollView
          className='care-page care-page-home'
          refresherEnabled
          refresherTriggered={refreshing}
          onRefresherRefresh={onRefresh}
          refresherDefaultStyle='black'
        >
          <HomeView
            periodStatus={periodStatus}
            alertCount={alertCount}
            articleCount={articles.length}
            aiLoading={aiLoading}
            onEnterView={setCurrentView}
            onAiAdvice={handleAiHealthAdvice}
          />
        </ScrollView>
        {aiModal}
      </View>
    )
  }

  // 子页：经期管理 / 提醒中心 / 知识科普
  return (
    <View className='care-page care-page-sub'>
      <SubHeader
        title={VIEW_TITLES[currentView]}
        onBack={() => {
          setCurrentView('home')
          loadAllData()
        }}
      />

      <ScrollView
        className='care-sub-scroll'
        scrollY
        refresherEnabled
        refresherTriggered={refreshing}
        onRefresherRefresh={onRefresh}
        refresherDefaultStyle='black'
      >
        {currentView === 'period' && (
          <PeriodView
            periodStatus={periodStatus}
            startDate={startDate}
            endDate={endDate}
            symptoms={symptoms}
            latestPeriod={latestPeriod}
            periodRecords={periodRecords}
            cycleLength={cycleLength}
            periodLength={periodLength}
            savingPeriod={savingPeriod}
            onStartDateChange={setStartDate}
            onEndDateChange={setEndDate}
            onSymptomsChange={setSymptoms}
            onSavePeriod={handleSavePeriod}
            onCycleChange={handleCycleChange}
            onPeriodLengthChange={handlePeriodLengthChange}
            onSelectRange={handleSelectRange}
            onOpenNoteModal={() => setNoteModalVisible(true)}
            onDeletePeriod={handleDeletePeriod}
            onEditPeriod={handleEditPeriod}
          />
        )}
        {currentView === 'alerts' && (
          <AlertCenter
            periodAlert={alerts.periodAlert}
            noteAlert={alerts.noteAlert}
            letterAlert={alerts.letterAlert}
            pickupAlert={alerts.pickupAlert}
            memoAlert={alerts.memoAlert}
            savingNotification={savingNotification}
            onPeriodAlertChange={handlePeriodAlertChange}
            onMessageAlertChange={handleMessageAlertChange}
          />
        )}
        {currentView === 'articles' && (
          <ArticleList
            articles={articles}
            aiLoading={aiLoading}
            onArticleClick={(articleId) => Taro.navigateTo({ url: `/pages/article-detail/index?id=${articleId}` })}
            onRegenerate={handleRegenerateArticles}
          />
        )}

        <View style='height:60px' />
      </ScrollView>

      {/* 备注弹窗（男方） */}
      <NoteModal
        key={noteModalVisible ? 'open' : 'closed'}
        visible={noteModalVisible}
        latestPeriod={latestPeriod}
        onClose={() => setNoteModalVisible(false)}
        onSaved={loadAllData}
      />

      {aiModal}
    </View>
  )
}
