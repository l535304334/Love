import { View, Text } from '@tarojs/components'
import type { PickupItem } from '../types'

interface PickupsTabProps {
  pickups: PickupItem[]
  pickupsLoading: boolean
  onPickupStatusToggle: (item: PickupItem) => void
  onNewPickup: () => void
  onEditPickup: (item: PickupItem) => void
  onDeleteRequest: (collection: string, id: string, label: string) => void
}

export default function PickupsTab({
  pickups,
  pickupsLoading,
  onPickupStatusToggle,
  onNewPickup,
  onEditPickup,
  onDeleteRequest,
}: PickupsTabProps) {
  return (
    <View>
      {pickupsLoading ? (
        <View className='mailbox-empty'>
          <Text className='mailbox-empty-text'>加载中...</Text>
        </View>
      ) : (
        <>
          <View className='pickup-list'>
            {pickups.length === 0 && (
              <View className='mailbox-empty'>
                <View className='mailbox-empty-icon'>📦</View>
                <Text className='mailbox-empty-text'>还没有取件提醒</Text>
                <Text className='mailbox-empty-hint'>帮 TA 取个快递 / 外卖吧</Text>
                <View className='mailbox-empty-btn' onClick={onNewPickup}>
                  <Text className='mailbox-empty-btn-icon'>✎</Text>
                  <Text className='mailbox-empty-btn-text'>新建提醒</Text>
                </View>
              </View>
            )}
            {pickups.map((p) => (
              <View
                key={p._id}
                className='pickup-item'
                onClick={() => onPickupStatusToggle(p)}
                onLongPress={() => onDeleteRequest('pickup_reminders', p._id, '取件提醒')}
              >
                <View className='pickup-info'>
                  <Text className='pickup-type'>{p.type}</Text>
                  {p.address ? <Text className='pickup-address'>📍 {p.address}</Text> : null}
                  {p.pickupTime ? <Text className='pickup-time'>⏰ {p.pickupTime}</Text> : null}
                  <Text className='pickup-desc'>{p.itemContent || p.description}</Text>
                  {p.warmTip ? <Text className='pickup-tip'>💡 {p.warmTip}</Text> : null}
                </View>
                <View className='pickup-actions'>
                  <Text className={`pickup-status ${p.status === 'done' ? 'picked' : ''}`}>
                    {p.status === 'done' ? '已取' : '待取'}
                  </Text>
                  <View className='pickup-edit-btn' onClick={(e) => { e.stopPropagation(); onEditPickup(p) }}>
                    <Text className='pickup-edit-icon'>✎</Text>
                  </View>
                </View>
              </View>
            ))}
          </View>

          <View className='letter-add-btn' onClick={onNewPickup}>
            <Text className='letter-add-icon'>✎</Text>
          </View>
        </>
      )}
    </View>
  )
}
