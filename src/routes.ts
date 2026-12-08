/**
 * HTTP 路由：宿主端对页面暴露的全部接口。
 *
 * 约定（XD Pool 那套踩过的坑，这里直接继承）：
 *
 *  - 前缀是 `/dsh-ai-video-canvas`，**不是** `/plugins/`。DSH 0.2.x 把 `/plugins/`
 *    整个交给了客户端模块资源服务器，任何注册在它下面的路由都到不了。
 *  - 每个写操作都过一次 {@link guard}：`Origin` 校验 + 授权功能开关。这两件事分散在
 *    各个 handler 里写过一次就会漏，所以只有一处。
 *  - 每个路由都用 `ctx.effect` 注册。热重载时同一个路径上叠两个 handler，第一个请求
 *    会同时被处理两次，第二次没人读。
 *
 * @module dsh-ai-video-canvas/routes
 */
import type { IncomingMessage, ServerResponse } from 'node:http'
import type { Context } from '@deepseek-ai/cordis'
import type {} from '@deepseek-ai/dsh-host-webserver'
import type {
  AnalysisImport, AssetKind, Keyframe, LicenseView, ProjectSummary, QueueJob, Shot, StatusDocument,
} from './protocol.ts'
import {
  PATHS, asRecord, projectAssetsPath, projectPath, shotGeneratePath, shotPath, shotTakePath,
} from './protocol.ts'
import type { ProjectRepo } from './projects.ts'
import { ProjectNotFound, emptyAsset, emptyShot, pushAssetVersion, renumber } from './projects.ts'
import type { LicenseManager } from './license.ts'
import type { GenerationQueue } from './queue.ts'
import type { ProviderModel } from './protocol.ts'
import { mergeShots, splitScript } from './split.ts'
import { readArtifact, isSafeArtifactName } from './artifact.ts'
import { newId } from './store.ts'

/** 路由需要的全部依赖。 */
export interface RouteOptions {
  repo: ProjectRepo
  queue: GenerationQueue
  license: LicenseManager
  models: () => ProviderModel[]
  /** 这个插件实例的版本，页面上显示。 */
  version: string
  /** 默认并发。 */
  defaultConcurrency: number
}

/** 一次请求的结果：状态码 + JSON。 */
interface Answer {
  status: number
  body: unknown
}

/** 写 JSON。 */
function json(res: ServerResponse, status: number, body: unknown): void {
  const text = JSON.stringify(body)
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'content-length': Buffer.byteLength(text),
    'cache-control': 'no-store',
  })
  res.end(text)
}

/** 读 JSON 请求体。 */
async function readJson(req: IncomingMessage): Promise<Record<string, unknown>> {
  const chunks: Buffer[] = []
  for await (const chunk of req) chunks.push(chunk as Buffer)
  if (chunks.length === 0) return {}
  try {
    return asRecord(JSON.parse(Buffer.concat(chunks).toString('utf8')) as unknown)
  } catch {
    return {}
  }
}

/** 是否同源请求。没有 `Origin` 视为同源（页面自己的 fetch 就是这样）。 */
function sameOrigin(req: IncomingMessage): boolean {
  const origin = req.headers.origin
  if (origin === undefined) return true
  try {
    const url = new URL(origin)
    const host = req.headers.host ?? ''
    if (url.host === host) return true
    return url.hostname === '127.0.0.1' || url.hostname === 'localhost' || url.hostname === '::1'
  } catch {
    return false
  }
}

/** 功能被授权挡下时抛出。 */
class FeatureLocked extends Error {
  constructor(readonly feature: string) {
    super(`功能未授权：${feature}`)
    this.name = 'FeatureLocked'
  }
}

/** 400。 */
class BadRequest extends Error {}

/** 把异常翻译成回答。只有这一处做映射，状态码不会在几十个 handler 里各写一遍。 */
function translate(error: unknown): Answer {
  if (error instanceof ProjectNotFound) return { status: 404, body: { error: 'project-not-found', message: error.message } }
  if (error instanceof BadRequest) return { status: 400, body: { error: 'bad-request', message: error.message } }
  if (error instanceof FeatureLocked) {
    return {
      status: 402,
      body: { error: 'feature-locked', feature: error.feature, message: `「${error.feature}」未在你的授权里开启，或授权已过期。` },
    }
  }
  const message = error instanceof Error ? error.message : String(error)
  return { status: 500, body: { error: 'internal', message } }
}

/** 项目摘要。 */
function summarize(project: { id: string; title: string; shots: readonly Shot[]; assets: readonly unknown[]; updatedAt: number }): ProjectSummary {
  return {
    id: project.id,
    title: project.title,
    shotCount: project.shots.length,
    assetCount: project.assets.length,
    generatedCount: project.shots.filter(shot => shot.takes.some(take => take.state === 'succeeded')).length,
    updatedAt: project.updatedAt,
  }
}

/** 给快照补上当前服务器地址（快照本身不含它，判定逻辑与"连的是哪台"无关）。 */
function withServerUrl(view: LicenseView, serverUrl: string): LicenseView {
  return serverUrl === '' ? view : { ...view, serverUrl }
}

/** 状态文档。 */
async function statusDocument(options: RouteOptions): Promise<StatusDocument> {
  const projects = await options.repo.list()
  return {
    version: options.version,
    license: withServerUrl(options.license.snapshot(), options.license.serverUrlOf()),
    projects: projects.map(summarize),
    queue: options.queue.snapshot(),
    models: options.models(),
    defaultConcurrency: options.defaultConcurrency,
  }
}

/**
 * 注册全部路由。返回的清理函数由调用方（apply 的 effect）持有。
 */
export function registerRoutes(ctx: Context, options: RouteOptions): void {
  const { repo, queue, license } = options

  /** 一次写操作的前置检查：同源 + 授权功能开关。 */
  const guard = (req: IncomingMessage, feature?: 'storyboard' | 'assets' | 'generate' | 'timeline' | 'reverseParse' | 'routing'): void => {
    if (!sameOrigin(req)) throw new FeatureLocked('origin-not-trusted')
    if (feature === undefined) return
    if (!license.allows(feature)) throw new FeatureLocked(feature)
  }

  /** 统一包一层：读体、查方法、翻译异常。 */
  const route = (
    path: string,
    handler: (req: IncomingMessage, body: Record<string, unknown>, params: string[]) => Promise<Answer> | Answer,
    methods: readonly string[] = ['GET', 'POST', 'PATCH', 'DELETE'],
  ): void => {
    ctx.effect(() => ctx.webServer.register({
      kind: 'exact',
      path,
      handler: async (req: IncomingMessage, res: ServerResponse) => {
        const method = (req.method ?? 'GET').toUpperCase()
        if (!methods.includes(method)) {
          json(res, 405, { error: 'method-not-allowed', allow: methods.join(', ') })
          return
        }
        try {
          const body = method === 'GET' || method === 'HEAD' ? {} : await readJson(req)
          const answer = await handler(req, body, [])
          json(res, answer.status, answer.body)
        } catch (error: unknown) {
          const answer = translate(error)
          json(res, answer.status, answer.body)
        }
      },
    }))
  }

  /* ------------------------------------------------------------ 状态 */

  route(PATHS.status, async () => ({ status: 200, body: await statusDocument(options) }), ['GET'])

  route(PATHS.license, async (_req, body) => {
    guard(_req, undefined)
    const action = typeof body['action'] === 'string' ? body['action'] : 'read'
    if (action === 'read') return { status: 200, body: withServerUrl(license.snapshot(), license.serverUrlOf()) }
    if (action === 'set') {
      const key = typeof body['key'] === 'string' ? body['key'] : ''
      // 同一请求里可以顺手带上服务器地址：第一次配置时页面只有一个表单。
      if (typeof body['serverUrl'] === 'string') await license.setServerUrl(body['serverUrl'])
      const view = await license.setKey(key)
      return { status: 200, body: withServerUrl(view, license.serverUrlOf()) satisfies LicenseView }
    }
    if (action === 'clear') return { status: 200, body: withServerUrl(await license.clearKey(), license.serverUrlOf()) }
    if (action === 'refresh') return { status: 200, body: withServerUrl(await license.refresh(true), license.serverUrlOf()) }
    if (action === 'server') {
      const url = typeof body['serverUrl'] === 'string' ? body['serverUrl'] : ''
      const view = await license.setServerUrl(url)
      return { status: 200, body: withServerUrl(view, license.serverUrlOf()) }
    }
    throw new BadRequest(`未知 action：${action}`)
  }, ['GET', 'POST'])

  route(PATHS.licenseRefresh, async (req) => {
    guard(req, undefined)
    return { status: 200, body: await license.refresh(true) }
  }, ['POST'])

  /* ------------------------------------------------------------ 项目 */

  route(PATHS.projects, async (_req, body, _params) => {
    const method = (_req.method ?? 'GET').toUpperCase()
    if (method === 'GET') return { status: 200, body: { projects: (await repo.list()).map(summarize) } }
    guard(_req, 'storyboard')
    const project = await repo.create({
      title: typeof body['title'] === 'string' ? body['title'] : '',
      script: typeof body['script'] === 'string' ? body['script'] : '',
      logline: typeof body['logline'] === 'string' ? body['logline'] : '',
    })
    return { status: 201, body: { project, summary: summarize(project) } }
  })

  const projectRoute = (path: string) => {
    ctx.effect(() => ctx.webServer.register({
      kind: 'prefix',
      path,
      handler: async (req: IncomingMessage, res: ServerResponse) => {
        const method = (req.method ?? 'GET').toUpperCase()
        const suffix = (req.url ?? '').split('?')[0]?.slice(path.length) ?? ''
        const parts = suffix.split('/').filter(part => part !== '').map(part => decodeURIComponent(part))
        const projectId = parts[0] ?? ''
        try {
          const answer = await dispatch(req, method, projectId, parts.slice(1))
          json(res, answer.status, answer.body)
        } catch (error: unknown) {
          const answer = translate(error)
          json(res, answer.status, answer.body)
        }
      },
    }))
  }

  const dispatch = async (
    req: IncomingMessage,
    method: string,
    projectId: string,
    parts: string[],
  ): Promise<Answer> => {
    const body = method === 'GET' || method === 'HEAD' ? {} : await readJson(req)
    // `projects/<id>`
    if (parts.length === 0) {
      if (method === 'GET') {
        const project = await repo.get(projectId)
        if (project === undefined) throw new ProjectNotFound(projectId)
        return { status: 200, body: { project, queue: queue.pendingFor(project.id) } }
      }
      if (method === 'PATCH') {
        guard(req, 'storyboard')
        const patch = await repo.withLock(projectId, (project) => {
          if (typeof body['title'] === 'string') project.title = body['title']
          if (typeof body['script'] === 'string') project.script = body['script']
          if (typeof body['logline'] === 'string') project.logline = body['logline']
          if (typeof body['aspect'] === 'string' && body['aspect'] !== '') project.aspect = body['aspect']
          if (typeof body['fps'] === 'number') project.fps = Math.max(1, Math.round(body['fps']))
          return { project }
        })
        return { status: 200, body: patch }
      }
      if (method === 'DELETE') {
        guard(req, 'storyboard')
        await repo.remove(projectId)
        return { status: 200, body: { ok: true } }
      }
      throw new BadRequest(`unsupported method ${method}`)
    }

    const section = parts[0]

    /* ---- 资产 ---- */
    if (section === 'assets') {
      const assetId = parts[1]
      if (assetId === undefined) {
        if (method === 'GET') {
          const project = await repo.get(projectId)
          if (project === undefined) throw new ProjectNotFound(projectId)
          return { status: 200, body: { assets: project.assets } }
        }
        if (method === 'POST') {
          guard(req, 'assets')
          const kind = typeof body['kind'] === 'string' ? body['kind'] as AssetKind : 'character'
          const asset = emptyAsset(kind, typeof body['name'] === 'string' ? body['name'] : '')
          if (typeof body['description'] === 'string') asset.description = body['description']
          if (Array.isArray(body['tags'])) {
            asset.tags = body['tags'].filter((tag): tag is string => typeof tag === 'string')
          }
          const cover = typeof body['cover'] === 'string' ? body['cover'] : undefined
          if (cover !== undefined) {
            asset.cover = cover
            asset.versions.push({ id: newId('ver'), createdAt: Date.now(), image: cover, note: '初始参考图' })
          }
          await repo.withLock(projectId, (project) => { project.assets.push(asset) })
          return { status: 201, body: { asset } }
        }
        throw new BadRequest(`unsupported method ${method}`)
      }
      if (method === 'PATCH') {
        guard(req, 'assets')
        const result = await repo.withLock(projectId, (project) => {
          const asset = project.assets.find(item => item.id === assetId)
          if (asset === undefined) throw new ProjectNotFound(`${projectId}/assets/${assetId}`)
          if (typeof body['name'] === 'string' && body['name'].trim() !== '') asset.name = body['name'].trim()
          if (typeof body['description'] === 'string') asset.description = body['description']
          if (Array.isArray(body['tags'])) asset.tags = body['tags'].filter((tag): tag is string => typeof tag === 'string')
          asset.updatedAt = Date.now()
          return { asset }
        })
        return { status: 200, body: result }
      }
      if (method === 'DELETE') {
        guard(req, 'assets')
        await repo.withLock(projectId, (project) => {
          project.assets = project.assets.filter(item => item.id !== assetId)
          // 引用它的镜头要一起松开，否则时间轴会指向一个不存在的资产。
          for (const shot of project.shots) {
            shot.assetIds = shot.assetIds.filter(id => id !== assetId)
            shot.keyframes = shot.keyframes.map(frame => {
              if (frame.assetId !== assetId) return frame
              const next = { ...frame }
              delete next.assetId
              return next
            })
          }
        })
        return { status: 200, body: { ok: true } }
      }
      if (method === 'POST' && parts[2] === 'versions') {
        guard(req, 'assets')
        const image = typeof body['image'] === 'string' ? body['image'] : ''
        if (image === '') throw new BadRequest('image 不能为空')
        const result = await repo.withLock(projectId, (project) => {
          const asset = project.assets.find(item => item.id === assetId)
          if (asset === undefined) throw new ProjectNotFound(assetId)
          const version = {
            id: newId('ver'),
            createdAt: Date.now(),
            image,
            note: typeof body['note'] === 'string' ? body['note'] : '',
            source: typeof body['source'] === 'string' ? body['source'] : '手动上传',
          }
          pushAssetVersion(asset, version)
          return { asset, version }
        })
        return { status: 201, body: result }
      }
      throw new BadRequest(`unsupported method ${method} for assets`)
    }

    /* ---- 分镜 ---- */
    if (section === 'shots') {
      const shotId = parts[1]
      if (shotId === undefined || parts.length === 1) {
        if (method === 'GET' && shotId === undefined) {
          const project = await repo.get(projectId)
          if (project === undefined) throw new ProjectNotFound(projectId)
          return { status: 200, body: { shots: project.shots } }
        }
        if (method === 'POST') {
          guard(req, 'storyboard')
          const view = license.snapshot()
          const result = await repo.withLock(projectId, (project) => {
            if (project.shots.length >= view.maxShots) {
              throw new BadRequest(`当前授权最多 ${String(view.maxShots)} 个镜头，删掉一些或升级授权后再加。`)
            }
            const shot = emptyShot(project.shots.length + 1, {
              prompt: typeof body['prompt'] === 'string' ? body['prompt'] : '',
              title: typeof body['title'] === 'string' && body['title'] !== '' ? body['title'] : `镜头 ${String(project.shots.length + 1)}`,
            })
            project.shots.push(shot)
            renumber(project.shots)
            return { shot }
          })
          return { status: 201, body: result }
        }
        throw new BadRequest(`unsupported method ${method}`)
      }
      if (method === 'PATCH' && parts.length === 2) {
        guard(req, 'storyboard')
        const result = await repo.withLock(projectId, (project) => {
          const shot = project.shots.find(item => item.id === shotId)
          if (shot === undefined) throw new ProjectNotFound(`${projectId}/shots/${shotId}`)
          applyShotPatch(shot, body)
          return { shot }
        })
        return { status: 200, body: result }
      }
      if (method === 'DELETE' && parts.length === 2) {
        guard(req, 'storyboard')
        await repo.withLock(projectId, (project) => {
          project.shots = project.shots.filter(item => item.id !== shotId)
          renumber(project.shots)
        })
        return { status: 200, body: { ok: true } }
      }
      if (method === 'POST' && parts[2] === 'generate') {
        guard(req, 'generate')
        const modelId = typeof body['model'] === 'string' ? body['model'] : undefined
        const model = options.models().find(item => item.id === modelId) ?? options.models()[0]
        if (model === undefined) throw new BadRequest('没有可用的模型')
        const count = Math.min(6, Math.max(1, Math.round(typeof body['count'] === 'number' ? body['count'] : 1)))
        const jobs: QueueJob[] = []
        for (let index = 0; index < count; index += 1) {
          const seed = typeof body['seed'] === 'number' ? body['seed'] + index : undefined
          jobs.push(await queue.enqueue({
            projectId,
            shotId,
            provider: model.provider,
            model: model.id,
            cost: model.cost,
            ...seed === undefined ? {} : { seed },
          }))
        }
        return { status: 202, body: { jobs, queue: queue.snapshot() } }
      }
      if (method === 'POST' && parts[2] === 'select') {
        guard(req, 'generate')
        const takeId = typeof body['takeId'] === 'string' ? body['takeId'] : ''
        await repo.withLock(projectId, (project) => {
          const shot = project.shots.find(item => item.id === shotId)
          if (shot === undefined) throw new ProjectNotFound(shotId)
          if (!shot.takes.some(take => take.id === takeId)) throw new ProjectNotFound(takeId)
          shot.selectedTakeId = takeId
        })
        return { status: 200, body: { ok: true } }
      }
      if (method === 'DELETE' && parts[2] === 'takes') {
        guard(req, 'generate')
        const takeId = parts[3] ?? ''
        await repo.withLock(projectId, (project) => {
          const shot = project.shots.find(item => item.id === shotId)
          if (shot === undefined) throw new ProjectNotFound(shotId)
          shot.takes = shot.takes.filter(take => take.id !== takeId)
          if (shot.selectedTakeId === takeId) {
            delete shot.selectedTakeId
            const next = shot.takes.find(take => take.state === 'succeeded')
            if (next !== undefined) shot.selectedTakeId = next.id
          }
        })
        return { status: 200, body: { ok: true } }
      }
      /* ---- 关键帧 ---- */
      if (parts[2] === 'keyframes') {
        guard(req, 'timeline')
        const result = await repo.withLock(projectId, (project) => {
          const shot = project.shots.find(item => item.id === shotId)
          if (shot === undefined) throw new ProjectNotFound(shotId)
          const keyframeId = parts[3]
          if (method === 'POST' && keyframeId === undefined) {
            const atMs = Math.max(0, Math.round(typeof body['atMs'] === 'number' ? body['atMs'] : 0))
            const frame: Keyframe = { id: newId('kf'), atMs }
            if (typeof body['assetId'] === 'string') frame.assetId = body['assetId']
            if (typeof body['image'] === 'string') frame.image = body['image']
            if (typeof body['note'] === 'string') frame.note = body['note']
            shot.keyframes.push(frame)
            shot.keyframes.sort((left, right) => left.atMs - right.atMs)
            return { keyframes: shot.keyframes }
          }
          if (method === 'PATCH' && keyframeId !== undefined) {
            const frame = shot.keyframes.find(item => item.id === keyframeId)
            if (frame === undefined) throw new ProjectNotFound(keyframeId)
            if (typeof body['atMs'] === 'number') frame.atMs = Math.max(0, Math.round(body['atMs']))
            if (typeof body['assetId'] === 'string') frame.assetId = body['assetId']
            if (typeof body['image'] === 'string') frame.image = body['image']
            if (typeof body['note'] === 'string') frame.note = body['note']
            shot.keyframes.sort((left, right) => left.atMs - right.atMs)
            return { keyframes: shot.keyframes }
          }
          if (method === 'DELETE' && keyframeId !== undefined) {
            shot.keyframes = shot.keyframes.filter(item => item.id !== keyframeId)
            return { keyframes: shot.keyframes }
          }
          throw new BadRequest(`unsupported method ${method} for keyframes`)
        })
        return { status: 200, body: result }
      }
      throw new BadRequest(`unsupported action ${parts.slice(2).join('/')}`)
    }

    /* ---- 拆分镜 ---- */
    if (section === 'split' && method === 'POST') {
      guard(req, 'storyboard')
      const view = license.snapshot()
      const script = typeof body['script'] === 'string' ? body['script'] : ''
      const result = splitScript(script, { maxShots: view.maxShots })
      if (typeof body['script'] === 'string' && body['apply'] !== false) {
        await repo.withLock(projectId, (project) => {
          if (typeof body['script'] === 'string') project.script = body['script']
          const merged = mergeShots(project.shots, result.shots)
          project.shots = merged.shots
        })
      }
      return { status: 200, body: { shots: result.shots, scenes: result.scenes, dropped: result.dropped } }
    }

    /* ---- 反解析导入 ---- */
    if (section === 'import' && method === 'POST') {
      guard(req, 'reverseParse')
      const doc = asRecord(body['analysis']) as unknown as AnalysisImport
      const view = license.snapshot()
      const imported = await repo.withLock(projectId, (project) => {
        if (typeof doc.title === 'string' && doc.title !== '') project.title = doc.title
        if (typeof doc.logline === 'string') project.logline = doc.logline
        if (typeof doc.script === 'string') project.script = doc.script
        if (typeof doc.fps === 'number') project.fps = Math.max(1, Math.round(doc.fps))
        if (typeof doc.aspect === 'string' && doc.aspect !== '') project.aspect = doc.aspect
        let addedShots = 0
        for (const raw of doc.shots ?? []) {
          if (project.shots.length >= view.maxShots) break
          const shot = emptyShot(project.shots.length + 1, {
            title: typeof raw.title === 'string' ? raw.title : `镜头 ${String(project.shots.length + 1)}`,
            prompt: typeof raw.prompt === 'string' ? raw.prompt : '',
          })
          applyShotPatch(shot, asRecord(raw))
          project.shots.push(shot)
          addedShots += 1
        }
        let addedAssets = 0
        for (const raw of doc.assets ?? []) {
          const kind = typeof raw.kind === 'string' ? raw.kind as AssetKind : 'character'
          const asset = emptyAsset(kind, typeof raw.name === 'string' ? raw.name : '')
          if (typeof raw.description === 'string') asset.description = raw.description
          if (Array.isArray(raw.tags)) asset.tags = raw.tags.filter((tag): tag is string => typeof tag === 'string')
          if (typeof raw.cover === 'string') asset.cover = raw.cover
          project.assets.push(asset)
          addedAssets += 1
        }
        renumber(project.shots)
        return { addedShots, addedAssets, shots: project.shots, assets: project.assets }
      })
      return { status: 200, body: imported }
    }

    throw new BadRequest(`unknown section ${section}`)
  }

  projectRoute(PATHS.projects)

  /* ------------------------------------------------------------ 队列 */

  route(PATHS.queue, async (req) => {
    const method = (req.method ?? 'GET').toUpperCase()
    if (method === 'GET') return { status: 200, body: queue.snapshot() }
    if (method === 'DELETE') return { status: 200, body: { removed: queue.clearFinished(), queue: queue.snapshot() } }
    throw new BadRequest(`unsupported method ${method}`)
  })

  route(PATHS.queueControl, async (req, body) => {
    guard(req, 'generate')
    const action = typeof body['action'] === 'string' ? body['action'] : ''
    if (action === 'pause') return { status: 200, body: { paused: queue.setPaused(true) } }
    if (action === 'resume') return { status: 200, body: { paused: queue.setPaused(false) } }
    if (action === 'concurrency') {
      const value = typeof body['value'] === 'number' ? body['value'] : 1
      return { status: 200, body: { concurrency: queue.setConcurrency(value), queue: queue.snapshot() } }
    }
    if (action === 'cancel') {
      const jobId = typeof body['jobId'] === 'string' ? body['jobId'] : ''
      return { status: 200, body: { cancelled: queue.cancel(jobId), queue: queue.snapshot() } }
    }
    throw new BadRequest(`未知 action：${action}`)
  })

  /* ------------------------------------------------------------ 模型 */

  route(PATHS.providers, async () => ({ status: 200, body: { models: options.models() } }), ['GET'])

  /* ------------------------------------------------------------ 产物静态文件 */

  const artifactPrefix = '/dsh-ai-video-canvas/artifacts'
  ctx.effect(() => ctx.webServer.register({
    kind: 'prefix',
    path: artifactPrefix,
    handler: async (req: IncomingMessage, res: ServerResponse) => {
      const suffix = (req.url ?? '').split('?')[0]?.slice(artifactPrefix.length) ?? ''
      const name = suffix.replace(/^\//u, '')
      if (!isSafeArtifactName(name)) {
        json(res, 400, { error: 'bad-artifact-name' })
        return
      }
      const file = await readArtifact(name)
      if (file === undefined) {
        json(res, 404, { error: 'artifact-not-found' })
        return
      }
      res.writeHead(200, {
        'content-type': file.type,
        'content-length': file.size,
        'cache-control': 'no-cache',
      })
      res.end(file.body)
    },
  }))
}

/** 把请求体里的镜头字段贴到一个镜头上（只认认识的字段）。 */
function applyShotPatch(shot: Shot, body: Record<string, unknown>): void {
  const strings = [
    'title', 'scene', 'dialogue', 'sfx', 'prompt', 'negativePrompt', 'note',
  ] as const
  for (const key of strings) {
    const value = body[key]
    if (typeof value === 'string') {
      if (value === '') delete shot[key]
      else shot[key] = value
    }
  }
  const enums = {
    shotSize: ['远景', '全景', '中景', '近景', '特写', '大特写'],
    cameraAngle: ['平视', '俯拍', '仰拍', '过肩', '主观', '鸟瞰'],
    cameraMove: ['固定', '推', '拉', '摇', '移', '跟', '升降', '手持', '环绕'],
    transition: ['切', '叠化', '淡入淡出', '划像', '匹配剪辑'],
  } as const
  for (const [key, allowed] of Object.entries(enums)) {
    const value = body[key]
    if (typeof value === 'string' && (allowed as readonly string[]).includes(value)) {
      (shot as unknown as Record<string, unknown>)[key] = value
    }
  }
  if (typeof body['durationMs'] === 'number' && Number.isFinite(body['durationMs'])) {
    shot.durationMs = Math.min(120_000, Math.max(200, Math.round(body['durationMs'])))
  }
  if (Array.isArray(body['assetIds'])) {
    shot.assetIds = body['assetIds'].filter((id): id is string => typeof id === 'string')
  }
}

/** 路由模块导出的小工具，测试里会用到。 */
export const internals = { summarize, sameOrigin, applyShotPatch }
