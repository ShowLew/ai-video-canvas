/**
 * 顶部工具条里的项目下拉。
 *
 * 三列布局时，换项目和新建项目靠左侧那条 288px 的条目栏。收成 tab 之后那一条没有了，
 * 而「当前在看哪个项目」必须随时可见、随时可换 —— 所以它变成标题左边的一个下拉：
 *
 *   [夜雨短片 ▾]        分镜 · 资产 · 生成队列
 *
 * 下拉里是项目列表（镜头数 / 资产数 / 更新时间），底部是新建输入框。项目列表本来也不多，
 * 常驻占一列是浪费。
 *
 * @module dsh-ai-video-canvas/client/ProjectMenu
 */
import { useEffect, useRef, useState, type ReactNode } from 'react'
import type { ProjectSummary } from '../protocol.ts'
import { formatTime } from './api.ts'
import type { Translate } from './locales.ts'

/** 项目下拉。 */
export function ProjectMenu(props: {
  t: Translate
  projects: ProjectSummary[]
  activeId: string | undefined
  loading: boolean
  onSelect: (id: string) => void
  onCreate: (title: string) => void
}): ReactNode {
  const { t, projects, activeId, loading, onSelect, onCreate } = props
  const [open, setOpen] = useState(false)
  const [title, setTitle] = useState('')
  const wrapRef = useRef<HTMLDivElement | null>(null)

  const active = projects.find(project => project.id === activeId)

  // 点外面 / 按 Esc 收起。面板是浮层，不做这一条会一直挡着内容。
  useEffect(() => {
    if (!open) return undefined
    const onPointerDown = (event: MouseEvent): void => {
      if (wrapRef.current !== null && !wrapRef.current.contains(event.target as Node)) setOpen(false)
    }
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('mousedown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [open])

  useEffect(() => { if (!open) setTitle('') }, [open])

  const submit = (): void => {
    const value = title.trim()
    if (value === '') return
    onCreate(value)
    setTitle('')
    setOpen(false)
  }

  return (
    <div className="proj-menu" ref={wrapRef}>
      <button
        type="button"
        className="proj-pill"
        data-empty={projects.length === 0 ? 'true' : undefined}
        aria-expanded={open}
        aria-haspopup="menu"
        onClick={() => { setOpen(value => !value) }}
        title={active?.title ?? t('list.noProject')}
      >
        <span className={active === undefined ? 'proj-name proj-name-empty' : 'proj-name'}>
          {/* 一个项目都没有时，这个胶囊是唯一能新建的地方，所以它得说「新建项目」，
              而不是显示一句「还没有项目」让人以为这里只是状态。 */}
          {active?.title ?? t('list.newProject')}
        </span>
        <svg className="proj-caret" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
          <path d="M7 10l5 5 5-5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>

      {open ? (
        <div className="proj-pop" role="dialog" aria-label={t('list.projects')}>
          <div className="proj-pop-head">
            <span className="list-title">{t('list.projects')}</span>
            <span className="list-tools">{projects.length}</span>
          </div>
          <div className="proj-scroll">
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
                  onClick={() => { onSelect(project.id); setOpen(false) }}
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
          <div className="proj-new">
            <input
              className="input"
              value={title}
              placeholder={t('list.newProject')}
              aria-label={t('list.newProject')}
              onChange={event => { setTitle(event.target.value) }}
              onKeyDown={event => { if (event.key === 'Enter') submit() }}
            />
            <button
              type="button"
              className="btn"
              data-tone="primary"
              data-size="sm"
              onClick={submit}
              disabled={title.trim() === ''}
            >
              {t('common.create')}
            </button>
          </div>
        </div>
      ) : null}
    </div>
  )
}
