import { useMemo, useState, type FormEvent } from 'react'
import {
  ChevronRight,
  Flame,
  Pencil,
  Plus,
  Search,
  Sparkles,
  Star,
  Target,
  TrendingUp,
  Users,
} from 'lucide-react'
import { Select } from '../components/Select'
import { Drawer, EmptyState, Field, Modal, PageHeader } from '../components/UI'
import { useWorkspace } from '../store/WorkspaceContext'
import {
  TOPIC_GRADES,
  TOPIC_STATUSES,
  type Topic,
  type TopicGrade,
  type TopicStatus,
} from '../types'
import { formatMD, formatTimeAgo, toYmd } from '../utils/date'

const GRADE_ORDER: Record<TopicGrade, number> = { S: 0, A: 1, B: 2, C: 3 }

interface TopicFormState {
  title: string
  summary: string
  grade: TopicGrade
  tags: string
  heat: string
  source: string
  angles: string
  audience: string
}

function emptyTopicForm(): TopicFormState {
  return {
    title: '',
    summary: '',
    grade: 'A',
    tags: '',
    heat: '80',
    source: '手动添加',
    angles: '',
    audience: '25–40 岁城市读者',
  }
}

export function TopicsPage() {
  const { state, today, addTopic, updateTopic, toggleTopicStar, notify } = useWorkspace()
  const [query, setQuery] = useState('')
  const [gradeFilter, setGradeFilter] = useState<'全部' | TopicGrade>('全部')
  const [status, setStatus] = useState<'全部' | TopicStatus>('全部')
  const [sortBy, setSortBy] = useState<'grade' | 'heat' | 'newest'>('grade')
  const [selectedId, setSelectedId] = useState<string | null>(() =>
    new URLSearchParams(window.location.hash.split('?')[1] ?? '').get('id'),
  )
  const [formOpen, setFormOpen] = useState(false)
  const [editingTopic, setEditingTopic] = useState<Topic | null>(null)
  const [form, setForm] = useState<TopicFormState>(() => emptyTopicForm())

  const selected = selectedId
    ? state.topics.find((topic) => topic.id === selectedId) ?? null
    : null

  const filtered = useMemo(() => {
    const normalized = query.trim().toLowerCase()
    const rows = state.topics.filter((topic) => {
      const haystack = `${topic.title} ${topic.summary} ${topic.tags.join(' ')} ${topic.source}`.toLowerCase()
      const matchesQuery = !normalized || haystack.includes(normalized)
      const matchesGrade = gradeFilter === '全部' || topic.grade === gradeFilter
      const matchesStatus = status === '全部' || topic.status === status
      return matchesQuery && matchesGrade && matchesStatus
    })
    return [...rows].sort((a, b) => {
      if (sortBy === 'newest') return b.createdAt.localeCompare(a.createdAt)
      if (sortBy === 'heat') return b.heat - a.heat
      return GRADE_ORDER[a.grade] - GRADE_ORDER[b.grade] || b.heat - a.heat
    })
  }, [gradeFilter, query, sortBy, state.topics, status])

  const openNewTopic = () => {
    setEditingTopic(null)
    setForm(emptyTopicForm())
    setFormOpen(true)
  }

  const openEditTopic = (topic: Topic) => {
    setEditingTopic(topic)
    setForm({
      title: topic.title,
      summary: topic.summary,
      grade: topic.grade,
      tags: topic.tags.join('，'),
      heat: String(topic.heat),
      source: topic.source,
      angles: topic.angles.join('\n'),
      audience: topic.audience,
    })
    setFormOpen(true)
  }

  const closeForm = () => {
    setFormOpen(false)
    setEditingTopic(null)
  }

  const submitTopic = (event: FormEvent) => {
    event.preventDefault()
    const title = form.title.trim()
    if (!title) {
      notify('请填写选题标题', 'warning')
      return
    }
    const angles = form.angles
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean)
    const tags = form.tags
      .split(/[,，]/)
      .map((tag) => tag.trim())
      .filter(Boolean)
    const payload = {
      title,
      summary: form.summary.trim() || '等待进一步补充选题说明。',
      grade: form.grade,
      tags,
      heat: Math.max(1, Math.min(100, Number(form.heat) || 80)),
      source: form.source.trim() || '手动添加',
      angles: angles.length ? angles : [form.summary.trim() || title],
      audience: form.audience.trim() || '头条号读者',
    }
    if (editingTopic) {
      updateTopic(editingTopic.id, payload)
      notify('选题已更新')
    } else {
      addTopic({
        ...payload,
        trend: 0,
        createdAt: toYmd(today),
        status: '待创作',
        starred: false,
      })
      notify('新选题已收入选题库')
    }
    closeForm()
  }

  return (
    <div className="page topics-page">
      <PageHeader
        eyebrow="TOPIC LIBRARY"
        title="选题库"
        actions={
          <button type="button" className="button button-primary" onClick={openNewTopic}>
            <Plus size={17} />
            新建选题
          </button>
        }
      />

      <div className="topic-list-toolbar">
        <div className="grade-filters" role="tablist" aria-label="按等级筛选">
          <button
            type="button"
            className={gradeFilter === '全部' ? 'is-active' : ''}
            onClick={() => setGradeFilter('全部')}
          >
            全部等级
            <span>{state.topics.length}</span>
          </button>
          {TOPIC_GRADES.map((grade) => (
            <button
              type="button"
              key={grade}
              className={`${gradeFilter === grade ? 'is-active' : ''} grade-filter-${grade}`}
              onClick={() => setGradeFilter(grade)}
            >
              {grade} 级
              <span>{state.topics.filter((topic) => topic.grade === grade).length}</span>
            </button>
          ))}
        </div>
        <div className="topic-list-filters">
          <div className="search-field search-field-small">
            <Search size={16} />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              data-empty={!query}
              aria-label="搜索选题"
            />
            {query ? (
              <button type="button" onClick={() => setQuery('')} aria-label="清空搜索">
                ×
              </button>
            ) : (
              <span className="search-hint">搜索标题、说明或标签</span>
            )}
          </div>
          <div className="select-wrap">
            <span>状态</span>
            <Select
              size="inline"
              ariaLabel="按状态筛选"
              value={status}
              onChange={setStatus}
              options={[
                { value: '全部' as const, label: '全部' },
                ...TOPIC_STATUSES.map((item) => ({ value: item, label: item })),
              ]}
            />
          </div>
          <div className="select-wrap">
            <span>排序</span>
            <Select
              size="inline"
              ariaLabel="排序方式"
              value={sortBy}
              onChange={setSortBy}
              options={[
                { value: 'grade', label: '等级优先' },
                { value: 'heat', label: '热度优先' },
                { value: 'newest', label: '最新加入' },
              ]}
            />
          </div>
        </div>
      </div>

      <section className="card topic-list-card">
        {filtered.length ? (
          <>
            <div className="topic-list-head">
              <span>等级</span>
              <span>选题内容</span>
              <span>热度</span>
              <span>状态</span>
              <span>来源 / 时间</span>
              <span>操作</span>
            </div>
            <div className="topic-list-rows">
              {filtered.map((topic) => (
                <div
                  key={topic.id}
                  className="topic-list-row"
                  onClick={() => setSelectedId(topic.id)}
                >
                  <span className={`grade-badge grade-${topic.grade}`}>{topic.grade}</span>
                  <div className="topic-list-main">
                    <div className="topic-list-title-line">
                      <strong>{topic.title}</strong>
                      <button
                        type="button"
                        className={`star-button ${topic.starred ? 'is-active' : ''}`}
                        onClick={(event) => {
                          event.stopPropagation()
                          toggleTopicStar(topic.id)
                          notify(topic.starred ? '已取消收藏' : '已收藏选题', 'info')
                        }}
                        aria-label={topic.starred ? '取消收藏' : '收藏选题'}
                      >
                        <Star size={15} fill={topic.starred ? 'currentColor' : 'none'} />
                      </button>
                    </div>
                    <p>{topic.summary}</p>
                    <div className="topic-tags">
                      {topic.tags.map((tag) => (
                        <span key={tag}>#{tag}</span>
                      ))}
                    </div>
                  </div>
                  <div className="topic-list-heat">
                    <span>
                      <Flame size={13} />
                      <strong>{topic.heat}</strong>
                    </span>
                    <small>+{topic.trend}%</small>
                  </div>
                  <div>
                    <span className={`status-pill status-${topic.status}`}>{topic.status}</span>
                  </div>
                  <div className="topic-list-source">
                    <span>{topic.source}</span>
                    <small>{formatTimeAgo(topic.createdAt, today)}</small>
                  </div>
                  <div className="topic-list-actions">
                    <button
                      type="button"
                      className="row-edit-button"
                      onClick={(event) => {
                        event.stopPropagation()
                        openEditTopic(topic)
                      }}
                      aria-label={`修改 ${topic.title}`}
                    >
                      <Pencil size={14} />
                      修改
                    </button>
                    <ChevronRight size={16} className="row-chevron" />
                  </div>
                </div>
              ))}
            </div>
          </>
        ) : (
          <EmptyState
            icon={<Search size={22} />}
            title="没有找到合适的选题"
            action={
              <button
                type="button"
                className="button button-soft button-small"
                onClick={() => {
                  setQuery('')
                  setGradeFilter('全部')
                  setStatus('全部')
                }}
              >
                清除筛选
              </button>
            }
          />
        )}
      </section>

      <Modal
        open={formOpen}
        onClose={closeForm}
        title={editingTopic ? '修改选题' : '新建选题'}
        eyebrow={editingTopic ? 'EDIT TOPIC' : 'NEW TOPIC'}
        width="lg"
        footer={
          <>
            <button type="button" className="button button-ghost" onClick={closeForm}>
              取消
            </button>
            <button type="submit" form="topic-form" className="button button-primary">
              {editingTopic ? '保存修改' : '收入选题库'}
            </button>
          </>
        }
      >
        <form id="topic-form" className="form-stack" onSubmit={submitTopic}>
          <Field label="选题标题">
            <input
              value={form.title}
              onChange={(event) => setForm({ ...form, title: event.target.value })}
              autoFocus
            />
          </Field>
          <Field label="选题说明">
            <textarea
              rows={3}
              value={form.summary}
              onChange={(event) => setForm({ ...form, summary: event.target.value })}
            />
          </Field>
          <div className="form-grid form-grid-3">
            <Field group label="选题等级">
              <Select
                ariaLabel="选题等级"
                value={form.grade}
                onChange={(grade) => setForm({ ...form, grade })}
                options={TOPIC_GRADES.map((grade) => ({
                  value: grade,
                  label: `${grade} 级`,
                }))}
              />
            </Field>
            <Field label="热度" hint="1–100">
              <input
                type="number"
                min="1"
                max="100"
                value={form.heat}
                onChange={(event) => setForm({ ...form, heat: event.target.value })}
              />
            </Field>
            <Field label="灵感来源">
              <input
                value={form.source}
                onChange={(event) => setForm({ ...form, source: event.target.value })}
              />
            </Field>
          </div>
          <div className="form-grid form-grid-2">
            <Field label="标签" hint="用逗号分隔">
              <input
                value={form.tags}
                onChange={(event) => setForm({ ...form, tags: event.target.value })}
              />
            </Field>
            <Field label="目标读者">
              <input
                value={form.audience}
                onChange={(event) => setForm({ ...form, audience: event.target.value })}
              />
            </Field>
          </div>
          <Field label="可切入角度" hint="每行一个">
            <textarea
              rows={4}
              value={form.angles}
              onChange={(event) => setForm({ ...form, angles: event.target.value })}
            />
          </Field>
        </form>
      </Modal>

      <Drawer
        open={Boolean(selected)}
        onClose={() => setSelectedId(null)}
        title={selected?.title ?? ''}
        eyebrow="TOPIC DETAIL"
        footer={
          selected ? (
            <>
              <button
                type="button"
                className={`button button-ghost ${selected.starred ? 'is-starred-button' : ''}`}
                onClick={() => toggleTopicStar(selected.id)}
              >
                <Star size={15} fill={selected.starred ? 'currentColor' : 'none'} />
                {selected.starred ? '已收藏' : '收藏选题'}
              </button>
              <button
                type="button"
                className="button button-primary"
                onClick={() => {
                  setSelectedId(null)
                  openEditTopic(selected)
                }}
              >
                <Pencil size={15} />
                修改选题
              </button>
            </>
          ) : null
        }
      >
        {selected ? (
          <div className="drawer-content topic-drawer">
            <div className="topic-drawer-meta">
              <span className={`grade-badge grade-${selected.grade}`}>{selected.grade}</span>
              <span className={`status-pill status-${selected.status}`}>{selected.status}</span>
              <span className="topic-source">
                {selected.source} · {formatMD(selected.createdAt)}
              </span>
            </div>

            <p className="topic-drawer-summary">{selected.summary}</p>

            <div className="drawer-stat-grid drawer-stat-grid-3">
              <div>
                <span>
                  <Flame size={15} />
                  综合热度
                </span>
                <strong>{selected.heat}</strong>
                <small>/ 100</small>
              </div>
              <div>
                <span>
                  <TrendingUp size={15} />
                  近期涨幅
                </span>
                <strong className="text-positive">+{selected.trend}%</strong>
                <small>较上周</small>
              </div>
              <div>
                <span>
                  <Target size={15} />
                  建议篇幅
                </span>
                <strong>{selected.grade === 'S' || selected.grade === 'A' ? '2500' : '1800'}</strong>
                <small>字左右</small>
              </div>
            </div>

            <div className="drawer-section">
              <h3>
                <Sparkles size={16} />
                可切入角度
              </h3>
              <div className="angle-list">
                {selected.angles.map((angle, index) => (
                  <div key={`${angle}-${index}`}>
                    <span>0{index + 1}</span>
                    <p>{angle}</p>
                  </div>
                ))}
              </div>
            </div>

            <div className="drawer-section">
              <h3>
                <Users size={16} />
                目标读者
              </h3>
              <div className="note-box">{selected.audience}</div>
            </div>

            <div className="drawer-section">
              <h3>选题标签</h3>
              <div className="topic-tags topic-tags-large">
                {selected.tags.map((tag) => (
                  <span key={tag}>#{tag}</span>
                ))}
              </div>
            </div>
          </div>
        ) : null}
      </Drawer>
    </div>
  )
}
