import { useState } from 'react'
import { View, Text, Input, Picker, Button, Image } from '@tarojs/components'
import Taro from '@tarojs/taro'
import { useUserStore } from '../../stores/useUserStore'
import { saveProfile } from '../../services/api'
import { CODE } from '../../types/cloud'
import { getTodayString } from '../../utils/date'
import { toastError, toastSuccess } from '../../utils/toast'
import './index.scss'

interface FormState {
  nickname: string
  togetherDate: string
  birthday: string
  city: string
  gender: 'female' | 'male' | ''
}

interface FieldErrors {
  nickname?: string
  togetherDate?: string
  gender?: string
}

const EMPTY_FORM: FormState = { nickname: '', togetherDate: '', birthday: '', city: '', gender: '' }

function validate(form: FormState): FieldErrors {
  const errors: FieldErrors = {}
  if (!form.nickname.trim()) {
    errors.nickname = '请输入你的昵称'
  } else if (form.nickname.trim().length > 20) {
    errors.nickname = '昵称最多20个字'
  }
  if (!form.togetherDate) {
    errors.togetherDate = '请选择你们在一起的日子'
  } else if (new Date(form.togetherDate.replace(/-/g, '/')) > new Date()) {
    errors.togetherDate = '在一起日不能晚于今天'
  }
  if (!form.gender) {
    errors.gender = '请选择性别'
  }
  return errors
}

export default function Register() {
  const [form, setForm] = useState<FormState>(EMPTY_FORM)
  const [avatar, setAvatar] = useState('')
  const [uploadingAvatar, setUploadingAvatar] = useState(false)
  const [focused, setFocused] = useState<'nickname' | 'city' | null>(null)
  const [errors, setErrors] = useState<FieldErrors>({})
  const [submitting, setSubmitting] = useState(false)

  const setField = <K extends keyof FormState>(field: K, value: FormState[K]) =>
    setForm((prev) => ({ ...prev, [field]: value }))

  // 微信头像选择（open-type="chooseAvatar"）
  const handleChooseAvatar = async (e: { detail: { avatarUrl?: string } }) => {
    const tempPath = e.detail.avatarUrl
    const userId = useUserStore.getState().userId
    if (!tempPath || !userId) return

    setUploadingAvatar(true)
    try {
      const uploadRes = await Taro.cloud.uploadFile({
        cloudPath: `avatars/${userId}_${Date.now()}.jpg`,
        filePath: tempPath,
      })
      setAvatar(uploadRes.fileID)
    } catch (err) {
      console.error('[Register] 头像上传失败:', err)
      toastError('头像上传失败')
    } finally {
      setUploadingAvatar(false)
    }
  }

  const handleSubmit = async () => {
    const nextErrors = validate(form)
    setErrors(nextErrors)
    if (Object.keys(nextErrors).length > 0) return

    const userStore = useUserStore.getState()
    if (!userStore.userId) return toastError('请先登录')
    if (submitting) return

    setSubmitting(true)
    // 通过 saveProfile 云函数保存（admin 权限 + 自动同步生日纪念日）
    const res = await saveProfile({
      nickname: form.nickname.trim(),
      togetherDate: form.togetherDate,
      birthday: form.birthday || null,
      city: form.city.trim() || '',
      gender: form.gender || null,
      avatar: avatar || '',
    })
    setSubmitting(false)
    if (res.code !== CODE.SUCCESS) {
      console.error('[Register] 提交失败:', res.message)
      return toastError('提交失败，请重试')
    }

    // 更新本地 Store 并持久化
    userStore.setUser({
      nickname: form.nickname.trim(),
      city: form.city.trim() || '',
      birthday: form.birthday || null,
      gender: form.gender as 'female' | 'male',
      avatar,
    })
    if (form.togetherDate) {
      userStore.setPairInfo({
        pairId: userStore.pairId || '',
        role: userStore.role || 'A',
        togetherDate: form.togetherDate,
      })
    }
    userStore.persist()

    toastSuccess('提交成功')
    setTimeout(() => Taro.redirectTo({ url: '/pages/pair-code/index?mode=generate' }), 1500)
  }

  const maxDate = getTodayString()

  return (
    <View className='register-page'>
      <View className='reg-header'>
        <Text className='reg-title'>填写基本信息</Text>
        <Text className='reg-subtitle'>让 TA 更了解你</Text>
      </View>

      {/* 头像（微信头像快速选择） */}
      <View className='reg-avatar-section'>
        <Button className='reg-avatar-btn' openType='chooseAvatar' onChooseAvatar={handleChooseAvatar}>
          <View className='reg-avatar-wrap'>
            {avatar ? (
              <Image className='reg-avatar-img' src={avatar} mode='aspectFill' />
            ) : (
              <Text className='reg-avatar-fallback'>🌸</Text>
            )}
            {uploadingAvatar && <View className='reg-avatar-loading' />}
          </View>
        </Button>
        <Text className='reg-avatar-hint'>
          {uploadingAvatar ? '上传中...' : '点击使用微信头像'}
        </Text>
      </View>

      {/* 昵称（type="nickname" 支持微信昵称快速填充） */}
      <View className='form-group'>
        <View className='form-label'>
          <Text>昵称</Text>
          <Text className='label-required'>*</Text>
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
        {errors.nickname ? <Text className='form-error'>{errors.nickname}</Text> : null}
      </View>

      {/* 性别 */}
      <View className='form-group'>
        <View className='form-label'>
          <Text>性别</Text>
          <Text className='label-required'>*</Text>
        </View>
        <View className='gender-selector'>
          <View
            className={`gender-option ${form.gender === 'female' ? 'active' : ''}`}
            onClick={() => { setField('gender', 'female'); setErrors((prev) => ({ ...prev, gender: undefined })) }}
          >
            <Text className='gender-icon'>👩</Text>
            <Text className='gender-text'>女生</Text>
          </View>
          <View
            className={`gender-option ${form.gender === 'male' ? 'active' : ''}`}
            onClick={() => { setField('gender', 'male'); setErrors((prev) => ({ ...prev, gender: undefined })) }}
          >
            <Text className='gender-icon'>👨</Text>
            <Text className='gender-text'>男生</Text>
          </View>
        </View>
        {errors.gender ? <Text className='form-error'>{errors.gender}</Text> : null}
      </View>

      {/* 在一起日 */}
      <View className='form-group'>
        <View className='form-label'>
          <Text>在一起的日子</Text>
          <Text className='label-required'>*</Text>
        </View>
        <Picker mode='date' value={form.togetherDate} end={maxDate} onChange={(e) => setField('togetherDate', e.detail.value)}>
          <View className={`form-date-picker ${!form.togetherDate ? 'placeholder' : ''}`}>
            {form.togetherDate || '选择日期'}
          </View>
        </Picker>
        {errors.togetherDate ? <Text className='form-error'>{errors.togetherDate}</Text> : null}
      </View>

      {/* 生日 */}
      <View className='form-group'>
        <View className='form-label'>
          <Text>生日</Text>
          <Text className='label-optional'>(可选)</Text>
        </View>
        <Picker mode='date' value={form.birthday} onChange={(e) => setField('birthday', e.detail.value)}>
          <View className={`form-date-picker ${!form.birthday ? 'placeholder' : ''}`}>
            {form.birthday || '选择生日'}
          </View>
        </Picker>
      </View>

      {/* 城市 */}
      <View className='form-group'>
        <View className='form-label'>
          <Text>所在城市</Text>
          <Text className='label-optional'>(可选)</Text>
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

      {/* 提交 */}
      <View className='submit-area'>
        <View className={`submit-btn ${submitting ? 'disabled' : ''}`} onClick={handleSubmit}>
          <Text className='submit-btn-text'>{submitting ? '提交中...' : '完成'}</Text>
        </View>
      </View>
    </View>
  )
}
