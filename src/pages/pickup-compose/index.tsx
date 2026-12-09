import { useState } from 'react'
import { View, Text, Input, Textarea, Picker, ScrollView } from '@tarojs/components'
import Taro, { useLoad } from '@tarojs/taro'
import { TEMPLATE_IDS } from '../../config/cloud'
import { createPickup, deleteRecord, getRecord } from '../../services/api'
import { ok } from '../../services/cloud'
import { CODE } from '../../types/cloud'
import type { PickupItem } from '../../types/models'
import { getTodayString } from '../../utils/date'
import { confirmDialog } from '../../utils/dialog'
import { toastError, toastSuccess } from '../../utils/toast'
import './index.scss'

interface SavedEntry {
  label: string
  content: string
}

const PICKUP_TYPES = ['外卖', '快递', '其他']
const STORAGE_KEY_ADDRESSES = 'pickup_saved_addresses'
const STORAGE_KEY_ITEMS = 'pickup_saved_items'

/** 常用地址/商品的本地收藏列表（storage 持久化，上限 20 条） */
function useSavedList(storageKey: string) {
  const [list, setList] = useState<SavedEntry[]>(() => {
    try {
      return Taro.getStorageSync(storageKey) || []
    } catch (_e) {
      return []
    }
  })
  const persist = (next: SavedEntry[]) => {
    setList(next)
    Taro.setStorageSync(storageKey, next)
  }
  const add = (entry: SavedEntry) => persist([entry, ...list].slice(0, 20))
  const remove = (entry: SavedEntry) => persist(list.filter((e) => e.content !== entry.content))
  return { list, add, remove }
}

export default function PickupCompose() {
  const [editId, setEditId] = useState<string | null>(null)
  const [type, setType] = useState('外卖')
  const [address, setAddress] = useState('')
  const [pickupDate, setPickupDate] = useState('')
  const [pickupTime, setPickupTime] = useState('12:00')
  const [itemContent, setItemContent] = useState('')
  const [warmTip, setWarmTip] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [deleting, setDeleting] = useState(false)

  const addresses = useSavedList(STORAGE_KEY_ADDRESSES)
  const items = useSavedList(STORAGE_KEY_ITEMS)

  useLoad(async () => {
    const id = Taro.getCurrentInstance().router?.params?.id
    if (!id) return
    const res = await getRecord<PickupItem>('pickup_reminders', id)
    if (!ok(res)) return toastError('加载失败')
    Taro.setNavigationBarTitle({ title: '编辑取件提醒' })
    // 拆分 pickupTime "YYYY-MM-DD HH:mm"
    let date = ''
    let time = '12:00'
    if (res.data.pickupTime) {
      const parts = String(res.data.pickupTime).replace('T', ' ').split(' ')
      date = parts[0] || ''
      if (parts[1]) time = parts[1].slice(0, 5)
    }
    setEditId(id)
    setType(res.data.type || '外卖')
    setAddress(res.data.address || '')
    setPickupDate(date)
    setPickupTime(time)
    setItemContent(res.data.itemContent || '')
    setWarmTip(res.data.warmTip || '')
  })

  // ── 常用地址/商品 ──

  const saveCurrentAddress = () => {
    const content = address.trim()
    if (!content) return toastError('请先填写地址')
    if (addresses.list.some((a) => a.content === content)) return toastError('该地址已保存')

    Taro.showModal({
      title: '保存常用地址',
      content: '给这个地址起个名字？',
      editable: true,
      placeholderText: '如：菜鸟驿站、北门外卖柜',
      success: (res: { confirm: boolean; content?: string }) => {
        if (!res.confirm) return
        const label = (res.content || '').trim() || content.slice(0, 8)
        addresses.add({ label, content })
        toastSuccess('已保存', 800)
      },
      // eslint-disable-next-line @typescript-eslint/no-explicit-any -- Taro API: showModal editable 类型定义不完整
    } as any)
  }

  const saveCurrentItem = () => {
    const content = itemContent.trim()
    if (!content) return toastError('请先填写商品内容')
    if (items.list.some((i) => i.content === content)) return toastError('该商品已保存')
    items.add({ label: content.slice(0, 10), content })
    toastSuccess('已保存', 800)
  }

  const deleteSavedEntry = async (entry: SavedEntry, kind: 'address' | 'item') => {
    const confirmed = await confirmDialog({
      title: kind === 'address' ? '删除常用地址' : '删除常用商品',
      content: `确定删除"${entry.label}"吗？`,
      danger: true,
    })
    if (!confirmed) return
    if (kind === 'address') addresses.remove(entry)
    else items.remove(entry)
  }

  // ── 提交 / 删除 ──

  const handleSubmit = async () => {
    if (!address.trim()) return toastError('请填写取件地址')
    if (!itemContent.trim()) return toastError('请填写商品内容')
    if (submitting) return
    setSubmitting(true)

    // 仅新建时请求订阅消息授权（编辑不重新推送，授权失败静默降级）
    if (!editId) {
      try {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any -- Taro API: requestSubscribeMessage 类型定义不完整
        await Taro.requestSubscribeMessage({ tmplIds: [TEMPLATE_IDS.PICKUP] } as any)
      } catch (_e) { /* 忽略 */ }
    }

    const res = await createPickup({
      pickupId: editId || undefined,
      type,
      address: address.trim(),
      pickupTime: pickupDate ? `${pickupDate} ${pickupTime || '12:00'}` : null,
      itemContent: itemContent.trim(),
      warmTip: warmTip.trim(),
    })
    if (res.code !== CODE.SUCCESS) {
      toastError(res.message || '保存失败')
      setSubmitting(false)
      return
    }
    toastSuccess(editId ? '已更新' : '已发送', 1200)
    setTimeout(() => Taro.navigateBack(), 1200)
  }

  const handleDelete = async () => {
    if (!editId || deleting) return
    const confirmed = await confirmDialog({
      title: '删除取件提醒',
      content: '确定要删除此取件提醒吗？',
      confirmText: '删除',
      danger: true,
    })
    if (!confirmed) return
    setDeleting(true)
    const res = await deleteRecord('pickup_reminders', editId)
    if (res.code !== CODE.SUCCESS) {
      toastError(res.message || '删除失败')
      setDeleting(false)
      return
    }
    toastSuccess('已删除', 1000)
    setTimeout(() => Taro.navigateBack(), 1000)
  }

  const todayStr = getTodayString()

  return (
    <ScrollView className='pickup-compose-page' scrollY>
      {/* 返回按钮 */}
      <View className='compose-back-btn' onClick={() => Taro.navigateBack()}>
        <Text className='compose-back-icon'>←</Text>
      </View>
      <View className='pickup-header'>
        <Text className='pickup-title'>{editId ? '编辑取件提醒' : '新建取件提醒'}</Text>
        <Text className='pickup-subtitle'>让 TA 帮你取个件吧</Text>
      </View>

      {/* 取件类型 */}
      <View className='pickup-card'>
        <View className='pickup-card-label'>
          <Text className='pickup-card-label-text'>取件类型</Text>
        </View>
        <View className='pickup-type-row'>
          {PICKUP_TYPES.map((t) => (
            <View
              key={t}
              className={`pickup-type-chip ${type === t ? 'active' : ''}`}
              onClick={() => setType(t)}
            >
              <Text className='pickup-type-chip-text'>{t}</Text>
            </View>
          ))}
        </View>
      </View>

      {/* 取件地址 */}
      <View className='pickup-card'>
        <View className='pickup-card-label'>
          <Text className='pickup-card-label-text'>取件地址</Text>
          <Text className='pickup-card-required'>*</Text>
          <View className='pickup-card-action' onClick={saveCurrentAddress}>
            <Text className='pickup-card-action-text'>+ 保存为常用</Text>
          </View>
        </View>
        <Input
          className='pickup-input'
          placeholder='如：菜鸟驿站 / 北门外卖柜'
          value={address}
          onInput={(e) => setAddress(e.detail.value)}
          maxlength={60}
        />
        {addresses.list.length > 0 && (
          <View className='pickup-saved-row'>
            <Text className='pickup-saved-label'>常用：</Text>
            <ScrollView scrollX className='pickup-saved-scroll'>
              {addresses.list.map((addr) => (
                <View
                  key={addr.content}
                  className='pickup-saved-chip'
                  onClick={() => setAddress(addr.content)}
                  onLongPress={() => deleteSavedEntry(addr, 'address')}
                >
                  <Text className='pickup-saved-chip-text'>{addr.label}</Text>
                </View>
              ))}
            </ScrollView>
          </View>
        )}
      </View>

      {/* 取件时间 */}
      <View className='pickup-card'>
        <View className='pickup-card-label'>
          <Text className='pickup-card-label-text'>取件时间</Text>
          <Text className='pickup-card-optional'>(可选)</Text>
        </View>
        <View className='pickup-time-row'>
          <Picker mode='date' value={pickupDate} start={todayStr} onChange={(e) => setPickupDate(e.detail.value)}>
            <View className={`pickup-time-picker ${pickupDate ? '' : 'placeholder'}`}>
              {pickupDate || '选择日期'}
            </View>
          </Picker>
          <Picker mode='time' value={pickupTime} onChange={(e) => setPickupTime(e.detail.value)}>
            <View className={`pickup-time-picker ${pickupDate ? '' : 'placeholder'}`}>
              {pickupTime}
            </View>
          </Picker>
        </View>
      </View>

      {/* 商品内容 */}
      <View className='pickup-card'>
        <View className='pickup-card-label'>
          <Text className='pickup-card-label-text'>商品内容</Text>
          <Text className='pickup-card-required'>*</Text>
          <View className='pickup-card-action' onClick={saveCurrentItem}>
            <Text className='pickup-card-action-text'>+ 保存为常用</Text>
          </View>
        </View>
        <Input
          className='pickup-input'
          placeholder='如：黄色包裹 / 麦当劳汉堡套餐'
          value={itemContent}
          onInput={(e) => setItemContent(e.detail.value)}
          maxlength={60}
        />
        {items.list.length > 0 && (
          <View className='pickup-saved-row'>
            <Text className='pickup-saved-label'>常用：</Text>
            <ScrollView scrollX className='pickup-saved-scroll'>
              {items.list.map((item) => (
                <View
                  key={item.content}
                  className='pickup-saved-chip'
                  onClick={() => setItemContent(item.content)}
                  onLongPress={() => deleteSavedEntry(item, 'item')}
                >
                  <Text className='pickup-saved-chip-text'>{item.label}</Text>
                </View>
              ))}
            </ScrollView>
          </View>
        )}
      </View>

      {/* 温馨提示 */}
      <View className='pickup-card'>
        <View className='pickup-card-label'>
          <Text className='pickup-card-label-text'>温馨提示</Text>
          <Text className='pickup-card-optional'>(可选)</Text>
        </View>
        <Textarea
          className='pickup-textarea'
          placeholder='如：取件码 1234 / 注意保鲜 / 谢谢亲爱的～'
          value={warmTip}
          onInput={(e) => setWarmTip(e.detail.value)}
          maxlength={200}
          autoHeight
        />
      </View>

      {/* 提交按钮 */}
      <View className='pickup-submit-area'>
        <View className={`pickup-submit-btn ${submitting ? 'disabled' : ''}`} onClick={handleSubmit}>
          <Text className='pickup-submit-text'>
            {submitting ? '保存中...' : editId ? '更新提醒' : '发送给 TA'}
          </Text>
        </View>
        {editId && (
          <View className={`pickup-delete-btn ${deleting ? 'disabled' : ''}`} onClick={handleDelete}>
            <Text className='pickup-delete-text'>{deleting ? '删除中...' : '删除此提醒'}</Text>
          </View>
        )}
      </View>
    </ScrollView>
  )
}
