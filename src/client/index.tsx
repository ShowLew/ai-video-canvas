/**
 * 浏览器端入口：把画布注册成一个 Settings 页面 + 主区域页面。
 *
 * 注册形状与 XD Pool 那套一致，原因也一致：
 *  - `inject` 只写两个在两条 host 线上都存在的服务（`slots` / `locale`）。cordis 的门
 *    是硬的：写一个当前线没有的服务，`apply` 永远不跑，整页空白。
 *  - `settings.section` 给出设置面板左侧的一个入口；`main` 给出一个「地方」，
 *    按 `key` 选中。两个都注册：从设置进来能用，从侧栏进来也能用。
 *  - `sidebar.panellist` 只挂图标（`CanvasPanelIcon`）。宿主把它当 16px 的字形画，
 *    挂整页 `App` 会把整个页面塞进那一格；侧栏行的名字用短名 `app.rowName`。
 *  - 整个 body 包在 try/catch 里：插槽 API 变了就退化成 console.error，不要变成
 *    宿主的「插件加载失败」横幅。
 *
 * @module dsh-ai-video-canvas/client
 */
import type { Context } from '@deepseek-ai/cordis'
import type {} from '@deepseek-ai/dsh-client-locale/client'
import type {} from '@deepseek-ai/dsh-client-ui-slots'
import { App } from './App.tsx'
import { CanvasPanelIcon } from './PanelIcon.tsx'
import { installDesignCss } from './design-style.ts'
import { en, zh } from './locales.ts'

/** 浏览器插件名。 */
export const name = 'ai-video-canvas-client'

/** 只写两条 host 线都有的服务。 */
export const inject = ['slots', 'locale']

/** 页面 id：设置面板的行、侧栏的行、`main` 的 key 都用它。 */
const PAGE_ID = 'ai-video-canvas'

/** 浏览器侧重用的 ctx 形状（slots / locale 由 host 注入）。 */
export type CanvasClientContext = Context & {
  slots: {
    inject(key: string, callback: () => unknown): () => void
    register(options: Record<string, unknown>, component: unknown): () => void
  }
  locale: {
    register(namespace: string, dictionaries: { zh: unknown; en: unknown }): () => void
    bind(namespace: string): (key: string, params?: Record<string, unknown>) => string
  }
}

/** 注册。 */
export function apply(ctx: CanvasClientContext): void {
  try {
    const namespace = 'settings.ai-video-canvas'
    ctx.effect(() => ctx.locale.register(namespace, { zh, en }), 'ai-video-canvas: copy')
    const t = ctx.locale.bind(namespace)
    installDesignCss()

    ctx.slots.inject('settings.section', () => ctx.slots.register({
      name: 'settings.section',
      id: PAGE_ID,
      order: 460,
      label: () => t('app.name'),
      inject: () => ({ t }),
    }, App))

    ctx.slots.inject('sidebar.panellist', () => ctx.slots.register({
      name: 'sidebar.panellist',
      id: PAGE_ID,
      order: 21,
      label: () => t('app.rowName'),
    }, CanvasPanelIcon))

    ctx.slots.inject('main', () => ctx.slots.register({
      name: 'main',
      key: PAGE_ID,
      inject: () => ({ t }),
    }, App))
  } catch (error: unknown) {
    console.error('[ai-video-canvas] client page failed to load:', error)
  }
}
