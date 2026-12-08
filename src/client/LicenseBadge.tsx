/**
 * 侧栏底部的授权状态条。
 *
 * 它只做一件事：让人在任何页面都能一眼看到「我的授权还活着吗」。所以它显示的是
 * 状态 + 剩余天数，不是授权码，也不能在这里改 —— 点它跳到授权页。
 *
 * 状态用色而不是用词区分（未授权 / 已授权 / 宽限期 / 已过期 / 无效），因为这是一条
 * 常驻的窄条，字多了会挤。
 *
 * @module dsh-ai-video-canvas/client/LicenseBadge
 */
import type { ReactNode } from 'react'
import type { LicenseView } from '../protocol.ts'
import { daysLeft, formatTime } from './api.ts'
import type { CopyKey, Translate } from './locales.ts'

/** 状态 → 文案键。 */
const STATE_KEY: Record<LicenseView['state'], CopyKey> = {
  none: 'license.state.none',
  active: 'license.state.active',
  grace: 'license.state.grace',
  expired: 'license.state.expired',
  invalid: 'license.state.invalid',
}

/** 状态 → 色标。 */
const STATE_TONE: Record<LicenseView['state'], string> = {
  none: 'neutral',
  active: 'ok',
  grace: 'warm',
  expired: 'danger',
  invalid: 'danger',
}

/** 授权状态条。 */
export function LicenseBadge(props: { t: Translate; license: LicenseView | undefined; onOpen: () => void }): ReactNode {
  const { t, license, onOpen } = props
  const state = license?.state ?? 'none'
  const left = daysLeft(license?.expiresAt)
  const detail = license === undefined
    ? ''
    : state === 'active' && left !== undefined
      ? `剩 ${String(left)} 天`
      : state === 'grace'
        ? `宽限 ${String(left ?? 0)} 天`
        : state === 'expired'
          ? formatTime(license.expiresAt)
          : ''
  return (
    <button
      type="button"
      className="row"
      style={{ alignItems: 'center', gap: 8, padding: '7px 9px' }}
      onClick={onOpen}
      title={license?.message ?? ''}
    >
      <span className="row-dot" data-state={STATE_TONE[state] === 'ok' ? 'succeeded' : STATE_TONE[state] === 'danger' ? 'failed' : 'queued'} />
      <span className="row-body">
        <span className="row-title" style={{ fontSize: 12 }}>{t(STATE_KEY[state])}</span>
        {detail === '' ? null : <span className="row-sub">{detail}</span>}
      </span>
    </button>
  )
}
