/**
 * 生成：多路并发、可重试、可取消的队列。
 *
 * 这里不绑定任何一家视频厂商的 SDK。插件对外只有两层：
 *
 *  - **执行器（{@link GenerationBackend}）**：给一段任务描述，回一个异步的进度 + 一条产物。
 *    默认执行器（`builtin-backend.ts`）不发外网请求，而是用 ffmpeg/Canvas 生成一段
 *    带镜头信息的占位片，把整条链路（排队 → 并发生成 → 进度 → 产物 → 挑最佳）真正跑通。
 *  - **队列（{@link GenerationQueue}）**：并发度、优先级、重试、失败原因、积分扣减，
 *    以及「每镜头多备选」。换一家真厂商只需要实现一层执行器，队列不用动。
 *
 * 队列状态全部落在内存里，进度回写到项目文件（`takes`），所以页面刷新后仍在跑的
 * 任务会从「running」继续显示 —— 但 DSH 重启会丢掉正在跑的任务，这是有意为之：
 * 那些任务的外部请求已经没人接管了，标成失败比假装还在跑诚实。
 *
 * @module dsh-ai-video-canvas/queue
 */
import type { JobState, Project, QueueJob, QueueSnapshot, Shot, Take } from './protocol.ts'
import { newId } from './store.ts'
import type { ProjectRepo } from './projects.ts'

/** 一次生成请求：执行器看到的一切。 */
export interface GenerationRequest {
  jobId: string
  projectId: string
  shot: Shot
  /** 该镜头引用到的资产（角色 / 场景 / 道具），供一致性提示词与参考图使用。 */
  assets: Array<{ id: string; kind: string; name: string; description?: string; cover?: string }>
  model: { id: string; provider: string; label: string; cost: number; maxDurationMs: number }
  /** 这一条产物的 id，执行器不用关心。 */
  takeId: string
  seed?: number
}

/** 执行器回报的进度。 */
export type GenerationProgress = (fraction: number) => void

/** 执行器的产物。`url` 是能在浏览器里直接播的地址（http(s) 或 data URI）。 */
export interface GenerationResult {
  url: string
  poster?: string
  /** 本次实际消耗的积分；缺省用模型价目表。 */
  cost?: number
  seed?: number
  /** 一句话说明产物是怎么来的（页面上显示在产物下面）。 */
  note?: string
}

/** 一家后端。 */
export interface GenerationBackend {
  /** 生成一条产物。抛错即失败，队列按 `maxAttempts` 决定要不要重试。 */
  generate(request: GenerationRequest, progress: GenerationProgress, signal: AbortSignal): Promise<GenerationResult>
}

/** 队列构造参数。 */
export interface QueueOptions {
  repo: ProjectRepo
  backend: GenerationBackend
  /** 初始并发。 */
  concurrency: number
  /** 并发上限（受授权档位约束，由调用方每次读取时传入）。 */
  concurrencyLimit(): number
  /** 每次重试的退避基数（毫秒）。 */
  retryBackoffMs: number
  logger?: { warn(message: string): void; info(message: string): void } | undefined
}

/** 入队参数。 */
export interface EnqueueInput {
  projectId: string
  shotId: string
  provider: string
  model: string
  cost: number
  priority?: number
  maxAttempts?: number
  seed?: number
}

/** 队列满载时抛出，路由翻译成 409。 */
export class QueueRejected extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'QueueRejected'
  }
}

interface RunningEntry {
  controller: AbortController
}

/**
 * 生成队列。
 *
 * 「运行中」的判定只有一处：{@link running} 这个 Map。任务结束（成功/失败/取消）时
 * 一定会被删掉并在 `finally` 里踢一次调度，所以不会出现「并发额度被一条已经死掉的
 * 任务永久占住」—— 那正是这类队列最常见的 bug。
 */
export class GenerationQueue {
  private readonly jobs = new Map<string, QueueJob>()
  private readonly running = new Map<string, RunningEntry>()
  private paused = false
  private concurrency: number
  private pumpScheduled = false

  constructor(private readonly options: QueueOptions) {
    this.concurrency = Math.max(1, Math.round(options.concurrency))
  }

  /** 现在的并发度。 */
  getConcurrency(): number {
    return this.concurrency
  }

  /** 改并发度；调大后立刻补排。 */
  setConcurrency(value: number): number {
    const limit = Math.max(1, this.options.concurrencyLimit())
    this.concurrency = Math.min(limit, Math.max(1, Math.round(value)))
    this.pump()
    return this.concurrency
  }

  /** 暂停 / 继续。暂停只影响「下一个」，正在跑的不打断。 */
  setPaused(paused: boolean): boolean {
    this.paused = paused
    if (!paused) this.pump()
    return this.paused
  }

  isPaused(): boolean {
    return this.paused
  }

  snapshot(): QueueSnapshot {
    const jobs = [...this.jobs.values()].sort((left, right) => {
      if (left.priority !== right.priority) return left.priority - right.priority
      return left.createdAt - right.createdAt
    })
    return {
      jobs: jobs.slice(-200),
      concurrency: this.concurrency,
      paused: this.paused,
      running: this.running.size,
      waiting: jobs.filter(job => job.state === 'queued').length,
    }
  }

  get(jobId: string): QueueJob | undefined {
    return this.jobs.get(jobId)
  }

  /** 某个项目上还没结束的任务数 —— 页面上的「排队中」用它。 */
  pendingFor(projectId: string): number {
    let count = 0
    for (const job of this.jobs.values()) {
      if (job.projectId === projectId && (job.state === 'queued' || job.state === 'running')) count += 1
    }
    return count
  }

  /**
   * 入队。
   *
   * 会先看授权给的并发上限：已达上限时**不**拒绝，而是照常排队 —— 拒绝会让「一次
   * 排 20 个镜头」这个最主要的用法直接不可用。真正的上限由并发度本身体现。
   */
  async enqueue(input: EnqueueInput): Promise<QueueJob> {
    const project = await this.options.repo.get(input.projectId)
    if (project === undefined) throw new QueueRejected(`project not found: ${input.projectId}`)
    const shot = project.shots.find(item => item.id === input.shotId)
    if (shot === undefined) throw new QueueRejected(`shot not found: ${input.shotId}`)

    const takeId = newId('take')
    const job: QueueJob = {
      id: newId('job'),
      projectId: project.id,
      shotId: shot.id,
      takeId,
      provider: input.provider,
      model: input.model,
      state: 'queued',
      priority: input.priority ?? 100,
      attempts: 0,
      maxAttempts: Math.max(1, input.maxAttempts ?? 2),
      createdAt: Date.now(),
      progress: 0,
    }
    this.jobs.set(job.id, job)

    // 产物条目先落到镜头上，状态 queued：页面能立刻看到「这一条在排队」，
    // 而不是点了之后什么都没发生。
    await this.options.repo.withLock(project.id, (current) => {
      const target = current.shots.find(item => item.id === input.shotId)
      if (target === undefined) return
      const take: Take = {
        id: takeId,
        provider: input.provider,
        model: input.model,
        state: 'queued',
        progress: 0,
        createdAt: job.createdAt,
        cost: input.cost,
      }
      if (input.seed !== undefined) take.seed = input.seed
      target.takes.push(take)
    })

    this.pump()
    return job
  }

  /** 取消一个任务。排队中的直接取消；运行中的发 abort。 */
  cancel(jobId: string): boolean {
    const job = this.jobs.get(jobId)
    if (job === undefined) return false
    if (job.state === 'queued') {
      job.state = 'cancelled'
      job.finishedAt = Date.now()
      void this.writeTake(job, take => {
        take.state = 'cancelled'
        take.finishedAt = job.finishedAt
      })
      return true
    }
    if (job.state === 'running') {
      this.running.get(jobId)?.controller.abort()
      return true
    }
    return false
  }

  /** 清掉已结束的任务记录（页面的「清空已完成」）。 */
  clearFinished(): number {
    let removed = 0
    for (const [id, job] of this.jobs) {
      if (job.state === 'succeeded' || job.state === 'failed' || job.state === 'cancelled') {
        this.jobs.delete(id)
        removed += 1
      }
    }
    return removed
  }

  /** 停掉队列：abort 所有在跑的。插件卸载时调用。 */
  dispose(): void {
    this.paused = true
    for (const entry of this.running.values()) entry.controller.abort()
    this.running.clear()
  }

  /** 调度一轮：只要有空位就从排队里挑优先级最高、最早的。 */
  private pump(): void {
    if (this.pumpScheduled) return
    this.pumpScheduled = true
    // 用微任务而不是同步递归：完成一个任务会触发下一次调度，同步递归会越堆越深。
    queueMicrotask(() => {
      this.pumpScheduled = false
      if (this.paused) return
      const limit = Math.min(this.concurrency, Math.max(1, this.options.concurrencyLimit()))
      while (this.running.size < limit) {
        const next = this.nextQueued()
        if (next === undefined) return
        void this.run(next)
      }
    })
  }

  private nextQueued(): QueueJob | undefined {
    let best: QueueJob | undefined
    for (const job of this.jobs.values()) {
      if (job.state !== 'queued') continue
      if (best === undefined) { best = job; continue }
      if (job.priority < best.priority) { best = job; continue }
      if (job.priority === best.priority && job.createdAt < best.createdAt) best = job
    }
    return best
  }

  /** 真正跑一条任务。 */
  private async run(job: QueueJob): Promise<void> {
    const controller = new AbortController()
    this.running.set(job.id, { controller })
    job.state = 'running'
    job.startedAt = Date.now()
    job.attempts += 1
    job.progress = 0
    await this.writeTake(job, take => {
      take.state = 'running'
      take.startedAt = job.startedAt
      take.progress = 0
    })

    try {
      const project = await this.options.repo.get(job.projectId)
      if (project === undefined) throw new Error('项目已被删除')
      const shot = project.shots.find(item => item.id === job.shotId)
      if (shot === undefined) throw new Error('镜头已被删除')
      const assets = this.assetsFor(project, shot)
      const model = {
        id: job.model,
        provider: job.provider,
        label: job.model,
        cost: 0,
        maxDurationMs: 0,
      }
      // 进度节流：每 400ms 最多落盘一次，回写频率高到把磁盘打满没有意义。
      let lastWrite = 0
      const result = await this.options.backend.generate({
        jobId: job.id,
        projectId: project.id,
        shot,
        assets,
        model,
        takeId: job.takeId,
      }, (fraction) => {
        const clamped = Math.min(0.99, Math.max(0, fraction))
        job.progress = clamped
        const now = Date.now()
        if (now - lastWrite < 400) return
        lastWrite = now
        void this.writeTake(job, take => { take.progress = clamped })
      }, controller.signal)

      if (controller.signal.aborted) throw new AbortError('已取消')
      job.state = 'succeeded'
      job.progress = 1
      job.finishedAt = Date.now()
      job.cost = result.cost
      await this.writeTake(job, take => {
        take.state = 'succeeded'
        take.progress = 1
        take.finishedAt = job.finishedAt
        take.url = result.url
        take.progress = 1
        if (result.poster !== undefined) take.poster = result.poster
        if (result.cost !== undefined) take.cost = result.cost
        if (result.seed !== undefined) take.seed = result.seed
      })
      // 第一次成功的产物自动成为采用版：用户不用先学会「挑一条」才能看到画面。
      await this.options.repo.withLock(job.projectId, (current) => {
        const target = current.shots.find(item => item.id === job.shotId)
        if (target === undefined) return
        if (target.selectedTakeId === undefined) target.selectedTakeId = job.takeId
      })
    } catch (error: unknown) {
      const aborted = controller.signal.aborted
      const reason = aborted ? '已取消' : error instanceof Error ? error.message : String(error)
      const canRetry = !aborted && job.attempts < job.maxAttempts
      job.state = aborted ? 'cancelled' : canRetry ? 'queued' : 'failed'
      job.error = canRetry ? undefined : reason
      job.progress = aborted ? job.progress : 0
      await this.writeTake(job, take => {
        take.state = job.state === 'queued' ? 'queued' : aborted ? 'cancelled' : 'failed'
        if (!canRetry) take.error = reason
        take.progress = job.progress
        take.finishedAt = job.state === 'queued' ? undefined : Date.now()
      })
      if (canRetry) {
        // 退避后重新排队：不立即重试，否则一个「上游限流」会在一秒内把重试次数烧光。
        const delay = this.options.retryBackoffMs * job.attempts
        this.options.logger?.warn(`任务 ${job.id} 第 ${String(job.attempts)} 次失败，${String(delay)}ms 后重试：${reason}`)
        setTimeout(() => { this.pump() }, delay).unref?.()
      } else if (!aborted) {
        this.options.logger?.warn(`任务 ${job.id} 失败：${reason}`)
      }
    } finally {
      this.running.delete(job.id)
      this.pump()
    }
  }

  /** 镜头引用的资产，交给执行器做一致性提示词。 */
  private assetsFor(project: Project, shot: Shot): GenerationRequest['assets'] {
    const out: GenerationRequest['assets'] = []
    for (const id of shot.assetIds) {
      const asset = project.assets.find(item => item.id === id)
      if (asset === undefined) continue
      const entry: GenerationRequest['assets'][number] = { id: asset.id, kind: asset.kind, name: asset.name }
      if (asset.description !== undefined) entry.description = asset.description
      if (asset.cover !== undefined) entry.cover = asset.cover
      out.push(entry)
    }
    return out
  }

  /** 把一次状态变化写回镜头的产物条目。 */
  private async writeTake(job: QueueJob, mutate: (take: Take) => void): Promise<void> {
    try {
      await this.options.repo.withLock(job.projectId, (project) => {
        const shot = project.shots.find(item => item.id === job.shotId)
        if (shot === undefined) return
        const take = shot.takes.find(item => item.id === job.takeId)
        if (take === undefined) return
        mutate(take)
      })
    } catch {
      // 项目被删了：任务本身的状态在内存里，页面那边下次刷新会一起消失。
    }
  }
}

/** AbortError 的本地版本：不依赖 DOM 的 `DOMException`。 */
export class AbortError extends Error {
  override readonly name = 'AbortError'
}

/** 队列状态的可读名字（页面用）。 */
export const JOB_STATE_LABEL: Record<JobState, string> = {
  queued: '排队中',
  running: '生成中',
  succeeded: '已完成',
  failed: '失败',
  cancelled: '已取消',
}
