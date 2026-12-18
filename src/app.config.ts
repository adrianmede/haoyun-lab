export default {
  pages: [
    'pages/today/index',
    'pages/palm/index',
    'pages/question/index',
    'pages/me/index',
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
      { pagePath: 'pages/today/index', text: '今日' },
      { pagePath: 'pages/palm/index', text: '拍照测' },
      { pagePath: 'pages/question/index', text: '问一事' },
      { pagePath: 'pages/me/index', text: '我的' },
    ],
  },
}
