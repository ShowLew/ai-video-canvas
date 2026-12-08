/**
 * 关键帧时间轴。
 *
 * 这是功能清单里「最独特、竞品最弱」的那块：把分镜和视频时间轴打通。做法的取舍：
 *
 *  - **一条轨道，不是多条。** 一个镜头就一条；多条轨道（画面 / 音频 / 字幕）在没有
 *    音频资产之前是空壳，反而让人以为有东西没加载出来。
 *  - **拖动用 pointer 事件 + 百分比**，不用任何拖拽库：轨道宽度是未知的（取决于窗口），
 *    百分比是唯一稳的坐标，且 resizing 时不用重算。
 *  - **松手才提交**。拖动过程中只改本地，`onMove` 在 pointerup 时调用一次 —— 拖一次
 *    发几十个 PATCH 会把项目的写锁占满，生成进度就回写不进去了。
 *
 * @module dsh-ai-video-canvas/client/Timeline
 */
import { useCallback, useRef, useState, type PointerEvent as ReactPointerEvent, type ReactNode } from 'react'
import type { Asset, Keyframe, Shot } from '../protocol.ts'
import { formatDuration } from './api.ts'
import type { Translate } from './locales.ts'

/** 轨道上可拖的一颗钉子。 */
function KeyframePin(props: {
  frame: Keyframe
  durationMs: number
  selected: boolean
  asset: Asset | undefined
  onSelect: () => void
  onDragEnd: (atMs: number) => void
}): ReactNode {
  const { frame, durationMs, selected, asset } = props
  const [dragAt, setDragAt] = useState<number | undefined>(undefined)
  const at = dragAt ?? frame.atMs
  const percent = durationMs <= 0 ? 0 : Math.min(100, Math.max(0, (at / durationMs) * 100))

  const onPointerDown = (event: ReactPointerEvent<HTMLDivElement>): void => {
    event.preventDefault()
    const track = event.currentTarget.parentElement
    if (track === null) return
    props.onSelect()
    const rect = track.getBoundingClientRect()
    const move = (clientX: number): void => {
      const ratio = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width))
      setDragAt(Math.round(ratio * durationMs))
    }
    move(event.clientX)
    event.currentTarget.setPointerCapture(event.pointerId)
    const onMove = (moveEvent: PointerEvent): void => { move(moveEvent.clientX) }
    const onUp = (upEvent: PointerEvent): void => {
      const ratio = Math.min(1, Math.max(0, (upEvent.clientX - rect.left) / rect.width))
      const next = Math.round(ratio * durationMs)
      setDragAt(undefined)
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
      if (next !== frame.atMs) props.onDragEnd(next)
    }
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
  }

  return (
    <div
      className="tl-thumb"
      data-selected={selected ? 'true' : undefined}
      style={{
        left: `${String(percent)}%`,
        ...asset?.cover === undefined ? {} : { backgroundImage: `url(${asset.cover})` },
      }}
      onPointerDown={onPointerDown}
      title={`${formatDuration(at)}${asset === undefined ? '' : ` · ${asset.name}`}`}
      role="slider"
      aria-valuemin={0}
      aria-valuemax={durationMs}
      aria-valuenow={at}
      tabIndex={0}
    >
      {asset?.cover === undefined ? (asset === undefined ? formatDuration(at) : asset.name) : ''}
    </div>
  )
}

/** 时间轴。 */
export function Timeline(props: {
  t: Translate
  shot: Shot
  assets: readonly Asset[]
  disabled: boolean
  onAdd: (atMs: number) => void
  onMove: (id: string, atMs: number) => void
  onDelete: (id: string) => void
  onBind: (id: string, assetId: string | undefined) => void
}): ReactNode {
  const { t, shot, assets, disabled } = props
  const [selected, setSelected] = useState<string | undefined>(undefined)

  /** 点轨道空白处 = 在那个时刻加一帧。 */
  const onTrackClick = useCallback((event: ReactPointerEvent<HTMLDivElement>): void => {
    if (disabled) return
    const rect = event.currentTarget.getBoundingClientRect()
    if (rect.width <= 0) return
    const ratio = Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width))
    props.onAdd(Math.round(ratio * shot.durationMs))
  }, [disabled, props, shot.durationMs])

  const current = shot.keyframes.find(frame => frame.id === selected)
  const ticks = Math.max(2, Math.min(10, Math.round(shot.durationMs / 1000)))

  return (
    <div className="timeline">
      <div className="tl-ruler">
        {Array.from({ length: ticks + 1 }, (_, index) => {
          const ratio = index / ticks
          return (
            <span key={index} className="tl-tick" style={{ left: `${String(ratio * 100)}%` }}>
              {formatDuration(ratio * shot.durationMs)}
            </span>
          )
        })}
      </div>
      <div
        className="tl-track"
        onPointerDown={event => {
          // 点在轨道本体（不是钉子上）才加帧。
          if ((event.target as HTMLElement).classList.contains('tl-track')) onTrackClick(event)
        }}
        role="presentation"
      >
        {shot.keyframes.map(frame => (
          <KeyframePin
            key={frame.id}
            frame={frame}
            durationMs={shot.durationMs}
            selected={frame.id === selected}
            asset={assets.find(asset => asset.id === frame.assetId)}
            onSelect={() => { setSelected(frame.id) }}
            onDragEnd={atMs => { props.onMove(frame.id, atMs) }}
          />
        ))}
        <span className="tl-playhead" style={{ left: '0%' }} />
      </div>
      <p className="tl-hint">
        {shot.keyframes.length === 0
          ? t('timeline.empty')
          : `${t('timeline.hint')}（点轨道空白处加帧，${String(shot.keyframes.length)} 帧）`}
      </p>
      {current !== undefined ? (
        <div className="grid-2" style={{ marginTop: 10 }}>
          <div className="field">
            <span className="field-label">{t('timeline.asset')}</span>
            <select
              className="select"
              value={current.assetId ?? ''}
              disabled={disabled}
              onChange={event => {
                const value = event.target.value
                props.onBind(current.id, value === '' ? undefined : value)
              }}
            >
              <option value="">{t('timeline.none')}</option>
              {assets.map(asset => (
                <option key={asset.id} value={asset.id}>{asset.name}</option>
              ))}
            </select>
          </div>
          <div className="field">
            <span className="field-label">{formatDuration(current.atMs)}</span>
            <button type="button" className="btn" data-tone="danger" data-size="sm" onClick={() => {
              props.onDelete(current.id)
              setSelected(undefined)
            }}>
              {t('timeline.remove')}
            </button>
          </div>
        </div>
      ) : null}
    </div>
  )
}
