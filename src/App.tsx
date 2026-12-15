import { useEffect, useState } from 'react'
import { Database, HardDrive, RotateCcw, ShieldCheck } from 'lucide-react'
import { CommandPalette } from './components/CommandPalette'
import { Sidebar } from './components/Sidebar'
import { Topbar } from './components/Topbar'
import { Modal, Toasts } from './components/UI'
import { CalendarPage } from './pages/CalendarPage'
import { DashboardPage } from './pages/DashboardPage'
import { DataPage } from './pages/DataPage'
import { NotesPage } from './pages/NotesPage'
import { PlanPage } from './pages/PlanPage'
import { SponsorPage } from './pages/SponsorPage'
import { TopicsPage } from './pages/TopicsPage'
import { useWorkspace } from './store/WorkspaceContext'
import type { PageKey } from './types'

const PAGE_KEYS: PageKey[] = [
  'dashboard',
  'plan',
  'sponsor',
  'data',
  'topics',
  'calendar',
  'notes',
]

function pageFromHash(): PageKey {
  const hash = window.location.hash.replace('#', '').split('?')[0] as PageKey
  return PAGE_KEYS.includes(hash) ? hash : 'dashboard'
}

export default function App() {
  const { state, toasts, dismissToast, resetWorkspace } = useWorkspace()
  const [page, setPage] = useState<PageKey>(() => pageFromHash())
  const [routeKey, setRouteKey] = useState(0)
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [searchOpen, setSearchOpen] = useState(false)
  const [settingsOpen, setSettingsOpen] = useState(false)

  useEffect(() => {
    const onHashChange = () => {
      setPage(pageFromHash())
      setRouteKey((value) => value + 1)
      window.scrollTo({ top: 0 })
    }
    window.addEventListener('hashchange', onHashChange)
    return () => window.removeEventListener('hashchange', onHashChange)
  }, [])

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        setSearchOpen(true)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  const navigate = (next: PageKey) => {
    if (window.location.hash.replace('#', '') !== next) {
      window.location.hash = next
    } else {
      setPage(next)
      window.scrollTo({ top: 0, behavior: 'smooth' })
    }
    setSidebarOpen(false)
  }

  const renderPage = () => {
    switch (page) {
      case 'plan':
        return <PlanPage />
      case 'sponsor':
        return <SponsorPage />
      case 'data':
        return <DataPage />
      case 'topics':
        return <TopicsPage />
      case 'calendar':
        return <CalendarPage />
      case 'notes':
        return <NotesPage />
      case 'dashboard':
      default:
        return <DashboardPage onNavigate={navigate} />
    }
  }

  return (
    <div className="app-shell">
      <Sidebar
        page={page}
        open={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        onNavigate={navigate}
        onOpenSettings={() => setSettingsOpen(true)}
      />

      <div className="app-main">
        <Topbar
          page={page}
          onMenu={() => setSidebarOpen(true)}
          onOpenSearch={() => setSearchOpen(true)}
        />
        <main className="page-stage" key={`${page}-${routeKey}`}>
          {renderPage()}
        </main>
        <footer className="app-footer">
          <span>数据保存在本地浏览器</span>
        </footer>
      </div>

      <CommandPalette open={searchOpen} onClose={() => setSearchOpen(false)} onNavigate={navigate} />
      <Toasts toasts={toasts} onDismiss={dismissToast} />

      <Modal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        title="工作台设置"
        eyebrow="WORKSPACE SETTINGS"
        width="md"
        footer={
          <button
            type="button"
            className="button button-primary"
            onClick={() => setSettingsOpen(false)}
          >
            完成
          </button>
        }
      >
        <div className="settings-content">
          <div className="settings-profile">
            <span className="settings-avatar">清</span>
            <div>
              <strong>清酒研究所</strong>
              <span>清酒 · 主理人 / 内容创作者</span>
            </div>
            <span className="verified-badge">
              <ShieldCheck size={14} />
              已认证
            </span>
          </div>

          <div className="settings-grid">
            <div className="settings-card">
              <span className="settings-icon">
                <HardDrive size={18} />
              </span>
              <div>
                <strong>本地自动保存</strong>
                <p>修改自动保存</p>
              </div>
            </div>
            <div className="settings-card">
              <span className="settings-icon">
                <Database size={18} />
              </span>
              <div>
                <strong>当前工作区数据</strong>
                <p>
                  {state.tasks.length} 项计划 · {state.sponsors.length} 篇代发 ·{' '}
                  {state.topics.length} 个选题 · {state.articles.length} 篇已发
                </p>
              </div>
            </div>
          </div>

          <div className="settings-danger">
            <div>
              <strong>恢复初始演示数据</strong>
              <p>清除本地改动并恢复示例数据</p>
            </div>
            <button
              type="button"
              className="button button-danger-ghost"
              onClick={() => {
                resetWorkspace()
                setSettingsOpen(false)
              }}
            >
              <RotateCcw size={15} />
              恢复示例数据
            </button>
          </div>

        </div>
      </Modal>
    </div>
  )
}
