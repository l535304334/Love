import { useState } from 'react'
import { View, Text, ScrollView } from '@tarojs/components'
import Taro, { useDidShow, useShareAppMessage, useShareTimeline } from '@tarojs/taro'
import { useUserStore } from '../../stores/useUserStore'
import { useUnreadStore } from '../../stores/useUnreadStore'
import { usePartnerStore } from '../../stores/usePartnerStore'
import CountdownDisplay from '../../components/CountdownDisplay/index'
import MoodStatus from '../../components/MoodStatus/index'
import CourseCard from '../../components/CourseCard/index'
import WeatherCard from '../../components/WeatherCard/index'
import UserBar from '../../components/UserBar/index'
import NetworkBanner from '../../components/NetworkBanner/index'
import OverviewSection from './components/OverviewSection'
import QuickActions, { QUICK_ACTIONS, type QuickActionKey } from './components/QuickActions'
import { calcAnniversaryCountdown, getElapsedDays } from '../../utils/date'
import { confirmDialog } from '../../utils/dialog'
import { useTabPage } from '../../hooks/useTabPage'
import { usePullRefresh } from '../../hooks/usePullRefresh'
import { useHomeData } from './useHomeData'
import {
  MOCK_CHECKINS,
  MOCK_COUNTDOWNS,
  MOCK_MOOD,
  MOCK_NOTES,
  MOCK_PARTNER_COURSES,
  MOCK_SELF_COURSES,
  MOCK_WEATHER,
} from './mock'
import './index.scss'

// 每日小情话（按年中的第几天轮换）
const DAILY_WHISPERS: string[] = [
  '今天的你也闪闪发光 ✨',
  '想你的第 N 天，从未停止 ❤️',
  '愿你今天的每个微笑都源自内心 🌸',
  '再忙也要好好吃饭，好好休息 🍱',
  '世界很大，能遇见你真好 🌍',
  '今天的天气适合想念你 ☁️',
  '把今天的好心情打包寄给你 🎁',
  '你是我所有期待的答案 💌',
  '愿今天的你被温柔以待 🌷',
  '想和你分享每一个平凡的日子 ☕',
  '今天的努力，是为了和 TA 更好的相遇 🌟',
  '记得多喝水，多微笑 💧',
]

function getDailyWhisper(): string {
  const now = new Date()
  const startOfYear = new Date(now.getFullYear(), 0, 0)
  const dayOfYear = Math.floor((now.getTime() - startOfYear.getTime()) / (1000 * 60 * 60 * 24))
  return DAILY_WHISPERS[dayOfYear % DAILY_WHISPERS.length]
}

const QUICK_ACTION_TARGETS: Record<QuickActionKey, string> = {
  mood: '/pages/my-today/index',
  note: '/pages/mailbox/index',
  pickup: '/pages/mailbox/index',
  together: '/pages/us/index',
}

export default function Home() {
  const userStore = useUserStore()
  const unread = useUnreadStore()
  const partner = usePartnerStore()

  const [collapsed, setCollapsed] = useState(false)
  const {
    loading, weatherLoading, weatherError, selfWeather,
    selfCourses, recentNotes, recentLetter, loadData, isFresh,
  } = useHomeData()
  const { refreshing, onRefresh } = usePullRefresh(() => loadData(true))

  const isGuest = userStore.isGuest || !userStore.userId

  useTabPage(0)

  useShareAppMessage(() => ({
    title: userStore.partnerNickname
      ? `和${userStore.partnerNickname}的两地 ❤️`
      : '两地 Love - 异地恋专属陪伴',
    path: '/pages/home/index',
  }))

  useShareTimeline(() => ({
    title: '两地 Love - 异地恋的温暖陪伴',
  }))

  useDidShow(() => {
    const state = useUserStore.getState()
    if (state.isGuest) return
    if (!state.userId) {
      Taro.redirectTo({ url: '/pages/guide/index' })
      return
    }
    // 30s 新鲜度窗口内跳过全量拉取（下拉刷新不受限），降低 Tab 切换的云调用开销
    if (isFresh()) return
    // 跨端同步：先同步云端资料再拉首页数据
    state.syncFromCloud().finally(() => loadData())
  })

  // ── 游客交互 ──

  const goLogin = () => {
    useUserStore.getState().exitGuest()
    Taro.navigateTo({ url: '/pages/login/index' })
  }

  const handleExitGuest = async () => {
    const confirmed = await confirmDialog({
      title: '退出游客模式',
      content: '退出后将返回登录页面，游客模式下的浏览记录不会保存。是否继续？',
      confirmText: '退出',
    })
    if (confirmed) {
      useUserStore.getState().exitGuest()
      Taro.redirectTo({ url: '/pages/guide/index' })
    }
  }

  const handleQuickAction = async (key: QuickActionKey) => {
    if (isGuest) {
      const actionName = QUICK_ACTIONS.find((a) => a.key === key)?.name || '执行此操作'
      const confirmed = await confirmDialog({
        title: '需要登录',
        content: `游客模式下无法${actionName}，是否立即登录？`,
        confirmText: '去登录',
        cancelText: '继续浏览',
      })
      if (confirmed) goLogin()
      return
    }
    Taro.switchTab({ url: QUICK_ACTION_TARGETS[key] })
  }

  // ── 渲染数据（游客展示演示数据，同一渲染树） ──

  if (!isGuest && loading) {
    return (
      <View className='home-page home-skeleton'>
        <View className='skeleton-block' style='height:80px' />
        <View className='skeleton-block' style='height:120px' />
        <View className='skeleton-block' style='height:100px' />
        <View className='skeleton-row' style='width:60%' />
        <View className='skeleton-block' style='height:60px' />
      </View>
    )
  }

  const mood = isGuest ? MOCK_MOOD : partner.mood
  const weatherCity = isGuest ? MOCK_WEATHER.city : userStore.partnerCity || userStore.city
  const weatherData = isGuest
    ? MOCK_WEATHER
    : userStore.partnerCity ? partner.weather : selfWeather
  const courses = {
    self: isGuest ? MOCK_SELF_COURSES : selfCourses,
    partner: isGuest ? MOCK_PARTNER_COURSES : partner.courses,
  }
  const checkins = isGuest ? MOCK_CHECKINS : partner.todayCheckins
  const overviewNotes = isGuest ? MOCK_NOTES : recentNotes
  const partnerGender = isGuest ? 'female' as const : userStore.partnerGender

  // 恋爱天数 + 生日倒计时
  const togetherDays = isGuest
    ? MOCK_COUNTDOWNS.together
    : userStore.togetherDate ? Math.max(getElapsedDays(userStore.togetherDate), 0) : 0
  const hasTogetherDate = isGuest || !!userStore.togetherDate
  const birthdayDate = userStore.partnerBirthday || userStore.birthday
  const birthdayIsPartner = !!userStore.partnerBirthday
  const hasBirthday = isGuest || !!birthdayDate
  const birthdayCountdown = isGuest
    ? MOCK_COUNTDOWNS.birthday
    : hasBirthday ? calcAnniversaryCountdown(birthdayDate!) : -1
  const birthdayLabel = isGuest
    ? '距离 TA 的生日'
    : birthdayIsPartner
      ? (birthdayCountdown === 0 ? '今天是 TA 的生日' : '距离 TA 的生日')
      : (birthdayCountdown === 0 ? '今天是你的生日' : '距离你的生日')

  const goSettings = () => Taro.navigateTo({ url: '/pages/settings/index' })

  return (
    <ScrollView
      className={`home-page ${isGuest ? 'guest-mode' : ''}`}
      scrollY={isGuest}
      refresherEnabled={!isGuest}
      refresherTriggered={refreshing}
      onRefresherRefresh={onRefresh}
      refresherDefaultStyle='black'
    >
      {!isGuest && <NetworkBanner />}

      {/* 游客标识横幅 */}
      {isGuest && (
        <View className='guest-banner'>
          <Text className='guest-banner-icon'>👀</Text>
          <Text className='guest-banner-text'>游客模式 · 浏览功能预览</Text>
          <Text className='guest-banner-exit' onClick={handleExitGuest}>退出 ›</Text>
        </View>
      )}

      <UserBar />

      {/* ── 1. 对方心情 ── */}
      {(isGuest || (userStore.isPaired && mood)) && mood && (
        <View className='home-section'>
          <MoodStatus emoji={mood.emoji} mood={mood.mood} activity={mood.activity} />
        </View>
      )}

      {/* ── 2. 天气（对方城市优先，否则自身城市）── */}
      <View className='home-section'>
        {weatherCity ? (
          weatherError && !weatherData ? (
            <View
              className='weather-setup-prompt weather-error-prompt'
              onClick={() => loadData(true)}
            >
              <Text className='weather-setup-icon'>🌤</Text>
              <Text className='weather-setup-text'>天气获取失败，点击重试</Text>
            </View>
          ) : (
            <WeatherCard city={weatherCity} weather={weatherData} loading={weatherLoading} />
          )
        ) : (
          <View className='weather-setup-prompt' onClick={goSettings}>
            <Text className='weather-setup-icon'>🌤</Text>
            <Text className='weather-setup-text'>点击设置城市，查看天气</Text>
          </View>
        )}
      </View>

      {/* ── 3. 纪念日倒计时（恋爱天数 + 生日）── */}
      <View className='home-section'>
        <View className='countdown-grid'>
          <View
            className='countdown-grid-item'
            onClick={() => !isGuest && !hasTogetherDate && goSettings()}
          >
            {hasTogetherDate ? (
              <CountdownDisplay days={togetherDays} label='我们已相恋' />
            ) : (
              <View className='countdown-setup-prompt'>
                <Text className='countdown-setup-icon'>💑</Text>
                <Text className='countdown-setup-text'>点击设置{'\n'}在一起的日子</Text>
              </View>
            )}
          </View>
          <View
            className='countdown-grid-item'
            onClick={() => !isGuest && !hasBirthday && goSettings()}
          >
            {hasBirthday ? (
              <CountdownDisplay days={birthdayCountdown} label={birthdayLabel} />
            ) : (
              <View className='countdown-setup-prompt'>
                <Text className='countdown-setup-icon'>🎂</Text>
                <Text className='countdown-setup-text'>点击设置{'\n'}生日</Text>
              </View>
            )}
          </View>
        </View>
      </View>

      {/* ── 4. 今日课程 ── */}
      <View className='home-section'>
        <View className='home-section-header'>
          <Text className='section-title'>今日课程</Text>
        </View>
        <CourseCard
          selfCourses={courses.self}
          partnerCourses={courses.partner}
          partnerGender={partnerGender}
        />
      </View>

      {/* ── 5. 速览折叠区 ── */}
      <View className='home-section'>
        <OverviewSection
          collapsed={collapsed}
          onToggle={() => setCollapsed((v) => !v)}
          recentNotes={overviewNotes}
          recentLetter={isGuest ? null : recentLetter}
          mood={mood}
          todayCheckins={checkins}
          unread={isGuest ? { notes: 0, letters: 0, pickups: 0, memos: 0, total: 3 } : unread}
          userId={isGuest ? null : userStore.userId}
          partnerNickname={isGuest ? 'TA' : userStore.partnerNickname}
          partnerGender={partnerGender}
          onNavigate={isGuest ? undefined : (url) => Taro.switchTab({ url })}
        />
      </View>

      {/* ── 6. 快捷入口 ── */}
      <View className='home-section'>
        <QuickActions onAction={handleQuickAction} />
      </View>

      {/* ── 7. 每日小情话 ── */}
      <View className='home-section'>
        <View className='daily-whisper'>
          <Text className='daily-whisper-icon'>💌</Text>
          <Text className='daily-whisper-text'>{getDailyWhisper()}</Text>
        </View>
      </View>

      {/* ── 8. 游客登录引导卡片 ── */}
      {isGuest && (
        <View className='home-section'>
          <View className='login-guide-card'>
            <Text className='guide-card-title'>登录后保存你的记录</Text>
            <Text className='guide-card-desc'>
              微信一键登录或配对码配对{'\n'}开启你和 TA 的专属空间
            </Text>
            <View className='guide-card-btn' onClick={goLogin}>
              <Text className='guide-card-btn-text'>立即登录</Text>
            </View>
            <Text className='guide-card-hint'>游客模式下浏览的数据不会保存</Text>
          </View>
        </View>
      )}
    </ScrollView>
  )
}
