import { View, Text } from '@tarojs/components'
import Taro from '@tarojs/taro'
import { useUserStore } from '../../stores/useUserStore'
import './index.scss'

interface GuestPlaceholderProps {
  icon: string
  title: string
  desc: string
}

/** 游客模式 Tab 页占位：功能说明 + 登录引导 */
export default function GuestPlaceholder({ icon, title, desc }: GuestPlaceholderProps) {
  const handleLogin = () => {
    useUserStore.getState().exitGuest()
    Taro.navigateTo({ url: '/pages/login/index' })
  }

  return (
    <View className='guest-placeholder'>
      <View className='guest-placeholder-icon'>{icon}</View>
      <Text className='guest-placeholder-title'>{title}</Text>
      <Text className='guest-placeholder-desc'>{desc}</Text>
      <View className='guest-placeholder-btn' onClick={handleLogin}>
        <Text className='guest-placeholder-btn-text'>立即登录</Text>
      </View>
    </View>
  )
}
