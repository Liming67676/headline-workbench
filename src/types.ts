export type PageKey =
  | 'dashboard'
  | 'plan'
  | 'sponsor'
  | 'data'
  | 'topics'
  | 'calendar'
  | 'notes'

export type TaskType = '微头条' | '图文' | '视频' | '其它'

export interface Task {
  id: string
  title: string
  date: string
  time: string
  type: TaskType
  done: boolean
}

export const SPONSOR_STATUSES = ['沟通中', '撰稿中', '待审稿', '待发布', '已发布', '已放弃'] as const
export type SponsorStatus = (typeof SPONSOR_STATUSES)[number]

export interface Sponsor {
  id: string
  title: string
  status: SponsorStatus
  type: TaskType
  expectedPublishAt: string
  content: string
  notes: string
  updatedAt: string
}

export interface Article {
  id: string
  title: string
  publishDate: string
  impressions: number
  reads: number
  comments: number
  likes: number
  revenue: number
  followers: number
}

export const TOPIC_STATUSES = ['待创作', '已采用', '已发布'] as const
export type TopicStatus = (typeof TOPIC_STATUSES)[number]
export const TOPIC_GRADES = ['S', 'A', 'B', 'C'] as const
export type TopicGrade = (typeof TOPIC_GRADES)[number]

export interface Topic {
  id: string
  title: string
  summary: string
  grade: TopicGrade
  tags: string[]
  heat: number
  trend: number
  source: string
  createdAt: string
  status: TopicStatus
  starred: boolean
  angles: string[]
  audience: string
}

export interface Note {
  id: string
  text: string
  tag: string
  color: 'sand' | 'sage' | 'red' | 'blue' | 'gold'
  createdAt: string
  pinned: boolean
}

export interface AppState {
  tasks: Task[]
  sponsors: Sponsor[]
  articles: Article[]
  topics: Topic[]
  notes: Note[]
}

export type ToastKind = 'success' | 'info' | 'warning'

export interface ToastMessage {
  id: string
  text: string
  kind: ToastKind
}
