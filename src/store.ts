/**
 * 插件自己的数据目录与文件读写。
 *
 * 目录是 `<DSH_HOME>/.ai-video-canvas/`（`DSH_HOME` 缺省是 `~/.dsh`）。和 XD Pool 的
 * `.xdpool/` 同一个思路：插件状态不写进 profile 的 settings 文档 —— 剧本、资产图、
 * 产物 URL 都是大块内容，塞进配置文档会被宿主整套校验 + 回显，任一 schema 变化都
 * 变成用户数据的迁移风险。
 *
 * 所有写盘都是「写临时文件 + rename」的原子替换：生成队列每几秒就写一次进度，
 * 半截 JSON 会让下一次启动把整个项目读成空。
 *
 * @module dsh-ai-video-canvas/store
 */
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import { dirname, join } from 'node:path'
import { env } from 'node:process'

/** `~/.dsh` 或 `$DSH_HOME`。 */
export function dshHome(): string {
  const fromEnv = env['DSH_HOME']
  return typeof fromEnv === 'string' && fromEnv !== '' ? fromEnv : join(homedir(), '.dsh')
}

/** 插件数据目录。 */
export function dataDir(): string {
  return join(dshHome(), '.ai-video-canvas')
}

export function dataPath(...parts: string[]): string {
  return join(dataDir(), ...parts)
}

/** 读一个 JSON 文件；不存在或读不懂时返回 undefined，永不抛错。 */
export async function readJson<T>(path: string): Promise<T | undefined> {
  try {
    return JSON.parse(await readFile(path, 'utf8')) as T
  } catch {
    return undefined
  }
}

/** 原子写一个 JSON 文件。 */
export async function writeJson(path: string, value: unknown): Promise<void> {
  await mkdir(dirname(path), { recursive: true, mode: 0o700 })
  const temp = `${path}.tmp-${String(process.pid)}-${String(Date.now())}`
  await writeFile(temp, `${JSON.stringify(value, null, 2)}\n`, { mode: 0o600 })
  await rename(temp, path)
}

/** 页面里能直接用的图片/视频体积上限：超过就不往 data URI 里塞了。 */
export const MAX_INLINE_BYTES = 8 * 1024 * 1024

/** 生成一个够短的 id：可读、可排序、不依赖外部库。 */
export function newId(prefix: string): string {
  const stamp = Date.now().toString(36)
  const rand = Math.random().toString(36).slice(2, 8)
  return `${prefix}_${stamp}${rand}`
}
