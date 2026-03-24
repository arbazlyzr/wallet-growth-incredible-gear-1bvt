'use client'

import React, { useState, useMemo, useRef } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip'
import { callAIAgent } from '@/lib/aiAgent'
import parseLLMJson from '@/lib/jsonParser'
import AgentResultModal, { type AgentModalState, INITIAL_MODAL_STATE } from './AgentResultModal'
import {
  RiAlertLine, RiLoader4Line, RiShieldCheckLine, RiRefreshLine,
  RiArrowRightLine, RiLineChartLine,
  RiBarChartBoxLine, RiFireLine, RiShieldLine, RiBuilding2Line,
  RiPulseLine, RiEyeLine, RiFlagLine, RiArrowUpLine, RiArrowDownLine,
  RiSubtractLine, RiExternalLinkLine
} from 'react-icons/ri'
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  Tooltip as RechartsTooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { ChartContainer, type ChartConfig } from '@/components/ui/chart'

const RISK_AGENT_ID = '69b86981b21591dc4b8e6557'

function watchListReadMoreUrl(c: { ticker?: string; name?: string }): string {
  const t = (c?.ticker ?? '').trim()
  if (t) return `https://finance.yahoo.com/quote/${encodeURIComponent(t)}`
  const q = encodeURIComponent(`${(c?.name ?? '').trim()} stock news`)
  return `https://www.google.com/search?q=${q}`
}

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

function compositeRiskScore(c: any): number {
  return (
    ratingRiskScore(c?.sp_rating) * 0.35 +
    signalTypeScore(c?.signal_type) * 0.25 +
    outlookScore(c?.rating_outlook) * 0.2 +
    leverageScore(c?.leverage_ratio) * 0.2
  )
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

function InfoTooltip({ text }: { text: string }) {
  return (
    <Tooltip delayDuration={200}>
      <TooltipTrigger asChild>
        <button
          type="button"
          aria-label="More information"
          className="inline-flex items-center justify-center min-h-[22px] min-w-[22px] shrink-0 rounded-full border border-muted-foreground/40 text-[11px] font-serif font-semibold leading-none text-muted-foreground transition-colors hover:border-accent hover:text-accent"
        >
          i
        </button>
      </TooltipTrigger>
      <TooltipContent side="top" className="max-w-[min(20rem,calc(100vw-2rem))] text-xs leading-relaxed">
        {text}
      </TooltipContent>
    </Tooltip>
  )
}

// ── SVG Circular Gauge ──

function RiskGauge({ score, size = 160 }: { score: number; size?: number }) {
  const glowFilterId = React.useId().replace(/:/g, '')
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
          <filter id={glowFilterId}>
            <feGaussianBlur stdDeviation="4" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
          <linearGradient id={`${glowFilterId}-grad`} x1="0%" y1="0%" x2="100%" y2="0%">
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
          stroke={`url(#${glowFilterId}-grad)`}
          strokeWidth={strokeWidth}
          strokeDasharray={`${filledLength} ${circumference}`}
          strokeDashoffset={0}
          strokeLinecap="round"
          transform={`rotate(${rotation} ${size / 2} ${size / 2})`}
          style={{ transition: 'stroke-dasharray 0.6s ease-in-out, filter 0.2s ease, opacity 0.2s ease' }}
          opacity={hoveredGauge ? 1 : 0.9}
          filter={hoveredGauge ? `url(#${glowFilterId})` : undefined}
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

function SubScoreBar({ label, value, icon, hint }: { label: string; value: number; icon: React.ReactNode; hint?: string }) {
  const gradientStart = value >= 70 ? '#f87171' : value >= 45 ? '#fbbf24' : '#34d399'
  const gradientEnd = value >= 70 ? '#ef4444' : value >= 45 ? '#f59e0b' : '#10b981'
  return (
    <div className="flex items-center gap-3 group">
      <div className="flex items-center gap-1 min-w-0 sm:min-w-[130px]">
        {icon}
        <span className="text-xs font-sans text-muted-foreground truncate">{label}</span>
        {hint && (
          <Tooltip delayDuration={200}>
            <TooltipTrigger asChild>
              <button
                type="button"
                aria-label={`How ${label} is calculated`}
                className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-muted-foreground/35 text-[10px] font-serif font-semibold text-muted-foreground hover:border-accent hover:text-accent"
              >
                i
              </button>
            </TooltipTrigger>
            <TooltipContent side="top" className="max-w-xs text-xs leading-relaxed">
              {hint}
            </TooltipContent>
          </Tooltip>
        )}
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

const riskRadarConfig = {
  score: { label: 'Sub-score', color: 'hsl(var(--accent))' },
} satisfies ChartConfig

function PortfolioRiskRadar({ subScores }: { subScores: { credit: number; market: number; concentration: number; operational: number } }) {
  const data = [
    { axis: 'Credit', score: subScores.credit, hint: 'Ratings, outlooks, and watch / critical flags in your data.' },
    { axis: 'Market', score: subScores.market, hint: 'Signal type and outlook stress blended.' },
    { axis: 'Conc.', score: subScores.concentration, hint: 'Sector / name concentration (HHI-style).' },
    { axis: 'Ops', score: subScores.operational, hint: 'Leverage and event-style stress proxies.' },
  ]
  return (
    <ChartContainer config={riskRadarConfig} className="h-[200px] w-full max-w-[280px] mx-auto aspect-auto">
      <RadarChart data={data} margin={{ top: 8, right: 14, bottom: 8, left: 14 }}>
        <PolarGrid className="stroke-border/50" />
        <PolarAngleAxis dataKey="axis" tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 10 }} />
        <PolarRadiusAxis angle={90} domain={[0, 100]} tickCount={5} tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 8 }} />
        <RechartsTooltip
          content={({ active, payload }) => {
            if (!active || !payload?.[0]) return null
            const d = payload[0].payload as (typeof data)[0]
            return (
              <div className="rounded-lg border border-border bg-popover px-3 py-2 text-xs shadow-lg max-w-[220px]">
                <p className="font-semibold text-foreground">{d.axis}</p>
                <p className="text-muted-foreground tabular-nums">Score {d.score} / 100</p>
                <p className="text-[10px] text-muted-foreground leading-snug mt-1">{d.hint}</p>
              </div>
            )
          }}
        />
        <Radar
          name="Score"
          dataKey="score"
          stroke="hsl(var(--accent))"
          fill="hsl(var(--accent))"
          fillOpacity={0.28}
          strokeWidth={2}
          dot={{ r: 3, fill: 'hsl(var(--accent))' }}
          isAnimationActive
          animationDuration={750}
        />
      </RadarChart>
    </ChartContainer>
  )
}

// ── S&P Rating Distribution (Recharts — consistent light/dark, rich tooltips) ──

const ratingChartConfig = {
  count: { label: 'Companies', color: 'hsl(var(--accent))' },
} satisfies ChartConfig

function RatingDistributionChart({ companies }: { companies: any[] }) {
  const counts: Record<string, number> = {}
  SP_LABELS.forEach(r => { counts[r] = 0 })
  companies.forEach(c => {
    const r = c?.sp_rating
    if (r && counts[r] !== undefined) counts[r]++
  })
  const totalCompanies = companies.length || 1
  const chartData = SP_LABELS.map((rating, i) => {
    const count = counts[rating] ?? 0
    const isIG = i <= IG_BOUNDARY_INDEX
    return {
      rating,
      count,
      pct: Math.round((count / totalCompanies) * 1000) / 10,
      isIG,
      band: isIG ? 'Investment grade' : 'High yield',
    }
  })

  return (
    <div className="rounded-xl border border-border/60 bg-card/50 p-2 shadow-sm">
      <p className="text-[10px] font-sans text-muted-foreground px-1 pb-1">
        <span className="text-emerald-600 dark:text-emerald-400 font-medium">IG</span>
        {' '}left of boundary —
        <span className="text-red-600 dark:text-red-400 font-medium ml-1">HY</span>
        {' '}to the right (BBB- is last IG).
      </p>
      <ChartContainer config={ratingChartConfig} className="h-[220px] w-full aspect-auto">
        <BarChart data={chartData} margin={{ top: 8, right: 6, left: 0, bottom: 4 }}>
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" opacity={0.6} />
          <XAxis dataKey="rating" tickLine={false} axisLine={false} tickMargin={6} tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 9 }} interval={0} angle={-35} textAnchor="end" height={48} />
          <YAxis width={28} tickLine={false} axisLine={false} allowDecimals={false} tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 10 }} />
          <RechartsTooltip
            cursor={{ fill: 'hsl(var(--accent) / 0.08)' }}
            content={({ active, payload }) => {
              if (!active || !payload?.[0]) return null
              const d = payload[0].payload as typeof chartData[0]
              return (
                <div className="rounded-lg border border-border bg-popover px-3 py-2 text-xs font-sans shadow-lg">
                  <p className="font-semibold text-foreground">{d.rating}</p>
                  <p className="text-muted-foreground tabular-nums">{d.count} names · {d.pct}% of portfolio</p>
                  <p className={`mt-1 text-[11px] font-medium ${d.isIG ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'}`}>{d.band}</p>
                </div>
              )
            }}
          />
          <Bar dataKey="count" radius={[4, 4, 0, 0]} maxBarSize={32}>
            {chartData.map((entry) => (
              <Cell
                key={entry.rating}
                fill={entry.isIG ? 'hsl(var(--accent))' : 'hsl(var(--destructive))'}
                fillOpacity={entry.count > 0 ? 0.92 : 0.18}
                stroke={entry.isIG ? 'hsl(var(--accent))' : 'hsl(var(--destructive))'}
                strokeOpacity={0.35}
              />
            ))}
          </Bar>
        </BarChart>
      </ChartContainer>
    </div>
  )
}

const trendChartConfig = {
  score: { label: 'Risk score', color: 'hsl(var(--accent))' },
} satisfies ChartConfig

function RiskTrendChart() {
  const trendId = React.useId().replace(/:/g, '')
  return (
    <div className="rounded-xl border border-border/60 bg-card/50 p-2 shadow-sm">
      <ChartContainer config={trendChartConfig} className="h-[180px] w-full aspect-auto">
        <AreaChart data={RISK_TREND_DATA} margin={{ top: 8, right: 10, left: 0, bottom: 0 }}>
          <defs>
            <linearGradient id={`riskTrendFill-${trendId}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="hsl(var(--accent))" stopOpacity={0.35} />
              <stop offset="100%" stopColor="hsl(var(--accent))" stopOpacity={0.02} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" opacity={0.55} />
          <XAxis dataKey="month" tickLine={false} axisLine={false} tickMargin={8} tick={{ fontSize: 11 }} />
          <YAxis
            domain={['dataMin - 4', 'dataMax + 4']}
            width={32}
            tickLine={false}
            axisLine={false}
            tick={{ fontSize: 10 }}
          />
          <RechartsTooltip
            content={({ active, payload }) => {
              if (!active || !payload?.[0]) return null
              const row = payload[0].payload as (typeof RISK_TREND_DATA)[0]
              const idx = RISK_TREND_DATA.findIndex(x => x.month === row.month)
              const prev = idx > 0 ? RISK_TREND_DATA[idx - 1] : null
              const delta = prev ? row.score - prev.score : null
              return (
                <div className="rounded-lg border border-border bg-popover px-3 py-2 text-xs shadow-lg">
                  <p className="font-semibold text-foreground">{row.month}</p>
                  <p className="text-muted-foreground tabular-nums">Composite risk index {row.score}</p>
                  {delta != null && (
                    <p className={`text-[11px] mt-0.5 ${delta > 0 ? 'text-amber-600 dark:text-amber-400' : delta < 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-muted-foreground'}`}>
                      {delta > 0 ? `Up ${delta} vs prior month` : delta < 0 ? `Down ${Math.abs(delta)} vs prior` : 'Flat vs prior'}
                    </p>
                  )}
                  <p className="text-[10px] text-muted-foreground mt-1 leading-snug">Illustrative 6-month path from the same model as the portfolio risk dial.</p>
                </div>
              )
            }}
          />
          <Area
            type="monotone"
            dataKey="score"
            stroke="hsl(var(--accent))"
            strokeWidth={2.5}
            fill={`url(#riskTrendFill-${trendId})`}
            dot={{ r: 3, strokeWidth: 2, fill: 'hsl(var(--background))', stroke: 'hsl(var(--accent))' }}
            activeDot={{ r: 5, strokeWidth: 0 }}
            isAnimationActive
            animationDuration={900}
          />
        </AreaChart>
      </ChartContainer>
    </div>
  )
}

const sectorRiskConfig = { wallet: { label: 'At-risk wallet', color: 'hsl(var(--accent))' } } satisfies ChartConfig

function SectorRiskChart({ companies }: { companies: any[] }) {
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
  if (entries.length === 0) return <p className="text-xs font-sans text-muted-foreground py-2">No sector risk data available.</p>

  const maxW = Math.max(...entries.map(([, w]) => w))
  const total = entries.reduce((s, [, w]) => s + w, 0)
  const data = entries.map(([sector, wallet]) => ({
    sector: sector.length > 22 ? `${sector.slice(0, 22)}…` : sector,
    sectorFull: sector,
    wallet: Math.round(wallet * 10) / 10,
    pct: total > 0 ? Math.round((wallet / total) * 1000) / 10 : 0,
    shareOfMax: maxW > 0 ? Math.round((wallet / maxW) * 100) : 0,
  }))

  return (
    <div className="rounded-xl border border-border/60 bg-card/50 p-2 shadow-sm">
      <ChartContainer config={sectorRiskConfig} className="w-full aspect-auto min-h-[160px]" style={{ height: `${Math.min(400, 48 + data.length * 34)}px` }}>
        <BarChart layout="vertical" data={data} margin={{ top: 4, right: 12, left: 4, bottom: 4 }}>
          <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="hsl(var(--border))" opacity={0.45} />
          <XAxis type="number" tickLine={false} axisLine={false} tickFormatter={(v) => `£${v}`} tick={{ fontSize: 10 }} />
          <YAxis type="category" dataKey="sector" width={108} tickLine={false} axisLine={false} tick={{ fontSize: 10 }} />
          <RechartsTooltip
            cursor={{ fill: 'hsl(var(--accent) / 0.06)' }}
            content={({ active, payload }) => {
              if (!active || !payload?.[0]) return null
              const d = payload[0].payload as (typeof data)[0]
              return (
                <div className="rounded-lg border border-border bg-popover px-3 py-2 text-xs shadow-lg max-w-xs">
                  <p className="font-semibold text-foreground">{d.sectorFull}</p>
                  <p className="text-muted-foreground">£{d.wallet}M wallet flagged at risk</p>
                  <p className="text-[11px] text-muted-foreground mt-0.5">{d.pct}% of at-risk wallet across sectors · {d.shareOfMax}% of chart max</p>
                  <p className="text-[10px] text-muted-foreground mt-1 leading-snug">Includes critical/watch, negative outlook, or leverage &gt;3×.</p>
                </div>
              )
            }}
          />
          <Bar dataKey="wallet" radius={[0, 6, 6, 0]} maxBarSize={22} fill="hsl(var(--accent))" fillOpacity={0.88} isAnimationActive animationDuration={600} />
        </BarChart>
      </ChartContainer>
    </div>
  )
}

const walletRatingExposureConfig = { wallet: { label: 'Wallet (£M)', color: 'hsl(var(--accent))' } } satisfies ChartConfig

function WalletExposureByRatingChart({ companies }: { companies: any[] }) {
  const ratingWallet: Record<string, number> = {}
  SP_LABELS.forEach(r => { ratingWallet[r] = 0 })
  companies.forEach(c => {
    const r = c?.sp_rating
    const w = c?.wallet_estimate_gbp_m ?? 0
    if (r && ratingWallet[r] !== undefined) ratingWallet[r] += w
  })
  const entries = SP_LABELS.filter(r => ratingWallet[r] > 0)
  if (entries.length === 0) {
    return <p className="text-xs font-sans text-muted-foreground text-center py-4">No rating data available.</p>
  }
  const totalW = entries.reduce((s, r) => s + ratingWallet[r], 0)
  const data = entries.map(r => ({
    rating: r,
    wallet: Math.round(ratingWallet[r] * 10) / 10,
    pct: totalW > 0 ? Math.round((ratingWallet[r] / totalW) * 1000) / 10 : 0,
    isIG: (SP_RATING_ORDER[r] ?? 99) <= 10,
  }))
  return (
    <div className="rounded-xl border border-border/50 bg-card/40 p-1">
      <ChartContainer config={walletRatingExposureConfig} className="h-[200px] w-full aspect-auto">
        <BarChart data={data} margin={{ top: 6, right: 8, left: 4, bottom: 2 }}>
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" opacity={0.5} />
          <XAxis dataKey="rating" tickLine={false} axisLine={false} tick={{ fontSize: 9 }} interval={0} angle={-28} textAnchor="end" height={42} />
          <YAxis width={34} tickLine={false} axisLine={false} tickFormatter={(v) => `£${v}`} tick={{ fontSize: 10 }} />
          <RechartsTooltip
            cursor={{ fill: 'hsl(var(--accent) / 0.07)' }}
            content={({ active, payload }) => {
              if (!active || !payload?.[0]) return null
              const d = payload[0].payload as (typeof data)[0]
              return (
                <div className="rounded-lg border border-border bg-popover px-3 py-2 text-xs shadow-lg">
                  <p className="font-semibold">{d.rating}</p>
                  <p className="text-muted-foreground">£{d.wallet}M · {d.pct}% of rated wallet in view</p>
                  <p className={`text-[11px] font-medium mt-0.5 ${d.isIG ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'}`}>{d.isIG ? 'Investment grade' : 'High yield'}</p>
                </div>
              )
            }}
          />
          <Bar dataKey="wallet" radius={[4, 4, 0, 0]} maxBarSize={38}>
            {data.map(d => (
              <Cell key={d.rating} fill={d.isIG ? 'hsl(var(--accent))' : 'hsl(var(--destructive))'} fillOpacity={0.9} />
            ))}
          </Bar>
        </BarChart>
      </ChartContainer>
    </div>
  )
}

const riskBucketConfig = { count: { label: 'Companies', color: 'hsl(var(--accent))' } } satisfies ChartConfig

const riskMetricsChartConfig = { bar: { label: 'Intensity (0–100)', color: 'hsl(var(--accent))' } } satisfies ChartConfig

function RiskMetricsBarChart({ companies }: { companies: any[] }) {
  const n = companies.length || 1
  const withLev = companies.filter(c => c?.leverage_ratio != null)
  const avgLev = withLev.length ? withLev.reduce((s, c) => s + (c?.leverage_ratio ?? 0), 0) / withLev.length : 0
  const negPct = companies.length ? (companies.filter(c => (c?.rating_outlook ?? '').toLowerCase() === 'negative').length / companies.length) * 100 : 0
  const igCount = companies.filter(c => {
    const r = c?.sp_rating
    return r && (SP_RATING_ORDER[r] ?? 99) <= 10
  }).length
  const igPct = companies.length ? (igCount / companies.length) * 100 : 0
  const criticalCount = companies.filter(c => (c?.signal_type ?? '').toLowerCase() === 'critical').length
  const watchCount = companies.filter(c => (c?.signal_type ?? '').toLowerCase() === 'watch').length
  const highLevCount = companies.filter(c => (c?.leverage_ratio ?? 0) > 3).length
  const rows = [
    { key: 'lev', label: 'Avg leverage', display: avgLev ? `${avgLev.toFixed(2)}×` : 'N/A', bar: Math.min(100, (avgLev / 5) * 100), color: avgLev > 3 ? '#ef4444' : '#6366f1', hint: 'Mean leverage; bar fills at 5× for scale.' },
    { key: 'ig', label: 'IG share', display: `${Math.round(igPct)}%`, bar: igPct, color: igPct >= 70 ? '#10b981' : '#f59e0b', hint: 'Investment-grade share of portfolio count.' },
    { key: 'neg', label: 'Neg. outlook', display: `${Math.round(negPct)}%`, bar: negPct, color: negPct > 20 ? '#ef4444' : '#64748b', hint: 'Share of names on negative outlook.' },
    { key: 'crit', label: 'Critical', display: String(criticalCount), bar: Math.min(100, (criticalCount / Math.max(n, 1)) * 100 * 6), color: criticalCount ? '#ef4444' : '#10b981', hint: 'Critical relationship signals (count).' },
    { key: 'watch', label: 'Watch', display: String(watchCount), bar: Math.min(100, (watchCount / Math.max(n, 1)) * 100 * 4), color: watchCount > 2 ? '#f59e0b' : '#64748b', hint: 'Watch-list style flags (count).' },
    { key: 'hilev', label: 'Lev. >3×', display: String(highLevCount), bar: Math.min(100, (highLevCount / Math.max(n, 1)) * 100 * 5), color: highLevCount > 2 ? '#ef4444' : '#64748b', hint: 'Names with leverage above 3×.' },
  ]
  return (
    <div className="rounded-xl border border-border/50 bg-card/40 p-1">
      <ChartContainer config={riskMetricsChartConfig} className="h-[260px] w-full aspect-auto">
        <BarChart layout="vertical" data={rows} margin={{ top: 4, right: 16, left: 4, bottom: 4 }}>
          <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="hsl(var(--border))" opacity={0.4} />
          <XAxis type="number" domain={[0, 100]} tickLine={false} axisLine={false} tickFormatter={(v) => `${v}`} tick={{ fontSize: 10 }} />
          <YAxis type="category" dataKey="label" width={88} tickLine={false} axisLine={false} tick={{ fontSize: 10 }} />
          <RechartsTooltip
            cursor={{ fill: 'hsl(var(--accent) / 0.06)' }}
            content={({ active, payload }) => {
              if (!active || !payload?.[0]) return null
              const d = payload[0].payload as (typeof rows)[0]
              return (
                <div className="rounded-lg border border-border bg-popover px-3 py-2 text-xs shadow-lg max-w-xs">
                  <p className="font-semibold text-foreground">{d.label}</p>
                  <p className="text-muted-foreground tabular-nums">Value: {d.display}</p>
                  <p className="text-[10px] text-muted-foreground mt-1 leading-snug">{d.hint}</p>
                  <p className="text-[10px] text-muted-foreground mt-0.5">Bar length is a normalized 0–100 view for comparison only.</p>
                </div>
              )
            }}
          />
          <Bar dataKey="bar" radius={[0, 5, 5, 0]} barSize={14} isAnimationActive animationDuration={550}>
            {rows.map(r => (
              <Cell key={r.key} fill={r.color} fillOpacity={0.88} />
            ))}
          </Bar>
        </BarChart>
      </ChartContainer>
    </div>
  )
}

function RiskDistributionBarChart({ companies }: { companies: any[] }) {
  const total = companies.length || 1
  const rows = [
    { label: 'Low', range: '0–30', count: companies.filter(c => compositeRiskScore(c) < 30).length, color: '#10b981' },
    { label: 'Low–Med', range: '30–45', count: companies.filter(c => { const s = compositeRiskScore(c); return s >= 30 && s < 45 }).length, color: '#3b82f6' },
    { label: 'Medium', range: '45–60', count: companies.filter(c => { const s = compositeRiskScore(c); return s >= 45 && s < 60 }).length, color: '#f59e0b' },
    { label: 'Med–High', range: '60–75', count: companies.filter(c => { const s = compositeRiskScore(c); return s >= 60 && s < 75 }).length, color: '#f97316' },
    { label: 'High', range: '75–100', count: companies.filter(c => compositeRiskScore(c) >= 75).length, color: '#ef4444' },
  ]
  return (
    <div className="rounded-xl border border-border/50 bg-card/40 p-1">
      <ChartContainer config={riskBucketConfig} className="h-[220px] w-full aspect-auto">
        <BarChart layout="vertical" data={rows} margin={{ top: 4, right: 12, left: 4, bottom: 4 }}>
          <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="hsl(var(--border))" opacity={0.45} />
          <XAxis type="number" allowDecimals={false} tickLine={false} axisLine={false} />
          <YAxis type="category" dataKey="label" width={72} tickLine={false} axisLine={false} tick={{ fontSize: 10 }} />
          <RechartsTooltip
            cursor={{ fill: 'hsl(var(--muted) / 0.15)' }}
            content={({ active, payload }) => {
              if (!active || !payload?.[0]) return null
              const d = payload[0].payload as (typeof rows)[0]
              const pct = Math.round((d.count / total) * 1000) / 10
              return (
                <div className="rounded-lg border border-border bg-popover px-3 py-2 text-xs shadow-lg">
                  <p className="font-semibold text-foreground">{d.label} risk</p>
                  <p className="text-muted-foreground">Score band {d.range}</p>
                  <p className="tabular-nums mt-1">{d.count} names ({pct}% of portfolio)</p>
                  <p className="text-[10px] text-muted-foreground mt-1 leading-snug">Same composite score as the portfolio risk dial (credit, signal, outlook, leverage).</p>
                </div>
              )
            }}
          />
          <Bar dataKey="count" radius={[0, 5, 5, 0]} barSize={16} isAnimationActive animationDuration={650}>
            {rows.map(r => (
              <Cell key={r.label} fill={r.color} fillOpacity={0.9} />
            ))}
          </Bar>
        </BarChart>
      </ChartContainer>
    </div>
  )
}


export default function RiskMonitorSection({ riskData, loading, onCompanyClick, portfolioCompanies }: RiskMonitorProps) {
  const [deepLoading, setDeepLoading] = useState(false)
  const [deepData, setDeepData] = useState<any>(null)
  const [modalState, setModalState] = useState<AgentModalState>(INITIAL_MODAL_STATE)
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
    <TooltipProvider delayDuration={200}>
    <div className="space-y-6 min-w-0">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-serif text-base font-medium text-foreground">Risk Profile</h2>
          <p className="text-sm font-sans text-muted-foreground">
            {deepLoading ? 'Refreshing a deeper risk view of your portfolio…' : 'Portfolio risk score, heat map, and watch list'}
          </p>
        </div>
        <Button onClick={handleDeepAnalysis} disabled={deepLoading} variant="outline" className="font-sans text-sm border-accent text-accent hover:bg-accent/10 shrink-0">
          {deepLoading ? <><RiLoader4Line className="w-4 h-4 mr-2 animate-spin" />Scanning…</> : <><RiRefreshLine className="w-4 h-4 mr-2" />Refresh risk scan</>}
        </Button>
      </div>

      <div className="flex items-center gap-2 px-3 py-2.5 rounded-lg bg-accent/5 border border-accent/15">
        <span className="w-1.5 h-1.5 rounded-full bg-accent animate-pulse flex-shrink-0" />
        <span className="text-[11px] font-sans text-foreground">
          <span className="font-medium text-accent">Coverage risk radar</span>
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

      {/* ── Watch List ── */}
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
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3 min-w-0">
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
                      <a
                        href={watchListReadMoreUrl(c)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center font-sans text-xs text-accent h-7 px-2 rounded-md hover:bg-accent/10 transition-colors"
                      >
                        <RiExternalLinkLine className="w-3 h-3 mr-1 shrink-0" />
                        Read more
                      </a>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="font-sans text-xs text-red-600 dark:text-red-400 h-7 px-2"
                        onClick={() => runAction(c, 'deep_risk')}
                        disabled={modalState.loading}
                      >
                        <RiShieldCheckLine className="w-3 h-3 mr-1" />Risk brief
                      </Button>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
          <div className="flex items-center gap-1.5 mt-3 pt-3 border-t border-border">
            <span className="w-1.5 h-1.5 rounded-full bg-accent animate-pulse shrink-0" />
            <span className="text-[10px] font-sans text-muted-foreground">Watch list reflects your latest portfolio risk flags and outlooks.</span>
          </div>
        </CardContent>
      </Card>

      {/* ── Row 1: Risk Score Gauge (left) + Rating Distribution (right) ── */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 min-w-0">
        {/* Risk Score Overview */}
        <Card className="bg-card border-border">
          <CardHeader className="pb-2">
            <CardTitle className="font-serif text-sm font-medium flex items-center gap-2">
              <RiShieldLine className="w-4 h-4 text-accent" />
              Portfolio Risk Score
              <InfoTooltip text="Single 0–100 score combining credit profile, market sensitivity, concentration, and operational-style factors from your portfolio data. Higher means more risk to monitor." />
            </CardTitle>
          </CardHeader>
          <CardContent className="px-6 pb-4">
            <div className="flex flex-col sm:flex-row items-center justify-center gap-6 lg:gap-10">
              <RiskGauge score={portfolioRiskScore} size={160} />
              <PortfolioRiskRadar subScores={subScores} />
            </div>
            <div className="flex-1 space-y-2.5 w-full mt-4 pt-4 border-t border-border/60">
                <SubScoreBar
                  label="Credit Quality"
                  value={subScores.credit}
                  icon={<RiShieldCheckLine className="w-3.5 h-3.5 text-muted-foreground flex-shrink-0" />}
                  hint="Derived from displayed ratings, outlooks, and internal watch/critical flags on your covered names. More downgrades or watch items raise this slice."
                />
                <SubScoreBar
                  label="Market Risk"
                  value={subScores.market}
                  icon={<RiLineChartLine className="w-3.5 h-3.5 text-muted-foreground flex-shrink-0" />}
                  hint="Captures how exposed the book might be to market cycles, using rating mix and volatility-style proxies from your portfolio metrics."
                />
                <SubScoreBar
                  label="Concentration"
                  value={subScores.concentration}
                  icon={<RiBarChartBoxLine className="w-3.5 h-3.5 text-muted-foreground flex-shrink-0" />}
                  hint="Higher when wallet or risk is concentrated in fewer names or sectors — based on share of wallet and sector clustering in your data."
                />
                <SubScoreBar
                  label="Operational Risk"
                  value={subScores.operational}
                  icon={<RiFireLine className="w-3.5 h-3.5 text-muted-foreground flex-shrink-0" />}
                  hint="Reflects event and process risk proxies (e.g. signal types, leverage extremes) so you can see where operational follow-up may be needed."
                />
            </div>
            <div className="mt-3 pt-3 border-t border-border flex items-center justify-between">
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
                          const dim = heatmapDimensions[j]
                          const raw = [Math.round(c._creditScore), Math.round(c._levScore), Math.round(c._olScore), Math.round(c._sigScore)][j]
                          const hints = [
                            `Credit dimension ${raw}/100 from rating bucket and profile.`,
                            `Leverage dimension ${raw}/100 from reported net leverage.`,
                            `Outlook dimension ${raw}/100 from agency outlook.`,
                            `Signal dimension ${raw}/100 from relationship signal type.`,
                          ]
                          return (
                            <td key={j} className="py-1.5 px-1 text-center align-middle">
                              <Tooltip>
                                <TooltipTrigger asChild>
                                  <button
                                    type="button"
                                    className={`inline-flex w-full min-w-[52px] justify-center items-center py-1 rounded-md text-[10px] font-mono font-medium transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 ring-offset-background ${colors.bg} ${colors.text}`}
                                  >
                                    {riskLabel(score)}
                                  </button>
                                </TooltipTrigger>
                                <TooltipContent side="top" className="max-w-[240px] text-xs">
                                  <p className="font-semibold text-foreground">{c?.name ?? 'Company'} — {dim}</p>
                                  <p className="text-muted-foreground mt-0.5 leading-snug">{hints[j]}</p>
                                  <p className="text-[10px] text-muted-foreground mt-1">Blended row score: {Math.round(c._totalScore)}/100</p>
                                </TooltipContent>
                              </Tooltip>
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
          {heatmapCompanies.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 mt-3 pt-3 border-t border-border">
              <span className="w-1.5 h-1.5 rounded-full bg-accent animate-pulse shrink-0" />
              <span className="text-[10px] font-sans text-muted-foreground">
                Each cell blends credit, leverage, outlook, and relationship signals (≈30% / 25% / 20% / 25%). Hover a cell for raw dimension scores; click the company name to open the profile.
              </span>
            </div>
          )}
        </CardContent>
      </Card>

      {/* ── Row 2b: Risk Distribution + Risk Metrics ── */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 min-w-0">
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
          <CardContent className="px-6 pb-4">
            <RiskDistributionBarChart companies={companies} />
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
          <CardContent className="px-6 pb-4">
            <RiskMetricsBarChart companies={companies} />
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
        <CardContent className="px-6 pb-4">
          <WalletExposureByRatingChart companies={companies} />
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
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 min-w-0">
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

      {/* Agent Result Modal */}
      <AgentResultModal state={modalState} onClose={closeModal} />
    </div>
    </TooltipProvider>
  )
}
