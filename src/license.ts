/**
 * 授权：买家拿到一个 secret（授权码），插件定时向授权服务器换取一枚**签名令牌**，
 * 令牌里写着功能开关、并发上限、积分和到期时间。
 *
 * 三条设计决定，都是为了「离线也不至于突然不能干活，但过期了必须真的关掉」：
 *
 * 1. **令牌自证。** 到期时间写在令牌里并由服务器私钥签名，本地用内置公钥验签。
 *    所以「过期」不需要联网就能判定 —— 断网不会变成绕过，服务器挂了也不会变成
 *    所有人都过期（令牌没过期就照常可用）。
 * 2. **周期性联网复核。** 联网的作用是两件事：拿新令牌（续期/改套餐），以及让服务器
 *    有机会撤销。默认 6 小时一次，失败不算过期，只降级成「离线」。
 * 3. **宽限期。** 令牌到期后还有 `graceDays` 天：功能照常，但并发压到 1，页面上明确
 *    写着「已到期，续费宽限期还剩 N 天」。宽限期结束才真正把功能关掉 —— 创作者最怕
 *    的是剪到一半被锁死，而不是多给三天。
 *
 * 所有的判定都收在 {@link LicenseManager.snapshot} 一个出口，路由和页面都只读它，
 * 不存在「页面以为能用、宿主拒绝了」这种两套判断。
 *
 * @module dsh-ai-video-canvas/license
 */
import { createPublicKey, verify } from 'node:crypto'
import type { LicenseFeatures, LicenseState, LicenseView } from './protocol.ts'
import { FEATURE_KEYS } from './protocol.ts'
import { dataPath, readJson, writeJson } from './store.ts'

/**
 * 内置公钥（演示用 Ed25519）。**上线前换成自己的**：
 * `node scripts/license-server.mjs --genkey` 会打印一对新密钥，把公钥贴到这里，
 * 私钥留在服务器上，不要进 git。
 */
export const LICENSE_PUBLIC_KEY_PEM = `-----BEGIN PUBLIC KEY-----
MCowBQYDK2VwAyEA64PDk+e0yfTTBqh1NWQKp7iD0/J79T9F10YmkXbVPTw=
-----END PUBLIC KEY-----`

/** 令牌负载 —— 服务器签的就是这段 JSON。字段全部可缺省，缺了就按最保守的解释。 */
export interface LicenseTokenPayload {
  v?: number
  /** 买家名，仅展示。 */
  sub?: string
  plan?: string
  /** 到期时间（毫秒时间戳）。 */
  exp?: number
  /** 签发时间。 */
  iat?: number
  features?: Partial<Record<keyof LicenseFeatures, boolean>>
  maxConcurrent?: number
  maxShots?: number
  credits?: number
  /** 令牌 id，服务器用来撤销。 */
  jti?: string
}

/** 落盘的授权文件。里面只有授权码和最近一次拿到的令牌，没有别的凭据。 */
interface LicenseFile {
  version: 1
  key: string
  /**
   * 授权服务器地址（页面可改，覆盖插件配置里的默认值）。
   *
   * 允许买家改地址是安全的：功能位由厂商私钥签名，指到别家服务器只会拿到验不过签的
   * 令牌。企业自建授权服务时这就成了必需品。
   */
  serverUrl?: string
  token?: string
  /** 最近一次联网校验成功的时间。 */
  lastCheckAt?: number
  /** 最近一次联网校验失败的原因（给页面显示，不参与判定）。 */
  lastError?: string
}

/** 授权管理器需要的配置。 */
export interface LicenseOptions {
  /** 授权服务器地址；空字符串表示「不联网，只验本地令牌」。 */
  serverUrl: string
  /** 到期后的宽限天数。 */
  graceDays: number
  /** 定时复核间隔（毫秒）。 */
  checkIntervalMs: number
  /** 联网超时（毫秒）。 */
  timeoutMs: number
  logger?: { warn(message: string): void } | undefined
}

/** 没有到期时间时按「永远有效」处理？不 —— 缺 exp 的令牌一律无效。 */
const MAX_TOKEN_BYTES = 64 * 1024

/** 把 base64url 解成 Buffer。 */
function fromBase64Url(text: string): Buffer {
  const padded = text.replace(/-/gu, '+').replace(/_/gu, '/')
  return Buffer.from(padded + '='.repeat((4 - (padded.length % 4)) % 4), 'base64')
}

/** 验一枚令牌：签名对、字段能解析，才算拿到 payload。 */
export function verifyToken(token: string, publicKeyPem: string = LICENSE_PUBLIC_KEY_PEM): LicenseTokenPayload | undefined {
  if (token.length === 0 || token.length > MAX_TOKEN_BYTES) return undefined
  const dot = token.indexOf('.')
  if (dot <= 0 || dot === token.length - 1) return undefined
  const body = token.slice(0, dot)
  const signature = token.slice(dot + 1)
  let key
  try {
    key = createPublicKey(publicKeyPem)
  } catch {
    return undefined
  }
  let ok = false
  try {
    ok = verify(null, Buffer.from(body, 'utf8'), key, fromBase64Url(signature))
  } catch {
    return undefined
  }
  if (!ok) return undefined
  try {
    const parsed = JSON.parse(fromBase64Url(body).toString('utf8')) as unknown
    return parsed !== null && typeof parsed === 'object' ? parsed as LicenseTokenPayload : undefined
  } catch {
    return undefined
  }
}

/** 令牌里的功能开关 → 页面用的六项。缺失即 false。 */
export function featuresOf(payload: LicenseTokenPayload | undefined): LicenseFeatures {
  const source = payload?.features ?? {}
  const out = {} as LicenseFeatures
  for (const key of FEATURE_KEYS) out[key] = source[key] === true
  return out
}

/** 全部关掉。 */
export function noFeatures(): LicenseFeatures {
  return featuresOf(undefined)
}

/** 默认（未授权时）的视图。 */
function emptyView(state: LicenseState, message: string): LicenseView {
  return {
    state,
    features: noFeatures(),
    maxConcurrent: 1,
    maxShots: state === 'none' ? 3 : 0,
    message,
  }
}

/**
 * 一份授权从「授权码」到「现在能不能用」的全部状态。
 *
 * 所有方法都串行（内部用一条 Promise 链），因为定时复核、启动复核和用户在页面上点
 * 「立即校验」会同时发生；并发写同一个授权文件会把令牌写丢。
 */
export class LicenseManager {
  private state: LicenseFile | undefined
  private loaded = false
  private chain: Promise<unknown> = Promise.resolve()
  private timer: ReturnType<typeof setInterval> | undefined
  private listeners = new Set<() => void>()

  constructor(private readonly options: LicenseOptions) {}

  /** 读盘（一次）。 */
  private async ensureLoaded(): Promise<LicenseFile> {
    if (!this.loaded) {
      const onDisk = await readJson<LicenseFile>(dataPath('license.json'))
      this.state = onDisk !== undefined && typeof onDisk.key === 'string'
        ? { ...onDisk, version: 1, key: onDisk.key }
        : { version: 1, key: '' }
      this.loaded = true
    }
    return this.state as LicenseFile
  }

  /** 串行执行。 */
  private serial<T>(task: () => Promise<T>): Promise<T> {
    const next = this.chain.then(task, task)
    this.chain = next.catch(() => undefined)
    return next
  }

  /** 订阅快照变化（页面轮询之外的第二条路径，宿主内部用）。 */
  subscribe(listener: () => void): () => void {
    this.listeners.add(listener)
    return () => { this.listeners.delete(listener) }
  }

  private emit(): void {
    for (const listener of this.listeners) {
      try {
        listener()
      } catch {
        // 订阅者自己的异常不该影响授权判定。
      }
    }
  }

  /** 启动：读盘 + 立刻复核一次 + 起定时器。返回的清理函数由 apply 的 effect 持有。 */
  start(): () => void {
    void this.refresh(false)
    if (this.options.checkIntervalMs > 0) {
      this.timer = setInterval(() => { void this.refresh(false) }, this.options.checkIntervalMs)
      // 不要因为这个定时器把进程吊住（CLI 里尤其明显）。
      this.timer.unref?.()
    }
    return () => {
      if (this.timer !== undefined) clearInterval(this.timer)
      this.timer = undefined
    }
  }

  /** 当前授权码（页面显示用，只显示尾四位以外打码）。 */
  async currentKey(): Promise<string> {
    return (await this.ensureLoaded()).key
  }

  /** 当前生效的授权服务器地址：授权文件里的优先，其次插件配置。 */
  async currentServerUrl(): Promise<string> {
    const state = await this.ensureLoaded()
    return state.serverUrl ?? this.options.serverUrl
  }

  /** 改授权服务器地址并立刻复核一次。 */
  async setServerUrl(rawUrl: string): Promise<LicenseView> {
    const trimmed = rawUrl.trim().replace(/\/+$/u, '')
    return this.serial(async () => {
      const state = await this.ensureLoaded()
      if (trimmed === '') delete state.serverUrl
      else state.serverUrl = trimmed
      state.lastError = undefined
      await this.persist(state)
      if (state.key !== '') await this.check(state, true)
      this.emit()
      return this.snapshotFrom(state)
    })
  }

  /** 写入 / 更换授权码，并立刻联网校验。 */
  async setKey(key: string): Promise<LicenseView> {
    const trimmed = key.trim()
    return this.serial(async () => {
      const state = await this.ensureLoaded()
      state.key = trimmed
      state.token = undefined
      state.lastCheckAt = undefined
      state.lastError = undefined
      await this.persist(state)
      if (trimmed !== '') await this.check(state, true)
      this.emit()
      return this.snapshotFrom(state)
    })
  }

  /** 清空授权码。 */
  async clearKey(): Promise<LicenseView> {
    return this.serial(async () => {
      const state = await this.ensureLoaded()
      state.key = ''
      state.token = undefined
      state.lastCheckAt = undefined
      state.lastError = undefined
      await this.persist(state)
      this.emit()
      return this.snapshotFrom(state)
    })
  }

  /** 立即联网复核（页面的「重新校验」按钮、以及定时器）。 */
  async refresh(force: boolean): Promise<LicenseView> {
    return this.serial(async () => {
      const state = await this.ensureLoaded()
      if (state.key === '') return this.snapshotFrom(state)
      // 令牌还有效且不是强制刷新时，只按间隔复查，避免每次开页面都打一次服务器。
      const payload = state.token === undefined ? undefined : verifyToken(state.token)
      const fresh = payload?.exp !== undefined && payload.exp > Date.now()
      const since = state.lastCheckAt === undefined ? Number.POSITIVE_INFINITY : Date.now() - state.lastCheckAt
      if (!force && fresh && since < this.options.checkIntervalMs) return this.snapshotFrom(state)
      await this.check(state, force)
      this.emit()
      return this.snapshotFrom(state)
    })
  }

  /** 打一次服务器，成功就换新令牌。任何失败都只记录，不抛。 */
  private async check(state: LicenseFile, force: boolean): Promise<void> {
    if (state.key === '') return
    const serverUrl = state.serverUrl ?? this.options.serverUrl
    if (serverUrl === '') {
      state.lastError = '未配置授权服务器，只校验本地令牌'
      return
    }
    let url: URL
    try {
      url = new URL('/v1/verify', serverUrl)
    } catch {
      state.lastError = `授权服务器地址不合法：${serverUrl}`
      return
    }
    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ key: state.key, product: 'ai-video-canvas', force }),
        signal: AbortSignal.timeout(this.options.timeoutMs),
      })
      if (response.status === 404) {
        // 旧版本服务器没有这个端点：保留本地令牌，只记一条说明。
        state.lastError = '授权服务器不支持校验端点'
        return
      }
      const body = await response.json().catch(() => undefined) as
        { token?: unknown; error?: unknown; message?: unknown } | undefined
      const token = typeof body?.token === 'string' ? body.token : undefined
      if (!response.ok || token === undefined) {
        const message = typeof body?.message === 'string'
          ? body.message
          : typeof body?.error === 'string' ? body.error : `HTTP ${String(response.status)}`
        state.lastError = message
        // 服务器明确说这个授权码无效（401/403）时，把旧令牌也丢掉 —— 否则用户
        // 换了个错码，旧令牌还在替它说话，页面会显示「已授权但校验失败」。
        if (response.status === 401 || response.status === 403) {
          state.token = undefined
          state.lastCheckAt = Date.now()
        }
        await this.persist(state)
        return
      }
      // 只有验签通过的令牌才落盘：服务器发来一坨读不懂的东西不该覆盖掉可用的旧令牌。
      if (verifyToken(token) === undefined) {
        state.lastError = '服务器返回的令牌验签失败'
        await this.persist(state)
        return
      }
      state.token = token
      state.lastCheckAt = Date.now()
      state.lastError = undefined
      await this.persist(state)
    } catch (error: unknown) {
      const reason = error instanceof Error ? error.message : String(error)
      state.lastError = `联网校验失败：${reason}`
      this.options.logger?.warn(`授权校验失败：${reason}`)
      await this.persist(state)
    }
  }

  private async persist(state: LicenseFile): Promise<void> {
    this.state = state
    try {
      await writeJson(dataPath('license.json'), state)
    } catch {
      // 写盘失败不该让「这一秒能不能用」变成崩：内存里已经有结论了。
    }
  }

  /** 同步快照：路由和页面都只用这一个出口。 */
  snapshot(): LicenseView {
    return this.state === undefined ? emptyView('none', '尚未配置授权码') : this.snapshotFrom(this.state)
  }

  /** 当前配置/授权的服务器地址（同步读，页面显示用）。 */
  serverUrlOf(): string {
    return this.state?.serverUrl ?? this.options.serverUrl
  }

  /** 由一份授权文件算出视图 —— 这就是全部判定逻辑。 */
  snapshotFrom(state: LicenseFile): LicenseView {
    if (state.key === '') return emptyView('none', '尚未配置授权码：设置后解锁拆分镜、资产库、并发生成与关键帧时间轴。')
    if (state.token === undefined) {
      return emptyView('invalid', state.lastError ?? '授权码无效或已过期，请重新输入。')
    }
    const payload = verifyToken(state.token)
    if (payload === undefined) return emptyView('invalid', '授权令牌验签失败（可能被改动过），请重新校验。')
    const now = Date.now()
    const exp = typeof payload.exp === 'number' ? payload.exp : undefined
    if (exp === undefined) return emptyView('invalid', '授权令牌缺少到期时间，视为无效。')
    const features = featuresOf(payload)
    const maxConcurrent = Math.max(1, Math.round(payload.maxConcurrent ?? 1))
    const maxShots = Math.max(1, Math.round(payload.maxShots ?? 50))
    const base: LicenseView = {
      state: 'active',
      features,
      maxConcurrent,
      maxShots,
      message: '已授权',
    }
    if (payload.sub !== undefined) base.subject = payload.sub
    if (payload.plan !== undefined) base.plan = payload.plan
    if (payload.credits !== undefined) base.credits = payload.credits
    base.expiresAt = exp
    if (state.lastCheckAt !== undefined) base.checkedAt = state.lastCheckAt

    if (now <= exp) {
      // 离线也照常可用；只是把「多久没联网了」说出来，免得用户以为是服务器断供。
      if (state.lastError !== undefined) base.message = `已授权（${state.lastError}）`
      else base.message = '已授权'
      // 并发上限也受本次运行的「在线状态」影响？不 —— 拿到的令牌就是契约。
      return base
    }
    const graceEndsAt = exp + Math.max(0, this.options.graceDays) * 24 * 60 * 60 * 1000
    if (now <= graceEndsAt) {
      const days = Math.ceil((graceEndsAt - now) / (24 * 60 * 60 * 1000))
      return {
        ...base,
        state: 'grace',
        // 宽限期照常给功能，但并发压到 1：让人能把手上这版收尾，而不是继续开批量。
        maxConcurrent: 1,
        graceEndsAt,
        message: `已到期，续费宽限期还剩 ${String(days)} 天（并发限制为 1）`,
      }
    }
    return {
      ...emptyView('expired', '授权已过期，生成与时间轴已停用；续费后点「重新校验」即可恢复。'),
      subject: base.subject,
      plan: base.plan,
      expiresAt: exp,
      checkedAt: base.checkedAt,
    }
  }

  /** 某一项功能现在能不能用。路由层的每个写操作都走它。 */
  allows(feature: keyof LicenseFeatures): boolean {
    return this.snapshot().features[feature] === true
  }
}
