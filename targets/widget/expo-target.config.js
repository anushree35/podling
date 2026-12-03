/** @type {import('@bacons/apple-targets/app.plugin').ConfigFunction} */
module.exports = (config) => ({
  type: 'widget',
  name: 'PodlingWidget',
  icon: '../../assets/images/icon.png',
  deploymentTarget: '17.0',
  colors: {
    $widgetBackground: '#FFD3E2',
    $accent: '#E8467C',
    berry: '#E8467C',
    plum: '#3B2140',
    cream: '#FFF6EF',
    butter: '#FFE08A',
    sage: '#3F8F64',
    bodyLight: '#FFE3EC',
    bodyDark: '#FF8FB1',
  },
  // Same App Group as the app (app.json), so the widget can read what the app writes.
  entitlements: {
    'com.apple.security.application-groups': config.ios.entitlements['com.apple.security.application-groups'],
  },
});
