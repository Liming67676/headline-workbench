import { useId, useMemo, useState, type PointerEvent } from 'react'
import type { TrendPoint } from '../utils/metrics'

interface TrendChartProps {
  data: TrendPoint[]
  formatValue: (value: number) => string
  color?: string
  height?: number
  compact?: boolean
}

const VIEW_WIDTH = 640

function smoothPath(points: { x: number; y: number }[]) {
  if (!points.length) return ''
  if (points.length === 1) return `M ${points[0].x} ${points[0].y}`
  let path = `M ${points[0].x} ${points[0].y}`
  for (let index = 0; index < points.length - 1; index += 1) {
    const current = points[index]
    const next = points[index + 1]
    const previous = points[index - 1] ?? current
    const afterNext = points[index + 2] ?? next
    const control1X = current.x + (next.x - previous.x) / 6
    const control1Y = current.y + (next.y - previous.y) / 6
    const control2X = next.x - (afterNext.x - current.x) / 6
    const control2Y = next.y - (afterNext.y - current.y) / 6
    path += ` C ${control1X} ${control1Y}, ${control2X} ${control2Y}, ${next.x} ${next.y}`
  }
  return path
}

function niceCeiling(value: number) {
  if (value <= 0) return 10
  const exponent = Math.floor(Math.log10(value))
  const magnitude = 10 ** exponent
  const normalized = value / magnitude
  const nice = normalized <= 1 ? 1 : normalized <= 2 ? 2 : normalized <= 5 ? 5 : 10
  return nice * magnitude
}

export function TrendChart({
  data,
  formatValue,
  color = '#2563eb',
  height = 228,
  compact = false,
}: TrendChartProps) {
  const gradientId = useId().replace(/:/g, '')
  const [activeIndex, setActiveIndex] = useState<number | null>(null)
  const padding = compact
    ? { top: 18, right: 12, bottom: 26, left: 44 }
    : { top: 24, right: 20, bottom: 34, left: 54 }
  const maxValue = niceCeiling(Math.max(...data.map((point) => point.value), 1) * 1.12)

  const points = useMemo(
    () =>
      data.map((point, index) => {
        const innerWidth = VIEW_WIDTH - padding.left - padding.right
        const innerHeight = height - padding.top - padding.bottom
        const x = padding.left + (index / Math.max(1, data.length - 1)) * innerWidth
        const y = padding.top + (1 - point.value / maxValue) * innerHeight
        const previous = data[index - 1]
        return {
          ...point,
          x,
          y,
          previous,
        }
      }),
    [data, height, maxValue, padding.bottom, padding.left, padding.right, padding.top],
  )

  const linePath = smoothPath(points)
  const areaPath = points.length
    ? `${linePath} L ${points[points.length - 1].x} ${height - padding.bottom} L ${points[0].x} ${
        height - padding.bottom
      } Z`
    : ''
  const gridLines = [0, 0.25, 0.5, 0.75, 1]
  const activePoint = activeIndex === null ? null : points[activeIndex]

  const handlePointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const rect = event.currentTarget.getBoundingClientRect()
    const ratio = (event.clientX - rect.left) / rect.width
    const innerRatio = (ratio * VIEW_WIDTH - padding.left) / (VIEW_WIDTH - padding.left - padding.right)
    const nextIndex = Math.round(innerRatio * (data.length - 1))
    setActiveIndex(Math.max(0, Math.min(data.length - 1, nextIndex)))
  }

  return (
    <div
      className={`trend-chart ${compact ? 'is-compact' : ''}`}
      onPointerMove={handlePointerMove}
      onPointerLeave={() => setActiveIndex(null)}
      onPointerDown={handlePointerMove}
    >
      <svg viewBox={`0 0 ${VIEW_WIDTH} ${height}`} role="img" aria-label="趋势折线图">
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={color} stopOpacity="0.22" />
            <stop offset="100%" stopColor={color} stopOpacity="0" />
          </linearGradient>
        </defs>
        {gridLines.map((ratio) => {
          const y = padding.top + ratio * (height - padding.top - padding.bottom)
          const labelValue = maxValue * (1 - ratio)
          return (
            <g key={ratio}>
              <line
                x1={padding.left}
                x2={VIEW_WIDTH - padding.right}
                y1={y}
                y2={y}
                stroke="rgba(23,33,29,.08)"
                strokeDasharray={ratio === 1 ? undefined : '4 6'}
              />
              <text
                x={padding.left - 10}
                y={y + 4}
                textAnchor="end"
                fill="#9ca3af"
                fontSize={compact ? 11 : 12}
              >
                {formatValue(labelValue)}
              </text>
            </g>
          )
        })}
        {areaPath ? <path d={areaPath} fill={`url(#${gradientId})`} /> : null}
        {activePoint ? (
          <line
            x1={activePoint.x}
            x2={activePoint.x}
            y1={padding.top}
            y2={height - padding.bottom}
            stroke="rgba(23,33,29,.22)"
            strokeDasharray="4 4"
          />
        ) : null}
        {linePath ? (
          <path
            d={linePath}
            fill="none"
            stroke={color}
            strokeWidth={compact ? 2.6 : 3}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        ) : null}
        {points.map((point, index) => {
          const isActive = activeIndex === index
          return (
            <g key={`${point.label}-${index}`}>
              {(isActive || index === points.length - 1) && (
                <circle
                  cx={point.x}
                  cy={point.y}
                  r={isActive ? 8 : 6}
                  fill={color}
                  opacity={isActive ? 0.18 : 0.12}
                />
              )}
              <circle
                cx={point.x}
                cy={point.y}
                r={isActive ? 4.6 : 3.4}
                fill="#ffffff"
                stroke={color}
                strokeWidth={2.4}
              />
              <text
                x={point.x}
                y={height - 10}
                textAnchor="middle"
                fill={isActive ? '#111827' : '#9ca3af'}
                fontSize={compact ? 11 : 12}
                fontWeight={isActive ? 600 : 400}
              >
                {point.label}
              </text>
            </g>
          )
        })}
        <text x={VIEW_WIDTH - padding.right} y={padding.top - 8} textAnchor="end" fill="#9ca3af" fontSize="10">
          单位：{formatValue(maxValue).includes('w') ? '万' : '次'}
        </text>
      </svg>
      {activePoint ? (
        <div
          className="chart-tooltip"
          style={{
            left: `${(activePoint.x / VIEW_WIDTH) * 100}%`,
            top: `${(activePoint.y / height) * 100}%`,
          }}
        >
          <small>{activePoint.label} 当周</small>
          <strong>{formatValue(activePoint.value)}</strong>
          <span>
            {activePoint.articles} 篇内容
            {activePoint.previous && activePoint.previous.value > 0
              ? ` · ${
                  activePoint.value >= activePoint.previous.value ? '↑' : '↓'
                } ${Math.abs(
                  ((activePoint.value - activePoint.previous.value) / activePoint.previous.value) * 100,
                ).toFixed(0)}%`
              : ''}
          </span>
        </div>
      ) : null}
    </div>
  )
}

interface MiniBarsProps {
  values: number[]
  color?: string
}

export function MiniBars({ values, color = 'var(--jade)' }: MiniBarsProps) {
  const max = Math.max(...values, 1)
  return (
    <div className="mini-bars" aria-hidden="true">
      {values.map((value, index) => (
        <span
          key={index}
          style={{
            height: `${Math.max(12, (value / max) * 100)}%`,
            background: index === values.length - 1 ? color : undefined,
          }}
        />
      ))}
    </div>
  )
}
