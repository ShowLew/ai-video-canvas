/**
 * 资产页：角色 / 场景 / 道具 / 音色 / 动作。
 *
 * 这页的用处只有一条：**一致性**。所以每个资产都强调「参考图 + 描述」——这两样会被
 * 拼进生成请求，是跨镜头、跨集保持同一张脸的唯一手段。版本链留着是因为参考图要迭代，
 * 而旧版本不能一删就没（复跑旧镜头时还要用）。
 *
 * @module dsh-ai-video-canvas/client/AssetsPage
 */
import { useState, type ReactNode } from 'react'
import type { Asset, AssetKind, Project } from '../protocol.ts'
import { ASSET_KINDS, ASSET_KIND_LABEL } from '../protocol.ts'
import { fileToDataUri } from './api.ts'
import type { Session } from './session.ts'
import type { Translate } from './locales.ts'

/** 一个资产的卡。 */
function AssetCard(props: {
  t: Translate
  asset: Asset
  usedBy: number
  disabled: boolean
  onDelete: () => void
  onNewVersion: (image: string) => void
}): ReactNode {
  const { t, asset, usedBy, disabled } = props
  return (
    <article className="asset">
      <div className="asset-cover">
        {asset.cover !== undefined
          ? <img src={asset.cover} alt={asset.name} loading="lazy" />
          : <span>{ASSET_KIND_LABEL[asset.kind]}</span>}
      </div>
      <div className="asset-meta">
        <div className="asset-name" title={asset.name}>{asset.name}</div>
        <div className="asset-sub">
          {ASSET_KIND_LABEL[asset.kind]} · {t('assets.versions')} {asset.versions.length}
        </div>
        {usedBy > 0 ? (
          <div className="asset-sub" style={{ color: 'var(--text-dim)' }}>{t('assets.usedBy', { n: usedBy })}</div>
        ) : null}
        <div className="chip-row" style={{ marginTop: 8 }}>
          <label className="btn" data-size="sm" style={{ cursor: disabled ? 'not-allowed' : 'pointer', opacity: disabled ? 0.45 : 1 }}>
            {t('assets.newVersion')}
            <input
              type="file"
              accept="image/*"
              hidden
              disabled={disabled}
              onChange={event => {
                const file = event.target.files?.[0]
                if (file === undefined) return
                void fileToDataUri(file).then(image => { props.onNewVersion(image) })
                event.target.value = ''
              }}
            />
          </label>
          <button type="button" className="btn" data-size="sm" data-tone="danger" disabled={disabled} onClick={props.onDelete}>
            {t('common.delete')}
          </button>
        </div>
      </div>
    </article>
  )
}

/** 资产页主体。 */
export function AssetsPage(props: {
  t: Translate
  session: Session
}): ReactNode {
  const { t, session } = props
  const { project } = session
  const [kind, setKind] = useState<AssetKind>('character')
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [tags, setTags] = useState('')
  const [creating, setCreating] = useState(false)
  const [cover, setCover] = useState<string | undefined>(undefined)
  const disabled = !session.allows('assets')

  if (project === undefined) {
    return (
      <div className="main">
        <header className="mhead"><h1>{t('assets.title')}</h1></header>
        <div className="mbody">
          <div className="empty">
            <strong>{t('storyboard.emptyTitle')}</strong>
            <p>{t('storyboard.emptyBody')}</p>
          </div>
        </div>
      </div>
    )
  }

  const usedBy = (assetId: string): number =>
    project.shots.filter(shot => shot.assetIds.includes(assetId)).length

  const submit = (): void => {
    if (name.trim() === '') return
    const input: { kind: AssetKind; name: string; description?: string; cover?: string; tags?: string[] } = {
      kind,
      name: name.trim(),
    }
    if (description.trim() !== '') input.description = description.trim()
    if (cover !== undefined) input.cover = cover
    const parsed = tags.split(/[,，\s]+/u).map(tag => tag.trim()).filter(tag => tag !== '')
    if (parsed.length > 0) input.tags = parsed
    void session.addAsset(input)
    setName('')
    setDescription('')
    setTags('')
    setCover(undefined)
    setCreating(false)
  }

  const grouped = ASSET_KINDS.map(assetKind => ({
    kind: assetKind,
    items: project.assets.filter(asset => asset.kind === assetKind),
  })).filter(group => group.items.length > 0)

  return (
    <div className="main">
      <header className="mhead">
        <h1>{t('assets.title')}</h1>
        <span className="mhead-sub">{project.assets.length} 个 · {project.title}</span>
        <span className="mhead-actions">
          <button type="button" className="btn" data-size="sm" data-tone="primary" disabled={disabled} onClick={() => { setCreating(value => !value) }}>
            {t('assets.new')}
          </button>
        </span>
      </header>
      <div className="mbody">
        {disabled ? (
          <div className="banner" data-tone="warm">
            资产库未授权：可以浏览，但不能新建 / 上传 / 删除。
            <button type="button" className="btn" data-size="sm" onClick={() => { session.setPage('license') }}>{t('nav.license')}</button>
          </div>
        ) : null}

        {creating ? (
          <section className="sec">
            <div className="sec-head"><span className="sec-title">{t('assets.new')}</span></div>
            <div className="sec-body">
              <div className="grid-3">
                <div className="field">
                  <span className="field-label">{t('assets.kind')}</span>
                  <select className="select" value={kind} onChange={event => { setKind(event.target.value as AssetKind) }}>
                    {ASSET_KINDS.map(item => <option key={item} value={item}>{ASSET_KIND_LABEL[item]}</option>)}
                  </select>
                </div>
                <div className="field">
                  <span className="field-label">{t('assets.name')}</span>
                  <input className="input" value={name} onChange={event => { setName(event.target.value) }} />
                </div>
                <div className="field">
                  <span className="field-label">{t('assets.tags')}</span>
                  <input className="input" value={tags} onChange={event => { setTags(event.target.value) }} placeholder="主角, 街景" />
                </div>
                <div className="field" style={{ gridColumn: '1 / -1' }}>
                  <span className="field-label">{t('assets.desc')}</span>
                  <textarea
                    className="textarea"
                    rows={2}
                    value={description}
                    placeholder="外貌、服装、气质 —— 这句话会进提示词"
                    onChange={event => { setDescription(event.target.value) }}
                  />
                </div>
                <div className="field" style={{ gridColumn: '1 / -1' }}>
                  <span className="field-label">{t('assets.cover')}</span>
                  <div className="chip-row">
                    <label className="btn" data-size="sm" style={{ cursor: 'pointer' }}>
                      {t('assets.upload')}
                      <input
                        type="file"
                        accept="image/*"
                        hidden
                        onChange={event => {
                          const file = event.target.files?.[0]
                          if (file === undefined) return
                          void fileToDataUri(file).then(setCover)
                          event.target.value = ''
                        }}
                      />
                    </label>
                    {cover !== undefined ? <span className="chip" data-tone="ok">已选择</span> : null}
                  </div>
                </div>
              </div>
              <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
                <button type="button" className="btn" onClick={() => { setCreating(false) }}>{t('common.cancel')}</button>
                <button type="button" className="btn" data-tone="primary" disabled={name.trim() === ''} onClick={submit}>
                  {t('assets.create')}
                </button>
              </div>
            </div>
          </section>
        ) : null}

        {project.assets.length === 0 ? (
          <section className="sec">
            <div className="empty">
              <strong>{t('list.noAsset')}</strong>
              <p>{t('list.noAssetHint')}</p>
            </div>
          </section>
        ) : grouped.map(group => (
          <section className="sec" key={group.kind}>
            <div className="sec-head">
              <span className="sec-title">{ASSET_KIND_LABEL[group.kind]}</span>
              <span className="sec-actions"><span className="chip">{group.items.length}</span></span>
            </div>
            <div className="sec-body">
              <div className="assets">
                {group.items.map(asset => (
                  <AssetCard
                    key={asset.id}
                    t={t}
                    asset={asset}
                    usedBy={usedBy(asset.id)}
                    disabled={disabled}
                    onDelete={() => {
                      if (window.confirm(`删除资产「${asset.name}」？引用它的镜头会自动解除引用。`)) {
                        void session.deleteAsset(asset.id)
                      }
                    }}
                    onNewVersion={image => { void session.addAssetVersion(asset.id, image) }}
                  />
                ))}
              </div>
            </div>
          </section>
        ))}
      </div>
    </div>
  )
}

/** 资产的条目栏。 */
export function AssetList(props: {
  t: Translate
  project: Project | undefined
}): ReactNode {
  const { t, project } = props
  const assets = project?.assets ?? []
  return (
    <aside className="list" aria-label={t('list.assets')}>
      <div className="list-head">
        <span className="list-title">{t('list.assets')}</span>
        <span className="list-tools">{assets.length}</span>
      </div>
      <div className="list-scroll">
        {assets.length === 0 ? (
          <div className="list-empty">
            {t('list.noAsset')}
            <br />
            {t('list.noAssetHint')}
          </div>
        ) : ASSET_KINDS.map(kind => {
          const items = assets.filter(asset => asset.kind === kind)
          if (items.length === 0) return null
          return (
            <div key={kind}>
              <div className="list-group">{ASSET_KIND_LABEL[kind]}</div>
              {items.map(asset => (
                <div key={asset.id} className="row" style={{ cursor: 'default' }}>
                  <span className="row-body">
                    <span className="row-title">{asset.name}</span>
                    <span className="row-sub">{asset.description ?? '无描述'}</span>
                  </span>
                </div>
              ))}
            </div>
          )
        })}
      </div>
    </aside>
  )
}
