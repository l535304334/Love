import Taro from '@tarojs/taro'

/**
 * 马卡龙风格 Toast 工具
 * 统一封装 Taro.showToast，确保全站 Toast 风格一致
 */

export function toastSuccess(title: string, duration: number = 1500): void {
  Taro.showToast({
    title,
    icon: 'success',
    duration,
  })
}

export function toastError(title: string, duration: number = 2000): void {
  Taro.showToast({
    title,
    icon: 'none',
    duration,
  })
}

export function toastLoading(title: string = '加载中...'): void {
  Taro.showLoading({ title, mask: true })
}

export function hideLoading(): void {
  Taro.hideLoading()
}

/**
 * 带 Loading 的异步操作包装器
 * 自动显示/隐藏 Loading，成功显示成功 Toast，失败显示错误 Toast
 */
export async function withLoading<T>(
  fn: () => Promise<T>,
  options: {
    loadingTitle?: string
    successTitle?: string
    errorTitle?: string
    showError?: boolean
  } = {}
): Promise<T | null> {
  const {
    loadingTitle = '处理中...',
    successTitle,
    errorTitle = '操作失败',
    showError = true,
  } = options

  toastLoading(loadingTitle)
  try {
    const result = await fn()
    hideLoading()
    if (successTitle) toastSuccess(successTitle)
    return result
  } catch (err) {
    hideLoading()
    if (showError) toastError(errorTitle)
    console.error('[withLoading] failed:', err)
    return null
  }
}
