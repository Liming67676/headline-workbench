import { useMemo, useState, type FormEvent } from 'react'
import {
  Check,
  Copy,
  Pin,
  PinOff,
  Plus,
  Search,
  StickyNote,
  Trash2,
} from 'lucide-react'
import { Select } from '../components/Select'
import { EmptyState, PageHeader } from '../components/UI'
import { useWorkspace } from '../store/WorkspaceContext'
import type { Note } from '../types'
import { formatTimeAgo, toYmd } from '../utils/date'

const NOTE_TAGS = ['选题灵感', '金句', '标题库', '数据洞察', '读者来信', '写作备忘', '随手记']

const NOTE_COLORS: { value: Note['color']; label: string }[] = [
  { value: 'sand', label: '暖沙' },
  { value: 'sage', label: '雾灰' },
  { value: 'red', label: '朱砂' },
  { value: 'blue', label: '雾蓝' },
  { value: 'gold', label: '麦金' },
]

export function NotesPage() {
  const { state, today, addNote, togglePinNote, deleteNote, notify } = useWorkspace()
  const [draft, setDraft] = useState('')
  const [draftTag, setDraftTag] = useState('选题灵感')
  const [draftColor, setDraftColor] = useState<Note['color']>('sand')
  const [query, setQuery] = useState(
    () => new URLSearchParams(window.location.hash.split('?')[1] ?? '').get('q') ?? '',
  )
  const [tagFilter, setTagFilter] = useState('全部')
  const [copiedId, setCopiedId] = useState<string | null>(null)

  const tagOptions = useMemo(
    () => ['全部', ...Array.from(new Set(state.notes.map((note) => note.tag)))],
    [state.notes],
  )

  const filtered = useMemo(() => {
    const normalized = query.trim().toLowerCase()
    return state.notes
      .filter((note) => {
        const matchesQuery = !normalized || `${note.text} ${note.tag}`.toLowerCase().includes(normalized)
        const matchesTag = tagFilter === '全部' || note.tag === tagFilter
        return matchesQuery && matchesTag
      })
      .sort(
        (a, b) =>
          Number(b.pinned) - Number(a.pinned) ||
          b.createdAt.localeCompare(a.createdAt) ||
          b.id.localeCompare(a.id),
      )
  }, [query, state.notes, tagFilter])

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault()
    const text = draft.trim()
    if (!text) {
      notify('先写下一点什么吧', 'warning')
      return
    }
    addNote({
      text,
      tag: draftTag,
      color: draftColor,
      createdAt: toYmd(today),
      pinned: false,
    })
    setDraft('')
    notify('灵感已收进便签墙')
  }

  const handleCopy = async (note: Note) => {
    try {
      await navigator.clipboard.writeText(note.text)
      setCopiedId(note.id)
      window.setTimeout(() => setCopiedId((current) => (current === note.id ? null : current)), 1600)
      notify('内容已复制到剪贴板', 'info')
    } catch {
      notify('当前浏览器不支持自动复制', 'warning')
    }
  }

  const pinnedCount = state.notes.filter((note) => note.pinned).length

  return (
    <div className="page notes-page">
      <PageHeader
        eyebrow="IDEA NOTES"
        title="灵感便签"
        actions={
          <div className="notes-meta-pill">
            <StickyNote size={16} />
            <span>
              共 {state.notes.length} 条 · 置顶 {pinnedCount} 条
            </span>
          </div>
        }
      />

      <form className="note-composer" onSubmit={handleSubmit}>
        <div className="composer-decoration" aria-hidden="true">
          “
        </div>
        <div className="composer-main">
          <div className="composer-label">
            <h2>记一条便签</h2>
          </div>
          <textarea
            rows={3}
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            aria-label="便签内容"
            maxLength={500}
          />
          <div className="composer-toolbar">
            <div className="composer-controls">
              <div className="composer-select">
                <span>分类</span>
                <Select
                  size="compact"
                  ariaLabel="便签分类"
                  value={draftTag}
                  onChange={setDraftTag}
                  options={NOTE_TAGS.map((tag) => ({ value: tag, label: tag }))}
                />
              </div>
              <div className="color-options" aria-label="选择便签颜色">
                {NOTE_COLORS.map((color) => (
                  <button
                    type="button"
                    key={color.value}
                    className={`color-dot color-${color.value} ${
                      draftColor === color.value ? 'is-active' : ''
                    }`}
                    onClick={() => setDraftColor(color.value)}
                    aria-label={color.label}
                    aria-pressed={draftColor === color.value}
                  />
                ))}
              </div>
              <span className="composer-count">{draft.length} / 500</span>
            </div>
            <button type="submit" className="button button-primary">
              <Plus size={17} />
              收进便签墙
            </button>
          </div>
        </div>
      </form>

      <div className="toolbar-row notes-toolbar">
        <div className="note-tag-filters">
          {tagOptions.map((tag) => (
            <button
              type="button"
              key={tag}
              className={tagFilter === tag ? 'is-active' : ''}
              onClick={() => setTagFilter(tag)}
            >
              {tag}
              <span>
                {tag === '全部'
                  ? state.notes.length
                  : state.notes.filter((note) => note.tag === tag).length}
              </span>
            </button>
          ))}
        </div>
        <div className="search-field search-field-small notes-search">
          <Search size={16} />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            data-empty={!query}
            aria-label="搜索便签"
          />
          {query ? (
            <button type="button" onClick={() => setQuery('')} aria-label="清空搜索">
              ×
            </button>
          ) : (
            <span className="search-hint">搜索便签</span>
          )}
        </div>
      </div>

      {filtered.length ? (
        <div className="notes-wall">
          {filtered.map((note, index) => (
            <article key={note.id} className={`note-card note-${note.color}`}>
              <div className="note-card-head">
                <span className="note-tag">{note.tag}</span>
                {note.pinned ? <span className="pin-badge">置顶</span> : null}
                <button
                  type="button"
                  className={`note-pin-button ${note.pinned ? 'is-active' : ''}`}
                  onClick={() => {
                    togglePinNote(note.id)
                    notify(note.pinned ? '已取消置顶' : '便签已置顶', 'info')
                  }}
                  aria-label={note.pinned ? '取消置顶' : '置顶便签'}
                >
                  {note.pinned ? <PinOff size={15} /> : <Pin size={15} />}
                </button>
              </div>
              <span className="note-quote-mark" aria-hidden="true">
                “
              </span>
              <p className="note-text">{note.text}</p>
              <div className="note-card-foot">
                <span className="note-date">
                  <i>NO.{String(index + 1).padStart(2, '0')}</i>
                  {formatTimeAgo(note.createdAt, today)}
                </span>
                <div className="note-actions">
                  <button
                    type="button"
                    onClick={() => handleCopy(note)}
                    aria-label="复制便签"
                    title="复制"
                  >
                    {copiedId === note.id ? <Check size={15} /> : <Copy size={15} />}
                  </button>
                  <button
                    type="button"
                    className="is-danger"
                    onClick={() => {
                      deleteNote(note.id)
                      notify('便签已删除', 'info')
                    }}
                    aria-label="删除便签"
                    title="删除"
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <section className="card">
          <EmptyState
            icon={<Search size={22} />}
            title="没有找到这条便签"
            action={
              <button
                type="button"
                className="button button-soft button-small"
                onClick={() => {
                  setQuery('')
                  setTagFilter('全部')
                }}
              >
                清除筛选
              </button>
            }
          />
        </section>
      )}
    </div>
  )
}
