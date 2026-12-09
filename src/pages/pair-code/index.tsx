import { useCallback, useEffect, useRef, useState } from 'react'
import { View, Text, Input } from '@tarojs/components'
import Taro, { useLoad, useUnload } from '@tarojs/taro'
import { useUserStore } from '../../stores/useUserStore'
import { generatePairCode, getUserProfile, joinPair } from '../../services/api'
import { findMyActivePairCode } from '../../services/db'
import { ok } from '../../services/cloud'
import { toastError, toastSuccess } from '../../utils/toast'
import './index.scss'

const POLL_INTERVAL = 10000
const EMPTY_DIGITS = ['', '', '', '', '', '']

/** 配对码剩余有效期（模块级定义，避免在渲染路径调用非纯函数） */
function getCodeCountdown(expireAt: number | null): { expired: boolean; text: string } {
  if (!expireAt) return { expired: false, text: '' }
  const diff = expireAt - Date.now()
  if (diff <= 0) return { expired: true, text: '已过期' }
  const hours = Math.floor(diff / (1000 * 60 * 60))
  const mins = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60))
  return { expired: false, text: `${hours}小时${mins}分钟` }
}

export default function PairCode() {
  const [mode, setMode] = useState<'generate' | 'input'>('generate')
  // 生成模式
  const [code, setCode] = useState('')
  const [codeExpireAt, setCodeExpireAt] = useState<number | null>(null)
  const [isGenerating, setIsGenerating] = useState(false)
  // 输入模式
  const [digits, setDigits] = useState<string[]>(EMPTY_DIGITS)
  const [activeInput, setActiveInput] = useState(0)
  // 通用
  const [errorMsg, setErrorMsg] = useState('')
  const [loading, setLoading] = useState(false)
  const [paired, setPaired] = useState(false)

  const pollTimer = useRef<ReturnType<typeof setInterval> | null>(null)
  const polling = useRef(false)

  const stopPolling = useCallback(() => {
    if (pollTimer.current) {
      clearInterval(pollTimer.current)
      pollTimer.current = null
    }
  }, [])

  // 轮询配对状态（生成方等待对方输入配对码）
  const startPolling = useCallback(() => {
    stopPolling()
    pollTimer.current = setInterval(async () => {
      const { userId, pairId } = useUserStore.getState()
      if (!userId || !pairId || polling.current) return
      polling.current = true

      try {
        const res = await getUserProfile()
        if (!ok(res)) return

        const { pair, partner } = res.data
        if (pair?.codeUsed && pair?.userB) {
          // 配对成功
          stopPolling()
          setPaired(true)

          const userStore = useUserStore.getState()
          userStore.setPairInfo({ pairId, role: 'A', togetherDate: pair.togetherDate || '' })
          if (partner) {
            userStore.setPartner({
              partnerId: partner.partnerId || pair.userB,
              partnerNickname: partner.partnerNickname || 'TA',
              partnerCity: partner.partnerCity || '',
              partnerGender: partner.partnerGender || null,
              partnerAvatar: partner.partnerAvatar || '',
            })
          }
          userStore.persist()

          toastSuccess('配对成功！')
          setTimeout(() => Taro.switchTab({ url: '/pages/home/index' }), 1500)
        }
      } catch (err) {
        console.error('[PairCode] 轮询失败:', err)
      } finally {
        polling.current = false
      }
    }, POLL_INTERVAL)
  }, [stopPolling])

  useUnload(stopPolling)
  useEffect(() => stopPolling, [stopPolling])

  // 生成模式：检查是否已有未过期的配对码，有则回显并开始轮询
  const checkExistingPairCode = useCallback(async () => {
    const userId = useUserStore.getState().userId
    if (!userId) return
    try {
      const pair = await findMyActivePairCode(userId)
      if (pair) {
        setCode(String(pair.code))
        // 从服务端 codeExpireAt 读取，避免本地硬编码 24h 与服务端不一致
        setCodeExpireAt(new Date(pair.codeExpireAt).getTime())
        useUserStore.getState().setUser({ pairId: pair._id, role: 'A' })
        useUserStore.getState().persist()
        startPolling()
      }
    } catch (err) {
      console.error('[PairCode] 查询已有配对码失败:', err)
    }
  }, [startPolling])

  useLoad(() => {
    const params = Taro.getCurrentInstance().router?.params || {}
    if (params.mode === 'input') {
      setMode('input')
    } else {
      checkExistingPairCode()
    }
  })

  const switchMode = (next: 'generate' | 'input') => {
    setMode(next)
    setErrorMsg('')
  }

  // ── 生成模式 ──

  const handleGenerate = async () => {
    if (!useUserStore.getState().userId) return toastError('请先登录')
    setIsGenerating(true)
    setErrorMsg('')

    const res = await generatePairCode()
    setIsGenerating(false)
    if (!ok(res)) {
      setErrorMsg(res.message || '生成配对码失败')
      return
    }

    // 写入 Store，使轮询能读取到 pairId（发起方此时未真正配对，不设 isPaired）
    useUserStore.getState().setUser({ pairId: String(res.data.pairId), role: 'A' })
    useUserStore.getState().persist()

    setCode(String(res.data.code))
    setCodeExpireAt(
      res.data.codeExpireAt
        ? new Date(res.data.codeExpireAt).getTime()
        : Date.now() + 24 * 60 * 60 * 1000,
    )
    startPolling()
  }

  // ── 输入模式 ──

  const handleJoin = async (fullCode: string) => {
    if (!useUserStore.getState().userId) return
    setLoading(true)
    setErrorMsg('')

    const res = await joinPair(fullCode)
    setLoading(false)
    if (!ok(res)) {
      setErrorMsg(res.message || '配对失败')
      setDigits(EMPTY_DIGITS)
      setActiveInput(0)
      return
    }

    const userStore = useUserStore.getState()
    userStore.setPairInfo({
      pairId: String(res.data.pairId),
      role: 'B',
      togetherDate: res.data.togetherDate || '',
    })
    userStore.setPartner({
      partnerId: String(res.data.partnerId || ''),
      partnerNickname: res.data.partnerNickname || 'TA',
      partnerCity: res.data.partnerCity || '',
      partnerGender: res.data.partnerGender || null,
      partnerAvatar: res.data.partnerAvatar || '',
    })
    userStore.persist()

    setPaired(true)
    toastSuccess('配对成功！')
    setTimeout(() => Taro.switchTab({ url: '/pages/home/index' }), 1500)
  }

  const handleDigitInput = (idx: number, value: string) => {
    const cleaned = value.replace(/\D/g, '')
    const digit = cleaned.slice(-1)
    const newDigits = [...digits]
    newDigits[idx] = digit
    setDigits(newDigits)
    setErrorMsg('')

    if (digit && idx < 5) setActiveInput(idx + 1)

    const fullCode = newDigits.join('')
    if (fullCode.length === 6) handleJoin(fullCode)
  }

  // ── 渲染 ──

  const renderGenerateMode = () => {
    if (code) {
      const codeDigits = code.split('')
      const countdown = getCodeCountdown(codeExpireAt)

      return (
        <>
          <View className='pair-icon'>🔗</View>
          <Text className='pair-title'>你的配对码</Text>
          <Text className='pair-subtitle'>让对方输入此码来绑定</Text>

          {errorMsg ? (
            <View className='state-message state-message--error'>
              <Text className='state-text'>{errorMsg}</Text>
            </View>
          ) : null}

          <View className='code-display-section'>
            <View className='code-box'>
              {codeDigits.map((d, i) => (
                <View key={i} className='code-digit'>
                  <Text className='code-digit-text'>{d}</Text>
                </View>
              ))}
            </View>

            <Text className={`code-timer ${!codeExpireAt || countdown.expired ? 'code-timer--warning' : ''}`}>
              {countdown.expired ? '已过期' : `有效期剩余 ${countdown.text}`}
            </Text>

            <View className='pulse'>
              <Text className='code-share-hint'>
                {paired ? '配对成功！即将进入首页...' : '等待对方输入配对码...'}
              </Text>
            </View>
          </View>

          {!paired && (
            <View className='mode-switch' onClick={() => switchMode('input')}>
              <Text className='mode-switch-text'>已有对方的配对码？去输入 →</Text>
            </View>
          )}
        </>
      )
    }

    return (
      <>
        <View className='pair-icon'>🔗</View>
        <Text className='pair-title'>配对</Text>
        <Text className='pair-subtitle'>生成专属配对码，让 TA 连接你</Text>

        {errorMsg ? (
          <View className='state-message state-message--error'>
            <Text className='state-text'>{errorMsg}</Text>
          </View>
        ) : null}

        <View className='code-display-section'>
          <View className={`pair-btn ${isGenerating ? 'disabled' : ''}`} onClick={handleGenerate}>
            <Text className='pair-btn-text'>{isGenerating ? '生成中...' : '生成配对码'}</Text>
          </View>
        </View>

        <View className='mode-switch' onClick={() => switchMode('input')}>
          <Text className='mode-switch-text'>已有对方的配对码？去输入 →</Text>
        </View>
      </>
    )
  }

  const renderInputMode = () => (
    <>
      <View className='pair-icon'>🔑</View>
      <Text className='pair-title'>输入配对码</Text>
      <Text className='pair-subtitle'>输入 TA 生成的 6 位数字配对码</Text>

      {errorMsg ? (
        <View className='state-message state-message--error'>
          <Text className='state-text'>{errorMsg}</Text>
        </View>
      ) : null}

      {loading ? (
        <View className='state-message state-message--loading'>
          <View className='spinner-sm' />
          <Text className='state-text'>正在配对...</Text>
        </View>
      ) : null}

      {paired ? (
        <View className='state-message state-message--success'>
          <Text className='state-text'>配对成功！</Text>
        </View>
      ) : null}

      <View className='input-section'>
        <View className='code-input-row'>
          {digits.map((d, i) => (
            <View key={i} className='digit-input-wrap'>
              <Input
                className='digit-input'
                type='number'
                maxlength={1}
                value={d}
                focus={i === activeInput}
                onInput={(e) => handleDigitInput(i, e.detail.value)}
                onConfirm={() => handleDigitInput(i, d)}
              />
            </View>
          ))}
        </View>
      </View>

      {!paired && (
        <View className='mode-switch' onClick={() => switchMode('generate')}>
          <Text className='mode-switch-text'>还没有配对码？去生成 →</Text>
        </View>
      )}
    </>
  )

  return (
    <View className='pair-code-page'>
      {mode === 'generate' ? renderGenerateMode() : renderInputMode()}
    </View>
  )
}
