/**
 * 模型目录：页面上「用哪个模型生成」的那张表。
 *
 * 目录是**可配置的**，不是写死的一串厂商名。内置一条 `local-preview`（本机预览，
 * 不联网、不花钱），其余条目由用户在插件设置里给出「厂商 id + 模型 id + 单价」，
 * 真正发请求的是 `backend.ts` 里的 HTTP 适配器。这样：
 *
 *  - 不开通任何厂商也能把整条链路跑通（预览模型）；
 *  - 接了哪家就写哪家，不需要为每家厂商改代码；
 *  - 单价写在目录里，队列按它扣积分，页面按它显示每次花费。
 *
 * @module dsh-ai-video-canvas/providers
 */
import type { ProviderModel } from './protocol.ts'

/** 内置的本地预览模型：永远可用，代价 0。 */
export const LOCAL_MODEL: ProviderModel = {
  id: 'local-preview',
  label: '本机预览（不联网）',
  provider: 'local',
  cost: 0,
  maxDurationMs: 30_000,
}

/** 一条自定义厂商模型的原始配置（来自插件设置）。 */
export interface ProviderRowConfig {
  /** 厂商 id，例如 `kling`。 */
  provider: string
  /** 厂商侧的模型 id。 */
  model: string
  /** 页面上的显示名。 */
  label?: string
  /** 积分 / 次。 */
  cost?: number
  /** 时长上限（毫秒）。0 或不填表示不限。 */
  maxDurationMs?: number
}

/** 解析插件设置里的模型表；坏条目跳过，不因为一行写错让整张表空掉。 */
export function modelsFromConfig(rows: readonly ProviderRowConfig[] | undefined): ProviderModel[] {
  const out: ProviderModel[] = [LOCAL_MODEL]
  const seen = new Set<string>([LOCAL_MODEL.id])
  for (const row of rows ?? []) {
    if (row === null || typeof row !== 'object') continue
    const provider = typeof row.provider === 'string' ? row.provider.trim() : ''
    const model = typeof row.model === 'string' ? row.model.trim() : ''
    if (provider === '' || model === '') continue
    const id = `${provider}:${model}`
    if (seen.has(id)) continue
    seen.add(id)
    out.push({
      id,
      label: typeof row.label === 'string' && row.label.trim() !== '' ? row.label.trim() : `${provider} / ${model}`,
      provider,
      cost: typeof row.cost === 'number' && Number.isFinite(row.cost) ? Math.max(0, row.cost) : 0,
      maxDurationMs: typeof row.maxDurationMs === 'number' && Number.isFinite(row.maxDurationMs)
        ? Math.max(0, Math.round(row.maxDurationMs))
        : 0,
    })
  }
  return out
}

/** 按 id 找一条模型；找不到时回落到本地预览，生成不会因为模型改过名而卡死。 */
export function modelById(models: readonly ProviderModel[], id: string | undefined): ProviderModel {
  if (id === undefined) return LOCAL_MODEL
  return models.find(item => item.id === id) ?? LOCAL_MODEL
}
