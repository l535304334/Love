import Taro from '@tarojs/taro'
import { View, Text, Image } from '@tarojs/components'
import { useUnreadStore } from '../stores/useUnreadStore'
import { useUserStore } from '../stores/useUserStore'
import { useTabStore } from '../stores/useTabStore'
import './index.scss'

const TAB_LIST = [
  { pagePath: 'pages/home/index', text: '首页', icon: '🏠', activeIcon: '🏡' },
  { pagePath: 'pages/my-today/index', text: '我的今天', icon: '☀️', activeIcon: '🌤' },
  { pagePath: 'pages/mailbox/index', text: '信箱', icon: '✉️', activeIcon: '💌' },
  { pagePath: 'pages/us/index', text: '我们', icon: '💕', activeIcon: '❤️' },
  { pagePath: 'pages/care/index', text: '关怀', icon: '🤝', activeIcon: '🤲' },
]

export default function FloatingTabBar() {
  const total = useUnreadStore((s) => s.total)
  const avatar = useUserStore((s) => s.avatar)
  const current = useTabStore((s) => s.current)

  const handleSwitch = (index: number) => {
    if (index === current) return
    // 立即更新高亮，避免 switchTab 异步延迟导致视觉滞后
    useTabStore.getState().setTab(index)
    Taro.switchTab({
      url: `/${TAB_LIST[index].pagePath}`,
      fail: (err) => {
        console.warn('[TabBar] switchTab 失败:', err)
        // 失败时回滚
        useTabStore.getState().setTab(current)
      },
    })
  }

  return (
    <View className='floating-tab-bar'>
      <View className='tab-bar-inner'>
        {/* 左侧小头像入口（端侧化 UserBar） */}
        <View className='tab-avatar-entry' onClick={() => Taro.navigateTo({ url: '/pages/settings/index' })}>
          {avatar ? (
            <Image className='tab-avatar-img' src={avatar} mode='aspectFill' />
          ) : (
            <Text className='tab-avatar-fallback'>🌸</Text>
          )}
        </View>

        <View className='tab-items-wrap'>
          {TAB_LIST.map((tab, idx) => {
            const isActive = idx === current
            const isMailbox = tab.pagePath === 'pages/mailbox/index'
            return (
              <View
                key={tab.pagePath}
                className={`tab-item ${isActive ? 'active' : ''}`}
                onClick={() => handleSwitch(idx)}
              >
                <Text className='tab-icon'>{isActive ? tab.activeIcon : tab.icon}</Text>
                <Text className='tab-label'>{tab.text}</Text>
                {isMailbox && total > 0 && (
                  <View className='tab-badge'>
                    <Text className='badge-text'>{total > 99 ? '99+' : total}</Text>
                  </View>
                )}
              </View>
            )
          })}
        </View>
      </View>
    </View>
  )
}
