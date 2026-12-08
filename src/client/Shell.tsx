/**
 * 页面外壳：顶部一条工具条 + 下方内容。
 *
 * 布局只在两个方向里选一个：以前是左侧功能页栏 + 条目栏 + 内容列的三列。问题在于
 * 「分镜 / 资产 / 生成队列」只有三项，占掉 208px 的整列竖排之后，横向留给内容的空间
 * 变窄，而用户真正在看的（镜头卡、时间轴）恰恰是横向的东西。收成一行 tab 之后，
 * 页面变成「一条工具条 + 一块内容」，纵向也还给内容 50 多像素。
 *
 * 工具条分三段：
 *   [品牌 + 授权胶囊]      [分镜 · 资产 · 生成队列]        [版本 · 配色]
 *
 * 授权不再是一个页签 —— 它是一个偶尔改一次的状态，收在标题后面的胶囊里（LicenseMenu），
 * 点开才展开。
 *
 * @module dsh-ai-video-canvas/client/Shell
 */
import type { ReactNode } from 'react'
import type { CopyKey, Translate } from './locales.ts'
import type { PageId } from './session.ts'
import { LicenseMenu } from './LicenseMenu.tsx'
import { ProjectMenu } from './ProjectMenu.tsx'

/** 一个页签。 */
interface NavEntry {
  id: PageId
  labelKey: CopyKey
  icon: ReactNode
  count?: number | undefined
}

/** 图标：15px、单色、跟着 currentColor。 */
const ICONS = {
  storyboard: (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
      <rect x="3" y="5" width="7" height="6" rx="1.4" />
      <rect x="14" y="5" width="7" height="6" rx="1.4" />
      <rect x="3" y="14" width="7" height="5" rx="1.4" />
      <rect x="14" y="14" width="7" height="5" rx="1.4" />
    </svg>
  ),
  assets: (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
      <circle cx="12" cy="8" r="3.2" />
      <path d="M5.5 20c.6-3.4 3.3-5.6 6.5-5.6s5.9 2.2 6.5 5.6" strokeLinecap="round" />
    </svg>
  ),
  queue: (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
      <path d="M4 7h13M4 12h9M4 17h13" strokeLinecap="round" />
      <circle cx="19" cy="12" r="1.6" fill="currentColor" stroke="none" />
    </svg>
  ),
} as const

/** 外壳属性。 */
export interface ShellProps {
  t: Translate
  page: PageId
  onPage: (page: PageId) => void
  session: Parameters<typeof LicenseMenu>[0]['session']
  version: string
  theme: 'dark' | 'light'
  onToggleTheme: () => void
  projects: Parameters<typeof ProjectMenu>[0]['projects']
  activeProjectId: string | undefined
  loading: boolean
  onSelectProject: (id: string) => void
  onCreateProject: (title: string) => void
  projectCount: number
  shotCount: number
  assetCount: number
  queueCount: number
  /** 内容区上方那一行（项目名 / 统计 / 页面级按钮），由各页给。 */
  main: ReactNode
  /** 底部状态行（可选），由各页给。 */
  footer?: ReactNode
  /** 顶部错误横幅（挂在 `.avc-app` 子树里，才能吃到 `.avc-app .banner` 的样式与变量）。 */
  error?: { text: string; onClose: () => void } | undefined
  /** 底部提示条。 */
  flash?: { text: string; tone: 'ok' | 'warm' | 'danger' } | undefined
}

/** 页面外壳。 */
export function Shell(props: ShellProps): ReactNode {
  const { t, page, onPage, session, theme, onToggleTheme } = props
  const nav: NavEntry[] = [
    { id: 'storyboard', labelKey: 'nav.storyboard', icon: ICONS.storyboard, count: props.shotCount },
    { id: 'assets', labelKey: 'nav.assets', icon: ICONS.assets, count: props.assetCount },
    { id: 'queue', labelKey: 'nav.queue', icon: ICONS.queue, count: props.queueCount },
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
      <header className="topbar">
        <div className="brand">
          <span className="brand-mark" aria-hidden="true">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
              <rect x="3.2" y="6" width="17.6" height="12" rx="2.6" />
              <path d="M10 10.2l4.2 1.8L10 13.8z" fill="currentColor" stroke="none" />
            </svg>
          </span>
          <h1 className="brand-name">{t('app.name')}</h1>
          <LicenseMenu t={t} session={session} />
          <span className="topbar-sep" aria-hidden="true" />
          <ProjectMenu
            t={t}
            projects={props.projects}
            activeId={props.activeProjectId}
            loading={props.loading}
            onSelect={props.onSelectProject}
            onCreate={props.onCreateProject}
          />
        </div>

        <nav className="tabs" aria-label={t('app.name')}>
          {nav.map(entry => (
            <button
              key={entry.id}
              type="button"
              className="tab"
              aria-current={entry.id === page ? 'page' : undefined}
              onClick={() => { onPage(entry.id) }}
            >
              {entry.icon}
              <span>{t(entry.labelKey)}</span>
              {entry.count !== undefined && entry.count > 0 ? <em className="tab-count">{entry.count}</em> : null}
            </button>
          ))}
        </nav>

        <div className="topbar-end">
          <span className="brand-version">v{props.version}</span>
          <button type="button" className="btn" data-tone="ghost" data-size="sm" onClick={onToggleTheme}>
            {t('common.theme')}
          </button>
        </div>
      </header>

      {props.main}
      {props.footer}

      {/*
        横幅挂在这里，而不是 App 的返回结构里 —— 两条横幅以前是根节点的兄弟节点，
        而全部样式（`.avc-app .banner`、`--surface-2` 等变量）都作用在根节点上，结果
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
