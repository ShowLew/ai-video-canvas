#!/usr/bin/env node
/**
 * 客户端 bundle 冒烟检查：不渲染界面，只证明「浏览器那一半能被加载并注册」。
 *
 * 为什么需要它：`nu e2e-check.mjs` 只跑宿主端。客户端 bundle 是浏览器模块表格式
 * （`window.__ModuleLoader__.load({ id, factory })`），宿主不会在 Node 里执行它，
 * 所以一个拼错的插槽 id、或一个漏掉的 `ctx.effect`，在宿主自检里完全看不见 ——
 * 表现是「装在 DSH 里，侧栏有入口，点进去空白」。
 *
 * 它检查四件事：
 *   1. bundle 真的调用了 `__ModuleLoader__.load`，且 id 等于包名；
 *   2. 导出了 `name` / `inject` / `apply`，`inject` 只含两条 host 线都有的服务；
 *   3. `apply` 能跑通，并注册了 settings.section / sidebar.panellist / main 三处；
 *   4. 中英文字典键一一对应，没有漏译。
 *
 * 用法：`node scripts/check-client.mjs`（需要先 `pnpm build`）。
 */
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'

const require = createRequire(import.meta.url)
const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'))
const bundlePath = new URL('../lib/client.js', import.meta.url)

let failures = 0
const check = (name, ok, detail) => {
  if (ok) console.log('  ok    ', name)
  else { failures += 1; console.log('  FAIL  ', name, detail === undefined ? '' : String(detail).slice(0, 300)) }
}

let code
try {
  code = readFileSync(bundlePath, 'utf8')
} catch {
  console.error('找不到 lib/client.js，先跑 pnpm build')
  process.exit(2)
}

// 1. bundle 头尾必须是模块表格式，且 id 是包名。
check('has module loader wrapper', code.includes('__ModuleLoader__.load(') && /factory:\s*\(require\)/.test(code))
check('bundle id is package name', code.includes(`id: ${JSON.stringify(pkg.name)}`) || code.includes(`id:"${pkg.name}"`), pkg.name)

// 注入一个最小 window + require 垫片，把 factory 跑起来。
let captured
const shim = (id) => {
  if (id === 'react') return require('react')
  if (id === 'react/jsx-runtime') return require('react/jsx-runtime')
  throw new Error(`客户端 bundle 引入了未声明为 external 的模块：${id}`)
}
new Function('window', code)({
  __ModuleLoader__: { load(entry) { captured = entry } },
})
if (captured === undefined) {
  console.log('  FAIL  bundle did not register')
  process.exit(1)
}

const mod = captured.factory(shim)
check('exports apply', typeof mod.apply === 'function')
check('exports name', typeof mod.name === 'string')
check('inject only slots+locale', Array.isArray(mod.inject) && mod.inject.length === 2 && mod.inject.includes('slots') && mod.inject.includes('locale'), JSON.stringify(mod.inject))

// 2. apply 不能抛，且注册三处插槽。
const registered = []
const effects = []
const dictionaries = {}
const ctx = {
  effect(fn) { const dispose = fn(); if (typeof dispose === 'function') effects.push(dispose); return () => {} },
  slots: {
    inject(_key, callback) { callback() },
    register(options) {
      registered.push(options.name === 'main' ? `${options.name}:${String(options.key)}` : `${options.name}:${String(options.id)}`)
      return () => {}
    },
  },
  locale: {
    register(namespace, dicts) { dictionaries[namespace] = dicts; return () => {} },
    bind: () => (key) => key,
  },
}
try {
  mod.apply(ctx)
  check('apply does not throw', true)
} catch (error) {
  check('apply does not throw', false, error instanceof Error ? error.message : error)
}

const expected = ['settings.section:ai-video-canvas', 'sidebar.panellist:ai-video-canvas', 'main:ai-video-canvas']
for (const slot of expected) check(`registered ${slot}`, registered.includes(slot), registered.join(', '))
check('registers cleanup effects', effects.length > 0, effects.length)

// 3. 字典键必须两边一致：漏一条，那一条就会在页面上显示成 key 名。
for (const [namespace, dicts] of Object.entries(dictionaries)) {
  const zh = Object.keys(dicts.zh ?? {})
  const en = Object.keys(dicts.en ?? {})
  const missingEn = zh.filter(key => !en.includes(key))
  const missingZh = en.filter(key => !zh.includes(key))
  check(`${namespace} zh/en keys match`, missingEn.length === 0 && missingZh.length === 0,
    `en 缺 ${missingEn.slice(0, 5).join(',')} / zh 缺 ${missingZh.slice(0, 5).join(',')}`)
  check(`${namespace} has copy`, zh.length > 50, zh.length)
}

console.log(failures === 0 ? '\nALL PASS' : `\n${String(failures)} FAILURES`)
process.exit(failures === 0 ? 0 : 1)
