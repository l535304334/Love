import Taro from '@tarojs/taro'
import { NotificationSettings } from './types'

interface UpsertFieldOptions {
  settings: NotificationSettings | null
  field: string
  value: boolean
  userId: string
  pairId: string
  createData: Partial<NotificationSettings>
}

// 请求订阅消息授权；授权失败静默降级（仍保存开关设置）
export async function requestSubscribeTemplate(tmplId: string): Promise<void> {
  try {
    // Taro requestSubscribeMessage 类型定义不完整，需 as any
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    await Taro.requestSubscribeMessage({ tmplIds: [tmplId] } as any)
  } catch (_e) {
    // 授权失败静默降级，仍保存开关设置
  }
}

// 更新或新建通知设置文档。
// - 已有文档：update 单字段；返回原 settings（不触发 _id 回写）
// - 新建文档：add；返回含新 _id 的 settings（调用方可按需回写）
export async function upsertNotificationField(
  opts: UpsertFieldOptions,
): Promise<NotificationSettings | null> {
  const db = Taro.cloud.database()
  const { settings, field, value, userId, pairId, createData } = opts

  if (settings?._id) {
    await db.collection('notification_settings').doc(settings._id).update({
      data: { [field]: value },
    })
    return settings
  }

  const res = await db.collection('notification_settings').add({
    data: { userId, pairId, ...createData },
  })
  return { ...settings, _id: res._id as string } as NotificationSettings
}
