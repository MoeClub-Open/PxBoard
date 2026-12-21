export function activityLabel(action: string) {
  return (
    {
      'auth.login': '登录面板',
      'auth.external-login': '第三方登录',
      'auth.native-login': '客户端登录',
      'auth.native-approved': '授权客户端登录',
      'account.mfa-enabled': '开启两步验证',
      'account.mfa-disabled': '关闭两步验证',
      'plugin.install': '安装插件',
      'plugin.enable': '启用插件',
      'plugin.disable': '停用插件',
      'plugin.restart': '重启插件',
      'plugin.remove': '卸载插件',
      'source.add': '添加插件源',
      'user.create': '创建用户',
      'user.update': '更新用户',
      'settings.update': '更新系统设置',
      'workspace.mode': '切换使用方式',
      'migration.commit': '提交数据迁移',
    }[action] || action
  )
}
