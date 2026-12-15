import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import { createSeedState } from '../data'
import {
  SPONSOR_STATUSES,
  TOPIC_STATUSES,
  type AppState,
  type Article,
  type Note,
  type Sponsor,
  type SponsorStatus,
  type Task,
  type TaskType,
  type ToastKind,
  type ToastMessage,
  type Topic,
  type TopicGrade,
  type TopicStatus,
} from '../types'
import { makeId } from '../utils/format'

const STORAGE_KEY = ['qingjiu', 'workbench', 'v1'].join('-')

interface WorkspaceContextValue {
  state: AppState
  today: Date
  toasts: ToastMessage[]
  notify: (text: string, kind?: ToastKind) => void
  dismissToast: (id: string) => void
  addTask: (task: Omit<Task, 'id'>) => Task
  updateTask: (id: string, patch: Partial<Omit<Task, 'id'>>) => void
  toggleTask: (id: string) => void
  deleteTask: (id: string) => void
  moveTask: (id: string, date: string) => void
  addSponsor: (sponsor: Omit<Sponsor, 'id'>) => Sponsor
  updateSponsor: (id: string, patch: Partial<Omit<Sponsor, 'id'>>) => void
  moveSponsor: (id: string, status: SponsorStatus) => void
  deleteSponsor: (id: string) => void
  addArticle: (article: Omit<Article, 'id'>) => void
  updateArticle: (id: string, patch: Partial<Omit<Article, 'id'>>) => void
  addTopic: (topic: Omit<Topic, 'id'>) => Topic
  updateTopic: (id: string, patch: Partial<Omit<Topic, 'id'>>) => void
  toggleTopicStar: (id: string) => void
  addNote: (note: Omit<Note, 'id'>) => void
  togglePinNote: (id: string) => void
  deleteNote: (id: string) => void
  resetWorkspace: () => void
}

const WorkspaceContext = createContext<WorkspaceContextValue | null>(null)

function numberOr(value: unknown, fallback = 0) {
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : fallback
}

function normalizeTaskType(value: unknown): TaskType {
  if (value === '微头条' || value === '图文' || value === '视频' || value === '其它') {
    return value
  }
  if (value === '原创' || value === '代发') return '图文'
  if (value === '选题') return '微头条'
  return '其它'
}

function normalizeTopicGrade(value: unknown, heat: number): TopicGrade {
  if (value === 'S' || value === 'A' || value === 'B' || value === 'C') return value
  if (heat >= 90) return 'S'
  if (heat >= 82) return 'A'
  if (heat >= 70) return 'B'
  return 'C'
}

function escapeHtml(value: string) {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

const LEGACY_SPONSOR_NOTES: Record<string, string> = {
  'sp-1': '客户希望突出「周末可约、人均 128 元」，需要确认是否包含拍摄。',
  'sp-2': '品牌软文，走真实生活改造故事，避免硬广参数堆砌；周三前交初稿。',
  'sp-3': '需要拍摄 4 张实拍图，文末带专属优惠码 QINGJIU。',
  'sp-4': '二稿已提交，客户反馈需要增加两个收纳细节的动图位置说明。',
  'sp-5': '定稿已确认，排期周五上午 10 点，发布后 2 小时内提交链接截图。',
  'sp-6': '已交付并结款，发布数据良好，客户表示有复投意向。',
  'sp-7': '已交付，等待尾款结算。',
}

const LEGACY_SPONSOR_STATUS: Record<string, SponsorStatus> = {
  'sp-1': '沟通中',
  'sp-2': '撰稿中',
  'sp-3': '撰稿中',
  'sp-4': '待审稿',
  'sp-5': '待发布',
  'sp-6': '已发布',
  'sp-7': '已发布',
}

function loadStoredState(): AppState | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as {
      tasks?: Array<Partial<Task> & { category?: string }>
      sponsors?: Array<
        Partial<Sponsor> & {
          deadline?: string
          createdAt?: string
          category?: string
        }
      >
      articles?: Array<Partial<Article> & { category?: string }>
      topics?: Array<Partial<Topic> & { category?: string }>
      notes?: Note[]
    }
    if (
      !Array.isArray(parsed.tasks) ||
      !Array.isArray(parsed.sponsors) ||
      !Array.isArray(parsed.articles) ||
      !Array.isArray(parsed.topics) ||
      !Array.isArray(parsed.notes)
    ) {
      return null
    }
    const tasks: Task[] = parsed.tasks.map((task) => ({
      id: String(task.id ?? makeId('task')),
      title:
        task.id === 'task-5' && task.title === '交付「小户型也有年味」修改稿'
          ? '完善「小户型也有年味」二稿'
          : String(task.title ?? ''),
      date: String(task.date ?? ''),
      time: String(task.time ?? '10:00'),
      type: normalizeTaskType(task.type ?? task.category),
      done: Boolean(task.done),
    }))
    const seed = createSeedState(new Date())
    const sponsors: Sponsor[] = parsed.sponsors.map((sponsor) => {
      const rawNotes = String(sponsor.notes ?? '')
      const rawContent = typeof sponsor.content === 'string' ? sponsor.content : ''
      const sponsorId = String(sponsor.id ?? '')
      const seedSponsor = seed.sponsors.find((item) => item.id === sponsorId)
      const legacyNotes = LEGACY_SPONSOR_NOTES[sponsorId]
      const isLegacySeed =
        Boolean(seedSponsor && legacyNotes) &&
        (rawNotes === legacyNotes ||
          rawNotes.startsWith(legacyNotes ?? '__never__') ||
          rawContent.includes(legacyNotes ?? '__never__') ||
          (!rawContent && rawNotes === ''))
      const notes = isLegacySeed && seedSponsor ? seedSponsor.notes : rawNotes
      const legacyDeadline = typeof sponsor.deadline === 'string' ? sponsor.deadline : ''
      const ownExpectedPublishAt =
        typeof sponsor.expectedPublishAt === 'string' ? sponsor.expectedPublishAt : ''
      const ownExpectedValid =
        Boolean(ownExpectedPublishAt) && !Number.isNaN(new Date(ownExpectedPublishAt).getTime())
      const expectedPublishAt = ownExpectedValid
        ? ownExpectedPublishAt
        : legacyDeadline
          ? `${legacyDeadline}T10:00`
          : isLegacySeed && seedSponsor
            ? seedSponsor.expectedPublishAt
            : ''
      const content =
        isLegacySeed && seedSponsor
          ? seedSponsor.content
          : rawContent.trim()
          ? rawContent
          : notes
            ? `<p>${escapeHtml(notes)}</p>`
            : ''
      const storedType =
        sponsor.type === '微头条' || sponsor.type === '图文' || sponsor.type === '视频' || sponsor.type === '其它'
          ? sponsor.type
          : null
      const type: TaskType =
        isLegacySeed && seedSponsor
          ? seedSponsor.type
          : storedType ??
            (sponsor.category === '好物测评' || sponsor.category === '视频' ? '视频' : '图文')
      const storedStatus = SPONSOR_STATUSES.includes(sponsor.status as SponsorStatus)
        ? (sponsor.status as SponsorStatus)
        : '沟通中'
      const status: SponsorStatus =
        isLegacySeed &&
        seedSponsor &&
        storedStatus === LEGACY_SPONSOR_STATUS[sponsorId]
          ? seedSponsor.status
          : storedStatus
      return {
        id: sponsorId || makeId('sp'),
        title: String(sponsor.title ?? ''),
        status,
        type,
        expectedPublishAt,
        content,
        notes,
        updatedAt: String(sponsor.updatedAt ?? sponsor.createdAt ?? ''),
      }
    })
    const articles: Article[] = parsed.articles.map((article) => {
      const reads = Math.max(0, numberOr(article.reads))
      const impressions = Math.max(
        reads,
        numberOr(article.impressions, Math.round(reads * 10)),
      )
      return {
        id: String(article.id ?? makeId('art')),
        title: String(article.title ?? ''),
        publishDate: String(article.publishDate ?? ''),
        impressions,
        reads,
        comments: Math.max(0, numberOr(article.comments)),
        likes: Math.max(0, numberOr(article.likes)),
        revenue: Math.max(0, numberOr(article.revenue, Math.round(reads * 0.003 * 100) / 100)),
        followers: Math.max(0, numberOr(article.followers)),
      }
    })
    const topics: Topic[] = parsed.topics.map((topic) => {
      const heat = Math.max(1, Math.min(100, numberOr(topic.heat, 70)))
      const status: TopicStatus = TOPIC_STATUSES.includes(topic.status as TopicStatus)
        ? (topic.status as TopicStatus)
        : '待创作'
      return {
        id: String(topic.id ?? makeId('top')),
        title: String(topic.title ?? ''),
        summary: String(topic.summary ?? ''),
        grade: normalizeTopicGrade(topic.grade, heat),
        tags: Array.isArray(topic.tags) ? topic.tags.map(String) : [],
        heat,
        trend: numberOr(topic.trend),
        source: String(topic.source ?? '手动添加'),
        createdAt: String(topic.createdAt ?? ''),
        status,
        starred: Boolean(topic.starred),
        angles: Array.isArray(topic.angles) ? topic.angles.map(String) : [String(topic.title ?? '')],
        audience: String(topic.audience ?? '头条号读者'),
      }
    })
    const notes = parsed.notes.map((note) => {
      const nextTag = note.tag === '合作备忘' ? '写作备忘' : note.tag
      const nextText =
        note.id === 'note-6' && note.text.startsWith('品牌方沟通提醒')
          ? '写作备忘：真实生活场景比产品参数更有说服力，配图色调偏暖，减少摆拍。'
          : note.text
      return { ...note, tag: nextTag, text: nextText }
    })
    return { tasks, sponsors, articles, topics, notes }
  } catch {
    return null
  }
}

export function WorkspaceProvider({ children }: { children: ReactNode }) {
  const today = useMemo(() => {
    const now = new Date()
    return new Date(now.getFullYear(), now.getMonth(), now.getDate(), 12, 0, 0, 0)
  }, [])
  const [state, setState] = useState<AppState>(() => loadStoredState() ?? createSeedState(today))
  const [toasts, setToasts] = useState<ToastMessage[]>([])
  const timers = useRef<Record<string, number>>({})

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
    } catch {
      // 本地存储不可用时仍保留当前会话状态
    }
  }, [state])

  useEffect(() => {
    const activeTimers = timers.current
    return () => {
      Object.values(activeTimers).forEach((timer) => window.clearTimeout(timer))
    }
  }, [])

  const dismissToast = useCallback((id: string) => {
    setToasts((current) => current.filter((toast) => toast.id !== id))
    if (timers.current[id]) {
      window.clearTimeout(timers.current[id])
      delete timers.current[id]
    }
  }, [])

  const notify = useCallback(
    (text: string, kind: ToastKind = 'success') => {
      const id = makeId('toast')
      setToasts((current) => [...current.slice(-2), { id, text, kind }])
      timers.current[id] = window.setTimeout(() => {
        setToasts((current) => current.filter((toast) => toast.id !== id))
        delete timers.current[id]
      }, 3200)
    },
    [],
  )

  const addTask = useCallback((task: Omit<Task, 'id'>) => {
    const created: Task = { ...task, id: makeId('task') }
    setState((current) => ({ ...current, tasks: [...current.tasks, created] }))
    return created
  }, [])

  const updateTask = useCallback((id: string, patch: Partial<Omit<Task, 'id'>>) => {
    setState((current) => ({
      ...current,
      tasks: current.tasks.map((task) => (task.id === id ? { ...task, ...patch } : task)),
    }))
  }, [])

  const toggleTask = useCallback((id: string) => {
    setState((current) => ({
      ...current,
      tasks: current.tasks.map((task) => (task.id === id ? { ...task, done: !task.done } : task)),
    }))
  }, [])

  const deleteTask = useCallback((id: string) => {
    setState((current) => ({ ...current, tasks: current.tasks.filter((task) => task.id !== id) }))
  }, [])

  const moveTask = useCallback((id: string, date: string) => {
    setState((current) => ({
      ...current,
      tasks: current.tasks.map((task) => (task.id === id ? { ...task, date } : task)),
    }))
  }, [])

  const addSponsor = useCallback((sponsor: Omit<Sponsor, 'id'>) => {
    const created: Sponsor = { ...sponsor, id: makeId('sp') }
    setState((current) => ({ ...current, sponsors: [created, ...current.sponsors] }))
    return created
  }, [])

  const updateSponsor = useCallback((id: string, patch: Partial<Omit<Sponsor, 'id'>>) => {
    setState((current) => ({
      ...current,
      sponsors: current.sponsors.map((sponsor) =>
        sponsor.id === id ? { ...sponsor, ...patch } : sponsor,
      ),
    }))
  }, [])

  const moveSponsor = useCallback(
    (id: string, status: SponsorStatus) => {
      setState((current) => ({
        ...current,
        sponsors: current.sponsors.map((sponsor) =>
          sponsor.id === id ? { ...sponsor, status } : sponsor,
        ),
      }))
    },
    [],
  )

  const deleteSponsor = useCallback((id: string) => {
    setState((current) => ({
      ...current,
      sponsors: current.sponsors.filter((sponsor) => sponsor.id !== id),
    }))
  }, [])

  const addArticle = useCallback((article: Omit<Article, 'id'>) => {
    setState((current) => ({
      ...current,
      articles: [{ ...article, id: makeId('art') }, ...current.articles],
    }))
  }, [])

  const updateArticle = useCallback((id: string, patch: Partial<Omit<Article, 'id'>>) => {
    setState((current) => ({
      ...current,
      articles: current.articles.map((article) =>
        article.id === id ? { ...article, ...patch } : article,
      ),
    }))
  }, [])

  const addTopic = useCallback((topic: Omit<Topic, 'id'>) => {
    const created: Topic = { ...topic, id: makeId('top') }
    setState((current) => ({ ...current, topics: [created, ...current.topics] }))
    return created
  }, [])

  const updateTopic = useCallback((id: string, patch: Partial<Omit<Topic, 'id'>>) => {
    setState((current) => ({
      ...current,
      topics: current.topics.map((topic) => (topic.id === id ? { ...topic, ...patch } : topic)),
    }))
  }, [])

  const toggleTopicStar = useCallback((id: string) => {
    setState((current) => ({
      ...current,
      topics: current.topics.map((topic) =>
        topic.id === id ? { ...topic, starred: !topic.starred } : topic,
      ),
    }))
  }, [])

  const addNote = useCallback((note: Omit<Note, 'id'>) => {
    setState((current) => ({
      ...current,
      notes: [{ ...note, id: makeId('note') }, ...current.notes],
    }))
  }, [])

  const togglePinNote = useCallback((id: string) => {
    setState((current) => ({
      ...current,
      notes: current.notes.map((note) => (note.id === id ? { ...note, pinned: !note.pinned } : note)),
    }))
  }, [])

  const deleteNote = useCallback((id: string) => {
    setState((current) => ({
      ...current,
      notes: current.notes.filter((note) => note.id !== id),
    }))
  }, [])

  const resetWorkspace = useCallback(() => {
    const fresh = createSeedState(today)
    setState(fresh)
    notify('演示数据已恢复', 'info')
  }, [notify, today])

  const value = useMemo<WorkspaceContextValue>(
    () => ({
      state,
      today,
      toasts,
      notify,
      dismissToast,
      addTask,
      updateTask,
      toggleTask,
      deleteTask,
      moveTask,
      addSponsor,
      updateSponsor,
      moveSponsor,
      deleteSponsor,
      addArticle,
      updateArticle,
      addTopic,
      updateTopic,
      toggleTopicStar,
      addNote,
      togglePinNote,
      deleteNote,
      resetWorkspace,
    }),
    [
      state,
      today,
      toasts,
      notify,
      dismissToast,
      addTask,
      updateTask,
      toggleTask,
      deleteTask,
      moveTask,
      addSponsor,
      updateSponsor,
      moveSponsor,
      deleteSponsor,
      addArticle,
      updateArticle,
      addTopic,
      updateTopic,
      toggleTopicStar,
      addNote,
      togglePinNote,
      deleteNote,
      resetWorkspace,
    ],
  )

  return <WorkspaceContext.Provider value={value}>{children}</WorkspaceContext.Provider>
}

export function useWorkspace() {
  const context = useContext(WorkspaceContext)
  if (!context) throw new Error('useWorkspace 必须在 WorkspaceProvider 内使用')
  return context
}
