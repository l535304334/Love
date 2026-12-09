import { View, Text, Picker, Textarea } from '@tarojs/components'
import PeriodCalendar from '../../../components/PeriodCalendar/index'
import { useUserStore } from '../../../stores/useUserStore'
import { PeriodRecord, PeriodStatus } from '../types'
import { formatDateCN } from '../utils'

interface PeriodViewProps {
  periodStatus: PeriodStatus | null
  startDate: string
  endDate: string
  symptoms: string
  latestPeriod: PeriodRecord | null
  periodRecords: PeriodRecord[]
  cycleLength: number
  periodLength: number
  savingPeriod: boolean
  onStartDateChange: (value: string) => void
  onEndDateChange: (value: string) => void
  onSymptomsChange: (value: string) => void
  onSavePeriod: () => void
  onCycleChange: (cycle: number) => void
  onPeriodLengthChange: (len: number) => void
  onSelectRange: (start: string, end: string) => void
  onOpenNoteModal: () => void
  onDeletePeriod: (recordId: string) => void
  onEditPeriod: (record: PeriodRecord) => void
}

// 经期管理视图：女方显示日历 + 编辑表单；男方只读 + 关怀备注入口
export default function PeriodView(props: PeriodViewProps) {
  const {
    periodStatus, startDate, endDate, symptoms, latestPeriod, periodRecords,
    cycleLength, periodLength, savingPeriod,
    onStartDateChange, onEndDateChange, onSymptomsChange, onSavePeriod,
    onCycleChange, onPeriodLengthChange, onSelectRange, onOpenNoteModal,
    onDeletePeriod, onEditPeriod,
  } = props

  const { userId } = useUserStore.getState()
  // 经期记录者即为女方；无记录时默认女方视图（允许首次录入）
  // 注：role='A'/'B' 表示发起方/加入方，与性别无关
  const isWoman = periodRecords.length === 0 || periodRecords[0].userId === userId

  // 状态标签
  const statusTag = periodStatus ? (
    <View className='period-status-tag'>
      <Text className='period-status-text'>{periodStatus.text}</Text>
    </View>
  ) : (
    <View className='period-status-tag period-status-tag--empty'>
      <Text className='period-status-text'>暂无经期记录</Text>
    </View>
  )

  if (isWoman) {
    // ——— 女方视图：日历 + 编辑 ———
    return (
      <View className='care-section'>
        <View className='section-header'>
          <Text className='section-title'>经期日历</Text>
          {periodStatus && (
            <Text className='section-subtitle'>{periodStatus.text}</Text>
          )}
        </View>

        {statusTag}

        {/* 日历视图 */}
        <PeriodCalendar
          records={periodRecords}
          cycleLength={cycleLength}
          periodLength={periodLength}
          onCycleChange={onCycleChange}
          onPeriodLengthChange={onPeriodLengthChange}
          onSelectRange={onSelectRange}
        />

        {/* 手动编辑表单 */}
        <View className='period-form'>
          <View className='period-form-title'>
            <Text className='period-form-title-icon'>✏️</Text>
            <Text className='period-form-title-text'>{latestPeriod ? '编辑本次经期' : '手动记录'}</Text>
          </View>
          <View className='period-field'>
            <Text className='period-label'>开始日期</Text>
            <Picker
              mode='date'
              value={startDate}
              onChange={(e) => onStartDateChange(e.detail.value)}
            >
              <View className='period-date-btn'>
                <Text className={`period-date-text ${!startDate ? 'placeholder' : ''}`}>
                  {startDate || '选择开始日期'}
                </Text>
              </View>
            </Picker>
          </View>

          <View className='period-field'>
            <Text className='period-label'>结束日期</Text>
            <Picker
              mode='date'
              value={endDate}
              onChange={(e) => onEndDateChange(e.detail.value)}
            >
              <View className='period-date-btn'>
                <Text className={`period-date-text ${!endDate ? 'placeholder' : ''}`}>
                  {endDate || '选择结束日期'}
                </Text>
              </View>
            </Picker>
          </View>

          <View className='period-field'>
            <Text className='period-label'>症状备注（可选）</Text>
            <Textarea
              className='period-textarea'
              placeholder='如：轻微腹痛、疲惫...'
              value={symptoms}
              onInput={(e) => onSymptomsChange(e.detail.value)}
              maxlength={200}
            />
          </View>

          <View
            className={`period-save-btn ${savingPeriod ? 'saving' : ''}`}
            onClick={onSavePeriod}
          >
            <Text className='period-save-text'>
              {savingPeriod ? '保存中...' : '保存周期'}
            </Text>
          </View>
        </View>

        {/* 最近记录列表 */}
        {periodRecords.length > 0 && (
          <View className='period-history'>
            <Text className='period-history-title'>最近记录</Text>
            {periodRecords.slice(0, 5).map((record) => (
              <View key={record._id} className='period-history-item'>
                <View className='period-history-content'>
                  <Text className='period-history-dates'>
                    {formatDateCN(record.startDate)} - {formatDateCN(record.endDate)}
                  </Text>
                  {record.symptoms && (
                    <Text className='period-history-symptoms'>{record.symptoms}</Text>
                  )}
                </View>
                <View className='period-history-actions'>
                  <View
                    className='period-history-btn period-history-edit'
                    onClick={() => onEditPeriod(record)}
                  >
                    <Text className='period-history-btn-text'>编辑</Text>
                  </View>
                  <View
                    className='period-history-btn period-history-delete'
                    onClick={() => onDeletePeriod(record._id)}
                  >
                    <Text className='period-history-btn-text'>删除</Text>
                  </View>
                </View>
              </View>
            ))}
          </View>
        )}
      </View>
    )
  }

  // ——— 男方视图：只读 + 备注 ———
  // spec: 他只能看状态标签，不能看完整历史和具体日期
  return (
    <View className='care-section'>
      <View className='section-header'>
        <Text className='section-title'>她的经期</Text>
        {periodStatus && (
          <Text className='section-subtitle'>{periodStatus.text}</Text>
        )}
      </View>

      {statusTag}

      {/* 仅显示男方自己添加过的关怀备注，不显示具体日期和症状 */}
      {latestPeriod && latestPeriod.notes && (
        <View className='period-summary-card period-summary-notes'>
          <View className='period-summary-row'>
            <Text className='period-summary-label'>你的备注</Text>
            <Text className='period-summary-value period-summary-note-text'>
              {latestPeriod.notes}
            </Text>
          </View>
        </View>
      )}

      <View className='period-note-btn' onClick={onOpenNoteModal}>
        <Text className='period-note-btn-text'>+ 添加关怀备注</Text>
      </View>

      <Text className='period-tip'>修改周期日期需要她确认</Text>
    </View>
  )
}
