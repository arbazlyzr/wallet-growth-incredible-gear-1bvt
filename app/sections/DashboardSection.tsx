'use client'

import React, { useState } from 'react'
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
  RiLineChartLine, RiStackLine, RiLightbulbLine, RiRadarLine,
  RiFlashlightLine, RiEyeLine, RiErrorWarningLine, RiCheckboxCircleLine,
  RiPercentLine, RiCloseLine, RiFileLine, RiFlashlightFill,
  RiLoader4Line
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

function getRatingColor(rating: string): string {
  if (rating.startsWith('AA')) return 'bg-emerald-500 dark:bg-emerald-600'
  if (rating === 'A+' || rating === 'A') return 'bg-emerald-400 dark:bg-emerald-500'
  if (rating === 'A-') return 'bg-blue-500 dark:bg-blue-600'
  if (rating.startsWith('BBB')) return 'bg-amber-500 dark:bg-amber-600'
  if (rating.startsWith('BB')) return 'bg-red-500 dark:bg-red-600'
  return 'bg-stone-400 dark:bg-stone-500'
}

function getRatingBadgeClasses(rating: string): string {
  if (rating.startsWith('AA') || rating === 'A+' || rating === 'A') return 'bg-emerald-100 text-emerald-700 border border-emerald-200 dark:bg-emerald-900/30 dark:text-emerald-400 dark:border-emerald-800'
  if (rating === 'A-') return 'bg-blue-100 text-blue-700 border border-blue-200 dark:bg-blue-900/30 dark:text-blue-400 dark:border-blue-800'
  if (rating.startsWith('BBB')) return 'bg-amber-100 text-amber-700 border border-amber-200 dark:bg-amber-900/30 dark:text-amber-400 dark:border-amber-800'
  if (rating.startsWith('BB')) return 'bg-red-100 text-red-700 border border-red-200 dark:bg-red-900/30 dark:text-red-400 dark:border-red-800'
  return 'bg-stone-100 text-stone-700 border border-stone-200 dark:bg-stone-900/30 dark:text-stone-400 dark:border-stone-800'
}

function getSignalTypeStyle(type: string): string {
  const t = (type ?? '').toLowerCase()
  if (t === 'critical') return 'bg-red-100 text-red-700 border border-red-200 dark:bg-red-900/30 dark:text-red-400 dark:border-red-800'
  if (t === 'watch') return 'bg-amber-100 text-amber-700 border border-amber-200 dark:bg-amber-900/30 dark:text-amber-400 dark:border-amber-800'
  if (t === 'opportunity') return 'bg-emerald-100 text-emerald-700 border border-emerald-200 dark:bg-emerald-900/30 dark:text-emerald-400 dark:border-emerald-800'
  if (t === 'active') return 'bg-blue-100 text-blue-700 border border-blue-200 dark:bg-blue-900/30 dark:text-blue-400 dark:border-blue-800'
  return 'bg-stone-100 text-stone-700 border border-stone-200 dark:bg-stone-900/30 dark:text-stone-400 dark:border-stone-800'
}

function getStrategicColor(level: string): string {
  if (level === 'Very High') return 'bg-emerald-500 dark:bg-emerald-600'
  if (level === 'High') return 'bg-blue-500 dark:bg-blue-600'
  return 'bg-amber-500 dark:bg-amber-600'
}

// ── Hex colors for SVG pie chart (Tailwind classes don't work in SVG fill) ──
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
  const innerRadius = 55 // donut chart

  if (data.length === 0) return <p className="text-sm text-muted-foreground font-sans">No sector data available.</p>

  // Calculate total for arc computation
  const total = data.reduce((sum, s) => sum + s.wallet, 0)
  if (total === 0) return <p className="text-sm text-muted-foreground font-sans">No wallet data available.</p>

  // Build arcs
  let cumulativeAngle = -90 // start from top
  const arcs = data.map((s, i) => {
    const sliceAngle = (s.wallet / total) * 360
    const startAngle = cumulativeAngle
    const endAngle = cumulativeAngle + sliceAngle
    cumulativeAngle = endAngle

    // Convert angles to radians
    const startRad = (startAngle * Math.PI) / 180
    const endRad = (endAngle * Math.PI) / 180

    // Calculate arc points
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

    // Label position (midpoint of arc, at middle radius)
    const midAngle = (startAngle + endAngle) / 2
    const midRad = (midAngle * Math.PI) / 180
    const labelRadius = outerRadius + 14
    const labelX = cx + labelRadius * Math.cos(midRad)
    const labelY = cy + labelRadius * Math.sin(midRad)

    return { pathD, color: getSectorHexColor(s.sector), sector: s.sector, percentage: s.percentage, wallet: s.wallet, count: s.count, labelX, labelY, midAngle, index: i }
  })

  return (
    <div className="flex flex-col items-center gap-4">
      {/* SVG Pie Chart */}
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
          {/* Center label */}
          <text x={cx} y={cy - 6} textAnchor="middle" className="fill-foreground font-serif text-[13px] font-semibold">{`\u00A3${totalWalletValue}M`}</text>
          <text x={cx} y={cy + 10} textAnchor="middle" className="fill-muted-foreground font-sans text-[8px]">Total Wallet</text>
        </svg>
      </div>

      {/* Legend Grid */}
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

// ── Markdown renderer for AI insights ──────────────────────────
function formatInline(text: string): React.ReactNode {
  const parts = text.split(/\*\*(.*?)\*\*/g)
  if (parts.length === 1) return text
  return parts.map((part, i) => i % 2 === 1 ? <strong key={i} className="font-semibold text-foreground">{part}</strong> : part)
}

function renderMarkdown(text: string) {
  if (!text) return null
  return (
    <div className="space-y-1.5">
      {text.split('\n').map((line, i) => {
        if (line.startsWith('### ')) return <h4 key={i} className="font-medium text-xs mt-2 mb-1 font-serif text-foreground">{line.slice(4)}</h4>
        if (line.startsWith('## ')) return <h3 key={i} className="font-medium text-sm mt-2 mb-1 font-serif text-foreground">{line.slice(3)}</h3>
        if (line.startsWith('# ')) return <h2 key={i} className="font-semibold text-sm mt-3 mb-1 font-serif text-foreground">{line.slice(2)}</h2>
        if (line.startsWith('- ') || line.startsWith('* ')) return <li key={i} className="ml-4 list-disc text-sm font-sans text-muted-foreground">{formatInline(line.slice(2))}</li>
        if (/^\d+\.\s/.test(line)) return <li key={i} className="ml-4 list-decimal text-sm font-sans text-muted-foreground">{formatInline(line.replace(/^\d+\.\s/, ''))}</li>
        if (!line.trim()) return <div key={i} className="h-1" />
        return <p key={i} className="text-sm font-sans text-muted-foreground leading-relaxed">{formatInline(line)}</p>
      })}
    </div>
  )
}

// ── Skeleton loading state ──────────────────────────
function SkeletonDashboard() {
  return (
    <div className="space-y-6">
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
        <Card className="bg-card border-border">
          <CardContent className="p-6">
            <Skeleton className="h-5 w-40 mb-4" />
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="mb-3">
                <Skeleton className="h-3 w-24 mb-1.5" />
                <Skeleton className="h-5 w-full" />
              </div>
            ))}
          </CardContent>
        </Card>
        <Card className="bg-card border-border">
          <CardContent className="p-6">
            <Skeleton className="h-5 w-40 mb-4" />
            {Array.from({ length: 5 }).map((_, i) => (
              <Skeleton key={i} className="h-16 w-full mb-3" />
            ))}
          </CardContent>
        </Card>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {Array.from({ length: 3 }).map((_, i) => (
          <Card key={i} className="bg-card border-border">
            <CardContent className="p-5">
              <Skeleton className="h-5 w-32 mb-3" />
              <Skeleton className="h-24 w-full" />
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  )
}

// ── Risk / Opportunity Matrix (SVG Scatter Plot) ──────────────────────────
function RiskOpportunityMatrix({ companies, onCompanyClick }: { companies: PortfolioCompany[]; onCompanyClick: (c: any) => void }) {
  const [hoveredIdx, setHoveredIdx] = React.useState<number | null>(null)

  // Derive likelihood (Y) and impact (X) from company data
  // Likelihood: based on signal_type + rating_outlook + leverage
  // Impact: based on wallet size + cross-sell gap + strategic importance
  const nodes = React.useMemo(() => {
    return companies.map((co, i) => {
      // Likelihood score (0-100): higher = more likely to face risk or opportunity
      let likelihood = 50
      const st = (co?.signal_type ?? '').toLowerCase()
      if (st === 'critical') likelihood += 30
      else if (st === 'watch') likelihood += 15
      else if (st === 'opportunity') likelihood -= 10
      else if (st === 'active') likelihood -= 5
      const outlook = (co?.rating_outlook ?? '').toLowerCase()
      if (outlook === 'negative') likelihood += 15
      else if (outlook === 'positive') likelihood -= 10
      const leverage = co?.leverage_ratio ?? 0.5
      if (leverage > 1.5) likelihood += 10
      else if (leverage > 1) likelihood += 5
      else if (leverage < 0.3) likelihood -= 5
      likelihood = Math.max(5, Math.min(95, likelihood))

      // Impact score (0-100): higher = larger financial impact
      let impact = 30
      const wallet = co?.wallet_estimate_gbp_m ?? 0
      if (wallet >= 40) impact += 25
      else if (wallet >= 20) impact += 15
      else if (wallet >= 10) impact += 8
      const gap = co?.cross_sell_gap_gbp_m ?? 0
      if (gap >= 5) impact += 20
      else if (gap >= 3) impact += 12
      else if (gap >= 1) impact += 5
      const strategic = (co?.strategic_importance ?? '').toLowerCase()
      if (strategic.includes('very high')) impact += 15
      else if (strategic.includes('high')) impact += 8
      else if (strategic.includes('medium')) impact += 3
      impact = Math.max(5, Math.min(95, impact))

      // Color based on signal type
      const colorMap: Record<string, string> = {
        critical: '#ef4444',
        watch: '#f59e0b',
        opportunity: '#10b981',
        active: '#3b82f6',
      }
      const color = colorMap[st] || '#6366f1'

      // Label: first letter of company
      const label = (co?.name ?? 'X').charAt(0).toUpperCase()

      return { likelihood, impact, color, label, name: co?.name ?? 'Unknown', sector: co?.sector ?? '', signalType: st, index: i }
    })
  }, [companies])

  // SVG dimensions
  const svgW = 400
  const svgH = 300
  const padL = 40
  const padR = 20
  const padT = 20
  const padB = 36
  const plotW = svgW - padL - padR
  const plotH = svgH - padT - padB

  // Axis labels
  const xLabels = ['Low', 'Medium', 'High', 'Critical']
  const yLabels = ['Low', 'Medium', 'High', 'Very High']

  return (
    <div className="flex flex-col gap-3">
      <svg viewBox={`0 0 ${svgW} ${svgH}`} className="w-full" style={{ maxHeight: '340px' }}>
        <defs>
          {/* Gradient background for risk zones */}
          <linearGradient id="riskGradientX" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#dcfce7" stopOpacity="0.4" />
            <stop offset="50%" stopColor="#fef9c3" stopOpacity="0.4" />
            <stop offset="100%" stopColor="#fecaca" stopOpacity="0.5" />
          </linearGradient>
          <linearGradient id="riskGradientY" x1="0" y1="1" x2="0" y2="0">
            <stop offset="0%" stopColor="transparent" stopOpacity="0" />
            <stop offset="100%" stopColor="#fecaca" stopOpacity="0.3" />
          </linearGradient>
        </defs>

        {/* Background gradient */}
        <rect x={padL} y={padT} width={plotW} height={plotH} fill="url(#riskGradientX)" rx="4" />
        <rect x={padL} y={padT} width={plotW} height={plotH} fill="url(#riskGradientY)" rx="4" />

        {/* Grid lines */}
        {[0.25, 0.5, 0.75].map((frac, i) => (
          <React.Fragment key={`grid-${i}`}>
            <line x1={padL + plotW * frac} y1={padT} x2={padL + plotW * frac} y2={padT + plotH} stroke="var(--border)" strokeWidth="0.5" strokeDasharray="3,3" />
            <line x1={padL} y1={padT + plotH * frac} x2={padL + plotW} y2={padT + plotH * frac} stroke="var(--border)" strokeWidth="0.5" strokeDasharray="3,3" />
          </React.Fragment>
        ))}

        {/* Axes */}
        <line x1={padL} y1={padT + plotH} x2={padL + plotW} y2={padT + plotH} stroke="var(--border)" strokeWidth="1" />
        <line x1={padL} y1={padT} x2={padL} y2={padT + plotH} stroke="var(--border)" strokeWidth="1" />

        {/* X-axis labels (Impact) */}
        {xLabels.map((lbl, i) => (
          <text key={`x-${i}`} x={padL + (plotW / (xLabels.length)) * (i + 0.5)} y={svgH - 6} textAnchor="middle" className="fill-muted-foreground font-sans text-[8px]">{lbl}</text>
        ))}
        <text x={padL + plotW / 2} y={svgH - 18} textAnchor="middle" className="fill-muted-foreground font-sans text-[7px] uppercase tracking-wider">Impact</text>

        {/* Y-axis labels (Likelihood) */}
        {yLabels.map((lbl, i) => (
          <text key={`y-${i}`} x={padL - 6} y={padT + plotH - (plotH / yLabels.length) * (i + 0.5) + 3} textAnchor="end" className="fill-muted-foreground font-sans text-[8px]">{lbl}</text>
        ))}
        <text x={12} y={padT + plotH / 2} textAnchor="middle" className="fill-muted-foreground font-sans text-[7px] uppercase tracking-wider" transform={`rotate(-90, 12, ${padT + plotH / 2})`}>Likelihood</text>

        {/* Plot company nodes */}
        {nodes.map((node) => {
          const cx = padL + (node.impact / 100) * plotW
          const cy = padT + plotH - (node.likelihood / 100) * plotH
          const isHovered = hoveredIdx === node.index
          const r = isHovered ? 16 : 13

          return (
            <g
              key={node.index}
              className="cursor-pointer transition-all duration-200"
              onMouseEnter={() => setHoveredIdx(node.index)}
              onMouseLeave={() => setHoveredIdx(null)}
              onClick={() => onCompanyClick({ company_name: node.name, sector: node.sector })}
              opacity={hoveredIdx === null || isHovered ? 1 : 0.45}
            >
              {/* Shadow */}
              <circle cx={cx + 1} cy={cy + 1} r={r} fill="rgba(0,0,0,0.12)" />
              {/* Main circle */}
              <circle cx={cx} cy={cy} r={r} fill={node.color} stroke="var(--card)" strokeWidth="2" />
              {/* Label */}
              <text x={cx} y={cy + 4} textAnchor="middle" className="font-sans font-bold text-[10px]" fill="white">{node.label}</text>
              {/* Tooltip on hover */}
              {isHovered && (
                <>
                  <rect x={cx - 55} y={cy - r - 28} width="110" height="22" rx="4" fill="var(--popover)" stroke="var(--border)" strokeWidth="0.5" />
                  <text x={cx} y={cy - r - 14} textAnchor="middle" className="font-sans text-[9px] font-medium" fill="var(--popover-foreground)">{node.name}</text>
                </>
              )}
            </g>
          )
        })}
      </svg>

      {/* Legend */}
      <div className="flex items-center justify-center gap-4 flex-wrap">
        {[
          { label: 'Critical', color: '#ef4444' },
          { label: 'Watch', color: '#f59e0b' },
          { label: 'Opportunity', color: '#10b981' },
          { label: 'Active', color: '#3b82f6' },
        ].map((item) => (
          <div key={item.label} className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ backgroundColor: item.color }} />
            <span className="text-[10px] font-sans text-muted-foreground">{item.label}</span>
          </div>
        ))}
      </div>
    </div>
  )
}

// ── Concentration Heatmap ──────────────────────────
function ConcentrationHeatmap({ companies, onCompanyClick }: { companies: PortfolioCompany[]; onCompanyClick: (c: any) => void }) {
  // Product categories for columns
  const PRODUCT_COLS = ['Trade Finance', 'FX Hedging', 'Credit Facility', 'Cash Management', 'ESG-Linked', 'Supply Chain']

  // Determine product concentration level for a company+product
  function getProductLevel(co: PortfolioCompany, product: string): 'held' | 'gap' | 'need' | 'none' {
    const existing = Array.isArray(co?.existing_products_likely) ? co.existing_products_likely : []
    const notHeld = Array.isArray(co?.products_not_held) ? co.products_not_held : []
    const needs = Array.isArray(co?.banking_needs) ? co.banking_needs : []
    const pLower = product.toLowerCase()
    // Check if held
    if (existing.some(p => p.toLowerCase().includes(pLower) || pLower.split(' ').every(w => p.toLowerCase().includes(w)))) return 'held'
    // Check if gap (not held)
    if (notHeld.some(p => p.toLowerCase().includes(pLower) || pLower.split(' ').every(w => p.toLowerCase().includes(w)))) return 'gap'
    // Check if mentioned in banking needs
    if (needs.some(n => n.toLowerCase().includes(pLower) || pLower.split(' ').every(w => n.toLowerCase().includes(w)))) return 'need'
    return 'none'
  }

  // Determine risk-based cell color
  function getCellStyle(co: PortfolioCompany, product: string): { bg: string; text: string; label: string } {
    const level = getProductLevel(co, product)
    const st = (co?.signal_type ?? '').toLowerCase()
    const outlook = (co?.rating_outlook ?? '').toLowerCase()

    if (level === 'held') {
      // Held product: color based on company risk
      if (st === 'critical' || outlook === 'negative') return { bg: 'bg-red-500 dark:bg-red-600', text: 'text-white', label: 'Crit' }
      if (st === 'watch') return { bg: 'bg-amber-400 dark:bg-amber-500', text: 'text-amber-950 dark:text-amber-950', label: 'High' }
      return { bg: 'bg-emerald-400 dark:bg-emerald-500', text: 'text-emerald-950 dark:text-emerald-950', label: 'Low' }
    }
    if (level === 'gap') {
      // Gap = opportunity, show as medium/yellow
      return { bg: 'bg-yellow-300 dark:bg-yellow-500', text: 'text-yellow-900 dark:text-yellow-950', label: 'Med' }
    }
    if (level === 'need') {
      // Banking need but not explicitly gap
      return { bg: 'bg-sky-200 dark:bg-sky-700', text: 'text-sky-800 dark:text-sky-100', label: 'Need' }
    }
    // Not relevant
    return { bg: 'bg-secondary/40', text: 'text-muted-foreground/40', label: '--' }
  }

  // Sort companies: critical/watch first, then by wallet descending
  const sortedCompanies = React.useMemo(() => {
    const signalOrder: Record<string, number> = { critical: 0, watch: 1, opportunity: 2, active: 3 }
    return [...companies]
      .sort((a, b) => {
        const aOrder = signalOrder[(a?.signal_type ?? '').toLowerCase()] ?? 4
        const bOrder = signalOrder[(b?.signal_type ?? '').toLowerCase()] ?? 4
        if (aOrder !== bOrder) return aOrder - bOrder
        return (b?.wallet_estimate_gbp_m ?? 0) - (a?.wallet_estimate_gbp_m ?? 0)
      })
      .slice(0, 15) // Show top 15 for readability
  }, [companies])

  // Short name helper
  function shortName(name: string): string {
    const words = name.split(/\s+/)
    if (words.length <= 2) return name
    // Remove common suffixes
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

      {/* Legend */}
      <div className="flex items-center gap-3 mt-3 flex-wrap">
        {[
          { label: 'Critical', bg: 'bg-red-500' },
          { label: 'High', bg: 'bg-amber-400' },
          { label: 'Medium', bg: 'bg-yellow-300' },
          { label: 'Low', bg: 'bg-emerald-400' },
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

  const handleAgentAction = async (companyName: string, type: string, prompt: string) => {
    setModalState({ open: true, companyName, actionType: type, loading: true, result: null })
    try {
      const result = await callAIAgent(prompt, RISK_AGENT_ID)
      // Always pass the full result to the modal — it handles all parsing/rendering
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

  if (loading) return <SkeletonDashboard />

  const hasData = Array.isArray(portfolioCompanies) && portfolioCompanies.length > 0
  const safeSectorData = Array.isArray(sectorData) ? sectorData : []
  const safeTopOps = Array.isArray(topOpportunities) ? topOpportunities : []
  const safeRiskCompanies = Array.isArray(riskCompanies) ? riskCompanies : []
  const safeSignalTypes = signalTypes ?? {}
  const safeRatingDist = ratingDist ?? {}
  const safeStrategicDist = strategicDist ?? {}

  // Rating sort order
  const ratingOrder = ['AA-', 'A+', 'A', 'A-', 'BBB+', 'BBB', 'BBB-', 'BB+', 'NR']
  const sortedRatings = ratingOrder.filter(r => (safeRatingDist[r] ?? 0) > 0)
  const maxRatingCount = Math.max(...sortedRatings.map(r => safeRatingDist[r] ?? 0), 1)

  // Strategic importance sort order
  const strategicOrder = ['Very High', 'High', 'Medium']
  const sortedStrategic = strategicOrder.filter(s => (safeStrategicDist[s] ?? 0) > 0)
  const maxStrategicCount = Math.max(...sortedStrategic.map(s => safeStrategicDist[s] ?? 0), 1)
  const totalStrategic = sortedStrategic.reduce((sum, s) => sum + (safeStrategicDist[s] ?? 0), 0)

  // AI dashboard data
  const execSummary = dashboardData?.executive_summary ?? ''
  const aiTopOps = Array.isArray(dashboardData?.top_opportunities) ? dashboardData.top_opportunities : []
  const aiRisks = Array.isArray(dashboardData?.risk_alerts) ? dashboardData.risk_alerts : []
  const aiProspects = Array.isArray(dashboardData?.prospects) ? dashboardData.prospects : []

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
      {/* ═══ AI Executive Summary ═══ */}
      {execSummary && (
        <Card className="bg-card border-border border-l-4 border-l-accent">
          <CardContent className="p-4">
            <div className="flex items-start gap-3">
              <div className="w-8 h-8 rounded-lg bg-accent/15 flex items-center justify-center flex-shrink-0 mt-0.5">
                <RiLightbulbLine className="w-4 h-4 text-accent" />
              </div>
              <div className="min-w-0 flex-1">
                <h3 className="font-serif text-xs font-medium text-accent uppercase tracking-wider mb-1.5">AI Executive Summary</h3>
                {renderMarkdown(execSummary)}
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* ═══ AI-Generated Insights (shown first) ═══ */}
      {(aiTopOps.length > 0 || aiRisks.length > 0 || aiProspects.length > 0) && (
        <Card className="bg-card border-border border-l-4 border-l-accent">
          <CardHeader className="pb-2">
            <CardTitle className="font-serif text-sm font-medium flex items-center gap-2">
              <RiLightbulbLine className="w-4 h-4 text-accent" />
              AI-Generated Insights
            </CardTitle>
          </CardHeader>
          <CardContent className="px-5 pb-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {/* AI Top Opportunities */}
              {aiTopOps.length > 0 && (
                <div>
                  <h4 className="text-[10px] font-sans text-accent uppercase tracking-wider font-medium mb-2">AI-Identified Opportunities</h4>
                  <div className="space-y-2">
                    {aiTopOps.slice(0, 4).map((op: any, i: number) => (
                      <div
                        key={i}
                        className="p-2.5 rounded-lg bg-secondary/20 border border-border hover:bg-secondary/40 cursor-pointer transition-colors"
                        onClick={() => onCompanyClick({ company_name: op?.company_name, sector: op?.sector })}
                      >
                        <div className="flex items-center justify-between mb-1">
                          <span className="text-xs font-sans font-medium text-foreground">{op?.company_name ?? 'Unknown'}</span>
                          <span className="text-[10px] font-mono text-accent">{op?.estimated_wallet ?? ''}</span>
                        </div>
                        <p className="text-xs font-sans text-muted-foreground">{op?.recommended_action ?? op?.justification ?? ''}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* AI Risk Alerts */}
              {aiRisks.length > 0 && (
                <div>
                  <h4 className="text-[10px] font-sans text-red-600 dark:text-red-400 uppercase tracking-wider font-medium mb-2">AI Risk Alerts</h4>
                  <div className="space-y-2">
                    {aiRisks.slice(0, 3).map((risk: any, i: number) => (
                      <div
                        key={i}
                        className="p-2.5 rounded-lg bg-red-50/50 dark:bg-red-900/10 border border-red-200/50 dark:border-red-900/30 hover:bg-red-50 dark:hover:bg-red-900/20 cursor-pointer transition-colors"
                        onClick={() => onCompanyClick({ company_name: risk?.company, sector: '' })}
                      >
                        <div className="flex items-center justify-between mb-1">
                          <span className="text-xs font-sans font-medium text-foreground">{risk?.company ?? 'Unknown'}</span>
                          <span className={`inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-sans ${getSignalTypeStyle(risk?.severity ?? '')}`}>
                            {risk?.severity ?? ''}
                          </span>
                        </div>
                        <p className="text-xs font-sans text-muted-foreground">{risk?.description ?? ''}</p>
                        {risk?.recommended_action && (
                          <p className="text-xs font-sans text-accent mt-1">{risk.recommended_action}</p>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* AI Prospects */}
              {aiProspects.length > 0 && (
                <div>
                  <h4 className="text-[10px] font-sans text-blue-600 dark:text-blue-400 uppercase tracking-wider font-medium mb-2">Growth Prospects</h4>
                  <div className="space-y-2">
                    {aiProspects.slice(0, 3).map((p: any, i: number) => (
                      <div
                        key={i}
                        className="p-2.5 rounded-lg bg-secondary/20 border border-border hover:bg-secondary/40 cursor-pointer transition-colors"
                        onClick={() => onCompanyClick({ company_name: p?.company_name, sector: p?.sector })}
                      >
                        <div className="flex items-center justify-between mb-1">
                          <span className="text-xs font-sans font-medium text-foreground">{p?.company_name ?? 'Unknown'}</span>
                          <span className="text-[10px] font-mono text-accent">{p?.estimated_wallet ?? ''}</span>
                        </div>
                        <p className="text-xs font-sans text-muted-foreground">{p?.rationale ?? p?.suggested_approach ?? ''}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      )}

      {/* ═══ KPI Summary Row ═══ */}
      <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-5 gap-3">
        <KPICard
          title="Portfolio Wallet"
          value={`\u00A3${totalWallet ?? 0}M`}
          subtitle="Total estimated wallet"
          icon={<RiBriefcaseLine className="w-5 h-5" />}
        />
        <KPICard
          title="Cross-Sell Gap"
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

      {/* ═══ Two Column Layout: Sector + Opportunities ═══ */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">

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

        {/* ── Top Opportunities Table ── */}
        <Card className="bg-card border-border">
          <CardHeader className="pb-2">
            <CardTitle className="font-serif text-sm font-medium flex items-center gap-2">
              <RiStarLine className="w-4 h-4 text-accent" />
              Top Cross-Sell Opportunities
              <span className="ml-auto text-xs font-sans text-muted-foreground font-normal">{safeTopOps.length} companies</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="px-5 pb-5">
            <ScrollArea className="h-[360px]">
              {safeTopOps.length === 0 && (
                <p className="text-sm text-muted-foreground font-sans">No opportunities data available.</p>
              )}
              {/* Table header */}
              {safeTopOps.length > 0 && (
                <div className="grid grid-cols-12 gap-2 px-3 py-1.5 text-[10px] font-sans text-muted-foreground uppercase tracking-wider border-b border-border mb-1 sticky top-0 bg-card z-10">
                  <div className="col-span-3">Company</div>
                  <div className="col-span-2">Sector</div>
                  <div className="col-span-2 text-right">Wallet</div>
                  <div className="col-span-2 text-right">Gap</div>
                  <div className="col-span-2">Confidence</div>
                  <div className="col-span-1 text-right">Imp.</div>
                </div>
              )}
              <div className="space-y-0.5">
                {safeTopOps.map((co, i) => {
                  const topOp = Array.isArray(co?.top_opportunities) ? co.top_opportunities[0] : null
                  const confidence = topOp?.confidence_pct ?? 0
                  return (
                    <div key={co?.id ?? i} className="group">
                      <div
                        className="grid grid-cols-12 gap-2 items-center px-3 py-2.5 rounded-lg hover:bg-secondary/40 cursor-pointer transition-colors"
                        onClick={() => onCompanyClick({ company_name: co?.name, sector: co?.sector })}
                      >
                        <div className="col-span-3">
                          <span className="text-xs font-sans font-medium text-foreground group-hover:text-accent transition-colors truncate block">{co?.name ?? 'Unknown'}</span>
                        </div>
                        <div className="col-span-2">
                          <span className={`inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-sans ${getSignalTypeStyle(co?.signal_type ?? '')}`}>
                            {co?.sector ?? ''}
                          </span>
                        </div>
                        <div className="col-span-2 text-right">
                          <span className="text-xs font-mono text-foreground">{`\u00A3${co?.wallet_estimate_gbp_m ?? 0}M`}</span>
                        </div>
                        <div className="col-span-2 text-right">
                          <span className="text-xs font-mono text-emerald-600 dark:text-emerald-400">{`\u00A3${co?.cross_sell_gap_gbp_m ?? 0}M`}</span>
                        </div>
                        <div className="col-span-2">
                          <div className="flex items-center gap-1.5">
                            <div className="flex-1 h-1.5 bg-secondary/50 rounded-full overflow-hidden">
                              <div
                                className="h-full rounded-full bg-accent transition-all duration-500"
                                style={{ width: `${confidence}%` }}
                              />
                            </div>
                            <span className="text-[10px] font-mono text-muted-foreground w-7 text-right">{confidence}%</span>
                          </div>
                        </div>
                        <div className="col-span-1 text-right">
                          <RiArrowRightSLine className="w-3.5 h-3.5 text-muted-foreground group-hover:text-accent inline-block transition-colors" />
                        </div>
                      </div>
                      {/* Hover-revealed action buttons for opportunities */}
                      <div className="px-3 pb-1 flex flex-wrap gap-1.5 opacity-0 group-hover:opacity-100 transition-opacity max-h-0 group-hover:max-h-10 overflow-hidden">
                        <button
                          onClick={(e) => { e.stopPropagation(); onCompanyClick({ company_name: co?.name, sector: co?.sector }); }}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[10px] font-sans bg-accent/10 text-accent hover:bg-accent/20 transition-colors border border-accent/20"
                        >
                          <RiEyeLine className="w-3 h-3" />View Company
                        </button>
                        <button
                          onClick={(e) => {
                            e.stopPropagation()
                            handleAgentAction(
                              co?.name ?? 'Unknown',
                              'prepare_pitch',
                              `Prepare a cross-sell pitch strategy for ${co?.name ?? 'this company'}. Sector: ${co?.sector ?? ''}. Current wallet: ${co?.wallet_estimate_gbp_m ?? 0}M GBP, cross-sell gap: ${co?.cross_sell_gap_gbp_m ?? 0}M GBP, bank share: ${co?.bank_share_pct ?? 0}%. Top opportunity: ${topOp?.product ?? 'N/A'} with ${confidence}% confidence. Include: key talking points, recommended products, timing, and approach strategy.`
                            )
                          }}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[10px] font-sans bg-emerald-50 text-emerald-600 hover:bg-emerald-100 dark:bg-emerald-900/20 dark:text-emerald-400 dark:hover:bg-emerald-900/30 transition-colors border border-emerald-200 dark:border-emerald-800"
                        >
                          <RiFlashlightFill className="w-3 h-3" />Prepare Pitch
                        </button>
                      </div>
                      {/* Agent result now shown in modal */}
                    </div>
                  )
                })}
              </div>
            </ScrollArea>
          </CardContent>
        </Card>
      </div>

      {/* ═══ Three Column Row: Rating, Signals, Strategic ═══ */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">

        {/* ── Credit Rating Distribution ── */}
        <Card className="bg-card border-border">
          <CardHeader className="pb-2">
            <CardTitle className="font-serif text-sm font-medium flex items-center gap-2">
              <RiShieldCheckLine className="w-4 h-4 text-accent" />
              Credit Ratings
            </CardTitle>
          </CardHeader>
          <CardContent className="px-5 pb-5">
            <div className="space-y-2.5">
              {sortedRatings.map((rating) => {
                const count = safeRatingDist[rating] ?? 0
                const pct = Math.round((count / maxRatingCount) * 100)
                return (
                  <div key={rating}>
                    <div className="flex items-center justify-between mb-1">
                      <span className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-mono font-semibold ${getRatingBadgeClasses(rating)}`}>
                        {rating}
                      </span>
                      <span className="text-xs font-mono text-muted-foreground">{count} {count === 1 ? 'company' : 'companies'}</span>
                    </div>
                    <div className="h-2 bg-secondary/50 rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-700 ease-out ${getRatingColor(rating)}`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                )
              })}
            </div>
            {sortedRatings.length === 0 && (
              <p className="text-sm text-muted-foreground font-sans">No rating data available.</p>
            )}
          </CardContent>
        </Card>

        {/* ── Signal Type Distribution ── */}
        <Card className="bg-card border-border">
          <CardHeader className="pb-2">
            <CardTitle className="font-serif text-sm font-medium flex items-center gap-2">
              <RiRadarLine className="w-4 h-4 text-accent" />
              Signal Distribution
            </CardTitle>
          </CardHeader>
          <CardContent className="px-5 pb-5">
            <div className="grid grid-cols-2 gap-3">
              {Object.entries(safeSignalTypes).map(([type, count]) => {
                const iconMap: Record<string, React.ReactNode> = {
                  'opportunity': <RiFlashlightLine className="w-4 h-4" />,
                  'watch': <RiEyeLine className="w-4 h-4" />,
                  'critical': <RiErrorWarningLine className="w-4 h-4" />,
                  'active': <RiCheckboxCircleLine className="w-4 h-4" />,
                }
                return (
                  <div key={type} className="p-3 rounded-lg bg-secondary/30 border border-border">
                    <div className="flex items-center gap-2 mb-2">
                      <span className={`inline-flex items-center justify-center w-7 h-7 rounded-md ${getSignalTypeStyle(type)}`}>
                        {iconMap[type] ?? <RiPulseLine className="w-4 h-4" />}
                      </span>
                    </div>
                    <div className="font-serif text-lg font-semibold text-foreground">{count}</div>
                    <span className="text-[10px] font-sans text-muted-foreground uppercase tracking-wider">{type}</span>
                  </div>
                )
              })}
            </div>
            {Object.keys(safeSignalTypes).length === 0 && (
              <p className="text-sm text-muted-foreground font-sans">No signal data available.</p>
            )}
          </CardContent>
        </Card>

        {/* ── Strategic Importance ── */}
        <Card className="bg-card border-border">
          <CardHeader className="pb-2">
            <CardTitle className="font-serif text-sm font-medium flex items-center gap-2">
              <RiBarChartBoxLine className="w-4 h-4 text-accent" />
              Strategic Importance
            </CardTitle>
          </CardHeader>
          <CardContent className="px-5 pb-5">
            <div className="space-y-3">
              {sortedStrategic.map((level) => {
                const count = safeStrategicDist[level] ?? 0
                const pct = totalStrategic > 0 ? Math.round((count / totalStrategic) * 100) : 0
                const barPct = Math.round((count / maxStrategicCount) * 100)
                return (
                  <div key={level}>
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-xs font-sans text-foreground font-medium">{level}</span>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-mono text-muted-foreground">{count}</span>
                        <span className="text-[10px] font-mono text-muted-foreground">({pct}%)</span>
                      </div>
                    </div>
                    <div className="h-3 bg-secondary/50 rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-700 ease-out ${getStrategicColor(level)}`}
                        style={{ width: `${barPct}%` }}
                      />
                    </div>
                  </div>
                )
              })}
            </div>
            {sortedStrategic.length === 0 && (
              <p className="text-sm text-muted-foreground font-sans">No strategic data available.</p>
            )}
            {totalStrategic > 0 && (
              <div className="mt-4 pt-3 border-t border-border">
                <div className="flex items-center gap-1">
                  {sortedStrategic.map((level) => {
                    const count = safeStrategicDist[level] ?? 0
                    const pct = totalStrategic > 0 ? Math.round((count / totalStrategic) * 100) : 0
                    return (
                      <div
                        key={level}
                        className={`h-2 rounded-full ${getStrategicColor(level)} transition-all duration-500`}
                        style={{ width: `${pct}%` }}
                        title={`${level}: ${count} (${pct}%)`}
                      />
                    )
                  })}
                </div>
                <div className="flex items-center justify-between mt-1.5">
                  <span className="text-[10px] font-sans text-muted-foreground">Very High</span>
                  <span className="text-[10px] font-sans text-muted-foreground">Medium</span>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* ═══ Risk & Concentration Visuals ═══ */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">

        {/* ── Risk / Opportunity Matrix (Scatter Plot) ── */}
        <Card className="bg-card border-border">
          <CardHeader className="pb-2">
            <CardTitle className="font-serif text-sm font-medium flex items-center gap-2">
              <RiAlertLine className="w-4 h-4 text-red-600 dark:text-red-400" />
              Risk / Opportunity Matrix
              <span className="ml-auto text-xs font-sans text-muted-foreground font-normal">{Array.isArray(portfolioCompanies) ? portfolioCompanies.length : 0} companies</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="px-5 pb-5">
            <RiskOpportunityMatrix companies={Array.isArray(portfolioCompanies) ? portfolioCompanies : []} onCompanyClick={onCompanyClick} />
          </CardContent>
        </Card>

        {/* ── Product Concentration Heatmap ── */}
        <Card className="bg-card border-border">
          <CardHeader className="pb-2">
            <CardTitle className="font-serif text-sm font-medium flex items-center gap-2">
              <RiBarChartBoxLine className="w-4 h-4 text-accent" />
              Concentration Heatmap
              <span className="ml-auto text-xs font-sans text-muted-foreground font-normal">Product exposure</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="px-5 pb-5">
            <ConcentrationHeatmap companies={Array.isArray(portfolioCompanies) ? portfolioCompanies : []} onCompanyClick={onCompanyClick} />
          </CardContent>
        </Card>

      </div>

      {/* Agent Result Modal */}
      <AgentResultModal state={modalState} onClose={closeModal} />
    </div>
  )
}
