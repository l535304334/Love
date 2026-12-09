import { describe, it, expect, vi, beforeEach } from 'vitest'

// mock 必须在被测模块导入前声明（vi.mock 会被提升）
const callFunctionMock = vi.fn()
vi.mock('@tarojs/taro', () => ({
  default: {
    cloud: {
      callFunction: (...args: unknown[]) => callFunctionMock(...args),
      database: vi.fn(),
    },
  },
}))

import { callCloud, ok } from './cloud'
import { CODE, type CloudResult } from '../types/cloud'

beforeEach(() => {
  callFunctionMock.mockReset()
})

describe('callCloud（云函数统一入口）', () => {
  it('透传云函数的标准返回结构', async () => {
    callFunctionMock.mockResolvedValue({ result: { code: 0, message: 'ok', data: { id: '1' } } })
    const res = await callCloud<{ id: string }>('login', { code: 'abc' })
    expect(res).toEqual({ code: 0, message: 'ok', data: { id: '1' } })
    expect(callFunctionMock).toHaveBeenCalledWith({ name: 'login', data: { code: 'abc' } })
  })

  it('业务错误码原样返回（不吞错）', async () => {
    callFunctionMock.mockResolvedValue({ result: { code: CODE.NO_PERMISSION, message: '无权限' } })
    const res = await callCloud('manageRecord')
    expect(res.code).toBe(CODE.NO_PERMISSION)
    expect(res.message).toBe('无权限')
  })

  it('网络异常映射为 NETWORK_ERROR 而非 throw', async () => {
    callFunctionMock.mockRejectedValue(new Error('network down'))
    const res = await callCloud('getMailbox')
    expect(res.code).toBe(CODE.NETWORK_ERROR)
    expect(res.message).toContain('网络异常')
  })

  it('云函数返回非约定结构时映射为 SERVER_ERROR', async () => {
    callFunctionMock.mockResolvedValue({ result: 'not-an-object' })
    const res = await callCloud('broken')
    expect(res.code).toBe(CODE.SERVER_ERROR)
  })

  it('result 为 undefined 时映射为 SERVER_ERROR', async () => {
    callFunctionMock.mockResolvedValue({})
    const res = await callCloud('empty')
    expect(res.code).toBe(CODE.SERVER_ERROR)
  })
})

describe('ok（成功携数据类型守卫）', () => {
  it('code=0 且有 data 时为 true', () => {
    const res: CloudResult<{ v: number }> = { code: 0, message: 'ok', data: { v: 1 } }
    expect(ok(res)).toBe(true)
    if (ok(res)) {
      // 类型收窄后可安全取值
      expect(res.data.v).toBe(1)
    }
  })

  it('code=0 但无 data 时为 false', () => {
    expect(ok({ code: 0, message: 'ok' })).toBe(false)
  })

  it('非 0 错误码时为 false（即使带 data）', () => {
    expect(ok({ code: 5000, message: 'err', data: { v: 1 } })).toBe(false)
  })
})
