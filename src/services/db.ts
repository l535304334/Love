/**
 * 客户端云数据库直查层（读多写少的轻量查询）
 *
 * 走小程序数据库权限规则（_openid / 安全规则），与 api.ts 的云函数层互补：
 * 页面禁止直接 Taro.cloud.database() —— 统一从这里调用。
 */
import Taro from '@tarojs/taro'
import type {
  AnniversaryItem,
  CheckinItem,
  CheckinRecord,
  CourseItem,
  MoodRecord,
  NotificationSettings,
  PhotoItem,
  TogetherRecord,
  WishItem,
} from '../types/models'

const db = () => Taro.cloud.database()

/** 我最近两天的心情记录（今天 + 昨天） */
export async function listMyRecentMoods(userId: string): Promise<MoodRecord[]> {
  const yesterday = new Date()
  yesterday.setHours(0, 0, 0, 0)
  yesterday.setDate(yesterday.getDate() - 1)
  const res = await db()
    .collection('moods')
    .where({ userId, createdAt: db().command.gte(yesterday) })
    .orderBy('createdAt', 'desc')
    .limit(20)
    .get()
  return res.data as MoodRecord[]
}

/** 配对的打卡项目列表 */
export async function listCheckinItems(pairId: string): Promise<CheckinItem[]> {
  const res = await db().collection('checkin_items').where({ pairId }).get()
  return res.data as CheckinItem[]
}

/** 配对的打卡记录（可按日期过滤） */
export async function listCheckinRecords(pairId: string, date?: string): Promise<CheckinRecord[]> {
  const where: Record<string, unknown> = { pairId }
  if (date) where.date = date
  const res = await db().collection('checkin_records').where(where).limit(1000).get()
  return res.data as CheckinRecord[]
}

/** 新增打卡项 */
export async function addCheckinItem(
  pairId: string,
  userId: string,
  name: string,
  icon: string,
  type: 'daily' | 'free',
): Promise<void> {
  await db().collection('checkin_items').add({
    data: { pairId, name, icon, type, createdBy: userId },
  })
}

/** 删除打卡项（打卡记录保留） */
export async function removeCheckinItem(itemId: string): Promise<void> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- Taro API: db.doc().remove() 类型定义不完整
  await (db().collection('checkin_items').doc(itemId) as any).remove()
}

/** 新增一条打卡记录，返回新记录 _id */
export async function addCheckinRecord(
  pairId: string,
  userId: string,
  itemId: string,
  date: string,
): Promise<string> {
  const res = await db().collection('checkin_records').add({
    data: { pairId, userId, itemId, date, createdAt: db().serverDate() },
  })
  return (res as { _id: string })._id
}

/** 删除一条打卡记录 */
export async function removeCheckinRecord(recordId: string): Promise<void> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- Taro API: db.doc().remove() 类型定义不完整
  await (db().collection('checkin_records').doc(recordId) as any).remove()
}

/** 配对的纪念日列表（按日期升序） */
export async function listAnniversaries(pairId: string): Promise<AnniversaryItem[]> {
  const res = await db()
    .collection('anniversaries')
    .where({ pairId })
    .orderBy('date', 'asc')
    .limit(50)
    .get()
  return res.data as AnniversaryItem[]
}

/** 配对的愿望清单（按创建时间降序） */
export async function listWishes(pairId: string): Promise<WishItem[]> {
  const res = await db()
    .collection('wishes')
    .where({ pairId })
    .orderBy('createdAt', 'desc')
    .limit(100)
    .get()
  return res.data as WishItem[]
}

/** 配对的相册照片（按创建时间降序） */
export async function listPhotos(pairId: string): Promise<PhotoItem[]> {
  const res = await db()
    .collection('photos')
    .where({ pairId })
    .orderBy('createdAt', 'desc')
    .limit(100)
    .get()
  return res.data as PhotoItem[]
}

/** 配对的一起看/听记录（按创建时间降序） */
export async function listTogetherRecords(pairId: string): Promise<TogetherRecord[]> {
  const res = await db()
    .collection('together_records')
    .where({ pairId })
    .orderBy('createdAt', 'desc')
    .limit(100)
    .get()
  return res.data as TogetherRecord[]
}


/** 查询我发起的、未使用且未过期的配对码（无则返回 null） */
export async function findMyActivePairCode(
  userId: string,
): Promise<{ _id: string; code: string; codeExpireAt: string | number } | null> {
  const res = await db()
    .collection('pairs')
    .where({ userA: userId, codeUsed: false, codeExpireAt: db().command.gt(new Date()) })
    .limit(1)
    .get()
  return (res.data[0] as { _id: string; code: string; codeExpireAt: string | number }) || null
}

/** 我的消息提醒设置（无记录返回 null） */
export async function getNotificationSettings(userId: string): Promise<NotificationSettings | null> {
  const res = await db().collection('notification_settings').where({ userId }).limit(1).get()
  return (res.data[0] as NotificationSettings) || null
}

/** 我的全部课程 */
export async function listMyCourses(userId: string): Promise<(CourseItem & { _id: string })[]> {
  const res = await db().collection('courses').where({ userId }).limit(200).get()
  return res.data as (CourseItem & { _id: string })[]
}

/** 配对双方的全部课程（course-editor 用） */
export async function listPairCourses<T>(pairId: string): Promise<T[]> {
  const res = await db().collection('courses').where({ pairId }).limit(500).get()
  return res.data as T[]
}

/** 新增课程，返回新记录 _id */
export async function addCourse(data: Record<string, unknown>): Promise<string> {
  const res = await db().collection('courses').add({ data: { ...data, createdAt: db().serverDate() } })
  return String((res as { _id: string })._id)
}

/** 更新课程 */
export async function updateCourse(courseId: string, data: Record<string, unknown>): Promise<void> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- Taro API: db.doc().update() 类型定义不完整
  await (db().collection('courses').doc(courseId).update({ data }) as any)
}

/** 删除课程 */
export async function removeCourse(courseId: string): Promise<void> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- Taro API: db.doc().remove() 类型定义不完整
  await (db().collection('courses').doc(courseId) as any).remove()
}

/** 我的节次模板（无则返回 null） */
export async function getScheduleTemplate<T>(userId: string): Promise<T | null> {
  const res = await db().collection('schedule_templates').where({ userId }).limit(1).get()
  return (res.data[0] as T) || null
}

/** 保存节次模板（有 _id 则更新，否则新建） */
export async function upsertScheduleTemplate(
  templateId: string | undefined,
  data: Record<string, unknown>,
): Promise<void> {
  if (templateId) {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any -- Taro API: db.doc().update() 类型定义不完整
    await (db().collection('schedule_templates').doc(templateId).update({ data }) as any)
  } else {
    await db().collection('schedule_templates').add({ data })
  }
}
