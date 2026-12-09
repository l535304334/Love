/**
 * 微信云开发环境配置模板
 *
 * 本仓库不包含任何真实云环境配置。使用前请将下面的占位符替换为你自己的：
 * - CLOUD_ENV_ID：微信云开发环境 ID
 * - TEMPLATE_IDS：订阅消息模板 ID
 * - MINI_PROGRAM_APPIDS：需要跳转的第三方小程序 AppID
 *
 * 小程序运行时无 process.env，云环境 ID 直接写在代码中；如有多环境需求，
 * 可通过 config/index.js 的 defineConstants 注入。
 * 密钥（DeepSeek / 和风天气等）只放在云函数环境变量中，不要写入客户端代码。
 */
export const CLOUD_ENV_ID = 'YOUR_CLOUDBASE_ENV_ID'

/**
 * 模板消息 ID（订阅消息模板）
 * 在微信公众平台 → 订阅消息 → 公共模板库中添加后获取
 */
export const TEMPLATE_IDS = {
  NOTE: 'YOUR_TEMPLATE_ID_NOTE',
  LETTER: 'YOUR_TEMPLATE_ID_LETTER',
  PICKUP: 'YOUR_TEMPLATE_ID_PICKUP',
  PERIOD: 'YOUR_TEMPLATE_ID_PERIOD',
  MEMO: 'YOUR_TEMPLATE_ID_MEMO',
}

/**
 * 外部小程序 appId（用于"一起看/听"跳转）
 * 上线前请在微信公众平台 → 设置 → 关联小程序中添加目标小程序，
 * 并替换为对应小程序的 AppID。
 */
export const MINI_PROGRAM_APPIDS = {
  TENCENT_VIDEO: 'YOUR_TENCENT_VIDEO_APP_ID',
  KUGOU_MUSIC: 'YOUR_KUGOU_MUSIC_APP_ID',
}
