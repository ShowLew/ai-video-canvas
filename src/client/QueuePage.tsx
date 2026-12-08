/**
 * 生成队列页：所有任务、并发滑杆、暂停/继续、失败原因。
 *
 * 这一页的存在理由是「别盯着一个镜头」，而不是「再给我一张表」。所以：
 *  - 顶部只放三个数：运行中 / 排队中 / 并发；
 *  - 表里每一行都能就地点取消；
 *  - 失败行显示原因原文，不做「生成失败」这种什么也不说的缩写。
 *
 * @module dsh-ai-video-canvas/client/QueuePage
 */
import { useState, type ReactNode } from 'react'
import type { JobState, Project, QueueJob } from '../protocol.ts'
import type { Session } from './session.ts'
import type { Translate } from './locales.ts'

/** 状态 → 中文。 */
const STATE_LABEL: Record<JobState, string> = {
  queued: '排队中',
  running: '生成中',
  succeeded: '已完成',
  failed: '失败',
  cancelled: '已取消',
}

/** 状态 → 色标。 */
const STATE_TONE: Record<JobState, string | undefined> = {
  queued: 'warm',
  running: 'accent',
  succeeded: 'ok',
  failed: 'danger',
  cancelled: undefined,
}

/** 一行的镜头标题。 */
function shotTitleOf(project: Project | undefined, job: QueueJob): string {
  if (project === undefined || project.id !== job.projectId) return job.shotId.slice(-6)
  return project.shots.find(shot => shot.id === job.shotId)?.title ?? job.shotId.slice(-6)
}

/** 队列页主体。 */
export function QueuePage(props: {
  t: Translate
  session: Session
}): ReactNode {
  const { t, session } = props
  const { queue, project } = session
  const jobs = queue?.jobs ?? []
  const disabled = !session.allows('generate')
  // 新任务在上：队列是按优先级排的，但「刚点的」更值得先看到。
  const ordered = [...jobs].reverse()

  /** 拖动中的并发值；松手才提交，见下面滑杆处的说明。 */
  const [draftConcurrency, setDraftConcurrency] = useState<number | undefined>(undefined)
  const commitConcurrency = (): void => {
    const value = draftConcurrency
    setDraftConcurrency(undefined)
    if (value === undefined || value === (queue?.concurrency ?? 1)) return
    void session.queueControl({ action: 'concurrency', value })
  }

  return (
    <div className="main">
      <header className="mhead">
        <h1>{t('queue.title')}</h1>
        <span className="mhead-sub">
          {queue === undefined ? '' : `${String(queue.running)} 运行 · ${String(queue.waiting)} 排队 · 并发 ${String(queue.concurrency)}`}
        </span>
        <span className="mhead-actions">
          <button
            type="button"
            className="btn"
            data-size="sm"
            disabled={disabled}
            onClick={() => { void session.queueControl({ action: queue?.paused === true ? 'resume' : 'pause' }) }}
          >
            {queue?.paused === true ? t('queue.resume') : t('queue.pause')}
          </button>
          <button type="button" className="btn" data-size="sm" onClick={() => { void session.clearFinished() }}>
            {t('queue.clear')}
          </button>
        </span>
      </header>
      <div className="mbody">
        {disabled ? (
          <div className="banner" data-tone="warm">
            并发生成未授权：可以查看队列，但不能暂停、调并发或取消。
            <button type="button" className="btn" data-size="sm" onClick={() => { session.setPage('license') }}>{t('nav.license')}</button>
          </div>
        ) : null}

        <div className="kpis">
          <div className="kpi">
            <div className="kpi-label">{t('queue.runningState')}</div>
            <div className="kpi-value">{queue?.running ?? 0}</div>
          </div>
          <div className="kpi">
            <div className="kpi-label">排队</div>
            <div className="kpi-value">{queue?.waiting ?? 0}</div>
          </div>
          <div className="kpi">
            <div className="kpi-label">{t('queue.concurrency')}</div>
            <div className="kpi-value">
              {queue?.concurrency ?? 1}
              <small>上限 {session.license?.maxConcurrent ?? 1}</small>
            </div>
          </div>
          <div className="kpi">
            <div className="kpi-label">状态</div>
            <div className="kpi-value" style={{ fontSize: 15 }}>
              {queue?.paused === true ? t('queue.paused') : '运行中'}
            </div>
          </div>
        </div>

        <section className="sec">
          <div className="sec-head">
            <span className="sec-title">{t('queue.concurrency')}</span>
            <span className="sec-actions">
              <span className="chip">{queue?.concurrency ?? 1} / {session.license?.maxConcurrent ?? 1}</span>
            </span>
          </div>
          <div className="sec-body">
            {/*
              拖动过程只改本地 draft，松手（或键盘调整结束）才提交一次。
              直接绑 onChange 去 PATCH 的话，从 1 拖到 4 会连发三次请求、连带三次全量状态
              刷新；接上真厂商后并发是资源敏感项，这种连发是有代价的。
            */}
            <input
              type="range"
              min={1}
              max={Math.max(1, session.license?.maxConcurrent ?? 1)}
              value={draftConcurrency ?? queue?.concurrency ?? 1}
              disabled={disabled}
              style={{ width: '100%' }}
              onChange={event => { setDraftConcurrency(Number(event.target.value)) }}
              onPointerUp={() => { commitConcurrency() }}
              onKeyUp={() => { commitConcurrency() }}
              onBlur={() => { commitConcurrency() }}
            />
            <p className="note">
              并发数越大，一集出得越快，但更容易撞到厂商的限流。授权档位决定上限（当前 {session.license?.maxConcurrent ?? 1}）。
            </p>
          </div>
        </section>

        <section className="sec">
          <div className="sec-head">
            <span className="sec-title">{t('queue.title')}</span>
            <span className="sec-actions"><span className="chip">{jobs.length}</span></span>
          </div>
          {jobs.length === 0 ? (
            <div className="empty">
              <strong>{t('queue.empty')}</strong>
              <p>{t('queue.emptyHint')}</p>
            </div>
          ) : (
            <table className="table">
              <thead>
                <tr>
                  <th>{t('queue.shot')}</th>
                  <th>{t('queue.model')}</th>
                  <th>{t('queue.state')}</th>
                  <th style={{ width: 140 }}>{t('queue.progress')}</th>
                  <th style={{ width: 70 }}>{t('queue.actions')}</th>
                </tr>
              </thead>
              <tbody>
                {ordered.map(job => (
                  <tr key={job.id}>
                    <td><strong>{shotTitleOf(project, job)}</strong></td>
                    <td className="mono">{job.model}</td>
                    <td>
                      <span className="chip" data-tone={STATE_TONE[job.state]}>
                        {STATE_LABEL[job.state]}
                      </span>
                      {job.attempts > 1 ? <span className="chip" style={{ marginLeft: 4 }}>第 {job.attempts} 次</span> : null}
                      {job.error !== undefined ? (
                        <div style={{ marginTop: 4, color: 'var(--danger)', fontSize: 11 }}>{job.error}</div>
                      ) : null}
                    </td>
                    <td>
                      <div className="bar"><i style={{ width: `${String(Math.round(job.progress * 100))}%` }} /></div>
                      <span className="mono" style={{ fontSize: 10 }}>{Math.round(job.progress * 100)}%</span>
                    </td>
                    <td>
                      {job.state === 'queued' || job.state === 'running' ? (
                        <button
                          type="button"
                          className="btn"
                          data-size="sm"
                          data-tone="danger"
                          disabled={disabled}
                          onClick={() => { void session.queueControl({ action: 'cancel', jobId: job.id }) }}
                        >
                          {t('queue.cancel')}
                        </button>
                      ) : null}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
      </div>
    </div>
  )
}

/** 队列页的条目栏：按状态分组的小列表。 */
export function QueueList(props: { t: Translate; session: Session }): ReactNode {
  const { t, session } = props
  const jobs = session.queue?.jobs ?? []
  const groups: Array<{ state: JobState; items: QueueJob[] }> = (['running', 'queued', 'failed', 'succeeded'] as const)
    .map(state => ({ state, items: jobs.filter(job => job.state === state) }))
    .filter(group => group.items.length > 0)
  return (
    <aside className="list" aria-label={t('queue.title')}>
      <div className="list-head">
        <span className="list-title">{t('queue.title')}</span>
        <span className="list-tools">{jobs.length}</span>
      </div>
      <div className="list-scroll">
        {groups.length === 0 ? (
          <div className="list-empty">
            {t('queue.empty')}
            <br />
            {t('queue.emptyHint')}
          </div>
        ) : groups.map(group => (
          <div key={group.state}>
            <div className="list-group">{STATE_LABEL[group.state]}</div>
            {group.items.slice(0, 20).map(job => (
              <div key={job.id} className="row" style={{ cursor: 'default' }}>
                <span className="row-dot" data-state={group.state === 'succeeded' ? 'succeeded' : group.state === 'failed' ? 'failed' : group.state === 'running' ? 'running' : 'queued'} />
                <span className="row-body">
                  <span className="row-title">{job.model}</span>
                  <span className="row-sub">{Math.round(job.progress * 100)}% · {job.shotId.slice(-6)}</span>
                </span>
              </div>
            ))}
          </div>
        ))}
      </div>
    </aside>
  )
}
