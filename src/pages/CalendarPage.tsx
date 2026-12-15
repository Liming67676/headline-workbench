import { useMemo, useState } from 'react'
import {
  ArrowRight,
  CalendarDays,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  FilePenLine,
} from 'lucide-react'
import { PageHeader } from '../components/UI'
import { useWorkspace } from '../store/WorkspaceContext'
import {
  addDays,
  formatYMD,
  fromYmd,
  startOfMonth,
  startOfWeek,
  toYmd,
  weekdayName,
} from '../utils/date'
import { formatCompact, formatMoney } from '../utils/format'

type CalendarEventKind = 'task' | 'sponsor' | 'article'

interface CalendarEvent {
  id: string
  kind: CalendarEventKind
  title: string
  meta: string
  time: string
  done?: boolean
  sourceId: string
}

const WEEK_HEADERS = ['周一', '周二', '周三', '周四', '周五', '周六', '周日']

export function CalendarPage() {
  const { state, today } = useWorkspace()
  const todayKey = toYmd(today)
  const [monthCursor, setMonthCursor] = useState(() => startOfMonth(today))
  const [selectedDate, setSelectedDate] = useState(todayKey)

  const eventsByDate = useMemo(() => {
    const map = new Map<string, CalendarEvent[]>()
    const push = (date: string, event: CalendarEvent) => {
      const list = map.get(date) ?? []
      list.push(event)
      map.set(date, list)
    }
    state.tasks.forEach((task) => {
      push(task.date, {
        id: `task-${task.id}`,
        kind: 'task',
        title: task.title,
        meta: `${task.type}${task.done ? ' · 已完成' : ''}`,
        time: task.time,
        done: task.done,
        sourceId: task.id,
      })
    })
    state.sponsors
      .filter(
        (sponsor) =>
          sponsor.status !== '已发布' &&
          sponsor.status !== '已放弃' &&
          Boolean(sponsor.expectedPublishAt),
      )
      .forEach((sponsor) => {
        push(sponsor.expectedPublishAt.slice(0, 10), {
          id: `sponsor-${sponsor.id}`,
          kind: 'sponsor',
          title: `代发 · ${sponsor.title}`,
          meta: `${sponsor.type} · ${sponsor.status}`,
          time: sponsor.expectedPublishAt.slice(11, 16) || '10:00',
          sourceId: sponsor.id,
        })
      })
    state.articles.forEach((article) => {
      push(article.publishDate, {
        id: `article-${article.id}`,
        kind: 'article',
        title: `已发 · ${article.title}`,
        meta: `${formatCompact(article.reads)} 阅读 · ${formatMoney(article.revenue)}`,
        time: '10:00',
        sourceId: article.id,
      })
    })
    map.forEach((list) => {
      list.sort((a, b) => a.time.localeCompare(b.time) || a.kind.localeCompare(b.kind))
    })
    return map
  }, [state.articles, state.sponsors, state.tasks])

  const gridStart = startOfWeek(startOfMonth(monthCursor))
  const days = Array.from({ length: 42 }, (_, index) => {
    const date = addDays(gridStart, index)
    const key = toYmd(date)
    return {
      date,
      key,
      inMonth: date.getMonth() === monthCursor.getMonth(),
      isToday: key === todayKey,
      isSelected: key === selectedDate,
      events: eventsByDate.get(key) ?? [],
    }
  })

  const monthStartKey = toYmd(startOfMonth(monthCursor))
  const nextMonth = new Date(monthCursor.getFullYear(), monthCursor.getMonth() + 1, 1, 12)
  const monthEndKey = toYmd(addDays(nextMonth, -1))
  const monthEvents = [...eventsByDate.entries()]
    .filter(([date]) => date >= monthStartKey && date <= monthEndKey)
    .flatMap(([, events]) => events)
  const selectedEvents = eventsByDate.get(selectedDate) ?? []
  const selectedDateObject = fromYmd(selectedDate)
  const isCurrentMonth =
    monthCursor.getFullYear() === today.getFullYear() &&
    monthCursor.getMonth() === today.getMonth()

  const changeMonth = (offset: number) => {
    const next = new Date(monthCursor.getFullYear(), monthCursor.getMonth() + offset, 1, 12)
    setMonthCursor(next)
    if (next.getFullYear() === today.getFullYear() && next.getMonth() === today.getMonth()) {
      setSelectedDate(todayKey)
    } else {
      setSelectedDate(toYmd(next))
    }
  }

  const goToday = () => {
    setMonthCursor(startOfMonth(today))
    setSelectedDate(todayKey)
  }

  const openEvent = (event: CalendarEvent) => {
    if (event.kind === 'task') {
      window.location.hash = `plan?date=${selectedDate}`
    } else if (event.kind === 'sponsor') {
      window.location.hash = `sponsor?id=${event.sourceId}`
    } else {
      window.location.hash = `data?edit=${event.sourceId}`
    }
  }

  return (
    <div className="page calendar-page">
      <PageHeader
        eyebrow="CONTENT CALENDAR"
        title="内容日历"
        actions={
          <>
            <div className="week-switcher">
              <button type="button" onClick={() => changeMonth(-1)} aria-label="上个月">
                <ChevronLeft size={17} />
              </button>
              <span>
                {monthCursor.getFullYear()}年 {monthCursor.getMonth() + 1}月
                <small>{monthEvents.length} 项安排</small>
              </span>
              <button type="button" onClick={() => changeMonth(1)} aria-label="下个月">
                <ChevronRight size={17} />
              </button>
            </div>
            {!isCurrentMonth ? (
              <button type="button" className="button button-ghost" onClick={goToday}>
                回到本月
              </button>
            ) : null}
          </>
        }
      />

      <div className="calendar-layout">
        <section className="card calendar-card">
          <div className="calendar-toolbar">
            <div className="calendar-legend">
              <span>
                <i className="cal-dot cal-task" />
                计划待办
              </span>
              <span>
                <i className="cal-dot cal-sponsor" />
                代发发布
              </span>
              <span>
                <i className="cal-dot cal-article" />
                已发内容
              </span>
            </div>
            <span className="calendar-tip">点击任意日期查看当日安排</span>
          </div>
          <div className="calendar-weekdays">
            {WEEK_HEADERS.map((header) => (
              <span key={header}>{header}</span>
            ))}
          </div>
          <div className="calendar-grid">
            {days.map((day) => (
              <button
                type="button"
                key={day.key}
                className={`calendar-cell ${day.inMonth ? '' : 'is-outside'} ${
                  day.isToday ? 'is-today' : ''
                } ${day.isSelected ? 'is-selected' : ''}`}
                onClick={() => setSelectedDate(day.key)}
              >
                <div className="calendar-cell-head">
                  <span>{day.date.getDate()}</span>
                  {day.isToday ? <em>今天</em> : null}
                </div>
                <div className="calendar-events">
                  {day.events.slice(0, 3).map((event) => (
                    <span key={event.id} className={`calendar-event event-${event.kind}`}>
                      <i />
                      <span>{event.title}</span>
                    </span>
                  ))}
                  {day.events.length > 3 ? (
                    <small className="calendar-more">还有 {day.events.length - 3} 项</small>
                  ) : null}
                </div>
              </button>
            ))}
          </div>
        </section>

        <aside className="calendar-aside">
          <section className="card day-agenda-card">
            <div className="agenda-date">
              <div>
                <span>{formatYMD(selectedDateObject)}</span>
                <h2>
                  {selectedDateObject.getDate()}
                  <small>日</small>
                </h2>
              </div>
              <div className="agenda-day-badge">
                <span>{weekdayName(selectedDateObject)}</span>
                <small>
                  {selectedDate === todayKey
                    ? '今天'
                    : selectedEvents.length
                      ? `${selectedEvents.length} 项安排`
                      : '暂无安排'}
                </small>
              </div>
            </div>

            {selectedEvents.length ? (
              <div className="agenda-list">
                {selectedEvents.map((event) => {
                  const Icon =
                    event.kind === 'task'
                      ? CalendarDays
                      : event.kind === 'sponsor'
                        ? FilePenLine
                        : CheckCircle2
                  return (
                    <div key={event.id} className={`agenda-item agenda-${event.kind}`}>
                      <span className="agenda-icon">
                        <Icon size={16} />
                      </span>
                      <div className="agenda-copy">
                        <span>
                          {event.time} · {event.meta}
                        </span>
                        <strong className={event.done ? 'is-done-text' : ''}>{event.title}</strong>
                      </div>
                      <button
                        type="button"
                        className="agenda-go"
                        onClick={() => openEvent(event)}
                        aria-label="打开对应模块"
                      >
                        <ArrowRight size={15} />
                      </button>
                    </div>
                  )
                })}
              </div>
            ) : (
              <div className="agenda-empty">
                <span className="agenda-empty-mark">
                  <CalendarDays size={22} />
                </span>
                <strong>这一天还留着空白</strong>
                <p>暂无安排</p>
              </div>
            )}

            <p className="agenda-footnote">只读视图 · 点击箭头前往对应模块</p>
          </section>
        </aside>
      </div>
    </div>
  )
}
