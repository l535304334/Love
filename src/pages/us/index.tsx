import { useState } from 'react'
import { View } from '@tarojs/components'
import { useDidShow, useShareAppMessage } from '@tarojs/taro'
import { useUserStore } from '../../stores/useUserStore'
import TopTabs from '../../components/TopTabs/index'
import ErrorBoundary from '../../components/ErrorBoundary/index'
import GuestPlaceholder from '../../components/GuestPlaceholder/index'
import { TABS, type TabKey } from './components/types'
import CheckinTab from './components/CheckinTab'
import AnniversaryTab from './components/AnniversaryTab'
import WishTab from './components/WishTab'
import PhotoTab from './components/PhotoTab'
import TogetherTab from './components/TogetherTab'
import { useTabPage } from '../../hooks/useTabPage'
import './index.scss'

// us 页面：精简父组件，仅负责 tab 切换与共享上下文（pairId/userId）分发
// 每个 tab 的数据加载、状态、交互均下沉到对应的子组件
export default function UsPage() {
  const pairId = useUserStore((s) => s.pairId)
  const userId = useUserStore((s) => s.userId)
  const isGuest = useUserStore((s) => s.isGuest)

  const [currentTab, setCurrentTab] = useState<TabKey>('checkins')
  // 递增计数器：每次页面显示时 +1，子组件监听变化重新加载
  const [refreshTrigger, setRefreshTrigger] = useState(0)

  useTabPage(3)

  useShareAppMessage(() => ({
    title: '我们的故事 - 两地 Love',
    path: '/pages/us/index',
  }))

  useDidShow(() => {
    setRefreshTrigger((n) => n + 1)
  })

  if (isGuest) {
    return (
      <View className='us-page'>
        <GuestPlaceholder
          icon='💑'
          title='我们的故事'
          desc={'登录后可记录打卡、纪念日\n管理愿望清单与共享相册'}
        />
      </View>
    )
  }

  // 子组件统一接收 pairId/userId/refreshTrigger；空字符串时子组件内部会短路
  const sharedProps = {
    pairId: pairId || '',
    userId: userId || '',
    refreshTrigger,
  }

  return (
    <View className='us-page'>
      <TopTabs tabs={TABS} current={currentTab} onChange={(key) => setCurrentTab(key as TabKey)} />

      <View className='us-content'>
        <ErrorBoundary>
          {currentTab === 'checkins' && <CheckinTab {...sharedProps} />}
          {currentTab === 'anniversaries' && <AnniversaryTab {...sharedProps} />}
          {currentTab === 'wishes' && <WishTab {...sharedProps} />}
          {currentTab === 'photos' && <PhotoTab {...sharedProps} />}
          {currentTab === 'together' && <TogetherTab {...sharedProps} />}
        </ErrorBoundary>
      </View>
    </View>
  )
}
