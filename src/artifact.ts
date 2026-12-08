/**
 * 产物与资产的本地存储。
 *
 * 视频不进项目 JSON（一个 4 秒片段就是几 MB，塞进 JSON 之后每次回写进度都要重写它），
 * 而是落在 `<数据目录>/artifacts/` 里，项目里只存一个相对路由：
 * `/dsh-ai-video-canvas/artifacts/<文件名>`。路由按扩展名给对 Content-Type，并按文件名
 * 校验（只允许安全字符、不允许 `..`），所以这个静态端点不会变成目录穿越。
 *
 * @module dsh-ai-video-canvas/artifact
 */
import { readFile, stat } from 'node:fs/promises'
import { extname, join, normalize } from 'node:path'
import { dataPath } from './store.ts'

/** 产物目录。 */
export function artifactDir(): string {
  return dataPath('artifacts')
}

/** 浏览器可直接访问的产物路由前缀（挂在插件自身的路由前缀下）。 */
export const ARTIFACT_ROUTE = '/dsh-ai-video-canvas/artifacts'

/** 扩展名 → Content-Type。只列本插件会写的那几种。 */
const MIME: Readonly<Record<string, string>> = {
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.json': 'application/json; charset=utf-8',
}

/** 文件名是否安全（没有分隔符、没有 `..`、扩展名认识）。 */
export function isSafeArtifactName(name: string): boolean {
  if (name === '' || name.length > 200) return false
  if (name.includes('/') || name.includes('\\') || name.includes('\0')) return false
  if (name === '.' || name === '..' || name.startsWith('.')) return false
  if (!/^[A-Za-z0-9._-]+$/u.test(name)) return false
  return MIME[extname(name).toLowerCase()] !== undefined
}

/** 读一个产物文件的字节与 MIME；不存在或名字不安全时返回 undefined。 */
export async function readArtifact(name: string): Promise<{ body: Buffer; type: string; size: number } | undefined> {
  if (!isSafeArtifactName(name)) return undefined
  const path = normalize(join(artifactDir(), name))
  try {
    const info = await stat(path)
    if (!info.isFile()) return undefined
    const body = await readFile(path)
    return {
      body,
      type: MIME[extname(path).toLowerCase()] ?? 'application/octet-stream',
      size: body.byteLength,
    }
  } catch {
    return undefined
  }
}
