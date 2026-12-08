/**
 * 把设计稿样式挂进 `<head>`，只挂一次。
 *
 * 页面上有五个功能页、七八个浮层，每处各自 `<style>` 的结果是同一份 24KB 样式被挂
 * 十几遍 —— 浏览器要为每条规则建一次索引。合成一份挂在 `<head>` 上，热重载时按
 * `data-plugin-css` 找到旧节点替换内容，不在 `<head>` 里堆同名节点。
 *
 * @module dsh-ai-video-canvas/client/design-style
 */
import { DESIGN_CSS } from './design-css.ts'

const STYLE_ID = 'dsh-ai-video-canvas/design.css'

/** 装一次（幂等）。 */
export function installDesignCss(): void {
  if (typeof document === 'undefined') return
  const head = document.head
  if (head === null) return
  const existing = head.querySelector<HTMLStyleElement>(`style[data-plugin-css="${STYLE_ID}"]`)
  if (existing !== null) {
    if (existing.textContent !== DESIGN_CSS) existing.textContent = DESIGN_CSS
    return
  }
  const tag = document.createElement('style')
  tag.dataset.plugin = 'dsh-ai-video-canvas'
  tag.dataset.pluginCss = STYLE_ID
  tag.textContent = DESIGN_CSS
  head.appendChild(tag)
}

/** 卸载。 */
export function removeDesignCss(): void {
  if (typeof document === 'undefined') return
  document.head?.querySelector(`style[data-plugin-css="${STYLE_ID}"]`)?.remove()
}
