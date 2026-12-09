import { useState } from 'react'
import { View, Text, Button, Checkbox, CheckboxGroup } from '@tarojs/components'
import Taro from '@tarojs/taro'
import { useUserStore } from '../../stores/useUserStore'
import { login } from '../../services/api'
import { ok } from '../../services/cloud'
import type { LoginData } from '../../types/cloud'
import { toastError } from '../../utils/toast'
import './index.scss'

/** 微信登录换取云端身份；失败抛出带用户可读 message 的 Error */
async function wxCloudLogin(): Promise<LoginData> {
  const loginResult = await Taro.login()
  if (!loginResult.code) throw new Error('获取登录凭证失败')
  const res = await login(loginResult.code)
  if (!ok(res)) throw new Error(res.message || '登录失败')
  return res.data
}

/** 将登录返回写入 store 并持久化 */
function applyLoginResult(data: LoginData) {
  const store = useUserStore.getState()
  store.setUser({
    userId: data.userId,
    openId: data.openId,
    nickname: data.nickname || '',
    city: data.city || '',
    birthday: data.birthday || null,
    gender: data.gender || null,
    avatar: data.avatar || '',
    togetherDate: data.togetherDate || null,
    role: data.role || null,
    pairId: data.pairId || null,
  })
  Taro.setStorageSync('userId', data.userId)

  if (data.nextMeetDate || data.nextMeetInfo) {
    store.setMeetInfo(data.nextMeetDate || '', data.nextMeetInfo || '')
  }
  if (data.isPaired && data.pairId) {
    store.setPairInfo({
      pairId: data.pairId,
      role: data.role || 'A',
      togetherDate: data.togetherDate || '',
    })
  }
  store.persist()
}

export default function Login() {
  const [loading, setLoading] = useState(false)
  const [errorMsg, setErrorMsg] = useState('')
  const [agreed, setAgreed] = useState(false)

  // 微信一键登录
  const handleLogin = async () => {
    if (!agreed) return toastError('请先阅读并同意协议')
    setLoading(true)
    setErrorMsg('')

    try {
      const data = await wxCloudLogin()
      applyLoginResult(data)

      if (data.isNewUser) {
        Taro.redirectTo({ url: '/pages/register/index' })
      } else if (!data.isPaired) {
        const mode = data.pairId && data.role === 'A' ? 'generate' : 'input'
        Taro.redirectTo({ url: `/pages/pair-code/index?mode=${mode}` })
      } else {
        Taro.switchTab({ url: '/pages/home/index' })
      }
    } catch (err) {
      console.error('[Login] 登录失败:', err)
      setLoading(false)
      setErrorMsg(err instanceof Error ? err.message : '网络不稳定，请重试')
    }
  }

  // 配对码配对：先调起微信登录获取身份，再进入配对流程
  const handlePairCode = async () => {
    if (!agreed) return toastError('请先阅读并同意协议')
    try {
      const data = await wxCloudLogin()
      applyLoginResult(data)
      // 新用户先去注册，已注册用户直接进入配对码输入页
      Taro.redirectTo({ url: data.isNewUser ? '/pages/register/index' : '/pages/pair-code/index?mode=input' })
    } catch (err) {
      console.error('[Login] 配对登录失败:', err)
      toastError(err instanceof Error ? err.message : '网络不稳定，请重试')
    }
  }

  // 游客登录
  const handleGuestLogin = () => {
    useUserStore.getState().guestLogin()
    Taro.switchTab({ url: '/pages/home/index' })
  }

  return (
    <View className='login-page'>
      {/* 品牌区域 */}
      <View className='login-brand'>
        <View className='brand-icon'>💌</View>
        <Text className='brand-title'>两地</Text>
        <Text className='brand-subtitle'>写给远方的你</Text>
      </View>

      {/* 登录选项区域 */}
      <View className='login-actions'>
        {errorMsg ? (
          <View className='login-error'>
            <Text className='error-text'>{errorMsg}</Text>
          </View>
        ) : null}

        {loading ? (
          <View className='login-loading'>
            <View className='loading-spinner' />
            <Text className='loading-text'>正在登录...</Text>
          </View>
        ) : (
          <>
            {/* 主登录按钮：微信一键登录 */}
            <Button
              className={`login-btn primary ${!agreed ? 'disabled' : ''}`}
              disabled={!agreed}
              onClick={handleLogin}
            >
              <Text className='btn-icon'>✿</Text>
              <Text className='btn-text'>微信一键登录</Text>
            </Button>

            {/* 次要选项：配对码配对 */}
            <View className={`login-btn secondary ${!agreed ? 'disabled' : ''}`} onClick={handlePairCode}>
              <Text className='btn-text-secondary'>🔐 配对码配对</Text>
            </View>

            {/* 游客登录 */}
            <View className='guest-entry' onClick={handleGuestLogin}>
              <Text className='guest-entry-text'>先逛逛看 · 游客登录</Text>
            </View>
          </>
        )}

        {/* 隐私协议勾选 */}
        <View className='agreement-row'>
          <CheckboxGroup onChange={(e) => setAgreed(e.detail.value.length > 0)}>
            <Checkbox value='agreed' checked={agreed} color='#FF8FAB' className='agreement-checkbox' />
          </CheckboxGroup>
          <Text className='agreement-text'>
            我已阅读并同意
            <Text
              className='agreement-link'
              onClick={() => Taro.navigateTo({ url: '/pages/privacy/index?tab=agreement' })}
            >
              《用户服务协议》
            </Text>
            和
            <Text
              className='agreement-link'
              onClick={() => Taro.navigateTo({ url: '/pages/privacy/index?tab=privacy' })}
            >
              《隐私政策》
            </Text>
          </Text>
        </View>

        <Text className='login-hint'>游客登录可浏览功能，登录后可保存记录</Text>
      </View>
    </View>
  )
}
