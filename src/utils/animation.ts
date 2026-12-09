import Taro from '@tarojs/taro'

/**
 * 轻触觉反馈 — 微信小程序 vibrateShort 支持
 */
export function hapticLight(): void {
  Taro.vibrateShort({ type: 'light' }).catch(() => {})
}

export function hapticMedium(): void {
  Taro.vibrateShort({ type: 'medium' }).catch(() => {})
}

export function hapticHeavy(): void {
  Taro.vibrateShort({ type: 'heavy' }).catch(() => {})
}

/**
 * 乐观更新辅助函数
 *
 * 先 apply 更新本地状态，然后发请求；若失败则 rollback 回滚并提示。
 *
 * @param apply   先执行本地状态更新（乐观部分）
 * @param request 异步请求（返回 Promise）
 * @param rollback 失败时的回滚函数
 * @param errorMsg 失败时的提示文案
 * @returns 请求是否成功
 */
export async function optimisticUpdate(
  apply: () => void,
  request: () => Promise<unknown>,
  rollback: () => void,
  errorMsg: string = '操作失败，请重试'
): Promise<boolean> {
  try {
    apply()
    await request()
    return true
  } catch (err) {
    rollback()
    Taro.showToast({ title: errorMsg, icon: 'none' })
    console.error('[optimisticUpdate] failed:', err)
    return false
  }
}

/**
 * 计算错落入场动画的 delay（ms）
 * @param index 元素索引（从 0 开始）
 * @param base  基础延迟（ms），默认 60
 * @param max   最大延迟（ms），默认 400
 */
export function staggerDelay(index: number, base: number = 60, max: number = 400): number {
  return Math.min(Math.max(0, index) * base, max)
}
