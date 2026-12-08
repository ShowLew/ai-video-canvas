/**
 * 项目条目栏：左边那 288px。
 *
 * 它同时负责「新建项目」和「换项目」。切换项目会重置当前镜头，所以点击走的是
 * 会话的 `selectProject`，而不是各页自己记状态。
 *
 * @module dsh-ai-video-canvas/client/ProjectList
 */
import { useState, type ReactNode } from 'react'
import type { ProjectSummary } from '../protocol.ts'
import { formatTime } from './api.ts'
import type { Translate } from './locales.ts'

/** 条目栏。 */
export function ProjectList(props: {
  t: Translate
  projects: ProjectSummary[]
  activeId: string | undefined
  onSelect: (id: string) => void
  onCreate: (title: string) => void
  loading: boolean
}): ReactNode {
  const { t, projects, activeId, onSelect, onCreate, loading } = props
  const [title, setTitle] = useState('')

  const submit = (): void => {
    const value = title.trim()
    if (value === '') return
    onCreate(value)
    setTitle('')
  }

  return (
    <aside className="list" aria-label={t('list.projects')}>
      <div className="list-head">
        <span className="list-title">{t('list.projects')}</span>
        <span className="list-tools" style={{ color: 'var(--text-faint)', fontSize: 11 }}>
          {projects.length}
        </span>
      </div>
      <div style={{ padding: '10px 12px 0' }}>
        <div style={{ display: 'flex', gap: 6 }}>
          <input
            className="input"
            value={title}
            placeholder={t('list.newProject')}
            onChange={event => { setTitle(event.target.value) }}
            onKeyDown={event => { if (event.key === 'Enter') submit() }}
          />
          <button type="button" className="btn" data-tone="primary" onClick={submit} disabled={title.trim() === ''}>
            +
          </button>
        </div>
      </div>
      <div className="list-scroll">
        {loading && projects.length === 0 ? (
          <div className="list-empty">{t('common.loading')}</div>
        ) : projects.length === 0 ? (
          <div className="list-empty">
            {t('list.noProject')}
            <br />
            {t('list.noProjectHint')}
          </div>
        ) : (
          projects.map(project => (
            <button
              key={project.id}
              type="button"
              className="row"
              aria-current={project.id === activeId ? 'true' : undefined}
              onClick={() => { onSelect(project.id) }}
            >
              <span className="row-body">
                <span className="row-title">{project.title}</span>
                <span className="row-sub">
                  {project.shotCount} 镜头 · {project.assetCount} 资产 · {formatTime(project.updatedAt)}
                </span>
              </span>
              {project.generatedCount > 0 ? <span className="chip" data-tone="ok">{project.generatedCount}</span> : null}
            </button>
          ))
        )}
      </div>
    </aside>
  )
}
