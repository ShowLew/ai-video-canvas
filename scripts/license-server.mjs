#!/usr/bin/env node
/**
 * 授权服务（演示 / 自托管两用）。
 *
 * 两个端点：
 *
 *   POST /v1/verify   { key, product?, force? }  → { token, exp, plan }
 *   GET  /v1/health                              → { ok: true }
 *
 * 设计要点：
 *
 *  - **签名令牌，不是布尔答复。** 服务器回给插件的是「Ed25519 签过名的一段 JSON」，
 *    里面写着功能开关、并发上限、镜头上限、积分和到期时间。插件本地验签就能判定
 *    「现在还能不能用」，断网不会变成绕过，服务器挂了也不会让所有人都过期。
 *  - **授权码只存哈希。** 磁盘上写的是 `sha256(key)`，泄露数据文件不会泄露授权码。
 *  - **可以撤销。** `revoked: true` 的授权码立刻失效；插件下一次复核就会拿到 403。
 *
 * 用法：
 *
 *   node scripts/license-server.mjs --genkey           # 生成密钥对（公钥换成插件里的）
 *   node scripts/license-server.mjs                   # 默认 127.0.0.1:8787
 *   node scripts/license-server.mjs --port 9000
 *
 * 环境变量：LICENSE_PRIVATE_KEY（PEM 文本或文件路径）、LICENSE_DATA（数据文件路径）。
 *
 * @module dsh-ai-video-canvas/scripts/license-server
 */
import { createHash, createPrivateKey, generateKeyPairSync, sign } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = dirname(fileURLToPath(import.meta.url))
const ROOT = resolve(HERE, '..')
const DEFAULT_DATA = join(ROOT, 'license-data.json')

/** 解析命令行。 */
function arg(name, fallback) {
  const index = process.argv.indexOf(`--${name}`)
  if (index === -1) return fallback
  return process.argv[index + 1] ?? fallback
}

/** `--genkey`：打一对密钥，退出。 */
if (process.argv.includes('--genkey')) {
  const { publicKey, privateKey } = generateKeyPairSync('ed25519')
  const pub = publicKey.export({ type: 'spki', format: 'pem' })
  const priv = privateKey.export({ type: 'pkcs8', format: 'pem' })
  console.log('公钥（贴到 src/license.ts 的 LICENSE_PUBLIC_KEY_PEM）：\n')
  console.log(pub)
  console.log('私钥（只放服务器，不要进 git）：\n')
  console.log(priv)
  console.log(`也可以把它写进环境变量 LICENSE_PRIVATE_KEY，或存到 ${join(ROOT, 'license-private.pem')}。`)
  process.exit(0)
}

/** 读私钥：环境变量（PEM 文本或路径）→ 约定文件。 */
function loadPrivateKey() {
  const fromEnv = process.env.LICENSE_PRIVATE_KEY
  if (typeof fromEnv === 'string' && fromEnv.trim() !== '') {
    const text = fromEnv.includes('BEGIN PRIVATE KEY')
      ? fromEnv
      : readFileSync(fromEnv, 'utf8')
    return createPrivateKey(text)
  }
  const file = join(ROOT, 'license-private.pem')
  if (existsSync(file)) return createPrivateKey(readFileSync(file, 'utf8'))
  return undefined
}

const dataFile = arg('data', process.env.LICENSE_DATA ?? DEFAULT_DATA)
const port = Number(arg('port', process.env.LICENSE_PORT ?? '8787'))
const host = arg('host', process.env.LICENSE_HOST ?? '127.0.0.1')

/** 授权库：`{ keys: { <sha256>: entry } }`。 */
function readStore() {
  try {
    const parsed = JSON.parse(readFileSync(dataFile, 'utf8'))
    if (parsed !== null && typeof parsed === 'object' && typeof parsed.keys === 'object' && parsed.keys !== null) {
      return parsed
    }
  } catch {
    // 不存在 / 读不懂：当成空库。
  }
  return { version: 1, keys: {} }
}

function writeStore(store) {
  mkdirSync(dirname(dataFile), { recursive: true })
  writeFileSync(dataFile, `${JSON.stringify(store, null, 2)}\n`, { mode: 0o600 })
}

/** 授权码 → 存储键。 */
function keyHash(key) {
  return createHash('sha256').update(key.trim()).digest('hex')
}

/** base64url。 */
function b64url(buffer) {
  return Buffer.from(buffer).toString('base64').replace(/\+/gu, '-').replace(/\//gu, '_').replace(/=+$/u, '')
}

/** 签一枚令牌。 */
function signToken(privateKey, entry) {
  const payload = {
    v: 1,
    sub: entry.subject ?? '未命名买家',
    plan: entry.plan ?? 'standard',
    exp: entry.expiresAt,
    iat: Date.now(),
    features: entry.features ?? {},
    maxConcurrent: entry.maxConcurrent ?? 2,
    maxShots: entry.maxShots ?? 200,
    credits: entry.credits ?? 0,
    jti: entry.id,
  }
  const body = b64url(Buffer.from(JSON.stringify(payload), 'utf8'))
  const signature = sign(null, Buffer.from(body, 'utf8'), privateKey)
  return { token: `${body}.${b64url(signature)}`, payload }
}

/** 读 JSON 请求体。 */
async function readJson(req) {
  const chunks = []
  for await (const chunk of req) chunks.push(chunk)
  if (chunks.length === 0) return {}
  try {
    const parsed = JSON.parse(Buffer.concat(chunks).toString('utf8'))
    return parsed !== null && typeof parsed === 'object' ? parsed : {}
  } catch {
    return {}
  }
}

function json(res, status, body) {
  const text = JSON.stringify(body)
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'content-length': Buffer.byteLength(text),
    'cache-control': 'no-store',
  })
  res.end(text)
}

const privateKey = loadPrivateKey()
if (privateKey === undefined) {
  console.error('找不到私钥。先跑 `node scripts/license-server.mjs --genkey`，把私钥存到')
  console.error(`  ${join(ROOT, 'license-private.pem')}`)
  console.error('或设进环境变量 LICENSE_PRIVATE_KEY，再启动服务。')
  process.exit(1)
}

const server = createServer(async (req, res) => {
  const url = (req.url ?? '/').split('?')[0]
  if (req.method === 'GET' && url === '/v1/health') {
    json(res, 200, { ok: true, product: 'ai-video-canvas' })
    return
  }
  if (req.method !== 'POST' || url !== '/v1/verify') {
    json(res, 404, { error: 'not-found' })
    return
  }
  const body = await readJson(req)
  const key = typeof body.key === 'string' ? body.key.trim() : ''
  if (key === '') {
    json(res, 400, { error: 'missing-key', message: '授权码不能为空' })
    return
  }
  const store = readStore()
  const entry = store.keys[keyHash(key)]
  if (entry === undefined) {
    json(res, 401, { error: 'unknown-key', message: '授权码不存在' })
    return
  }
  if (entry.revoked === true) {
    json(res, 403, { error: 'revoked', message: '授权码已被撤销' })
    return
  }
  if (typeof entry.expiresAt !== 'number' || entry.expiresAt < Date.now()) {
    // 过期仍然签一枚已过期的令牌回去：插件据此进入宽限期，
    // 而不是「校验失败 → 直接锁死」。
  }
  const { token, payload } = signToken(privateKey, entry)
  entry.lastSeenAt = Date.now()
  store.keys[keyHash(key)] = entry
  writeStore(store)
  console.log(`[verify] ${String(payload.sub)} plan=${String(payload.plan)} expires=${new Date(payload.exp).toISOString()}`)
  json(res, 200, { token, exp: payload.exp, plan: payload.plan, features: payload.features, maxConcurrent: payload.maxConcurrent })
})

server.listen(port, host, () => {
  console.log(`授权服务已启动：http://${host}:${String(port)}`)
  console.log(`数据文件：${dataFile}`)
  console.log('签发授权码：node scripts/issue-license.mjs --subject "买家名" --days 365 --plan pro')
})
