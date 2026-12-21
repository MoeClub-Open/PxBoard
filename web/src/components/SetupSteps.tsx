import { ProgressBar } from '@fluentui/react-components'
export function SetupSteps({ step }: { step: number }) {
  const stages = ['功能安装', '站点信息', '服务配置']
  return (
    <div className="setup-steps">
      <div className="summary-panel-head">
        {stages.map((name, i) => (
          <span
            key={name}
            aria-current={i === step ? 'step' : undefined}
            className={i === step ? '' : 'muted'}
          >
            {i + 1}. {name}
          </span>
        ))}
      </div>
      <ProgressBar aria-label="初始化进度" max={stages.length} value={step + 1} />
    </div>
  )
}
