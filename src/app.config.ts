export default {
  pages: [
    'pages/today/index',
    'pages/palm/index',
    'pages/question/index',
    'pages/me/index',
    'pages/privacy/index',
  ],
  window: {
    navigationBarTitleText: '好运研究所',
    navigationBarBackgroundColor: '#171127',
    navigationBarTextStyle: 'white',
    backgroundColor: '#0f0b1c',
    backgroundTextStyle: 'light',
  },
  tabBar: {
    color: '#9e96b8',
    selectedColor: '#efc46a',
    backgroundColor: '#171127',
    borderStyle: 'black',
    list: [
      { pagePath: 'pages/today/index', text: '今日', iconPath: 'assets/tab/today.png', selectedIconPath: 'assets/tab/today.png' },
      { pagePath: 'pages/palm/index', text: '拍照测', iconPath: 'assets/tab/palm.png', selectedIconPath: 'assets/tab/palm.png' },
      { pagePath: 'pages/question/index', text: '问一事', iconPath: 'assets/tab/question.png', selectedIconPath: 'assets/tab/question.png' },
      { pagePath: 'pages/me/index', text: '我的', iconPath: 'assets/tab/me.png', selectedIconPath: 'assets/tab/me.png' },
    ],
  },
}
