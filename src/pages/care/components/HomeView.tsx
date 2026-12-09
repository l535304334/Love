import { View, Text } from '@tarojs/components'
import Taro from '@tarojs/taro'
import { PeriodStatus } from '../types'

interface HomeViewProps {
  periodStatus: PeriodStatus | null
  alertCount: number
  articleCount: number
  aiLoading: boolean
  onEnterView: (view: 'period' | 'alerts' | 'articles') => void
  onAiAdvice: () => void
}

interface EntryConfig {
  key: string
  label: string
  desc: string
  icon: string
  color: string
}

// 关怀首页：状态 Hero 卡片 + 功能入口网格 + AI 关怀建议入口
export default function HomeView(props: HomeViewProps) {
  const { periodStatus, alertCount, articleCount, aiLoading, onEnterView, onAiAdvice } = props

  const entries: EntryConfig[] = [
    {
      key: 'period',
      label: '经期管理',
      desc: periodStatus ? periodStatus.text : '记录她的周期',
      icon: '🌸',
      color: 'pink',
    },
    {
      key: 'alerts',
      label: '提醒中心',
      desc: `${alertCount} 项已开启`,
      icon: '🔔',
      color: 'yellow',
    },
    {
      key: 'articles',
      label: '知识科普',
      desc: articleCount > 0 ? `${articleCount} 篇` : '暂无',
      icon: '📖',
      color: 'blue',
    },
    {
      key: 'settings',
      label: '设置',
      desc: '个人与账号',
      icon: '⚙️',
      color: 'purple',
    },
  ]

  const handleEntryClick = (key: string) => {
    if (key === 'settings') {
      Taro.navigateTo({ url: '/pages/settings/index' })
    } else {
      onEnterView(key as 'period' | 'alerts' | 'articles')
    }
  }

  return (
    <View className='care-home'>
      <View className='care-home-header'>
        <Text className='care-home-title'>关怀</Text>
        <Text className='care-home-subtitle'>温柔守护每一个日常</Text>
      </View>

      {/* 状态 Hero 卡片 */}
      <View className='care-hero'>
        <View className='care-hero-bg' />
        <View className='care-hero-content'>
          <Text className='care-hero-icon'>{periodStatus ? '🌸' : '🌿'}</Text>
          <View className='care-hero-text'>
            <Text className='care-hero-status'>
              {periodStatus ? periodStatus.text : '今日安好'}
            </Text>
            <Text className='care-hero-hint'>
              {periodStatus && periodStatus.days > 0
                ? '记得多关心她'
                : '愿每一天都被温柔以待'}
            </Text>
          </View>
        </View>
      </View>

      {/* 功能入口 2 列网格 */}
      <View className='care-entries-grid'>
        {entries.map((entry) => (
          <View
            key={entry.key}
            className={`care-grid-card care-grid-card--${entry.color}`}
            onClick={() => handleEntryClick(entry.key)}
          >
            <View className='care-grid-icon-wrap'>
              <Text className='care-grid-icon'>{entry.icon}</Text>
            </View>
            <Text className='care-grid-label'>{entry.label}</Text>
            <Text className='care-grid-desc'>{entry.desc}</Text>
          </View>
        ))}
      </View>

      {/* AI 关怀建议：全宽入口 */}
      <View
        className={`care-ai-card ${aiLoading ? 'loading' : ''}`}
        onClick={onAiAdvice}
      >
        <View className='care-ai-icon-wrap'>
          <Text className='care-ai-icon'>{aiLoading ? '⏳' : '✨'}</Text>
        </View>
        <View className='care-ai-info'>
          <Text className='care-ai-label'>AI 关怀建议</Text>
          <Text className='care-ai-desc'>{aiLoading ? '正在生成贴心建议...' : '一键获取专属关怀建议'}</Text>
        </View>
        <Text className='care-ai-arrow'>›</Text>
      </View>
    </View>
  )
}
