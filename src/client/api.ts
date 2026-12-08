/**
 * 页面用的小工具：请求、格式化、以及一个够用的状态钩子。
 *
 * 这个文件是整个浏览器端唯一知道「接口长什么样」的地方 —— 组件只调这里导出的函数，
 * 不自己拼路径、不自己解析错误。改一个接口形状时只改一处。
 *
 * @module dsh-ai-video-canvas/client/api
 */
import type {
  Asset, AssetKind, LicenseView, Project, ProjectSummary, ProviderModel, QueueSnapshot, Shot, StatusDocument,
} from '../protocol.ts'
import { PATHS, projectPath, shotGeneratePath, shotPath } from '../protocol.ts'

/** 接口错误，带着状态码和一句能给用户看的话。 */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
    readonly feature?: string,
  ) {
    super(message)
    this.name = 'ApiError'
  }
}

/** 发一次请求。 */
async function call<T>(path: string, init: RequestInit = {}): Promise<T> {
  let response: Response
  try {
    response = await fetch(path, {
      credentials: 'same-origin',
      headers: init.body === undefined ? {} : { 'content-type': 'application/json' },
      ...init,
    })
  } catch (error: unknown) {
    throw new ApiError(0, `请求失败：${error instanceof Error ? error.message : String(error)}`)
  }
  const text = await response.text()
  let body: unknown
  try {
    body = text === '' ? undefined : JSON.parse(text) as unknown
  } catch {
    throw new ApiError(response.status, `服务器返回了无法解析的内容（HTTP ${String(response.status)}）`)
  }
  if (!response.ok) {
    const record = body !== null && typeof body === 'object' ? body as Record<string, unknown> : {}
    const message = typeof record['message'] === 'string'
      ? record['message']
      : typeof record['error'] === 'string' ? record['error'] : `HTTP ${String(response.status)}`
    const error = new ApiError(response.status, message, typeof record['feature'] === 'string' ? record['feature'] : undefined)
    throw error
  }
  return body as T
}

function post<T>(path: string, body?: unknown): Promise<T> {
  return call<T>(path, { method: 'POST', body: body === undefined ? undefined : JSON.stringify(body) })
}

function patch<T>(path: string, body: unknown): Promise<T> {
  return call<T>(path, { method: 'PATCH', body: JSON.stringify(body) })
}

function remove<T>(path: string): Promise<T> {
  return call<T>(path, { method: 'DELETE' })
}

/* --------------------------------------------------------------- 接口 */

export const api = {
  status: (): Promise<StatusDocument> => call<StatusDocument>(PATHS.status),
  license: (): Promise<LicenseView> => post<LicenseView>(PATHS.license, { action: 'read' }),
  setLicense: (key: string, serverUrl?: string): Promise<LicenseView> =>
    post<LicenseView>(PATHS.license, serverUrl === undefined ? { action: 'set', key } : { action: 'set', key, serverUrl }),
  setLicenseServer: (serverUrl: string): Promise<LicenseView> =>
    post<LicenseView>(PATHS.license, { action: 'server', serverUrl }),
  clearLicense: (): Promise<LicenseView> => post<LicenseView>(PATHS.license, { action: 'clear' }),
  refreshLicense: (): Promise<LicenseView> => post<LicenseView>(PATHS.licenseRefresh),

  projects: (): Promise<{ projects: ProjectSummary[] }> => call(PATHS.projects),
  createProject: (title: string): Promise<{ project: Project }> => post(PATHS.projects, { title }),
  project: (id: string): Promise<{ project: Project; queue: number }> => call(projectPath(id)),
  patchProject: (id: string, body: Record<string, unknown>): Promise<{ project: Project }> => patch(projectPath(id), body),
  deleteProject: (id: string): Promise<{ ok: boolean }> => remove(projectPath(id)),

  addShot: (projectId: string, body: Record<string, unknown> = {}): Promise<{ shot: Shot }> => post(`${projectPath(projectId)}/shots`, body),
  patchShot: (projectId: string, shotId: string, body: Record<string, unknown>): Promise<{ shot: Shot }> =>
    patch(shotPath(projectId, shotId), body),
  deleteShot: (projectId: string, shotId: string): Promise<{ ok: boolean }> => remove(shotPath(projectId, shotId)),
  generate: (projectId: string, shotId: string, body: { model?: string; count?: number; seed?: number }): Promise<{ jobs: unknown[]; queue: QueueSnapshot }> =>
    post(shotGeneratePath(projectId, shotId), body),
  selectTake: (projectId: string, shotId: string, takeId: string): Promise<{ ok: boolean }> =>
    post(`${shotPath(projectId, shotId)}/select`, { takeId }),
  deleteTake: (projectId: string, shotId: string, takeId: string): Promise<{ ok: boolean }> =>
    remove(`${shotPath(projectId, shotId)}/takes/${encodeURIComponent(takeId)}`),

  addKeyframe: (projectId: string, shotId: string, body: { atMs: number; assetId?: string; image?: string; note?: string }): Promise<{ keyframes: Shot['keyframes'] }> =>
    post(`${shotPath(projectId, shotId)}/keyframes`, body),
  patchKeyframe: (projectId: string, shotId: string, keyframeId: string, body: { atMs?: number; assetId?: string; image?: string; note?: string }): Promise<{ keyframes: Shot['keyframes'] }> =>
    patch(`${shotPath(projectId, shotId)}/keyframes/${encodeURIComponent(keyframeId)}`, body),
  deleteKeyframe: (projectId: string, shotId: string, keyframeId: string): Promise<{ keyframes: Shot['keyframes'] }> =>
    remove(`${shotPath(projectId, shotId)}/keyframes/${encodeURIComponent(keyframeId)}`),

  addAsset: (projectId: string, body: { kind: AssetKind; name: string; description?: string; cover?: string; tags?: string[] }): Promise<{ asset: Asset }> =>
    post(`${projectPath(projectId)}/assets`, body),
  patchAsset: (projectId: string, assetId: string, body: Record<string, unknown>): Promise<{ asset: Asset }> =>
    patch(`${projectPath(projectId)}/assets/${encodeURIComponent(assetId)}`, body),
  deleteAsset: (projectId: string, assetId: string): Promise<{ ok: boolean }> =>
    remove(`${projectPath(projectId)}/assets/${encodeURIComponent(assetId)}`),
  addAssetVersion: (projectId: string, assetId: string, body: { image: string; note?: string; source?: string }): Promise<{ asset: Asset }> =>
    post(`${projectPath(projectId)}/assets/${encodeURIComponent(assetId)}/versions`, body),

  split: (projectId: string, script: string, apply: boolean): Promise<{ shots: Shot[]; scenes: number; dropped: number }> =>
    post(`${projectPath(projectId)}/split`, { script, apply }),
  importAnalysis: (projectId: string, analysis: unknown): Promise<{ addedShots: number; addedAssets: number }> =>
    post(`${projectPath(projectId)}/import`, { analysis }),

  queue: (): Promise<QueueSnapshot> => call(PATHS.queue),
  queueControl: (body: Record<string, unknown>): Promise<{ queue?: QueueSnapshot; paused?: boolean; concurrency?: number; cancelled?: boolean }> =>
    post(PATHS.queueControl, body),
  clearFinished: (): Promise<{ removed: number; queue: QueueSnapshot }> => remove(PATHS.queue),
  models: (): Promise<{ models: ProviderModel[] }> => call(PATHS.providers),
}

/* --------------------------------------------------------------- 格式化 */

/** `3.2s` / `1:04`. */
export function formatDuration(ms: number): string {
  if (ms < 60_000) return `${(ms / 1000).toFixed(1)}s`
  const total = Math.round(ms / 1000)
  return `${String(Math.floor(total / 60))}:${String(total % 60).padStart(2, '0')}`
}

/** 时间戳 → `2026-12-08 18:20`。 */
export function formatTime(stamp: number | undefined): string {
  if (stamp === undefined) return '—'
  const date = new Date(stamp)
  const pad = (value: number): string => String(value).padStart(2, '0')
  return `${String(date.getFullYear())}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`
}

/** 剩余天数（向上取整）。 */
export function daysLeft(stamp: number | undefined): number | undefined {
  if (stamp === undefined) return undefined
  return Math.ceil((stamp - Date.now()) / (24 * 60 * 60 * 1000))
}

/**
 * 一个极简的订阅式状态：`useSyncExternalStore` 的搭档。
 *
 * 用它而不是在每个组件里各写一遍 useState + useEffect：页面上有六七块数据要按 1.5s
 * 轮询，各写一遍的结果是六条独立定时器，一条挂了没人知道。
 */
export class Box<T> {
  private value: T
  private readonly listeners = new Set<() => void>()

  constructor(initial: T) {
    this.value = initial
  }

  get(): T {
    return this.value
  }

  set(next: T): void {
    if (Object.is(this.value, next)) return
    this.value = next
    for (const listener of this.listeners) listener()
  }

  subscribe(listener: () => void): () => void {
    this.listeners.add(listener)
    return () => { this.listeners.delete(listener) }
  }
}

/** 读一个文件为 data URI（不经过服务器）。 */
export function fileToDataUri(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => { resolve(typeof reader.result === 'string' ? reader.result : '') }
    reader.onerror = () => { reject(reader.error ?? new Error('读取文件失败')) }
    reader.readAsDataURL(file)
  })
}
