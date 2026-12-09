import { useEffect, useState } from 'react'
import Taro from '@tarojs/taro'

interface NetworkState {
  online: boolean
  networkType: string
}

export function useNetworkStatus(): NetworkState {
  const [state, setState] = useState<NetworkState>({ online: true, networkType: 'wifi' })

  useEffect(() => {
    let mounted = true

    const fetchInitial = async () => {
      try {
        const res = await Taro.getNetworkType()
        if (!mounted) return
        setState({ online: res.networkType !== 'none', networkType: res.networkType })
      } catch {
        // 获取网络类型失败，保持默认 online 状态
      }
    }
    fetchInitial()

    const handler = (res: Taro.onNetworkStatusChange.CallbackResult) => {
      if (!mounted) return
      setState({ online: res.isConnected, networkType: res.networkType })
    }
    Taro.onNetworkStatusChange(handler)

    return () => {
      mounted = false
      Taro.offNetworkStatusChange(handler)
    }
  }, [])

  return state
}
