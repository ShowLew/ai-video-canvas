/**
 * 主题：暗房 / 亮色两档，只记本地。
 *
 * 不跟宿主的主题走。插件自己画了底色（`.avc-app { background: var(--bg) }`），跟系统切会在
 * 暗色宿主里冒出一块亮面板。初值先问宿主的层底色，问不到再问系统 —— 这样第一次打开
 * 不会「先亮一下再跳成暗的」。
 *
 * @module dsh-ai-video-canvas/client/theme
 */
export type CanvasTheme = 'dark' | 'light'

const STORAGE_KEY = 'dsh-ai-video-canvas/theme'

/** 读本地偏好。 */
export function storedTheme(): CanvasTheme | undefined {
  try {
    const value = window.localStorage.getItem(STORAGE_KEY)
    return value === 'dark' || value === 'light' ? value : undefined
  } catch {
    return undefined
  }
}

/** 记本地偏好；写不进去（隐私模式 / 配额）就算了。 */
export function rememberTheme(theme: CanvasTheme): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, theme)
  } catch {
    // 忽略
  }
}

/**
 * 从宿主的 CSS 变量里猜当前是亮还是暗。
 *
 * 读的是**宿主根元素**，不是某个插件的根节点。
 *
 * 以前写 `.app, [data-theme]`：`.app` 是通用类名，画布自己那份和邻居插件那份都叫
 * 这个名。这函数在首帧渲染时调用，此时画布自己的节点还没挂上，于是它命中的往往是
 * **别的插件**的根 —— 读到的虽然仍是宿主继承来的变量（值相同），但这个选择器本身
 * 就是在赌「页面上只有一个 .app」。宿主变量从根元素往下继承，直接读根元素即可，
 * 不赌任何插件的类名。
 */
function hostTheme(): CanvasTheme | undefined {
  if (typeof document === 'undefined') return undefined
  try {
    const app = document.documentElement
    const value = app === null ? '' : getComputedStyle(app).getPropertyValue('--dsw-alias-bg-layer-1').trim()
    if (value === '') return undefined
    const match = /oklch\(\s*([\d.]+)%/u.exec(value)
    if (match !== null) return Number(match[1]) > 55 ? 'light' : 'dark'
    const hex = /^#([0-9a-f]{6})$/iu.exec(value)
    if (hex !== null) {
      const raw = hex[1] ?? '000000'
      const r = Number.parseInt(raw.slice(0, 2), 16)
      const g = Number.parseInt(raw.slice(2, 4), 16)
      const b = Number.parseInt(raw.slice(4, 6), 16)
      return (r + g + b) / 3 > 140 ? 'light' : 'dark'
    }
  } catch {
    return undefined
  }
  return undefined
}

/** 初值。 */
export function initialTheme(): CanvasTheme {
  const stored = storedTheme()
  if (stored !== undefined) return stored
  const host = hostTheme()
  if (host !== undefined) return host
  if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
    return window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark'
  }
  return 'dark'
}

/** 切换。 */
export function otherTheme(theme: CanvasTheme): CanvasTheme {
  return theme === 'dark' ? 'light' : 'dark'
}
