export default defineAppConfig({
  pages: [
    'pages/home/index',
    'pages/my-today/index',
    'pages/mailbox/index',
    'pages/us/index',
    'pages/care/index',
    // 非 Tab 页面
    'pages/guide/index',
    'pages/login/index',
    'pages/register/index',
    'pages/pair-code/index',
    'pages/letter-compose/index',
    'pages/letter-detail/index',
    'pages/pickup-compose/index',
    'pages/memo-compose/index',
    'pages/photo-detail/index',
    'pages/anniversary-add/index',
    'pages/wish-add/index',
    'pages/settings/index',
    'pages/course-editor/index',
    'pages/privacy/index',
    'pages/article-detail/index',
  ],
  window: {
    navigationBarTitleText: '两地 Love',
    navigationBarBackgroundColor: '#FFF5F8',
    navigationBarTextStyle: 'black',
    backgroundColor: '#FFF5F8',
  },
  tabBar: {
    custom: true,
    color: '#A88E95',
    selectedColor: '#FF8FAB',
    backgroundColor: '#FFFFFF',
    // custom: true 时由 custom-tab-bar 组件接管渲染（用 emoji 图标），
    // list 只需保留 pagePath/text 供路由使用，无需 iconPath/selectedIconPath
    list: [
      { pagePath: 'pages/home/index', text: '首页' },
      { pagePath: 'pages/my-today/index', text: '我的今天' },
      { pagePath: 'pages/mailbox/index', text: '信箱' },
      { pagePath: 'pages/us/index', text: '我们' },
      { pagePath: 'pages/care/index', text: '关怀' },
    ],
  },
})
