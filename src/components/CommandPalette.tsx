import { useMemo, useState } from 'react'
import {
  ArrowRight,
  BarChart3,
  CalendarDays,
  CalendarRange,
  CornerDownLeft,
  FilePenLine,
  LayoutDashboard,
  Lightbulb,
  Search,
  StickyNote,
} from 'lucide-react'
import { Modal } from './UI'
import { useWorkspace } from '../store/WorkspaceContext'
import type { PageKey } from '../types'
import { formatMD } from '../utils/date'
import { formatCompact } from '../utils/format'

interface CommandPaletteProps {
  open: boolean
  onClose: () => void
  onNavigate: (page: PageKey) => void
}

interface SearchItem {
  id: string
  type: string
  title: string
  meta: string
  page: PageKey
  hash: string
  icon: typeof Search
  keywords: string
}

const shortcuts: { page: PageKey; label: string; hint: string; icon: typeof Search }[] = [
  { page: 'dashboard', label: '工作台总览', hint: '全局数据与今日焦点', icon: LayoutDashboard },
  { page: 'plan', label: '本周计划', hint: '按内容类型管理本周待办', icon: CalendarRange },
  { page: 'sponsor', label: '代发稿件', hint: '编辑与发布进度', icon: FilePenLine },
  { page: 'data', label: '已发数据', hint: '按日期筛选与修改已发数据', icon: BarChart3 },
  { page: 'topics', label: '选题库', hint: 'S/A/B/C 分级选题列表', icon: Lightbulb },
  { page: 'calendar', label: '内容日历', hint: '按日期查看内容节奏', icon: CalendarDays },
  { page: 'notes', label: '灵感便签', hint: '随手记录片段与金句', icon: StickyNote },
]

export function CommandPalette({ open, onClose, onNavigate }: CommandPaletteProps) {
  const { state } = useWorkspace()
  const [query, setQuery] = useState('')

  const items = useMemo<SearchItem[]>(
    () => [
      ...state.topics.map((topic) => ({
        id: topic.id,
        type: '选题',
        title: topic.title,
        meta: `${topic.grade} 级 · 热度 ${topic.heat}`,
        page: 'topics' as PageKey,
        hash: `topics?id=${topic.id}`,
        icon: Lightbulb,
        keywords: `${topic.title} ${topic.summary} ${topic.grade} ${topic.tags.join(' ')}`,
      })),
      ...state.sponsors.map((sponsor) => ({
        id: sponsor.id,
        type: '代发',
        title: sponsor.title,
        meta: `${sponsor.type} · ${sponsor.status}`,
        page: 'sponsor' as PageKey,
        hash: sponsor.status === '已放弃' ? 'sponsor?archive=1' : `sponsor?id=${sponsor.id}`,
        icon: FilePenLine,
        keywords: `${sponsor.title} ${sponsor.type} ${sponsor.notes} ${sponsor.status}`,
      })),
      ...state.articles.map((article) => ({
        id: article.id,
        type: '已发',
        title: article.title,
        meta: `${formatMD(article.publishDate)} · 阅读 ${formatCompact(article.reads)}`,
        page: 'data' as PageKey,
        hash: `data?edit=${article.id}`,
        icon: BarChart3,
        keywords: article.title,
      })),
      ...state.tasks.map((task) => ({
        id: task.id,
        type: '计划',
        title: task.title,
        meta: `${formatMD(task.date)} ${task.time} · ${task.type}`,
        page: 'plan' as PageKey,
        hash: `plan?task=${task.id}&date=${task.date}`,
        icon: CalendarRange,
        keywords: `${task.title} ${task.type}`,
      })),
      ...state.notes.map((note) => ({
        id: note.id,
        type: '便签',
        title: note.text,
        meta: `${note.tag} · ${formatMD(note.createdAt)}`,
        page: 'notes' as PageKey,
        hash: `notes?q=${encodeURIComponent(note.text)}`,
        icon: StickyNote,
        keywords: `${note.text} ${note.tag}`,
      })),
    ],
    [state],
  )

  const normalized = query.trim().toLowerCase()
  const results = normalized
    ? items
        .filter((item) => item.keywords.toLowerCase().includes(normalized))
        .sort((a, b) => Number(b.title.toLowerCase().startsWith(normalized)) - Number(a.title.toLowerCase().startsWith(normalized)))
        .slice(0, 9)
    : []

  const go = (page: PageKey) => {
    onNavigate(page)
    setQuery('')
    onClose()
  }

  const goHash = (hash: string) => {
    window.location.hash = hash
    setQuery('')
    onClose()
  }

  return (
    <Modal open={open} onClose={onClose} title="全局搜索" eyebrow="COMMAND PALETTE" width="lg">
      <div className="command-search">
        <Search size={19} />
        <input
          autoFocus
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          aria-label="搜索工作台内容"
        />
        <kbd>ESC</kbd>
      </div>

      {normalized ? (
        <div className="command-results">
          <div className="command-label">
            {results.length ? `找到 ${results.length} 条相关内容` : '没有找到相关内容'}
          </div>
          {results.length ? (
            results.map((item) => {
              const Icon = item.icon
              return (
                <button
                  type="button"
                  key={`${item.type}-${item.id}`}
                  onClick={() => goHash(item.hash)}
                >
                  <span className="command-icon">
                    <Icon size={17} />
                  </span>
                  <span className="command-copy">
                    <strong>{item.title}</strong>
                    <small>{item.meta}</small>
                  </span>
                  <em>{item.type}</em>
                  <CornerDownLeft size={15} className="command-enter" />
                </button>
              )
            })
          ) : (
            <div className="command-empty">
              换个关键词试试，例如「消费」「代发」「围炉煮茶」。
            </div>
          )}
        </div>
      ) : (
        <div className="command-shortcuts">
          <div className="command-label">快速前往</div>
          <div className="shortcut-grid">
            {shortcuts.map((item) => {
              const Icon = item.icon
              return (
                <button type="button" key={item.page} onClick={() => go(item.page)}>
                  <span className="shortcut-icon">
                    <Icon size={18} />
                  </span>
                  <span>
                    <strong>{item.label}</strong>
                    <small>{item.hint}</small>
                  </span>
                  <ArrowRight size={15} />
                </button>
              )
            })}
          </div>
        </div>
      )}
    </Modal>
  )
}
