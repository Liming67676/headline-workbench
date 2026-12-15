import {
  BarChart3,
  Bookmark,
  CalendarDays,
  CalendarRange,
  ChevronRight,
  FilePenLine,
  LayoutDashboard,
  Lightbulb,
  Settings,
  X,
} from 'lucide-react'
import type { PageKey } from '../types'
import { useWorkspace } from '../store/WorkspaceContext'
import { endOfWeek, startOfWeek, toYmd } from '../utils/date'

interface SidebarProps {
  page: PageKey
  open: boolean
  onClose: () => void
  onNavigate: (page: PageKey) => void
  onOpenSettings: () => void
}

const primaryNav: { key: PageKey; label: string; icon: typeof LayoutDashboard }[] = [
  { key: 'dashboard', label: '工作台', icon: LayoutDashboard },
  { key: 'plan', label: '本周计划', icon: CalendarRange },
  { key: 'sponsor', label: '代发稿件', icon: FilePenLine },
  { key: 'data', label: '已发数据', icon: BarChart3 },
  { key: 'topics', label: '选题库', icon: Lightbulb },
]

const assetNav: { key: PageKey; label: string; icon: typeof CalendarDays }[] = [
  { key: 'calendar', label: '内容日历', icon: CalendarDays },
  { key: 'notes', label: '灵感便签', icon: Bookmark },
]

export function Sidebar({ page, open, onClose, onNavigate, onOpenSettings }: SidebarProps) {
  const { state, today } = useWorkspace()
  const monday = startOfWeek(today)
  const sunday = endOfWeek(today)
  const mondayKey = toYmd(monday)
  const sundayKey = toYmd(sunday)
  const weekTasks = state.tasks.filter((task) => task.date >= mondayKey && task.date <= sundayKey)
  const doneCount = weekTasks.filter((task) => task.done).length
  const pendingCount = weekTasks.length - doneCount
  const weekPercent = weekTasks.length ? Math.round((doneCount / weekTasks.length) * 100) : 0
  const reviewCount = state.sponsors.filter((sponsor) => sponsor.status === '待审稿').length

  const navigate = (next: PageKey) => {
    onNavigate(next)
    onClose()
  }

  return (
    <>
      <button
        type="button"
        className={`sidebar-scrim ${open ? 'is-visible' : ''}`}
        onClick={onClose}
        aria-label="关闭侧边栏"
        tabIndex={open ? 0 : -1}
      />
      <aside className={`sidebar ${open ? 'is-open' : ''}`}>
        <div className="sidebar-top">
          <button type="button" className="brand" onClick={() => navigate('dashboard')}>
            <span className="brand-seal" aria-hidden="true">
              清
            </span>
            <span className="brand-copy">
              <strong>清酒头条工作台</strong>
              <small>QINGJIU EDITORIAL</small>
            </span>
          </button>
          <button type="button" className="sidebar-close" onClick={onClose} aria-label="关闭菜单">
            <X size={19} />
          </button>
        </div>

        <div className="workspace-chip">
          <div className="workspace-avatar">清</div>
          <div className="workspace-copy">
            <strong>清酒研究所</strong>
            <span>
              <i className="status-dot" />
              头条号 · 运营中
            </span>
          </div>
        </div>

        <nav className="sidebar-nav" aria-label="主导航">
          <div className="nav-label">工作中心</div>
          {primaryNav.map((item) => {
            const Icon = item.icon
            const badge =
              item.key === 'plan' && pendingCount > 0
                ? pendingCount
                : item.key === 'sponsor' && reviewCount > 0
                  ? reviewCount
                  : null
            return (
              <button
                type="button"
                key={item.key}
                className={`nav-item ${page === item.key ? 'is-active' : ''}`}
                onClick={() => navigate(item.key)}
                aria-current={page === item.key ? 'page' : undefined}
              >
                <Icon size={18} strokeWidth={1.8} />
                <span>{item.label}</span>
                {badge ? <em>{badge}</em> : null}
              </button>
            )
          })}

          <div className="nav-label nav-label-assets">内容资产</div>
          {assetNav.map((item) => {
            const Icon = item.icon
            const badge = item.key === 'notes' && state.notes.length > 0 ? state.notes.length : null
            return (
              <button
                type="button"
                key={item.key}
                className={`nav-item ${page === item.key ? 'is-active' : ''}`}
                onClick={() => navigate(item.key)}
                aria-current={page === item.key ? 'page' : undefined}
              >
                <Icon size={18} strokeWidth={1.8} />
                <span>{item.label}</span>
                {badge ? <small className="nav-count">{badge}</small> : null}
              </button>
            )
          })}
        </nav>

        <div className="sidebar-bottom">
          <div className="week-mini-card">
            <div className="week-mini-head">
              <span>本周节奏</span>
              <strong>{weekPercent}%</strong>
            </div>
            <div className="week-mini-bar">
              <span style={{ width: `${weekPercent}%` }} />
            </div>
            <p>
              {pendingCount > 0
                ? `已完成 ${doneCount}/${weekTasks.length} 项，还有 ${pendingCount} 项待推进`
                : '本周任务全部完成，好好休息一下'}
            </p>
            <button type="button" onClick={() => navigate('plan')}>
              查看本周计划
              <ChevronRight size={14} />
            </button>
          </div>

          <div className="profile-row">
            <div className="profile-avatar">清</div>
            <div className="profile-copy">
              <strong>清酒</strong>
              <span>主理人 · 编辑部</span>
            </div>
            <button
              type="button"
              className="sidebar-icon-button"
              onClick={onOpenSettings}
              aria-label="打开设置"
            >
              <Settings size={17} />
            </button>
          </div>
        </div>
      </aside>
    </>
  )
}
