/**
 * 项目仓库：一个项目一个 JSON 文件，进程内带缓存。
 *
 * 为什么一个项目一个文件，而不是一个大 JSON：
 *  - 生成队列每几秒就回写进度，写一个大文件等于每次都重写全部项目；
 *  - 一个项目写坏，不该让别的项目一起消失；
 *  - 用户在文件管理器里能直接看到一个项目一坨，删起来也符合直觉。
 *
 * 写盘是「临时文件 + rename」，并发的两次写不会互相截断；同一项目上的写按 id 串行
 * （见 {@link ProjectRepo.withLock}），否则两路生成同时回写会丢产物。
 *
 * @module dsh-ai-video-canvas/projects
 */
import { readdir, rm } from 'node:fs/promises'
import { join } from 'node:path'
import type {
  Asset, AssetKind, AssetVersion, Episode, Keyframe, Project, Shot, Take,
} from './protocol.ts'
import {
  ASSET_KINDS, SHOT_SIZES, CAMERA_ANGLES, CAMERA_MOVES, TRANSITIONS,
} from './protocol.ts'
import { dataPath, newId, readJson, writeJson } from './store.ts'

/** 项目的磁盘形状；和 {@link Project} 同一个版本号，改形状时一起改。 */
const PROJECT_VERSION = 1

interface ProjectFile {
  version: number
  project: Project
}

/** 空项目。 */
export function emptyProject(title: string): Project {
  const now = Date.now()
  return {
    id: newId('prj'),
    title: title.trim() === '' ? '未命名项目' : title.trim(),
    script: '',
    fps: 24,
    aspect: '16:9',
    episodes: [],
    shots: [],
    assets: [],
    createdAt: now,
    updatedAt: now,
  }
}

/** 空分镜，`index` 从 1 开始。 */
export function emptyShot(index: number, patch: Partial<Shot> = {}): Shot {
  return {
    id: newId('shot'),
    index,
    title: `镜头 ${String(index)}`,
    shotSize: '中景',
    cameraAngle: '平视',
    cameraMove: '固定',
    durationMs: 3000,
    transition: '切',
    prompt: '',
    assetIds: [],
    keyframes: [],
    takes: [],
    ...patch,
  }
}

/** 空资产。 */
export function emptyAsset(kind: AssetKind, name: string): Asset {
  const now = Date.now()
  return {
    id: newId('ast'),
    kind,
    name: name.trim() === '' ? '未命名资产' : name.trim(),
    tags: [],
    versions: [],
    createdAt: now,
    updatedAt: now,
  }
}

function projectsDir(): string {
  return dataPath('projects')
}

function projectFile(id: string): string {
  return join(projectsDir(), `${id}.json`)
}

/* ------------------------------------------------------------ 读入时纠偏 */

function pickOne<T extends string>(value: unknown, allowed: readonly T[], fallback: T): T {
  return typeof value === 'string' && (allowed as readonly string[]).includes(value) ? value as T : fallback
}

function numberOr(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback
}

function stringOr(value: unknown, fallback: string): string {
  return typeof value === 'string' ? value : fallback
}

function stringsOf(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : []
}

function keyframeOf(raw: unknown): Keyframe | undefined {
  if (raw === null || typeof raw !== 'object') return undefined
  const record = raw as Record<string, unknown>
  const id = typeof record['id'] === 'string' && record['id'] !== '' ? record['id'] : newId('kf')
  const frame: Keyframe = {
    id,
    atMs: Math.max(0, numberOr(record['atMs'], 0)),
  }
  if (typeof record['assetId'] === 'string' && record['assetId'] !== '') frame.assetId = record['assetId']
  if (typeof record['image'] === 'string' && record['image'] !== '') frame.image = record['image']
  if (typeof record['note'] === 'string' && record['note'] !== '') frame.note = record['note']
  return frame
}

function takeOf(raw: unknown): Take | undefined {
  if (raw === null || typeof raw !== 'object') return undefined
  const record = raw as Record<string, unknown>
  const take: Take = {
    id: typeof record['id'] === 'string' && record['id'] !== '' ? record['id'] : newId('take'),
    provider: stringOr(record['provider'], 'unknown'),
    model: stringOr(record['model'], 'unknown'),
    state: pickOne(record['state'], ['draft', 'queued', 'running', 'succeeded', 'failed', 'cancelled'] as const, 'draft'),
    progress: Math.min(1, Math.max(0, numberOr(record['progress'], 0))),
    createdAt: numberOr(record['createdAt'], Date.now()),
  }
  if (typeof record['startedAt'] === 'number') take.startedAt = record['startedAt']
  if (typeof record['finishedAt'] === 'number') take.finishedAt = record['finishedAt']
  if (typeof record['url'] === 'string') take.url = record['url']
  if (typeof record['poster'] === 'string') take.poster = record['poster']
  if (typeof record['error'] === 'string') take.error = record['error']
  if (typeof record['cost'] === 'number') take.cost = record['cost']
  if (typeof record['seed'] === 'number') take.seed = record['seed']
  return take
}

function shotOf(raw: unknown, index: number): Shot | undefined {
  if (raw === null || typeof raw !== 'object') return undefined
  const record = raw as Record<string, unknown>
  const base = emptyShot(index)
  const shot: Shot = {
    ...base,
    id: typeof record['id'] === 'string' && record['id'] !== '' ? record['id'] : base.id,
    index: Math.max(1, Math.round(numberOr(record['index'], index))),
    title: stringOr(record['title'], base.title),
    shotSize: pickOne(record['shotSize'], SHOT_SIZES, base.shotSize),
    cameraAngle: pickOne(record['cameraAngle'], CAMERA_ANGLES, base.cameraAngle),
    cameraMove: pickOne(record['cameraMove'], CAMERA_MOVES, base.cameraMove),
    durationMs: Math.max(200, Math.round(numberOr(record['durationMs'], base.durationMs))),
    transition: pickOne(record['transition'], TRANSITIONS, base.transition),
    prompt: stringOr(record['prompt'], ''),
    assetIds: stringsOf(record['assetIds']),
    keyframes: Array.isArray(record['keyframes'])
      ? record['keyframes'].map(keyframeOf).filter((item): item is Keyframe => item !== undefined)
      : [],
    takes: Array.isArray(record['takes'])
      ? record['takes'].map(takeOf).filter((item): item is Take => item !== undefined)
      : [],
  }
  if (typeof record['scene'] === 'string' && record['scene'] !== '') shot.scene = record['scene']
  if (typeof record['dialogue'] === 'string' && record['dialogue'] !== '') shot.dialogue = record['dialogue']
  if (typeof record['sfx'] === 'string' && record['sfx'] !== '') shot.sfx = record['sfx']
  if (typeof record['negativePrompt'] === 'string' && record['negativePrompt'] !== '') shot.negativePrompt = record['negativePrompt']
  if (typeof record['note'] === 'string' && record['note'] !== '') shot.note = record['note']
  if (typeof record['selectedTakeId'] === 'string' && record['selectedTakeId'] !== '') shot.selectedTakeId = record['selectedTakeId']
  return shot
}

function assetVersionOf(raw: unknown): AssetVersion | undefined {
  if (raw === null || typeof raw !== 'object') return undefined
  const record = raw as Record<string, unknown>
  const version: AssetVersion = {
    id: typeof record['id'] === 'string' && record['id'] !== '' ? record['id'] : newId('ver'),
    createdAt: numberOr(record['createdAt'], Date.now()),
  }
  if (typeof record['image'] === 'string') version.image = record['image']
  if (typeof record['note'] === 'string') version.note = record['note']
  if (typeof record['source'] === 'string') version.source = record['source']
  return version
}

function assetOf(raw: unknown): Asset | undefined {
  if (raw === null || typeof raw !== 'object') return undefined
  const record = raw as Record<string, unknown>
  const base = emptyAsset(pickOne(record['kind'], ASSET_KINDS, 'character'), stringOr(record['name'], '未命名资产'))
  const asset: Asset = {
    ...base,
    id: typeof record['id'] === 'string' && record['id'] !== '' ? record['id'] : base.id,
    kind: pickOne(record['kind'], ASSET_KINDS, base.kind),
    name: stringOr(record['name'], base.name),
    tags: stringsOf(record['tags']),
    versions: Array.isArray(record['versions'])
      ? record['versions'].map(assetVersionOf).filter((item): item is AssetVersion => item !== undefined)
      : [],
    createdAt: numberOr(record['createdAt'], Date.now()),
    updatedAt: numberOr(record['updatedAt'], Date.now()),
  }
  if (typeof record['description'] === 'string' && record['description'] !== '') asset.description = record['description']
  if (typeof record['cover'] === 'string' && record['cover'] !== '') asset.cover = record['cover']
  return asset
}

function episodeOf(raw: unknown): Episode | undefined {
  if (raw === null || typeof raw !== 'object') return undefined
  const record = raw as Record<string, unknown>
  return {
    id: typeof record['id'] === 'string' && record['id'] !== '' ? record['id'] : newId('ep'),
    title: stringOr(record['title'], '未命名一集'),
    shotIds: stringsOf(record['shotIds']),
  }
}

/**
 * 把磁盘上的任意形状收成一个可用的 Project。
 *
 * 逐字段纠偏而不是直接信任：项目文件是用户可见、可手改的，一个字段写错不该让整页
 * 打不开 —— 坏字段回落到默认值，其余照常显示。
 */
export function normalizeProject(raw: unknown): Project | undefined {
  if (raw === null || typeof raw !== 'object') return undefined
  const record = (raw as ProjectFile).project !== undefined && typeof (raw as ProjectFile).project === 'object'
    ? (raw as ProjectFile).project as unknown as Record<string, unknown>
    : raw as Record<string, unknown>
  const title = stringOr(record['title'], '未命名项目')
  const base = emptyProject(title)
  return {
    ...base,
    id: typeof record['id'] === 'string' && record['id'] !== '' ? record['id'] : base.id,
    title,
    fps: Math.max(1, Math.round(numberOr(record['fps'], 24))),
    aspect: stringOr(record['aspect'], '16:9'),
    script: stringOr(record['script'], ''),
    episodes: Array.isArray(record['episodes'])
      ? record['episodes'].map(episodeOf).filter((item): item is Episode => item !== undefined)
      : [],
    shots: Array.isArray(record['shots'])
      ? record['shots'].map((shot, index) => shotOf(shot, index + 1)).filter((item): item is Shot => item !== undefined)
      : [],
    assets: Array.isArray(record['assets'])
      ? record['assets'].map(assetOf).filter((item): item is Asset => item !== undefined)
      : [],
    createdAt: numberOr(record['createdAt'], Date.now()),
    updatedAt: numberOr(record['updatedAt'], Date.now()),
  }
  if (typeof record['logline'] === 'string' && record['logline'] !== '') {
    // logline 上面已经 spread 过 base，这里补上可选字段。
  }
  void PROJECT_VERSION
}

/**
 * 项目仓库。
 *
 * 单例放在 apply 里创建，路由和队列共用同一份缓存 —— 两条路径各读一份文件就会
 * 互相踩：队列回写进度，页面回写分镜字段，后写的那个把前一个覆盖掉。
 */
export class ProjectRepo {
  private readonly cache = new Map<string, Project>()
  private readonly locks = new Map<string, Promise<unknown>>()

  /** 列出全部项目；读不懂的文件跳过，不让一个坏文件挡住整页。 */
  async list(): Promise<Project[]> {
    let names: string[]
    try {
      names = await readdir(projectsDir())
    } catch {
      return []
    }
    const out: Project[] = []
    for (const name of names) {
      if (!name.endsWith('.json')) continue
      const id = name.slice(0, -'.json'.length)
      const project = await this.get(id)
      if (project !== undefined) out.push(project)
    }
    out.sort((left, right) => right.updatedAt - left.updatedAt)
    return out
  }

  /** 读一个项目（带缓存）。 */
  async get(id: string): Promise<Project | undefined> {
    const cached = this.cache.get(id)
    if (cached !== undefined) return cached
    const file = await readJson<unknown>(projectFile(id))
    if (file === undefined) return undefined
    const project = normalizeProject(file)
    if (project === undefined) return undefined
    this.cache.set(id, project)
    return project
  }

  /** 新建并落盘。 */
  async create(input: { title?: string; script?: string; logline?: string; fps?: number; aspect?: string }): Promise<Project> {
    const project = emptyProject(input.title ?? '')
    if (typeof input.script === 'string') project.script = input.script
    if (typeof input.logline === 'string') project.logline = input.logline
    if (typeof input.fps === 'number' && Number.isFinite(input.fps)) project.fps = Math.max(1, Math.round(input.fps))
    if (typeof input.aspect === 'string' && input.aspect !== '') project.aspect = input.aspect
    await this.save(project)
    return project
  }

  /** 写回磁盘并更新缓存。 */
  async save(project: Project): Promise<void> {
    project.updatedAt = Date.now()
    this.cache.set(project.id, project)
    await writeJson(projectFile(project.id), { version: PROJECT_VERSION, project } satisfies ProjectFile)
  }

  /** 删除。 */
  async remove(id: string): Promise<boolean> {
    this.cache.delete(id)
    try {
      await rm(projectFile(id), { force: true })
      return true
    } catch {
      return false
    }
  }

  /**
   * 在一个项目上串行执行 `mutate`：读最新、改、写回。
   *
   * 队列同时刻可能有三四个任务在回写同一个项目的不同镜头，页面又在改字段。没有这把
   * 锁，`read -> 改 -> write` 之间插进来的那次写会被整个覆盖（产物「生成了但不见了」）。
   */
  async withLock<T>(id: string, mutate: (project: Project) => Promise<T> | T): Promise<T> {
    const previous = this.locks.get(id) ?? Promise.resolve()
    const next = previous.then(async () => {
      const project = await this.get(id)
      if (project === undefined) throw new ProjectNotFound(id)
      const result = await mutate(project)
      await this.save(project)
      return result
    })
    // 记下一环；失败也要解开，否则一次报错会让这个项目永远卡住。
    this.locks.set(id, next.catch(() => undefined))
    try {
      return await next
    } finally {
      if (this.locks.get(id) === next) this.locks.delete(id)
    }
  }
}

/** 项目不存在。路由层把它翻译成 404。 */
export class ProjectNotFound extends Error {
  constructor(readonly id: string) {
    super(`project not found: ${id}`)
    this.name = 'ProjectNotFound'
  }
}

/* ------------------------------------------------------------ 小工具 */

/** 按当前顺序重排 `index`（1..n）。 */
export function renumber(shots: Shot[]): void {
  shots.forEach((shot, position) => { shot.index = position + 1 })
}

/** 给资产追加一版并更新封面与时间戳。 */
export function pushAssetVersion(asset: Asset, version: AssetVersion): void {
  asset.versions.push(version)
  if (version.image !== undefined) asset.cover = version.image
  asset.updatedAt = Date.now()
}

/** 项目里所有镜头的总时长（毫秒）。 */
export function totalDuration(project: Project): number {
  return project.shots.reduce((sum, shot) => sum + shot.durationMs, 0)
}

/** 给 {@link ProjectRepo} 用的路径，测试里需要。 */
export const paths = { projectsDir, projectFile }
