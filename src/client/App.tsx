/**
 * 浏览器端根组件：把会话、外壳、三个页面拼起来。
 *
 * 它只做三件事：
 *  1. 按当前页签渲染对应的主区；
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
import { StoryboardPage } from './StoryboardPage.tsx'
import { AssetsPage } from './AssetsPage.tsx'
import { QueuePage } from './QueuePage.tsx'
import { useSession } from './session.ts'
import { initialTheme, otherTheme, rememberTheme, type CanvasTheme } from './theme.ts'
import { zh } from './locales.ts'
import type { CopyKey, Translate } from './locales.ts'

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

  const { project } = session

  /*
    授权不再是页签，所以这里只剩三个分支。`.` 兜到分镜页而不是抛错：将来 PageId 扩了
    而这里忘了加分支，退化成「回首页」比白屏好。
  */
  let main: ReactNode
  switch (session.page) {
    case 'assets':
      main = <AssetsPage t={t} session={session} />
      break
    case 'queue':
      main = <QueuePage t={t} session={session} />
      break
    case 'storyboard':
    default:
      main = <StoryboardPage t={t} session={session} />
      break
  }

  return (
    <div style={{ height: '100%', minHeight: 0 }}>
      <Shell
        t={t}
        page={session.page}
        onPage={session.setPage}
        session={session}
        version="0.1.0"
        theme={theme}
        onToggleTheme={toggleTheme}
        projects={session.projects}
        activeProjectId={session.project?.id}
        loading={session.loading}
        onSelectProject={id => { session.selectProject(id) }}
        onCreateProject={title => { void session.createProject(title) }}
        projectCount={session.projects.length}
        shotCount={project?.shots.length ?? 0}
        assetCount={project?.assets.length ?? 0}
        queueCount={(session.queue?.running ?? 0) + (session.queue?.waiting ?? 0)}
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
