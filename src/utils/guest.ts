import Taro from '@tarojs/taro'
import { useUserStore } from '../stores/useUserStore'

// 检测当前是否为游客模式
export function isGuest(): boolean {
  return useUserStore.getState().isGuest
}

// 检测当前是否已登录（非游客）
export function isLoggedIn(): boolean {
  const state = useUserStore.getState()
  return !!state.userId && !state.isGuest
}

// 写入操作前拦截：游客模式下提示并引导登录
// 返回 true 表示继续执行，false 表示已拦截
export function requireLogin(actionName = '此操作'): boolean {
  const state = useUserStore.getState()
  if (state.isGuest || !state.userId) {
    Taro.showModal({
      title: '需要登录',
      content: `游客模式下无法${actionName}，是否立即登录？`,
      confirmText: '去登录',
      cancelText: '继续浏览',
      confirmColor: '#FF8FAB',
      success: (res) => {
        if (res.confirm) {
          // 退出游客模式并跳转登录页
          useUserStore.getState().exitGuest()
          Taro.navigateTo({ url: '/pages/login/index' })
        }
      },
    })
    return false
  }
  return true
}
