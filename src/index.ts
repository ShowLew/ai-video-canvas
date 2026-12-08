/**
 * Host 侧入口。
 *
 * 三件事，按这个顺序：
 *
 * 1. 读插件配置（授权服务器、并发、厂商模型表、厂商通道）。
 * 2. 组装三个运行时对象：项目仓库、授权管理器、生成队列。它们都是单例 —— 路由、
 *    页面和队列共享同一份缓存，否则「队列回写进度」和「页面回改字段」会互相覆盖。
 * 3. 挂路由。`webServer` 是可选服务，没有它（headless profile）插件照样加载，
 *    只是页面拿不到数据 —— 比起让整条插件注册失败，这是更好的降级。
 *
 * 插件**不**往 profile 的 settings 文档里写东西：剧本、资产图、产物地址都是大块内容，
 * 走插件自己的数据目录（`~/.dsh/.ai-video-canvas/`）。
 *
 * @module dsh-ai-video-canvas
 */
import type { Context } from '@deepseek-ai/cordis'
import z from '@deepseek-ai/schemastery'
import { LicenseManager } from './license.ts'
import type { LicenseFeatures } from './protocol.ts'
import { ProjectRepo } from './projects.ts'
import { createBackend, findFfmpeg } from './backend.ts'
import { modelsFromConfig } from './providers.ts'
import { GenerationQueue } from './queue.ts'
import { registerRoutes } from './routes.ts'
import { artifactDir } from './artifact.ts'

/** 配置形状（显式标注，否则 dts 会把 cosmokit 的内部类型带进声明文件）。 */
export type SchemasteryConfig = {
  licenseServerUrl: string
  licenseGraceDays: number
  licenseCheckHours: number
  defaultConcurrency: number
  models: Array<{ provider: string; model: string; label: string; cost: number; maxDurationMs: number }>
  vendors: Array<{
    provider: string
    endpoint: string
    statusUrl: string
    authHeader: string
    authValue: string
    taskIdPath: string
    urlPath: string
    pollIntervalMs: number
    pollTimeoutMs: number
  }>
  ffmpegPath: string
}

/** 一条厂商通道的配置形状。 */
const VendorSchema = z.object({
  provider: z.string().description('厂商 id，和模型表里的 provider 对应'),
  endpoint: z.string().default('').description('提交任务的地址'),
  statusUrl: z.string().default('').description('查询任务的地址模板，支持 {taskId}'),
  authHeader: z.string().default('').description('鉴权头名字，例如 Authorization'),
  authValue: z.string().default('').description('鉴权头的值'),
  taskIdPath: z.string().default('task_id').description('从提交响应里取任务 id 的路径'),
  urlPath: z.string().default('url').description('从结果里取产物地址的路径'),
  pollIntervalMs: z.number().default(3000).description('轮询间隔（毫秒）'),
  pollTimeoutMs: z.number().default(300000).description('轮询超时（毫秒）'),
})

const ModelRowSchema = z.object({
  provider: z.string().description('厂商 id'),
  model: z.string().description('厂商侧的模型 id'),
  label: z.string().default('').description('页面上的显示名'),
  cost: z.number().default(0).description('每次生成的积分'),
  maxDurationMs: z.number().default(0).description('时长上限（毫秒），0 表示不限'),
})

/** 插件配置。 */
export const Config: z<SchemasteryConfig> = z.object({
  licenseServerUrl: z.string().default('')
    .description('授权服务器地址，例如 `http://127.0.0.1:8787`。留空则只校验本地令牌（断网可用，但无法续期）。'),
  licenseGraceDays: z.number().default(7)
    .description('到期后的宽限天数：这期间功能照常，但并发压到 1。'),
  licenseCheckHours: z.number().default(6)
    .description('定时联网复核的间隔（小时）。'),
  defaultConcurrency: z.number().default(3)
    .description('默认并发生成数；实际值还受授权里的 maxConcurrent 限制。'),
  models: z.array(ModelRowSchema).default([])
    .description('可用的生成模型。内置的本机预览始终可用，这里填的是外部厂商。'),
  vendors: z.array(VendorSchema).default([])
    .description('外部厂商通道：提交地址、鉴权、以及从响应里取产物地址的字段路径。'),
  ffmpegPath: z.string().default('')
    .description('ffmpeg 可执行文件路径。留空则在常见位置自动探测；找不到时预览模型输出静帧。'),
})

/** 配置类型。 */
export interface PluginConfig {
  licenseServerUrl?: string
  licenseGraceDays?: number
  licenseCheckHours?: number
  defaultConcurrency?: number
  models?: Array<{ provider: string; model: string; label?: string; cost?: number; maxDurationMs?: number }>
  vendors?: Array<{
    provider: string
    endpoint?: string
    statusUrl?: string
    authHeader?: string
    authValue?: string
    taskIdPath?: string
    urlPath?: string
    pollIntervalMs?: number
    pollTimeoutMs?: number
  }>
  ffmpegPath?: string
}

/** 插件版本，页面上显示。 */
export const PLUGIN_VERSION = '0.1.0'

/** 宿主插件名。 */
export const name = 'llm-ai-video-canvas'

/**
 * `webServer` 是这个插件唯一需要的宿主服务。
 *
 * 声明成数组（必填）：浏览器页面靠它的路由拿数据，没有它插件等于空壳。真正处理
 * 「没有 webServer 的组合」是在 `apply` 里用 `ctx.inject` 延迟等待 —— 服务到齐才挂路由，
 * 比让整条插件注册失败好。
 */
export const inject = ['webServer']

/** ffmpeg 的常见位置（macOS 上从 Finder 启动的进程 PATH 很短，所以列死路径）。 */
const FFMPEG_CANDIDATES = [
  '/opt/homebrew/bin/ffmpeg',
  '/usr/local/bin/ffmpeg',
  '/usr/bin/ffmpeg',
  'ffmpeg',
]

/** 把配置里的模型行收成目录。 */
function modelsOf(config: PluginConfig) {
  return modelsFromConfig(config.models ?? [])
}

/**
 * 启动插件。
 *
 * 全部注册都走 `ctx.effect`：插件卸载 / 热重载时，路由和定时器会被清掉，
 * 不会在同一个路径上留下第二个 handler。
 */
export function apply(ctx: Context, config: PluginConfig = {}): void {
  const repo = new ProjectRepo()
  const logger = {
    warn: (message: string): void => { ctx.logger?.warn?.(`[ai-video-canvas] ${message}`) },
    info: (message: string): void => { ctx.logger?.info?.(`[ai-video-canvas] ${message}`) },
  }

  const license = new LicenseManager({
    serverUrl: typeof config.licenseServerUrl === 'string' ? config.licenseServerUrl : '',
    graceDays: typeof config.licenseGraceDays === 'number' ? Math.max(0, config.licenseGraceDays) : 7,
    checkIntervalMs: Math.max(1, typeof config.licenseCheckHours === 'number' ? config.licenseCheckHours : 6) * 60 * 60 * 1000,
    timeoutMs: 15_000,
    logger,
  })
  ctx.effect(() => license.start())

  /** 每次生成时读一次授权：用户在页面上续了费，不该等重启才放开并发。 */
  const concurrencyLimit = (): number => {
    const view = license.snapshot()
    const allowed = view.features.generate ? view.maxConcurrent : 0
    return Math.max(1, allowed)
  }

  const ffmpeg = typeof config.ffmpegPath === 'string' && config.ffmpegPath.trim() !== ''
    ? config.ffmpegPath.trim()
    : findFfmpeg(FFMPEG_CANDIDATES)

  const backend = createBackend({
    ffmpegPath: ffmpeg === 'ffmpeg' ? undefined : ffmpeg,
    vendors: (config.vendors ?? []).map(vendor => ({
      provider: vendor.provider,
      ...vendor.endpoint === undefined ? {} : { endpoint: vendor.endpoint },
      ...vendor.statusUrl === undefined ? {} : { statusUrl: vendor.statusUrl },
      ...vendor.authHeader === undefined ? {} : { authHeader: vendor.authHeader },
      ...vendor.authValue === undefined ? {} : { authValue: vendor.authValue },
      ...vendor.taskIdPath === undefined ? {} : { taskIdPath: vendor.taskIdPath },
      ...vendor.urlPath === undefined ? {} : { urlPath: vendor.urlPath },
      ...vendor.pollIntervalMs === undefined ? {} : { pollIntervalMs: vendor.pollIntervalMs },
      ...vendor.pollTimeoutMs === undefined ? {} : { pollTimeoutMs: vendor.pollTimeoutMs },
    })),
    artifactDir: artifactDir(),
    artifactRoute: '/dsh-ai-video-canvas',
    logger,
  })

  const defaultConcurrency = Math.max(1, Math.round(config.defaultConcurrency ?? 3))
  const queue = new GenerationQueue({
    repo,
    backend,
    concurrency: Math.min(defaultConcurrency, concurrencyLimit()),
    concurrencyLimit,
    retryBackoffMs: 1200,
    logger,
  })
  ctx.effect(() => () => { queue.dispose() })

  ctx.inject(['webServer'], (webCtx) => {
    try {
      registerRoutes(webCtx as unknown as Context, {
        repo,
        queue,
        license,
        models: () => modelsOf(config),
        version: PLUGIN_VERSION,
        defaultConcurrency,
      })
      logger.info(`routes mounted under /dsh-ai-video-canvas (ffmpeg=${ffmpeg ?? 'missing'})`)
    } catch (error: unknown) {
      logger.warn(`路由挂载失败：${error instanceof Error ? error.message : String(error)}`)
    }
  })
}

/** 授权功能位（供测试与将来的 CLI 使用）。 */
export type { LicenseFeatures }
