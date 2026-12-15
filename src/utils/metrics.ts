import type { Article } from '../types'
import { addDays, fromYmd, startOfWeek, toYmd } from './date'

export function engagementOf(article: Article) {
  return article.likes + article.comments
}

export function engagementRateOf(article: Article) {
  if (!article.reads) return 0
  return (engagementOf(article) / article.reads) * 100
}

export function clickRateOf(article: Article) {
  if (!article.impressions) return 0
  return (article.reads / article.impressions) * 100
}

export function articlesInRange(articles: Article[], today: Date, days: number) {
  const end = toYmd(today)
  const start = toYmd(addDays(today, -(days - 1)))
  return articles.filter((article) => article.publishDate >= start && article.publishDate <= end)
}

export interface MetricsSummary {
  count: number
  reads: number
  impressions: number
  interactions: number
  comments: number
  likes: number
  revenue: number
  followers: number
  avgReads: number
  engagementRate: number
  clickRate: number
}

export function summarizeArticles(articles: Article[]): MetricsSummary {
  const count = articles.length
  if (!count) {
    return {
      count: 0,
      reads: 0,
      impressions: 0,
      interactions: 0,
      comments: 0,
      likes: 0,
      revenue: 0,
      followers: 0,
      avgReads: 0,
      engagementRate: 0,
      clickRate: 0,
    }
  }
  const reads = articles.reduce((sum, article) => sum + article.reads, 0)
  const impressions = articles.reduce((sum, article) => sum + article.impressions, 0)
  const comments = articles.reduce((sum, article) => sum + article.comments, 0)
  const likes = articles.reduce((sum, article) => sum + article.likes, 0)
  const revenue = articles.reduce((sum, article) => sum + article.revenue, 0)
  const followers = articles.reduce((sum, article) => sum + article.followers, 0)
  const interactions = comments + likes
  return {
    count,
    reads,
    impressions,
    interactions,
    comments,
    likes,
    revenue,
    followers,
    avgReads: reads / count,
    engagementRate: reads ? (interactions / reads) * 100 : 0,
    clickRate: impressions ? (reads / impressions) * 100 : 0,
  }
}

export function percentChange(current: number, previous: number) {
  if (!previous) return current ? 100 : 0
  return ((current - previous) / previous) * 100
}

export function rangeComparison(articles: Article[], today: Date, days: number) {
  const current = summarizeArticles(articlesInRange(articles, today, days))
  const prevEndStr = toYmd(addDays(today, -days))
  const prevStartStr = toYmd(addDays(today, -(days * 2 - 1)))
  const previous = summarizeArticles(
    articles.filter(
      (article) => article.publishDate >= prevStartStr && article.publishDate <= prevEndStr,
    ),
  )
  return {
    current,
    previous,
    readsChange: percentChange(current.reads, previous.reads),
    impressionsChange: percentChange(current.impressions, previous.impressions),
    interactionsChange: percentChange(current.interactions, previous.interactions),
    followersChange: percentChange(current.followers, previous.followers),
    revenueChange: percentChange(current.revenue, previous.revenue),
  }
}

export interface TrendPoint {
  label: string
  value: number
  articles: number
}

export type TrendMetric = 'reads' | 'interactions' | 'impressions' | 'revenue'

function metricValue(article: Article, metric: TrendMetric) {
  if (metric === 'reads') return article.reads
  if (metric === 'impressions') return article.impressions
  if (metric === 'revenue') return article.revenue
  return engagementOf(article)
}

export function buildWeeklyTrend(
  articles: Article[],
  today: Date,
  metric: TrendMetric,
  weeks = 8,
): TrendPoint[] {
  const currentMonday = startOfWeek(today)
  const points: TrendPoint[] = []
  for (let index = weeks - 1; index >= 0; index -= 1) {
    const weekStart = addDays(currentMonday, -index * 7)
    const start = toYmd(weekStart)
    const end = toYmd(addDays(weekStart, 6))
    const matched = articles.filter(
      (article) => article.publishDate >= start && article.publishDate <= end,
    )
    points.push({
      label: `${weekStart.getMonth() + 1}/${weekStart.getDate()}`,
      value: matched.reduce((sum, article) => sum + metricValue(article, metric), 0),
      articles: matched.length,
    })
  }
  return points
}

export function formatShortDate(value: string) {
  const date = fromYmd(value)
  return `${date.getMonth() + 1}/${date.getDate()}`
}
