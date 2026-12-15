import { useEffect, useMemo, useRef, useState, type DragEvent, type FormEvent } from 'react'
import {
  Archive,
  ArrowDown,
  ArrowUp,
  CalendarClock,
  GripVertical,
  LayoutGrid,
  List,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Trash2,
} from 'lucide-react'
import { RichTextEditor } from '../components/RichTextEditor'
import { Select } from '../components/Select'
import { Drawer, EmptyState, Field, Modal, PageHeader, Segmented } from '../components/UI'
import { useWorkspace } from '../store/WorkspaceContext'
import {
  type Sponsor,
  type SponsorStatus,
  type TaskType,
} from '../types'
import { formatTimeAgo, relativeDayLabel, toYmd } from '../utils/date'

const PIPELINE_STATUSES: SponsorStatus[] = ['沟通中', '撰稿中', '待审稿', '待发布', '已发布']
const ABANDONED_STATUS: SponsorStatus = '已放弃'
const CONTENT_TYPES: TaskType[] = ['微头条', '图文', '视频', '其它']

interface SponsorFormState {
  title: string
  expectedPublishAt: string
  type: TaskType
  status: SponsorStatus
  content: string
  notes: string
}

function emptyForm(
  todayKey: string,
  status: SponsorStatus = '沟通中',
): SponsorFormState {
  return {
    title: '',
    expectedPublishAt: `${todayKey}T10:00`,
    type: '图文',
    status,
    content: '',
    notes: '',
  }
}

function toForm(sponsor: Sponsor): SponsorFormState {
  return {
    title: sponsor.title,
    expectedPublishAt: sponsor.expectedPublishAt,
    type: sponsor.type,
    status: sponsor.status,
    content: sponsor.content,
    notes: sponsor.notes,
  }
}

function htmlToText(html: string) {
  const container = document.createElement('div')
  container.innerHTML = html
  return (container.textContent ?? '').replace(/\s+/g, ' ').trim()
}

function formatPublishTime(value: string) {
  if (!value) return '未设置发布时间'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  const hours = String(date.getHours()).padStart(2, '0')
  const minutes = String(date.getMinutes()).padStart(2, '0')
  return `${date.getMonth() + 1}月${date.getDate()}日 ${hours}:${minutes}`
}

function publishTimestamp(value: string) {
  if (!value) return null
  const timestamp = new Date(value).getTime()
  return Number.isNaN(timestamp) ? null : timestamp
}

export function SponsorPage() {
  const { state, today, addSponsor, updateSponsor, moveSponsor, deleteSponsor, notify } =
    useWorkspace()
  const todayKey = toYmd(today)
  const initialParams = useMemo(
    () => new URLSearchParams(window.location.hash.split('?')[1] ?? ''),
    [],
  )
  const didOpenInitialRef = useRef(false)
  const initialStatus = initialParams.get('status')
  const [statusFilter, setStatusFilter] = useState<'全部' | SponsorStatus>(() =>
    PIPELINE_STATUSES.includes(initialStatus as SponsorStatus)
      ? (initialStatus as SponsorStatus)
      : '全部',
  )
  const [view, setView] = useState<'board' | 'list'>('board')
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc')
  const [query, setQuery] = useState('')
  const [archiveOpen, setArchiveOpen] = useState(false)
  const [editorOpen, setEditorOpen] = useState(false)
  const [editingSponsor, setEditingSponsor] = useState<Sponsor | null>(null)
  const [form, setForm] = useState<SponsorFormState>(() => emptyForm(todayKey))
  const [initialForm, setInitialForm] = useState<SponsorFormState>(() => emptyForm(todayKey))
  const [leaveConfirmOpen, setLeaveConfirmOpen] = useState(false)
  const [draggingId, setDraggingId] = useState<string | null>(null)
  const [dragOverStatus, setDragOverStatus] = useState<SponsorStatus | null>(null)
  const isDirty = editorOpen && JSON.stringify(form) !== JSON.stringify(initialForm)

  useEffect(() => {
    if (didOpenInitialRef.current) return
    didOpenInitialRef.current = true
    if (initialParams.get('archive') === '1') {
      setArchiveOpen(true)
      return
    }
    const id = initialParams.get('id')
    if (!id) return
    const sponsor = state.sponsors.find((item) => item.id === id)
    if (sponsor?.status === ABANDONED_STATUS) {
      setArchiveOpen(true)
    } else if (sponsor) {
      const nextForm = toForm(sponsor)
      setEditingSponsor(sponsor)
      setForm(nextForm)
      setInitialForm(nextForm)
      setEditorOpen(true)
    }
  }, [initialParams, state.sponsors])

  const activeSponsors = state.sponsors.filter((sponsor) => sponsor.status !== ABANDONED_STATUS)
  const archivedSponsors = state.sponsors
    .filter((sponsor) => sponsor.status === ABANDONED_STATUS)
    .sort(
      (a, b) =>
        (publishTimestamp(b.expectedPublishAt) ?? -Infinity) -
        (publishTimestamp(a.expectedPublishAt) ?? -Infinity),
    )

  const statusCounts = useMemo(() => {
    const counts: Record<SponsorStatus, number> = {
      沟通中: 0,
      撰稿中: 0,
      待审稿: 0,
      待发布: 0,
      已发布: 0,
      已放弃: 0,
    }
    state.sponsors.forEach((sponsor) => {
      counts[sponsor.status] += 1
    })
    return counts
  }, [state.sponsors])

  const normalizedQuery = query.trim().toLowerCase()
  const filtered = activeSponsors
    .filter((sponsor) => {
      const matchesStatus = statusFilter === '全部' || sponsor.status === statusFilter
      const haystack = `${sponsor.title} ${sponsor.notes} ${htmlToText(sponsor.content)}`.toLowerCase()
      const matchesQuery = !normalizedQuery || haystack.includes(normalizedQuery)
      return matchesStatus && matchesQuery
    })
    .sort((a, b) => {
      const timeA = publishTimestamp(a.expectedPublishAt)
      const timeB = publishTimestamp(b.expectedPublishAt)
      if (timeA === null && timeB === null) return 0
      if (timeA === null) return 1
      if (timeB === null) return -1
      return sortDir === 'desc' ? timeB - timeA : timeA - timeB
    })

  const openNew = (status: SponsorStatus = '沟通中') => {
    const nextForm = emptyForm(todayKey, status)
    setEditingSponsor(null)
    setForm(nextForm)
    setInitialForm(nextForm)
    setLeaveConfirmOpen(false)
    setEditorOpen(true)
  }

  const openEdit = (sponsor: Sponsor) => {
    const nextForm = toForm(sponsor)
    setEditingSponsor(sponsor)
    setForm(nextForm)
    setInitialForm(nextForm)
    setLeaveConfirmOpen(false)
    setEditorOpen(true)
  }

  const resetEditorState = () => {
    setEditorOpen(false)
    setEditingSponsor(null)
    setLeaveConfirmOpen(false)
  }

  const requestCloseEditor = () => {
    if (isDirty) {
      setLeaveConfirmOpen(true)
      return
    }
    resetEditorState()
  }

  const persistForm = () => {
    const title = form.title.trim()
    if (!title) {
      notify('请填写稿件标题', 'warning')
      return false
    }
    const payload = {
      ...form,
      title,
      updatedAt: todayKey,
    }
    if (editingSponsor) {
      updateSponsor(editingSponsor.id, payload)
      notify('稿件已更新')
    } else {
      addSponsor(payload)
      notify('稿件已创建')
    }
    return true
  }

  const submitForm = (event: FormEvent) => {
    event.preventDefault()
    if (persistForm()) resetEditorState()
  }

  const confirmSaveAndClose = () => {
    if (persistForm()) {
      resetEditorState()
    } else {
      setLeaveConfirmOpen(false)
    }
  }

  const handleMove = (sponsor: Sponsor, nextStatus: SponsorStatus, silent = false) => {
    if (sponsor.status === nextStatus) return
    moveSponsor(sponsor.id, nextStatus)
    if (!silent) notify(`「${sponsor.title}」已移至${nextStatus}`)
  }

  const handleArchive = (sponsor: Sponsor) => {
    moveSponsor(sponsor.id, ABANDONED_STATUS)
    resetEditorState()
    notify('稿件已归档到已放弃')
  }

  const handleRestore = (sponsor: Sponsor) => {
    moveSponsor(sponsor.id, '沟通中')
    notify('稿件已恢复到沟通中')
  }

  const handleDelete = (sponsor: Sponsor) => {
    deleteSponsor(sponsor.id)
    resetEditorState()
    notify('稿件已删除', 'info')
  }

  const handleDragStart = (event: DragEvent<HTMLElement>, sponsorId: string) => {
    event.dataTransfer.effectAllowed = 'move'
    event.dataTransfer.setData('text/plain', sponsorId)
    setDraggingId(sponsorId)
  }

  const handleDrop = (event: DragEvent<HTMLElement>, status: SponsorStatus) => {
    event.preventDefault()
    const sponsorId = event.dataTransfer.getData('text/plain') || draggingId
    setDraggingId(null)
    setDragOverStatus(null)
    if (!sponsorId) return
    const sponsor = state.sponsors.find((item) => item.id === sponsorId)
    if (sponsor) handleMove(sponsor, status)
  }

  const statusOptions: { value: '全部' | SponsorStatus; label: string; count: number }[] = [
    { value: '全部', label: '全部', count: activeSponsors.length },
    ...PIPELINE_STATUSES.map((status) => ({
      value: status,
      label: status,
      count: statusCounts[status],
    })),
  ]

  useEffect(() => {
    if (!editorOpen || !isDirty) return
    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault()
      event.returnValue = ''
    }
    window.addEventListener('beforeunload', handleBeforeUnload)
    return () => window.removeEventListener('beforeunload', handleBeforeUnload)
  }, [editorOpen, isDirty])

  return (
    <div className="page sponsor-page">
      <PageHeader
        eyebrow="SPONSORED CONTENT"
        title="代发稿件"
        actions={
          <button type="button" className="button button-primary" onClick={() => openNew()}>
            <Plus size={17} />
            新建代发
          </button>
        }
      />

      <div className="toolbar-row sponsor-toolbar">
        <div className="search-field">
          <Search size={17} />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            data-empty={!query}
            aria-label="搜索代发稿件"
          />
          {query ? (
            <button type="button" onClick={() => setQuery('')} aria-label="清空搜索">
              ×
            </button>
          ) : (
            <span className="search-hint">搜索标题、正文或备注</span>
          )}
        </div>
        <div className="toolbar-segmented">
          <Segmented
            ariaLabel="按状态筛选"
            value={statusFilter}
            onChange={setStatusFilter}
            options={statusOptions}
            size="sm"
          />
        </div>
        <div className="view-switch" role="tablist" aria-label="切换视图">
          <button
            type="button"
            className={view === 'board' ? 'is-active' : ''}
            onClick={() => setView('board')}
            aria-label="看板视图"
          >
            <LayoutGrid size={16} />
          </button>
          <button
            type="button"
            className={view === 'list' ? 'is-active' : ''}
            onClick={() => setView('list')}
            aria-label="列表视图"
          >
            <List size={17} />
          </button>
        </div>
        <button
          type="button"
          className="button button-ghost button-small archive-button"
          onClick={() => setArchiveOpen(true)}
        >
          <Archive size={15} />
          已放弃归档
          <span>{archivedSponsors.length}</span>
        </button>
      </div>

      {view === 'board' ? (
        <div className="kanban-board">
          {PIPELINE_STATUSES.map((status) => {
            const columnItems = filtered.filter((sponsor) => sponsor.status === status)
            return (
              <section
                key={status}
                className={`kanban-column kanban-${status} ${
                  dragOverStatus === status ? 'is-drag-over' : ''
                }`}
                onDragOver={(event) => {
                  event.preventDefault()
                  event.dataTransfer.dropEffect = 'move'
                  setDragOverStatus(status)
                }}
                onDragLeave={(event) => {
                  if (!event.currentTarget.contains(event.relatedTarget as Node)) {
                    setDragOverStatus((current) => (current === status ? null : current))
                  }
                }}
                onDrop={(event) => handleDrop(event, status)}
              >
                <div className="kanban-head">
                  <div>
                    <span className="kanban-status-dot" />
                    <strong>{status}</strong>
                    <em>{columnItems.length}</em>
                  </div>
                </div>
                <div className="kanban-cards">
                  {columnItems.map((sponsor) => {
                    const publishDate = sponsor.expectedPublishAt.slice(0, 10)
                    const daysLeft = publishDate ? relativeDayLabel(publishDate, today) : ''
                    const overdue =
                      sponsor.status !== '已发布' && publishDate && publishDate < todayKey
                    const excerpt = htmlToText(sponsor.content)
                    return (
                      <article
                        key={sponsor.id}
                        className={`kanban-card ${draggingId === sponsor.id ? 'is-dragging' : ''}`}
                        draggable
                        onDragStart={(event) => handleDragStart(event, sponsor.id)}
                        onDragEnd={() => {
                          setDraggingId(null)
                          setDragOverStatus(null)
                        }}
                        onClick={() => openEdit(sponsor)}
                      >
                        <div className="kanban-card-top">
                          <span className={`content-type-badge content-type-${sponsor.type}`}>
                            {sponsor.type}
                          </span>
                          <GripVertical size={15} />
                        </div>
                        <h3>{sponsor.title}</h3>
                        <p className="kanban-card-excerpt">{excerpt || '暂无正文'}</p>
                        <div className="kanban-card-foot">
                          <span
                            className={`deadline-pill ${
                              overdue ? 'is-overdue' : daysLeft === '明天' ? 'is-urgent' : ''
                            }`}
                          >
                            <CalendarClock size={13} />
                            {formatPublishTime(sponsor.expectedPublishAt)}
                          </span>
                          <span className="card-updated">
                            {formatTimeAgo(sponsor.updatedAt, today)}
                          </span>
                        </div>
                      </article>
                    )
                  })}
                  {!columnItems.length ? (
                    <div className="kanban-empty">
                      <span>暂无稿件</span>
                    </div>
                  ) : null}
                </div>
                <button type="button" className="kanban-add" onClick={() => openNew(status)}>
                  <Plus size={15} />
                  添加稿件
                </button>
              </section>
            )
          })}
        </div>
      ) : (
        <section className="card sponsor-list-card">
          {filtered.length ? (
            <div className="table-scroll">
              <table className="data-table sponsor-table">
                <thead>
                  <tr>
                    <th>稿件</th>
                    <th>类型</th>
                    <th>
                      <button
                        type="button"
                        className="sort-button"
                        onClick={() =>
                          setSortDir((direction) => (direction === 'desc' ? 'asc' : 'desc'))
                        }
                      >
                        预计发布时间
                        {sortDir === 'desc' ? (
                          <ArrowDown size={13} className="is-active" />
                        ) : (
                          <ArrowUp size={13} className="is-active" />
                        )}
                      </button>
                    </th>
                    <th>状态</th>
                    <th>备注</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((sponsor) => (
                    <tr key={sponsor.id} onClick={() => openEdit(sponsor)}>
                      <td>
                        <div className="sponsor-title-cell">
                          <div>
                            <strong>{sponsor.title}</strong>
                            <span>{htmlToText(sponsor.content) || '暂无正文'}</span>
                          </div>
                        </div>
                      </td>
                      <td>
                        <span className={`content-type-badge content-type-${sponsor.type}`}>
                          {sponsor.type}
                        </span>
                      </td>
                      <td className="nowrap">{formatPublishTime(sponsor.expectedPublishAt)}</td>
                      <td>
                        <span className={`status-pill status-${sponsor.status}`}>
                          {sponsor.status}
                        </span>
                      </td>
                      <td>
                        <span className="sponsor-note-cell">{sponsor.notes || '—'}</span>
                      </td>
                      <td>
                        <button
                          type="button"
                          className="row-edit-button"
                          onClick={(event) => {
                            event.stopPropagation()
                            openEdit(sponsor)
                          }}
                        >
                          <Pencil size={14} />
                          编辑
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <EmptyState
              icon={<Search size={22} />}
              title="没有找到稿件"
              action={
                <button
                  type="button"
                  className="button button-soft button-small"
                  onClick={() => {
                    setQuery('')
                    setStatusFilter('全部')
                  }}
                >
                  清除筛选
                </button>
              }
            />
          )}
        </section>
      )}

      <Drawer
        open={editorOpen}
        onClose={requestCloseEditor}
        title={editingSponsor ? '编辑稿件' : '新建稿件'}
        eyebrow={editingSponsor ? 'EDIT SPONSORED POST' : 'NEW SPONSORED POST'}
        wide
        footer={
          <>
            <div className="footer-actions">
              {editingSponsor ? (
                <button
                  type="button"
                  className="button button-ghost button-small"
                  onClick={() => handleDelete(editingSponsor)}
                >
                  <Trash2 size={15} />
                  删除
                </button>
              ) : null}
              {editingSponsor && editingSponsor.status !== '已发布' ? (
                <button
                  type="button"
                  className="button button-danger-ghost button-small"
                  onClick={() => handleArchive(editingSponsor)}
                >
                  <Archive size={15} />
                  放弃归档
                </button>
              ) : null}
            </div>
            <div className="footer-actions">
              <button type="button" className="button button-ghost" onClick={requestCloseEditor}>
                取消
              </button>
              <button type="submit" form="sponsor-form" className="button button-primary">
                {editingSponsor ? '保存修改' : '创建稿件'}
              </button>
            </div>
          </>
        }
      >
        <form id="sponsor-form" className="form-stack sponsor-editor-form" onSubmit={submitForm}>
          <Field label="标题">
            <input
              value={form.title}
              onChange={(event) => setForm({ ...form, title: event.target.value })}
              autoFocus
            />
          </Field>
          <div className="form-grid form-grid-3">
            <Field label="预计发布时间">
              <input
                type="datetime-local"
                value={form.expectedPublishAt}
                onChange={(event) =>
                  setForm({ ...form, expectedPublishAt: event.target.value })
                }
              />
            </Field>
            <Field group label="类型">
              <Select
                ariaLabel="稿件类型"
                value={form.type}
                onChange={(type) => setForm({ ...form, type })}
                options={CONTENT_TYPES.map((type) => ({ value: type, label: type }))}
              />
            </Field>
            <Field group label="状态">
              <Select
                ariaLabel="稿件状态"
                value={form.status}
                onChange={(status) => setForm({ ...form, status })}
                options={PIPELINE_STATUSES.map((status) => ({ value: status, label: status }))}
              />
            </Field>
          </div>
          <div className="field">
            <span className="field-label">正文</span>
            <RichTextEditor
              key={editingSponsor?.id ?? 'new-sponsor'}
              value={form.content}
              onChange={(content) => setForm((current) => ({ ...current, content }))}
            />
          </div>
          <Field label="备注">
            <textarea
              rows={3}
              value={form.notes}
              onChange={(event) => setForm({ ...form, notes: event.target.value })}
            />
          </Field>
        </form>
      </Drawer>

      <Modal
        open={leaveConfirmOpen}
        onClose={() => setLeaveConfirmOpen(false)}
        title="是否保存？"
        width="sm"
        elevated
        footer={
          <>
            <button
              type="button"
              className="button button-ghost"
              onClick={() => setLeaveConfirmOpen(false)}
            >
              继续编辑
            </button>
            <div className="footer-actions">
              <button
                type="button"
                className="button button-danger-ghost"
                onClick={resetEditorState}
              >
                不保存退出
              </button>
              <button
                type="button"
                className="button button-primary"
                onClick={confirmSaveAndClose}
              >
                保存并退出
              </button>
            </div>
          </>
        }
      >
        <p className="confirm-copy">
          {editingSponsor
            ? `「${form.title.trim() || editingSponsor.title}」有未保存的修改。`
            : '新建稿件尚未保存。'}
        </p>
      </Modal>

      <Modal
        open={archiveOpen}
        onClose={() => setArchiveOpen(false)}
        title="已放弃归档"
        eyebrow="ARCHIVE"
        width="lg"
      >
        {archivedSponsors.length ? (
          <div className="archive-list">
            {archivedSponsors.map((sponsor) => (
              <div key={sponsor.id} className="archive-row">
                <span className={`content-type-badge content-type-${sponsor.type}`}>
                  {sponsor.type}
                </span>
                <div className="archive-copy">
                  <strong>{sponsor.title}</strong>
                  <span>预计发布 {formatPublishTime(sponsor.expectedPublishAt)}</span>
                  {sponsor.notes ? <p>{sponsor.notes}</p> : null}
                </div>
                <div className="archive-actions">
                  <button
                    type="button"
                    className="button button-soft button-small"
                    onClick={() => handleRestore(sponsor)}
                  >
                    <RotateCcw size={14} />
                    恢复
                  </button>
                  <button
                    type="button"
                    className="button button-ghost button-small"
                    onClick={() => handleDelete(sponsor)}
                    aria-label={`删除 ${sponsor.title}`}
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <EmptyState icon={<Archive size={22} />} title="暂无已放弃稿件" />
        )}
      </Modal>
    </div>
  )
}
