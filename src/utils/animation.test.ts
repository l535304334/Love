import { describe, test, expect, vi } from 'vitest'

// Mock @tarojs/taro — staggerDelay 是纯函数，但同文件的 haptic/optimisticUpdate 依赖 Taro
vi.mock('@tarojs/taro', () => ({
  default: {
    vibrateShort: vi.fn().mockResolvedValue(undefined),
    showToast: vi.fn(),
  },
}))

import { staggerDelay } from './animation'

describe('staggerDelay', () => {
  test('索引 0 返回 0', () => {
    expect(staggerDelay(0)).toBe(0)
  })

  test('索引 1 返回基础延迟', () => {
    expect(staggerDelay(1)).toBe(60)
  })

  test('索引 5 返回 300（5 * 60）', () => {
    expect(staggerDelay(5)).toBe(300)
  })

  test('超过最大值时返回 max', () => {
    expect(staggerDelay(10, 60, 400)).toBe(400)
  })

  test('负索引返回 0', () => {
    expect(staggerDelay(-3)).toBe(0)
  })

  test('自定义 base 和 max', () => {
    expect(staggerDelay(3, 100, 500)).toBe(300)
    expect(staggerDelay(6, 100, 500)).toBe(500)
  })

  test('base 为 0 时始终返回 0', () => {
    expect(staggerDelay(5, 0, 400)).toBe(0)
  })
})
