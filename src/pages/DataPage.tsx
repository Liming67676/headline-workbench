import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import {
  ArrowDown,
  ArrowUp,
  Download,
  Pencil,
  Plus,
  Search,
} from 'lucide-react'
import { TrendChart } from '../components/Charts'
import { EmptyState, Field, Modal, PageHeader } from '../components/UI'
import { useWorkspace } from '../store/WorkspaceContext'
import type { Article } from '../types'
import { addDays, formatMD, toYmd } from '../utils/date'
import {
  downloadCsv,
  formatCompact,
  formatMoney,
  formatNumber,
  formatPercent,
} from '../utils/format'
import {
  buildWeeklyTrend,
  clickRateOf,
  summarizeArticles,
} from '../utils/metrics'

type RangePreset = '7' | '30' | '90' | 'all' | 'custom'
type SortKey =
  | 'publishDate'
  | 'impressions'
  | 'reads'
  | 'clickRate'
  | 'comments'
  | 'likes'
  | 'revenue'
  | 'followers'
type ChartMetric = 'reads' | 'impressions' | 'revenue'

interface ArticleFormState {
  title: string
  publishDate: string
  impressions: string
  reads: string
  comments: string
  likes: string
  revenue: string
  followers: string
}

function emptyArticleForm(date: string): ArticleFormState {
  return {
    title: '',
    publishDate: date,
    impressions: '100000',
    reads: '8000',
    comments: '40',
    likes: '320',
    revenue: '128.5',
    followers: '60',
  }
}

function articleToForm(article: Article): ArticleFormState {
  return {
    title: article.title,
    publishDate: article.publishDate,
    impressions: String(article.impressions),
    reads: String(article.reads),
    comments: String(article.comments),
    likes: String(article.likes),
    revenue: String(article.revenue),
    followers: String(article.followers),
  }
}

export function DataPage() {
  const { state, today, addArticle, updateArticle, notify } = useWorkspace()
  const todayKey = toYmd(today)
  const [preset, setPreset] = useState<RangePreset>('30')
  const [startDate, setStartDate] = useState(toYmd(addDays(today, -29)))
  const [endDate, setEndDate] = useState(todayKey)
  const [query, setQuery] = useState('')
  const [sortKey, setSortKey] = useState<SortKey>('publishDate')
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc')
  const [chartMetric, setChartMetric] = useState<ChartMetric>('reads')
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<Article | null>(null)
  const [form, setForm] = useState<ArticleFormState>(() => emptyArticleForm(todayKey))
  const initialEditId = useMemo(
    () => new URLSearchParams(window.location.hash.split('?')[1] ?? '').get('edit') ?? '',
    [],
  )
  const didOpenEditRef = useRef(false)

  useEffect(() => {
    if (didOpenEditRef.current || !initialEditId) return
    didOpenEditRef.current = true
    const article = state.articles.find((item) => item.id === initialEditId)
    if (article) {
      setEditing(article)
      setForm(articleToForm(article))
      setFormOpen(true)
    }
  }, [initialEditId, state.articles])

  const applyPreset = (next: RangePreset) => {
    setPreset(next)
    if (next === 'all') {
      setStartDate('')
      setEndDate('')
      return
    }
    const days = Number(next)
    setStartDate(toYmd(addDays(today, -(days - 1))))
    setEndDate(todayKey)
  }

  const rangeArticles = useMemo(
    () =>
      state.articles.filter((article) => {
        const afterStart = !startDate || article.publishDate >= startDate
        const beforeEnd = !endDate || article.publishDate <= endDate
        return afterStart && beforeEnd
      }),
    [endDate, startDate, state.articles],
  )

  const summary = useMemo(() => summarizeArticles(rangeArticles), [rangeArticles])
  const chartData = useMemo(
    () => buildWeeklyTrend(state.articles, today, chartMetric, 8),
    [chartMetric, state.articles, today],
  )
  const chartTotal = chartData.reduce((sum, point) => sum + point.value, 0)

  const filtered = useMemo(() => {
    const normalized = query.trim().toLowerCase()
    const rows = rangeArticles.filter(
      (article) => !normalized || article.title.toLowerCase().includes(normalized),
    )
    return [...rows].sort((a, b) => {
      let diff = 0
      if (sortKey === 'publishDate') diff = a.publishDate.localeCompare(b.publishDate)
      else if (sortKey === 'impressions') diff = a.impressions - b.impressions
      else if (sortKey === 'reads') diff = a.reads - b.reads
      else if (sortKey === 'clickRate') diff = clickRateOf(a) - clickRateOf(b)
      else if (sortKey === 'comments') diff = a.comments - b.comments
      else if (sortKey === 'likes') diff = a.likes - b.likes
      else if (sortKey === 'revenue') diff = a.revenue - b.revenue
      else diff = a.followers - b.followers
      return sortDir === 'desc' ? -diff : diff
    })
  }, [query, rangeArticles, sortDir, sortKey])

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDir((direction) => (direction === 'desc' ? 'asc' : 'desc'))
    } else {
      setSortKey(key)
      setSortDir('desc')
    }
  }

  const sortIcon = (key: SortKey) => {
    if (sortKey !== key) return <span className="sort-indicator">↕</span>
    return sortDir === 'desc' ? (
      <ArrowDown size={13} className="is-active" />
    ) : (
      <ArrowUp size={13} className="is-active" />
    )
  }

  const openNew = () => {
    setEditing(null)
    setForm(emptyArticleForm(todayKey))
    setFormOpen(true)
  }

  const openEdit = (article: Article) => {
    setEditing(article)
    setForm(articleToForm(article))
    setFormOpen(true)
  }

  const closeForm = () => {
    setFormOpen(false)
    setEditing(null)
  }

  const submitArticle = (event: FormEvent) => {
    event.preventDefault()
    const title = form.title.trim()
    if (!title || !form.publishDate) {
      notify('请填写文章标题和发布日期', 'warning')
      return
    }
    const impressions = Math.max(0, Number(form.impressions) || 0)
    const reads = Math.max(0, Number(form.reads) || 0)
    if (reads > impressions) {
      notify('阅读量不能大于展现量', 'warning')
      return
    }
    const payload: Omit<Article, 'id'> = {
      title,
      publishDate: form.publishDate,
      impressions,
      reads,
      comments: Math.max(0, Number(form.comments) || 0),
      likes: Math.max(0, Number(form.likes) || 0),
      revenue: Math.max(0, Number(form.revenue) || 0),
      followers: Math.max(0, Number(form.followers) || 0),
    }
    if (editing) {
      updateArticle(editing.id, payload)
      notify('已发数据已更新')
    } else {
      addArticle(payload)
      notify('已发数据已录入')
    }
    closeForm()
  }

  const handleExport = () => {
    const rows: (string | number)[][] = [
      ['发布日期', '标题', '展现量', '阅读量', '点击率', '评论', '点赞', '收益', '粉丝'],
      ...filtered.map((article) => [
        article.publishDate,
        article.title,
        article.impressions,
        article.reads,
        `${clickRateOf(article).toFixed(2)}%`,
        article.comments,
        article.likes,
        article.revenue.toFixed(2),
        article.followers,
      ]),
    ]
    downloadCsv('清酒头条-已发数据.csv', rows)
    notify(`已导出 ${filtered.length} 条已发数据`)
  }

  const previewImpressions = Math.max(0, Number(form.impressions) || 0)
  const previewReads = Math.max(0, Number(form.reads) || 0)
  const previewClickRate = previewImpressions ? (previewReads / previewImpressions) * 100 : 0

  const chartFormatter = (value: number) =>
    chartMetric === 'revenue' ? formatMoney(value) : formatCompact(value)

  return (
    <div className="page data-page">
      <PageHeader
        eyebrow="CONTENT ANALYTICS"
        title="已发数据"
        actions={
          <>
            <button type="button" className="button button-ghost" onClick={handleExport}>
              <Download size={16} />
              导出数据
            </button>
            <button type="button" className="button button-primary" onClick={openNew}>
              <Plus size={17} />
              录入已发数据
            </button>
          </>
        }
      />

      <div className="data-filter-bar">
        <div className="date-presets" role="tablist" aria-label="快捷日期范围">
          {(
            [
              ['7', '近 7 天'],
              ['30', '近 30 天'],
              ['90', '近 90 天'],
              ['all', '全部'],
            ] as [RangePreset, string][]
          ).map(([value, label]) => (
            <button
              type="button"
              key={value}
              className={preset === value ? 'is-active' : ''}
              onClick={() => applyPreset(value)}
            >
              {label}
            </button>
          ))}
        </div>
        <div className="date-range-inputs">
          <label>
            <span>开始日期</span>
            <input
              type="date"
              value={startDate}
              onChange={(event) => {
                setStartDate(event.target.value)
                setPreset('custom')
              }}
            />
          </label>
          <i>至</i>
          <label>
            <span>结束日期</span>
            <input
              type="date"
              value={endDate}
              onChange={(event) => {
                setEndDate(event.target.value)
                setPreset('custom')
              }}
            />
          </label>
        </div>
        <span className="filter-result-count">当前 {rangeArticles.length} 篇</span>
      </div>

      <div className="data-overview-strip">
        <div>
          <span>阅读量</span>
          <strong>{formatCompact(summary.reads)}</strong>
        </div>
        <div>
          <span>展现量</span>
          <strong>{formatCompact(summary.impressions)}</strong>
        </div>
        <div>
          <span>点击率</span>
          <strong>{formatPercent(summary.clickRate)}</strong>
        </div>
        <div>
          <span>收益</span>
          <strong>{formatMoney(summary.revenue)}</strong>
        </div>
        <div>
          <span>粉丝</span>
          <strong>+{formatNumber(summary.followers)}</strong>
        </div>
        <div>
          <span>评论</span>
          <strong>{formatCompact(summary.comments)}</strong>
        </div>
        <div>
          <span>点赞</span>
          <strong>{formatCompact(summary.likes)}</strong>
        </div>
      </div>

      <section className="card data-trend-card">
        <div className="data-trend-head">
          <div>
            <span className="section-kicker">WEEKLY TREND</span>
            <h2>{chartMetric === 'reads' ? '阅读趋势' : chartMetric === 'impressions' ? '展现趋势' : '收益趋势'}</h2>
            <p>按发布日期 · 近 8 周</p>
          </div>
          <div className="data-trend-controls">
            <div className="data-trend-total">
              <span>近 8 周累计</span>
              <strong>{chartFormatter(chartTotal)}</strong>
            </div>
            <div className="mini-toggle">
              <button
                type="button"
                className={chartMetric === 'reads' ? 'is-active' : ''}
                onClick={() => setChartMetric('reads')}
              >
                阅读量
              </button>
              <button
                type="button"
                className={chartMetric === 'impressions' ? 'is-active' : ''}
                onClick={() => setChartMetric('impressions')}
              >
                展现量
              </button>
              <button
                type="button"
                className={chartMetric === 'revenue' ? 'is-active' : ''}
                onClick={() => setChartMetric('revenue')}
              >
                收益
              </button>
            </div>
          </div>
        </div>
        <TrendChart
          data={chartData}
          formatValue={chartFormatter}
          color={chartMetric === 'reads' ? '#2563eb' : chartMetric === 'impressions' ? '#7c3aed' : '#f59e0b'}
          height={220}
        />
      </section>

      <section className="card article-table-card">
        <div className="article-table-head">
          <div>
            <span className="section-kicker">PUBLISHED CONTENT</span>
            <h2>已发内容明细</h2>
            <p>共 {filtered.length} 篇</p>
          </div>
          <div className="search-field search-field-small">
            <Search size={16} />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              data-empty={!query}
              aria-label="搜索已发文章"
            />
            {query ? (
              <button type="button" onClick={() => setQuery('')} aria-label="清空搜索">
                ×
              </button>
            ) : (
              <span className="search-hint">搜索标题</span>
            )}
          </div>
        </div>

        {filtered.length ? (
          <div className="table-scroll">
            <table className="data-table articles-table data-metrics-table">
              <thead>
                <tr>
                  <th>
                    <button type="button" className="sort-button" onClick={() => toggleSort('publishDate')}>
                      发布日期 {sortIcon('publishDate')}
                    </button>
                  </th>
                  <th>内容标题</th>
                  <th>
                    <button type="button" className="sort-button" onClick={() => toggleSort('impressions')}>
                      展现量 {sortIcon('impressions')}
                    </button>
                  </th>
                  <th>
                    <button type="button" className="sort-button" onClick={() => toggleSort('reads')}>
                      阅读量 {sortIcon('reads')}
                    </button>
                  </th>
                  <th>
                    <button type="button" className="sort-button" onClick={() => toggleSort('clickRate')}>
                      点击率 {sortIcon('clickRate')}
                    </button>
                  </th>
                  <th>
                    <button type="button" className="sort-button" onClick={() => toggleSort('comments')}>
                      评论 {sortIcon('comments')}
                    </button>
                  </th>
                  <th>
                    <button type="button" className="sort-button" onClick={() => toggleSort('likes')}>
                      点赞 {sortIcon('likes')}
                    </button>
                  </th>
                  <th>
                    <button type="button" className="sort-button" onClick={() => toggleSort('revenue')}>
                      收益 {sortIcon('revenue')}
                    </button>
                  </th>
                  <th>
                    <button type="button" className="sort-button" onClick={() => toggleSort('followers')}>
                      粉丝 {sortIcon('followers')}
                    </button>
                  </th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {filtered.map((article) => (
                  <tr key={article.id} onClick={() => openEdit(article)}>
                    <td className="nowrap">{formatMD(article.publishDate)}</td>
                    <td>
                      <strong className="data-title-cell">{article.title}</strong>
                    </td>
                    <td>{formatCompact(article.impressions)}</td>
                    <td className="text-strong">{formatCompact(article.reads)}</td>
                    <td>
                      <span className="click-rate-value">{formatPercent(clickRateOf(article))}</span>
                    </td>
                    <td>{formatNumber(article.comments)}</td>
                    <td>{formatNumber(article.likes)}</td>
                    <td className="text-strong">{formatMoney(article.revenue)}</td>
                    <td className="text-positive">+{formatNumber(article.followers)}</td>
                    <td>
                      <button
                        type="button"
                        className="row-edit-button"
                        onClick={(event) => {
                          event.stopPropagation()
                          openEdit(article)
                        }}
                        aria-label={`修改 ${article.title}`}
                      >
                        <Pencil size={14} />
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
            title="当前条件下没有已发内容"
            action={
              <button type="button" className="button button-soft button-small" onClick={openNew}>
                <Plus size={15} />
                录入已发数据
              </button>
            }
          />
        )}
      </section>

      <Modal
        open={formOpen}
        onClose={closeForm}
        title={editing ? '修改已发数据' : '录入已发数据'}
        eyebrow={editing ? 'EDIT PUBLISHED DATA' : 'NEW PUBLISHED DATA'}
        width="lg"
        footer={
          <>
            <button type="button" className="button button-ghost" onClick={closeForm}>
              取消
            </button>
            <button type="submit" form="article-form" className="button button-primary">
              {editing ? '保存修改' : '保存并更新统计'}
            </button>
          </>
        }
      >
        <form id="article-form" className="form-stack" onSubmit={submitArticle}>
          <div className="form-grid form-grid-2">
            <Field label="文章标题" className="span-2">
              <input
                value={form.title}
                onChange={(event) => setForm({ ...form, title: event.target.value })}
                autoFocus
              />
            </Field>
          </div>
          <div className="form-grid form-grid-4">
            <Field label="发布日期">
              <input
                type="date"
                value={form.publishDate}
                onChange={(event) => setForm({ ...form, publishDate: event.target.value })}
              />
            </Field>
            <Field label="展现量">
              <input
                type="number"
                min="0"
                value={form.impressions}
                onChange={(event) => setForm({ ...form, impressions: event.target.value })}
              />
            </Field>
            <Field label="阅读量">
              <input
                type="number"
                min="0"
                value={form.reads}
                onChange={(event) => setForm({ ...form, reads: event.target.value })}
              />
            </Field>
            <div className="field">
              <span className="field-label">点击率</span>
              <div className="calculated-field">
                <strong>{formatPercent(previewClickRate)}</strong>
                <small>阅读量 / 展现量</small>
              </div>
            </div>
          </div>
          <div className="form-grid form-grid-4">
            <Field label="评论">
              <input
                type="number"
                min="0"
                value={form.comments}
                onChange={(event) => setForm({ ...form, comments: event.target.value })}
              />
            </Field>
            <Field label="点赞">
              <input
                type="number"
                min="0"
                value={form.likes}
                onChange={(event) => setForm({ ...form, likes: event.target.value })}
              />
            </Field>
            <Field label="收益" hint="元">
              <input
                type="number"
                min="0"
                step="0.01"
                value={form.revenue}
                onChange={(event) => setForm({ ...form, revenue: event.target.value })}
              />
            </Field>
            <Field label="粉丝" hint="净增">
              <input
                type="number"
                min="0"
                value={form.followers}
                onChange={(event) => setForm({ ...form, followers: event.target.value })}
              />
            </Field>
          </div>
        </form>
      </Modal>
    </div>
  )
}
