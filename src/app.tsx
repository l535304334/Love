import type { PropsWithChildren } from 'react'
import Taro, { useLaunch } from '@tarojs/taro'
import { CLOUD_ENV_ID } from './config/cloud'
import { useUserStore } from './stores/useUserStore'
import ErrorBoundary from './components/ErrorBoundary'
import './styles/global.scss'

export default function App({ children }: PropsWithChildren) {
  useLaunch(() => {
    if (process.env.TARO_ENV === 'weapp') {
      Taro.cloud.init({
        env: CLOUD_ENV_ID,
        traceUser: true,
      })
      useUserStore.getState().restore()
    }
  })

  return <ErrorBoundary>{children}</ErrorBoundary>
}
