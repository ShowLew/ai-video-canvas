/**
 * 页面状态：一份数据、一条轮询、一个错误出口。
 *
 * 四个页签共享同一份「当前项目 + 当前镜头」，各页只读自己那一片。之所以集中在这里
 * 而不是每个页面各拉各的：
 *
 *  - 队列在跑的时候，分镜页、队列页、时间轴都要看到进度，各拉一次就是三份不同步的快照；
 *  - 轮询频率要跟着「有没有任务在跑」变：跑着的时候 1.2s，闲下来 5s。分散在各页就没法统一；
 *  - 错误提示只有一个出口，不会出现三条横幅同时说同一件事。
 *
 * @module dsh-ai-video-canvas/client/session
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type {
  Asset, LicenseView, Project, ProjectSummary, ProviderModel, QueueSnapshot, Shot, StatusDocument,
} from '../protocol.ts'
import { FEATURE_KEYS } from '../protocol.ts'
import { api, ApiError } from './api.ts'

/**
 * 一个页签。
 *
 * 授权不在这里：它不是工作区，而是标题后面那个下拉（LicenseMenu）。把它留在 PageId
 * 里会让 `setPage('license')` 这类调用在类型上一直合法，但实际上已经没有那一页。
 */
export type PageId = 'storyboard' | 'assets' | 'queue'

/** 一次操作的结果提示。 */
export interface Flash {
  tone: 'ok' | 'warm' | 'danger'
  text: string
  at: number
}

/** 页面上用得到的全部状态与动作。 */
export interface Session {
  page: PageId
  setPage: (page: PageId) => void
  /**
   * 展开标题后面的授权下拉。
   *
   * 各个「未授权」提示按钮以前是 `setPage('license')`；授权收成下拉之后，它们统一走这里，
   * 由订阅者（Shell 里的 LicenseMenu）负责展开。
   */
  openLicense: () => void
  /** 订阅「请展开授权下拉」。返回退订函数。 */
  onOpenLicense: (listener: () => void) => () => void

  loading: boolean
  error: string | undefined
  clearError: () => void
  flash: Flash | undefined
  setFlash: (flash: Flash | undefined) => void

  license: LicenseView | undefined
  models: ProviderModel[]
  projects: ProjectSummary[]
  project: Project | undefined
  shot: Shot | undefined
  queue: QueueSnapshot | undefined
  pending: number

  selectProject: (id: string | undefined) => void
  selectShot: (id: string | undefined) => void

  reload: () => Promise<void>
  reloadStatus: () => Promise<void>

  createProject: (title: string) => Promise<void>
  deleteProject: (id: string) => Promise<void>
  splitScript: (script: string) => Promise<void>
  saveScript: (script: string) => Promise<void>
  addShot: () => Promise<void>
  patchShot: (patch: Record<string, unknown>) => Promise<void>
  deleteShot: (shotId: string) => Promise<void>
  generate: (options: { model?: string; count?: number }) => Promise<void>
  selectTake: (takeId: string) => Promise<void>
  deleteTake: (takeId: string) => Promise<void>
  addKeyframe: (atMs: number) => Promise<void>
  moveKeyframe: (keyframeId: string, atMs: number) => Promise<void>
  deleteKeyframe: (keyframeId: string) => Promise<void>
  bindKeyframe: (keyframeId: string, assetId: string | undefined) => Promise<void>
  addAsset: (input: { kind: Asset['kind']; name: string; description?: string; cover?: string; tags?: string[] }) => Promise<void>
  deleteAsset: (assetId: string) => Promise<void>
  addAssetVersion: (assetId: string, image: string) => Promise<void>
  setLicense: (key: string, serverUrl?: string) => Promise<void>
  setLicenseServer: (serverUrl: string) => Promise<void>
  refreshLicense: () => Promise<void>
  clearLicense: () => Promise<void>
  queueControl: (body: Record<string, unknown>) => Promise<void>
  clearFinished: () => Promise<void>
  allows: (feature: (typeof FEATURE_KEYS)[number]) => boolean
}

/** 把异常转成一句人话。 */
function describe(error: unknown): string {
  if (error instanceof ApiError) return error.message
  return error instanceof Error ? error.message : String(error)
}

/**
 * 组装会话状态。
 *
 * `status` 是轻量的（项目摘要 + 队列 + 授权），1.2~5s 拉一次；`project` 是重的那份，
 * 只在选中项目、以及写操作后重拉。分开的原因：队列每秒都在动，但分镜字段不动 ——
 * 每秒把整个项目（含产物 URL、资产图）拉一遍，是把带宽花在没变化的东西上。
 */
export function useSession(): Session {
  const [page, setPage] = useState<PageId>('storyboard')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | undefined>(undefined)
  const [flash, setFlash] = useState<Flash | undefined>(undefined)
  const [status, setStatus] = useState<StatusDocument | undefined>(undefined)
  const [project, setProject] = useState<Project | undefined>(undefined)
  const [projectId, setProjectId] = useState<string | undefined>(undefined)
  const [shotId, setShotId] = useState<string | undefined>(undefined)
  const [pending, setPending] = useState(0)
  /** 授权下拉的展开请求：按钮点一下就广播一次。 */
  const licenseListeners = useRef(new Set<() => void>())

  /** 轮询与动作要读的最新值放 ref 里，避免把定时器和回调一次次重建。 */
  const projectIdRef = useRef<string | undefined>(undefined)
  projectIdRef.current = projectId
  const shotIdRef = useRef<string | undefined>(undefined)
  shotIdRef.current = shotId

  const openLicense = useCallback(() => {
    for (const listener of licenseListeners.current) listener()
  }, [])

  const onOpenLicense = useCallback((listener: () => void) => {
    licenseListeners.current.add(listener)
    return () => { licenseListeners.current.delete(listener) }
  }, [])

  const say = useCallback((tone: Flash['tone'], text: string) => {
    setFlash({ tone, text, at: Date.now() })
  }, [])

  const run = useCallback(async <T,>(task: () => Promise<T>): Promise<T | undefined> => {
    try {
      return await task()
    } catch (cause: unknown) {
      setError(describe(cause))
      return undefined
    }
  }, [])

  const reloadStatus = useCallback(async () => {
    const next = await run(() => api.status())
    if (next === undefined) return
    setStatus(next)
    // 第一次拿到状态时自动选一个项目：空着让用户先点一下是没必要的摩擦。
    setProjectId(current => {
      if (current !== undefined && next.projects.some(item => item.id === current)) return current
      return next.projects[0]?.id
    })
  }, [run])

  const reloadProject = useCallback(async () => {
    const id = projectIdRef.current
    if (id === undefined) return
    const next = await run(() => api.project(id))
    if (next === undefined) return
    setProject(next.project)
    setPending(next.queue)
    // 选中的镜头被删掉时回落到第一个，避免详情区空着。
    setShotId(current => {
      if (current !== undefined && next.project.shots.some(shot => shot.id === current)) return current
      return next.project.shots[0]?.id
    })
  }, [run])

  useEffect(() => {
    void (async () => {
      setLoading(true)
      await reloadStatus()
      setLoading(false)
    })()
  }, [reloadStatus])

  /** 换项目时把镜头选择重置，然后拉项目。 */
  useEffect(() => {
    if (projectId === undefined) {
      setProject(undefined)
      setShotId(undefined)
      setPending(0)
      return
    }
    setShotId(undefined)
    setProject(undefined)
    void reloadProject()
  }, [projectId, reloadProject])

  /** 轮询：跑着的时候快，闲着的时候慢。 */
  const busy = (status?.queue.running ?? 0) + (status?.queue.waiting ?? 0) > 0
  useEffect(() => {
    let alive = true
    let timer: ReturnType<typeof setTimeout> | undefined
    const interval = busy ? 1200 : 5000
    const tick = async (): Promise<void> => {
      if (!alive) return
      await reloadStatus()
      if (alive && projectIdRef.current !== undefined) await reloadProject()
      if (!alive) return
      timer = setTimeout(() => { void tick() }, interval)
    }
    timer = setTimeout(() => { void tick() }, interval)
    return () => {
      alive = false
      if (timer !== undefined) clearTimeout(timer)
    }
    // busy 变化时重建定时器是有意的：一开始生成就立刻进入快轮询。
  }, [busy, reloadProject, reloadStatus])

  /** 提示 3 秒自动消失。 */
  useEffect(() => {
    if (flash === undefined) return undefined
    const timer = setTimeout(() => { setFlash(undefined) }, 3200)
    return () => { clearTimeout(timer) }
  }, [flash])

  const license = status?.license
  const models = status?.models ?? []
  const shot = useMemo(
    () => project?.shots.find(item => item.id === shotId),
    [project, shotId],
  )

  const allows = useCallback((feature: (typeof FEATURE_KEYS)[number]): boolean => {
    return license?.features[feature] === true
  }, [license])
  const allowsRef = useRef(allows)
  allowsRef.current = allows

  const after = useCallback(async (): Promise<void> => {
    await reloadProject()
    await reloadStatus()
  }, [reloadProject, reloadStatus])
  const afterRef = useRef(after)
  afterRef.current = after

  /** 读当前项目 / 镜头 id，缺一个就直接放弃（页面还没选好）。 */
  const need = useCallback((): { projectId: string; shotId: string } | undefined => {
    const id = projectIdRef.current
    const chosen = shotIdRef.current
    if (id === undefined || chosen === undefined) return undefined
    return { projectId: id, shotId: chosen }
  }, [])

  /** 把一次镜头更新就地合并进本地状态（不整份重拉，避免输入时光标跳走）。 */
  const mergeShot = useCallback((next: Shot) => {
    setProject(current => current === undefined ? current : {
      ...current,
      shots: current.shots.map(item => item.id === next.id ? next : item),
    })
  }, [])

  const actions = useMemo(() => ({
    createProject: async (title: string): Promise<void> => {
      const created = await run(() => api.createProject(title))
      if (created === undefined) return
      say('ok', `已创建「${created.project.title}」`)
      await reloadStatus()
      setProjectId(created.project.id)
    },
    deleteProject: async (id: string): Promise<void> => {
      const ok = await run(() => api.deleteProject(id))
      if (ok === undefined) return
      say('ok', '项目已删除')
      setProjectId(undefined)
      await reloadStatus()
    },
    splitScript: async (script: string): Promise<void> => {
      const id = projectIdRef.current
      if (id === undefined) return
      const result = await run(() => api.split(id, script, true))
      if (result === undefined) return
      say('ok', `拆出 ${String(result.shots.length)} 个镜头${result.dropped > 0 ? `，${String(result.dropped)} 句超出授权上限被跳过` : ''}`)
      await afterRef.current()
    },
    saveScript: async (script: string): Promise<void> => {
      const id = projectIdRef.current
      if (id === undefined) return
      const saved = await run(() => api.patchProject(id, { script }))
      if (saved === undefined) return
      say('ok', '剧本已保存')
      await afterRef.current()
    },
    addShot: async (): Promise<void> => {
      const id = projectIdRef.current
      if (id === undefined) return
      const created = await run(() => api.addShot(id))
      if (created === undefined) return
      await afterRef.current()
      setShotId(created.shot.id)
    },
    patchShot: async (patch: Record<string, unknown>): Promise<void> => {
      const ids = need()
      if (ids === undefined) return
      const updated = await run(() => api.patchShot(ids.projectId, ids.shotId, patch))
      if (updated === undefined) return
      mergeShot(updated.shot)
    },
    deleteShot: async (id: string): Promise<void> => {
      const current = projectIdRef.current
      if (current === undefined) return
      const ok = await run(() => api.deleteShot(current, id))
      if (ok === undefined) return
      say('ok', '镜头已删除')
      await afterRef.current()
    },
    generate: async (options: { model?: string; count?: number }): Promise<void> => {
      const ids = need()
      if (ids === undefined) return
      const result = await run(() => api.generate(ids.projectId, ids.shotId, options))
      if (result === undefined) return
      say('ok', `已排入 ${String(result.jobs.length)} 个生成任务`)
      await afterRef.current()
    },
    selectTake: async (takeId: string): Promise<void> => {
      const ids = need()
      if (ids === undefined) return
      const ok = await run(() => api.selectTake(ids.projectId, ids.shotId, takeId))
      if (ok === undefined) return
      await afterRef.current()
    },
    deleteTake: async (takeId: string): Promise<void> => {
      const ids = need()
      if (ids === undefined) return
      const ok = await run(() => api.deleteTake(ids.projectId, ids.shotId, takeId))
      if (ok === undefined) return
      await afterRef.current()
    },
    addKeyframe: async (atMs: number): Promise<void> => {
      const ids = need()
      if (ids === undefined) return
      const ok = await run(() => api.addKeyframe(ids.projectId, ids.shotId, { atMs }))
      if (ok === undefined) return
      await afterRef.current()
    },
    /** 拖动松手后落盘。 */
    moveKeyframe: async (keyframeId: string, atMs: number): Promise<void> => {
      const ids = need()
      if (ids === undefined) return
      const result = await run(() => api.patchKeyframe(ids.projectId, ids.shotId, keyframeId, { atMs }))
      if (result === undefined) return
      setProject(current => current === undefined ? current : {
        ...current,
        shots: current.shots.map(item => item.id === ids.shotId ? { ...item, keyframes: result.keyframes } : item),
      })
    },
    deleteKeyframe: async (keyframeId: string): Promise<void> => {
      const ids = need()
      if (ids === undefined) return
      const result = await run(() => api.deleteKeyframe(ids.projectId, ids.shotId, keyframeId))
      if (result === undefined) return
      setProject(current => current === undefined ? current : {
        ...current,
        shots: current.shots.map(item => item.id === ids.shotId ? { ...item, keyframes: result.keyframes } : item),
      })
    },
    bindKeyframe: async (keyframeId: string, assetId: string | undefined): Promise<void> => {
      const ids = need()
      if (ids === undefined) return
      const result = await run(() => api.patchKeyframe(ids.projectId, ids.shotId, keyframeId, assetId === undefined ? {} : { assetId }))
      if (result === undefined) return
      setProject(current => current === undefined ? current : {
        ...current,
        shots: current.shots.map(item => item.id === ids.shotId ? { ...item, keyframes: result.keyframes } : item),
      })
    },
    addAsset: async (input: { kind: Asset['kind']; name: string; description?: string; cover?: string; tags?: string[] }): Promise<void> => {
      const id = projectIdRef.current
      if (id === undefined) return
      const created = await run(() => api.addAsset(id, input))
      if (created === undefined) return
      say('ok', `已添加资产「${created.asset.name}」`)
      await afterRef.current()
    },
    deleteAsset: async (assetId: string): Promise<void> => {
      const id = projectIdRef.current
      if (id === undefined) return
      const ok = await run(() => api.deleteAsset(id, assetId))
      if (ok === undefined) return
      say('ok', '资产已删除')
      await afterRef.current()
    },
    addAssetVersion: async (assetId: string, image: string): Promise<void> => {
      const id = projectIdRef.current
      if (id === undefined) return
      const ok = await run(() => api.addAssetVersion(id, assetId, { image }))
      if (ok === undefined) return
      say('ok', '已添加新版本')
      await afterRef.current()
    },
    setLicense: async (key: string, serverUrl?: string): Promise<void> => {
      const view = await run(() => api.setLicense(key, serverUrl))
      if (view === undefined) return
      setStatus(current => current === undefined ? current : { ...current, license: view })
      say(view.state === 'active' ? 'ok' : 'warm', view.message)
    },
    setLicenseServer: async (serverUrl: string): Promise<void> => {
      const view = await run(() => api.setLicenseServer(serverUrl))
      if (view === undefined) return
      setStatus(current => current === undefined ? current : { ...current, license: view })
      say(view.state === 'active' ? 'ok' : 'warm', view.message)
    },
    refreshLicense: async (): Promise<void> => {
      const view = await run(() => api.refreshLicense())
      if (view === undefined) return
      setStatus(current => current === undefined ? current : { ...current, license: view })
      say(view.state === 'active' ? 'ok' : 'warm', view.message)
    },
    clearLicense: async (): Promise<void> => {
      const view = await run(() => api.clearLicense())
      if (view === undefined) return
      setStatus(current => current === undefined ? current : { ...current, license: view })
      say('ok', '授权码已清除')
    },
    queueControl: async (body: Record<string, unknown>): Promise<void> => {
      const result = await run(() => api.queueControl(body))
      if (result === undefined) return
      await reloadStatus()
    },
    clearFinished: async (): Promise<void> => {
      const result = await run(() => api.clearFinished())
      if (result === undefined) return
      say('ok', `已清理 ${String(result.removed)} 条`)
      await reloadStatus()
    },
  }), [mergeShot, need, reloadStatus, run, say])

  return {
    page,
    setPage,
    openLicense,
    onOpenLicense,
    loading,
    error,
    clearError: useCallback(() => { setError(undefined) }, []),
    flash,
    setFlash,
    license,
    models,
    projects: status?.projects ?? [],
    project,
    shot,
    queue: status?.queue,
    pending,
    selectProject: setProjectId,
    selectShot: setShotId,
    reload: reloadProject,
    reloadStatus,
    ...actions,
    allows,
  }
}
