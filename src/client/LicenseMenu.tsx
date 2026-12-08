/**
 * 标题右侧的授权下拉。
 *
 * 授权以前是一整页（左侧第四个 tab）。它不是一个「工作区」，而是一个偶尔要改一次的状态：
 * 大部分时间用户只需要知道「还有几天」，少数时候才要贴一枚新码 —— 为后者单独占一个
 * 页签，等于把一个低频动作提到和「分镜」同级。现在收成标题后面的一个胶囊：
 *
 *   [● 已授权 · 剩 87 天  ▾]
 *
 * 点开才展开面板：方案与各个功能位、到期与上次校验、换码、重新校验、清除。
 * 收起时不占版面，状态仍然一眼可见（胶囊的颜色就是状态）。
 *
 * 授权码只显示尾四位。整串铺在页面上，截个图就漏了。
 *
 * @module dsh-ai-video-canvas/client/LicenseMenu
 */
import { useEffect, useRef, useState, type ReactNode } from 'react'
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

/** 状态 → 胶囊色调（`data-tone` 上生效）。 */
const STATE_TONE: Record<LicenseView['state'], 'ok' | 'warm' | 'danger' | 'neutral'> = {
  none: 'neutral',
  active: 'ok',
  grace: 'warm',
  expired: 'danger',
  invalid: 'danger',
}

/** 尾四位打码。 */
function maskKey(key: string): string {
  const trimmed = key.trim()
  if (trimmed.length <= 4) return trimmed
  return `${'•'.repeat(Math.min(12, trimmed.length - 4))}${trimmed.slice(-4)}`
}

/** 胶囊上那一小行字：状态 + 还剩多久。 */
function summaryOf(t: Translate, license: LicenseView | undefined): string {
  const state = license?.state ?? 'none'
  if (state === 'grace') {
    // 宽限期不能用 expiresAt 算：进入 grace 时 exp 已经在过去，算出来永远是 0 或负数。
    // 真正的终点是服务器下发的 graceEndsAt（= exp + 宽限天数）。
    const grace = daysLeft(license?.graceEndsAt)
    return grace === undefined
      ? t('license.state.grace')
      : `${t('license.state.grace')} · ${String(Math.max(0, grace))} 天`
  }
  const left = daysLeft(license?.expiresAt)
  if (state === 'active' && left !== undefined) return `${t('license.state.active')} · 剩 ${String(left)} 天`
  return t(STATE_KEY[state])
}

/** 授权下拉。 */
export function LicenseMenu(props: { t: Translate; session: Session }): ReactNode {
  const { t, session } = props
  const license = session.license
  const [open, setOpen] = useState(false)
  const [key, setKey] = useState('')
  const [busy, setBusy] = useState(false)
  const [showKey, setShowKey] = useState(false)
  const [serverUrl, setServerUrl] = useState('')
  const [serverBusy, setServerBusy] = useState(false)
  const [showServer, setShowServer] = useState(false)
  const wrapRef = useRef<HTMLDivElement | null>(null)

  // 页面里那些「未授权」提示按钮走 session.openLicense()，这里负责把它变成本面板展开。
  useEffect(() => session.onOpenLicense(() => { setOpen(true) }), [session])

  const state = license?.state ?? 'none'
  const left = daysLeft(license?.expiresAt)

  // 服务器地址是能读回来的（它在状态文档里），跟着快照同步；用户正在输入时不覆盖 ——
  // 否则每 1.2s 一次的轮询会把光标中途改掉，只在面板打开时同步一次。
  useEffect(() => {
    if (open) setServerUrl(license?.serverUrl ?? '')
  }, [open, license?.serverUrl])

  // 授权码不在状态文档里下发（它在 license.json 里，只有写入口）。收起面板时清掉输入，
  // 下次打开不残留。
  useEffect(() => {
    if (!open) {
      setKey('')
      setShowKey(false)
    }
  }, [open])

  // 点外面 / 按 Esc 收起。不做这一条的话，面板会一直挂在标题下方挡内容。
  useEffect(() => {
    if (!open) return undefined
    const onPointerDown = (event: MouseEvent): void => {
      if (wrapRef.current !== null && !wrapRef.current.contains(event.target as Node)) setOpen(false)
    }
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('mousedown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [open])

  const saveServer = async (): Promise<void> => {
    setServerBusy(true)
    try {
      await session.setLicenseServer(serverUrl.trim())
    } finally {
      setServerBusy(false)
    }
  }

  const save = async (): Promise<void> => {
    if (key.trim() === '') return
    setBusy(true)
    try {
      await session.setLicense(key.trim())
      /*
        只有真的生效了才清空输入。`setLicense` 内部把异常吞成一次错误横幅，不会抛，
        所以这里必须回读状态判断 —— 无条件清空的话，粘错一枚码（最常见的情况）会把
        用户刚粘的东西抹掉，逼他去别处再复制一遍。
      */
      const applied = session.license
      if (applied !== undefined && applied.state !== 'invalid' && applied.state !== 'none') setKey('')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="lic-menu" ref={wrapRef}>
      <button
        type="button"
        className="lic-pill"
        data-tone={STATE_TONE[state]}
        aria-expanded={open}
        aria-haspopup="dialog"
        onClick={() => { setOpen(value => !value) }}
        title={license?.message ?? ''}
      >
        <i className="lic-dot" aria-hidden="true" />
        <span>{summaryOf(t, license)}</span>
        <svg className="lic-caret" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
          <path d="M7 10l5 5 5-5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>

      {open ? (
        <div className="lic-pop" role="dialog" aria-label={t('license.title')}>
          <div className="lic-pop-head">
            <span className="sec-title">{t('license.title')}</span>
            <span className="lic-sub">{license?.subject ?? ''}</span>
            <button
              type="button"
              className="btn"
              data-tone="ghost"
              data-size="sm"
              onClick={() => { void session.refreshLicense() }}
            >
              {t('license.refresh')}
            </button>
          </div>

          <div className="lic-facts">
            <div>
              <span>{t('license.plan')}</span>
              <strong>{license?.plan ?? t('common.none')}</strong>
            </div>
            <div>
              <span>{t('license.expires')}</span>
              <strong>
                {formatTime(license?.expiresAt)}
                {left !== undefined ? <small>剩 {left} 天</small> : null}
                {state === 'grace' && license?.graceEndsAt !== undefined ? (
                  <small>宽限至 {formatTime(license.graceEndsAt)}</small>
                ) : null}
              </strong>
            </div>
            <div>
              <span>{t('license.checked')}</span>
              <strong>{formatTime(license?.checkedAt)}</strong>
            </div>
            <div>
              <span>{t('license.concurrency')}</span>
              <strong>{license?.maxConcurrent ?? 1}</strong>
            </div>
            <div>
              <span>{t('license.maxShots')}</span>
              <strong>{license?.maxShots ?? 0}</strong>
            </div>
          </div>

          {license !== undefined ? (
            <p className="note" data-tone={STATE_TONE[state] === 'ok' ? 'ok' : STATE_TONE[state] === 'danger' ? 'danger' : 'warm'}>
              {license.message}
            </p>
          ) : null}

          <div className="lic-form">
            <input
              className="input"
              type={showKey ? 'text' : 'password'}
              value={key}
              placeholder="AVC-XXXX-XXXX-XXXX"
              aria-label={t('license.key')}
              onChange={event => { setKey(event.target.value) }}
              onKeyDown={event => { if (event.key === 'Enter') void save() }}
            />
            <button type="button" className="btn" data-size="sm" onClick={() => { setShowKey(value => !value) }}>
              {showKey ? t('common.hide') : t('common.show')}
            </button>
            <button
              type="button"
              className="btn"
              data-tone="primary"
              data-size="sm"
              disabled={busy || key.trim() === ''}
              onClick={() => { void save() }}
            >
              {busy ? t('license.saving') : t('license.save')}
            </button>
          </div>
          {key !== '' ? <p className="note">将保存的授权码：{maskKey(key)}</p> : null}

          <div className="feature-grid">
            {FEATURE_KEYS.map(feature => {
              const on = license?.features[feature] === true
              return (
                <div key={feature} className="feature" data-on={on ? 'true' : 'false'}>
                  <i />
                  {FEATURE_LABEL[feature]}
                  <span>{on ? t('common.on') : t('common.off')}</span>
                </div>
              )
            })}
          </div>

          <p className="note">{t('license.howToGetBody')}</p>

          {/*
            换授权服务器是管理员动作（自建后端 / 换发行方），一般用户永远用不到，
            所以默认折叠成一行，避免把「贴授权码」这件主操作淹没在次要输入里。
          */}
          <div className="lic-server">
            <button
              type="button"
              className="lic-more"
              aria-expanded={showServer}
              onClick={() => { setShowServer(value => !value) }}
            >
              {t('license.server')}
              <span className="mono lic-server-now">
                {license?.serverUrl === undefined || license.serverUrl === '' ? t('license.serverUnset') : license.serverUrl}
              </span>
            </button>
            {showServer ? (
              <>
                <div className="lic-form">
                  <input
                    className="input"
                    type="url"
                    value={serverUrl}
                    placeholder="https://license.example.com"
                    aria-label={t('license.server')}
                    onChange={event => { setServerUrl(event.target.value) }}
                    onKeyDown={event => { if (event.key === 'Enter') void saveServer() }}
                  />
                  <button
                    type="button"
                    className="btn"
                    data-size="sm"
                    disabled={serverBusy || serverUrl.trim() === (license?.serverUrl ?? '')}
                    onClick={() => { void saveServer() }}
                  >
                    {serverBusy ? t('license.saving') : t('common.save')}
                  </button>
                </div>
                <p className="note">{t('license.serverHint')}</p>
              </>
            ) : null}
          </div>

          {state === 'none' ? null : (
            <button
              type="button"
              className="btn"
              data-tone="danger"
              data-size="sm"
              onClick={() => {
                if (window.confirm('清除授权码？清除后功能会立即停用。')) {
                  void session.clearLicense()
                  setOpen(false)
                }
              }}
            >
              {t('license.clear')}
            </button>
          )}
        </div>
      ) : null}
    </div>
  )
}
