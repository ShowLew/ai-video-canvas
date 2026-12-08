/**
 * 浏览器端根组件：把会话、外壳、四个页面拼起来。
 *
 * 它只做三件事：
 *  1. 决定当前该渲染哪个列表（项目栏 / 资产栏 / 队列栏）和哪个主区；
 *  2. 把「错误 + 提示」收成一条横幅，挂在哪一页都在同一个位置；
 *  3. 管主题。
 *
 * 页面组件都是纯展示 + 调 session 的动作，不自己发请求 —— 这样任何一处写操作之后
 * 的刷新路径只有一条。
 *
 * @module dsh-ai-video-canvas/client/App
 */
import { useCallback, useState, type ReactNode } from 'react'
import { Shell } from './Shell.tsx'
import { ProjectList } from './ProjectList.tsx'
import { StoryboardPage } from './StoryboardPage.tsx'
import { AssetsPage, AssetList } from './AssetsPage.tsx'
import { QueuePage, QueueList } from './QueuePage.tsx'
import { LicensePage } from './LicensePage.tsx'
import { useSession } from './session.ts'
import { initialTheme, otherTheme, rememberTheme, type CanvasTheme } from './theme.ts'
import { zh } from './locales.ts'
import type { CopyKey, Translate } from './locales.ts'
import type { Project } from '../protocol.ts'

/**
 * 兜底翻译。
 *
 * 宿主的 `locale.bind` 给的是它自己那份字典。当它因为语言未覆盖而回落到英文键名
 * （或者干脆返回 key）时，页面上会出现 `shot.title` 这种字面量。这里兜一层：
 * 宿主的翻译结果如果等于 key 本身，就用内置的中文。
 */
function makeTranslate(host: ((key: string, params?: Record<string, unknown>) => string) | undefined): Translate {
  return (key: CopyKey, params?: Record<string, unknown>): string => {
    const fallback: string = (zh as Record<string, string>)[key] ?? key
    let text = fallback
    if (host !== undefined) {
      try {
        const translated = host(key, params)
        if (typeof translated === 'string' && translated !== '' && translated !== key) text = translated
      } catch {
        // 宿主那边抛错不该让整页塌掉。
      }
    }
    if (params === undefined) return text
    return text.replace(/\{(\w+)\}/gu, (match, name: string) =>
      params[name] === undefined ? match : String(params[name]))
  }
}

/** 根组件属性：宿主通过插槽注入 `t`。 */
export interface AppProps {
  t?: ((key: string, params?: Record<string, unknown>) => string) | undefined
}

/** 根组件。 */
export function App(props: AppProps): ReactNode {
  const t = makeTranslate(props.t)
  const session = useSession()
  const [theme, setTheme] = useState<CanvasTheme>(initialTheme)
  const toggleTheme = useCallback(() => {
    setTheme(current => {
      const next = otherTheme(current)
      rememberTheme(next)
      return next
    })
  }, [])

  const { project, license } = session

  const projectList = useCallback((current: Project | undefined, _shotId: string | undefined): ReactNode => (
    <ProjectList
      t={t}
      projects={session.projects}
      activeId={current?.id}
      loading={session.loading}
      onSelect={id => { session.selectProject(id) }}
      onCreate={title => { void session.createProject(title) }}
    />
  ), [session, t])

  /** 分镜页的「条目栏」其实就是项目栏 —— 镜头在网格里，不在列表里。 */
  void projectList

  let list: ReactNode
  let main: ReactNode
  switch (session.page) {
    case 'assets':
      list = <AssetList t={t} project={project} />
      main = <AssetsPage t={t} session={session} />
      break
    case 'queue':
      list = <QueueList t={t} session={session} />
      main = <QueuePage t={t} session={session} />
      break
    case 'license':
      list = (
        <ProjectList
          t={t}
          projects={session.projects}
          activeId={project?.id}
          loading={session.loading}
          onSelect={id => { session.selectProject(id) }}
          onCreate={title => { void session.createProject(title) }}
        />
      )
      main = <LicensePage t={t} session={session} />
      break
    case 'storyboard':
    default:
      list = (
        <ProjectList
          t={t}
          projects={session.projects}
          activeId={project?.id}
          loading={session.loading}
          onSelect={id => { session.selectProject(id) }}
          onCreate={title => { void session.createProject(title) }}
        />
      )
      main = <StoryboardPage t={t} session={session} list={projectList} />
      break
  }

  return (
    <div style={{ height: '100%', minHeight: 0 }}>
      <Shell
        t={t}
        page={session.page}
        onPage={session.setPage}
        license={license}
        version="0.1.0"
        theme={theme}
        onToggleTheme={toggleTheme}
        projectCount={session.projects.length}
        shotCount={project?.shots.length ?? 0}
        assetCount={project?.assets.length ?? 0}
        queueCount={(session.queue?.running ?? 0) + (session.queue?.waiting ?? 0)}
        list={list}
        main={main}
        error={session.error === undefined ? undefined : { text: session.error, onClose: session.clearError }}
        flash={session.flash === undefined ? undefined : {
          text: session.flash.text,
          tone: session.flash.tone === 'danger' ? 'danger' : session.flash.tone === 'warm' ? 'warm' : 'ok',
        }}
      />
    </div>
  )
}
