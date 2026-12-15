import { useEffect, useRef, useState } from 'react'
import { Bell, CheckCheck, Menu, Search } from 'lucide-react'
import type { PageKey } from '../types'
import { useWorkspace } from '../store/WorkspaceContext'
import { formatMD } from '../utils/date'

interface TopbarProps {
  page: PageKey
  onMenu: () => void
  onOpenSearch: () => void
}

const PAGE_LABELS: Record<PageKey, string> = {
  dashboard: '工作台',
  plan: '本周计划',
  sponsor: '代发稿件',
  data: '已发数据',
  topics: '选题库',
  calendar: '内容日历',
  notes: '灵感便签',
}

const notices = [
  {
    id: 'notice-1',
    title: '有一篇代发稿件待审稿',
    detail: '「小户型也有年味」等待确认二稿细节',
    time: '12 分钟前',
    target: 'sponsor?status=待审稿',
  },
  {
    id: 'notice-2',
    title: '选题热度正在上升',
    detail: '「反向消费」近 24 小时热度上涨 28%',
    time: '1 小时前',
    target: 'topics?id=top-1',
  },
  {
    id: 'notice-3',
    title: '本周计划进度提醒',
    detail: '还有待办事项没有完成，记得留出创作时间',
    time: '2 小时前',
    target: 'plan',
  },
]

export function Topbar({
  page,
  onMenu,
  onOpenSearch,
}: TopbarProps) {
  const { today } = useWorkspace()
  const [notifyOpen, setNotifyOpen] = useState(false)
  const [readIds, setReadIds] = useState<string[]>([])
  const noticeRef = useRef<HTMLDivElement>(null)
  const unread = notices.length - readIds.length

  useEffect(() => {
    if (!notifyOpen) return
    const handleClick = (event: MouseEvent) => {
      if (noticeRef.current && !noticeRef.current.contains(event.target as Node)) {
        setNotifyOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClick)
    return () => document.removeEventListener('mousedown', handleClick)
  }, [notifyOpen])

  return (
    <header className="topbar">
      <div className="topbar-left">
        <button type="button" className="menu-button" onClick={onMenu} aria-label="打开菜单">
          <Menu size={20} />
        </button>
        <div className="breadcrumbs">
          <span>清酒研究所</span>
          <i>/</i>
          <strong>{PAGE_LABELS[page]}</strong>
        </div>
        <div className="topbar-date">
          {formatMD(today, true)}
        </div>
      </div>

      <div className="topbar-actions">
        <button type="button" className="search-trigger" onClick={onOpenSearch}>
          <Search size={17} />
          <span>搜索稿件、选题、便签…</span>
          <kbd>Ctrl K</kbd>
        </button>

        <div className="notify-wrap" ref={noticeRef}>
          <button
            type="button"
            className={`topbar-icon-button ${notifyOpen ? 'is-active' : ''}`}
            onClick={() => setNotifyOpen((value) => !value)}
            aria-label={`消息通知，${unread} 条未读`}
            aria-expanded={notifyOpen}
          >
            <Bell size={19} />
            {unread > 0 ? <span className="notify-dot">{unread}</span> : null}
          </button>
          {notifyOpen ? (
            <div className="notice-panel">
              <div className="notice-head">
                <div>
                  <strong>消息通知</strong>
                  <span>{unread > 0 ? `${unread} 条未读` : '已全部读完'}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setReadIds(notices.map((item) => item.id))}
                  disabled={unread === 0}
                >
                  <CheckCheck size={15} />
                  全部已读
                </button>
              </div>
              <div className="notice-list">
                {notices.map((notice) => {
                  const isRead = readIds.includes(notice.id)
                  return (
                    <button
                      type="button"
                      key={notice.id}
                      className={`notice-item ${isRead ? 'is-read' : ''}`}
                      onClick={() => {
                        setReadIds((current) =>
                          current.includes(notice.id) ? current : [...current, notice.id],
                        )
                        setNotifyOpen(false)
                        window.location.hash = notice.target
                      }}
                    >
                      <span className="notice-bullet" />
                      <span className="notice-copy">
                        <strong>{notice.title}</strong>
                        <span>{notice.detail}</span>
                        <small>{notice.time}</small>
                      </span>
                    </button>
                  )
                })}
              </div>
            </div>
          ) : null}
        </div>

      </div>
    </header>
  )
}
