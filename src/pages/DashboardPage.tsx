import { useMemo, useState } from 'react'
import {
  ArrowDown,
  ArrowRight,
  ArrowUpRight,
  Check,
  ChevronRight,
  Circle,
  Clock3,
  Flame,
  Plus,
  Sparkles,
  TrendingUp,
} from 'lucide-react'
import { TrendChart } from '../components/Charts'
import { ProgressRing } from '../components/UI'
import { useWorkspace } from '../store/WorkspaceContext'
import type { PageKey } from '../types'
import {
  addDays,
  endOfWeek,
  formatMD,
  getWeekNumber,
  greetingForHour,
  relativeDayLabel,
  startOfWeek,
  toYmd,
  weekRangeLabel,
  weekdayShort,
} from '../utils/date'
import { formatCompact, formatPercent } from '../utils/format'
import {
  buildWeeklyTrend,
  rangeComparison,
} from '../utils/metrics'

interface DashboardPageProps {
  onNavigate: (page: PageKey) => void
}

export function DashboardPage({ onNavigate }: DashboardPageProps) {
  const { state, today } = useWorkspace()
  const [trendMetric, setTrendMetric] = useState<'impressions' | 'reads'>('reads')
  const monday = startOfWeek(today)
  const sunday = endOfWeek(today)
  const mondayKey = toYmd(monday)
  const sundayKey = toYmd(sunday)
  const todayKey = toYmd(today)
  const weekTasks = state.tasks.filter((task) => task.date >= mondayKey && task.date <= sundayKey)
  const doneCount = weekTasks.filter((task) => task.done).length
  const pendingCount = weekTasks.length - doneCount
  const weekPercent = weekTasks.length ? Math.round((doneCount / weekTasks.length) * 100) : 0

  const weekDays = Array.from({ length: 7 }, (_, index) => {
    const date = addDays(monday, index)
    const dateKey = toYmd(date)
    const tasks = weekTasks.filter((task) => task.date === dateKey)
    return {
      key: dateKey,
      weekday: weekdayShort(date),
      day: date.getDate(),
      isToday: dateKey === todayKey,
      tasks,
      done: tasks.filter((task) => task.done).length,
    }
  })

  const todayTasks = state.tasks
    .filter((task) => task.date === todayKey)
    .sort((a, b) => a.time.localeCompare(b.time))
  const upcomingTasks = state.tasks
    .filter((task) => !task.done && task.date > todayKey)
    .sort((a, b) => `${a.date}${a.time}`.localeCompare(`${b.date}${b.time}`))
  const focusTasks = [...todayTasks, ...upcomingTasks].slice(0, 3)
  const pendingToday = todayTasks.filter((task) => !task.done).length

  const comparison = rangeComparison(state.articles, today, 30)
  const trendData = useMemo(
    () => buildWeeklyTrend(state.articles, today, trendMetric, 8),
    [state.articles, today, trendMetric],
  )
  const trendTotal = trendData.reduce((sum, point) => sum + point.value, 0)
  const trendLast = trendData[trendData.length - 1]?.value ?? 0
  const trendPrev = trendData[trendData.length - 2]?.value ?? 0
  const trendChange = trendPrev ? ((trendLast - trendPrev) / trendPrev) * 100 : 0

  const isValidTime = (value: string) => Boolean(value) && !Number.isNaN(new Date(value).getTime())
  const activeSponsors = state.sponsors.filter(
    (sponsor) => sponsor.status !== '已发布' && sponsor.status !== '已放弃',
  )
  const nextSponsor =
    activeSponsors
      .filter((sponsor) => isValidTime(sponsor.expectedPublishAt))
      .sort((a, b) => a.expectedPublishAt.localeCompare(b.expectedPublishAt))[0] ??
    activeSponsors[0]
  const pipelineStages = ['沟通中', '撰稿中', '待审稿', '待发布'] as const
  const stageCounts = pipelineStages.map((stage) => ({
    stage,
    count: state.sponsors.filter((sponsor) => sponsor.status === stage).length,
  }))
  const maxStage = Math.max(...stageCounts.map((item) => item.count), 1)

  const hotTopics = [...state.topics]
    .filter((topic) => topic.status !== '已发布')
    .sort((a, b) => b.heat - a.heat)
    .slice(0, 3)

  const hour = new Date().getHours()
  const greeting = greetingForHour(hour)
  const openPlanDate = (date: string) => {
    window.location.hash = `plan?date=${date}`
  }
  const openSponsor = (query = '') => {
    window.location.hash = query ? `sponsor?${query}` : 'sponsor'
  }
  const openTopic = (id: string) => {
    window.location.hash = `topics?id=${id}`
  }
  const formatExpected = (value: string) => {
    const date = new Date(value)
    if (!value || Number.isNaN(date.getTime())) return '时间待定'
    const hours = String(date.getHours()).padStart(2, '0')
    const minutes = String(date.getMinutes()).padStart(2, '0')
    return `${date.getMonth() + 1}月${date.getDate()}日 ${hours}:${minutes}`
  }
  const activeMetric =
    trendMetric === 'impressions'
      ? {
          leadLabel: '近 30 天总展现',
          total: comparison.current.impressions,
          change: comparison.impressionsChange,
        }
      : {
          leadLabel: '近 30 天总阅读',
          total: comparison.current.reads,
          change: comparison.readsChange,
        }

  return (
    <div className="page dashboard-page">
      <header className="dashboard-greeting">
        <div>
          <div className="eyebrow">
            <span className="eyebrow-line" />
            {formatMD(today, true)} · 第 {getWeekNumber(today)} 周
          </div>
          <h1>
            {greeting}，清酒<span className="title-dot">。</span>
          </h1>
          <p>
            {pendingToday > 0 ? (
              <>
                今天有 <strong>{pendingToday}</strong> 项待办，
                <strong>{hotTopics.length}</strong> 个高热选题值得关注。
              </>
            ) : (
              <>
                今天待办已清零，<strong>{hotTopics.length}</strong> 个高热选题值得提前看看。
              </>
            )}
          </p>
        </div>
      </header>

      <div className="dash-top-grid">
        <section className="week-hero">
          <div className="hero-ornament hero-ornament-one" />
          <div className="hero-ornament hero-ornament-two" />
          <span className="hero-watermark" aria-hidden="true">
            清
          </span>
          <div className="hero-copy">
            <h2>
              把好内容，
              <br />
              稳稳发出去。
            </h2>
            <p>
              {weekRangeLabel(monday)}。已完成 {doneCount} 项
              {pendingCount > 0 ? `，还有 ${pendingCount} 项正按节奏推进。` : '，本周计划全部完成。'}
            </p>
            <div className="hero-actions">
              <button
                type="button"
                className="button button-light"
                onClick={() => onNavigate('plan')}
              >
                打开本周计划
                <ArrowRight size={16} />
              </button>
              <button
                type="button"
                className="button button-hero-ghost"
                onClick={() => onNavigate('topics')}
              >
                <Plus size={16} />
                打开选题库
              </button>
            </div>
          </div>

          <div className="hero-side">
            <ProgressRing
              value={weekPercent}
              size={128}
              stroke={8}
              color="#ffffff"
              track="rgba(255,255,255,.22)"
            >
              <div className="hero-ring-copy">
                <strong>{weekPercent}%</strong>
                <span>本周进度</span>
              </div>
            </ProgressRing>
            <div className="hero-side-stats">
              <div>
                <span>已完成</span>
                <strong>{doneCount}</strong>
              </div>
              <div>
                <span>待推进</span>
                <strong>{pendingCount}</strong>
              </div>
            </div>
          </div>

          <div className="hero-week-rail">
            {weekDays.map((day) => {
              const ratio = day.tasks.length ? day.done / day.tasks.length : 0
              return (
                <button
                  type="button"
                  key={day.key}
                  className={`hero-day ${day.isToday ? 'is-today' : ''}`}
                  onClick={() => openPlanDate(day.key)}
                  aria-label={`${day.weekday}，${day.tasks.length} 项任务，完成 ${day.done} 项`}
                >
                  <span className="hero-day-label">{day.weekday}</span>
                  <span className="hero-day-bar">
                    <i style={{ height: `${day.tasks.length ? Math.max(20, ratio * 100) : 8}%` }} />
                  </span>
                  <span className="hero-day-num">{day.day}</span>
                </button>
              )
            })}
          </div>
        </section>

        <section className="card today-card">
          <div className="card-heading">
            <div>
              <span className="section-kicker">TODAY'S FOCUS</span>
              <h2>今日焦点</h2>
            </div>
            <button type="button" className="text-button" onClick={() => onNavigate('plan')}>
              全部计划
              <ChevronRight size={15} />
            </button>
          </div>
          <div className="focus-list">
            {focusTasks.map((task) => (
              <button
                type="button"
                key={task.id}
                className={`focus-row ${task.done ? 'is-done' : ''}`}
                onClick={() => openPlanDate(task.date)}
              >
                <span className={`focus-state ${task.done ? 'is-done' : ''}`} aria-hidden="true">
                  {task.done ? <Check size={14} /> : <Circle size={15} />}
                </span>
                <div className="focus-copy">
                  <div className="focus-meta">
                    <span className={`task-type-dot task-type-dot-${task.type}`} />
                    <span>{task.type}</span>
                    <i>·</i>
                    <span>
                      {task.date === todayKey
                        ? `今天 ${task.time}`
                        : `${relativeDayLabel(task.date, today)} ${task.time}`}
                    </span>
                  </div>
                  <span className="focus-title">{task.title}</span>
                </div>
                <ChevronRight size={16} className="focus-arrow" />
              </button>
            ))}
          </div>
          <div className="today-footer">
            <div className="today-progress-copy">
              <strong>{todayTasks.filter((task) => task.done).length}</strong>
              <span>/ {todayTasks.length || 1} 今日已完成</span>
            </div>
            <div className="today-progress-track">
              <span
                style={{
                  width: `${
                    todayTasks.length
                      ? (todayTasks.filter((task) => task.done).length / todayTasks.length) * 100
                      : 0
                  }%`,
                }}
              />
            </div>
          </div>
        </section>
      </div>

      <div className="dash-mid-grid">
        <section className="card performance-card">
          <div className="card-heading">
            <div>
              <span className="section-kicker">CONTENT PERFORMANCE</span>
              <h2>内容表现</h2>
            </div>
            <div className="mini-toggle" role="tablist" aria-label="数据指标切换">
              <button
                type="button"
                className={trendMetric === 'impressions' ? 'is-active' : ''}
                onClick={() => setTrendMetric('impressions')}
              >
                展现量
              </button>
              <button
                type="button"
                className={trendMetric === 'reads' ? 'is-active' : ''}
                onClick={() => setTrendMetric('reads')}
              >
                阅读量
              </button>
            </div>
          </div>
          <div className="metric-lead">
            <div>
              <span>{activeMetric.leadLabel}</span>
              <strong>{formatCompact(activeMetric.total)}</strong>
            </div>
            <div className={`delta-chip ${activeMetric.change >= 0 ? 'is-up' : 'is-down'}`}>
              {activeMetric.change >= 0 ? <TrendingUp size={14} /> : <ArrowDown size={14} />}
              {activeMetric.change >= 0 ? '+' : ''}
              {formatPercent(activeMetric.change)}
              <small>较上周期</small>
            </div>
          </div>
          <div className="chart-summary-row">
            <span>
              近 8 周累计 <b>{formatCompact(trendTotal)}</b>
            </span>
            <span>
              本周 <b>{formatCompact(trendLast)}</b>
            </span>
            <span className={trendChange >= 0 ? 'is-positive' : 'is-negative'}>
              周环比 <b>{trendChange >= 0 ? '+' : ''}{trendChange.toFixed(1)}%</b>
            </span>
            <button type="button" className="chart-link" onClick={() => onNavigate('data')}>
              数据明细
              <ArrowRight size={13} />
            </button>
          </div>
          <TrendChart
            data={trendData}
            formatValue={(value) => formatCompact(value)}
            color={trendMetric === 'reads' ? '#2563eb' : '#7c3aed'}
            compact
            height={205}
          />
        </section>

        <section className="card pipeline-card">
          <div className="card-heading">
            <div>
              <span className="section-kicker">SPONSORED PIPELINE</span>
              <h2>代发进度</h2>
            </div>
            <button type="button" className="text-button" onClick={() => onNavigate('sponsor')}>
              管理稿件
              <ChevronRight size={15} />
            </button>
          </div>
          <div className="stage-list">
            {stageCounts.map((item, index) => (
              <button
                type="button"
                key={item.stage}
                onClick={() => openSponsor(`status=${encodeURIComponent(item.stage)}`)}
                className="stage-row"
              >
                <span className="stage-index">0{index + 1}</span>
                <span className="stage-name">{item.stage}</span>
                <span className="stage-track">
                  <i style={{ width: `${Math.max(8, (item.count / maxStage) * 100)}%` }} />
                </span>
                <strong>{item.count}</strong>
              </button>
            ))}
          </div>
          {nextSponsor ? (
            <button
              type="button"
              className="next-deadline"
              onClick={() => openSponsor(`id=${nextSponsor.id}`)}
            >
              <span className="next-deadline-icon">
                <Clock3 size={17} />
              </span>
              <span className="next-deadline-copy">
                <small>
                  最近发布 · {relativeDayLabel(nextSponsor.expectedPublishAt.slice(0, 10), today)}
                </small>
                <strong>{nextSponsor.title}</strong>
                <span>
                  {nextSponsor.type} · {formatExpected(nextSponsor.expectedPublishAt)}
                </span>
              </span>
              <ArrowUpRight size={17} />
            </button>
          ) : null}
        </section>

        <section className="card radar-card">
          <div className="card-heading">
            <div>
              <span className="section-kicker">TOPIC RADAR</span>
              <h2>选题雷达</h2>
            </div>
          </div>
          <div className="radar-list">
            {hotTopics.map((topic, index) => (
              <button
                type="button"
                key={topic.id}
                className="radar-item"
                onClick={() => openTopic(topic.id)}
              >
                <span className="radar-rank">0{index + 1}</span>
                <span className="radar-copy">
                  <strong>{topic.title}</strong>
                  <span>
                    {topic.grade} 级
                    <i>·</i>
                    {topic.source}
                  </span>
                </span>
                <span className="radar-heat">
                  <Flame size={13} />
                  {topic.heat}
                </span>
              </button>
            ))}
          </div>
          <button type="button" className="radar-cta" onClick={() => onNavigate('topics')}>
            <Sparkles size={15} />
            查看全部 {state.topics.length} 个选题
            <ArrowRight size={15} />
          </button>
        </section>
      </div>

    </div>
  )
}
