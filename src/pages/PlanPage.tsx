import { useEffect, useMemo, useRef, useState, type DragEvent, type FormEvent } from 'react'
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Circle,
  GripVertical,
  LayoutGrid,
  List,
  Plus,
  Trash2,
} from 'lucide-react'
import { Select } from '../components/Select'
import { Field, Modal, PageHeader } from '../components/UI'
import { useWorkspace } from '../store/WorkspaceContext'
import type { Task, TaskType } from '../types'
import {
  addDays,
  endOfWeek,
  formatMD,
  fromYmd,
  startOfWeek,
  toYmd,
  weekRangeLabel,
  weekdayName,
} from '../utils/date'

const TASK_TYPES: TaskType[] = ['微头条', '图文', '视频', '其它']

interface TaskFormState {
  title: string
  date: string
  time: string
  type: TaskType
}

function emptyTaskForm(date: string): TaskFormState {
  return { title: '', date, time: '10:00', type: '图文' }
}

export function PlanPage() {
  const { state, today, addTask, updateTask, toggleTask, deleteTask, moveTask, notify } =
    useWorkspace()
  const [view, setView] = useState<'list' | 'board'>('list')
  const [draggingId, setDraggingId] = useState<string | null>(null)
  const [dragOverDay, setDragOverDay] = useState<string | null>(null)
  const [weekOffset, setWeekOffset] = useState(() => {
    const dateParam = new URLSearchParams(window.location.hash.split('?')[1] ?? '').get('date')
    if (!dateParam) return 0
    const diff =
      startOfWeek(fromYmd(dateParam)).getTime() - startOfWeek(today).getTime()
    return Math.round(diff / (7 * 86400000))
  })
  const [taskModalOpen, setTaskModalOpen] = useState(false)
  const [editingTask, setEditingTask] = useState<Task | null>(null)
  const [taskForm, setTaskForm] = useState<TaskFormState>(() => emptyTaskForm(toYmd(today)))
  const focusDate = useMemo(
    () => new URLSearchParams(window.location.hash.split('?')[1] ?? '').get('date') ?? '',
    [],
  )
  const focusTaskId = useMemo(
    () => new URLSearchParams(window.location.hash.split('?')[1] ?? '').get('task') ?? '',
    [],
  )
  const didOpenTaskRef = useRef(false)

  useEffect(() => {
    if (!focusDate) return
    const target = document.querySelector(`[data-date="${focusDate}"]`)
    target?.scrollIntoView({ block: 'center', behavior: 'smooth' })
  }, [focusDate])

  const monday = useMemo(() => addDays(startOfWeek(today), weekOffset * 7), [today, weekOffset])
  const sunday = endOfWeek(monday)
  const mondayKey = toYmd(monday)
  const sundayKey = toYmd(sunday)
  const todayKey = toYmd(today)

  const weekTasks = state.tasks.filter((task) => task.date >= mondayKey && task.date <= sundayKey)
  const doneCount = weekTasks.filter((task) => task.done).length
  const todoCount = weekTasks.length - doneCount
  const completion = weekTasks.length ? Math.round((doneCount / weekTasks.length) * 100) : 0

  const days = Array.from({ length: 7 }, (_, index) => {
    const date = addDays(monday, index)
    const key = toYmd(date)
    return {
      key,
      date,
      weekday: weekdayName(date),
      isToday: key === todayKey,
      tasks: weekTasks
        .filter((task) => task.date === key)
        .sort((a, b) => a.time.localeCompare(b.time) || Number(a.done) - Number(b.done)),
    }
  })

  const viewLabel = view === 'list' ? '列表' : '看板'
  const weekTitle =
    weekOffset === 0
      ? `本周${viewLabel}`
      : weekOffset === -1
        ? `上周${viewLabel}`
        : weekOffset === 1
          ? `下周${viewLabel}`
          : `周${viewLabel}`

  const openNewTask = (date?: string) => {
    const defaultDate =
      date ??
      (weekOffset === 0 && todayKey >= mondayKey && todayKey <= sundayKey ? todayKey : mondayKey)
    setEditingTask(null)
    setTaskForm(emptyTaskForm(defaultDate))
    setTaskModalOpen(true)
  }

  const openEditTask = (task: Task) => {
    setEditingTask(task)
    setTaskForm({
      title: task.title,
      date: task.date,
      time: task.time,
      type: task.type,
    })
    setTaskModalOpen(true)
  }

  useEffect(() => {
    if (didOpenTaskRef.current || !focusTaskId) return
    didOpenTaskRef.current = true
    const task = state.tasks.find((item) => item.id === focusTaskId)
    if (task) openEditTask(task)
  }, [focusTaskId, state.tasks])

  const closeTaskModal = () => {
    setTaskModalOpen(false)
    setEditingTask(null)
  }

  const submitTask = (event: FormEvent) => {
    event.preventDefault()
    const title = taskForm.title.trim()
    if (!title) {
      notify('请填写待办内容', 'warning')
      return
    }
    if (editingTask) {
      updateTask(editingTask.id, { ...taskForm, title })
      notify('待办已更新')
    } else {
      addTask({ ...taskForm, title, done: false })
      notify('已加入排期')
    }
    closeTaskModal()
  }

  const handleDeleteEditing = () => {
    if (!editingTask) return
    deleteTask(editingTask.id)
    closeTaskModal()
    notify('待办已删除', 'info')
  }

  const handleDragStart = (event: DragEvent<HTMLElement>, taskId: string) => {
    event.dataTransfer.effectAllowed = 'move'
    event.dataTransfer.setData('text/plain', taskId)
    setDraggingId(taskId)
  }

  const handleDrop = (event: DragEvent<HTMLElement>, dateKey: string) => {
    event.preventDefault()
    const taskId = event.dataTransfer.getData('text/plain') || draggingId
    setDraggingId(null)
    setDragOverDay(null)
    if (!taskId) return
    const task = state.tasks.find((item) => item.id === taskId)
    if (!task || task.date === dateKey) return
    moveTask(taskId, dateKey)
    notify(`已改期到 ${formatMD(dateKey, true)}`)
  }

  return (
    <div className="page plan-page">
      <PageHeader
        eyebrow="WEEKLY PLANNER"
        title="本周计划"
        actions={
          <>
            <div className="week-switcher">
              <button
                type="button"
                onClick={() => setWeekOffset((value) => value - 1)}
                aria-label="上一周"
              >
                <ChevronLeft size={17} />
              </button>
              <span>
                {weekOffset === 0 ? '本周' : weekOffset === -1 ? '上周' : weekOffset === 1 ? '下周' : '自定义周'}
                <small>{weekRangeLabel(monday)}</small>
              </span>
              <button
                type="button"
                onClick={() => setWeekOffset((value) => value + 1)}
                aria-label="下一周"
              >
                <ChevronRight size={17} />
              </button>
            </div>
            {weekOffset !== 0 ? (
              <button type="button" className="button button-ghost" onClick={() => setWeekOffset(0)}>
                回到本周
              </button>
            ) : null}
            <button type="button" className="button button-primary" onClick={() => openNewTask()}>
              <Plus size={17} />
              新建待办
            </button>
          </>
        }
      />

      <section className="card plan-list-card">
        <div className="plan-list-head">
          <div className="board-title-group">
            <div>
              <span className="section-kicker">WEEK AT A GLANCE</span>
              <h2>{weekTitle}</h2>
            </div>
            <div className="inline-stat-row">
              <span>
                <strong>{weekTasks.length}</strong> 项排期
              </span>
              <span>
                <strong>{doneCount}</strong> 已完成
              </span>
              <span>
                <strong>{todoCount}</strong> 待推进
              </span>
              <span>
                <strong>{completion}%</strong> 完成率
              </span>
            </div>
          </div>
          <div className="plan-head-actions">
            <div className="task-type-legend">
              {TASK_TYPES.map((type) => (
                <span key={type}>
                  <i className={`type-dot type-dot-${type}`} />
                  {type}
                </span>
              ))}
            </div>
            <div className="plan-view-toggle" role="tablist" aria-label="切换显示方式">
              <button
                type="button"
                className={view === 'list' ? 'is-active' : ''}
                onClick={() => setView('list')}
              >
                <List size={15} />
                列表
              </button>
              <button
                type="button"
                className={view === 'board' ? 'is-active' : ''}
                onClick={() => setView('board')}
              >
                <LayoutGrid size={15} />
                看板
              </button>
            </div>
          </div>
        </div>

        {view === 'list' ? (
          <div className="plan-day-list">
          {days.map((day) => (
            <section
              key={day.key}
              data-date={day.key}
              className={`plan-day-group ${day.isToday ? 'is-today' : ''} ${
                focusDate === day.key ? 'is-focused' : ''
              }`}
            >
              <div className="plan-day-label">
                <span>{day.weekday}</span>
                <strong>{day.date.getDate()}</strong>
                <small>{day.date.getMonth() + 1}月</small>
                {day.isToday ? <em>今天</em> : null}
                <button
                  type="button"
                  className="day-add-mini"
                  onClick={() => openNewTask(day.key)}
                  aria-label={`为 ${day.weekday} 添加待办`}
                >
                  <Plus size={14} />
                </button>
              </div>
              <div className="plan-day-rows">
                {day.tasks.length ? (
                  day.tasks.map((task) => (
                    <div
                      key={task.id}
                      className={`plan-list-row ${task.done ? 'is-done' : ''}`}
                      onClick={() => openEditTask(task)}
                    >
                      <button
                        type="button"
                        className="task-check"
                        onClick={(event) => {
                          event.stopPropagation()
                          toggleTask(task.id)
                          if (!task.done) notify('完成一项，继续稳稳推进')
                        }}
                        aria-label={task.done ? '标记为未完成' : '标记为完成'}
                      >
                        {task.done ? <Check size={13} /> : <Circle size={14} />}
                      </button>
                      <span className="plan-row-time">{task.time}</span>
                      <span className={`content-type-badge content-type-${task.type}`}>
                        {task.type}
                      </span>
                      <span className="plan-row-title">{task.title}</span>
                      <ChevronRight size={16} className="plan-row-arrow" />
                    </div>
                  ))
                ) : (
                  <div className="plan-day-empty">这一天暂无安排</div>
                )}
              </div>
            </section>
          ))}
          </div>
        ) : (
          <div className="week-board plan-board">
            {days.map((day) => (
              <div
                key={day.key}
                data-date={day.key}
                className={`day-column ${day.isToday ? 'is-today' : ''} ${
                  dragOverDay === day.key ? 'is-drag-over' : ''
                } ${focusDate === day.key ? 'is-focused' : ''}`}
                onDragOver={(event) => {
                  event.preventDefault()
                  event.dataTransfer.dropEffect = 'move'
                  setDragOverDay(day.key)
                }}
                onDragLeave={(event) => {
                  if (!event.currentTarget.contains(event.relatedTarget as Node)) {
                    setDragOverDay((current) => (current === day.key ? null : current))
                  }
                }}
                onDrop={(event) => handleDrop(event, day.key)}
              >
                <div className="day-head">
                  <div>
                    <span className="day-weekday">{day.weekday}</span>
                    <strong>{day.date.getDate()}</strong>
                    <small>{day.date.getMonth() + 1}月</small>
                  </div>
                  {day.isToday ? <em>今天</em> : <span className="day-count">{day.tasks.length}</span>}
                </div>
                <div className="day-tasks">
                  {day.tasks.map((task) => (
                    <article
                      key={task.id}
                      className={`plan-task type-border-${task.type} ${
                        task.done ? 'is-done' : ''
                      } ${draggingId === task.id ? 'is-dragging' : ''}`}
                      draggable
                      onDragStart={(event) => handleDragStart(event, task.id)}
                      onDragEnd={() => {
                        setDraggingId(null)
                        setDragOverDay(null)
                      }}
                      onClick={() => openEditTask(task)}
                    >
                      <div className="plan-task-top">
                        <button
                          type="button"
                          className="task-check"
                          onClick={(event) => {
                            event.stopPropagation()
                            toggleTask(task.id)
                            if (!task.done) notify('完成一项，继续稳稳推进')
                          }}
                          aria-label={task.done ? '标记为未完成' : '标记为完成'}
                        >
                          {task.done ? <Check size={13} /> : <Circle size={14} />}
                        </button>
                        <span className="plan-task-time">{task.time}</span>
                        <span className={`content-type-badge content-type-${task.type}`}>
                          {task.type}
                        </span>
                      </div>
                      <p>{task.title}</p>
                      <div className="plan-task-bottom">
                        <span>{task.done ? '已完成' : '待推进'}</span>
                        <GripVertical size={14} />
                      </div>
                    </article>
                  ))}
                  {!day.tasks.length ? (
                    <div className="day-empty">
                      <span>留白</span>
                      <small>暂无安排</small>
                    </div>
                  ) : null}
                  <button
                    type="button"
                    className="day-add-button"
                    onClick={() => openNewTask(day.key)}
                    aria-label={`为 ${day.weekday} 添加待办`}
                  >
                    <Plus size={14} />
                    添加
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <Modal
        open={taskModalOpen}
        onClose={closeTaskModal}
        title={editingTask ? '编辑待办' : '新建待办'}
        eyebrow={editingTask ? 'EDIT TASK' : 'NEW TASK'}
        footer={
          <>
            {editingTask ? (
              <button type="button" className="button button-danger-ghost" onClick={handleDeleteEditing}>
                <Trash2 size={15} />
                删除待办
              </button>
            ) : (
              <span />
            )}
            <div className="footer-actions">
              <button type="button" className="button button-ghost" onClick={closeTaskModal}>
                取消
              </button>
              <button type="submit" form="task-form" className="button button-primary">
                {editingTask ? '保存修改' : '加入排期'}
              </button>
            </div>
          </>
        }
      >
        <form id="task-form" className="form-stack" onSubmit={submitTask}>
          <Field label="待办内容">
            <textarea
              rows={3}
              value={taskForm.title}
              onChange={(event) => setTaskForm({ ...taskForm, title: event.target.value })}
              autoFocus
            />
          </Field>
          <div className="form-grid form-grid-3">
            <Field label="日期">
              <input
                type="date"
                value={taskForm.date}
                onChange={(event) => setTaskForm({ ...taskForm, date: event.target.value })}
              />
            </Field>
            <Field label="时间">
              <input
                type="time"
                value={taskForm.time}
                onChange={(event) => setTaskForm({ ...taskForm, time: event.target.value })}
              />
            </Field>
            <Field group label="内容类型">
              <Select
                ariaLabel="内容类型"
                value={taskForm.type}
                onChange={(type) => setTaskForm({ ...taskForm, type })}
                options={TASK_TYPES.map((type) => ({ value: type, label: type }))}
              />
            </Field>
          </div>
        </form>
      </Modal>
    </div>
  )
}
