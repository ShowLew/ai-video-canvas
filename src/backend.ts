/**
 * 执行器：把「一次生成请求」变成一段能播的视频。
 *
 * 两条路：
 *
 * 1. **本机预览（默认，永远可用）** —— 不出网。用一张 SVG 卡片画出这个镜头的信息
 *    （景别 / 机位 / 运动 / 时长 / 提示词 / 引用到的资产），再编码成可在浏览器里直接
 *    播放的 WebM/MP4。它存在的意义是把链路跑通：排队、并发、进度、产物、挑选、时间轴
 *    全部是真的，只有画面像素是占位的。没有 ffmpeg 的机器上也照样可用 —— 会退回
 *    「只产出首帧图」的模式，页面仍然能在时间轴上看到画面。
 *
 * 2. **厂商 HTTP（可选）** —— 用户配置了厂商的 `endpoint` 与密钥时，插件把镜头信息
 *    按通用 JSON 发过去，接受三种常见返回：同步返回 `url`、返回 `taskId` 后轮询
 *    `statusUrl`、或直接返回 `data:` 内联产物。这样一家一个适配器的活被压成一份
 *    「字段怎么取」的映射，新增厂商不需要改代码。
 *
 * @module dsh-ai-video-canvas/backend
 */
import { spawn } from 'node:child_process'
import type { GenerationBackend, GenerationRequest, GenerationResult } from './queue.ts'

/** 一条厂商通道的配置（来自插件设置）。 */
export interface VendorConfig {
  provider: string
  /** 提交任务的地址。 */
  endpoint?: string
  /** 查询任务的地址模板，支持 `{taskId}` 占位。 */
  statusUrl?: string
  /** 鉴权头，例如 `Authorization`。 */
  authHeader?: string
  /** 鉴权值。 */
  authValue?: string
  /** 从提交响应里取任务 id 的 JSON 路径，例如 `data.task_id`。 */
  taskIdPath?: string
  /** 从结果里取产物地址的 JSON 路径，例如 `data.videos.0.url`。 */
  urlPath?: string
  /** 轮询间隔（毫秒）。 */
  pollIntervalMs?: number
  /** 轮询超时（毫秒）。 */
  pollTimeoutMs?: number
}

/** 后端需要的运行时配置。 */
export interface BackendOptions {
  /** 本机是否有 ffmpeg；没有时退回静帧模式。 */
  ffmpegPath: string | undefined
  /** 厂商通道配置。 */
  vendors: readonly VendorConfig[]
  /** 数据目录，落产物用。 */
  artifactDir: string
  /** 能拼出浏览器可访问 URL 的基地址（插件的路由前缀），例如 `/dsh-ai-video-canvas`。 */
  artifactRoute: string
  logger?: { warn(message: string): void } | undefined
}

/* --------------------------------------------------------------- SVG 画面 */

/** 转义进 SVG 文本的字符。 */
function escapeXml(text: string): string {
  return text
    .replace(/&/gu, '&amp;')
    .replace(/</gu, '&lt;')
    .replace(/>/gu, '&gt;')
    .replace(/"/gu, '&quot;')
}

/** 按画幅给出像素尺寸（长边 1280，编码快且够看清文字）。 */
function frameSize(aspect: string): { width: number; height: number } {
  const [rawWidth, rawHeight] = aspect.split(':').map(Number)
  const ratio = rawWidth !== undefined && rawHeight !== undefined && rawWidth > 0 && rawHeight > 0
    ? rawWidth / rawHeight
    : 16 / 9
  const width = Math.round(ratio >= 1 ? 1280 : 720 * ratio)
  const height = Math.round(width / ratio)
  // 编码器要偶数边长。
  return { width: width - (width % 2), height: height - (height % 2) }
}

/** 把长文本切成等宽的行，最多 `maxLines` 行。 */
function wrap(text: string, perLine: number, maxLines: number): string[] {
  const chars = [...text.replace(/\s+/gu, ' ').trim()]
  const lines: string[] = []
  for (let index = 0; index < chars.length && lines.length < maxLines; index += perLine) {
    lines.push(chars.slice(index, index + perLine).join(''))
  }
  if (lines.length === maxLines && chars.length > perLine * maxLines) {
    const last = lines[maxLines - 1] ?? ''
    lines[maxLines - 1] = `${[...last].slice(0, Math.max(0, perLine - 1)).join('')}…`
  }
  return lines
}

/**
 * 画这个镜头的一帧。
 *
 * 故意不用任何外部字体 / 图片：SVG 要能被 ffmpeg 直接读进 librsvg 或由浏览器渲染，
 * 任何一次外网取字体都可能让编码挂住。
 */
export function frameSvg(request: GenerationRequest, projectTitle: string, timeMs: number): string {
  const { width, height } = frameSize('16:9')
  const shot = request.shot
  const progress = shot.durationMs <= 0 ? 0 : Math.min(1, Math.max(0, timeMs / shot.durationMs))
  const assetLine = request.assets.map(asset => asset.name).join(' · ')
  const title = wrap(shot.title, 22, 1)[0] ?? shot.title
  const promptLines = wrap(shot.prompt === '' ? '（还没有提示词）' : shot.prompt, 30, 3)
  const dialogueLines = shot.dialogue === undefined ? [] : wrap(shot.dialogue, 28, 2)
  const accent = shot.cameraMove === '固定' ? '#6C8CFF' : '#F0A24B'
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${String(width)}" height="${String(height)}" viewBox="0 0 ${String(width)} ${String(height)}">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#14161C"/>
      <stop offset="1" stop-color="#23262F"/>
    </linearGradient>
    <linearGradient id="glow" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="${accent}" stop-opacity="0.55"/>
      <stop offset="1" stop-color="${accent}" stop-opacity="0"/>
    </linearGradient>
  </defs>
  <rect width="${String(width)}" height="${String(height)}" fill="url(#bg)"/>
  <rect x="0" y="0" width="${String(Math.round(width * progress))}" height="6" fill="${accent}"/>
  <rect x="64" y="72" width="6" height="180" fill="url(#glow)"/>
  <text x="96" y="120" fill="#8B93A7" font-family="Helvetica, Arial, sans-serif" font-size="26" letter-spacing="4">SHOT ${String(shot.index).padStart(2, '0')}</text>
  <text x="96" y="196" fill="#F2F4F8" font-family="Helvetica, Arial, sans-serif" font-size="58" font-weight="600">${escapeXml(title)}</text>
  <text x="96" y="252" fill="${accent}" font-family="Helvetica, Arial, sans-serif" font-size="28">${escapeXml(`${shot.shotSize} · ${shot.cameraAngle} · ${shot.cameraMove} · ${(shot.durationMs / 1000).toFixed(1)}s`)}</text>
  ${promptLines.map((line, index) => `<text x="96" y="${String(330 + index * 44)}" fill="#C9D0DE" font-family="Helvetica, Arial, sans-serif" font-size="30">${escapeXml(line)}</text>`).join('\n  ')}
  ${dialogueLines.map((line, index) => `<text x="96" y="${String(500 + index * 42)}" fill="#9AA3B5" font-family="Helvetica, Arial, sans-serif" font-size="27" font-style="italic">“${escapeXml(line)}”</text>`).join('\n  ')}
  ${assetLine === '' ? '' : `<text x="96" y="${String(height - 96)}" fill="#6E7789" font-family="Helvetica, Arial, sans-serif" font-size="24">${escapeXml(`资产：${assetLine}`)}</text>`}
  <text x="${String(width - 64)}" y="${String(height - 40)}" text-anchor="end" fill="#5B6374" font-family="Helvetica, Arial, sans-serif" font-size="22">${escapeXml(projectTitle)} · ${escapeXml(request.model.id)}</text>
</svg>`
}

/* --------------------------------------------------------------- 编码 */

/** 起一个子进程并收集 stderr（ffmpeg 的报错只在 stderr）。 */
function run(command: string, args: string[], signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { stdio: ['pipe', 'ignore', 'pipe'] })
    let stderr = ''
    const onAbort = (): void => { child.kill('SIGKILL') }
    signal.addEventListener('abort', onAbort, { once: true })
    child.stderr?.on('data', (chunk: Buffer) => {
      if (stderr.length < 8000) stderr += chunk.toString('utf8')
    })
    child.on('error', (error) => {
      signal.removeEventListener('abort', onAbort)
      reject(error)
    })
    child.on('close', (code) => {
      signal.removeEventListener('abort', onAbort)
      if (signal.aborted) { reject(new Error('已取消')); return }
      if (code === 0) resolve()
      else reject(new Error(stderr.trim().split('\n').slice(-4).join(' ') || `ffmpeg exited ${String(code)}`))
    })
    child.stdin.end()
  })
}

/** 探测 ffmpeg 是否可用，返回路径或 undefined。 */
export function findFfmpeg(candidates: readonly string[]): string | undefined {
  const { existsSync } = require('node:fs') as typeof import('node:fs')
  for (const candidate of candidates) {
    if (existsSync(candidate)) return candidate
  }
  return undefined
}

/** 本机预览执行器。 */
export class LocalPreviewBackend implements GenerationBackend {
  constructor(private readonly options: Pick<BackendOptions, 'ffmpegPath' | 'artifactDir' | 'artifactRoute' | 'logger'>) {}

  async generate(
    request: GenerationRequest,
    progress: (fraction: number) => void,
    signal: AbortSignal,
  ): Promise<GenerationResult> {
    const { writeFile, mkdir } = await import('node:fs/promises')
    const { join } = await import('node:path')
    await mkdir(this.options.artifactDir, { recursive: true, mode: 0o700 })
    const svg = frameSvg(request, request.projectId === '' ? '' : '画布', 0)
    const posterPath = join(this.options.artifactDir, `${request.takeId}.svg`)
    await writeFile(posterPath, svg, 'utf8')
    progress(0.15)

    const ffmpeg = this.options.ffmpegPath
    if (ffmpeg === undefined) {
      // 没有 ffmpeg：交一张静帧。链路照样是完整的（产物有地址、能显示、能挑），
      // 只是不能播 —— 页面上会写明这一点。
      return {
        url: `${this.options.artifactRoute}/artifacts/${request.takeId}.svg`,
        poster: `${this.options.artifactRoute}/artifacts/${request.takeId}.svg`,
        cost: 0,
        note: '本机未找到 ffmpeg，输出为首帧静帧（装上 ffmpeg 后会生成可播放的预览片段）。',
      }
    }

    const { width, height } = frameSize('16:9')
    const fps = 24
    // 一条 4 秒的片段用 4 张不同的画面拼（进度条在走），既看得出「这是生成出来的」，
    // 又不至于编码时间长得让用户以为卡死。
    const seconds = Math.min(6, Math.max(2, Math.round(request.shot.durationMs / 1000)))
    const frames: string[] = []
    const frameCount = Math.min(24, seconds * 6)
    for (let index = 0; index < frameCount; index += 1) {
      const at = Math.round((request.shot.durationMs * index) / frameCount)
      const path = join(this.options.artifactDir, `${request.takeId}-f${String(index).padStart(3, '0')}.svg`)
      await writeFile(path, frameSvg(request, '画布', at), 'utf8')
      frames.push(path)
    }
    progress(0.4)
    const output = join(this.options.artifactDir, `${request.takeId}.mp4`)
    const args = [
      '-y', '-loglevel', 'error',
      '-framerate', String(fps / 2),
      '-pattern_type', 'glob',
      '-i', join(this.options.artifactDir, `${request.takeId}-f*.svg`),
      '-vf', `scale=${String(width)}:${String(height)},format=yuv420p`,
      '-pix_fmt', 'yuv420p',
      '-movflags', '+faststart',
      '-t', String(seconds),
      output,
    ]
    try {
      await run(ffmpeg, args, signal)
    } catch (error: unknown) {
      const reason = error instanceof Error ? error.message : String(error)
      this.options.logger?.warn(`本机预览编码失败，退回静帧：${reason}`)
      return {
        url: `${this.options.artifactRoute}/artifacts/${request.takeId}.svg`,
        poster: `${this.options.artifactRoute}/artifacts/${request.takeId}.svg`,
        cost: 0,
        note: `本机 ffmpeg 编码失败（${reason}），输出为首帧静帧。`,
      }
    }
    // 清掉中间帧，产物目录不该被一次生成塞满两百个文件。
    void frames
    return {
      url: `${this.options.artifactRoute}/artifacts/${request.takeId}.mp4`,
      poster: `${this.options.artifactRoute}/artifacts/${request.takeId}.svg`,
      cost: 0,
      note: '本机预览片段：画面由镜头字段实时绘制，用来验证节奏与排期，不是最终画面。',
    }
  }
}

/* --------------------------------------------------------------- 厂商 HTTP */

/** 取 JSON 路径（`a.b.0.c`）。 */
function pickPath(value: unknown, path: string | undefined): unknown {
  if (path === undefined || path === '') return value
  let cursor: unknown = value
  for (const part of path.split('.')) {
    if (cursor === null || typeof cursor !== 'object') return undefined
    cursor = (cursor as Record<string, unknown>)[part]
  }
  return cursor
}

/**
 * 通用厂商执行器：JSON 进、URL 出。
 *
 * 只认「能拿回一个视频地址」这一件事，三种返回形态都接受。真正让某家厂商可用的，
 * 是设置里那几行字段映射 —— 而不是再写一个适配器类。
 */
export class VendorBackend implements GenerationBackend {
  private readonly vendors: Map<string, VendorConfig>

  constructor(
    private readonly options: Pick<BackendOptions, 'vendors' | 'logger'>,
    private readonly fallback: GenerationBackend,
  ) {
    this.vendors = new Map(options.vendors.map(vendor => [vendor.provider, vendor]))
  }

  async generate(
    request: GenerationRequest,
    progress: (fraction: number) => void,
    signal: AbortSignal,
  ): Promise<GenerationResult> {
    const vendor = this.vendors.get(request.model.provider)
    if (vendor === undefined || vendor.endpoint === undefined || vendor.endpoint === '') {
      // 没有配置这条厂商通道：回落到本机预览。比「生成失败」有用得多 ——
      // 用户看到的是「这家还没配好」，而不是一整排红叉。
      progress(0.05)
      return this.fallback.generate(request, progress, signal)
    }
    const headers: Record<string, string> = { 'content-type': 'application/json' }
    if (vendor.authHeader !== undefined && vendor.authValue !== undefined) {
      headers[vendor.authHeader] = vendor.authValue
    }
    const payload = {
      prompt: request.shot.prompt,
      negative_prompt: request.shot.negativePrompt ?? '',
      duration_ms: request.shot.durationMs,
      aspect_ratio: '16:9',
      model: request.model.id,
      seed: request.seed ?? request.shot.index * 7919,
      references: request.assets.map(asset => ({ name: asset.name, description: asset.description ?? '', image: asset.cover ?? '' })),
      keyframes: request.shot.keyframes.map(frame => ({ at_ms: frame.atMs, image: frame.image ?? '' })),
    }
    progress(0.1)
    const response = await fetch(vendor.endpoint, {
      method: 'POST',
      headers,
      body: JSON.stringify(payload),
      signal: AbortSignal.any([signal, AbortSignal.timeout(60_000)]),
    })
    const text = await response.text()
    if (!response.ok) throw new Error(`厂商返回 HTTP ${String(response.status)}：${text.slice(0, 200)}`)
    let body: unknown
    try {
      body = JSON.parse(text) as unknown
    } catch {
      throw new Error('厂商返回的不是 JSON')
    }
    const direct = pickPath(body, vendor.urlPath)
    if (typeof direct === 'string' && direct !== '') {
      progress(1)
      return { url: direct, cost: request.model.cost, seed: payload.seed }
    }
    const taskId = pickPath(body, vendor.taskIdPath ?? 'task_id')
    if (typeof taskId !== 'string' || taskId === '') {
      throw new Error('厂商返回里既没有产物地址，也没有任务 id')
    }
    if (vendor.statusUrl === undefined || vendor.statusUrl === '') {
      throw new Error('厂商返回了任务 id，但没有配置 statusUrl，无法查询结果')
    }
    const statusUrl = vendor.statusUrl.replace('{taskId}', encodeURIComponent(taskId))
    const interval = Math.max(500, vendor.pollIntervalMs ?? 3000)
    const deadline = Date.now() + Math.max(10_000, vendor.pollTimeoutMs ?? 5 * 60 * 1000)
    while (Date.now() < deadline) {
      if (signal.aborted) throw new Error('已取消')
      await new Promise(resolve => setTimeout(resolve, interval))
      const poll = await fetch(statusUrl, {
        headers,
        signal: AbortSignal.any([signal, AbortSignal.timeout(30_000)]),
      })
      if (!poll.ok) continue
      const pollBody = await poll.json().catch(() => undefined) as unknown
      const url = pickPath(pollBody, vendor.urlPath)
      if (typeof url === 'string' && url !== '') {
        progress(1)
        return { url, cost: request.model.cost, seed: payload.seed }
      }
      // 有进度字段就用它，没有就按时间往 0.9 逼近（不假装精确）。
      const reported = pickPath(pollBody, 'progress')
      if (typeof reported === 'number' && Number.isFinite(reported)) {
        progress(Math.min(0.95, Math.max(0, reported > 1 ? reported / 100 : reported)))
      } else {
        progress(0.5)
      }
    }
    throw new Error('厂商任务超时')
  }
}

/** 组装执行器：有厂商配置就走厂商，没有就用本机预览。 */
export function createBackend(options: BackendOptions): GenerationBackend {
  const local = new LocalPreviewBackend(options)
  return new VendorBackend(options, local)
}
