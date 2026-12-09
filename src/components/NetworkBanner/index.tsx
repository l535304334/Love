import { View, Text } from '@tarojs/components'
import { useNetworkStatus } from '../../hooks/useNetworkStatus'
import './index.scss'

export default function NetworkBanner() {
  const { online } = useNetworkStatus()
  if (online) return null
  return (
    <View className='network-banner'>
      <Text className='network-banner-text'>📶 网络已断开，请检查连接</Text>
    </View>
  )
}
