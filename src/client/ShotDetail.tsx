/**
 * 镜头详情：字段 / 生成 / 产物 / 关键帧时间轴。
 *
 * 四块内容放一列，因为它们是**同一个镜头的四件事**，而不是四个页面：
 * 改完提示词就想立刻生成，生成了就想挑一条，挑完就想在时间轴上排帧。
 *
 * 字段的保存策略是「失焦提交 + 输入本地即时显示」：每敲一个字就发一次请求，会让
 * 中文输入法的候选词被打断；整页攒着一起存，又会在切镜头时丢掉没提交的内容。
 *
 * @module dsh-ai-video-canvas/client/ShotDetail
 */
import { useEffect, useRef, useState, type ReactNode } from 'react'
import type { Project, Shot, Take } from '../protocol.ts'
import { formatDuration } from './api.ts'
import { OPTIONS, ShotFrame, activeTake, runningTake } from './StoryboardPage.tsx'
import type { Session } from './session.ts'
import type { Translate } from './locales.ts'
import { Timeline } from './Timeline.tsx'

/** 一个带标签的字段。 */
function Field(props: { label: string; children: ReactNode; wide?: boolean }): ReactNode {
  return (
    <div className="field" style={props.wide === true ? { gridColumn: '1 / -1' } : undefined}>
      <span className="field-label">{props.label}</span>
      {props.children}
    </div>
  )
}

/**
 * 一个受控的文本框，失焦 / 改完才提交。
 *
 * 单独抽出来是因为它有三个特殊行为：输入时只改本地、失焦提交、外部值变了要跟随
 * （比如生成完成后服务端把字段补齐了）。
 */
function DraftInput(props: {
  value: string
  multiline?: boolean
  rows?: number
  placeholder?: string
  monospace?: boolean
  onCommit: (value: string) => void
}): ReactNode {
  const { value, onCommit } = props
  const [draft, setDraft] = useState(value)
  const focused = useRef(false)
  useEffect(() => {
    // 外部值变化时同步，但正在输入时不动它 —— 否则光标会跳。
    if (!focused.current) setDraft(value)
  }, [value])
  const common = {
    value: draft,
    placeholder: props.placeholder,
    onFocus: () => { focused.current = true },
    onChange: (event: { target: { value: string } }) => { setDraft(event.target.value) },
    onBlur: () => {
      focused.current = false
      if (draft !== value) onCommit(draft)
    },
  }
  if (props.multiline === true) {
    return <textarea className="textarea" data-monospace={props.monospace === true ? 'true' : undefined} rows={props.rows ?? 3} {...common} />
  }
  return <input className="input" {...common} />
}

/** 镜头详情。 */
export function ShotDetail(props: {
  t: Translate
  session: Session
  project: Project
  shot: Shot
}): ReactNode {
  const { t, session, project, shot } = props
  const [model, setModel] = useState<string>(session.models[0]?.id ?? 'local-preview')
  const [count, setCount] = useState(1)
  const canGenerate = session.allows('generate')
  const canTimeline = session.allows('timeline')
  const canAssets = session.allows('assets')
  const take = activeTake(shot)
  const running = runningTake(shot)
  const selectedModel = session.models.find(item => item.id === model) ?? session.models[0]

  const patch = (body: Record<string, unknown>): void => { void session.patchShot(body) }

  return (
    <>
      <section className="sec">
        <div className="sec-head">
          <span className="sec-title">
            {t('shot.detail')} · #{String(shot.index).padStart(2, '0')}
          </span>
          <span className="sec-actions">
            <span className="chip">{formatDuration(shot.durationMs)}</span>
            {shot.scene !== undefined ? <span className="chip">场 {shot.scene}</span> : null}
            <button
              type="button"
              className="btn"
              data-size="sm"
              data-tone="danger"
              onClick={() => {
                if (window.confirm(`删除镜头 #${String(shot.index)}？`)) void session.deleteShot(shot.id)
              }}
            >
              {t('shot.delete')}
            </button>
          </span>
        </div>
        <div className="sec-body">
          <div className="grid-3">
            <Field wide label={t('shot.title')}>
              <DraftInput value={shot.title} onCommit={value => { patch({ title: value }) }} />
            </Field>
            <Field label={t('shot.size')}>
              <select className="select" value={shot.shotSize} onChange={event => { patch({ shotSize: event.target.value }) }}>
                {OPTIONS.shotSize.map(option => <option key={option} value={option}>{option}</option>)}
              </select>
            </Field>
            <Field label={t('shot.angle')}>
              <select className="select" value={shot.cameraAngle} onChange={event => { patch({ cameraAngle: event.target.value }) }}>
                {OPTIONS.angle.map(option => <option key={option} value={option}>{option}</option>)}
              </select>
            </Field>
            <Field label={t('shot.move')}>
              <select className="select" value={shot.cameraMove} onChange={event => { patch({ cameraMove: event.target.value }) }}>
                {OPTIONS.move.map(option => <option key={option} value={option}>{option}</option>)}
              </select>
            </Field>
            <Field label={t('shot.duration')}>
              {/*
                不能用「value 绑 shot.durationMs + onChange 立刻 patch」的受控写法：服务端把值
                夹到一位小数再回来，用户敲 1、2 想得到 12，会先提交 1.0 再变成 1.02；删空时也会
                立刻弹回旧值，清都清不掉。这里和旁边的文本字段用同一套「本地草稿 + 失焦提交」。
              */}
              <DraftInput
                value={(shot.durationMs / 1000).toFixed(1)}
                onCommit={value => {
                  const seconds = Number(value)
                  if (Number.isFinite(seconds) && seconds > 0) patch({ durationMs: Math.round(seconds * 1000) })
                }}
              />
            </Field>
            <Field label={t('shot.transition')}>
              <select className="select" value={shot.transition} onChange={event => { patch({ transition: event.target.value }) }}>
                {OPTIONS.transition.map(option => <option key={option} value={option}>{option}</option>)}
              </select>
            </Field>
            <Field label={t('shot.sfx')}>
              <DraftInput value={shot.sfx ?? ''} placeholder="雨声、门铃…" onCommit={value => { patch({ sfx: value }) }} />
            </Field>
            <Field wide label={t('shot.prompt')}>
              <DraftInput
                multiline
                rows={3}
                value={shot.prompt}
                placeholder="写在画面里发生什么：人物、动作、光线、镜头运动…"
                onCommit={value => { patch({ prompt: value }) }}
              />
            </Field>
            <Field wide label={t('shot.negative')}>
              <DraftInput value={shot.negativePrompt ?? ''} placeholder="不要出现的元素" onCommit={value => { patch({ negativePrompt: value }) }} />
            </Field>
            <Field wide label={t('shot.dialogue')}>
              <DraftInput value={shot.dialogue ?? ''} placeholder="角色：台词" onCommit={value => { patch({ dialogue: value }) }} />
            </Field>
            <Field wide label={t('shot.assets')}>
              <div className="chip-row">
                {project.assets.length === 0 ? (
                  <span className="chip">{session.allows('assets') ? '还没有资产，去「资产」页建一个' : '资产功能未授权'}</span>
                ) : project.assets.map(asset => {
                  const on = shot.assetIds.includes(asset.id)
                  return (
                    <button
                      key={asset.id}
                      type="button"
                      className="chip"
                      data-tone={on ? 'accent' : undefined}
                      disabled={!canAssets}
                      style={{ cursor: canAssets ? 'pointer' : 'not-allowed', border: '1px solid var(--line)' }}
                      onClick={() => {
                        const next = on
                          ? shot.assetIds.filter(id => id !== asset.id)
                          : [...shot.assetIds, asset.id]
                        patch({ assetIds: next })
                      }}
                    >
                      {on ? '✓ ' : ''}{asset.name}
                    </button>
                  )
                })}
              </div>
            </Field>
            <Field wide label={t('shot.note')}>
              <DraftInput value={shot.note ?? ''} placeholder="导演阐述 / 待办" onCommit={value => { patch({ note: value }) }} />
            </Field>
          </div>
        </div>
      </section>

      <section className="sec">
        <div className="sec-head">
          <span className="sec-title">{t('gen.title')}</span>
          <span className="sec-actions">
            {session.pending > 0 ? <span className="chip" data-tone="accent">{t('gen.running', { n: session.pending })}</span> : null}
          </span>
        </div>
        <div className="sec-body">
          {!canGenerate ? (
            <div className="banner" data-tone="warm">
              {t('gen.locked')}
              <button type="button" className="btn" data-size="sm" onClick={() => { session.setPage('license') }}>{t('nav.license')}</button>
            </div>
          ) : null}
          <div className="grid-3">
            <Field label={t('gen.model')}>
              <select className="select" value={model} onChange={event => { setModel(event.target.value) }}>
                {session.models.map(item => (
                  <option key={item.id} value={item.id}>{item.label}</option>
                ))}
              </select>
            </Field>
            <Field label={t('gen.count')}>
              <select className="select" value={count} onChange={event => { setCount(Number(event.target.value)) }}>
                {[1, 2, 3, 4].map(value => <option key={value} value={value}>{value}</option>)}
              </select>
            </Field>
            <Field label="&nbsp;">
              <button
                type="button"
                className="btn"
                data-tone="primary"
                disabled={!canGenerate || running !== undefined}
                onClick={() => { void session.generate({ model, count }) }}
              >
                {t('gen.run')}
              </button>
            </Field>
          </div>
          {selectedModel !== undefined && selectedModel.cost > 0 ? (
            <p className="note">{t('gen.cost', { n: selectedModel.cost * count })}</p>
          ) : (
            <p className="note">本机预览不消耗积分：画面由镜头字段实时绘制，用来验证节奏和排期。</p>
          )}

          <div className="takes">
            {shot.takes.length === 0 ? (
              <div className="empty" style={{ gridColumn: '1 / -1', padding: '28px 16px' }}>
                <strong>{t('gen.noTakes')}</strong>
                <p>{t('gen.noTakesHint')}</p>
              </div>
            ) : [...shot.takes].reverse().map(item => (
              <TakeCard
                key={item.id}
                t={t}
                take={item}
                selected={shot.selectedTakeId === item.id || (shot.selectedTakeId === undefined && take?.id === item.id)}
                disabled={!canGenerate}
                onSelect={() => { void session.selectTake(item.id) }}
                onDelete={() => { void session.deleteTake(item.id) }}
              />
            ))}
          </div>
        </div>
      </section>

      <section className="sec">
        <div className="sec-head">
          <span className="sec-title">{t('timeline.title')}</span>
          <span className="sec-actions">
            <button
              type="button"
              className="btn"
              data-size="sm"
              disabled={!canTimeline}
              onClick={() => { void session.addKeyframe(Math.round(shot.durationMs / 2)) }}
            >
              {t('timeline.add')}
            </button>
          </span>
        </div>
        <div className="sec-body">
          {!canTimeline ? (
            <div className="banner" data-tone="warm">
              关键帧时间轴未授权，加帧和拖动都会被拒绝。
            </div>
          ) : null}
          <Timeline
            t={t}
            shot={shot}
            assets={project.assets}
            disabled={!canTimeline}
            onAdd={atMs => { void session.addKeyframe(atMs) }}
            onMove={(id, atMs) => { void session.moveKeyframe(id, atMs) }}
            onDelete={id => { void session.deleteKeyframe(id) }}
            onBind={(id, assetId) => { void session.bindKeyframe(id, assetId) }}
          />
        </div>
      </section>
    </>
  )
}

/** 一条产物。 */
function TakeCard(props: {
  t: Translate
  take: Take
  selected: boolean
  disabled: boolean
  onSelect: () => void
  onDelete: () => void
}): ReactNode {
  const { t, take, selected, disabled } = props
  const stateLabel: Record<Take['state'], string> = {
    draft: '草稿',
    queued: '排队中',
    running: '生成中',
    succeeded: '已完成',
    failed: '失败',
    cancelled: '已取消',
  }
  const isVideo = take.url !== undefined && /\.(mp4|webm)(\?|$)/u.test(take.url)
  return (
    <div className="take" data-selected={selected ? 'true' : undefined}>
      <div className="take-media">
        {isVideo ? (
          <video src={take.url} poster={take.poster} controls muted playsInline preload="metadata" />
        ) : take.poster !== undefined || take.url !== undefined ? (
          <img src={take.poster ?? take.url} alt="" loading="lazy" />
        ) : take.state === 'running' ? (
          <span>{String(Math.round(take.progress * 100))}%</span>
        ) : (
          <span>{stateLabel[take.state]}</span>
        )}
      </div>
      <div className="take-foot">
        <span className="chip" data-tone={take.state === 'succeeded' ? 'ok' : take.state === 'failed' ? 'danger' : undefined}>
          {stateLabel[take.state]}
        </span>
        <span title={take.model} style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: 90 }}>
          {take.model.split(':').pop() ?? take.model}
        </span>
        {take.state === 'succeeded' ? (
          <>
            <button type="button" className="btn" data-size="sm" disabled={disabled || selected} onClick={props.onSelect}>
              {selected ? t('gen.selected') : t('gen.select')}
            </button>
            <button type="button" className="btn" data-size="sm" data-tone="ghost" onClick={props.onDelete} title={t('gen.delete')}>
              ×
            </button>
          </>
        ) : null}
      </div>
      {take.error !== undefined ? (
        <div className="take-foot" style={{ borderTop: '1px solid var(--line-soft)' }}>
          <span style={{ color: 'var(--danger)' }}>{take.error}</span>
        </div>
      ) : null}
    </div>
  )
}
