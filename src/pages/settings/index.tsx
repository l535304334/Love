import { useState } from 'react'
import { View, Text, Input, Picker, Image, Button } from '@tarojs/components'
import Taro from '@tarojs/taro'
import { useUserStore } from '../../stores/useUserStore'
import { useTabStore } from '../../stores/useTabStore'
import { saveProfile } from '../../services/api'
import { ok } from '../../services/cloud'
import { CODE } from '../../types/cloud'
import { getTodayString } from '../../utils/date'
import { confirmDialog } from '../../utils/dialog'
import { toastError, toastSuccess } from '../../utils/toast'
import './index.scss'

interface FormState {
  nickname: string
  city: string
  birthday: string
  gender: 'female' | 'male' | ''
  togetherDate: string
}

function initForm(): FormState {
  const store = useUserStore.getState()
  return {
    nickname: store.nickname || '',
    city: store.city || '',
    birthday: store.birthday || '',
    gender: store.gender || '',
    togetherDate: store.togetherDate || '',
  }
}

export default function Settings() {
  const [form, setForm] = useState<FormState>(initForm)
  const [avatar, setAvatar] = useState(() => useUserStore.getState().avatar || '')
  const [focused, setFocused] = useState<'nickname' | 'city' | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [uploadingAvatar, setUploadingAvatar] = useState(false)

  const setField = <K extends keyof FormState>(field: K, value: FormState[K]) =>
    setForm((prev) => ({ ...prev, [field]: value }))

  // ── 头像 ──

  const uploadAvatar = async (tempPath: string) => {
    const userId = useUserStore.getState().userId
    if (!userId) return

    setUploadingAvatar(true)
    try {
      const uploadRes = await Taro.cloud.uploadFile({
        cloudPath: `avatars/${userId}_${Date.now()}.jpg`,
        filePath: tempPath,
      })
      const fileID = uploadRes.fileID

      // 通过 saveProfile 云函数更新头像（admin 权限绕过 _openid 限制）
      const res = await saveProfile({ avatar: fileID })
      if (res.code !== CODE.SUCCESS) throw new Error(res.message || '更新失败')

      useUserStore.getState().setUser({ avatar: fileID })
      useUserStore.getState().persist()
      setAvatar(fileID)
      toastSuccess('头像已更新', 1000)
    } catch (err) {
      console.error('[Settings] 头像上传失败:', err)
      toastError('上传失败')
    } finally {
      setUploadingAvatar(false)
    }
  }

  // 微信头像选择（open-type="chooseAvatar"）
  const handleWxChooseAvatar = (e: { detail: { avatarUrl?: string } }) => {
    if (e.detail.avatarUrl) uploadAvatar(e.detail.avatarUrl)
  }

  // 从相册/相机选择
  const handleChooseAvatar = async () => {
    if (!useUserStore.getState().userId) return toastError('请先登录')
    try {
      const chooseRes = await Taro.chooseMedia({
        count: 1,
        mediaType: ['image'],
        sourceType: ['album', 'camera'],
        sizeType: ['compressed'],
      })
      await uploadAvatar(chooseRes.tempFiles[0].tempFilePath)
    } catch (err) {
      const errMsg = (err as { errMsg?: string }).errMsg || ''
      if (errMsg.includes('cancel')) return
      toastError('上传失败')
    }
  }

  // ── 保存 ──

  const handleSave = async () => {
    const store = useUserStore.getState()
    if (!store.userId) return toastError('请先登录')
    if (submitting) return

    setSubmitting(true)
    const res = await saveProfile({
      nickname: form.nickname.trim(),
      city: form.city.trim(),
      birthday: form.birthday || null,
      gender: form.gender || null,
      togetherDate: form.togetherDate || null,
    })
    setSubmitting(false)

    if (!ok(res)) return toastError(res.message || '保存失败，请重试')

    const data = res.data
    store.setUser({
      nickname: data.nickname,
      city: data.city,
      birthday: data.birthday,
      gender: (data.gender as 'female' | 'male' | null) || null,
    })
    if (data.togetherDate && store.pairId) {
      store.setPairInfo({
        pairId: store.pairId,
        role: store.role!,
        togetherDate: data.togetherDate,
      })
    }
    if (data.partner) {
      store.setPartner(data.partner)
    }
    store.persist()

    toastSuccess('已保存')
    setTimeout(() => Taro.navigateBack(), 1500)
  }

  const handleLogout = async () => {
    const confirmed = await confirmDialog({
      title: '退出登录',
      content: '确定要退出登录吗？退出后需要重新登录。',
    })
    if (!confirmed) return
    useUserStore.getState().logout()
    Taro.redirectTo({ url: '/pages/guide/index' })
  }

  const handleGoAlertCenter = () => {
    useTabStore.getState().setPendingCareView('alerts')
    Taro.switchTab({ url: '/pages/care/index' })
  }

  const maxDate = getTodayString()

  return (
    <View className='settings-page'>
      <View className='settings-header'>
        <Text className='settings-title'>个人设置</Text>
        <Text className='settings-subtitle'>管理你的账户和偏好</Text>
      </View>

      {/* 头像 */}
      <View className='avatar-section'>
        <Button className='avatar-wx-btn' openType='chooseAvatar' onChooseAvatar={handleWxChooseAvatar}>
          <View className='avatar-wrap'>
            {avatar ? (
              <Image className='avatar-img' src={avatar} mode='aspectFill' />
            ) : (
              <Text className='avatar-fallback'>🌸</Text>
            )}
            {uploadingAvatar && <View className='avatar-loading' />}
          </View>
        </Button>
        <View className='avatar-actions'>
          <Text className='avatar-edit-hint'>
            {uploadingAvatar ? '上传中...' : '点击头像使用微信头像'}
          </Text>
          <Text className='avatar-album-link' onClick={handleChooseAvatar}>
            从相册选择
          </Text>
        </View>
      </View>

      {/* 个人信息 */}
      <View className='card settings-card'>
        <View className='form-group'>
          <View className='form-label'>
            <Text>昵称</Text>
          </View>
          <View className={`form-input-wrap ${focused === 'nickname' ? 'focused' : ''}`}>
            <Input
              className='form-input'
              type='nickname'
              placeholder='点击使用微信昵称'
              value={form.nickname}
              maxlength={20}
              onInput={(e) => setField('nickname', e.detail.value)}
              onFocus={() => setFocused('nickname')}
              onBlur={() => setFocused(null)}
            />
          </View>
        </View>

        <View className='form-divider' />

        <View className='form-group'>
          <View className='form-label'>
            <Text>性别</Text>
          </View>
          <View className='gender-selector'>
            <View
              className={`gender-option ${form.gender === 'female' ? 'active' : ''}`}
              onClick={() => setField('gender', 'female')}
            >
              <Text className='gender-icon'>👩</Text>
              <Text className='gender-text'>女生</Text>
            </View>
            <View
              className={`gender-option ${form.gender === 'male' ? 'active' : ''}`}
              onClick={() => setField('gender', 'male')}
            >
              <Text className='gender-icon'>👨</Text>
              <Text className='gender-text'>男生</Text>
            </View>
          </View>
        </View>

        <View className='form-divider' />

        <View className='form-group'>
          <View className='form-label'>
            <Text>生日</Text>
            <Text className='label-optional'>(可选)</Text>
          </View>
          <Picker
            mode='date'
            value={form.birthday}
            end={maxDate}
            onChange={(e) => setField('birthday', e.detail.value)}
          >
            <View className={`form-date-picker ${!form.birthday ? 'placeholder' : ''}`}>
              {form.birthday || '选择日期'}
            </View>
          </Picker>
        </View>

        <View className='form-divider' />

        <View className='form-group'>
          <View className='form-label'>
            <Text>所在城市</Text>
          </View>
          <View className={`form-input-wrap ${focused === 'city' ? 'focused' : ''}`}>
            <Input
              className='form-input'
              placeholder='如：北京 / 上海'
              value={form.city}
              onInput={(e) => setField('city', e.detail.value)}
              onFocus={() => setFocused('city')}
              onBlur={() => setFocused(null)}
            />
          </View>
        </View>
      </View>

      {/* 关系信息 */}
      <View className='card settings-card'>
        <View className='form-group'>
          <View className='form-label'>
            <Text>在一起的日子</Text>
          </View>
          <Picker
            mode='date'
            value={form.togetherDate}
            end={maxDate}
            onChange={(e) => setField('togetherDate', e.detail.value)}
          >
            <View className={`form-date-picker ${!form.togetherDate ? 'placeholder' : ''}`}>
              {form.togetherDate || '选择日期'}
            </View>
          </Picker>
        </View>
      </View>

      {/* 系统设置 */}
      <View className='card settings-card'>
        <View className='settings-link' onClick={handleGoAlertCenter}>
          <Text className='settings-link-icon'>🔔</Text>
          <Text className='settings-link-text'>消息提醒设置</Text>
          <Text className='settings-link-arrow'>›</Text>
        </View>
        <View className='form-divider' />
        <View className='settings-link' onClick={() => Taro.navigateTo({ url: '/pages/privacy/index' })}>
          <Text className='settings-link-icon'>🔒</Text>
          <Text className='settings-link-text'>隐私协议</Text>
          <Text className='settings-link-arrow'>›</Text>
        </View>
      </View>

      {/* 保存按钮 */}
      <View className='save-area'>
        <View className={`save-btn ${submitting ? 'disabled' : ''}`} onClick={handleSave}>
          <Text className='save-btn-text'>{submitting ? '保存中...' : '保存'}</Text>
        </View>
      </View>

      {/* 退出登录 */}
      <View className='logout-area'>
        <View className='logout-btn' onClick={handleLogout}>
          <Text className='logout-btn-text'>退出登录</Text>
        </View>
      </View>
    </View>
  )
}
