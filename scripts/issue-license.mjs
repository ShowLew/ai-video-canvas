#!/usr/bin/env node
/**
 * 签发一枚授权码。
 *
 * 授权码是人手抄 / 粘贴的那串东西，令牌是机器验的那串。两者分开的原因：
 * 授权码可以吊销、可以换套餐、看起来也像个产品码（`AVC-XXXX-XXXX-XXXX`）；
 * 令牌是签名过的、带到期时间的、不可伪造的。
 *
 * 用法：
 *
 *   node scripts/issue-license.mjs --subject "张三工作室" --days 365 --plan pro
 *   node scripts/issue-license.mjs --subject "试用" --days 14 --plan trial --features storyboard,assets
 *
 * 选项：
 *   --subject <名字>       买家 / 组织名（默认「未命名买家」）
 *   --days <天数>          有效期（默认 365）
 *   --plan <方案名>        trial / standard / pro（默认 standard）
 *   --features <a,b>       覆盖方案自带的功能位
 *   --concurrency <n>      并发上限（默认按方案）
 *   --shots <n>            镜头上限（默认按方案）
 *   --credits <n>          初始积分（默认 0）
 *   --data <路径>          数据文件（默认仓库根的 license-data.json）
 *   --revoke <授权码>      撤销一枚授权码
 *
 * @module dsh-ai-video-canvas/scripts/issue-license
 */
import { createHash, randomBytes } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = dirname(fileURLToPath(import.meta.url))
const ROOT = resolve(HERE, '..')

/** 取一个 `--name value`。 */
function arg(name, fallback) {
  const index = process.argv.indexOf(`--${name}`)
  if (index === -1) return fallback
  return process.argv[index + 1] ?? fallback
}

/** 方案 → 默认功能位。 */
const PLANS = {
  trial: {
    features: { storyboard: true, assets: true, generate: false, timeline: false, reverseParse: false, routing: false },
    maxConcurrent: 1,
    maxShots: 20,
  },
  standard: {
    features: { storyboard: true, assets: true, generate: true, timeline: true, reverseParse: false, routing: false },
    maxConcurrent: 2,
    maxShots: 200,
  },
  pro: {
    features: { storyboard: true, assets: true, generate: true, timeline: true, reverseParse: true, routing: true },
    maxConcurrent: 4,
    maxShots: 2000,
  },
}

const FEATURE_KEYS = ['storyboard', 'assets', 'generate', 'timeline', 'reverseParse', 'routing']

const dataFile = arg('data', process.env.LICENSE_DATA ?? join(ROOT, 'license-data.json'))

/** 读库。 */
function readStore() {
  try {
    const parsed = JSON.parse(readFileSync(dataFile, 'utf8'))
    if (parsed !== null && typeof parsed === 'object' && typeof parsed.keys === 'object' && parsed.keys !== null) {
      return parsed
    }
  } catch {
    // 空库
  }
  return { version: 1, keys: {} }
}

/** 写库。 */
function writeStore(store) {
  mkdirSync(dirname(dataFile), { recursive: true })
  writeFileSync(dataFile, `${JSON.stringify(store, null, 2)}\n`, { mode: 0o600 })
}

/** 生成一串像产品码的授权码：AVC-XXXX-XXXX-XXXX（去掉容易看混的 0/O/1/I）。 */
function newKey() {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  const chunk = () => Array.from(randomBytes(4), byte => alphabet[byte % alphabet.length]).join('')
  return `AVC-${chunk()}-${chunk()}-${chunk()}`
}

const store = readStore()

/** 撤销。 */
const revoke = arg('revoke', undefined)
if (typeof revoke === 'string' && revoke !== '') {
  const hash = createHash('sha256').update(revoke.trim()).digest('hex')
  const entry = store.keys[hash]
  if (entry === undefined) {
    console.error('没有这枚授权码。')
    process.exit(1)
  }
  entry.revoked = true
  store.keys[hash] = entry
  writeStore(store)
  console.log(`已撤销：${revoke}（${entry.subject ?? ''}）`)
  process.exit(0)
}

const subject = arg('subject', '未命名买家')
const days = Math.max(1, Number(arg('days', '365')))
const planName = arg('plan', 'standard')
const plan = PLANS[planName] ?? PLANS.standard
const featuresArg = arg('features', '')
const features = featuresArg === ''
  ? { ...plan.features }
  : Object.fromEntries(FEATURE_KEYS.map(key => [key, featuresArg.split(',').map(part => part.trim()).includes(key)]))
const maxConcurrent = Math.max(1, Number(arg('concurrency', String(plan.maxConcurrent))))
const maxShots = Math.max(1, Number(arg('shots', String(plan.maxShots))))
const credits = Math.max(0, Number(arg('credits', '0')))

const key = newKey()
const entry = {
  id: `lic_${Date.now().toString(36)}`,
  subject,
  plan: planName,
  features,
  maxConcurrent,
  maxShots,
  credits,
  createdAt: Date.now(),
  expiresAt: Date.now() + days * 24 * 60 * 60 * 1000,
  revoked: false,
}
store.keys[createHash('sha256').update(key).digest('hex')] = entry
writeStore(store)

const enabled = Object.entries(features).filter(([, on]) => on === true).map(([name]) => name)

console.log('')
console.log('  授权码（发给买家）：')
console.log(`\n    ${key}\n`)
console.log(`  买家      ${subject}`)
console.log(`  方案      ${planName}`)
console.log(`  到期      ${new Date(entry.expiresAt).toISOString()}（${String(days)} 天）`)
console.log(`  功能      ${enabled.length === 0 ? '（无）' : enabled.join(', ')}`)
console.log(`  并发      ${String(maxConcurrent)}`)
console.log(`  镜头上限  ${String(maxShots)}`)
console.log(`  数据文件  ${dataFile}`)
console.log('')
console.log('  把它粘进插件「授权」页，点「保存并校验」。')
