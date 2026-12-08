/**
 * 页面外壳：三列骨架 + 左侧功能页栏。
 *
 * 骨架照设计稿：`div.app > nav.rail + aside.list + main.main`。
 * 页面的主体（`.list` 与 `.main`）由各页自己给 —— 分镜页的条目栏是镜头，资产页是资产，
 * 队列页是任务；硬塞成一个共用列表反而要写一堆条件分支。
 *
 * @module dsh-ai-video-canvas/client/Shell
 */
import type { ReactNode } from 'react'
import type { CopyKey, Translate } from './locales.ts'
import type { PageId } from './session.ts'
import type { LicenseView } from '../protocol.ts'
import { LicenseBadge } from './LicenseBadge.tsx'

/** 一个功能页。 */
interface NavEntry {
  id: PageId
  labelKey: CopyKey
  icon: ReactNode
  count?: number | undefined
}

/** 图标：16px、单色、跟着 currentColor。 */
const ICONS = {
  storyboard: (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
      <rect x="3" y="5" width="7" height="6" rx="1.4" />
      <rect x="14" y="5" width="7" height="6" rx="1.4" />
      <rect x="3" y="14" width="7" height="5" rx="1.4" />
      <rect x="14" y="14" width="7" height="5" rx="1.4" />
    </svg>
  ),
  assets: (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
      <circle cx="12" cy="8" r="3.2" />
      <path d="M5.5 20c.6-3.4 3.3-5.6 6.5-5.6s5.9 2.2 6.5 5.6" strokeLinecap="round" />
    </svg>
  ),
  queue: (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
      <path d="M4 7h13M4 12h9M4 17h13" strokeLinecap="round" />
      <circle cx="19" cy="12" r="1.6" fill="currentColor" stroke="none" />
    </svg>
  ),
  license: (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
      <rect x="4" y="5" width="16" height="14" rx="2.4" />
      <path d="M8 12l2.4 2.4L16 9.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  ),
} as const

/** 外壳属性。 */
export interface ShellProps {
  t: Translate
  page: PageId
  onPage: (page: PageId) => void
  license: LicenseView | undefined
  version: string
  theme: 'dark' | 'light'
  onToggleTheme: () => void
  projectCount: number
  shotCount: number
  assetCount: number
  queueCount: number
  list: ReactNode
  main: ReactNode
  /** 顶部错误横幅（挂在与 `.app` 同一棵子树里，才能吃到 `.app .banner` 的样式与变量）。 */
  error?: { text: string; onClose: () => void } | undefined
  /** 底部提示条。 */
  flash?: { text: string; tone: 'ok' | 'warm' | 'danger' } | undefined
}

/** 页面外壳。 */
export function Shell(props: ShellProps): ReactNode {
  const { t, page, onPage, license, theme, onToggleTheme } = props
  const nav: NavEntry[] = [
    { id: 'storyboard', labelKey: 'nav.storyboard', icon: ICONS.storyboard, count: props.shotCount },
    { id: 'assets', labelKey: 'nav.assets', icon: ICONS.assets, count: props.assetCount },
    { id: 'queue', labelKey: 'nav.queue', icon: ICONS.queue, count: props.queueCount },
    { id: 'license', labelKey: 'nav.license', icon: ICONS.license },
  ]
  return (
    /*
      根类用插件专属的 .avc-app，不是通用的 .app。

      DSH 把每个插件的样式表都挂在同一个 <head> 里，通用根类 + 后代选择器
      （`.app .rail`，特异性 0,2,0）会压过邻居插件自己的 `.rail`（0,1,0），
      与加载顺序无关。和 dsh-xdpool 同装时，账号池页的三列宽度、标题字号、
      按钮底色就都被这里改掉了。改名之后选择器只命中画布自己的 DOM。
    */
    <div className="avc-app" data-theme={theme}>
      <nav className="rail" aria-label={t('app.name')}>
        <div className="rail-brand">
          <div className="rail-mark" aria-hidden="true">
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7">
              <rect x="3.2" y="6" width="17.6" height="12" rx="2.6" />
              <path d="M10 10.2l4.2 1.8L10 13.8z" fill="currentColor" stroke="none" />
            </svg>
          </div>
          <div className="rail-name">
            <strong>{t('app.name')}</strong>
            <span>v{props.version}</span>
          </div>
        </div>
        <div className="rail-nav">
          {nav.map(entry => (
            <button
              key={entry.id}
              type="button"
              className="rail-item"
              aria-current={entry.id === page ? 'page' : undefined}
              onClick={() => { onPage(entry.id) }}
            >
              {entry.icon}
              <span>{t(entry.labelKey)}</span>
              {entry.count !== undefined && entry.count > 0 ? <em className="rail-count">{entry.count}</em> : null}
            </button>
          ))}
        </div>
        <div className="rail-foot">
          <LicenseBadge t={t} license={license} onOpen={() => { onPage('license') }} />
          <button type="button" className="btn" data-tone="ghost" data-size="sm" onClick={onToggleTheme}>
            {t('common.theme')}
          </button>
        </div>
      </nav>
      {props.list}
      {props.main}
      {/*
        横幅挂在这里，而不是 App 的返回结构里 —— 两条横幅以前是 `.app` 的兄弟节点，
        而全部样式（`.app .banner`、`--surface-2` 等变量）都作用在 `.app` 上，结果
        错误提示退化成没有着色的裸文本：所有写操作的失败反馈实际上是看不见的。
      */}
      {props.error !== undefined ? (
        <div className="banner" data-tone="danger" role="alert" data-overlay="top">
          <span>{props.error.text}</span>
          <button type="button" className="btn" data-size="sm" onClick={props.error.onClose}>
            {t('common.close')}
          </button>
        </div>
      ) : null}
      {props.flash !== undefined ? (
        <div className="banner" data-tone={props.flash.tone} role="status" data-overlay="bottom">
          <span>{props.flash.text}</span>
        </div>
      ) : null}
    </div>
  )
}
