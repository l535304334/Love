import { Component, type PropsWithChildren, type ReactNode } from 'react'
import { View, Text } from '@tarojs/components'
import Taro from '@tarojs/taro'
import './index.scss'

interface State {
  hasError: boolean
  errorMessage: string
}

export default class ErrorBoundary extends Component<PropsWithChildren, State> {
  state: State = { hasError: false, errorMessage: '' }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, errorMessage: error.message || '未知错误' }
  }

  componentDidCatch(error: Error, info: any) {
    console.error('[ErrorBoundary] 捕获渲染错误:', error, info)
  }

  handleReload = () => {
    this.setState({ hasError: false, errorMessage: '' })
    Taro.reLaunch({ url: '/pages/home/index' }).catch(() => {})
  }

  render(): ReactNode {
    if (this.state.hasError) {
      return (
        <View className='error-boundary'>
          <View className='error-boundary-icon'>🙈</View>
          <Text className='error-boundary-title'>页面开小差了</Text>
          <Text className='error-boundary-desc'>
            很抱歉，页面渲染时遇到了问题。可以尝试重新加载。
          </Text>
          <View className='error-boundary-btn' onClick={this.handleReload}>
            <Text className='error-boundary-btn-text'>重新加载</Text>
          </View>
        </View>
      )
    }
    return this.props.children
  }
}
