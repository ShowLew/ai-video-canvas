/**
 * 宿主端与浏览器端共享的「契约」：路由常量、线上 JSON 形状、镜头字段的取值表。
 *
 * 这个文件**不能** import 任何 node 内置模块 —— 浏览器 bundle 会把它整个打进去，
 * 一句 `import { join } from 'node:path'` 就会让页面在渲染前崩掉。
 *
 * @module dsh-ai-video-canvas/protocol
 */

/** 插件自己的路由前缀。DSH 0.2.x 把 `/plugins/` 留给了客户端模块服务器，所以另起一个。 */
export const ROUTE_PREFIX = '/dsh-ai-video-canvas'

export const PATHS = {
  status: `${ROUTE_PREFIX}/status`,
  projects: `${ROUTE_PREFIX}/projects`,
  license: `${ROUTE_PREFIX}/license`,
  licenseRefresh: `${ROUTE_PREFIX}/license/refresh`,
  queue: `${ROUTE_PREFIX}/queue`,
  queueControl: `${ROUTE_PREFIX}/queue/control`,
  providers: `${ROUTE_PREFIX}/providers`,
  split: `${ROUTE_PREFIX}/split`,
  importAnalysis: `${ROUTE_PREFIX}/import`,
} as const

/** 单个 project 的资源路径。 */
export function projectPath(id: string): string {
  return `${ROUTE_PREFIX}/projects/${encodeURIComponent(id)}`
}
export function projectAssetsPath(id: string): string {
  return `${ROUTE_PREFIX}/projects/${encodeURIComponent(id)}/assets`
}
export function shotPath(projectId: string, shotId: string): string {
  return `${ROUTE_PREFIX}/projects/${encodeURIComponent(projectId)}/shots/${encodeURIComponent(shotId)}`
}
export function shotGeneratePath(projectId: string, shotId: string): string {
  return `${shotPath(projectId, shotId)}/generate`
}
export function shotTakePath(projectId: string, shotId: string, takeId: string): string {
  return `${shotPath(projectId, shotId)}/takes/${encodeURIComponent(takeId)}`
}
export function queueJobPath(jobId: string): string {
  return `${ROUTE_PREFIX}/queue/${encodeURIComponent(jobId)}`
}

/* ------------------------------------------------------------------ 镜头字段 */

export const SHOT_SIZES = ['远景', '全景', '中景', '近景', '特写', '大特写'] as const
export type ShotSize = (typeof SHOT_SIZES)[number]

export const CAMERA_ANGLES = ['平视', '俯拍', '仰拍', '过肩', '主观', '鸟瞰'] as const
export type CameraAngle = (typeof CAMERA_ANGLES)[number]

export const CAMERA_MOVES = ['固定', '推', '拉', '摇', '移', '跟', '升降', '手持', '环绕'] as const
export type CameraMove = (typeof CAMERA_MOVES)[number]

export const TRANSITIONS = ['切', '叠化', '淡入淡出', '划像', '匹配剪辑'] as const
export type Transition = (typeof TRANSITIONS)[number]

/** 资产类别：角色 / 场景 / 道具 / 音色 / 动作。 */
export const ASSET_KINDS = ['character', 'scene', 'prop', 'voice', 'action'] as const
export type AssetKind = (typeof ASSET_KINDS)[number]

export const ASSET_KIND_LABEL: Record<AssetKind, string> = {
  character: '角色',
  scene: '场景',
  prop: '道具',
  voice: '音色',
  action: '动作',
}

/** 一条产物的状态。`queued` 之前还有 `draft`（尚未提交生成）。 */
export const TAKE_STATES = ['draft', 'queued', 'running', 'succeeded', 'failed', 'cancelled'] as const
export type TakeState = (typeof TAKE_STATES)[number]

export const JOB_STATES = ['queued', 'running', 'succeeded', 'failed', 'cancelled'] as const
export type JobState = (typeof JOB_STATES)[number]

/* ------------------------------------------------------------------ 线上类型 */

/** 关键帧：时间轴上的一颗钉子，可以绑一张资产参考图。 */
export interface Keyframe {
  id: string
  /** 在镜头内的相对时间（毫秒）。 */
  atMs: number
  /** 绑定的资产（角色/场景/道具）id。 */
  assetId?: string
  /** 直接给的一张图（data URI 或 http URL）。 */
  image?: string
  note?: string
}

/** 一次生成尝试的产物。 */
export interface Take {
  id: string
  provider: string
  model: string
  state: TakeState
  /** 0..1 */
  progress: number
  createdAt: number
  startedAt?: number
  finishedAt?: number
  /** 产物地址（http(s) 或 data URI）。 */
  url?: string
  /** 预览用的静帧（首帧）。 */
  poster?: string
  error?: string
  /** 本次消耗的积分。 */
  cost?: number
  seed?: number
}

/** 一个分镜（镜头）。字段对齐 Boords 的 shot field。 */
export interface Shot {
  id: string
  /** 在项目内的顺序，从 1 开始。 */
  index: number
  /** 剧本里的场次号（1-3 这种），可空。 */
  scene?: string
  /** 一句话标题。 */
  title: string
  shotSize: ShotSize
  cameraAngle: CameraAngle
  cameraMove: CameraMove
  /** 时长（毫秒）。 */
  durationMs: number
  dialogue?: string
  sfx?: string
  transition: Transition
  /** 正向提示词。 */
  prompt: string
  negativePrompt?: string
  /** 引用的资产 id（角色一致性靠它）。 */
  assetIds: string[]
  /** 时间轴上的关键帧。 */
  keyframes: Keyframe[]
  /** 生成出来的产物，挑一条作为采用版。 */
  takes: Take[]
  /** 被采用的那条 take。 */
  selectedTakeId?: string
  /** 备注 / 导演阐述。 */
  note?: string
}

export interface AssetVersion {
  id: string
  createdAt: number
  /** 参考图（data URI 或 http URL）。 */
  image?: string
  note?: string
  /** 这一版是哪次生成 / 哪个模型产出的。 */
  source?: string
}

/** 资产：角色 / 场景 / 道具 / 音色 / 动作。 */
export interface Asset {
  id: string
  kind: AssetKind
  name: string
  /** 一句话描述，进提示词用。 */
  description?: string
  tags: string[]
  /** 主参考图。 */
  cover?: string
  /** 版本链，最后一个是当前版。 */
  versions: AssetVersion[]
  createdAt: number
  updatedAt: number
}

/** 剧集（长剧按集编排）。MVP 里每集就是一个 project 的 section。 */
export interface Episode {
  id: string
  title: string
  /** 该集包含的镜头 id，按顺序。 */
  shotIds: string[]
}

export interface Project {
  id: string
  title: string
  logline?: string
  /** 原始剧本 / 一句话描述。 */
  script: string
  fps: number
  /** 画幅，例如 16:9 / 9:16 / 2.39:1。 */
  aspect: string
  episodes: Episode[]
  shots: Shot[]
  assets: Asset[]
  createdAt: number
  updatedAt: number
}

/* ------------------------------------------------------------------- 队列 */

export interface QueueJob {
  id: string
  projectId: string
  shotId: string
  takeId: string
  provider: string
  model: string
  state: JobState
  /** 数字越小越优先。 */
  priority: number
  attempts: number
  maxAttempts: number
  createdAt: number
  startedAt?: number
  finishedAt?: number
  progress: number
  error?: string
  cost?: number
}

export interface QueueSnapshot {
  jobs: QueueJob[]
  concurrency: number
  paused: boolean
  /** 运行中的任务数。 */
  running: number
  /** 排队中的任务数。 */
  waiting: number
}

/* ----------------------------------------------------------------- 授权 */

export type LicenseState = 'none' | 'active' | 'grace' | 'expired' | 'invalid'

/** 授权方案里的功能开关。缺失一律按 false 处理 —— 少开比错开安全。 */
export interface LicenseFeatures {
  /** 拆分镜。 */
  storyboard: boolean
  /** 资产库。 */
  assets: boolean
  /** 并发生成。 */
  generate: boolean
  /** 关键帧时间轴。 */
  timeline: boolean
  /** 视频反解析导入。 */
  reverseParse: boolean
  /** 自定义模型路由。 */
  routing: boolean
}

export const FEATURE_KEYS: ReadonlyArray<keyof LicenseFeatures> = [
  'storyboard', 'assets', 'generate', 'timeline', 'reverseParse', 'routing',
]

export const FEATURE_LABEL: Record<keyof LicenseFeatures, string> = {
  storyboard: '拆分镜',
  assets: '资产库',
  generate: '并发生成',
  timeline: '关键帧时间轴',
  reverseParse: '视频反解析导入',
  routing: '多模型路由',
}

export interface LicenseView {
  state: LicenseState
  /** 买家 / 组织名，仅展示。 */
  subject?: string
  plan?: string
  /** 到期时间（毫秒时间戳）。 */
  expiresAt?: number
  /** 最近一次成功校验的时间。 */
  checkedAt?: number
  /** 宽限期结束时间（仅 state === 'grace' 时有意义）。 */
  graceEndsAt?: number
  features: LicenseFeatures
  /** 并发上限。 */
  maxConcurrent: number
  /** 每个项目最多几个镜头。 */
  maxShots: number
  /** 剩余积分（服务端下发，仅展示）。 */
  credits?: number
  /** 给用户看的一句话说明。 */
  message: string
  /** 当前生效的授权服务器地址（空字符串表示只校验本地令牌）。 */
  serverUrl?: string
}

/* ----------------------------------------------------------------- 状态文档 */

export interface ProjectSummary {
  id: string
  title: string
  shotCount: number
  assetCount: number
  /** 有几条产物可用。 */
  generatedCount: number
  updatedAt: number
}

export interface ProviderModel {
  id: string
  label: string
  provider: string
  /** 积分 / 次。 */
  cost: number
  /** 支持的时长上限（毫秒）。0 表示不限。 */
  maxDurationMs: number
}

export interface StatusDocument {
  version: string
  license: LicenseView
  projects: ProjectSummary[]
  queue: QueueSnapshot
  models: ProviderModel[]
  /** 生成的默认并发。 */
  defaultConcurrency: number
}

/** 视频反解析的导入文档 —— 外部工具（或人）产出的结构化结果。 */
export interface AnalysisImport {
  title?: string
  logline?: string
  script?: string
  fps?: number
  aspect?: string
  shots?: Array<Partial<Shot> & { title?: string }>
  assets?: Array<Partial<Asset> & { name?: string }>
}

/** 把任何 unknown 收成对象，读不出来就是空对象 —— 路由里到处要用。 */
export function asRecord(value: unknown): Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    ? value as Record<string, unknown>
    : {}
}
