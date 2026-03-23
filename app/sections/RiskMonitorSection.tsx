'use client'

import React, { useState, useMemo, useRef } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { callAIAgent } from '@/lib/aiAgent'
import parseLLMJson from '@/lib/jsonParser'
import AgentResultModal, { type AgentModalState, INITIAL_MODAL_STATE } from './AgentResultModal'
import {
  RiAlertLine, RiLoader4Line, RiShieldCheckLine, RiRefreshLine,
  RiArrowRightLine, RiLineChartLine, RiSearchEyeLine,
  RiBarChartBoxLine, RiFireLine, RiShieldLine, RiBuilding2Line,
  RiPulseLine, RiEyeLine, RiFlagLine, RiArrowUpLine, RiArrowDownLine,
  RiSubtractLine
} from 'react-icons/ri'

const RISK_AGENT_ID = '69b86981b21591dc4b8e6557'

interface RiskMonitorProps {
  riskData: any
  loading: boolean
  onCompanyClick: (company: any) => void
  portfolioCompanies: any[]
}

// ── Rating utility maps ──

const SP_RATING_ORDER: Record<string, number> = {
  'AAA': 1, 'AA+': 2, 'AA': 3, 'AA-': 4,
  'A+': 5, 'A': 6, 'A-': 7,
  'BBB+': 8, 'BBB': 9, 'BBB-': 10,
  'BB+': 11, 'BB': 12, 'BB-': 13,
  'B+': 14, 'B': 15, 'B-': 16,
  'CCC+': 17, 'CCC': 18, 'CCC-': 19,
  'CC': 20, 'C': 21, 'D': 22,
}

const SP_LABELS = ['AAA', 'AA+', 'AA', 'AA-', 'A+', 'A', 'A-', 'BBB+', 'BBB', 'BBB-', 'BB+', 'BB', 'BB-', 'B+', 'B', 'B-']

// Investment grade boundary index in SP_LABELS (BBB- is last IG)
const IG_BOUNDARY_INDEX = 9

function ratingRiskScore(rating: string | null | undefined): number {
  if (!rating || rating === 'NR') return 50
  const idx = SP_RATING_ORDER[rating]
  if (idx == null) return 50
  return Math.min(100, Math.round((idx / 22) * 100))
}

function signalTypeScore(st: string | null | undefined): number {
  const s = (st ?? '').toLowerCase()
  if (s === 'critical') return 100
  if (s === 'watch') return 70
  if (s === 'active') return 30
  if (s === 'opportunity') return 10
  return 40
}

function outlookScore(outlook: string | null | undefined): number {
  const o = (outlook ?? '').toLowerCase()
  if (o === 'negative') return 90
  if (o === 'stable') return 30
  if (o === 'positive') return 10
  return 40
}

function leverageScore(ratio: number | null | undefined): number {
  if (ratio == null) return 30
  if (ratio > 5) return 100
  if (ratio > 3) return 75
  if (ratio > 2) return 50
  return 20
}

// ── Color utilities for heatmap ──

function riskColor(score: number): { bg: string; text: string } {
  if (score >= 75) return { bg: 'bg-red-500 dark:bg-red-600', text: 'text-white' }
  if (score >= 50) return { bg: 'bg-amber-400 dark:bg-amber-500', text: 'text-amber-950 dark:text-amber-950' }
  return { bg: 'bg-emerald-500 dark:bg-emerald-600', text: 'text-white' }
}

function riskLabel(score: number): string {
  if (score >= 75) return 'High'
  if (score >= 50) return 'Med'
  return 'Low'
}

// ── Synthetic trend data ──

const RISK_TREND_DATA = [
  { month: 'Oct', score: 42 },
  { month: 'Nov', score: 45 },
  { month: 'Dec', score: 48 },
  { month: 'Jan', score: 52 },
  { month: 'Feb', score: 49 },
  { month: 'Mar', score: 55 },
]

// ── Agent response parser (same as original) ──

function parseAgentResponse(result: any) {
  if (!result) return null
  let d = result?.response?.result ?? result?.result ?? result?.response
  if (!d && result?.success === false) return null
  if (result?.signals || result?.risk_alerts || result?.sector_trends) d = result
  if (!d) return null
  if (typeof d === 'string') {
    try { d = JSON.parse(d) } catch {
      const p = parseLLMJson(d)
      if (p && typeof p === 'object') d = p; else return null
    }
  }
  if (d?.result && typeof d.result === 'object' && !Array.isArray(d.result)) d = d.result
  if (d?.response?.result && typeof d.response.result === 'object') d = d.response.result
  if (d?.text && typeof d.text === 'string') {
    try {
      const tp = JSON.parse(d.text)
      if (tp && typeof tp === 'object') d = tp
    } catch {
      const p = parseLLMJson(d.text)
      if (p && typeof p === 'object' && (p.signals || p.risk_alerts)) d = p
    }
  }
  if (d?.message && typeof d.message === 'string') {
    try {
      const mp = JSON.parse(d.message)
      if (mp && typeof mp === 'object') d = mp
    } catch {
      const p = parseLLMJson(d.message)
      if (p && typeof p === 'object' && (p.signals || p.risk_alerts)) d = p
    }
  }
  return d
}

// ── InfoTooltip ──

function InfoTooltip({ text }: { text: string }) {
  const [show, setShow] = useState(false)
  return (
    <span className="relative inline-flex ml-1.5" style={{ zIndex: show ? 100 : 20 }}>
      <button
        onMouseEnter={() => setShow(true)}
        onMouseLeave={() => setShow(false)}
        onClick={() => setShow(!show)}
        className="w-4 h-4 rounded-full border border-muted-foreground/30 flex items-center justify-center text-[9px] font-sans text-muted-foreground hover:text-accent hover:border-accent transition-colors flex-shrink-0"
      >
        i
      </button>
      {show && (
        <div className="absolute left-1/2 bottom-full mb-2 w-56 p-2.5 rounded-lg bg-card border border-border shadow-2xl text-[11px] font-sans text-muted-foreground leading-relaxed pointer-events-none" style={{ transform: 'translateX(-50%)', zIndex: 9999 }}>
          {text}
          <div className="absolute left-1/2 -translate-x-1/2 top-full w-2 h-2 bg-card border-r border-b border-border transform rotate-45 -mt-1" />
        </div>
      )}
    </span>
  )
}

// ── SVG Circular Gauge ──

function RiskGauge({ score, size = 160 }: { score: number; size?: number }) {
  const [hoveredGauge, setHoveredGauge] = useState(false)
  const strokeWidth = 12
  const radius = (size - strokeWidth) / 2
  const circumference = 2 * Math.PI * radius
  const sweepAngle = 0.75 // 270 degrees
  const arcLength = circumference * sweepAngle
  const filledLength = arcLength * (score / 100)
  const rotation = 135 // start from bottom-left

  const scoreColor = score >= 70 ? 'text-red-500 dark:text-red-400' : score >= 45 ? 'text-amber-500 dark:text-amber-400' : 'text-emerald-500 dark:text-emerald-400'
  const riskText = score >= 70 ? 'High Risk' : score >= 45 ? 'Moderate' : 'Low Risk'
  const glowColor = score >= 70 ? 'rgba(239,68,68,0.35)' : score >= 45 ? 'rgba(245,158,11,0.35)' : 'rgba(16,185,129,0.35)'

  // Gradient color stops for the gauge arc
  const gradientStart = score >= 70 ? '#f87171' : score >= 45 ? '#fbbf24' : '#34d399'
  const gradientEnd = score >= 70 ? '#dc2626' : score >= 45 ? '#d97706' : '#059669'

  return (
    <div className="flex flex-col items-center">
      <svg
        width={size}
        height={size + 50}
        viewBox={`0 0 ${size} ${size + 50}`}
        className="overflow-visible"
        onMouseEnter={() => setHoveredGauge(true)}
        onMouseLeave={() => setHoveredGauge(false)}
        style={{ cursor: 'pointer' }}
      >
        <defs>
          <filter id="gaugeGlow">
            <feGaussianBlur stdDeviation="4" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
          <linearGradient id="gaugeGradient" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor={gradientStart} />
            <stop offset="100%" stopColor={gradientEnd} />
          </linearGradient>
        </defs>
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          className="stroke-secondary"
          strokeWidth={strokeWidth}
          strokeDasharray={`${arcLength} ${circumference}`}
          strokeDashoffset={0}
          strokeLinecap="round"
          transform={`rotate(${rotation} ${size / 2} ${size / 2})`}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="url(#gaugeGradient)"
          strokeWidth={strokeWidth}
          strokeDasharray={`${filledLength} ${circumference}`}
          strokeDashoffset={0}
          strokeLinecap="round"
          transform={`rotate(${rotation} ${size / 2} ${size / 2})`}
          style={{ transition: 'stroke-dasharray 0.6s ease-in-out, filter 0.2s ease, opacity 0.2s ease' }}
          opacity={hoveredGauge ? 1 : 0.9}
          filter={hoveredGauge ? 'url(#gaugeGlow)' : undefined}
        />
        <text x={size / 2} y={size / 2 - 6} textAnchor="middle" className={`fill-current ${scoreColor} font-serif`} style={{ fontSize: '36px', fontWeight: 700, transition: 'all 0.3s ease' }}>
          {score}
        </text>
        <text x={size / 2} y={size / 2 + 16} textAnchor="middle" className="fill-current text-muted-foreground font-sans" style={{ fontSize: '11px' }}>
          {riskText}
        </text>
        {hoveredGauge && (
          <g>
            <rect
              x={size / 2 - 80}
              y={size + 2}
              width={160}
              height={40}
              rx={6}
              fill="var(--card)"
              stroke="var(--border)"
              strokeWidth={1}
              filter="drop-shadow(0 2px 4px rgba(0,0,0,0.1))"
            />
            <text x={size / 2} y={size + 18} textAnchor="middle" dominantBaseline="middle" className="fill-foreground font-sans" style={{ fontSize: '11px', fontWeight: 600 }}>
              Portfolio Risk: {score}/100
            </text>
            <text x={size / 2} y={size + 33} textAnchor="middle" dominantBaseline="middle" style={{ fontSize: '10px', fill: 'var(--muted-foreground)' }}>
              {riskText} -- {score >= 70 ? 'Immediate attention needed' : score >= 45 ? 'Monitor closely' : 'Healthy range'}
            </text>
          </g>
        )}
      </svg>
    </div>
  )
}

// ── Sub-score progress bar ──

function SubScoreBar({ label, value, icon }: { label: string; value: number; icon: React.ReactNode }) {
  const gradientStart = value >= 70 ? '#f87171' : value >= 45 ? '#fbbf24' : '#34d399'
  const gradientEnd = value >= 70 ? '#ef4444' : value >= 45 ? '#f59e0b' : '#10b981'
  return (
    <div className="flex items-center gap-3 group">
      <div className="flex items-center gap-1.5 min-w-[130px]">
        {icon}
        <span className="text-xs font-sans text-muted-foreground">{label}</span>
      </div>
      <div className="flex-1 h-2.5 bg-secondary rounded-full overflow-hidden">
        <div
          className="h-full rounded-full group-hover:opacity-100 opacity-90"
          style={{
            width: `${value}%`,
            background: `linear-gradient(90deg, ${gradientStart}, ${gradientEnd})`,
            transition: 'width 0.5s ease-in-out, opacity 0.2s ease',
          }}
        />
      </div>
      <span className="text-xs font-mono font-medium text-foreground w-8 text-right">{value}</span>
    </div>
  )
}

// ── SVG Bar Chart for Rating Distribution ──

function RatingDistributionChart({ companies }: { companies: any[] }) {
  const [hoveredBar, setHoveredBar] = useState<number | null>(null)
  const counts: Record<string, number> = {}
  SP_LABELS.forEach(r => { counts[r] = 0 })
  companies.forEach(c => {
    const r = c?.sp_rating
    if (r && counts[r] !== undefined) counts[r]++
  })

  const totalCompanies = companies.length || 1
  const maxCount = Math.max(1, ...Object.values(counts))
  const barWidth = 28
  const gap = 4
  const chartWidth = SP_LABELS.length * (barWidth + gap)
  const chartHeight = 140
  const topPadding = 30
  const bottomPadding = 40
  const barAreaHeight = chartHeight - topPadding - bottomPadding

  return (
    <div className="overflow-x-auto">
      <svg width={chartWidth + 10} height={chartHeight} viewBox={`0 0 ${chartWidth + 10} ${chartHeight}`} className="overflow-visible">
        <defs>
          <linearGradient id="barGradIG" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--accent)" stopOpacity={1} />
            <stop offset="100%" stopColor="var(--accent)" stopOpacity={0.5} />
          </linearGradient>
          <linearGradient id="barGradHY" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#f87171" stopOpacity={1} />
            <stop offset="100%" stopColor="#f87171" stopOpacity={0.5} />
          </linearGradient>
        </defs>
        {/* IG/HY boundary line */}
        {(() => {
          const bx = (IG_BOUNDARY_INDEX + 1) * (barWidth + gap) - gap / 2 + 5
          return (
            <>
              <line x1={bx} y1={topPadding - 4} x2={bx} y2={chartHeight - bottomPadding + 4} className="stroke-red-400 dark:stroke-red-500" strokeWidth={1.5} strokeDasharray="4 2" />
              <text x={bx - 4} y={topPadding - 8} textAnchor="end" className="fill-current text-emerald-600 dark:text-emerald-400 font-sans" style={{ fontSize: '8px' }}>IG</text>
              <text x={bx + 4} y={topPadding - 8} textAnchor="start" className="fill-current text-red-500 dark:text-red-400 font-sans" style={{ fontSize: '8px' }}>HY</text>
            </>
          )
        })()}
        {SP_LABELS.map((rating, i) => {
          const count = counts[rating] ?? 0
          const barH = count > 0 ? Math.max(4, (count / maxCount) * barAreaHeight) : 0
          const x = i * (barWidth + gap) + 5
          const y = chartHeight - bottomPadding - barH
          const isIG = i <= IG_BOUNDARY_INDEX
          const barFill = isIG ? 'url(#barGradIG)' : 'url(#barGradHY)'
          const isHovered = hoveredBar === i
          const dimmed = hoveredBar !== null && !isHovered
          const barOpacity = isHovered ? 1.0 : dimmed ? 0.4 : (count > 0 ? 0.85 : 0.15)
          const pct = Math.round((count / totalCompanies) * 100)
          const tooltipText = `${rating}: ${count} companies (${pct}%)`
          const tooltipWidth = tooltipText.length * 6.2 + 16
          const tooltipHeight = 26
          const tooltipX = x + barWidth / 2
          const tooltipY = y

          return (
            <g key={rating}>
              <rect
                x={x}
                y={isHovered ? y - 2 : y}
                width={barWidth}
                height={isHovered ? barH + 2 : barH}
                rx={5}
                fill={barFill}
                opacity={barOpacity}
                onMouseEnter={() => setHoveredBar(i)}
                onMouseLeave={() => setHoveredBar(null)}
                style={{
                  cursor: 'pointer',
                  transition: 'all 0.2s ease',
                  transformOrigin: `${x + barWidth / 2}px ${chartHeight - bottomPadding}px`,
                  transform: isHovered ? 'scaleY(1.05)' : 'scaleY(1)',
                }}
              />
              {count > 0 && !isHovered && (
                <text x={x + barWidth / 2} y={y - 4} textAnchor="middle" className="fill-current text-foreground font-mono" style={{ fontSize: '9px', fontWeight: 600, pointerEvents: 'none' }}>{count}</text>
              )}
              <text x={x + barWidth / 2} y={chartHeight - bottomPadding + 14} textAnchor="middle" className="fill-current text-muted-foreground font-sans" style={{ fontSize: '8px', pointerEvents: 'none' }} transform={`rotate(-45 ${x + barWidth / 2} ${chartHeight - bottomPadding + 14})`}>
                {rating}
              </text>
              {isHovered && count > 0 && (
                <g style={{ pointerEvents: 'none' }}>
                  <rect
                    x={tooltipX - tooltipWidth / 2}
                    y={tooltipY - tooltipHeight - 8}
                    width={tooltipWidth}
                    height={tooltipHeight}
                    rx={8}
                    fill="var(--card)"
                    stroke="var(--border)"
                    strokeWidth={1}
                    filter="drop-shadow(0 4px 12px rgba(0,0,0,0.12))"
                  />
                  <text x={tooltipX} y={tooltipY - tooltipHeight / 2 - 8} textAnchor="middle" dominantBaseline="middle" className="fill-foreground font-sans" style={{ fontSize: '11px', fontWeight: 600 }}>
                    {tooltipText}
                  </text>
                </g>
              )}
            </g>
          )
        })}
      </svg>
    </div>
  )
}

// ── SVG Line Chart for Risk Trends ──

function RiskTrendChart() {
  const [hoveredPoint, setHoveredPoint] = useState<number | null>(null)
  const width = 280
  const height = 120
  const padding = { top: 10, right: 10, bottom: 24, left: 30 }
  const plotW = width - padding.left - padding.right
  const plotH = height - padding.top - padding.bottom

  const minVal = Math.min(...RISK_TREND_DATA.map(d => d.score)) - 5
  const maxVal = Math.max(...RISK_TREND_DATA.map(d => d.score)) + 5

  const points = RISK_TREND_DATA.map((d, i) => {
    const x = padding.left + (i / (RISK_TREND_DATA.length - 1)) * plotW
    const y = padding.top + plotH - ((d.score - minVal) / (maxVal - minVal)) * plotH
    return { x, y, ...d }
  })

  const linePath = points.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ')
  const areaPath = linePath + ` L ${points[points.length - 1].x} ${padding.top + plotH} L ${points[0].x} ${padding.top + plotH} Z`

  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} className="overflow-visible">
      <defs>
        <linearGradient id="trendGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" className="text-accent" stopColor="currentColor" stopOpacity={0.2} />
          <stop offset="100%" className="text-accent" stopColor="currentColor" stopOpacity={0.02} />
        </linearGradient>
      </defs>
      {/* Y-axis grid */}
      {[0, 0.25, 0.5, 0.75, 1].map((frac, i) => {
        const y = padding.top + plotH * (1 - frac)
        const val = Math.round(minVal + (maxVal - minVal) * frac)
        return (
          <g key={i}>
            <line x1={padding.left} y1={y} x2={width - padding.right} y2={y} className="stroke-border" strokeWidth={0.5} />
            <text x={padding.left - 4} y={y + 3} textAnchor="end" className="fill-current text-muted-foreground font-mono" style={{ fontSize: '8px' }}>{val}</text>
          </g>
        )
      })}
      {/* Area fill */}
      <path d={areaPath} fill="url(#trendGrad)" />
      {/* Line */}
      <path d={linePath} fill="none" className="stroke-accent" strokeWidth={2} strokeLinejoin="round" />
      {/* Hover crosshairs (rendered behind points) */}
      {hoveredPoint !== null && points[hoveredPoint] && (
        <g style={{ pointerEvents: 'none' }}>
          {/* Vertical crosshair */}
          <line
            x1={points[hoveredPoint].x}
            y1={points[hoveredPoint].y}
            x2={points[hoveredPoint].x}
            y2={padding.top + plotH}
            stroke="var(--border)"
            strokeWidth={1}
            strokeDasharray="3 2"
          />
          {/* Horizontal reference line */}
          <line
            x1={padding.left}
            y1={points[hoveredPoint].y}
            x2={width - padding.right}
            y2={points[hoveredPoint].y}
            stroke="var(--accent)"
            strokeWidth={0.75}
            strokeDasharray="4 3"
            opacity={0.5}
          />
        </g>
      )}
      {/* Data points */}
      {points.map((p, i) => {
        const isHovered = hoveredPoint === i
        const dimmed = hoveredPoint !== null && !isHovered
        const tooltipText = `${p.month}: Score ${p.score}`
        const tooltipWidth = tooltipText.length * 6.5 + 16
        const tooltipHeight = 26
        return (
          <g key={i}>
            <circle
              cx={p.x}
              cy={p.y}
              r={isHovered ? 6 : 3}
              className="fill-accent"
              opacity={dimmed ? 0.4 : 1}
              style={{ cursor: 'pointer', transition: 'all 0.2s ease' }}
              onMouseEnter={() => setHoveredPoint(i)}
              onMouseLeave={() => setHoveredPoint(null)}
            />
            {!isHovered && (
              <circle cx={p.x} cy={p.y} r={5} className="fill-accent" opacity={dimmed ? 0.08 : 0.2} style={{ pointerEvents: 'none' }} />
            )}
            {isHovered && (
              <circle cx={p.x} cy={p.y} r={10} className="fill-accent" opacity={0.15} style={{ pointerEvents: 'none' }} />
            )}
            <text x={p.x} y={height - 4} textAnchor="middle" className="fill-current text-muted-foreground font-sans" style={{ fontSize: '9px', pointerEvents: 'none' }}>{p.month}</text>
            {isHovered && (
              <g style={{ pointerEvents: 'none' }}>
                <rect
                  x={p.x - tooltipWidth / 2}
                  y={p.y - tooltipHeight - 12}
                  width={tooltipWidth}
                  height={tooltipHeight}
                  rx={6}
                  fill="var(--card)"
                  stroke="var(--border)"
                  strokeWidth={1}
                  filter="drop-shadow(0 2px 4px rgba(0,0,0,0.1))"
                />
                <text x={p.x} y={p.y - tooltipHeight / 2 - 12} textAnchor="middle" dominantBaseline="middle" className="fill-foreground font-sans" style={{ fontSize: '11px', fontWeight: 600 }}>
                  {tooltipText}
                </text>
              </g>
            )}
          </g>
        )
      })}
    </svg>
  )
}

// ── Sector Risk Horizontal Bar Chart ──

function SectorRiskChart({ companies }: { companies: any[] }) {
  const [hoveredSector, setHoveredSector] = useState<number | null>(null)
  const sectorWallet: Record<string, number> = {}
  companies.forEach(c => {
    const sector = c?.sector ?? 'Other'
    const wallet = c?.wallet_estimate_gbp_m ?? 0
    const st = (c?.signal_type ?? '').toLowerCase()
    const ol = (c?.rating_outlook ?? '').toLowerCase()
    if (st === 'critical' || st === 'watch' || ol === 'negative' || (c?.leverage_ratio ?? 0) > 3) {
      sectorWallet[sector] = (sectorWallet[sector] ?? 0) + wallet
    }
  })

  const entries = Object.entries(sectorWallet).sort((a, b) => b[1] - a[1])
  if (entries.length === 0) return <p className="text-xs font-sans text-muted-foreground">No sector risk data available.</p>

  const maxVal = Math.max(1, ...entries.map(e => e[1]))
  const barHeight = 18
  const gap = 6
  const labelWidth = 120
  const chartWidth = 300
  const totalHeight = entries.length * (barHeight + gap)

  return (
    <svg width={chartWidth + labelWidth + 50} height={totalHeight} viewBox={`0 0 ${chartWidth + labelWidth + 50} ${totalHeight}`} className="overflow-visible">
      {entries.map(([sector, wallet], i) => {
        const y = i * (barHeight + gap)
        const barW = Math.max(4, (wallet / maxVal) * chartWidth)
        const isHovered = hoveredSector === i
        const dimmed = hoveredSector !== null && !isHovered
        const barOpacity = isHovered ? 1.0 : dimmed ? 0.4 : 0.75
        const tooltipText = `${sector}: \u00A3${wallet.toFixed(0)}M at risk`
        const tooltipWidth = tooltipText.length * 6 + 16
        const tooltipHeight = 26
        const tooltipX = labelWidth + barW / 2
        const tooltipY = y
        return (
          <g key={sector}>
            <text x={labelWidth - 6} y={y + barHeight / 2 + 3} textAnchor="end" className="fill-current text-foreground font-sans" style={{ fontSize: '10px', pointerEvents: 'none' }}>
              {sector.length > 18 ? sector.slice(0, 18) + '...' : sector}
            </text>
            <rect
              x={labelWidth}
              y={isHovered ? y - 1 : y}
              width={barW}
              height={isHovered ? barHeight + 2 : barHeight}
              rx={3}
              className="fill-accent"
              opacity={barOpacity}
              onMouseEnter={() => setHoveredSector(i)}
              onMouseLeave={() => setHoveredSector(null)}
              style={{ cursor: 'pointer', transition: 'all 0.2s ease' }}
            />
            <text x={labelWidth + barW + 6} y={y + barHeight / 2 + 3} textAnchor="start" className="fill-current text-muted-foreground font-mono" style={{ fontSize: '9px', pointerEvents: 'none' }}>
              {wallet.toFixed(0)}M
            </text>
            {isHovered && (
              <g style={{ pointerEvents: 'none' }}>
                <rect
                  x={tooltipX - tooltipWidth / 2}
                  y={tooltipY - tooltipHeight - 6}
                  width={tooltipWidth}
                  height={tooltipHeight}
                  rx={6}
                  fill="var(--card)"
                  stroke="var(--border)"
                  strokeWidth={1}
                  filter="drop-shadow(0 2px 4px rgba(0,0,0,0.1))"
                />
                <text x={tooltipX} y={tooltipY - tooltipHeight / 2 - 6} textAnchor="middle" dominantBaseline="middle" className="fill-foreground font-sans" style={{ fontSize: '11px', fontWeight: 600 }}>
                  {tooltipText}
                </text>
              </g>
            )}
          </g>
        )
      })}
    </svg>
  )
}


export default function RiskMonitorSection({ riskData, loading, onCompanyClick, portfolioCompanies }: RiskMonitorProps) {
  const [deepLoading, setDeepLoading] = useState(false)
  const [deepData, setDeepData] = useState<any>(null)
  const [modalState, setModalState] = useState<AgentModalState>(INITIAL_MODAL_STATE)
  const [hoveredRiskBucket, setHoveredRiskBucket] = useState<number | null>(null)
  const [hoveredWalletBar, setHoveredWalletBar] = useState<number | null>(null)
  const hasAutoLoaded = useRef(false)

  const companies = Array.isArray(portfolioCompanies) ? portfolioCompanies : []

  // ── All useMemo hooks ABOVE any early return ──

  const portfolioRiskScore = useMemo(() => {
    if (companies.length === 0) return 0
    let total = 0
    companies.forEach(c => {
      const creditScore = ratingRiskScore(c?.sp_rating)
      const sigScore = signalTypeScore(c?.signal_type)
      const olScore = outlookScore(c?.rating_outlook)
      const levScore = leverageScore(c?.leverage_ratio)
      total += (creditScore * 0.35 + sigScore * 0.25 + olScore * 0.2 + levScore * 0.2)
    })
    return Math.round(total / companies.length)
  }, [companies])

  const subScores = useMemo(() => {
    if (companies.length === 0) return { credit: 0, market: 0, concentration: 0, operational: 0 }
    let creditSum = 0
    let marketSum = 0
    let operationalSum = 0
    companies.forEach(c => {
      creditSum += ratingRiskScore(c?.sp_rating)
      marketSum += (signalTypeScore(c?.signal_type) * 0.5 + outlookScore(c?.rating_outlook) * 0.5)
      operationalSum += leverageScore(c?.leverage_ratio)
    })
    const creditAvg = Math.round(creditSum / companies.length)
    const marketAvg = Math.round(marketSum / companies.length)
    const opAvg = Math.round(operationalSum / companies.length)
    // Concentration: check sector concentration (Herfindahl-like)
    const sectorCounts: Record<string, number> = {}
    companies.forEach(c => {
      const s = c?.sector ?? 'Other'
      sectorCounts[s] = (sectorCounts[s] ?? 0) + 1
    })
    const shares = Object.values(sectorCounts).map(n => n / companies.length)
    const hhi = shares.reduce((sum, s) => sum + s * s, 0)
    const concScore = Math.round(hhi * 100)

    return { credit: creditAvg, market: marketAvg, concentration: concScore, operational: opAvg }
  }, [companies])

  const ratingDistribution = useMemo(() => {
    const counts: Record<string, number> = {}
    SP_LABELS.forEach(r => { counts[r] = 0 })
    companies.forEach(c => {
      const r = c?.sp_rating
      if (r && counts[r] !== undefined) counts[r]++
    })
    return counts
  }, [companies])

  const heatmapCompanies = useMemo(() => {
    const scored = companies.map(c => {
      const creditScore = ratingRiskScore(c?.sp_rating)
      const levScore = leverageScore(c?.leverage_ratio)
      const olScore = outlookScore(c?.rating_outlook)
      const sigScore = signalTypeScore(c?.signal_type)
      const total = creditScore * 0.3 + levScore * 0.25 + olScore * 0.2 + sigScore * 0.25
      return { ...c, _creditScore: creditScore, _levScore: levScore, _olScore: olScore, _sigScore: sigScore, _totalScore: total }
    })
    scored.sort((a, b) => b._totalScore - a._totalScore)
    return scored.slice(0, 12)
  }, [companies])

  const watchListCompanies = useMemo(() => {
    return companies.filter(c => {
      const st = (c?.signal_type ?? '').toLowerCase()
      const ol = (c?.rating_outlook ?? '').toLowerCase()
      return st === 'critical' || st === 'watch' || ol === 'negative'
    })
  }, [companies])

  // ── Agent calls ──

  const runAction = async (company: any, type: string) => {
    setModalState({ open: true, companyName: company?.name ?? '', actionType: type, loading: true, result: null })
    const cRisks = Array.isArray(company?.risks) ? company.risks : []
    const cProducts = Array.isArray(company?.existing_products_likely) ? company.existing_products_likely : []
    const prompts: Record<string, string> = {
      deep_risk: `Provide a deep risk analysis for "${company?.name ?? ''}". Current signal: ${company?.signal_type ?? 'unknown'}. Rating: ${company?.sp_rating ?? 'NR'} (${company?.rating_outlook ?? 'N/A'}). Leverage: ${company?.leverage_ratio ?? 'N/A'}x. Known risks: ${cRisks.join(', ') || 'none listed'}. Provide specific risk mitigation actions and early warning indicators to monitor.`,
      hedge_strategy: `Suggest hedging and risk mitigation strategies for "${company?.name ?? ''}". They currently have: ${cProducts.join(', ') || 'no products listed'}. Their key risks are: ${cRisks.join(', ') || 'none listed'}. What additional products or strategies should the RM propose?`,
    }
    try {
      const result = await callAIAgent(prompts[type] || '', RISK_AGENT_ID)
      const rawResult = result?.response?.result
      let text: string
      if (typeof rawResult === 'string') {
        text = rawResult
      } else if (rawResult && typeof rawResult === 'object') {
        text = JSON.stringify(rawResult)
      } else {
        text = result?.response?.message ?? 'No response received.'
      }
      setModalState(prev => ({ ...prev, loading: false, result: text }))
    } catch {
      setModalState(prev => ({ ...prev, loading: false, result: 'Error generating analysis. Please try again.' }))
    }
  }

  const closeModal = () => setModalState(INITIAL_MODAL_STATE)

  const handleDeepAnalysis = async () => {
    setDeepLoading(true)
    try {
      const result = await callAIAgent(
        `Identify ALL risk signals and growth opportunities for our 30 portfolio companies. Provide: type (risk/opportunity), severity, company, sector, description, source, confidence, recommended_action, timestamp. Also provide sector_trends.`,
        RISK_AGENT_ID
      )
      const parsed = parseAgentResponse(result)
      if (parsed) setDeepData(parsed)
    } catch { /* silently fail */ }
    setDeepLoading(false)
  }

  // ── Loading state ──

  if (loading) {
    return (
      <div className="space-y-4">
        {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-32 w-full" />)}
      </div>
    )
  }

  // ── Heatmap dimensions ──
  const heatmapDimensions = ['Credit', 'Leverage', 'Outlook', 'Signal']

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-serif text-base font-medium text-foreground">Risk Profile</h2>
          <p className="text-sm font-sans text-muted-foreground">
            {deepLoading ? 'Running deep risk analysis across knowledge base...' : 'Portfolio risk scoring, heatmap, and watch list'}
          </p>
        </div>
        <Button onClick={handleDeepAnalysis} disabled={deepLoading} variant="outline" className="font-sans text-sm border-accent text-accent hover:bg-accent/10">
          {deepLoading ? <><RiLoader4Line className="w-4 h-4 mr-2 animate-spin" />Analyzing...</> : <><RiRefreshLine className="w-4 h-4 mr-2" />Deep Analysis</>}
        </Button>
      </div>

      {/* Agentic insight banner */}
      <div className="flex items-center gap-2 px-3 py-2.5 rounded-lg bg-accent/5 border border-accent/15">
        <span className="w-1.5 h-1.5 rounded-full bg-accent animate-pulse flex-shrink-0" />
        <span className="text-[11px] font-sans text-foreground">
          <span className="font-medium text-accent">Risk Monitor</span>
          {' '}monitoring {companies.length} positions -- Portfolio risk score:{' '}
          <span className={`font-mono font-semibold ${portfolioRiskScore >= 70 ? 'text-red-600 dark:text-red-400' : portfolioRiskScore >= 45 ? 'text-amber-600 dark:text-amber-400' : 'text-emerald-600 dark:text-emerald-400'}`}>{portfolioRiskScore}/100</span>
          {watchListCompanies.length > 0 && (
            <span className="text-muted-foreground"> -- {watchListCompanies.length} on watch list</span>
          )}
          {portfolioRiskScore >= 60 && (
            <span className="text-muted-foreground"> -- I recommend reviewing the watch list below</span>
          )}
          {portfolioRiskScore < 45 && (
            <span className="text-muted-foreground"> -- Portfolio risk is within healthy range</span>
          )}
        </span>
      </div>

      {/* ── Row 1: Risk Score Gauge (left) + Rating Distribution (right) ── */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Risk Score Overview */}
        <Card className="bg-card border-border">
          <CardHeader className="pb-2">
            <CardTitle className="font-serif text-sm font-medium flex items-center gap-2">
              <RiShieldLine className="w-4 h-4 text-accent" />
              Portfolio Risk Score
              <InfoTooltip text="Weighted composite of credit quality, market risk, concentration, and operational risk" />
            </CardTitle>
          </CardHeader>
          <CardContent className="px-6 pb-6">
            <div className="flex flex-col sm:flex-row items-center gap-6">
              <RiskGauge score={portfolioRiskScore} size={160} />
              <div className="flex-1 space-y-3 w-full">
                <SubScoreBar
                  label="Credit Quality"
                  value={subScores.credit}
                  icon={<RiShieldCheckLine className="w-3.5 h-3.5 text-muted-foreground flex-shrink-0" />}
                />
                <SubScoreBar
                  label="Market Risk"
                  value={subScores.market}
                  icon={<RiLineChartLine className="w-3.5 h-3.5 text-muted-foreground flex-shrink-0" />}
                />
                <SubScoreBar
                  label="Concentration"
                  value={subScores.concentration}
                  icon={<RiBarChartBoxLine className="w-3.5 h-3.5 text-muted-foreground flex-shrink-0" />}
                />
                <SubScoreBar
                  label="Operational Risk"
                  value={subScores.operational}
                  icon={<RiFireLine className="w-3.5 h-3.5 text-muted-foreground flex-shrink-0" />}
                />
              </div>
            </div>
            <div className="mt-4 pt-3 border-t border-border flex items-center justify-between">
              <span className="text-xs font-sans text-muted-foreground">{companies.length} companies in portfolio</span>
              <div className="flex items-center gap-3 text-xs font-sans">
                <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-emerald-500 inline-block" />Low</span>
                <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-amber-500 inline-block" />Moderate</span>
                <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-red-500 inline-block" />High</span>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Rating Distribution */}
        <Card className="bg-card border-border">
          <CardHeader className="pb-2">
            <CardTitle className="font-serif text-sm font-medium flex items-center gap-2">
              <RiBarChartBoxLine className="w-4 h-4 text-accent" />
              S&P Rating Distribution
              <InfoTooltip text="Distribution of S&P credit ratings across portfolio companies" />
            </CardTitle>
          </CardHeader>
          <CardContent className="px-6 pb-6">
            <RatingDistributionChart companies={companies} />
            <div className="mt-3 pt-3 border-t border-border flex items-center justify-between text-xs font-sans">
              <div className="flex items-center gap-2">
                <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-sm bg-accent inline-block" />Investment Grade</span>
                <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-sm bg-red-400 dark:bg-red-500 inline-block" />High Yield</span>
              </div>
              <span className="text-muted-foreground">
                {(() => {
                  const igCount = companies.filter(c => {
                    const r = c?.sp_rating
                    return r && (SP_RATING_ORDER[r] ?? 99) <= 10
                  }).length
                  return `${igCount} IG / ${companies.length - igCount} HY+NR`
                })()}
              </span>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* ── Row 2: Risk Heatmap (full width) ── */}
      <Card className="bg-card border-border">
        <CardHeader className="pb-2">
          <CardTitle className="font-serif text-sm font-medium flex items-center gap-2">
            <RiEyeLine className="w-4 h-4 text-accent" />
            Risk Heatmap - Top {heatmapCompanies.length} Riskiest Positions
            <InfoTooltip text="Top riskiest positions scored across Credit, Leverage, Outlook, and Signal dimensions" />
          </CardTitle>
        </CardHeader>
        <CardContent className="px-6 pb-6">
          {heatmapCompanies.length === 0 ? (
            <p className="text-xs font-sans text-muted-foreground py-4 text-center">No company data available.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse">
                <thead>
                  <tr>
                    <th className="text-left text-xs font-sans font-medium text-muted-foreground pb-2 pr-4 min-w-[160px]">Company</th>
                    {heatmapDimensions.map(dim => (
                      <th key={dim} className="text-center text-xs font-sans font-medium text-muted-foreground pb-2 px-2 min-w-[70px]">{dim}</th>
                    ))}
                    <th className="text-center text-xs font-sans font-medium text-muted-foreground pb-2 px-2 min-w-[60px]">Total</th>
                  </tr>
                </thead>
                <tbody>
                  {heatmapCompanies.map((c, i) => {
                    const scores = [c._creditScore, c._levScore, c._olScore, c._sigScore]
                    return (
                      <tr key={c?.id ?? c?.name ?? i} className="border-t border-border/50 hover:bg-accent/5 transition-colors">
                        <td className="py-1.5 pr-4">
                          <button
                            onClick={() => onCompanyClick({ company_name: c?.name, name: c?.name, sector: c?.sector })}
                            className="text-xs font-sans font-medium text-foreground hover:text-accent transition-colors text-left truncate max-w-[160px] block"
                          >
                            {c?.name ?? 'Unknown'}
                          </button>
                        </td>
                        {scores.map((score, j) => {
                          const colors = riskColor(score)
                          return (
                            <td key={j} className="py-1.5 px-1 text-center">
                              <span className={`inline-flex items-center justify-center w-full py-1 rounded text-[10px] font-mono font-medium transition-all duration-200 ${colors.bg} ${colors.text}`}>
                                {riskLabel(score)}
                              </span>
                            </td>
                          )
                        })}
                        <td className="py-1.5 px-1 text-center">
                          <span className="text-xs font-mono font-semibold text-foreground">{Math.round(c._totalScore)}</span>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
          {/* Agentic source */}
          {heatmapCompanies.length > 0 && (
            <div className="flex items-center gap-1.5 mt-3 pt-3 border-t border-border">
              <span className="w-1.5 h-1.5 rounded-full bg-accent animate-pulse" />
              <span className="text-[10px] font-sans text-accent font-medium">Continuous Monitoring</span>
              <span className="text-[10px] font-sans text-muted-foreground">Scoring: Credit 30%, Leverage 25%, Outlook 20%, Signal 25%</span>
            </div>
          )}
        </CardContent>
      </Card>

      {/* ── Row 2b: Risk Distribution + Risk Metrics ── */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Risk Distribution - Portfolio risk profile */}
        <Card className="bg-card border-border">
          <CardHeader className="pb-2">
            <CardTitle className="font-serif text-sm font-medium flex items-center gap-2">
              <RiBarChartBoxLine className="w-4 h-4 text-accent" />
              Risk Distribution
              <InfoTooltip text="Companies grouped by composite risk score buckets" />
              <span className="ml-auto text-xs font-sans text-muted-foreground font-normal">Portfolio Profile</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="px-6 pb-6">
            {(() => {
              const riskBuckets = [
                { label: 'Low Risk', range: '0-30', count: companies.filter(c => {
                  const s = ratingRiskScore(c?.sp_rating) * 0.35 + signalTypeScore(c?.signal_type) * 0.25 + outlookScore(c?.rating_outlook) * 0.2 + leverageScore(c?.leverage_ratio) * 0.2
                  return s < 30
                }).length, color: '#10b981' },
                { label: 'Low-Medium', range: '30-45', count: companies.filter(c => {
                  const s = ratingRiskScore(c?.sp_rating) * 0.35 + signalTypeScore(c?.signal_type) * 0.25 + outlookScore(c?.rating_outlook) * 0.2 + leverageScore(c?.leverage_ratio) * 0.2
                  return s >= 30 && s < 45
                }).length, color: '#3b82f6' },
                { label: 'Medium', range: '45-60', count: companies.filter(c => {
                  const s = ratingRiskScore(c?.sp_rating) * 0.35 + signalTypeScore(c?.signal_type) * 0.25 + outlookScore(c?.rating_outlook) * 0.2 + leverageScore(c?.leverage_ratio) * 0.2
                  return s >= 45 && s < 60
                }).length, color: '#f59e0b' },
                { label: 'Medium-High', range: '60-75', count: companies.filter(c => {
                  const s = ratingRiskScore(c?.sp_rating) * 0.35 + signalTypeScore(c?.signal_type) * 0.25 + outlookScore(c?.rating_outlook) * 0.2 + leverageScore(c?.leverage_ratio) * 0.2
                  return s >= 60 && s < 75
                }).length, color: '#f97316' },
                { label: 'High Risk', range: '75-100', count: companies.filter(c => {
                  const s = ratingRiskScore(c?.sp_rating) * 0.35 + signalTypeScore(c?.signal_type) * 0.25 + outlookScore(c?.rating_outlook) * 0.2 + leverageScore(c?.leverage_ratio) * 0.2
                  return s >= 75
                }).length, color: '#ef4444' },
              ]
              const maxCount = Math.max(1, ...riskBuckets.map(b => b.count))
              const totalCompanies = companies.length || 1
              return (
                <div className="space-y-3">
                  {riskBuckets.map((bucket, i) => {
                    const isHovered = hoveredRiskBucket === i
                    const dimmed = hoveredRiskBucket !== null && !isHovered
                    const pct = Math.round((bucket.count / totalCompanies) * 100)
                    return (
                      <div
                        key={i}
                        className="space-y-1 relative"
                        onMouseEnter={() => setHoveredRiskBucket(i)}
                        onMouseLeave={() => setHoveredRiskBucket(null)}
                        style={{ opacity: dimmed ? 0.5 : 1, transition: 'opacity 0.2s ease', cursor: 'pointer' }}
                      >
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <div className="w-2.5 h-2.5 rounded-sm" style={{ backgroundColor: bucket.color }} />
                            <span className="text-xs font-sans text-foreground">{bucket.label}</span>
                            <span className="text-[10px] font-mono text-muted-foreground">({bucket.range})</span>
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-mono font-medium text-foreground">{bucket.count}</span>
                            <span className="text-[10px] font-mono text-muted-foreground">{pct}%</span>
                          </div>
                        </div>
                        <div className="w-full h-3 bg-secondary/40 rounded-full overflow-hidden">
                          <div
                            className="h-full rounded-full transition-all duration-500"
                            style={{ width: `${(bucket.count / maxCount) * 100}%`, backgroundColor: bucket.color }}
                          />
                        </div>
                        {isHovered && (
                          <div className="absolute -top-8 left-1/2 -translate-x-1/2 z-10 px-2 py-1 rounded-md bg-card border border-border shadow-lg text-xs font-sans text-foreground whitespace-nowrap">
                            {bucket.label}: {bucket.count} companies ({pct}%)
                          </div>
                        )}
                      </div>
                    )
                  })}
                </div>
              )
            })()}
          </CardContent>
        </Card>

        {/* Risk Metrics - Key risk indicators */}
        <Card className="bg-card border-border">
          <CardHeader className="pb-2">
            <CardTitle className="font-serif text-sm font-medium flex items-center gap-2">
              <RiShieldLine className="w-4 h-4 text-accent" />
              Risk Metrics
              <InfoTooltip text="Key risk indicators calculated from portfolio company data" />
              <span className="ml-auto text-xs font-sans text-muted-foreground font-normal">Portfolio Analysis</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="px-6 pb-6">
            {(() => {
              const avgLeverage = companies.filter(c => c?.leverage_ratio != null).length > 0
                ? (companies.filter(c => c?.leverage_ratio != null).reduce((s, c) => s + (c?.leverage_ratio ?? 0), 0) / companies.filter(c => c?.leverage_ratio != null).length).toFixed(2)
                : 'N/A'
              const negOutlookPct = companies.length > 0
                ? Math.round((companies.filter(c => (c?.rating_outlook ?? '').toLowerCase() === 'negative').length / companies.length) * 100)
                : 0
              const igCount = companies.filter(c => {
                const r = c?.sp_rating
                return r && (SP_RATING_ORDER[r] ?? 99) <= 10
              }).length
              const igPct = companies.length > 0 ? Math.round((igCount / companies.length) * 100) : 0
              const criticalCount = companies.filter(c => (c?.signal_type ?? '').toLowerCase() === 'critical').length
              const watchCount = companies.filter(c => (c?.signal_type ?? '').toLowerCase() === 'watch').length
              const highLevCount = companies.filter(c => (c?.leverage_ratio ?? 0) > 3).length

              const metrics = [
                { label: 'Avg Leverage Ratio', value: `${avgLeverage}x`, color: parseFloat(String(avgLeverage)) > 3 ? 'text-red-600 dark:text-red-400' : 'text-foreground' },
                { label: 'Investment Grade', value: `${igPct}%`, color: igPct >= 70 ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400' },
                { label: 'Negative Outlook', value: `${negOutlookPct}%`, color: negOutlookPct > 20 ? 'text-red-600 dark:text-red-400' : 'text-foreground' },
                { label: 'Critical Signals', value: String(criticalCount), color: criticalCount > 0 ? 'text-red-600 dark:text-red-400' : 'text-emerald-600 dark:text-emerald-400' },
                { label: 'Watch Signals', value: String(watchCount), color: watchCount > 2 ? 'text-amber-600 dark:text-amber-400' : 'text-foreground' },
                { label: 'High Leverage (>3x)', value: String(highLevCount), color: highLevCount > 2 ? 'text-red-600 dark:text-red-400' : 'text-foreground' },
              ]

              return (
                <div className="grid grid-cols-2 gap-3">
                  {metrics.map((m, i) => (
                    <div key={i} className="p-3 rounded-lg border border-border bg-secondary/10">
                      <span className="text-[10px] font-sans text-muted-foreground uppercase tracking-wide">{m.label}</span>
                      <p className={`text-xl font-mono font-semibold mt-1 ${m.color}`}>{m.value}</p>
                    </div>
                  ))}
                </div>
              )
            })()}
          </CardContent>
        </Card>
      </div>

      {/* ── Row 2c: AUM by Risk Rating ── */}
      <Card className="bg-card border-border">
        <CardHeader className="pb-2">
          <CardTitle className="font-serif text-sm font-medium flex items-center gap-2">
            <RiLineChartLine className="w-4 h-4 text-accent" />
            Wallet Exposure by Risk Rating
            <InfoTooltip text="Total wallet exposure grouped by credit rating" />
            <span className="ml-auto text-xs font-sans text-muted-foreground font-normal">GBP Millions</span>
          </CardTitle>
        </CardHeader>
        <CardContent className="px-6 pb-6">
          {(() => {
            // Group wallet by rating
            const ratingWallet: Record<string, number> = {}
            SP_LABELS.forEach(r => { ratingWallet[r] = 0 })
            companies.forEach(c => {
              const r = c?.sp_rating
              const w = c?.wallet_estimate_gbp_m ?? 0
              if (r && ratingWallet[r] !== undefined) ratingWallet[r] += w
            })
            const entries = SP_LABELS.filter(r => ratingWallet[r] > 0)
            if (entries.length === 0) return <p className="text-xs font-sans text-muted-foreground text-center py-4">No rating data available.</p>

            const maxWallet = Math.max(1, ...entries.map(r => ratingWallet[r]))
            const barW = 36
            const gap = 6
            const chartW = entries.length * (barW + gap) + 40
            const chartH = 160
            const topPad = 20
            const bottomPad = 40
            const barArea = chartH - topPad - bottomPad

            return (
              <div className="overflow-x-auto">
                <svg width={chartW} height={chartH} viewBox={`0 0 ${chartW} ${chartH}`} className="overflow-visible">
                  {/* IG/HY boundary */}
                  {(() => {
                    const igEntries = entries.filter(r => (SP_RATING_ORDER[r] ?? 99) <= 10)
                    if (igEntries.length > 0 && igEntries.length < entries.length) {
                      const bx = igEntries.length * (barW + gap) - gap / 2 + 5
                      return (
                        <>
                          <line x1={bx} y1={topPad - 4} x2={bx} y2={chartH - bottomPad + 4} className="stroke-red-400 dark:stroke-red-500" strokeWidth={1.5} strokeDasharray="4 2" />
                          <text x={bx - 4} y={topPad - 8} textAnchor="end" className="fill-current text-emerald-600 dark:text-emerald-400 font-sans" style={{ fontSize: '8px' }}>IG</text>
                          <text x={bx + 4} y={topPad - 8} textAnchor="start" className="fill-current text-red-500 dark:text-red-400 font-sans" style={{ fontSize: '8px' }}>HY</text>
                        </>
                      )
                    }
                    return null
                  })()}
                  {entries.map((rating, i) => {
                    const wallet = ratingWallet[rating]
                    const barH = Math.max(4, (wallet / maxWallet) * barArea)
                    const x = i * (barW + gap) + 5
                    const y = chartH - bottomPad - barH
                    const isIG = (SP_RATING_ORDER[rating] ?? 99) <= 10
                    const isHovered = hoveredWalletBar === i
                    const dimmed = hoveredWalletBar !== null && !isHovered
                    const barOpacity = isHovered ? 1.0 : dimmed ? 0.4 : 0.75
                    const gradeLabel = isIG ? 'Investment Grade' : 'High Yield'
                    const tooltipLine1 = `${rating}: \u00A3${Math.round(wallet)}M`
                    const tooltipLine2 = gradeLabel
                    const tooltipWidth = Math.max(tooltipLine1.length, tooltipLine2.length) * 6.5 + 20
                    const tooltipHeight = 38
                    const tooltipX = x + barW / 2
                    const tooltipY = y
                    return (
                      <g key={rating}>
                        <rect
                          x={x}
                          y={y}
                          width={barW}
                          height={barH}
                          rx={4}
                          fill={isIG ? 'var(--accent)' : '#ef4444'}
                          opacity={barOpacity}
                          onMouseEnter={() => setHoveredWalletBar(i)}
                          onMouseLeave={() => setHoveredWalletBar(null)}
                          style={{ cursor: 'pointer', transition: 'all 0.2s ease' }}
                        />
                        {!isHovered && (
                          <text x={x + barW / 2} y={y - 4} textAnchor="middle" className="fill-current text-foreground font-mono" style={{ fontSize: '9px', fontWeight: 600, pointerEvents: 'none' }}>{`\u00A3${Math.round(wallet)}M`}</text>
                        )}
                        <text x={x + barW / 2} y={chartH - bottomPad + 14} textAnchor="middle" className="fill-current text-muted-foreground font-mono" style={{ fontSize: '8px', pointerEvents: 'none' }} transform={`rotate(-45 ${x + barW / 2} ${chartH - bottomPad + 14})`}>{rating}</text>
                        {isHovered && (
                          <g style={{ pointerEvents: 'none' }}>
                            <rect
                              x={tooltipX - tooltipWidth / 2}
                              y={tooltipY - tooltipHeight - 8}
                              width={tooltipWidth}
                              height={tooltipHeight}
                              rx={6}
                              fill="var(--card)"
                              stroke="var(--border)"
                              strokeWidth={1}
                              filter="drop-shadow(0 2px 4px rgba(0,0,0,0.1))"
                            />
                            <text x={tooltipX} y={tooltipY - tooltipHeight / 2 - 12} textAnchor="middle" dominantBaseline="middle" className="fill-foreground font-sans" style={{ fontSize: '11px', fontWeight: 600 }}>
                              {tooltipLine1}
                            </text>
                            <text x={tooltipX} y={tooltipY - tooltipHeight / 2 + 4} textAnchor="middle" dominantBaseline="middle" style={{ fontSize: '10px', fill: 'var(--muted-foreground)' }}>
                              {tooltipLine2}
                            </text>
                          </g>
                        )}
                      </g>
                    )
                  })}
                  <line x1={5} y1={chartH - bottomPad} x2={chartW - 5} y2={chartH - bottomPad} stroke="var(--border)" strokeWidth={1} />
                </svg>
              </div>
            )
          })()}
          <div className="mt-3 pt-3 border-t border-border flex items-center justify-between text-xs font-sans text-muted-foreground">
            <span>Wallet exposure grouped by S&P credit rating</span>
            <div className="flex items-center gap-3">
              <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-sm bg-accent inline-block" />Investment Grade</span>
              <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-sm bg-red-400 dark:bg-red-500 inline-block" />High Yield</span>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* ── Row 3: Sector Risk (left) + Risk Trends (right) ── */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Sector Risk Exposure */}
        <Card className="bg-card border-border">
          <CardHeader className="pb-2">
            <CardTitle className="font-serif text-sm font-medium flex items-center gap-2">
              <RiBuilding2Line className="w-4 h-4 text-accent" />
              Sector Wallet-at-Risk
              <InfoTooltip text="Wallet exposure from companies with critical/watch signals, negative outlook, or high leverage" />
            </CardTitle>
          </CardHeader>
          <CardContent className="px-6 pb-6 overflow-x-auto">
            <SectorRiskChart companies={companies} />
          </CardContent>
        </Card>

        {/* Risk Trends */}
        <Card className="bg-card border-border">
          <CardHeader className="pb-2">
            <CardTitle className="font-serif text-sm font-medium flex items-center gap-2">
              <RiPulseLine className="w-4 h-4 text-accent" />
              Portfolio Risk Trend (6M)
              <InfoTooltip text="6-month portfolio risk score trend" />
            </CardTitle>
          </CardHeader>
          <CardContent className="px-6 pb-6">
            <div className="flex justify-center">
              <RiskTrendChart />
            </div>
            <div className="mt-3 pt-3 border-t border-border flex items-center justify-between text-xs font-sans text-muted-foreground">
              <span>Score range: 0 (low) - 100 (high)</span>
              <div className="flex items-center gap-1">
                {RISK_TREND_DATA[RISK_TREND_DATA.length - 1].score > RISK_TREND_DATA[RISK_TREND_DATA.length - 2].score
                  ? <><RiArrowUpLine className="w-3 h-3 text-red-500" /><span className="text-red-500 dark:text-red-400">Rising</span></>
                  : RISK_TREND_DATA[RISK_TREND_DATA.length - 1].score < RISK_TREND_DATA[RISK_TREND_DATA.length - 2].score
                    ? <><RiArrowDownLine className="w-3 h-3 text-emerald-500" /><span className="text-emerald-500 dark:text-emerald-400">Declining</span></>
                    : <><RiSubtractLine className="w-3 h-3 text-muted-foreground" /><span>Stable</span></>
                }
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* ── Row 4: Watch List ── */}
      <Card className="bg-card border-border">
        <CardHeader className="pb-2">
          <CardTitle className="font-serif text-sm font-medium flex items-center gap-2">
            <RiFlagLine className="w-4 h-4 text-red-500 dark:text-red-400" />
            Watch List
            <InfoTooltip text="Companies with critical signals, watch signals, or negative rating outlook" />
            {watchListCompanies.length > 0 && (
              <Badge variant="outline" className="text-xs font-sans ml-1">{watchListCompanies.length}</Badge>
            )}
          </CardTitle>
        </CardHeader>
        <CardContent className="px-6 pb-6">
          {watchListCompanies.length === 0 ? (
            <div className="text-center py-8">
              <RiShieldCheckLine className="w-10 h-10 text-emerald-500 dark:text-emerald-400 mx-auto mb-2" />
              <p className="text-sm font-sans text-muted-foreground">No companies currently on watch list.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
              {watchListCompanies.map((c, i) => {
                const st = (c?.signal_type ?? '').toLowerCase()
                const isCritical = st === 'critical'
                const borderAccent = isCritical ? 'border-l-red-500 dark:border-l-red-700' : st === 'watch' ? 'border-l-amber-400 dark:border-l-amber-600' : 'border-l-orange-400 dark:border-l-orange-600'
                const risks = Array.isArray(c?.risks) ? c.risks : []
                const topRisk = risks[0] ?? null
                const signalBg = isCritical ? 'bg-red-100 text-red-700 border-red-200 dark:bg-red-900/30 dark:text-red-400 dark:border-red-800' : st === 'watch' ? 'bg-amber-100 text-amber-700 border-amber-200 dark:bg-amber-900/30 dark:text-amber-400 dark:border-amber-800' : 'bg-orange-100 text-orange-700 border-orange-200 dark:bg-orange-900/30 dark:text-orange-400 dark:border-orange-800'
                const signalLabel = isCritical ? 'Critical' : st === 'watch' ? 'Watch' : (c?.signal_type ?? 'Flag')

                return (
                  <div key={c?.id ?? c?.name} className={`rounded-lg border border-border bg-card border-l-[3px] ${borderAccent} p-3 transform hover:scale-[1.01] hover:-translate-y-0.5 transition-all duration-200`} style={{ animationDelay: `${i * 100}ms` }}>
                    {/* Company name + signal badge */}
                    <div className="flex items-start justify-between gap-2 mb-2">
                      <div className="min-w-0">
                        <h4 className="font-serif text-sm font-medium text-foreground truncate">{c?.name ?? 'Unknown'}</h4>
                        <span className="text-[10px] font-sans text-muted-foreground">{c?.sector ?? ''}</span>
                      </div>
                      <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-medium border flex-shrink-0 ${signalBg}`}>
                        {signalLabel}
                      </span>
                    </div>

                    {/* Compact metrics row */}
                    <div className="flex items-center gap-3 mb-2 text-xs font-sans">
                      <div className="flex items-center gap-1">
                        <span className="text-muted-foreground">Rating:</span>
                        <span className="font-medium text-foreground">{c?.sp_rating ?? 'NR'}</span>
                      </div>
                      <div className="flex items-center gap-1">
                        <span className="text-muted-foreground">Lev:</span>
                        <span className={`font-mono font-medium ${(c?.leverage_ratio ?? 0) > 3 ? 'text-red-600 dark:text-red-400' : 'text-foreground'}`}>
                          {c?.leverage_ratio != null ? `${c.leverage_ratio.toFixed(1)}x` : 'N/A'}
                        </span>
                      </div>
                      <div className="flex items-center gap-1">
                        <span className="text-muted-foreground">Outlook:</span>
                        <span className={`font-medium ${(c?.rating_outlook ?? '').toLowerCase() === 'negative' ? 'text-red-600 dark:text-red-400' : 'text-foreground'}`}>
                          {c?.rating_outlook ?? 'N/A'}
                        </span>
                      </div>
                    </div>

                    {/* Top risk */}
                    {topRisk && (
                      <div className="flex items-start gap-1.5 mb-3">
                        <RiAlertLine className="w-3 h-3 text-red-500 dark:text-red-400 mt-0.5 flex-shrink-0" />
                        <span className="text-[11px] font-sans text-muted-foreground line-clamp-2">{topRisk}</span>
                      </div>
                    )}

                    {/* Action buttons */}
                    <div className="flex items-center gap-1.5 pt-2 border-t border-border/50">
                      <Button
                        variant="ghost"
                        size="sm"
                        className="font-sans text-xs text-accent h-7 px-2"
                        onClick={() => onCompanyClick({ company_name: c?.name, name: c?.name, sector: c?.sector })}
                      >
                        <RiSearchEyeLine className="w-3 h-3 mr-1" />Investigate
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="font-sans text-xs text-red-600 dark:text-red-400 h-7 px-2"
                        onClick={() => runAction(c, 'deep_risk')}
                        disabled={modalState.loading}
                      >
                        <RiShieldCheckLine className="w-3 h-3 mr-1" />Risk AI
                      </Button>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
          {/* Agentic source */}
          <div className="flex items-center gap-1.5 mt-3 pt-3 border-t border-border">
            <span className="w-1.5 h-1.5 rounded-full bg-accent animate-pulse" />
            <span className="text-[10px] font-sans text-accent font-medium">Continuous Monitoring</span>
            <span className="text-[10px] font-sans text-muted-foreground">Portfolio risk signal tracking</span>
          </div>
        </CardContent>
      </Card>

      {/* Agent Result Modal */}
      <AgentResultModal state={modalState} onClose={closeModal} />
    </div>
  )
}
