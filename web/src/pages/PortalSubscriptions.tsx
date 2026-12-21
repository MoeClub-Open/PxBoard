import {
  Badge,
  Button,
  Card,
  Field,
  Input,
  MessageBar,
  MessageBarBody,
  Spinner,
  Switch,
} from '@fluentui/react-components'
import { Copy20Regular, QrCode20Regular, ArrowDownload20Regular } from '@fluentui/react-icons'
import { QRCodeSVG } from 'qrcode.react'
import { CopyText } from '../components/CopyText'
import { useFeedback } from '../components/useFeedback'
import { PanelDialog } from '../components/Feedback'
import { useState } from 'react'
import { ResourceBar } from '../components/ResourceList'
import { Link } from 'react-router-dom'
import { absoluteURL, errorText, rpc, useRpc } from '../api'
import type { Row } from '../api'
import { useSession } from '../context'
import { date } from './portalData'
import { ChallengeNotice, HumanChallenge, useHumanChallenge } from '../components/HumanChallenge'

export function PortalSubscriptions() {
  const { me, pages } = useSession()
  const { notify, prompt } = useFeedback()
  const links = useRpc<Row[]>('subscriptions/links.list', { mine: true })
  const accounts = useRpc<Row[]>('access/accounts.list', { mine: true }, 5)
  const settings = useRpc<Row>('subscriptions/settings.public')
  const [busy, setBusy] = useState(false)
  const [creating, setCreating] = useState(false)
  const [verifying, setVerifying] = useState<Row>()
  const [qr, setQr] = useState<{ label: string; url: string }>()
  const challenge = useHumanChallenge()
  const ownLinks = (links.data || []).filter((row) => row.userId === me.id)
  const account = accounts.data?.find((row) => row.userId === me.id)
  const redeem = pages.has('redeem/redeem')
  const business = me.mode === 'business' && pages.has('commerce/plans')

  async function create(values: Record<string, string>) {
    setBusy(true)
    try {
      await rpc('subscriptions/links.create', {
        name: values.name,
        bindUserAgent: !!values.bindUserAgent,
      })
      setCreating(false)

      links.reload()
      notify('success', '订阅链接已创建')
    } catch (e) {
      notify('error', errorText(e))
    } finally {
      setBusy(false)
    }
  }
  async function action(link: Row, kind: 'rotate' | 'delete') {
    try {
      await rpc(kind === 'rotate' ? 'subscriptions/links.rotate' : 'subscriptions/links.delete', {
        id: link.id,
      })
      links.reload()
      notify('success', kind === 'rotate' ? '订阅链接已重置' : '订阅链接已删除')
    } catch (e) {
      notify('error', errorText(e))
    }
  }
  async function verify() {
    if (!verifying || !challenge.token) return
    setBusy(true)
    try {
      await rpc('subscriptions/links.verify', {
        id: verifying.id,
        challengeToken: challenge.token,
      })
      setVerifying(undefined)
      links.reload()
      notify('success', '验证成功，订阅链接已启用')
    } catch (e) {
      notify('error', errorText(e))
    } finally {
      challenge.reset()
      setBusy(false)
    }
  }
  return (
    <>
      <ResourceBar
        title="我的订阅"
        error={links.error || accounts.error || settings.error}
        refresh={() => {
          links.reload()
          accounts.reload()
          settings.reload()
        }}
        createLabel={account?.effective ? '创建订阅' : undefined}
        onCreate={() => setCreating(true)}
      />
      {account && !account.effective && (
        <MessageBar intent="warning" className="portal-notice">
          <MessageBarBody>当前服务不可用，请先检查到期时间、流量或账户状态</MessageBarBody>
        </MessageBar>
      )}
      {links.loading || accounts.loading ? (
        <div className="page-loading">
          <Spinner />
        </div>
      ) : links.error || accounts.error ? null : ownLinks.length ? (
        ownLinks.map((link) => {
          const url = link.shareUrl ? absoluteURL(String(link.shareUrl)) : ''
          const name = String(link.name || '订阅链接')
          const pending = link.verificationRequired && !link.verified
          return (
            <Card key={link.id} className="section-card">
              <div className="summary-panel-head">
                <div className="row-commands">
                  <span>{name}</span>
                  <span className="muted" style={{ fontWeight: 400, fontSize: 12 }}>
                    {date(link.createdAt)}
                  </span>
                  {link.bindUserAgent && (
                    <Badge color="subtle" appearance="tint">
                      {link.boundClient
                        ? `已绑定 ${link.boundClient}${link.boundMajor ? ` ${link.boundMajor}` : ''}`
                        : '等待客户端绑定'}
                    </Badge>
                  )}
                </div>
                <div className="row-commands">
                  <Button
                    size="small"
                    appearance="subtle"
                    onClick={() =>
                      prompt({
                        title: '重置订阅链接？',
                        content: '旧链接会立即失效，并解除客户端绑定。',
                        accept: '重置',
                        cancel: '取消',
                        run: () => action(link, 'rotate'),
                      })
                    }
                  >
                    重置
                  </Button>
                  <Button
                    size="small"
                    appearance="subtle"
                    className="danger"
                    onClick={() =>
                      prompt({
                        title: '删除订阅链接？',
                        danger: true,
                        content: '该链接会立即失效，已导入的客户端需要改用其他链接。',
                        accept: '删除',
                        cancel: '取消',
                        run: () => action(link, 'delete'),
                      })
                    }
                  >
                    删除
                  </Button>
                </div>
              </div>
              {pending ? (
                <div className="row-commands">
                  <span>完成验证后获取链接</span>
                  <Button
                    appearance="primary"
                    size="small"
                    onClick={() => {
                      challenge.reset()
                      setVerifying(link)
                    }}
                  >
                    验证
                  </Button>
                </div>
              ) : url ? (
                <div className="row-commands">
                  <div className="paired-fields" style={{ flex: '1 1 280px' }}>
                    <Input readOnly value={url} aria-label={`${name}地址`} />
                    <Button
                      icon={<Copy20Regular />}
                      onClick={() =>
                        void navigator.clipboard
                          .writeText(url)
                          .then(() => notify('success', '订阅链接已复制'))
                          .catch(() => notify('error', '复制失败，请选中链接手动复制'))
                      }
                    >
                      复制链接
                    </Button>
                  </div>
                  <Button icon={<QrCode20Regular />} onClick={() => setQr({ label: name, url })}>
                    二维码
                  </Button>
                  {!link.bindUserAgent && settings.data && !settings.data.hideFromBrowsers && (
                    <Button
                      as="a"
                      icon={<ArrowDownload20Regular />}
                      href={url}
                      target="_blank"
                      rel="noreferrer"
                    >
                      下载配置
                    </Button>
                  )}
                </div>
              ) : null}
            </Card>
          )
        })
      ) : (
        <div className="surface-empty">
          <p>{account?.effective ? '尚未创建订阅链接' : '开通服务后即可获取订阅'}</p>
          {!account?.effective && account?.status !== 'suspended' && business && (
            <Link to="/user/plans">
              <Button appearance="primary">选购套餐</Button>
            </Link>
          )}
          {!account?.effective && account?.status !== 'suspended' && !business && redeem && (
            <Link to="/user/redeem">
              <Button appearance="primary">兑换码</Button>
            </Link>
          )}
        </div>
      )}
      {creating && (
        <PanelDialog
          title="创建订阅"
          close={() => setCreating(false)}
          submit={create}
          busy={busy}
          accept="创建"
          cancel="取消"
        >
          <Field label="名称">
            <Input name="name" placeholder="例如手机或电脑" />
          </Field>
          <Switch name="bindUserAgent" value="yes" label="绑定首次使用的客户端" />
        </PanelDialog>
      )}
      {verifying && (
        <PanelDialog
          title="验证订阅"
          close={() => {
            setVerifying(undefined)
            challenge.reset()
          }}
          submit={verify}
          busy={busy}
          disabled={!challenge.token || !!challenge.error}
          accept="验证并启用"
          cancel="取消"
        >
          <ChallengeNotice loading={challenge.loading} error={challenge.error} />
          {!challenge.loading && !challenge.error && !challenge.policy?.enabled && (
            <MessageBar intent="error">
              <MessageBarBody>人机验证暂不可用，请联系管理员</MessageBarBody>
            </MessageBar>
          )}
          {challenge.policy?.enabled && (
            <HumanChallenge
              policy={challenge.policy}
              generation={challenge.generation}
              onToken={challenge.setToken}
              onError={challenge.setError}
            />
          )}
        </PanelDialog>
      )}
      {qr && (
        <PanelDialog title={qr.label} close={() => setQr(undefined)}>
          <div className="portal-qr">
            {qr && (
              <>
                <QRCodeSVG marginSize={4} value={qr.url} size={232} />
                <CopyText value={qr.url} />
              </>
            )}
          </div>
        </PanelDialog>
      )}
    </>
  )
}
