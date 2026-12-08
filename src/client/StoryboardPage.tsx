/**
 * 分镜页：剧本 → 拆分镜 → 镜头卡 → 镜头详情（字段 / 产物 / 时间轴）。
 *
 * 这一页承担了功能清单里最核心的那条线：**镜头语言结构化**。每个镜头是一张卡，
 * 卡上带景别/机位/运镜/时长；点开右边是全部字段。生成与时间轴在详情里，因为它们都是
 * 「针对某一个镜头」的操作，摊在网格上会让人分不清改的是哪一个。
 *
 * @module dsh-ai-video-canvas/client/StoryboardPage
 */
import { useEffect, useRef, useState, type ReactNode } from 'react'
import type { Asset, Shot, Take } from '../protocol.ts'
import { CAMERA_ANGLES, CAMERA_MOVES, SHOT_SIZES, TRANSITIONS } from '../protocol.ts'
import { daysLeft, formatDuration } from './api.ts'
import type { Session } from './session.ts'
import type { Translate } from './locales.ts'
import { ShotDetail } from './ShotDetail.tsx'
import { ImportDialog } from './ImportDialog.tsx'

/** 一帧画面（产物地址可能是 mp4 也可能是 svg/png）。 */
export function ShotFrame(props: { take: Take | undefined; fallback?: string | undefined; alt: string }): ReactNode {
  const { take, fallback, alt } = props
  const source = take?.poster ?? take?.url ?? fallback
  if (source === undefined || source === '') {
    return <span className="shot-frame-empty">未生成</span>
  }
  if (/\.(mp4|webm)(\?|$)/u.test(source)) {
    return <video src={source} poster={take?.poster} muted playsInline preload="metadata" aria-label={alt} />
  }
  return <img src={source} alt={alt} loading="lazy" />
}

/** 采用的那条产物（没有就取第一条成功的）。 */
export function activeTake(shot: Shot): Take | undefined {
  if (shot.selectedTakeId !== undefined) {
    const selected = shot.takes.find(take => take.id === shot.selectedTakeId)
    if (selected !== undefined) return selected
  }
  return shot.takes.find(take => take.state === 'succeeded')
}

/** 正在跑的那条产物（进度条用）。 */
export function runningTake(shot: Shot): Take | undefined {
  return shot.takes.find(take => take.state === 'running') ?? shot.takes.find(take => take.state === 'queued')
}

/** 分镜页主体。 */
export function StoryboardPage(props: {
  t: Translate
  session: Session
}): ReactNode {
  const { t, session } = props
  const { project, shot } = session
  const [script, setScript] = useState('')
  const [busy, setBusy] = useState(false)
  /** 「导入已有分镜」浮层。 */
  const [importing, setImporting] = useState(false)
  const detailRef = useRef<HTMLDivElement | null>(null)
  const selectedShotId = shot?.id

  // 换项目时把剧本框换成这个项目的剧本；用户没改过就直接跟随。
  useEffect(() => {
    setScript(project?.script ?? '')
  }, [project?.id, project?.script])

  /**
   * 选中某个镜头后，把它对应的详情滚进视口。
   *
   * 不这么做的话，点一张卡和「看到它的字段」之间隔着整片镜头网格：选中的唯一反馈是卡片
   * 1px 的边框，滚动之后连这个也看不到 —— 表现就是「点了没反应」，然后反复点同一张卡。
   */
  useEffect(() => {
    if (selectedShotId === undefined) return
    const node = detailRef.current
    if (node === null) return
    node.scrollIntoView({ block: 'start', behavior: 'smooth' })
  }, [selectedShotId])

  if (project === undefined) {
    return (
      <div className="main">
        <header className="mhead">
          <h1>{t('app.name')}</h1>
        </header>
        <div className="mbody">
          <div className="empty">
            <strong>{t('storyboard.emptyTitle')}</strong>
            <p>{t('storyboard.emptyBody')}</p>
          </div>
        </div>
      </div>
    )
  }

  const totalMs = project.shots.reduce((sum, item) => sum + item.durationMs, 0)
  const generated = project.shots.filter(item => item.takes.some(take => take.state === 'succeeded')).length
  const canStoryboard = session.allows('storyboard')

  const split = async (): Promise<void> => {
    setBusy(true)
    try {
      await session.splitScript(script)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="main">
      <header className="mhead">
        <h1 title={project.title}>{project.title}</h1>
        <span className="mhead-sub">
          {project.shots.length} 镜头 · {formatDuration(totalMs)} · {project.aspect} · {project.fps}fps
        </span>
        <span className="mhead-actions">
          {/*
            导入和「拆分镜」并列放在标题栏：它们解决的是同一件事的两种起点 ——
            手里有一段剧本，或者手里已经有一版分镜。放进剧本区下面会让人以为
            它只对剧本框里的内容生效。
          */}
          <button
            type="button"
            className="btn"
            data-size="sm"
            onClick={() => { setImporting(true) }}
            disabled={!canStoryboard}
            title={t('import.subtitle')}
          >
            {t('import.button')}
          </button>
          <button type="button" className="btn" data-size="sm" onClick={() => { void session.addShot() }} disabled={!canStoryboard}>
            {t('storyboard.addShot')}
          </button>
          <button type="button" className="btn" data-size="sm" data-tone="danger" onClick={() => {
            if (window.confirm(`删除项目「${project.title}」？镜头和资产会一起删掉，无法撤销。`)) {
              void session.deleteProject(project.id)
            }
          }}>
            {t('common.delete')}
          </button>
        </span>
      </header>
      <div className="mbody">
        {!canStoryboard ? (
          <div className="banner" data-tone="warm">
            授权未包含「拆分镜」：可以浏览已有项目，但拆分、改字段、加镜头都会失败。
            <button type="button" className="btn" data-size="sm" onClick={() => { session.openLicense() }}>
              {t('nav.license')}
            </button>
          </div>
        ) : null}
        {/* 临期/过期提示：功能位还有效时不会弹横幅，但「还有 3 天到期」要让人尽早看到。 */}
        {licenseHint(session) !== undefined ? (
          <div className="banner" data-tone="warm">
            {licenseHint(session)}
            <button type="button" className="btn" data-size="sm" onClick={() => { session.openLicense() }}>
              {t('nav.license')}
            </button>
          </div>
        ) : null}

        <div className="kpis">
          <div className="kpi">
            <div className="kpi-label">{t('hero.shots')}</div>
            <div className="kpi-value">{project.shots.length}</div>
          </div>
          <div className="kpi">
            <div className="kpi-label">{t('hero.duration')}</div>
            <div className="kpi-value">{formatDuration(totalMs)}</div>
          </div>
          <div className="kpi">
            <div className="kpi-label">{t('hero.assets')}</div>
            <div className="kpi-value">{project.assets.length}</div>
          </div>
          <div className="kpi">
            <div className="kpi-label">{t('hero.generated')}</div>
            <div className="kpi-value">
              {generated}
              <small>/ {project.shots.length}</small>
            </div>
          </div>
        </div>

        <section className="sec">
          <div className="sec-head">
            <span className="sec-title">{t('storyboard.script')}</span>
            <span className="sec-actions">
              <button
                type="button"
                className="btn"
                data-size="sm"
                onClick={() => { void session.saveScript(script) }}
                disabled={busy || !canStoryboard || script === (project.script ?? '')}
              >
                {t('common.save')}
              </button>
              <button type="button" className="btn" data-size="sm" data-tone="primary" onClick={() => { void split() }} disabled={busy || !canStoryboard || script.trim() === ''}>
                {busy ? t('storyboard.splitting') : t('storyboard.split')}
              </button>
            </span>
          </div>
          <div className="sec-body">
            <p className="note">{t('storyboard.scriptHint')}</p>
            <textarea
              className="textarea"
              data-monospace="true"
              value={script}
              rows={8}
              placeholder={'场 1 内景 咖啡馆 日\n林夏：（小声）你迟到了。\n（她把手收回口袋）\n远处的落地窗外，雨一直下。'}
              onChange={event => { setScript(event.target.value) }}
            />
          </div>
        </section>

        {project.shots.length === 0 ? (
          <section className="sec">
            <div className="empty">
              <strong>{t('list.noShot')}</strong>
              <p>{t('list.noShotHint')}</p>
            </div>
          </section>
        ) : (
          <>
            <div className="shots">
              {project.shots.map(item => (
                <ShotCard
                  key={item.id}
                  shot={item}
                  selected={item.id === shot?.id}
                  onSelect={() => { session.selectShot(item.id) }}
                />
              ))}
            </div>
            {shot === undefined ? (
              <section className="sec">
                <div className="empty">
                  <strong>{t('shot.noSelection')}</strong>
                  <p>{t('shot.noSelectionHint')}</p>
                </div>
              </section>
            ) : (
              <div ref={detailRef}>
                <ShotDetail
                  t={t}
                  session={session}
                  project={project}
                  shot={shot}
                />
              </div>
            )}
          </>
        )}
      </div>

      {importing ? (
        <ImportDialog t={t} session={session} onClose={() => { setImporting(false) }} />
      ) : null}
    </div>
  )
}

/** 一张分镜卡。 */
function ShotCard(props: { shot: Shot; selected: boolean; onSelect: () => void }): ReactNode {
  const { shot, selected, onSelect } = props
  const take = activeTake(shot)
  const running = runningTake(shot)
  return (
    <article
      className="shot"
      aria-current={selected ? 'true' : undefined}
      onClick={onSelect}
      role="button"
      tabIndex={0}
      onKeyDown={event => { if (event.key === 'Enter' || event.key === ' ') onSelect() }}
    >
      <div className="shot-frame">
        <ShotFrame take={take} alt={shot.title} />
        <span className="shot-badge">#{String(shot.index).padStart(2, '0')}</span>
        <span className="shot-badge" data-side="right">{formatDuration(shot.durationMs)}</span>
        {running !== undefined ? (
          <span className="shot-progress">
            <i style={{ width: `${String(Math.round(running.progress * 100))}%` }} />
          </span>
        ) : null}
      </div>
      <div className="shot-meta">
        <div className="shot-title" title={shot.title}>{shot.title}</div>
        <div className="shot-sub">
          {shot.shotSize} · {shot.cameraAngle} · {shot.cameraMove}
        </div>
      </div>
    </article>
  )
}

/** 资产条目在别处也用到的小工具：按 id 找资产。 */
export function assetOf(assets: readonly Asset[], id: string | undefined): Asset | undefined {
  return id === undefined ? undefined : assets.find(asset => asset.id === id)
}

/** 授权的剩余天数（页面顶部的提示用）。 */
export function licenseHint(session: Session): string | undefined {
  const license = session.license
  if (license === undefined) return undefined
  if (license.state === 'grace') {
    // 和胶囊同一个口径：宽限期的终点是 graceEndsAt，不是已经过去的 expiresAt。
    const grace = daysLeft(license.graceEndsAt)
    if (grace === undefined) return '授权已到期，正在续费宽限期内'
    return `授权已到期，续费宽限期还剩 ${String(Math.max(0, grace))} 天`
  }
  const left = daysLeft(license.expiresAt)
  if (left === undefined) return undefined
  if (license.state === 'expired') return '授权已过期：生成与时间轴已停用'
  if (left <= 7) return `授权还有 ${String(left)} 天到期`
  return undefined
}

/** 取值范围的小工具（避免组件里散落魔法数组）。 */
export const OPTIONS = {
  shotSize: SHOT_SIZES,
  angle: CAMERA_ANGLES,
  move: CAMERA_MOVES,
  transition: TRANSITIONS,
} as const
