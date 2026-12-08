/**
 * 把设计稿的 CSS 打成一份 TS 常量。
 *
 * 来源：`design/app.css`。改外观改那个文件，再跑这个脚本 —— `src/client/design-css.ts`
 * 是产物，不要手改（下次提取会整段覆盖）。
 *
 * 这一层之所以存在：设计稿放在浏览器 bundle 里会被打进 JS，多一次字符串拼接；
 * 而组件里各自 `<style>` 又会把 40KB 的样式重复挂十几份。合成一份常量、由
 * `design-style.ts` 往 `<head>` 里挂一次，是最省的做法。
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const root = join(here, '..')
const css = readFileSync(join(root, 'design', 'app.css'), 'utf8')

// 反引号和 `${` 必须转义，否则会提前结束模板串或被当成插值。
const escaped = css.replace(/\\/gu, '\\\\').replace(/`/gu, '\\`').replace(/\$\{/gu, '\\${')

const out = `/**
 * 设计稿样式，原样接管。**这个文件是产物，不要手改。**
 *
 * 来源：design/app.css
 * 重新生成：node scripts/extract-design-css.mjs
 */
export const DESIGN_CSS = \`${escaped}\`
`

writeFileSync(join(root, 'src', 'client', 'design-css.ts'), out, 'utf8')
console.log(`design/app.css -> src/client/design-css.ts (${String(css.length)} bytes)`)
