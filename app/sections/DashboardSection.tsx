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
  RiPercentLine,
  RiFlashlightFill, RiNewspaperLine,
  RiMailSendLine, RiFileTextLine, RiHeartPulseLine,
  RiCheckboxCircleLine, RiErrorWarningLine,
  RiArrowDownLine,
  RiBuilding2Line,
  RiInformationLine,
  RiExternalLinkLine
} from 'react-icons/ri'

const RISK_AGENT_ID = '69b86981b21591dc4b8e6557'
const WEB_RESEARCH_AGENT_ID = '69b8e4c461719483452b2061'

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

// ── InfoTooltip ──
function InfoTooltip({ text }: { text: string }) {
  const [show, setShow] = React.useState(false)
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

// ── SVG Pie Chart Component (with drill-down and sector comparisons) ──
function SectorPieChart({ data, totalWalletValue, portfolioCompanies }: { data: { sector: string; count: number; wallet: number; percentage: number }[]; totalWalletValue: number; portfolioCompanies?: PortfolioCompany[] }) {
  const [hoveredIndex, setHoveredIndex] = React.useState<number | null>(null)
  const [expandedSector, setExpandedSector] = React.useState<string | null>(null)
  const cx = 90
  const cy = 90
  const outerRadius = 80
  const innerRadius = 50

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

    const midAngle = (startAngle + endAngle) / 2
    const midRad = (midAngle * Math.PI) / 180
    const explodeX = 4 * Math.cos(midRad)
    const explodeY = 4 * Math.sin(midRad)

    return { pathD, color: getSectorHexColor(s.sector), sector: s.sector, percentage: s.percentage, wallet: s.wallet, count: s.count, index: i, explodeX, explodeY }
  })

  // Get companies for a given sector
  const getCompaniesInSector = (sector: string) => {
    if (!Array.isArray(portfolioCompanies)) return []
    return portfolioCompanies
      .filter(c => (c?.sector ?? '') === sector)
      .map(c => ({ name: c?.name ?? '', wallet: c?.wallet_estimate_gbp_m ?? 0, bankShare: c?.bank_share_est_pct ?? 0, gap: c?.cross_sell_gap_gbp_m ?? 0 }))
      .sort((a, b) => b.wallet - a.wallet)
  }

  const maxCount = data.length > 0 ? Math.max(...data.map(s => s.count)) : 1

  return (
    <div className="space-y-3">
      {/* Chart + Legend side by side */}
      <div className="flex items-start gap-4">
        {/* Donut Chart - Compact */}
        <div className="flex-shrink-0">
          <svg viewBox="-10 -10 200 200" width="180" height="180" className="drop-shadow-sm">
            {arcs.map((arc) => (
              <path
                key={arc.index}
                d={arc.pathD}
                fill={arc.color}
                stroke="var(--card)"
                strokeWidth="1.5"
                className="transition-all duration-300 cursor-pointer"
                style={{ filter: hoveredIndex === arc.index ? 'brightness(1.12) saturate(1.15)' : 'none' }}
                opacity={hoveredIndex === null ? 0.92 : hoveredIndex === arc.index ? 1 : 0.3}
                transform={hoveredIndex === arc.index ? `translate(${arc.explodeX}, ${arc.explodeY})` : ''}
                onMouseEnter={() => setHoveredIndex(arc.index)}
                onMouseLeave={() => setHoveredIndex(null)}
                onClick={() => setExpandedSector(expandedSector === arc.sector ? null : arc.sector)}
              />
            ))}
            <text x={cx} y={cy - 4} textAnchor="middle" className="fill-foreground font-serif text-[13px] font-semibold">{`\u00A3${totalWalletValue}M`}</text>
            <text x={cx} y={cy + 9} textAnchor="middle" className="fill-muted-foreground font-sans text-[7px]">Total Wallet</text>
          </svg>
        </div>

        {/* Legend with Mini Bars */}
        <div className="flex-1 space-y-1.5 min-w-0">
          {data.map((s, i) => {
            const isHovered = hoveredIndex === i
            const isExpanded = expandedSector === s.sector
            const barWidth = maxCount > 0 ? (s.count / maxCount) * 100 : 0
            return (
              <div
                key={i}
                className={`rounded-lg px-2 py-1.5 cursor-pointer transition-all duration-200 ${isHovered || isExpanded ? 'bg-secondary/40' : 'hover:bg-secondary/20'}`}
                onMouseEnter={() => setHoveredIndex(i)}
                onMouseLeave={() => setHoveredIndex(null)}
                onClick={() => setExpandedSector(isExpanded ? null : s.sector)}
              >
                <div className="flex items-center gap-2">
                  <div
                    className="w-2.5 h-2.5 rounded-sm flex-shrink-0"
                    style={{ backgroundColor: getSectorHexColor(s.sector), transform: isHovered ? 'scale(1.2)' : 'scale(1)', transition: 'transform 0.2s' }}
                  />
                  <span className={`text-xs font-sans truncate flex-1 ${isHovered ? 'text-foreground font-medium' : 'text-foreground'}`}>{s.sector}</span>
                  <span className="text-[10px] font-mono text-muted-foreground flex-shrink-0">{s.count}</span>
                  <span className={`text-[10px] font-mono font-medium flex-shrink-0 ${getSectorTextColor(s.sector)}`}>{s.percentage}%</span>
                  <span className="text-[10px] font-mono text-muted-foreground flex-shrink-0">{`\u00A3${s.wallet}M`}</span>
                </div>
                {/* Mini horizontal bar showing company count proportion */}
                <div className="mt-1 h-1 bg-secondary/30 rounded-full overflow-hidden ml-4">
                  <div className="h-full rounded-full transition-all duration-300" style={{ width: `${barWidth}%`, backgroundColor: getSectorHexColor(s.sector), opacity: isHovered ? 1 : 0.6 }} />
                </div>
              </div>
            )
          })}
        </div>
      </div>

      {/* Expanded Sector Drill-Down */}
      {expandedSector && (() => {
        const sectorCompanies = getCompaniesInSector(expandedSector)
        if (sectorCompanies.length === 0) return null
        const maxSectorWallet = sectorCompanies.length > 0 ? sectorCompanies[0].wallet : 1
        return (
          <div className="p-3 rounded-lg border border-accent/20 bg-accent/5">
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-2">
                <div className="w-2.5 h-2.5 rounded-sm" style={{ backgroundColor: getSectorHexColor(expandedSector) }} />
                <span className="text-xs font-sans font-medium text-foreground">{expandedSector}</span>
                <span className="text-[10px] font-sans text-muted-foreground">{sectorCompanies.length} companies</span>
              </div>
              <button onClick={() => setExpandedSector(null)} className="text-[10px] font-sans text-muted-foreground hover:text-foreground transition-colors">Close</button>
            </div>
            <div className="space-y-1.5">
              {sectorCompanies.map((comp, ci) => (
                <div key={ci} className="flex items-center gap-2">
                  <span className="text-xs font-sans text-foreground min-w-[120px] truncate">{comp.name}</span>
                  <div className="flex-1 h-2 bg-secondary/30 rounded-full overflow-hidden">
                    <div className="h-full rounded-full transition-all duration-300" style={{ width: `${maxSectorWallet > 0 ? (comp.wallet / maxSectorWallet) * 100 : 0}%`, backgroundColor: getSectorHexColor(expandedSector), opacity: 0.7 }} />
                  </div>
                  <span className="text-[10px] font-mono text-foreground flex-shrink-0">{`\u00A3${comp.wallet}M`}</span>
                  <span className="text-[10px] font-mono text-muted-foreground flex-shrink-0">{comp.bankShare}%</span>
                </div>
              ))}
            </div>
          </div>
        )
      })()}

      {/* Hovered sector quick info */}
      {hoveredIndex !== null && arcs[hoveredIndex] && !expandedSector && (
        <div className="px-3 py-2 rounded-lg bg-secondary/30 border border-border">
          <div className="flex items-center gap-2">
            <div className="w-2.5 h-2.5 rounded-sm" style={{ backgroundColor: arcs[hoveredIndex].color }} />
            <span className="text-xs font-sans font-medium text-foreground">{arcs[hoveredIndex].sector}</span>
            <span className="text-[10px] font-sans text-muted-foreground ml-auto">Click to drill down</span>
          </div>
          <p className="text-xs font-sans text-muted-foreground mt-0.5">
            {arcs[hoveredIndex].count} companies | {`\u00A3${arcs[hoveredIndex].wallet}M`} wallet | {arcs[hoveredIndex].percentage}% of portfolio
          </p>
        </div>
      )}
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

// ── Portfolio Health Score (Enhanced Gauge + Radial Sub-Scores + Expandable Drivers) ──────────────────────────
function PortfolioHealthScore({ companies, riskCompanies }: { companies: PortfolioCompany[]; riskCompanies: PortfolioCompany[] }) {
  const [gaugeHovered, setGaugeHovered] = useState(false)
  const [hoveredMetric, setHoveredMetric] = useState<number | null>(null)
  const [expandedDriver, setExpandedDriver] = useState<number | null>(null)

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

  const creditScore = Math.max(0, Math.min(100, 90 - criticalCount * 20 - watchCount * 10 - negOutlookCount * 12))
  const leverageScore = Math.max(0, Math.min(100, 95 - highLeverageCount * 15))
  const growthScore = Math.max(0, Math.min(100, 50 + opportunityCount * 6 + activeCount * 4))
  const diversificationScore = Math.max(0, Math.min(100, (() => {
    const sectors = new Set(companies.map(c => c?.sector ?? ''))
    return Math.min(sectors.size * 12, 100)
  })()))

  let score = Math.round(creditScore * 0.35 + leverageScore * 0.2 + growthScore * 0.25 + diversificationScore * 0.2)
  score = Math.max(0, Math.min(100, score))

  let label = 'Healthy'
  let labelBg = 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400'
  let gradientFrom = '#34d399'
  let gradientTo = '#059669'
  if (score < 45) {
    label = 'At Risk'; labelBg = 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400'
    gradientFrom = '#f87171'; gradientTo = '#dc2626'
  } else if (score < 70) {
    label = 'Moderate'; labelBg = 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400'
    gradientFrom = '#fbbf24'; gradientTo = '#d97706'
  } else if (score < 80) {
    label = 'Good'; labelBg = 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400'
    gradientFrom = '#60a5fa'; gradientTo = '#2563eb'
  }

  // SVG gauge helpers
  const cx = 120, cy = 110, r = 85
  const startAngle = -210, endAngle = 30
  const totalArc = endAngle - startAngle
  const scoreAngle = startAngle + (score / 100) * totalArc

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
  const needleEnd = polarToCartesian(cx, cy, r - 18, scoreAngle)
  const needleInner = polarToCartesian(cx, cy, 15, scoreAngle)
  const ticks = [0, 25, 50, 75, 100].map(val => {
    const angle = startAngle + (val / 100) * totalArc
    const outer = polarToCartesian(cx, cy, r + 8, angle)
    const inner = polarToCartesian(cx, cy, r + 2, angle)
    const labelPos = polarToCartesian(cx, cy, r + 18, angle)
    return { val, outer, inner, labelPos }
  })

  const subMetrics = [
    { label: 'Credit Quality', score: creditScore, weight: 35, color: creditScore >= 70 ? '#10b981' : creditScore >= 50 ? '#f59e0b' : '#ef4444', icon: <RiShieldCheckLine className="w-3.5 h-3.5" />, tooltip: `Based on S&P ratings and outlook across ${total} companies. ${criticalCount} critical signals and ${negOutlookCount} negative outlooks.`, details: companies.filter(c => (c?.signal_type ?? '').toLowerCase() === 'critical' || (c?.rating_outlook ?? '').toLowerCase() === 'negative').map(c => c?.name ?? '').filter(Boolean) },
    { label: 'Leverage Health', score: leverageScore, weight: 20, color: leverageScore >= 70 ? '#10b981' : leverageScore >= 50 ? '#f59e0b' : '#ef4444', icon: <RiBarChartBoxLine className="w-3.5 h-3.5" />, tooltip: `Debt-to-EBITDA ratios. ${highLeverageCount} companies exceed 3.0x threshold.`, details: companies.filter(c => (c?.leverage_ratio ?? 0) > 3.0).map(c => `${c?.name} (${c?.leverage_ratio?.toFixed(1)}x)`).filter(Boolean) },
    { label: 'Growth Pipeline', score: growthScore, weight: 25, color: growthScore >= 70 ? '#10b981' : growthScore >= 50 ? '#3b82f6' : '#f59e0b', icon: <RiLineChartLine className="w-3.5 h-3.5" />, tooltip: `${opportunityCount} growth opportunities and ${activeCount} active engagements.`, details: companies.filter(c => (c?.signal_type ?? '').toLowerCase() === 'opportunity').map(c => c?.name ?? '').filter(Boolean) },
    { label: 'Diversification', score: diversificationScore, weight: 20, color: diversificationScore >= 70 ? '#10b981' : diversificationScore >= 50 ? '#3b82f6' : '#f59e0b', icon: <RiStackLine className="w-3.5 h-3.5" />, tooltip: `Portfolio spans ${new Set(companies.map(c => c?.sector ?? '')).size} sectors.`, details: Array.from(new Set(companies.map(c => c?.sector ?? '').filter(Boolean))) },
  ]

  // Radial sub-score chart helpers
  const radialCx = 60, radialCy = 60, radialR = 48
  function describeRadialArc(centerX: number, centerY: number, radius: number, startDeg: number, endDeg: number) {
    const s = polarToCartesian(centerX, centerY, radius, endDeg - 90)
    const e = polarToCartesian(centerX, centerY, radius, startDeg - 90)
    const large = endDeg - startDeg > 180 ? 1 : 0
    return `M ${s.x} ${s.y} A ${radius} ${radius} 0 ${large} 0 ${e.x} ${e.y}`
  }

  return (
    <div className="space-y-4">
      {/* Main Gauge + Radial Sub-Scores side by side */}
      <div className="flex flex-col xl:flex-row items-center xl:items-start gap-4">
        {/* Gauge */}
        <div className="flex flex-col items-center flex-shrink-0">
          <svg
            viewBox="0 0 240 155"
            className="w-full max-w-[240px] h-auto cursor-pointer"
            preserveAspectRatio="xMidYMid meet"
            onMouseEnter={() => setGaugeHovered(true)}
            onMouseLeave={() => setGaugeHovered(false)}
          >
            <defs>
              <linearGradient id="gaugeGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#ef4444" />
                <stop offset="35%" stopColor="#f59e0b" />
                <stop offset="60%" stopColor="#3b82f6" />
                <stop offset="100%" stopColor="#10b981" />
              </linearGradient>
              <linearGradient id="healthScoreGradient" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor={gradientFrom} />
                <stop offset="100%" stopColor={gradientTo} />
              </linearGradient>
              <filter id="healthGlow" x="-20%" y="-20%" width="140%" height="140%">
                <feGaussianBlur stdDeviation="3" result="blur" />
                <feMerge><feMergeNode in="blur" /><feMergeNode in="SourceGraphic" /></feMerge>
              </filter>
            </defs>
            <path d={bgArc} fill="none" stroke="var(--secondary)" strokeWidth="14" strokeLinecap="round" />
            <path d={bgArc} fill="none" stroke="url(#gaugeGrad)" strokeWidth="14" strokeLinecap="round" opacity="0.15" />
            <path d={scoreArc} fill="none" stroke="url(#healthScoreGradient)" strokeWidth="14" strokeLinecap="round" filter="url(#healthGlow)" className="transition-all duration-1000 ease-out" />
            {ticks.map((tick) => (
              <g key={tick.val}>
                <line x1={tick.inner.x} y1={tick.inner.y} x2={tick.outer.x} y2={tick.outer.y} stroke="var(--muted-foreground)" strokeWidth="1" opacity="0.4" />
                <text x={tick.labelPos.x} y={tick.labelPos.y} textAnchor="middle" dominantBaseline="middle" className="fill-muted-foreground font-mono text-[8px]">{tick.val}</text>
              </g>
            ))}
            <line x1={needleInner.x} y1={needleInner.y} x2={needleEnd.x} y2={needleEnd.y} stroke="var(--foreground)" strokeWidth="2.5" strokeLinecap="round" className="transition-all duration-1000 ease-out" />
            <circle cx={cx} cy={cy} r="6" fill="var(--foreground)" />
            <circle cx={cx} cy={cy} r="3" fill="var(--card)" />
            <text x={cx} y={cy + 30} textAnchor="middle" className="fill-foreground font-serif text-[32px] font-bold">{score}</text>
            <text x={cx} y={cy + 44} textAnchor="middle" className="fill-muted-foreground font-sans text-[9px] uppercase tracking-widest">/100</text>
          </svg>
          <span className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-sans font-medium ${labelBg} -mt-1`}>{label}</span>
        </div>

        {/* Radial Sub-Score Mini Charts */}
        <div className="grid grid-cols-2 gap-3 flex-1 w-full">
          {subMetrics.map((metric, i) => {
            const isHovered = hoveredMetric === i
            const arcAngle = (metric.score / 100) * 360
            const arcPath = describeRadialArc(radialCx, radialCy, radialR, 0, Math.min(arcAngle, 359.9))
            const bgPath = describeRadialArc(radialCx, radialCy, radialR, 0, 359.9)
            return (
              <div
                key={i}
                className={`relative p-3 rounded-xl border transition-all duration-200 cursor-pointer ${isHovered ? 'border-accent/40 bg-accent/5 shadow-sm' : 'border-border bg-secondary/10 hover:bg-secondary/20'}`}
                onMouseEnter={() => setHoveredMetric(i)}
                onMouseLeave={() => setHoveredMetric(null)}
              >
                <div className="flex items-center gap-2 mb-1">
                  <span style={{ color: metric.color }}>{metric.icon}</span>
                  <span className="text-[10px] font-sans text-muted-foreground uppercase tracking-wide">{metric.label}</span>
                </div>
                <div className="flex items-center gap-3">
                  <svg viewBox="0 0 120 120" className="w-14 h-14 flex-shrink-0">
                    <path d={bgPath} fill="none" stroke="var(--secondary)" strokeWidth="8" strokeLinecap="round" />
                    <path d={arcPath} fill="none" stroke={metric.color} strokeWidth="8" strokeLinecap="round" className="transition-all duration-700 ease-out" style={{ opacity: isHovered ? 1 : 0.8 }} />
                    <text x={radialCx} y={radialCy - 2} textAnchor="middle" dominantBaseline="middle" className="fill-foreground font-mono font-bold" style={{ fontSize: '18px' }}>{metric.score}</text>
                    <text x={radialCx} y={radialCy + 12} textAnchor="middle" className="fill-muted-foreground font-sans" style={{ fontSize: '8px' }}>{metric.weight}% weight</text>
                  </svg>
                  <div className="flex-1 min-w-0">
                    <div className="text-xs font-sans text-muted-foreground leading-relaxed">{metric.tooltip}</div>
                  </div>
                </div>
                {isHovered && metric.details.length > 0 && (
                  <div className="mt-2 pt-2 border-t border-border/50">
                    <p className="text-[10px] font-sans text-muted-foreground">{metric.details.slice(0, 4).join(', ')}{metric.details.length > 4 ? ` +${metric.details.length - 4} more` : ''}</p>
                  </div>
                )}
              </div>
            )
          })}
        </div>
      </div>

      {/* Score Drivers - Compact Expandable */}
      <div className="space-y-1.5">
        <span className="text-[10px] font-sans text-muted-foreground uppercase tracking-widest">Score Drivers</span>
        {[
          { show: criticalCount > 0, icon: <RiErrorWarningLine className="w-3.5 h-3.5 text-red-500 dark:text-red-400 flex-shrink-0" />, bg: 'bg-red-50/50 dark:bg-red-950/20 border-red-100 dark:border-red-900/30', title: `${criticalCount} critical signal${criticalCount > 1 ? 's' : ''}`, detail: companies.filter(c => (c?.signal_type ?? '').toLowerCase() === 'critical').map(c => c?.name).join(', '), impact: -20 * criticalCount },
          { show: negOutlookCount > 0, icon: <RiArrowDownLine className="w-3.5 h-3.5 text-amber-500 dark:text-amber-400 flex-shrink-0" />, bg: 'bg-amber-50/50 dark:bg-amber-950/20 border-amber-100 dark:border-amber-900/30', title: `${negOutlookCount} negative outlook${negOutlookCount > 1 ? 's' : ''}`, detail: companies.filter(c => (c?.rating_outlook ?? '').toLowerCase() === 'negative').map(c => c?.name).join(', '), impact: -12 * negOutlookCount },
          { show: highLeverageCount > 0, icon: <RiBarChartBoxLine className="w-3.5 h-3.5 text-orange-500 dark:text-orange-400 flex-shrink-0" />, bg: 'bg-orange-50/50 dark:bg-orange-950/20 border-orange-100 dark:border-orange-900/30', title: `${highLeverageCount} high leverage (>3.0x)`, detail: companies.filter(c => (c?.leverage_ratio ?? 0) > 3.0).map(c => `${c?.name} (${c?.leverage_ratio?.toFixed(1)}x)`).join(', '), impact: -15 * highLeverageCount },
          { show: opportunityCount > 0, icon: <RiCheckboxCircleLine className="w-3.5 h-3.5 text-emerald-500 dark:text-emerald-400 flex-shrink-0" />, bg: 'bg-emerald-50/50 dark:bg-emerald-950/20 border-emerald-100 dark:border-emerald-900/30', title: `${opportunityCount} growth opportunit${opportunityCount > 1 ? 'ies' : 'y'}`, detail: companies.filter(c => (c?.signal_type ?? '').toLowerCase() === 'opportunity').map(c => c?.name).join(', '), impact: 6 * opportunityCount },
        ].filter(d => d.show).map((driver, i) => (
          <div
            key={i}
            className={`rounded-lg border cursor-pointer transition-all duration-200 ${driver.bg} ${expandedDriver === i ? 'shadow-sm' : ''}`}
            onClick={() => setExpandedDriver(expandedDriver === i ? null : i)}
          >
            <div className="flex items-center gap-2 p-2">
              {driver.icon}
              <span className="text-xs font-sans text-foreground font-medium flex-1">{driver.title}</span>
              <span className={`text-[10px] font-mono font-medium ${driver.impact > 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'}`}>{driver.impact > 0 ? '+' : ''}{driver.impact} pts</span>
              <RiArrowRightSLine className={`w-3.5 h-3.5 text-muted-foreground transition-transform duration-200 ${expandedDriver === i ? 'rotate-90' : ''}`} />
            </div>
            {expandedDriver === i && driver.detail && (
              <div className="px-2 pb-2 pt-0">
                <p className="text-[10px] font-sans text-muted-foreground pl-5">{driver.detail}</p>
              </div>
            )}
          </div>
        ))}
      </div>

      {/* Methodology Footer */}
      <div className="flex items-center gap-1.5 pt-1">
        <span className="w-1.5 h-1.5 rounded-full bg-accent animate-pulse" />
        <span className="text-[10px] font-sans text-accent">Score Methodology</span>
        <span className="text-[10px] font-sans text-muted-foreground">Credit (35%), Growth (25%), Leverage (20%), Diversification (20%)</span>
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
  const [healthInfoOpen, setHealthInfoOpen] = useState(false)

  const handleAgentAction = async (companyName: string, type: string, prompt: string) => {
    setModalState({ open: true, companyName, actionType: type, loading: true, result: null })
    try {
      // Step 1: Fetch live company context via web search agent
      const contextPrompt = `Search for the latest information about "${companyName}" from financial sources (Financial Times, Reuters, Bloomberg, Yahoo Finance, Companies House, FCA). Return a concise summary covering: recent news, financial performance, credit rating changes, M&A activity, regulatory filings, and market sentiment. Keep it under 300 words.`
      let webContext = ''
      try {
        const contextResult = await callAIAgent(contextPrompt, WEB_RESEARCH_AGENT_ID)
        const contextRaw = contextResult?.response?.result
        if (typeof contextRaw === 'string') {
          webContext = contextRaw
        } else if (contextRaw && typeof contextRaw === 'object') {
          webContext = (contextRaw as any)?.text ?? (contextRaw as any)?.answer ?? JSON.stringify(contextRaw)
        }
      } catch {
        // Continue without web context if search fails
      }

      // Step 2: Generate the action output with enriched context
      const enrichedPrompt = webContext
        ? `LIVE COMPANY CONTEXT (from web search):\n${webContext}\n\n---\n\n${prompt}`
        : prompt
      const result = await callAIAgent(enrichedPrompt, RISK_AGENT_ID)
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

    const seen = new Set<string>()

    // Primary source: AI-generated opportunities (freshest data)
    if (Array.isArray(aiTopOps)) {
      aiTopOps.forEach((op: any) => {
        const name = op?.company_name ?? op?.company ?? ''
        if (!name || seen.has(name.toLowerCase())) return
        seen.add(name.toLowerCase())
        // Try to find matching portfolio company for enrichment
        const match = Array.isArray(portfolioCompanies) ? portfolioCompanies.find(
          (c: any) => (c?.name ?? '').toLowerCase() === name.toLowerCase()
        ) : null
        opps.push({
          company: name,
          sector: op?.sector ?? match?.sector ?? '',
          title: op?.recommended_action ?? op?.justification ?? 'AI-identified opportunity',
          rationale: op?.justification ?? op?.recommended_action ?? '',
          confidence: op?.confidence ?? (match?.top_opportunities?.[0]?.confidence_pct),
          revenueEstimate: op?.estimated_wallet ?? match?.top_opportunities?.[0]?.revenue_potential_gbp ?? '',
          wallet: match?.wallet_estimate_gbp_m ?? 0,
          gap: match?.cross_sell_gap_gbp_m ?? 0,
          bankShare: match?.bank_share_est_pct ?? 0,
          signalType: match?.signal_type ?? '',
        })
      })
    }

    // Secondary source: portfolio companies sorted by gap (fill remaining)
    safeTopOps.forEach(co => {
      if (seen.has((co?.name ?? '').toLowerCase())) return
      seen.add((co?.name ?? '').toLowerCase())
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
  }, [aiTopOps, safeTopOps, portfolioCompanies])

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
      {/* === 1. RISK WATCHLIST (MOVED TO TOP - Most critical for RM) === */}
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
                    className={`p-4 rounded-xl border ${isCritical ? 'border-red-200 bg-red-50/30 dark:border-red-900/40 dark:bg-red-950/20' : 'border-amber-200 bg-amber-50/30 dark:border-amber-900/40 dark:bg-amber-950/20'} hover:shadow-md cursor-pointer transition-all group`}
                    onClick={() => onCompanyClick({ company_name: co?.name, sector: co?.sector })}
                  >
                    {/* Insight headline */}
                    <div className="flex items-start gap-2 mb-2.5">
                      {isCritical
                        ? <RiErrorWarningLine className="w-4 h-4 text-red-500 dark:text-red-400 mt-0.5 flex-shrink-0" />
                        : <RiShieldCheckLine className="w-4 h-4 text-amber-500 dark:text-amber-400 mt-0.5 flex-shrink-0" />
                      }
                      <p className="text-sm font-sans font-medium text-foreground leading-snug">
                        {risks.length > 0 ? risks[0] : `${(co?.signal_type ?? 'Watch').charAt(0).toUpperCase() + (co?.signal_type ?? 'watch').slice(1)} signal detected -- monitoring required`}
                      </p>
                    </div>

                    {/* Company + metadata as secondary tags */}
                    <div className="flex items-center flex-wrap gap-2 ml-6">
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-sans font-medium bg-card border border-border text-foreground shadow-sm">
                        <RiBuilding2Line className="w-3 h-3 text-muted-foreground" />
                        {co?.name ?? 'Unknown'}
                      </span>
                      <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-medium ${getSignalTypeStyle(co?.signal_type ?? '')}`}>
                        {(co?.signal_type ?? '').charAt(0).toUpperCase() + (co?.signal_type ?? '').slice(1)}
                      </span>
                      <span className="text-[10px] font-mono text-muted-foreground">{co?.sp_rating ?? 'NR'} / {co?.rating_outlook ?? 'N/A'}</span>
                      <span className="text-[10px] font-mono text-muted-foreground">{`\u00A3${co?.wallet_estimate_gbp_m ?? 0}M`}</span>
                      {risks.length > 1 && (
                        <span className="text-[10px] font-sans text-muted-foreground italic">+{risks.length - 1} more risk{risks.length - 1 > 1 ? 's' : ''}</span>
                      )}
                    </div>

                    {/* Agentic source tag */}
                    <div className="flex items-center gap-1.5 mt-2.5 ml-6">
                      <span className="w-1.5 h-1.5 rounded-full bg-accent animate-pulse" />
                      <span className="text-[10px] font-sans text-accent">Continuous Monitoring</span>
                      <span className="text-[10px] font-sans text-muted-foreground">Portfolio risk signals</span>
                      <RiArrowRightSLine className="w-3.5 h-3.5 text-muted-foreground ml-auto opacity-0 group-hover:opacity-100 transition-opacity" />
                    </div>
                  </div>
                )
              })}
            </div>
          </CardContent>
        </Card>
      )}

      {/* === 2. LIVE PORTFOLIO INTELLIGENCE === */}
      {newsItems.length > 0 && (
        <Card className="bg-card border-border">
          <CardHeader className="pb-2">
            <CardTitle className="font-sans text-sm font-medium flex items-center gap-2">
              <RiPulseLine className="w-4 h-4 text-accent" />
              Live Portfolio Intelligence
              <InfoTooltip text="Live intelligence feed from risk monitoring, market signals, and portfolio analysis" />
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
                  return (
                    <div
                      key={`news-${i}`}
                      className="min-w-[280px] max-w-[320px] flex-shrink-0 bg-secondary/20 border border-border rounded-xl p-4 hover:bg-secondary/40 hover:shadow-md hover:-translate-y-0.5 transition-all duration-200"
                    >
                      <div className="flex items-start gap-2 mb-2">
                        <RiNewspaperLine className="w-4 h-4 text-accent mt-0.5 flex-shrink-0" />
                        <p className="text-sm font-sans text-foreground leading-snug line-clamp-2">{item.headline}</p>
                      </div>
                      <p className="text-[11px] font-sans text-muted-foreground mt-1 line-clamp-1">{item.impact}</p>
                      <div className="flex items-center justify-between mt-2.5">
                        <div className="flex items-center gap-1.5">
                          <span className="w-1.5 h-1.5 rounded-full bg-accent animate-pulse" />
                          <span className="text-[10px] font-sans text-accent">Source</span>
                          <span className="text-[10px] font-sans text-muted-foreground">{item.source || 'Portfolio Data'}</span>
                        </div>
                        {item.company && (
                          <a
                            href={`https://news.google.com/search?q=${encodeURIComponent((item.headline || '') + ' ' + (item.source || ''))}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-xs font-sans text-accent hover:underline transition-colors"
                          >
                            Read More
                            <RiExternalLinkLine className="w-3.5 h-3.5" />
                          </a>
                        )}
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* === 3. KPI SUMMARY ROW === */}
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

      {/* === 4. ACTIONABLE OPPORTUNITIES (Cleaned up, agentic tone) === */}
      <Card className="bg-card border-border">
        <CardHeader className="pb-2">
          <CardTitle className="font-serif text-sm font-medium flex items-center gap-2">
            <RiStarLine className="w-4 h-4 text-accent" />
            Actionable Opportunities
            <InfoTooltip text="Opportunities ranked by revenue potential, wallet growth gaps, and market signals" />
            <span className="ml-auto text-xs font-sans text-muted-foreground font-normal">{unifiedOpportunities.length} opportunities</span>
          </CardTitle>
        </CardHeader>
        <CardContent className="px-5 pb-5">
          <ScrollArea className="max-h-[480px]">
            {/* Table header - 3 columns: Company, I Recommend, Actions */}
            {unifiedOpportunities.length > 0 && (
              <div className="grid grid-cols-12 gap-2 px-3 py-1.5 text-[10px] font-sans text-muted-foreground uppercase tracking-wider border-b border-border mb-1 sticky top-0 bg-card z-10">
                <div className="col-span-3">Company</div>
                <div className="col-span-5">I Recommend</div>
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

                      {/* Recommendation */}
                      <div className="col-span-5">
                        <span className="text-xs font-sans text-foreground block line-clamp-2" title={opp.title}>{opp.title}</span>
                        <span className="text-[10px] font-mono text-accent">{opp.revenueEstimate}</span>
                        {opp.rationale && (
                          <p className="text-[10px] font-sans text-muted-foreground mt-0.5 line-clamp-2">Consider {opp.rationale} -- this could strengthen your position and unlock new revenue</p>
                        )}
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
                  </div>
                )
              })}
            </div>
            {unifiedOpportunities.length === 0 && (
              <p className="text-sm text-muted-foreground font-sans text-center py-6">No opportunities data available. Click &quot;Analyze&quot; to refresh.</p>
            )}
            {unifiedOpportunities.length > 0 && (
              <div className="flex items-center gap-1.5 pt-3 mt-1 border-t border-border">
                <span className="w-1.5 h-1.5 rounded-full bg-accent animate-pulse" />
                <span className="text-[10px] font-sans text-accent font-medium">Ranked by Potential</span>
                <span className="text-[10px] font-sans text-muted-foreground">Based on cross-sell gaps, wallet utilisation, and market signals</span>
              </div>
            )}
          </ScrollArea>
        </CardContent>
      </Card>

      {/* === 5. TWO COLUMN: Portfolio Health + Sector Distribution === */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">

        {/* -- Portfolio Health Score (with info button) -- */}
        <Card className="bg-card border-border">
          <CardHeader className="pb-2">
            <CardTitle className="font-serif text-sm font-medium flex items-center gap-2">
              <RiHeartPulseLine className="w-4 h-4 text-accent" />
              Portfolio Health Score
              {/* Info button */}
              <div className="relative inline-block">
                <button
                  onClick={() => setHealthInfoOpen(prev => !prev)}
                  onMouseEnter={() => setHealthInfoOpen(true)}
                  onMouseLeave={() => setHealthInfoOpen(false)}
                  className="inline-flex items-center justify-center w-4 h-4 rounded-full border border-muted-foreground/40 text-muted-foreground hover:border-accent hover:text-accent transition-colors"
                  aria-label="Health score methodology"
                >
                  <span className="text-[9px] font-serif font-semibold leading-none">i</span>
                </button>
                {healthInfoOpen && (
                  <div className="absolute left-1/2 -translate-x-1/2 top-6 z-50 w-72 p-3 rounded-lg bg-card border border-border shadow-xl text-xs font-sans text-foreground pointer-events-none">
                    <p className="font-medium mb-1.5">Score Methodology</p>
                    <p className="text-muted-foreground leading-relaxed">Composite score calculated from Credit Quality (35%), Leverage Health (20%), Growth Pipeline (25%), and Diversification (20%). Data sourced from internal knowledge base.</p>
                  </div>
                )}
              </div>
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

        {/* -- Sector Distribution (Pie Chart with company hover) -- */}
        <Card className="bg-card border-border">
          <CardHeader className="pb-2">
            <CardTitle className="font-serif text-sm font-medium flex items-center gap-2">
              <RiStackLine className="w-4 h-4 text-accent" />
              Sector Distribution
              <InfoTooltip text="Wallet exposure by industry sector. Hover sectors to see constituent companies." />
              <span className="ml-auto text-xs font-sans text-muted-foreground font-normal">{safeSectorData.length} sectors</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="px-5 pb-5">
            <SectorPieChart
              data={safeSectorData}
              totalWalletValue={totalWallet ?? 0}
              portfolioCompanies={Array.isArray(portfolioCompanies) ? portfolioCompanies : []}
            />
          </CardContent>
        </Card>
      </div>

      {/* Agent Result Modal */}
      <AgentResultModal state={modalState} onClose={closeModal} />
    </div>
  )
}
