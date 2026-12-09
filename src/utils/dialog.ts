import Taro from '@tarojs/taro'

const PRIMARY = '#FF8FAB'
const DANGER = '#FF6B8A'

/** Promise 化的确认弹窗，统一品牌确认色 */
export function confirmDialog(opts: {
  title: string
  content: string
  confirmText?: string
  cancelText?: string
  danger?: boolean
}): Promise<boolean> {
  return new Promise((resolve) => {
    Taro.showModal({
      title: opts.title,
      content: opts.content,
      confirmText: opts.confirmText || '确定',
      cancelText: opts.cancelText || '取消',
      confirmColor: opts.danger ? DANGER : PRIMARY,
      success: (res) => resolve(!!res.confirm),
      fail: () => resolve(false),
    })
  })
}
