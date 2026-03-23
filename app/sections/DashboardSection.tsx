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
  RiErrorWarningLine,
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

// ── Generate varied, contextual first-person insight phrasing ──
function generateAgenticInsight(opp: {
  company: string; sector: string; rationale: string; gap: number;
  bankShare: number; wallet: number; signalType: string; confidence?: number
}): string {
  const st = (opp.signalType ?? '').toLowerCase()
  const hasLargeGap = opp.gap > 5
  const hasLowShare = opp.bankShare < 25
  const hasHighConfidence = (opp.confidence ?? 0) >= 70
  const rationale = opp.rationale || 'this opportunity'

  // Build varied phrases based on context
  if (st === 'opportunity' && hasLargeGap) {
    return `I see a strong expansion signal here -- ${rationale}. With a \u00A3${opp.gap}M gap, this is one of the highest-potential growth plays in your book.`
  }
  if (st === 'critical' || st === 'watch') {
    return `Despite the elevated risk profile, there is a clear opportunity to deepen exposure through ${rationale}. Proactive engagement now could strengthen the relationship ahead of any downgrade.`
  }
  if (hasLowShare && hasLargeGap) {
    return `At just ${opp.bankShare}% share of a \u00A3${opp.wallet}M wallet, we are significantly underweight here. ${rationale} -- this could be a meaningful share-of-wallet win.`
  }
  if (hasHighConfidence) {
    return `High-conviction opportunity: ${rationale}. The data points are aligned across market signals, client needs, and product fit -- I would prioritise this for early outreach.`
  }
  if (opp.sector === 'Energy' || opp.sector === 'Utilities') {
    return `The ${opp.sector.toLowerCase()} transition creates a natural opening -- ${rationale}. ESG-linked structures and green financing are increasingly in demand across this segment.`
  }
  if (opp.sector === 'Technology' || opp.sector === 'Healthcare') {
    return `Growth-stage dynamics in ${opp.sector.toLowerCase()} favour expanded credit facilities. ${rationale} -- timing is strong given current capital allocation patterns.`
  }
  if (hasLargeGap) {
    return `There is clear wallet headroom here -- \u00A3${opp.gap}M in untapped potential. ${rationale}, and early positioning would give us a first-mover advantage.`
  }
  if (hasLowShare) {
    return `Our share sits at ${opp.bankShare}% -- well below where it should be for a client of this calibre. ${rationale} provides a natural entry point to build the relationship.`
  }
  // Default varied phrasings based on index-derived hash
  const hash = (opp.company.length + opp.sector.length) % 5
  const defaults = [
    `Based on recent market activity, ${rationale}. The timing aligns well with their upcoming capital requirements.`,
    `Portfolio analysis highlights a gap -- ${rationale}. Acting on this within the quarter would align with their planning cycle.`,
    `Cross-referencing sector trends with client needs, ${rationale}. This represents a differentiated pitch versus competitor banks.`,
    `Looking at their product mix and upcoming events, ${rationale}. A structured approach here could unlock incremental wallet share.`,
    `Market signals suggest readiness -- ${rationale}. I would flag this for your next client conversation as a priority topic.`,
  ]
  return defaults[hash]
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

// ── Sector Distribution (Compact Data-Rich Layout) ──
function SectorPieChart({ data, totalWalletValue, portfolioCompanies }: { data: { sector: string; count: number; wallet: number; percentage: number }[]; totalWalletValue: number; portfolioCompanies?: PortfolioCompany[] }) {
  const [hoveredIndex, setHoveredIndex] = React.useState<number | null>(null)
  const [expandedSector, setExpandedSector] = React.useState<string | null>(null)
  const cx = 70
  const cy = 70
  const outerRadius = 62
  const innerRadius = 40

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
    const explodeX = 3 * Math.cos(midRad)
    const explodeY = 3 * Math.sin(midRad)

    return { pathD, color: getSectorHexColor(s.sector), sector: s.sector, percentage: s.percentage, wallet: s.wallet, count: s.count, index: i, explodeX, explodeY }
  })

  const getCompaniesInSector = (sector: string) => {
    if (!Array.isArray(portfolioCompanies)) return []
    return portfolioCompanies
      .filter(c => (c?.sector ?? '') === sector)
      .map(c => ({ name: c?.name ?? '', wallet: c?.wallet_estimate_gbp_m ?? 0, bankShare: c?.bank_share_est_pct ?? 0, gap: c?.cross_sell_gap_gbp_m ?? 0 }))
      .sort((a, b) => b.wallet - a.wallet)
  }

  const maxWallet = data.length > 0 ? Math.max(...data.map(s => s.wallet)) : 1

  return (
    <div className="space-y-2">
      {/* Chart + Breakdown side by side */}
      <div className="flex items-start gap-3">
        {/* Donut Chart - Compact */}
        <div className="flex-shrink-0">
          <svg viewBox="0 0 140 140" width="140" height="140">
            {arcs.map((arc) => (
              <path
                key={arc.index}
                d={arc.pathD}
                fill={arc.color}
                stroke="var(--card)"
                strokeWidth="1.5"
                className="transition-all duration-200 cursor-pointer"
                style={{ filter: hoveredIndex === arc.index ? 'brightness(1.1)' : 'none' }}
                opacity={hoveredIndex === null ? 0.88 : hoveredIndex === arc.index ? 1 : 0.25}
                transform={hoveredIndex === arc.index ? `translate(${arc.explodeX}, ${arc.explodeY})` : ''}
                onMouseEnter={() => setHoveredIndex(arc.index)}
                onMouseLeave={() => setHoveredIndex(null)}
                onClick={() => setExpandedSector(expandedSector === arc.sector ? null : arc.sector)}
              />
            ))}
            <text x={cx} y={cy - 3} textAnchor="middle" className="fill-foreground font-mono text-[12px] font-bold">{`\u00A3${totalWalletValue}M`}</text>
            <text x={cx} y={cy + 8} textAnchor="middle" className="fill-muted-foreground font-sans text-[6px] uppercase tracking-wider">Total Wallet</text>
          </svg>
        </div>

        {/* Sector Breakdown Table */}
        <div className="flex-1 min-w-0">
          {/* Header */}
          <div className="grid grid-cols-[1fr_36px_44px_52px] gap-1 px-1 pb-1 mb-0.5 border-b border-border/40">
            <span className="text-[8px] font-sans text-muted-foreground uppercase tracking-wider">Sector</span>
            <span className="text-[8px] font-sans text-muted-foreground uppercase tracking-wider text-right">#</span>
            <span className="text-[8px] font-sans text-muted-foreground uppercase tracking-wider text-right">%</span>
            <span className="text-[8px] font-sans text-muted-foreground uppercase tracking-wider text-right">Wallet</span>
          </div>
          {/* Rows */}
          {data.map((s, i) => {
            const isHovered = hoveredIndex === i
            const isExpanded = expandedSector === s.sector
            const barWidth = maxWallet > 0 ? (s.wallet / maxWallet) * 100 : 0
            return (
              <div
                key={i}
                className={`grid grid-cols-[1fr_36px_44px_52px] gap-1 items-center px-1 py-[3px] rounded cursor-pointer transition-all duration-150 ${isHovered || isExpanded ? 'bg-secondary/40' : 'hover:bg-secondary/15'}`}
                onMouseEnter={() => setHoveredIndex(i)}
                onMouseLeave={() => setHoveredIndex(null)}
                onClick={() => setExpandedSector(isExpanded ? null : s.sector)}
              >
                {/* Sector name with color dot + inline bar */}
                <div className="flex items-center gap-1.5 min-w-0">
                  <div
                    className="w-2 h-2 rounded-sm flex-shrink-0"
                    style={{ backgroundColor: getSectorHexColor(s.sector) }}
                  />
                  <div className="flex-1 min-w-0 relative">
                    <span className={`text-[11px] font-sans truncate block relative z-10 ${isHovered ? 'text-foreground font-medium' : 'text-foreground'}`}>{s.sector}</span>
                    {/* Proportional background bar */}
                    <div
                      className="absolute inset-y-0 left-0 rounded-sm transition-all duration-300"
                      style={{ width: `${barWidth}%`, backgroundColor: getSectorHexColor(s.sector), opacity: isHovered || isExpanded ? 0.12 : 0.06 }}
                    />
                  </div>
                </div>
                <span className="text-[10px] font-mono text-muted-foreground text-right">{s.count}</span>
                <span className={`text-[10px] font-mono font-medium text-right ${getSectorTextColor(s.sector)}`}>{s.percentage}%</span>
                <span className="text-[10px] font-mono text-foreground text-right">{`\u00A3${s.wallet}M`}</span>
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
        const sectorTotal = sectorCompanies.reduce((s, c) => s + c.wallet, 0)
        return (
          <div className="p-2.5 rounded-lg border border-border/60 bg-secondary/5">
            <div className="flex items-center justify-between mb-1.5">
              <div className="flex items-center gap-1.5">
                <div className="w-2 h-2 rounded-sm" style={{ backgroundColor: getSectorHexColor(expandedSector) }} />
                <span className="text-[11px] font-sans font-medium text-foreground">{expandedSector}</span>
                <span className="text-[9px] font-mono text-muted-foreground">{sectorCompanies.length} companies</span>
                <span className="text-[9px] font-mono text-muted-foreground">{`\u00A3${sectorTotal.toFixed(1)}M`}</span>
              </div>
              <button onClick={() => setExpandedSector(null)} className="text-[9px] font-sans text-muted-foreground hover:text-foreground transition-colors px-1.5 py-0.5 rounded hover:bg-secondary/30">Close</button>
            </div>
            {/* Column headers */}
            <div className="grid grid-cols-[1fr_auto_48px_40px] gap-2 px-0.5 mb-1">
              <span className="text-[8px] font-sans text-muted-foreground uppercase tracking-wider">Company</span>
              <span className="text-[8px] font-sans text-muted-foreground uppercase tracking-wider w-[80px]" />
              <span className="text-[8px] font-sans text-muted-foreground uppercase tracking-wider text-right">Wallet</span>
              <span className="text-[8px] font-sans text-muted-foreground uppercase tracking-wider text-right">Share</span>
            </div>
            <div className="space-y-[2px]">
              {sectorCompanies.map((comp, ci) => {
                const barPct = maxSectorWallet > 0 ? (comp.wallet / maxSectorWallet) * 100 : 0
                return (
                  <div key={ci} className="grid grid-cols-[1fr_auto_48px_40px] gap-2 items-center px-0.5 py-[2px] rounded hover:bg-secondary/20 transition-colors">
                    <span className="text-[11px] font-sans text-foreground truncate">{comp.name}</span>
                    <div className="w-[80px] h-[5px] bg-secondary/30 rounded-full overflow-hidden flex-shrink-0">
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{ width: `${barPct}%`, backgroundColor: getSectorHexColor(expandedSector), opacity: 0.65 }}
                      />
                    </div>
                    <span className="text-[10px] font-mono text-foreground text-right">{`\u00A3${comp.wallet}M`}</span>
                    <span className="text-[10px] font-mono text-muted-foreground text-right">{comp.bankShare}%</span>
                  </div>
                )
              })}
            </div>
          </div>
        )
      })()}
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

// ── Portfolio Health Score (Composite Model Dashboard) ──────────────────────────
function PortfolioHealthScore({ companies, riskCompanies }: { companies: PortfolioCompany[]; riskCompanies: PortfolioCompany[] }) {
  const [hoveredMetric, setHoveredMetric] = useState<number | null>(null)
  const [expandedMetric, setExpandedMetric] = useState<number | null>(null)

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
  let labelColor = 'text-emerald-600 dark:text-emerald-400'
  let labelBg = 'bg-emerald-500/10 border-emerald-500/20'
  let ringColor = '#10b981'
  if (score < 45) {
    label = 'At Risk'; labelColor = 'text-red-600 dark:text-red-400'
    labelBg = 'bg-red-500/10 border-red-500/20'; ringColor = '#ef4444'
  } else if (score < 70) {
    label = 'Moderate'; labelColor = 'text-amber-600 dark:text-amber-400'
    labelBg = 'bg-amber-500/10 border-amber-500/20'; ringColor = '#f59e0b'
  } else if (score < 80) {
    label = 'Good'; labelColor = 'text-blue-600 dark:text-blue-400'
    labelBg = 'bg-blue-500/10 border-blue-500/20'; ringColor = '#3b82f6'
  }

  // SVG arc helpers
  function polarToCartesian(centerX: number, centerY: number, radius: number, angleDeg: number) {
    const angleRad = (angleDeg * Math.PI) / 180
    return { x: centerX + radius * Math.cos(angleRad), y: centerY + radius * Math.sin(angleRad) }
  }
  function describeArc(centerX: number, centerY: number, radius: number, startDeg: number, endDeg: number) {
    const s = polarToCartesian(centerX, centerY, radius, endDeg - 90)
    const e = polarToCartesian(centerX, centerY, radius, startDeg - 90)
    const large = endDeg - startDeg > 180 ? 1 : 0
    return `M ${s.x} ${s.y} A ${radius} ${radius} 0 ${large} 0 ${e.x} ${e.y}`
  }

  const subMetrics = [
    {
      label: 'Credit Quality', score: creditScore, weight: 35,
      color: creditScore >= 70 ? '#10b981' : creditScore >= 50 ? '#f59e0b' : '#ef4444',
      icon: <RiShieldCheckLine className="w-4 h-4" />,
      insight: criticalCount > 0 ? `${criticalCount} critical, ${negOutlookCount} neg outlook` : negOutlookCount > 0 ? `${negOutlookCount} negative outlook${negOutlookCount > 1 ? 's' : ''}` : 'All ratings stable',
      methodology: `S&P ratings and outlook across ${total} companies. Penalised for critical signals (-20 pts each), watch signals (-10 pts), and negative outlooks (-12 pts).`,
      details: companies.filter(c => (c?.signal_type ?? '').toLowerCase() === 'critical' || (c?.rating_outlook ?? '').toLowerCase() === 'negative').map(c => c?.name ?? '').filter(Boolean),
    },
    {
      label: 'Leverage Health', score: leverageScore, weight: 20,
      color: leverageScore >= 70 ? '#10b981' : leverageScore >= 50 ? '#f59e0b' : '#ef4444',
      icon: <RiBarChartBoxLine className="w-4 h-4" />,
      insight: highLeverageCount > 0 ? `${highLeverageCount} above 3.0x D/E` : 'All within threshold',
      methodology: `Debt-to-EBITDA ratios measured against 3.0x threshold. Each company exceeding threshold reduces score by 15 pts.`,
      details: companies.filter(c => (c?.leverage_ratio ?? 0) > 3.0).map(c => `${c?.name} (${c?.leverage_ratio?.toFixed(1)}x)`).filter(Boolean),
    },
    {
      label: 'Growth Pipeline', score: growthScore, weight: 25,
      color: growthScore >= 70 ? '#10b981' : growthScore >= 50 ? '#3b82f6' : '#f59e0b',
      icon: <RiLineChartLine className="w-4 h-4" />,
      insight: `${opportunityCount} opportunities, ${activeCount} active`,
      methodology: `Counts growth opportunities (+6 pts each) and active engagements (+4 pts each), starting from a 50-point base.`,
      details: companies.filter(c => (c?.signal_type ?? '').toLowerCase() === 'opportunity').map(c => c?.name ?? '').filter(Boolean),
    },
    {
      label: 'Diversification', score: diversificationScore, weight: 20,
      color: diversificationScore >= 70 ? '#10b981' : diversificationScore >= 50 ? '#3b82f6' : '#f59e0b',
      icon: <RiStackLine className="w-4 h-4" />,
      insight: `${new Set(companies.map(c => c?.sector ?? '')).size} sectors covered`,
      methodology: `Measures sector diversity across portfolio. Each unique sector adds 12 pts, capped at 100.`,
      details: Array.from(new Set(companies.map(c => c?.sector ?? '').filter(Boolean))),
    },
  ]

  // Central ring chart config
  const ringCx = 56, ringCy = 56, ringR = 44, ringStroke = 7

  // Score drivers
  const drivers = [
    { show: criticalCount > 0, title: `${criticalCount} critical signal${criticalCount > 1 ? 's' : ''}`, impact: -20 * criticalCount, color: 'text-red-600 dark:text-red-400', dot: 'bg-red-500' },
    { show: negOutlookCount > 0, title: `${negOutlookCount} negative outlook${negOutlookCount > 1 ? 's' : ''}`, impact: -12 * negOutlookCount, color: 'text-amber-600 dark:text-amber-400', dot: 'bg-amber-500' },
    { show: highLeverageCount > 0, title: `${highLeverageCount} high leverage (>3.0x)`, impact: -15 * highLeverageCount, color: 'text-orange-600 dark:text-orange-400', dot: 'bg-orange-500' },
    { show: opportunityCount > 0, title: `${opportunityCount} growth opportunit${opportunityCount > 1 ? 'ies' : 'y'}`, impact: 6 * opportunityCount, color: 'text-emerald-600 dark:text-emerald-400', dot: 'bg-emerald-500' },
  ].filter(d => d.show)

  return (
    <div className="space-y-3">
      {/* ── Row 1: Central Score + Dimension Cards ── */}
      <div className="flex gap-3 items-stretch">
        {/* Central Score Ring */}
        <div className={`flex flex-col items-center justify-center p-3 rounded-xl border ${labelBg} flex-shrink-0 min-w-[130px]`}>
          <svg viewBox="0 0 112 112" className="w-[88px] h-[88px]">
            <defs>
              <filter id="scoreRingGlow" x="-30%" y="-30%" width="160%" height="160%">
                <feGaussianBlur stdDeviation="2.5" result="blur" />
                <feMerge><feMergeNode in="blur" /><feMergeNode in="SourceGraphic" /></feMerge>
              </filter>
            </defs>
            <circle cx={ringCx} cy={ringCy} r={ringR} fill="none" stroke="var(--secondary)" strokeWidth={ringStroke} />
            <path
              d={describeArc(ringCx, ringCy, ringR, 0, Math.min((score / 100) * 360, 359.9))}
              fill="none" stroke={ringColor} strokeWidth={ringStroke} strokeLinecap="round"
              filter="url(#scoreRingGlow)"
              className="transition-all duration-1000 ease-out"
            />
            <text x={ringCx} y={ringCy - 4} textAnchor="middle" dominantBaseline="middle" className="fill-foreground font-mono font-bold" style={{ fontSize: '24px' }}>{score}</text>
            <text x={ringCx} y={ringCy + 12} textAnchor="middle" className="fill-muted-foreground font-sans" style={{ fontSize: '8px' }}>/100</text>
          </svg>
          <span className={`text-xs font-sans font-semibold mt-1 ${labelColor}`}>{label}</span>
          <span className="text-[9px] font-sans text-muted-foreground mt-0.5">{total} companies</span>
        </div>

        {/* Dimension Cards - 2x2 Grid */}
        <div className="grid grid-cols-2 gap-2 flex-1 min-w-0">
          {subMetrics.map((metric, i) => {
            const isHovered = hoveredMetric === i
            const isExpanded = expandedMetric === i
            const arcAngle = (metric.score / 100) * 360
            const arcPath = describeArc(32, 32, 24, 0, Math.min(arcAngle, 359.9))
            const scoreLabel = metric.score >= 70 ? 'Strong' : metric.score >= 50 ? 'Fair' : 'Weak'

            return (
              <div
                key={i}
                className={`relative rounded-lg border p-2.5 cursor-pointer transition-all duration-200 ${isHovered || isExpanded ? 'border-accent/30 bg-accent/5 shadow-sm' : 'border-border/60 bg-secondary/5 hover:bg-secondary/10'}`}
                onMouseEnter={() => setHoveredMetric(i)}
                onMouseLeave={() => setHoveredMetric(null)}
                onClick={() => setExpandedMetric(isExpanded ? null : i)}
              >
                {/* Header: Icon + Label + Weight */}
                <div className="flex items-center justify-between mb-1.5">
                  <div className="flex items-center gap-1.5">
                    <span style={{ color: metric.color }} className="flex-shrink-0">{metric.icon}</span>
                    <span className="text-[10px] font-sans font-medium text-foreground leading-tight">{metric.label}</span>
                  </div>
                  <span className="text-[9px] font-mono text-muted-foreground/70">{metric.weight}%</span>
                </div>

                {/* Score Ring + Insight */}
                <div className="flex items-center gap-2">
                  <svg viewBox="0 0 64 64" className="w-10 h-10 flex-shrink-0">
                    <circle cx="32" cy="32" r="24" fill="none" stroke="var(--secondary)" strokeWidth="5" />
                    <path d={arcPath} fill="none" stroke={metric.color} strokeWidth="5" strokeLinecap="round" className="transition-all duration-700 ease-out" style={{ opacity: isHovered || isExpanded ? 1 : 0.75 }} />
                    <text x="32" y="30" textAnchor="middle" dominantBaseline="middle" className="fill-foreground font-mono font-bold" style={{ fontSize: '14px' }}>{metric.score}</text>
                    <text x="32" y="42" textAnchor="middle" className="fill-muted-foreground font-sans" style={{ fontSize: '6px' }}>{scoreLabel}</text>
                  </svg>
                  <div className="flex-1 min-w-0">
                    <p className="text-[10px] font-sans text-muted-foreground leading-snug">{metric.insight}</p>
                    {/* Segmented progress bar */}
                    <div className="flex gap-[2px] mt-1.5 h-[3px]">
                      {Array.from({ length: 10 }).map((_, seg) => (
                        <div
                          key={seg}
                          className="flex-1 rounded-full transition-all duration-300"
                          style={{
                            backgroundColor: seg < Math.round(metric.score / 10) ? metric.color : 'var(--secondary)',
                            opacity: seg < Math.round(metric.score / 10) ? (isHovered || isExpanded ? 0.9 : 0.6) : 0.3,
                          }}
                        />
                      ))}
                    </div>
                  </div>
                </div>

                {/* Expanded: Methodology + Details */}
                {isExpanded && (
                  <div className="mt-2 pt-2 border-t border-border/40 space-y-1.5">
                    <div className="flex items-start gap-1.5">
                      <RiInformationLine className="w-3 h-3 text-accent mt-0.5 flex-shrink-0" />
                      <p className="text-[9px] font-sans text-muted-foreground leading-relaxed">{metric.methodology}</p>
                    </div>
                    {metric.details.length > 0 && (
                      <div className="flex flex-wrap gap-1">
                        {metric.details.slice(0, 4).map((d, di) => (
                          <span key={di} className="inline-flex items-center px-1.5 py-0.5 rounded text-[8px] font-sans bg-secondary/40 text-muted-foreground border border-border/40">{d}</span>
                        ))}
                        {metric.details.length > 4 && (
                          <span className="text-[8px] font-sans text-muted-foreground">+{metric.details.length - 4} more</span>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )
          })}
        </div>
      </div>

      {/* ── Row 2: Score Drivers (compact inline) ── */}
      {drivers.length > 0 && (
        <div className="flex items-center gap-3 flex-wrap px-1">
          <span className="text-[9px] font-sans text-muted-foreground uppercase tracking-widest flex-shrink-0">Drivers</span>
          {drivers.map((driver, i) => (
            <div key={i} className="flex items-center gap-1.5">
              <span className={`w-1.5 h-1.5 rounded-full ${driver.dot} flex-shrink-0`} />
              <span className="text-[10px] font-sans text-foreground">{driver.title}</span>
              <span className={`text-[10px] font-mono font-medium ${driver.color}`}>{driver.impact > 0 ? '+' : ''}{driver.impact}</span>
            </div>
          ))}
        </div>
      )}

      {/* ── Row 3: Methodology Footer ── */}
      <div className="flex items-center gap-1.5">
        <span className="w-1.5 h-1.5 rounded-full bg-accent animate-pulse" />
        <span className="text-[9px] font-sans text-accent">Composite Model</span>
        <span className="text-[9px] font-sans text-muted-foreground">Credit 35% + Growth 25% + Leverage 20% + Diversification 20%</span>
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
                        <span className="text-xs font-sans text-foreground block">{opp.title}</span>
                        <span className="text-[10px] font-mono text-accent">{opp.revenueEstimate}</span>
                        {opp.rationale && (
                          <p className="text-[10px] font-sans text-muted-foreground mt-0.5 leading-relaxed">{generateAgenticInsight(opp)}</p>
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
