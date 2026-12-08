#!/usr/bin/env node
/**
 * 端到端自检：不需要 DSH 宿主，用一个最小的 webServer 替身直接调 `apply()`。
 *
 * 它跑的是**真的路由、真的落盘、真的队列**（本机预览后端），所以能证明：
 * 授权门禁（402）、拆分镜、资产、关键帧、并发生成、产物静态服务、选片、清授权后锁功能。
 *
 * 有 ffmpeg 时还会跑视频反解析那一段（上传 → 切点 → 抽帧 → 审阅改动 → 应用）。
 * 没有 ffmpeg 时该段跳过并明确写出来 —— 跳过不等于通过。
 *
 * 用法：`AVC_KEY=AVC-XXXX-XXXX-XXXX node e2e-check.mjs`
 * 需要先在 127.0.0.1:8787 起授权服务（`node scripts/license-server.mjs`）。
 */
import { execFileSync } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { createServer } from 'node:http'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const KEY = process.env.AVC_KEY
if (typeof KEY !== 'string' || KEY === '') {
  console.error('需要环境变量 AVC_KEY（授权码）。先跑：node scripts/issue-license.mjs --subject 自检 --days 7 --plan pro')
  process.exit(2)
}

const home = mkdtempSync(join(tmpdir(), 'avc-e2e-'))
process.env.DSH_HOME = home

const { apply } = await import('./lib/index.js')

/**
 * 最小 webServer 替身：exact / prefix 两种匹配，和宿主同一套优先级。
 *
 * 重复注册必须抛错 —— 真实 `WebServer.register` 对同一 (kind, path) 会 throw，
 * 而一次抛错会让**它之后的所有路由**都挂不上。替身如果只是 push，这类问题在自检里
 * 全绿、到了真机才发现（产物 404 就是这么漏掉的）。
 */
const routes = []
const webServer = {
  register(route) {
    const table = route.kind === 'exact' ? 'exact' : 'prefix'
    if (routes.some(existing => (existing.kind === 'exact' ? 'exact' : 'prefix') === table && existing.path === route.path)) {
      throw new Error(`webserver: duplicate ${route.kind} route "${route.path}"`)
    }
    routes.push(route)
    return () => { const index = routes.indexOf(route); if (index >= 0) routes.splice(index, 1) }
  },
}
const cleanups = []
const registrationErrors = []
const makeCtx = () => ({
  logger: { warn: message => console.log('  [warn]', message), info: message => console.log('  [info]', message) },
  // 最小的「没有可选服务」的 profile：反解析必须能在这上面降级出结果。
  get: () => undefined,
  effect(fn) {
    // 真实 cordis 的 effect 会捕获异常并让插件停在 failed；这里记下来，后面统一判失败。
    try {
      const dispose = fn()
      if (typeof dispose === 'function') cleanups.push(dispose)
    } catch (error) {
      registrationErrors.push(error instanceof Error ? error.message : String(error))
    }
  },
  inject(_names, callback) { callback({ ...makeCtx(), webServer }) },
})
/*
  先探测 ffmpeg 再 apply：插件在 apply 时就把 ffmpeg 路径定下来了，探测放在后面的话，
  自检认为「有 ffmpeg」（进了反解析那一段），插件却仍然是「没有」—— 两边判断不一致，
  表现出来是上传 400 之后脚本自己崩掉。
*/
const FF_CANDIDATES = [
  process.env.AVC_FFMPEG_PATH,
  '.build/dltest/ffmpeg',
  '/opt/homebrew/bin/ffmpeg',
  '/usr/local/bin/ffmpeg',
  '/usr/bin/ffmpeg',
]
const ffmpeg = FF_CANDIDATES.find(candidate => typeof candidate === 'string' && candidate !== '' && existsSync(candidate))

apply(makeCtx(), {
  licenseServerUrl: 'http://127.0.0.1:8787',
  defaultConcurrency: 2,
  ...ffmpeg === undefined ? {} : { ffmpegPath: ffmpeg },
})

const server = createServer((req, res) => {
  const path = (req.url ?? '/').split('?')[0]
  const exact = routes.find(route => route.kind === 'exact' && route.path === path)
  if (exact !== undefined) { exact.handler(req, res); return }
  const prefix = routes
    .filter(route => route.kind === 'prefix' && (path === route.path || path.startsWith(`${route.path}/`)))
    .sort((left, right) => right.path.length - left.path.length)[0]
  if (prefix !== undefined) { prefix.handler(req, res); return }
  res.writeHead(404); res.end('{}')
})
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
const base = `http://127.0.0.1:${String(server.address().port)}`

const call = async (path, init) => {
  const response = await fetch(base + path, init)
  const text = await response.text()
  let body
  try { body = JSON.parse(text) } catch { body = text.slice(0, 200) }
  return { status: response.status, body }
}
const jsonInit = body => ({ method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body ?? {}) })
const post = (path, body) => call(path, jsonInit(body))
const patch = (path, body) => call(path, { ...jsonInit(body), method: 'PATCH' })

let failures = 0
const check = (name, ok, detail) => {
  if (ok) console.log('  ok    ', name)
  else { failures += 1; console.log('  FAIL  ', name, JSON.stringify(detail)?.slice(0, 320) ?? '') }
}

// 1. 未授权：读得到，写被拒
check('no route registration errors', registrationErrors.length === 0, registrationErrors)
let r = await call('/dsh-ai-video-canvas/status')
check('status 200', r.status === 200, r)
check('license none', r.body.license.state === 'none', r.body.license)
check('no features', r.body.license.features.generate === false, r.body.license.features)
r = await post('/dsh-ai-video-canvas/projects', { title: 'x' })
check('write locked without license (402)', r.status === 402, r)

// 2. 授权
r = await post('/dsh-ai-video-canvas/license', { action: 'set', key: KEY })
check('license accepted', r.status === 200 && r.body.state === 'active', r)
check('features on', r.body.features?.generate === true && r.body.features?.timeline === true, r.body.features)
check('concurrency from token', r.body.maxConcurrent >= 1, r.body)

// 服务器地址：页面能读回来，且换成不存在的地址后改回来仍能校验成功。
r = await post('/dsh-ai-video-canvas/license', { action: 'read' })
check('server url exposed', r.status === 200 && r.body.serverUrl === 'http://127.0.0.1:8787', r.body)
r = await post('/dsh-ai-video-canvas/license', { action: 'server', serverUrl: 'http://127.0.0.1:8787/' })
check('server url settable', r.status === 200 && r.body.serverUrl === 'http://127.0.0.1:8787', r.body)
check('still active after server set', r.body.state === 'active', r.body)

// 3. 项目 + 拆分镜
r = await post('/dsh-ai-video-canvas/projects', { title: '夜雨短片' })
check('project created', r.status === 201, r)
const projectId = r.body.project?.id
const script = [
  '场 1 内景 咖啡馆 日',
  '林夏：（小声）你迟到了。',
  '她把伞收起来，水珠落了一地。',
  '顾言：路上堵。特写 他的手表。',
].join('\n')
r = await post(`/dsh-ai-video-canvas/projects/${projectId}/split`, { script, apply: true })
check('split', r.status === 200 && (r.body.shots?.length ?? 0) >= 3, r.body)

r = await call(`/dsh-ai-video-canvas/projects/${projectId}`)
check('project read', r.status === 200, r)
const shots = r.body.project?.shots ?? []
check('shots have fields', shots.every(shot => shot.shotSize !== undefined && shot.durationMs > 0), shots[0])
check('dialogue captured', shots.some(shot => shot.dialogue !== undefined), shots.map(shot => shot.dialogue))
check('shot size inferred', shots.some(shot => shot.shotSize === '特写'), shots.map(shot => shot.shotSize))

// 3b. 剧本单独存盘（页面的「保存」按钮走这条）—— 不重新拆分镜也要留下来。
const editedScript = `${script}\n场 2 外景 街道 夜\n林夏：（抬头）雨停了。`
r = await patch(`/dsh-ai-video-canvas/projects/${projectId}`, { script: editedScript })
check('script saved alone', r.status === 200, r)
r = await call(`/dsh-ai-video-canvas/projects/${projectId}`)
check('saved script persists', r.body.project?.script === editedScript, r.body.project?.script)
check('saving script keeps shots', (r.body.project?.shots?.length ?? 0) === shots.length, r.body.project?.shots?.length)

// 4. 资产 + 引用
r = await post(`/dsh-ai-video-canvas/projects/${projectId}/assets`, { kind: 'character', name: '林夏', description: '短发，米色风衣' })
check('asset created', r.status === 201, r)
const assetId = r.body.asset?.id
r = await patch(`/dsh-ai-video-canvas/projects/${projectId}/shots/${shots[0].id}`, { assetIds: [assetId], prompt: '雨天的咖啡馆，林夏推门进来' })
check('shot references asset', r.status === 200 && r.body.shot.assetIds.includes(assetId), r)

// 5. 关键帧：加、改时间、绑资产
r = await post(`/dsh-ai-video-canvas/projects/${projectId}/shots/${shots[0].id}/keyframes`, { atMs: 500, assetId })
check('keyframe added', r.status === 200 && r.body.keyframes.length === 1, r)
const keyframeId = r.body.keyframes?.[0]?.id
r = await patch(`/dsh-ai-video-canvas/projects/${projectId}/shots/${shots[0].id}/keyframes/${keyframeId}`, { atMs: 1200 })
check('keyframe retimed', r.status === 200 && r.body.keyframes[0].atMs === 1200, r)

// 6. 并发生成
r = await post(`/dsh-ai-video-canvas/projects/${projectId}/shots/${shots[0].id}/generate`, { model: 'local-preview', count: 2 })
check('generate accepted', r.status === 202 && r.body.jobs?.length === 2, r)
for (let attempt = 0; attempt < 80; attempt += 1) {
  await new Promise(resolve => setTimeout(resolve, 500))
  r = await call('/dsh-ai-video-canvas/queue')
  if ((r.body.running ?? 0) === 0 && (r.body.waiting ?? 0) === 0) break
}
r = await call(`/dsh-ai-video-canvas/projects/${projectId}`)
const takes = r.body.project?.shots[0]?.takes ?? []
check('every take settled', takes.length === 2 && takes.every(take => take.state !== 'running' && take.state !== 'queued'), takes.map(take => take.state))
const succeeded = takes.filter(take => take.state === 'succeeded')
check('at least one take succeeded', succeeded.length >= 1, takes)
check('take has artifact url', typeof succeeded[0]?.url === 'string' && succeeded[0].url.includes('/artifacts/'), succeeded[0])

// 7. 产物可取
if (succeeded[0]?.poster !== undefined) {
  const response = await fetch(new URL(succeeded[0].poster, base))
  check('artifact served', response.status === 200, response.status)
  check('artifact content-type', (response.headers.get('content-type') ?? '').includes('svg'), response.headers.get('content-type'))
}

// 8. 选片 + 队列控件
r = await post(`/dsh-ai-video-canvas/projects/${projectId}/shots/${shots[0].id}/select`, { takeId: succeeded[0].id })
check('take selected', r.status === 200, r)
r = await post('/dsh-ai-video-canvas/queue/control', { action: 'concurrency', value: 2 })
check('concurrency set', r.status === 200 && r.body.concurrency === 2, r)
r = await post('/dsh-ai-video-canvas/queue/control', { action: 'concurrency', value: 99 })
check('concurrency capped by license', r.body.concurrency <= 4, r)

// 9. 视频反解析（有 ffmpeg 才跑）
/*
   用合成素材而不是样片：样片是几十 MB 的二进制，进不了仓库；而合成素材的正确答案是
   已知的 —— 几刀、第几镜在动，都能断言。用真素材只能断言「跑完了」，那不是自检。
*/
if (ffmpeg === undefined) {
  console.log('  skip   analyze: no ffmpeg on this machine (set AVC_FFMPEG_PATH to cover it)')
} else {
  const fixtureDir = mkdtempSync(join(tmpdir(), 'avc-fixture-'))
  const ff = (...args) => execFileSync(ffmpeg, ['-hide_banner', '-loglevel', 'error', ...args])
  const still = join(fixtureDir, 'still.png')
  const pan = join(fixtureDir, 'pan.mp4')
  const fixture = join(fixtureDir, 'fixture.mp4')
  ff('-f', 'lavfi', '-i', 'testsrc2=size=1920x1080:rate=1:duration=1', '-frames:v', '1', '-y', still)
  // 摇镜：从静图里取一个窗口横向平移 —— 这一镜的「在动」是可控的。
  ff('-loop', '1', '-i', still, '-t', '2',
    '-vf', "crop=960:540:x='(iw-ow)/2+t*120':y='(ih-oh)/2',scale=640:360", '-r', '25', '-y', pan)
  /*
    静止 2s + 同一张图裁一刀（换构图，模拟「同一个机位的另一个景别」）2s + 摇镜 2s：
    两个接缝就是两刀。三段必须先统一到同一尺寸再 concat —— concat 要求输入格式一致，
    否则 ffmpeg 直接报 parameters do not match。
  */
  ff('-loop', '1', '-i', still, '-loop', '1', '-i', still, '-i', pan,
    '-filter_complex',
    '[0:v]scale=640:360,trim=duration=2,setpts=PTS-STARTPTS[a];'
    + '[1:v]crop=960:540:200:120,scale=640:360,trim=duration=2,setpts=PTS-STARTPTS[b];'
    + '[2:v]scale=640:360,trim=duration=2,setpts=PTS-STARTPTS[c];'
    + '[a][b][c]concat=n=3:v=1:a=0,fps=25[out]',
    '-map', '[out]', '-pix_fmt', 'yuv420p', '-y', fixture)

  r = await call('/dsh-ai-video-canvas/analysis/capability')
  check('analyze capability 200', r.status === 200, r)
  check('analyze sees ffmpeg', r.body.ffmpeg?.ready === true, r.body.ffmpeg)
  check('analyze allowed under pro', r.body.allowed === true, r.body.allowed)
  // 这个 ctx 没有 llm / attachments：视觉模型必须是空的，且反解析照样能出结果。
  check('analyze degrades without vision model', Array.isArray(r.body.visionModels) && r.body.visionModels.length === 0, r.body.visionModels)

  const bytes = readFileSync(fixture)
  let upload = await fetch(`${base}/dsh-ai-video-canvas/analysis/upload`, {
    method: 'POST',
    headers: {
      'content-type': 'application/octet-stream',
      'x-project-id': projectId,
      'x-file-name': Buffer.from('合成素材.mp4', 'utf8').toString('base64'),
      'x-use-model': '0',
    },
    body: bytes,
  })
  let uploaded = JSON.parse(await upload.text())
  check('analyze upload accepted', upload.status === 202, uploaded)
  check('analyze keeps utf8 file name', uploaded.job?.video?.fileName === '合成素材.mp4', uploaded.job?.video?.fileName)
  check('analyze probes duration', (uploaded.job?.video?.durationMs ?? 0) > 5000, uploaded.job?.video)

  // 轮询到结束。6 秒素材在 64×36 上扫一遍是秒级的，但解码器启动有开销。
  let job = uploaded.job ?? { id: '', state: 'failed' }
  if (typeof job.id !== 'string' || job.id === '') {
    // 上传已经被拒（上面那条 check 会报出来）；这里没有 job 可轮询，直接收尾，
    // 不要往下解引用把它变成一次进程崩溃 —— 崩溃会把后面所有检查一起吞掉。
    check('analyze produced a job', false, uploaded)
  } else for (let attempt = 0; attempt < 120; attempt += 1) {
    await new Promise(resolve => setTimeout(resolve, 250))
    const polled = await call(`/dsh-ai-video-canvas/analysis/${encodeURIComponent(job.id)}`)
    job = polled.body.job ?? job
    if (job.state === 'ready' || job.state === 'failed') break
  }
  check('analyze finished ready', job.state === 'ready', { state: job.state, error: job.error, log: job.log })
  check('analyze found the two cuts', (job.shots?.length ?? 0) === 3, job.shots?.map(shot => [shot.startMs, shot.endMs]))
  check('analyze marks the panning shot as moving', (job.shots ?? []).some(shot => shot.cameraMove !== '固定'), (job.shots ?? []).map(shot => shot.cameraMove))
  check('analyze grabbed first and last frame', (job.shots ?? []).every(shot => shot.head !== undefined && shot.tail !== undefined), (job.shots ?? []).map(shot => [shot.head !== undefined, shot.tail !== undefined]))
  check('analyze did not use a model', job.usedModel === false, job.usedModel)
  check('analyze wrote a script', typeof job.script === 'string' && job.script.includes('场 1'), job.script?.slice(0, 120))

  // 抽出来的帧必须真能取到（路由 + 落盘都对）。
  const headUrl = job.shots?.[0]?.head?.url
  const frameResponse = await fetch(new URL(headUrl, base))
  check('analyze frame served', frameResponse.status === 200, frameResponse.status)
  check('analyze frame is jpeg', (frameResponse.headers.get('content-type') ?? '').includes('jpeg'), frameResponse.headers.get('content-type'))

  // 审阅：只应用前两镜，并改掉第一镜的标题 —— 证明「用户改过的字段」被写进去了。
  const before = await call(`/dsh-ai-video-canvas/projects/${projectId}`)
  const shotCountBefore = before.body.project?.shots?.length ?? 0
  const keep = job.shots.slice(0, 2)
  r = await post(`/dsh-ai-video-canvas/analysis/${encodeURIComponent(job.id)}/apply`, {
    shots: keep.map(shot => shot.id),
    assets: [],
    overrides: { [keep[0].id]: { title: '人工改过的标题' } },
    script: false,
  })
  check('analyze apply accepted', r.status === 200, r)
  check('analyze applied only the selected shots', r.body.addedShots === 2, r.body)

  const after = await call(`/dsh-ai-video-canvas/projects/${projectId}`)
  const applied = (after.body.project?.shots ?? []).slice(shotCountBefore)
  check('analyze appended shots', applied.length === 2, applied.length)
  check('analyze honoured the override', applied[0]?.title === '人工改过的标题', applied[0]?.title)
  // 首尾帧要变成关键帧：反解析和关键帧时间轴必须是同一套数据。
  check('analyze turned frames into keyframes', (applied[0]?.keyframes?.length ?? 0) === 2, applied[0]?.keyframes)
  check('analyze keyframe image points at artifact', String(applied[0]?.keyframes?.[0]?.image ?? '').includes('/artifacts/'), applied[0]?.keyframes?.[0])
  check('analyze skips script when asked', after.body.project?.script === editedScript, after.body.project?.script?.slice(0, 80))

  // 再应用一次必须被拒：已经写过的作业不该写出第二份。
  r = await post(`/dsh-ai-video-canvas/analysis/${encodeURIComponent(job.id)}/apply`, { shots: keep.map(shot => shot.id) })
  check('analyze rejects re-apply', r.status === 400, r)

  rmSync(fixtureDir, { recursive: true, force: true })
}

// 10. 清授权后：读还在，写被拒
r = await post('/dsh-ai-video-canvas/license', { action: 'clear' })
check('license cleared', r.status === 200 && r.body.state === 'none', r)
r = await post(`/dsh-ai-video-canvas/projects/${projectId}/shots/${shots[0].id}/generate`, { model: 'local-preview' })
check('generate locked after expiry', r.status === 402, r)
r = await call(`/dsh-ai-video-canvas/projects/${projectId}`)
check('read still allowed', r.status === 200, r.status)
r = await fetch(`${base}/dsh-ai-video-canvas/analysis/upload`, {
  method: 'POST',
  headers: { 'content-type': 'application/octet-stream', 'x-project-id': projectId },
  body: 'x',
})
check('analyze upload locked after expiry', r.status === 402, r.status)

// 11. 产物路径穿越被拦
r = await call('/dsh-ai-video-canvas/artifacts/..%2f..%2flicense.json')
check('artifact traversal blocked', r.status === 400 || r.status === 404, r)

// 12. 注册在「最后一个可能撞车的位置」之后的路由确实挂上了。
// 这类断言存在的理由：一次重复注册抛错只影响它之后注册的路由，前面的检查照样全绿。
r = await call('/dsh-ai-video-canvas/providers')
check('providers route mounted', r.status === 200 && Array.isArray(r.body.models), r)
check('still no registration errors', registrationErrors.length === 0, registrationErrors)

server.close()
for (const dispose of cleanups) { try { dispose() } catch { /* 已经关掉的 */ } }
rmSync(home, { recursive: true, force: true })
console.log(failures === 0 ? '\nALL PASS' : `\n${String(failures)} FAILURES`)
process.exit(failures === 0 ? 0 : 1)
