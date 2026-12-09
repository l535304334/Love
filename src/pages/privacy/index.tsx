import { useState } from 'react'
import { View, Text, ScrollView } from '@tarojs/components'
import Taro, { useLoad } from '@tarojs/taro'
import './index.scss'

const AGREEMENT_TEXT = `用户服务协议

最后更新：2026年7月6日

欢迎使用"两地 Love"（以下简称"本服务"）。本协议是您与 本服务 之间就使用本服务所订立的协议。请您仔细阅读本协议全文，如果您不同意本协议的任何内容，请勿使用本服务。

1. 服务内容
  本服务为异地恋大学生提供的日常陪伴工具，主要功能包括：
  - 心情记录与分享
  - 书信与留言往来
  - 打卡与纪念日管理
  - 共享相册与愿望清单
  - 经期健康关怀
  - 定时提醒与推送
  - AI 智能建议与润色

2. 账号注册与使用
  - 您需使用微信授权登录后方可使用本服务的完整功能
  - 您应保证提供的信息真实、准确
  - 您需对自己账号下的所有行为负责
  - 请勿将账号转让、出借给他人使用

3. 用户行为规范
  使用本服务时，您应遵守相关法律法规，不得利用本服务：
  - 发布违法、淫秽、暴力、恐怖内容
  - 侵犯他人知识产权、隐私权等合法权益
  - 传播垃圾信息、骚扰他人
  - 进行其他任何违法违规行为
  如发现违规内容，我们有权立即删除并限制账号使用。

4. 知识产权
  - 本服务的界面设计、代码、图标等知识产权归本服务所有
  - 您在本服务中发布的内容，知识产权归您所有
  - 您授予本服务在提供服务范围内使用、展示您内容的非排他性许可

5. 服务变更与终止
  - 我们可能随时变更、中止或终止部分或全部服务
  - 如您违反本协议，我们有权随时限制或终止您的账号
  - 服务终止后，我们将按隐私政策处理您的个人信息

6. 免责声明
  - 本服务不保证所有功能持续可用、无错误
  - 因不可抗力、系统维护等原因导致服务中断，我们不承担责任
  - 您使用本服务所产生的风险由您自行承担

7. 协议变更
  本协议可能不时更新，更新后的协议将在小程序内公布。继续使用本服务即视为您同意更新后的协议。

8. 联系我们
  如对本协议有任何疑问，请联系邮箱：535304334@qq.com`

const PRIVACY_TEXT = `隐私政策

最后更新：2026年7月6日

欢迎使用"两地 Love"（以下简称"本小程序"）。我们重视您的隐私，本协议说明了我们如何收集、使用和保护您的个人信息。

1. 信息收集
  我们仅收集使用本小程序所必需的信息：
  - 微信昵称和头像：用于在应用中展示您的身份
  - 所在城市：用于天气服务和个性化体验
  - 您主动记录的心情、打卡、书信、留言等内容
  - 经期数据：由女方主动录入，用于周期提醒和健康关怀（男方仅可见状态标签）
  - 课程表与节次模板：用于避开上课时段推送提醒
  - 备忘录与取件提醒：用于定时提醒服务
  - 照片：由您主动上传至相册和愿望清单

2. 信息使用
  收集的信息仅用于：
  - 为您提供天气查询服务
  - 展示您和伴侣的共同记录
  - 经期周期预测与关怀提醒
  - 定时推送（书信送达、备忘录提醒、经期提醒）
  - 优化产品体验

3. 信息存储
  您的数据存储在微信云开发服务器上。我们采用行业标准的安全措施保护您的数据。

4. 信息分享
  我们不会将您的个人信息分享给任何第三方，除非：
  - 获得您的明确同意
  - 法律要求

5. 您的权利
  您可以随时：
  - 查看和修改您的个人信息
  - 删除您的账号和数据
  联系邮箱：535304334@qq.com

6. 未成年人保护
  本服务主要面向成年大学生群体。若您是未成年人，请在监护人指导下使用本服务，并确保已获得监护人同意。

7. 信息安全
  我们采取合理的安全措施保护您的个人信息，包括但不限于：
  - 数据传输加密
  - 数据访问权限控制
  - 定期安全审计
  但请注意，互联网传输并非绝对安全，我们无法保证信息 100% 不被泄露。

8. Cookie 与同类技术
  本小程序不使用 Cookie。我们可能使用微信小程序的本地存储功能缓存您的登录状态和偏好设置。

9. 更新
  本协议可能不时更新，更新后的协议会在小程序内公布。`

type TabKey = 'agreement' | 'privacy'

function renderContent(text: string) {
  return text.split('\n').map((line, index) => {
    const trimmed = line.trim()
    if (!trimmed) {
      return <View key={index} className='privacy-spacer' />
    }
    if (/^\d+\./.test(trimmed)) {
      return (
        <Text key={index} className='privacy-section-title'>
          {trimmed}
        </Text>
      )
    }
    if (trimmed === '用户服务协议' || trimmed === '隐私协议' || trimmed === '隐私政策') {
      return (
        <Text key={index} className='privacy-title'>
          {trimmed}
        </Text>
      )
    }
    if (trimmed.startsWith('最后更新') ) {
      return (
        <Text key={index} className='privacy-update'>
          {trimmed}
        </Text>
      )
    }
    return (
      <Text key={index} className='privacy-text'>
        {trimmed.startsWith('联系邮箱') ? trimmed : line}
      </Text>
    )
  })
}

export default function Privacy() {
  const [activeTab, setActiveTab] = useState<TabKey>('agreement')

  useLoad(() => {
    // 支持从登录页跳转时指定初始 tab
    if (Taro.getCurrentInstance()?.router?.params?.tab === 'privacy') {
      setActiveTab('privacy')
    }
  })

  const text = activeTab === 'agreement' ? AGREEMENT_TEXT : PRIVACY_TEXT

  return (
    <View className='privacy-page'>
      {/* 顶部 Tab 切换 */}
      <View className='privacy-tabs'>
        <View
          className={`privacy-tab ${activeTab === 'agreement' ? 'active' : ''}`}
          onClick={() => setActiveTab('agreement')}
        >
          <Text className='privacy-tab-text'>用户服务协议</Text>
        </View>
        <View
          className={`privacy-tab ${activeTab === 'privacy' ? 'active' : ''}`}
          onClick={() => setActiveTab('privacy')}
        >
          <Text className='privacy-tab-text'>隐私政策</Text>
        </View>
      </View>

      <ScrollView scrollY className='privacy-scroll'>
        <View className='privacy-card'>
          {renderContent(text)}
        </View>
      </ScrollView>
    </View>
  )
}
