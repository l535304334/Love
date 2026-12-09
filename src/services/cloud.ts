import Taro from '@tarojs/taro'
import { CODE, type CloudResult } from '../types/cloud'

/**
 * 云函数调用统一入口
 *
 * - 永不 throw：网络/运行时异常统一映射为 { code: NETWORK_ERROR }，
 *   调用方只需判断 code，无需 try/catch
 * - 返回结构异常（云函数未按约定返回）映射为 SERVER_ERROR
 */
export async function callCloud<T = unknown>(
  name: string,
  data?: Record<string, unknown>,
): Promise<CloudResult<T>> {
  try {
    const res = await Taro.cloud.callFunction({ name, data })
    const result = res.result as CloudResult<T> | undefined
    if (!result || typeof result.code !== 'number') {
      console.error(`[cloud:${name}] 返回结构异常:`, res.result)
      return { code: CODE.SERVER_ERROR, message: '服务返回异常' }
    }
    if (result.code !== CODE.SUCCESS) {
      console.warn(`[cloud:${name}] code=${result.code}: ${result.message}`)
    }
    return result
  } catch (err) {
    console.error(`[cloud:${name}] 调用失败:`, err)
    return { code: CODE.NETWORK_ERROR, message: '网络异常，请稍后重试' }
  }
}

/** 成功且携带 data 的类型守卫：if (ok(res)) 后 res.data 收窄为 T */
export function ok<T>(res: CloudResult<T>): res is CloudResult<T> & { data: T } {
  return res.code === CODE.SUCCESS && res.data !== undefined
}

/** 云数据库句柄（客户端直查走小程序权限规则，仅用于 service 层） */
export function cloudDb() {
  return Taro.cloud.database()
}
