import { View, Text, Image } from '@tarojs/components'
import Taro from '@tarojs/taro'
import { useUserStore } from '../../stores/useUserStore'
import './index.scss'

export default function UserBar() {
  const nickname = useUserStore((s) => s.nickname)
  const avatar = useUserStore((s) => s.avatar)

  const handleTap = () => {
    Taro.navigateTo({ url: '/pages/settings/index' })
  }

  return (
    <View className='user-bar' onClick={handleTap}>
      <View className='user-bar-avatar'>
        {avatar ? (
          <Image className='user-bar-avatar-img' src={avatar} mode='aspectFill' />
        ) : (
          <Text className='user-bar-avatar-fallback'>🌸</Text>
        )}
      </View>
      <View className='user-bar-info'>
        <Text className='user-bar-name'>{nickname || '未设置昵称'}</Text>
        <Text className='user-bar-hint'>点击编辑个人信息</Text>
      </View>
      <Text className='user-bar-arrow'>›</Text>
    </View>
  )
}
