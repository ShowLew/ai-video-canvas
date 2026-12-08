/**
 * 授权页。
 *
 * 这一页要回答四个问题，顺序就是页面的顺序：
 *   1. 我现在是什么状态？（状态格）
 *   2. 还剩多久 / 上次校验是什么时候？（另有到期与校验两格）
 *   3. 我买了哪些功能？（功能开关格 —— 缺一个就明确显示「未开启」，不猜）
 *   4. 怎么换授权码 / 重新校验？
 *
 * 作者注：授权码只显示尾 4 位。整串写在页面上，截个图就漏了。
 *
 * @module dsh-ai-video-canvas/client/LicensePage
 */
import { useEffect, useState, type ReactNode } from 'react'
import type { LicenseView } from '../protocol.ts'
import { FEATURE_KEYS, FEATURE_LABEL } from '../protocol.ts'
import { daysLeft, formatTime } from './api.ts'
import type { Session } from './session.ts'
import type { CopyKey, Translate } from './locales.ts'

/** 状态 → 文案键。 */
const STATE_KEY: Record<LicenseView['state'], CopyKey> = {
  none: 'license.state.none',
  active: 'license.state.active',
  grace: 'license.state.grace',
  expired: 'license.state.expired',
  invalid: 'license.state.invalid',
}

/** 尾四位打码。 */
function maskKey(key: string): string {
  const trimmed = key.trim()
  if (trimmed.length <= 4) return trimmed
  return `${'•'.repeat(Math.min(12, trimmed.length - 4))}${trimmed.slice(-4)}`
}

/** 授权页。 */
export function LicensePage(props: { t: Translate; session: Session }): ReactNode {
  const { t, session } = props
  const license = session.license
  const [key, setKey] = useState('')
  const [busy, setBusy] = useState(false)
  const [showKey, setShowKey] = useState(false)
  const [serverUrl, setServerUrl] = useState('')
  const [serverBusy, setServerBusy] = useState(false)

  // 授权码不在状态文档里下发（它在 license.json 里，只有写入口）。这里只显示用户
  // 本次输入的内容，不假装"读回来过"。
  useEffect(() => { setKey('') }, [license?.state])

  // 服务器地址是能读回来的（它在状态文档里），所以跟着快照同步；用户正在输入时
  // 不覆盖 —— 否则每 1.2s 一次的轮询会把光标中途改掉。
  useEffect(() => { setServerUrl(license?.serverUrl ?? '') }, [license?.serverUrl])

  const left = daysLeft(license?.expiresAt)
  const state = license?.state ?? 'none'

  const save = async (): Promise<void> => {
    if (key.trim() === '') return
    setBusy(true)
    try {
      // 第一次配置时页面只有一张表单：顺手把地址一起提交，省一次往返。
      const typed = serverUrl.trim()
      await session.setLicense(key.trim(), typed === (license?.serverUrl ?? '') ? undefined : typed)
    } finally {
      setBusy(false)
    }
  }

  const saveServer = async (): Promise<void> => {
    setServerBusy(true)
    try {
      await session.setLicenseServer(serverUrl.trim())
    } finally {
      setServerBusy(false)
    }
  }

  return (
    <div className="main">
      <header className="mhead">
        <h1>{t('license.title')}</h1>
        <span className="mhead-sub">{license?.subject ?? ''}</span>
        <span className="mhead-actions">
          <button type="button" className="btn" data-size="sm" onClick={() => { void session.refreshLicense() }}>
            {t('license.refresh')}
          </button>
        </span>
      </header>
      <div className="mbody">
        <div className="license-card">
          <div className="license-cell">
            <span>{t('license.state')}</span>
            <strong style={{
              color: state === 'active'
                ? 'var(--ok)'
                : state === 'grace' ? 'var(--warm)' : state === 'none' ? 'var(--text-dim)' : 'var(--danger)',
            }}>
              {t(STATE_KEY[state])}
            </strong>
          </div>
          <div className="license-cell">
            <span>{t('license.plan')}</span>
            <strong>{license?.plan ?? t('common.none')}</strong>
          </div>
          <div className="license-cell">
            <span>{t('license.expires')}</span>
            <strong>
              {formatTime(license?.expiresAt)}
              {left !== undefined ? <small style={{ fontSize: 11, color: 'var(--text-faint)', marginLeft: 6 }}>剩 {left} 天</small> : null}
            </strong>
          </div>
          <div className="license-cell">
            <span>{t('license.checked')}</span>
            <strong style={{ fontSize: 12 }}>{formatTime(license?.checkedAt)}</strong>
          </div>
          <div className="license-cell">
            <span>{t('license.concurrency')}</span>
            <strong>{license?.maxConcurrent ?? 1}</strong>
          </div>
          <div className="license-cell">
            <span>{t('license.maxShots')}</span>
            <strong>{license?.maxShots ?? 0}</strong>
          </div>
        </div>

        {license !== undefined ? (
          <div className="banner" data-tone={state === 'active' ? 'ok' : state === 'grace' ? 'warm' : state === 'none' ? 'warm' : 'danger'}>
            {license.message}
          </div>
        ) : null}

        <section className="sec">
          <div className="sec-head"><span className="sec-title">{t('license.key')}</span></div>
          <div className="sec-body">
            <p className="note">{t('license.keyHint')}</p>
            <div style={{ display: 'flex', gap: 8 }}>
              <input
                className="input"
                type={showKey ? 'text' : 'password'}
                value={key}
                placeholder="AVC-XXXX-XXXX-XXXX"
                onChange={event => { setKey(event.target.value) }}
                onKeyDown={event => { if (event.key === 'Enter') void save() }}
              />
              <button type="button" className="btn" onClick={() => { setShowKey(value => !value) }}>
                {showKey ? '隐藏' : '显示'}
              </button>
              <button
                type="button"
                className="btn"
                data-tone="primary"
                disabled={busy || key.trim() === ''}
                onClick={() => { void save() }}
              >
                {busy ? t('license.saving') : t('license.save')}
              </button>
              <button
                type="button"
                className="btn"
                data-tone="danger"
                onClick={() => {
                  if (window.confirm('清除授权码？清除后功能会立即停用。')) void session.clearLicense()
                }}
              >
                {t('license.clear')}
              </button>
            </div>
            {key !== '' ? <p className="note">将保存的授权码：{maskKey(key)}</p> : null}
          </div>
        </section>

        <section className="sec">
          <div className="sec-head"><span className="sec-title">{t('license.server')}</span></div>
          <div className="sec-body">
            <p className="note">{t('license.serverHint')}</p>
            <div style={{ display: 'flex', gap: 8 }}>
              <input
                className="input"
                type="url"
                value={serverUrl}
                placeholder="http://127.0.0.1:8787"
                onChange={event => { setServerUrl(event.target.value) }}
                onKeyDown={event => { if (event.key === 'Enter') void saveServer() }}
              />
              <button
                type="button"
                className="btn"
                data-tone="primary"
                disabled={serverBusy || serverUrl.trim() === (license?.serverUrl ?? '')}
                onClick={() => { void saveServer() }}
              >
                {serverBusy ? t('license.saving') : t('common.save')}
              </button>
            </div>
            <p className="note">
              当前生效：<span className="mono">{license?.serverUrl === undefined || license.serverUrl === '' ? '未配置（只校验本地令牌）' : license.serverUrl}</span>
            </p>
          </div>
        </section>

        <section className="sec">
          <div className="sec-head"><span className="sec-title">{t('license.features')}</span></div>
          <div className="sec-body">
            <div className="feature-grid">
              {FEATURE_KEYS.map(feature => {
                const on = license?.features[feature] === true
                return (
                  <div key={feature} className="feature" data-on={on ? 'true' : 'false'}>
                    <i />
                    {FEATURE_LABEL[feature]}
                    <span style={{ marginLeft: 'auto', fontSize: 11, color: 'var(--text-faint)' }}>
                      {on ? '已开启' : '未开启'}
                    </span>
                  </div>
                )
              })}
            </div>
            <p className="note">
              功能开关由授权服务器签发，插件本地只做验签 —— 改本机文件改不出功能。
              到期后进入续费宽限期（并发压到 1，功能照常），宽限期结束才真正停用。
            </p>
          </div>
        </section>

        <section className="sec">
          <div className="sec-head"><span className="sec-title">{t('license.howToGet')}</span></div>
          <div className="sec-body">
            <p className="note">{t('license.howToGetBody')}</p>
          </div>
        </section>
      </div>
    </div>
  )
}
