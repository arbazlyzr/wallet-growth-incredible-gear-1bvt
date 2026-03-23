'use client'

import React, { useState, useMemo } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Skeleton } from '@/components/ui/skeleton'
import { callAIAgent } from '@/lib/aiAgent'
import AgentResultModal, { type AgentModalState, INITIAL_MODAL_STATE } from './AgentResultModal'
import type { PortfolioCompany } from '../page'
import {
  RiAlertLine, RiBarChartBoxLine, RiBriefcaseLine, RiGroupLine,
  RiPulseLine, RiStarLine, RiArrowRightSLine, RiShieldCheckLine,
  RiLineChartLine, RiStackLine,
  RiFlashlightLine, RiEyeLine, RiPercentLine,
  RiFlashlightFill, RiLoader4Line, RiNewspaperLine,
  RiMailSendLine, RiFileTextLine, RiHeartPulseLine,
  RiCheckboxCircleLine, RiErrorWarningLine,
  RiArrowUpLine, RiArrowDownLine
} from 'react-icons/ri'

const RISK_AGENT_ID = '69b86981b21591dc4b8e6557'

interface DashboardSectionProps {
  dashboardData: any
  loading: boolean
  onCompanyClick: (company: any) => void
  portfolioCompanies: PortfolioCompany[]
  sectorData: { sector: string; count: number; wallet: number; revenue: number; market_cap: number; percentage: number }[]
  totalWallet: number
  totalCrossSellGap: number
  avgBankShare: number
  topOpportunities: PortfolioCompany[]
  riskCompanies: PortfolioCompany[]
  signalTypes: Record<string, number>
  ratingDist: Record<string, number>
  strategicDist: Record<string, number>
  activeClients?: PortfolioCompany[]
  prospectClients?: PortfolioCompany[]
  totalExposure?: number
}

// ── Sector color mapping ──────────────────────────
function getSectorColor(sector: string): string {
  const colors: Record<string, string> = {
    'Energy': 'bg-amber-500 dark:bg-amber-600',
    'Consumer': 'bg-blue-500 dark:bg-blue-600',
    'Technology': 'bg-violet-500 dark:bg-violet-600',
    'Financial Services': 'bg-emerald-500 dark:bg-emerald-600',
    'Healthcare': 'bg-rose-500 dark:bg-rose-600',
    'Industrials': 'bg-orange-500 dark:bg-orange-600',
    'Mining': 'bg-stone-500 dark:bg-stone-600',
    'Real Estate': 'bg-teal-500 dark:bg-teal-600',
    'Utilities': 'bg-cyan-500 dark:bg-cyan-600',
    'Retail': 'bg-pink-500 dark:bg-pink-600',
  }
  return colors[sector] || 'bg-accent'
}

function getSectorTextColor(sector: string): string {
  const colors: Record<string, string> = {
    'Energy': 'text-amber-600 dark:text-amber-400',
    'Consumer': 'text-blue-600 dark:text-blue-400',
    'Technology': 'text-violet-600 dark:text-violet-400',
    'Financial Services': 'text-emerald-600 dark:text-emerald-400',
    'Healthcare': 'text-rose-600 dark:text-rose-400',
    'Industrials': 'text-orange-600 dark:text-orange-400',
    'Mining': 'text-stone-600 dark:text-stone-400',
    'Real Estate': 'text-teal-600 dark:text-teal-400',
    'Utilities': 'text-cyan-600 dark:text-cyan-400',
    'Retail': 'text-pink-600 dark:text-pink-400',
  }
  return colors[sector] || 'text-accent'
}

function getSignalTypeStyle(type: string): string {
  const t = (type ?? '').toLowerCase()
  if (t === 'critical') return 'bg-red-100 text-red-700 border border-red-200 dark:bg-red-900/30 dark:text-red-400 dark:border-red-800'
  if (t === 'watch') return 'bg-amber-100 text-amber-700 border border-amber-200 dark:bg-amber-900/30 dark:text-amber-400 dark:border-amber-800'
  if (t === 'opportunity') return 'bg-emerald-100 text-emerald-700 border border-emerald-200 dark:bg-emerald-900/30 dark:text-emerald-400 dark:border-emerald-800'
  if (t === 'active') return 'bg-blue-100 text-blue-700 border border-blue-200 dark:bg-blue-900/30 dark:text-blue-400 dark:border-blue-800'
  return 'bg-stone-100 text-stone-700 border border-stone-200 dark:bg-stone-900/30 dark:text-stone-400 dark:border-stone-800'
}

// ── Hex colors for SVG pie chart ──
function getSectorHexColor(sector: string): string {
  const colors: Record<string, string> = {
    'Energy': '#f59e0b',
    'Consumer': '#3b82f6',
    'Technology': '#8b5cf6',
    'Financial Services': '#10b981',
    'Healthcare': '#f43f5e',
    'Industrials': '#f97316',
    'Mining': '#78716c',
    'Real Estate': '#14b8a6',
    'Utilities': '#06b6d4',
    'Retail': '#ec4899',
  }
  return colors[sector] || '#6366f1'
}

// ── SVG Pie Chart Component ──
function SectorPieChart({ data, totalWalletValue }: { data: { sector: string; count: number; wallet: number; percentage: number }[]; totalWalletValue: number }) {
  const [hoveredIndex, setHoveredIndex] = React.useState<number | null>(null)
  const cx = 100
  const cy = 100
  const outerRadius = 90
  const innerRadius = 55

  if (data.length === 0) return <p className="text-sm text-muted-foreground font-sans">No sector data available.</p>

  const total = data.reduce((sum, s) => sum + s.wallet, 0)
  if (total === 0) return <p className="text-sm text-muted-foreground font-sans">No wallet data available.</p>

  let cumulativeAngle = -90
  const arcs = data.map((s, i) => {
    const sliceAngle = (s.wallet / total) * 360
    const startAngle = cumulativeAngle
    const endAngle = cumulativeAngle + sliceAngle
    cumulativeAngle = endAngle

    const startRad = (startAngle * Math.PI) / 180
    const endRad = (endAngle * Math.PI) / 180

    const x1Outer = cx + outerRadius * Math.cos(startRad)
    const y1Outer = cy + outerRadius * Math.sin(startRad)
    const x2Outer = cx + outerRadius * Math.cos(endRad)
    const y2Outer = cy + outerRadius * Math.sin(endRad)
    const x1Inner = cx + innerRadius * Math.cos(endRad)
    const y1Inner = cy + innerRadius * Math.sin(endRad)
    const x2Inner = cx + innerRadius * Math.cos(startRad)
    const y2Inner = cy + innerRadius * Math.sin(startRad)

    const largeArc = sliceAngle > 180 ? 1 : 0

    const pathD = [
      `M ${x1Outer} ${y1Outer}`,
      `A ${outerRadius} ${outerRadius} 0 ${largeArc} 1 ${x2Outer} ${y2Outer}`,
      `L ${x1Inner} ${y1Inner}`,
      `A ${innerRadius} ${innerRadius} 0 ${largeArc} 0 ${x2Inner} ${y2Inner}`,
      'Z'
    ].join(' ')

    return { pathD, color: getSectorHexColor(s.sector), sector: s.sector, percentage: s.percentage, wallet: s.wallet, count: s.count, index: i }
  })

  return (
    <div className="flex flex-col items-center gap-4">
      <div className="relative">
        <svg viewBox="0 0 200 200" width="220" height="220" className="drop-shadow-sm">
          {arcs.map((arc) => (
            <path
              key={arc.index}
              d={arc.pathD}
              fill={arc.color}
              stroke="var(--card)"
              strokeWidth="1.5"
              className="transition-all duration-200 cursor-pointer"
              opacity={hoveredIndex === null || hoveredIndex === arc.index ? 1 : 0.4}
              onMouseEnter={() => setHoveredIndex(arc.index)}
              onMouseLeave={() => setHoveredIndex(null)}
            />
          ))}
          <text x={cx} y={cy - 6} textAnchor="middle" className="fill-foreground font-serif text-[13px] font-semibold">{`\u00A3${totalWalletValue}M`}</text>
          <text x={cx} y={cy + 10} textAnchor="middle" className="fill-muted-foreground font-sans text-[8px]">Total Wallet</text>
        </svg>
      </div>

      <div className="w-full grid grid-cols-2 gap-x-4 gap-y-2">
        {data.map((s, i) => (
          <div
            key={i}
            className={`flex items-center gap-2 py-1 px-1.5 rounded-md cursor-pointer transition-all duration-150 ${hoveredIndex === i ? 'bg-secondary/60' : 'hover:bg-secondary/30'}`}
            onMouseEnter={() => setHoveredIndex(i)}
            onMouseLeave={() => setHoveredIndex(null)}
          >
            <div
              className="w-2.5 h-2.5 rounded-sm flex-shrink-0"
              style={{ backgroundColor: getSectorHexColor(s.sector) }}
            />
            <div className="min-w-0 flex-1 flex items-center justify-between gap-1">
              <span className="text-xs font-sans text-foreground truncate">{s.sector}</span>
              <div className="flex items-center gap-1.5 flex-shrink-0">
                <span className="text-[10px] font-mono text-muted-foreground">{s.count}</span>
                <span className={`text-[10px] font-mono font-medium ${getSectorTextColor(s.sector)}`}>{s.percentage}%</span>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

// ── Skeleton loading state ──────────────────────────
function SkeletonDashboard() {
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-3">
        <Card className="bg-card border-border">
          <CardContent className="p-4">
            <Skeleton className="h-3 w-24 mb-3" />
            {Array.from({ length: 3 }).map((_, i) => (
              <Skeleton key={i} className="h-12 w-full mb-2" />
            ))}
          </CardContent>
        </Card>
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-5 gap-3">
        {Array.from({ length: 5 }).map((_, i) => (
          <Card key={i} className="bg-card border-border">
            <CardContent className="p-4">
              <Skeleton className="h-3 w-20 mb-3" />
              <Skeleton className="h-7 w-16 mb-1" />
              <Skeleton className="h-3 w-12" />
            </CardContent>
          </Card>
        ))}
      </div>
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        {Array.from({ length: 2 }).map((_, i) => (
          <Card key={i} className="bg-card border-border">
            <CardContent className="p-6">
              <Skeleton className="h-5 w-40 mb-4" />
              {Array.from({ length: 4 }).map((_, j) => (
                <Skeleton key={j} className="h-16 w-full mb-3" />
              ))}
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  )
}

// ── Portfolio Health Score (Enhanced Gauge + Multi-Metric) ──────────────────────────
function PortfolioHealthScore({ companies, riskCompanies }: { companies: PortfolioCompany[]; riskCompanies: PortfolioCompany[] }) {
  if (!Array.isArray(companies) || companies.length === 0) {
    return <p className="text-sm text-muted-foreground font-sans">No portfolio data available.</p>
  }

  const total = companies.length
  const criticalCount = companies.filter(c => (c?.signal_type ?? '').toLowerCase() === 'critical').length
  const watchCount = companies.filter(c => (c?.signal_type ?? '').toLowerCase() === 'watch').length
  const negOutlookCount = companies.filter(c => (c?.rating_outlook ?? '').toLowerCase() === 'negative').length
  const highLeverageCount = companies.filter(c => (c?.leverage_ratio ?? 0) > 3.0).length
  const opportunityCount = companies.filter(c => (c?.signal_type ?? '').toLowerCase() === 'opportunity').length
  const activeCount = companies.filter(c => (c?.signal_type ?? '').toLowerCase() === 'active').length

  // Sub-scores for multi-dimension analysis
  const creditScore = Math.max(0, Math.min(100, 90 - criticalCount * 20 - watchCount * 10 - negOutlookCount * 12))
  const leverageScore = Math.max(0, Math.min(100, 95 - highLeverageCount * 15))
  const growthScore = Math.max(0, Math.min(100, 50 + opportunityCount * 6 + activeCount * 4))
  const diversificationScore = Math.max(0, Math.min(100, (() => {
    const sectors = new Set(companies.map(c => c?.sector ?? ''))
    return Math.min(sectors.size * 12, 100)
  })()))

  // Composite score
  let score = Math.round(creditScore * 0.35 + leverageScore * 0.2 + growthScore * 0.25 + diversificationScore * 0.2)
  score = Math.max(0, Math.min(100, score))

  // Color and label
  let color = '#10b981'
  let label = 'Healthy'
  let labelBg = 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400'
  if (score < 50) { color = '#ef4444'; label = 'At Risk'; labelBg = 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400' }
  else if (score < 65) { color = '#f59e0b'; label = 'Moderate'; labelBg = 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400' }
  else if (score < 80) { color = '#3b82f6'; label = 'Good'; labelBg = 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400' }

  // SVG semicircular gauge
  const cx = 120
  const cy = 110
  const r = 85
  const startAngle = -210
  const endAngle = 30
  const totalArc = endAngle - startAngle // 240 degrees
  const scoreAngle = startAngle + (score / 100) * totalArc

  // Create gauge arc path
  function polarToCartesian(centerX: number, centerY: number, radius: number, angleDeg: number) {
    const angleRad = (angleDeg * Math.PI) / 180
    return { x: centerX + radius * Math.cos(angleRad), y: centerY + radius * Math.sin(angleRad) }
  }
  function describeArc(x: number, y: number, radius: number, sA: number, eA: number) {
    const start = polarToCartesian(x, y, radius, eA)
    const end = polarToCartesian(x, y, radius, sA)
    const largeArc = eA - sA > 180 ? 1 : 0
    return `M ${start.x} ${start.y} A ${radius} ${radius} 0 ${largeArc} 0 ${end.x} ${end.y}`
  }

  const bgArc = describeArc(cx, cy, r, startAngle, endAngle)
  const scoreArc = describeArc(cx, cy, r, startAngle, scoreAngle)

  // Needle position
  const needleEnd = polarToCartesian(cx, cy, r - 18, scoreAngle)
  const needleInner = polarToCartesian(cx, cy, 15, scoreAngle)

  // Tick marks for the gauge
  const ticks = [0, 25, 50, 75, 100].map(val => {
    const angle = startAngle + (val / 100) * totalArc
    const outer = polarToCartesian(cx, cy, r + 8, angle)
    const inner = polarToCartesian(cx, cy, r + 2, angle)
    const labelPos = polarToCartesian(cx, cy, r + 18, angle)
    return { val, outer, inner, labelPos }
  })

  // Sub-metric bars
  const subMetrics = [
    { label: 'Credit Quality', score: creditScore, color: creditScore >= 70 ? '#10b981' : creditScore >= 50 ? '#f59e0b' : '#ef4444' },
    { label: 'Leverage Health', score: leverageScore, color: leverageScore >= 70 ? '#10b981' : leverageScore >= 50 ? '#f59e0b' : '#ef4444' },
    { label: 'Growth Pipeline', score: growthScore, color: growthScore >= 70 ? '#10b981' : growthScore >= 50 ? '#3b82f6' : '#f59e0b' },
    { label: 'Diversification', score: diversificationScore, color: diversificationScore >= 70 ? '#10b981' : diversificationScore >= 50 ? '#3b82f6' : '#f59e0b' },
  ]

  // Signal distribution for mini bar chart
  const signalDist = [
    { label: 'Active', count: activeCount, color: 'bg-blue-500 dark:bg-blue-400', textColor: 'text-blue-600 dark:text-blue-400' },
    { label: 'Opportunity', count: opportunityCount, color: 'bg-emerald-500 dark:bg-emerald-400', textColor: 'text-emerald-600 dark:text-emerald-400' },
    { label: 'Watch', count: watchCount, color: 'bg-amber-500 dark:bg-amber-400', textColor: 'text-amber-600 dark:text-amber-400' },
    { label: 'Critical', count: criticalCount, color: 'bg-red-500 dark:bg-red-400', textColor: 'text-red-600 dark:text-red-400' },
  ].filter(s => s.count > 0)
  const maxSignal = Math.max(...signalDist.map(s => s.count), 1)

  return (
    <div className="space-y-5">
      {/* Gauge Chart */}
      <div className="flex flex-col items-center">
        <svg viewBox="0 0 240 155" className="w-full max-w-[280px] h-auto" preserveAspectRatio="xMidYMid meet">
          {/* Gradient definition */}
          <defs>
            <linearGradient id="gaugeGrad" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#ef4444" />
              <stop offset="35%" stopColor="#f59e0b" />
              <stop offset="60%" stopColor="#3b82f6" />
              <stop offset="100%" stopColor="#10b981" />
            </linearGradient>
            <filter id="gaugeShadow" x="-5%" y="-5%" width="110%" height="110%">
              <feDropShadow dx="0" dy="1" stdDeviation="2" floodOpacity="0.15" />
            </filter>
          </defs>

          {/* Background arc */}
          <path d={bgArc} fill="none" stroke="var(--secondary)" strokeWidth="14" strokeLinecap="round" />

          {/* Colored arc (gradient) */}
          <path d={bgArc} fill="none" stroke="url(#gaugeGrad)" strokeWidth="14" strokeLinecap="round" opacity="0.2" />

          {/* Score arc */}
          <path d={scoreArc} fill="none" stroke={color} strokeWidth="14" strokeLinecap="round" filter="url(#gaugeShadow)" className="transition-all duration-1000 ease-out" />

          {/* Tick marks */}
          {ticks.map((tick) => (
            <g key={tick.val}>
              <line x1={tick.inner.x} y1={tick.inner.y} x2={tick.outer.x} y2={tick.outer.y} stroke="var(--muted-foreground)" strokeWidth="1" opacity="0.4" />
              <text x={tick.labelPos.x} y={tick.labelPos.y} textAnchor="middle" dominantBaseline="middle" className="fill-muted-foreground font-mono text-[8px]">{tick.val}</text>
            </g>
          ))}

          {/* Needle */}
          <line x1={needleInner.x} y1={needleInner.y} x2={needleEnd.x} y2={needleEnd.y} stroke="var(--foreground)" strokeWidth="2.5" strokeLinecap="round" className="transition-all duration-1000 ease-out" />
          <circle cx={cx} cy={cy} r="6" fill="var(--foreground)" />
          <circle cx={cx} cy={cy} r="3" fill="var(--card)" />

          {/* Center score */}
          <text x={cx} y={cy + 30} textAnchor="middle" className="fill-foreground font-serif text-[32px] font-bold">{score}</text>
          <text x={cx} y={cy + 44} textAnchor="middle" className="fill-muted-foreground font-sans text-[9px] uppercase tracking-widest">/100</text>
        </svg>

        {/* Status badge */}
        <span className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-sans font-medium ${labelBg} -mt-1`}>{label}</span>
      </div>

      {/* Sub-Metric Bars */}
      <div className="space-y-3">
        <span className="text-[10px] font-sans text-muted-foreground uppercase tracking-widest">Health Dimensions</span>
        {subMetrics.map((metric, i) => (
          <div key={i} className="space-y-1">
            <div className="flex items-center justify-between">
              <span className="text-xs font-sans text-muted-foreground">{metric.label}</span>
              <span className="text-xs font-mono font-medium" style={{ color: metric.color }}>{metric.score}</span>
            </div>
            <div className="w-full h-2 bg-secondary/50 rounded-full overflow-hidden">
              <div
                className="h-full rounded-full transition-all duration-700 ease-out"
                style={{ width: `${metric.score}%`, backgroundColor: metric.color }}
              />
            </div>
          </div>
        ))}
      </div>

      {/* Signal Distribution */}
      <div className="space-y-2">
        <span className="text-[10px] font-sans text-muted-foreground uppercase tracking-widest">Signal Distribution</span>
        {signalDist.map((sig, i) => (
          <div key={i} className="flex items-center gap-3">
            <span className="text-xs font-sans text-muted-foreground w-[72px] flex-shrink-0">{sig.label}</span>
            <div className="flex-1 h-4 bg-secondary/30 rounded overflow-hidden relative">
              <div
                className={`h-full rounded transition-all duration-500 ${sig.color}`}
                style={{ width: `${(sig.count / maxSignal) * 100}%` }}
              />
              <span className="absolute inset-0 flex items-center pl-2 text-[10px] font-mono text-foreground/80">{sig.count}</span>
            </div>
          </div>
        ))}
      </div>

      {/* Risk Indicator Row */}
      <div className="grid grid-cols-2 gap-2">
        <div className="p-2.5 rounded-lg border border-border bg-secondary/20">
          <span className="text-[10px] font-sans text-muted-foreground uppercase tracking-wide">Neg. Outlook</span>
          <div className="flex items-center gap-1.5 mt-1">
            <RiArrowDownLine className="w-3.5 h-3.5 text-red-500 dark:text-red-400" />
            <span className="text-base font-serif font-semibold text-foreground">{negOutlookCount}</span>
            <span className="text-xs font-sans text-muted-foreground">/ {total}</span>
          </div>
        </div>
        <div className="p-2.5 rounded-lg border border-border bg-secondary/20">
          <span className="text-[10px] font-sans text-muted-foreground uppercase tracking-wide">High Leverage</span>
          <div className="flex items-center gap-1.5 mt-1">
            <RiArrowDownLine className="w-3.5 h-3.5 text-amber-500 dark:text-amber-400" />
            <span className="text-base font-serif font-semibold text-foreground">{highLeverageCount}</span>
            <span className="text-xs font-sans text-muted-foreground">&gt;3.0x</span>
          </div>
        </div>
      </div>
    </div>
  )
}

// ── News Feed Item ──────────────────────────
function NewsFeedItem({ headline, source, impact, onClick }: { headline: string; source: string; impact: string; onClick?: () => void }) {
  const sourceColorMap: Record<string, string> = {
    'Financial Times': 'bg-rose-100 text-rose-700 border-rose-200 dark:bg-rose-900/30 dark:text-rose-400 dark:border-rose-800',
    'Bloomberg': 'bg-violet-100 text-violet-700 border-violet-200 dark:bg-violet-900/30 dark:text-violet-400 dark:border-violet-800',
    'Reuters': 'bg-orange-100 text-orange-700 border-orange-200 dark:bg-orange-900/30 dark:text-orange-400 dark:border-orange-800',
    'Wall Street Journal': 'bg-stone-100 text-stone-700 border-stone-200 dark:bg-stone-900/30 dark:text-stone-400 dark:border-stone-800',
    'Internal KB': 'bg-emerald-100 text-emerald-700 border-emerald-200 dark:bg-emerald-900/30 dark:text-emerald-400 dark:border-emerald-800',
  }
  const sourceClass = sourceColorMap[source] || 'bg-accent/10 text-accent border-accent/20'

  return (
    <div
      className="flex items-start gap-3 p-3 rounded-lg border border-border bg-secondary/20 hover:bg-secondary/40 cursor-pointer transition-colors"
      onClick={onClick}
    >
      <RiNewspaperLine className="w-4 h-4 text-accent mt-0.5 flex-shrink-0" />
      <div className="min-w-0 flex-1">
        <p className="text-sm font-sans text-foreground leading-snug">{headline}</p>
        <div className="flex items-center gap-2 mt-1.5">
          <span className={`inline-flex items-center text-[10px] font-sans font-medium px-1.5 py-0.5 rounded border ${sourceClass}`}>{source}</span>
          <span className="text-xs font-sans text-muted-foreground">{impact}</span>
        </div>
      </div>
    </div>
  )
}

// ── KPI Card ──────────────────────────
function KPICard({ title, value, subtitle, icon, accentColor }: {
  title: string
  value: string
  subtitle?: string
  icon: React.ReactNode
  accentColor?: string
}) {
  return (
    <Card className="bg-card border-border hover:shadow-md transition-shadow">
      <CardContent className="p-4">
        <div className="flex items-center justify-between mb-2">
          <span className="text-muted-foreground text-[10px] font-sans uppercase tracking-widest">{title}</span>
          <span className={accentColor ?? 'text-accent'}>{icon}</span>
        </div>
        <div className="font-serif text-xl font-semibold text-foreground tracking-tight">{value}</div>
        {subtitle && (
          <p className="text-xs font-sans text-muted-foreground mt-1">{subtitle}</p>
        )}
      </CardContent>
    </Card>
  )
}

// ── Concentration Heatmap ──────────────────────────
function ConcentrationHeatmap({ companies, onCompanyClick }: { companies: PortfolioCompany[]; onCompanyClick: (c: any) => void }) {
  const PRODUCT_COLS = ['Trade Finance', 'FX Hedging', 'Credit Facility', 'Cash Management', 'ESG-Linked', 'Supply Chain']

  function getProductLevel(co: PortfolioCompany, product: string): 'held' | 'gap' | 'need' | 'none' {
    const existing = Array.isArray(co?.existing_products_likely) ? co.existing_products_likely : []
    const notHeld = Array.isArray(co?.products_not_held) ? co.products_not_held : []
    const needs = Array.isArray(co?.banking_needs) ? co.banking_needs : []
    const pLower = product.toLowerCase()
    if (existing.some(p => p.toLowerCase().includes(pLower) || pLower.split(' ').every(w => p.toLowerCase().includes(w)))) return 'held'
    if (notHeld.some(p => p.toLowerCase().includes(pLower) || pLower.split(' ').every(w => p.toLowerCase().includes(w)))) return 'gap'
    if (needs.some(n => n.toLowerCase().includes(pLower) || pLower.split(' ').every(w => n.toLowerCase().includes(w)))) return 'need'
    return 'none'
  }

  function getCellStyle(co: PortfolioCompany, product: string): { bg: string; text: string; label: string } {
    const level = getProductLevel(co, product)
    const st = (co?.signal_type ?? '').toLowerCase()
    const outlook = (co?.rating_outlook ?? '').toLowerCase()

    if (level === 'held') {
      if (st === 'critical' || outlook === 'negative') return { bg: 'bg-red-500 dark:bg-red-600', text: 'text-white', label: 'Crit' }
      if (st === 'watch') return { bg: 'bg-amber-400 dark:bg-amber-500', text: 'text-amber-950 dark:text-amber-950', label: 'High' }
      return { bg: 'bg-emerald-400 dark:bg-emerald-500', text: 'text-emerald-950 dark:text-emerald-950', label: 'Low' }
    }
    if (level === 'gap') {
      return { bg: 'bg-yellow-300 dark:bg-yellow-500', text: 'text-yellow-900 dark:text-yellow-950', label: 'Gap' }
    }
    if (level === 'need') {
      return { bg: 'bg-sky-200 dark:bg-sky-700', text: 'text-sky-800 dark:text-sky-100', label: 'Need' }
    }
    return { bg: 'bg-secondary/40', text: 'text-muted-foreground/40', label: '--' }
  }

  const sortedCompanies = useMemo(() => {
    const signalOrder: Record<string, number> = { critical: 0, watch: 1, opportunity: 2, active: 3 }
    return [...companies]
      .sort((a, b) => {
        const aOrder = signalOrder[(a?.signal_type ?? '').toLowerCase()] ?? 4
        const bOrder = signalOrder[(b?.signal_type ?? '').toLowerCase()] ?? 4
        if (aOrder !== bOrder) return aOrder - bOrder
        return (b?.wallet_estimate_gbp_m ?? 0) - (a?.wallet_estimate_gbp_m ?? 0)
      })
      .slice(0, 12)
  }, [companies])

  function shortName(name: string): string {
    const words = name.split(/\s+/)
    if (words.length <= 2) return name
    const filtered = words.filter(w => !['plc', 'ltd', 'limited', 'group', 'holdings', 'public'].includes(w.toLowerCase()))
    return filtered.slice(0, 2).join(' ')
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-[10px] font-sans border-collapse">
        <thead>
          <tr>
            <th className="text-left py-2 px-2 text-muted-foreground uppercase tracking-wider font-medium border-b border-border sticky left-0 bg-card z-10 min-w-[100px]">Company</th>
            {PRODUCT_COLS.map(col => (
              <th key={col} className="text-center py-2 px-1.5 text-muted-foreground uppercase tracking-wider font-medium border-b border-border whitespace-nowrap">{col.replace('Finance', 'Fin').replace('Management', 'Mgmt').replace('Facility', 'Fac').replace('Linked', 'Link').replace('Supply Chain', 'SCF')}</th>
            ))}
            <th className="text-center py-2 px-1.5 text-muted-foreground uppercase tracking-wider font-medium border-b border-border">Signal</th>
          </tr>
        </thead>
        <tbody>
          {sortedCompanies.map((co, i) => {
            const signalStyle = getSignalTypeStyle(co?.signal_type ?? '')
            return (
              <tr
                key={co?.id ?? i}
                className="hover:bg-secondary/30 transition-colors cursor-pointer"
                onClick={() => onCompanyClick({ company_name: co?.name, sector: co?.sector })}
              >
                <td className="py-1.5 px-2 font-medium text-foreground border-b border-border/50 sticky left-0 bg-card z-10 truncate max-w-[120px]" title={co?.name ?? ''}>
                  {shortName(co?.name ?? 'Unknown')}
                </td>
                {PRODUCT_COLS.map(col => {
                  const style = getCellStyle(co, col)
                  return (
                    <td key={col} className="py-1.5 px-1 border-b border-border/50 text-center">
                      <span className={`inline-flex items-center justify-center w-full py-1 rounded text-[9px] font-mono font-semibold ${style.bg} ${style.text}`}>
                        {style.label}
                      </span>
                    </td>
                  )
                })}
                <td className="py-1.5 px-1 border-b border-border/50 text-center">
                  <span className={`inline-flex items-center px-1.5 py-0.5 rounded text-[9px] font-medium ${signalStyle}`}>
                    {(co?.signal_type ?? '--').charAt(0).toUpperCase() + (co?.signal_type ?? '--').slice(1)}
                  </span>
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>

      <div className="flex items-center gap-3 mt-3 flex-wrap">
        {[
          { label: 'Held (At Risk)', bg: 'bg-red-500' },
          { label: 'Held (Watch)', bg: 'bg-amber-400' },
          { label: 'Held (Stable)', bg: 'bg-emerald-400' },
          { label: 'Gap (Opportunity)', bg: 'bg-yellow-300' },
          { label: 'Need', bg: 'bg-sky-200' },
        ].map(item => (
          <div key={item.label} className="flex items-center gap-1">
            <span className={`w-3 h-2.5 rounded-sm ${item.bg}`} />
            <span className="text-[10px] font-sans text-muted-foreground">{item.label}</span>
          </div>
        ))}
      </div>
    </div>
  )
}

// ── Main component ──────────────────────────
export default function DashboardSection({
  dashboardData,
  loading,
  onCompanyClick,
  portfolioCompanies,
  sectorData,
  totalWallet,
  totalCrossSellGap,
  avgBankShare,
  topOpportunities,
  riskCompanies,
  signalTypes,
  ratingDist,
  strategicDist,
  activeClients,
  prospectClients,
  totalExposure,
}: DashboardSectionProps) {
  const [modalState, setModalState] = useState<AgentModalState>(INITIAL_MODAL_STATE)

  const handleAgentAction = async (companyName: string, type: string, prompt: string) => {
    setModalState({ open: true, companyName, actionType: type, loading: true, result: null })
    try {
      const result = await callAIAgent(prompt, RISK_AGENT_ID)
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
    } catch (err) {
      setModalState(prev => ({ ...prev, loading: false, result: 'Failed to generate report. Please try again.' }))
    }
  }

  const closeModal = () => setModalState(INITIAL_MODAL_STATE)

  // All derived values and useMemo hooks MUST be above any early returns
  // to satisfy React's Rules of Hooks (consistent hook count every render)
  const hasData = Array.isArray(portfolioCompanies) && portfolioCompanies.length > 0
  const safeSectorData = Array.isArray(sectorData) ? sectorData : []
  const safeTopOps = Array.isArray(topOpportunities) ? topOpportunities : []
  const safeRiskCompanies = Array.isArray(riskCompanies) ? riskCompanies : []

  // AI dashboard data
  const aiTopOps = Array.isArray(dashboardData?.top_opportunities) ? dashboardData.top_opportunities : []
  const aiRisks = Array.isArray(dashboardData?.risk_alerts) ? dashboardData.risk_alerts : []
  const aiProspects = Array.isArray(dashboardData?.prospects) ? dashboardData.prospects : []

  // ── Build News Feed from AI data + portfolio signals ──
  const newsItems = useMemo(() => {
    const items: { headline: string; source: string; impact: string; company?: string; sector?: string }[] = []

    // From AI risk alerts
    if (Array.isArray(aiRisks)) {
      aiRisks.slice(0, 2).forEach((r: any) => {
        items.push({
          headline: `${r?.company ?? 'Company'}: ${r?.description ?? 'Risk alert triggered'}`,
          source: r?.source ?? 'Internal KB',
          impact: r?.recommended_action ?? r?.severity ?? '',
          company: r?.company,
          sector: '',
        })
      })
    }

    // From AI opportunities
    if (Array.isArray(aiTopOps)) {
      aiTopOps.slice(0, 2).forEach((op: any) => {
        items.push({
          headline: `${op?.company_name ?? 'Company'}: ${op?.recommended_action ?? op?.justification ?? 'New opportunity identified'}`,
          source: op?.source ?? 'Internal KB',
          impact: `Est. wallet: ${op?.estimated_wallet ?? 'N/A'}`,
          company: op?.company_name,
          sector: op?.sector ?? '',
        })
      })
    }

    // From portfolio signals: critical/watch companies
    if (items.length < 5 && Array.isArray(portfolioCompanies)) {
      const signalCompanies = portfolioCompanies
        .filter(c => {
          const st = (c?.signal_type ?? '').toLowerCase()
          return (st === 'critical' || st === 'watch') && !items.some(item => item.company?.toLowerCase() === c.name.toLowerCase())
        })
        .slice(0, 5 - items.length)

      signalCompanies.forEach(c => {
        const risks = Array.isArray(c?.risks) ? c.risks : []
        items.push({
          headline: `${c.name}: ${c.signal} -- ${risks[0] ?? 'Monitoring required'}`,
          source: 'Internal KB',
          impact: `Rating: ${c.sp_rating}, Outlook: ${c.rating_outlook}`,
          company: c.name,
          sector: c.sector,
        })
      })
    }

    // Fill remaining with upcoming events
    if (items.length < 5 && Array.isArray(portfolioCompanies)) {
      const eventCompanies = portfolioCompanies
        .filter(c => Array.isArray(c?.upcoming_events) && c.upcoming_events.length > 0 && !items.some(item => item.company?.toLowerCase() === c.name.toLowerCase()))
        .slice(0, 5 - items.length)

      eventCompanies.forEach(c => {
        items.push({
          headline: `${c.name}: ${c.upcoming_events[0]}`,
          source: 'Internal KB',
          impact: `Wallet: \u00A3${c.wallet_estimate_gbp_m}M`,
          company: c.name,
          sector: c.sector,
        })
      })
    }

    return items.slice(0, 5)
  }, [aiRisks, aiTopOps, portfolioCompanies])

  // ── Build unified opportunities list (merge AI + portfolio data) ──
  const unifiedOpportunities = useMemo(() => {
    const opps: {
      company: string
      sector: string
      title: string
      rationale: string
      confidence?: number
      revenueEstimate: string
      wallet: number
      gap: number
      bankShare: number
      signalType: string
    }[] = []

    // Primary source: portfolio companies sorted by gap
    safeTopOps.forEach(co => {
      const topOp = Array.isArray(co?.top_opportunities) && co.top_opportunities.length > 0 ? co.top_opportunities[0] : null
      opps.push({
        company: co?.name ?? 'Unknown',
        sector: co?.sector ?? '',
        title: topOp?.opportunity ?? 'Wallet growth opportunity',
        rationale: topOp?.rationale ?? '',
        confidence: topOp?.confidence_pct,
        revenueEstimate: topOp?.revenue_potential_gbp ?? '',
        wallet: co?.wallet_estimate_gbp_m ?? 0,
        gap: co?.cross_sell_gap_gbp_m ?? 0,
        bankShare: co?.bank_share_est_pct ?? 0,
        signalType: co?.signal_type ?? '',
      })
    })

    return opps
  }, [safeTopOps])

  // Early returns AFTER all hooks
  if (loading) return <SkeletonDashboard />

  if (!hasData && !dashboardData) {
    return (
      <div className="space-y-6">
        <Card className="bg-card border-border">
          <CardContent className="p-8 text-center">
            <RiBarChartBoxLine className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
            <h3 className="font-serif text-base font-medium text-foreground mb-2">Loading Portfolio Insights</h3>
            <p className="text-sm font-sans text-muted-foreground mb-4">The AI agents are analyzing your knowledge base data to generate real-time portfolio insights.</p>
            <p className="text-xs font-sans text-muted-foreground">This typically takes 30-60 seconds on first load. Click &quot;Analyze&quot; in the header to refresh.</p>
          </CardContent>
        </Card>
        <SkeletonDashboard />
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* ═══ 1. LIVE PORTFOLIO INTELLIGENCE ═══ */}
      {newsItems.length > 0 && (
        <Card className="bg-card border-border overflow-hidden">
          <CardHeader className="pb-2">
            <CardTitle className="font-sans text-sm font-medium flex items-center gap-2">
              <RiPulseLine className="w-4 h-4 text-accent" />
              Live Portfolio Intelligence
              <span className="ml-2 flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                <span className="text-[10px] font-sans text-emerald-600 dark:text-emerald-400 font-normal">Live</span>
              </span>
              <span className="ml-auto text-xs font-sans text-muted-foreground font-normal">{newsItems.length} updates</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="px-5 pb-5">
            <div className="relative overflow-hidden group">
              <div className="flex gap-3 animate-scroll group-hover:[animation-play-state:paused]">
                {[...newsItems, ...newsItems].map((item, i) => {
                  const sourceColorMap: Record<string, string> = {
                    'Financial Times': 'bg-rose-100 text-rose-700 border-rose-200 dark:bg-rose-900/30 dark:text-rose-400 dark:border-rose-800',
                    'Bloomberg': 'bg-violet-100 text-violet-700 border-violet-200 dark:bg-violet-900/30 dark:text-violet-400 dark:border-violet-800',
                    'Reuters': 'bg-orange-100 text-orange-700 border-orange-200 dark:bg-orange-900/30 dark:text-orange-400 dark:border-orange-800',
                    'Wall Street Journal': 'bg-stone-100 text-stone-700 border-stone-200 dark:bg-stone-900/30 dark:text-stone-400 dark:border-stone-800',
                    'Internal KB': 'bg-emerald-100 text-emerald-700 border-emerald-200 dark:bg-emerald-900/30 dark:text-emerald-400 dark:border-emerald-800',
                  }
                  const sourceClass = sourceColorMap[item.source] || 'bg-accent/10 text-accent border-accent/20'
                  return (
                    <div
                      key={`news-${i}`}
                      className="min-w-[280px] max-w-[320px] flex-shrink-0 bg-secondary/20 border border-border rounded-xl p-4 hover:bg-secondary/40 hover:shadow-md cursor-pointer transition-all"
                      onClick={() => {
                        if (item.company) onCompanyClick({ company_name: item.company, sector: item.sector })
                      }}
                    >
                      <div className="flex items-start gap-2 mb-2">
                        <RiNewspaperLine className="w-4 h-4 text-accent mt-0.5 flex-shrink-0" />
                        <p className="text-sm font-sans text-foreground leading-snug line-clamp-2">{item.headline}</p>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className={`inline-flex items-center text-[10px] font-sans font-medium px-1.5 py-0.5 rounded border ${sourceClass}`}>{item.source}</span>
                        <span className="text-[10px] font-sans text-muted-foreground truncate">{item.impact}</span>
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* ═══ 2. KPI SUMMARY ROW ═══ */}
      <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-5 gap-3">
        <KPICard
          title="Portfolio Wallet"
          value={`\u00A3${totalWallet ?? 0}M`}
          subtitle="Total estimated wallet"
          icon={<RiBriefcaseLine className="w-5 h-5" />}
        />
        <KPICard
          title="Wallet Growth Gap"
          value={`\u00A3${totalCrossSellGap ?? 0}M`}
          subtitle="Uncaptured revenue"
          icon={<RiLineChartLine className="w-5 h-5" />}
          accentColor="text-emerald-600 dark:text-emerald-400"
        />
        <KPICard
          title="Active Clients"
          value={String(Array.isArray(portfolioCompanies) ? portfolioCompanies.length : 0)}
          subtitle={`${Array.isArray(prospectClients) ? prospectClients.length : 0} prospects in pipeline`}
          icon={<RiGroupLine className="w-5 h-5" />}
          accentColor="text-blue-600 dark:text-blue-400"
        />
        <KPICard
          title="Total Exposure"
          value={`\u00A3${totalExposure ?? Math.round((totalWallet ?? 0) * (avgBankShare ?? 0) / 100)}M`}
          subtitle={`${avgBankShare ?? 0}% average bank share`}
          icon={<RiPercentLine className="w-5 h-5" />}
          accentColor="text-violet-600 dark:text-violet-400"
        />
        <KPICard
          title="Risk Alerts"
          value={String(safeRiskCompanies.length)}
          subtitle={safeRiskCompanies.length > 0 ? 'Require attention' : 'No active alerts'}
          icon={<RiAlertLine className="w-5 h-5" />}
          accentColor={safeRiskCompanies.length > 0 ? 'text-red-600 dark:text-red-400' : 'text-emerald-600 dark:text-emerald-400'}
        />
      </div>

      {/* ═══ 3. ACTIONABLE OPPORTUNITIES (Unified) ═══ */}
      <Card className="bg-card border-border">
        <CardHeader className="pb-2">
          <CardTitle className="font-serif text-sm font-medium flex items-center gap-2">
            <RiStarLine className="w-4 h-4 text-accent" />
            Actionable Opportunities
            <span className="ml-auto text-xs font-sans text-muted-foreground font-normal">{unifiedOpportunities.length} opportunities</span>
          </CardTitle>
        </CardHeader>
        <CardContent className="px-5 pb-5">
          <ScrollArea className="max-h-[480px]">
            {/* Table header */}
            {unifiedOpportunities.length > 0 && (
              <div className="grid grid-cols-12 gap-2 px-3 py-1.5 text-[10px] font-sans text-muted-foreground uppercase tracking-wider border-b border-border mb-1 sticky top-0 bg-card z-10">
                <div className="col-span-3">Company</div>
                <div className="col-span-3">Opportunity</div>
                <div className="col-span-1 text-right">Gap</div>
                <div className="col-span-1">Conf.</div>
                <div className="col-span-4 text-right">Actions</div>
              </div>
            )}
            <div className="space-y-1">
              {unifiedOpportunities.map((opp, i) => {
                const confidence = opp.confidence ?? 0
                return (
                  <div key={i} className="group">
                    <div className="grid grid-cols-12 gap-2 items-center px-3 py-2.5 rounded-lg hover:bg-secondary/40 transition-colors">
                      {/* Company */}
                      <div className="col-span-3">
                        <button
                          onClick={() => onCompanyClick({ company_name: opp.company, sector: opp.sector })}
                          className="text-left"
                        >
                          <span className="text-xs font-sans font-medium text-foreground hover:text-accent transition-colors block truncate">{opp.company}</span>
                          <span className="text-[10px] font-sans text-muted-foreground">{opp.sector}</span>
                        </button>
                      </div>

                      {/* Opportunity title */}
                      <div className="col-span-3">
                        <span className="text-xs font-sans text-foreground block truncate" title={opp.title}>{opp.title}</span>
                        <span className="text-[10px] font-mono text-accent">{opp.revenueEstimate}</span>
                      </div>

                      {/* Gap */}
                      <div className="col-span-1 text-right">
                        <span className="text-xs font-mono text-emerald-600 dark:text-emerald-400 font-medium">{`\u00A3${opp.gap}M`}</span>
                      </div>

                      {/* Confidence */}
                      <div className="col-span-1">
                        <div className="flex items-center gap-1">
                          <div className="flex-1 h-1.5 bg-secondary/50 rounded-full overflow-hidden max-w-[40px]">
                            <div
                              className={`h-full rounded-full transition-all duration-500 ${confidence >= 80 ? 'bg-emerald-500' : confidence >= 60 ? 'bg-amber-500' : 'bg-red-400'}`}
                              style={{ width: `${confidence}%` }}
                            />
                          </div>
                          <span className="text-[10px] font-mono text-muted-foreground">{confidence}%</span>
                        </div>
                      </div>

                      {/* Action Buttons */}
                      <div className="col-span-4 flex items-center justify-end gap-1.5">
                        <button
                          onClick={(e) => {
                            e.stopPropagation()
                            handleAgentAction(
                              opp.company,
                              'prepare_pitch',
                              `Prepare a pitch strategy for ${opp.company}. Sector: ${opp.sector}. Current wallet: ${opp.wallet}M GBP, opportunity gap: ${opp.gap}M GBP, bank share: ${opp.bankShare}%. Top opportunity: ${opp.title} with ${confidence}% confidence (${opp.revenueEstimate}). Include: key talking points, recommended products, timing, and approach strategy. Rationale: ${opp.rationale}`
                            )
                          }}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[10px] font-sans bg-emerald-50 text-emerald-600 hover:bg-emerald-100 dark:bg-emerald-900/20 dark:text-emerald-400 dark:hover:bg-emerald-900/30 transition-colors border border-emerald-200 dark:border-emerald-800"
                        >
                          <RiFlashlightFill className="w-3 h-3" />Pitch
                        </button>
                        <button
                          onClick={(e) => {
                            e.stopPropagation()
                            handleAgentAction(
                              opp.company,
                              'draft_email',
                              `Draft a professional outreach email to the relationship contact at ${opp.company} regarding the opportunity: "${opp.title}". Context: ${opp.rationale}. Revenue potential: ${opp.revenueEstimate}. The email should be warm, professional, and suggest a meeting to discuss. Sign off as Sarah Chen, Director, Energy & Natural Resources.`
                            )
                          }}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[10px] font-sans bg-blue-50 text-blue-600 hover:bg-blue-100 dark:bg-blue-900/20 dark:text-blue-400 dark:hover:bg-blue-900/30 transition-colors border border-blue-200 dark:border-blue-800"
                        >
                          <RiMailSendLine className="w-3 h-3" />Email
                        </button>
                        <button
                          onClick={(e) => {
                            e.stopPropagation()
                            handleAgentAction(
                              opp.company,
                              'generate_report',
                              `Generate a comprehensive opportunity report for ${opp.company}. Include: 1) Company overview and sector positioning, 2) Current banking relationship (wallet: ${opp.wallet}M, bank share: ${opp.bankShare}%), 3) Opportunity analysis: "${opp.title}" - ${opp.rationale}, estimated revenue: ${opp.revenueEstimate}, 4) Competitive landscape, 5) Risk assessment, 6) Recommended next steps and timeline. Format as a professional internal memo.`
                            )
                          }}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[10px] font-sans bg-violet-50 text-violet-600 hover:bg-violet-100 dark:bg-violet-900/20 dark:text-violet-400 dark:hover:bg-violet-900/30 transition-colors border border-violet-200 dark:border-violet-800"
                        >
                          <RiFileTextLine className="w-3 h-3" />Report
                        </button>
                        <button
                          onClick={() => onCompanyClick({ company_name: opp.company, sector: opp.sector })}
                          className="inline-flex items-center gap-0.5 px-1.5 py-1 rounded-md text-[10px] font-sans text-muted-foreground hover:text-accent hover:bg-secondary/50 transition-colors"
                        >
                          <RiArrowRightSLine className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    {/* Expanded rationale on hover */}
                    {opp.rationale && (
                      <div className="px-3 pb-1 max-h-0 group-hover:max-h-12 overflow-hidden transition-all duration-200 opacity-0 group-hover:opacity-100">
                        <p className="text-[11px] font-sans text-muted-foreground pl-3 border-l-2 border-accent/30">{opp.rationale}</p>
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
            {unifiedOpportunities.length === 0 && (
              <p className="text-sm text-muted-foreground font-sans text-center py-6">No opportunities data available. Click &quot;Analyze&quot; to refresh.</p>
            )}
          </ScrollArea>
        </CardContent>
      </Card>

      {/* ═══ 4. TWO COLUMN: Portfolio Health + Sector Distribution ═══ */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">

        {/* ── Portfolio Health Score ── */}
        <Card className="bg-card border-border">
          <CardHeader className="pb-2">
            <CardTitle className="font-serif text-sm font-medium flex items-center gap-2">
              <RiHeartPulseLine className="w-4 h-4 text-accent" />
              Portfolio Health Score
              <span className="ml-auto text-xs font-sans text-muted-foreground font-normal">
                {Array.isArray(portfolioCompanies) ? portfolioCompanies.length : 0} companies
              </span>
            </CardTitle>
          </CardHeader>
          <CardContent className="px-5 pb-5">
            <PortfolioHealthScore
              companies={Array.isArray(portfolioCompanies) ? portfolioCompanies : []}
              riskCompanies={safeRiskCompanies}
            />
          </CardContent>
        </Card>

        {/* ── Sector Distribution (Pie Chart) ── */}
        <Card className="bg-card border-border">
          <CardHeader className="pb-2">
            <CardTitle className="font-serif text-sm font-medium flex items-center gap-2">
              <RiStackLine className="w-4 h-4 text-accent" />
              Sector Distribution
              <span className="ml-auto text-xs font-sans text-muted-foreground font-normal">{safeSectorData.length} sectors</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="px-5 pb-5">
            <SectorPieChart data={safeSectorData} totalWalletValue={totalWallet ?? 0} />
          </CardContent>
        </Card>
      </div>

      {/* ═══ 5. PRODUCT CONCENTRATION HEATMAP ═══ */}
      <Card className="bg-card border-border">
        <CardHeader className="pb-2">
          <CardTitle className="font-serif text-sm font-medium flex items-center gap-2">
            <RiBarChartBoxLine className="w-4 h-4 text-accent" />
            Product Concentration
            <span className="ml-auto text-xs font-sans text-muted-foreground font-normal">Product exposure by client -- Green = held, Yellow = gap (opportunity)</span>
          </CardTitle>
        </CardHeader>
        <CardContent className="px-5 pb-5">
          <ConcentrationHeatmap companies={Array.isArray(portfolioCompanies) ? portfolioCompanies : []} onCompanyClick={onCompanyClick} />
        </CardContent>
      </Card>

      {/* ═══ 6. AI RISK ALERTS (condensed, below the fold) ═══ */}
      {safeRiskCompanies.length > 0 && (
        <Card className="bg-card border-border border-l-4 border-l-red-500 dark:border-l-red-700">
          <CardHeader className="pb-2">
            <CardTitle className="font-serif text-sm font-medium flex items-center gap-2">
              <RiAlertLine className="w-4 h-4 text-red-600 dark:text-red-400" />
              Risk Watchlist
              <span className="ml-auto text-xs font-sans text-muted-foreground font-normal">{safeRiskCompanies.length} companies</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="px-5 pb-5">
            <div className="space-y-2">
              {safeRiskCompanies.map((co, i) => {
                const risks = Array.isArray(co?.risks) ? co.risks : []
                const st = (co?.signal_type ?? '').toLowerCase()
                const isCritical = st === 'critical'
                return (
                  <div
                    key={co?.id ?? i}
                    className={`flex items-start gap-3 p-3 rounded-lg border ${isCritical ? 'border-red-200 bg-red-50/50 dark:border-red-900/30 dark:bg-red-900/10' : 'border-amber-200 bg-amber-50/50 dark:border-amber-900/30 dark:bg-amber-900/10'} hover:shadow-sm cursor-pointer transition-all`}
                    onClick={() => onCompanyClick({ company_name: co?.name, sector: co?.sector })}
                  >
                    <div className={`w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 mt-0.5 ${isCritical ? 'bg-red-100 dark:bg-red-900/30' : 'bg-amber-100 dark:bg-amber-900/30'}`}>
                      {isCritical ? <RiErrorWarningLine className="w-4 h-4 text-red-600 dark:text-red-400" /> : <RiShieldCheckLine className="w-4 h-4 text-amber-600 dark:text-amber-400" />}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 mb-0.5">
                        <span className="text-sm font-sans font-medium text-foreground">{co?.name ?? 'Unknown'}</span>
                        <span className={`inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-medium ${getSignalTypeStyle(co?.signal_type ?? '')}`}>
                          {(co?.signal_type ?? '').charAt(0).toUpperCase() + (co?.signal_type ?? '').slice(1)}
                        </span>
                        <span className="text-[10px] font-mono text-muted-foreground">{co?.sp_rating ?? 'NR'} / {co?.rating_outlook ?? 'N/A'}</span>
                      </div>
                      {risks.length > 0 && (
                        <p className="text-xs font-sans text-muted-foreground">{risks[0]}{risks.length > 1 ? ` (+${risks.length - 1} more)` : ''}</p>
                      )}
                    </div>
                    <div className="flex items-center gap-1.5 flex-shrink-0">
                      <span className="text-xs font-mono text-foreground">{`\u00A3${co?.wallet_estimate_gbp_m ?? 0}M`}</span>
                      <RiArrowRightSLine className="w-4 h-4 text-muted-foreground" />
                    </div>
                  </div>
                )
              })}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Agent Result Modal */}
      <AgentResultModal state={modalState} onClose={closeModal} />
    </div>
  )
}
