'use client'

import React, { useState, useMemo } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  RiBuilding2Line, RiLineChartLine, RiBarChartBoxLine,
  RiCalendarLine, RiAlertLine, RiArrowUpSLine, RiArrowDownSLine,
  RiPieChartLine, RiStarLine, RiGroupLine,
  RiCheckboxCircleLine, RiTimeLine, RiShieldCheckLine,
  RiPercentLine, RiBriefcaseLine, RiFlashlightFill
} from 'react-icons/ri'
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Tooltip as RechartsTooltip, XAxis, YAxis } from 'recharts'
import { ChartContainer, type ChartConfig } from '@/components/ui/chart'

const IG_RATINGS_AP = new Set(['AAA', 'AA+', 'AA', 'AA-', 'A+', 'A', 'A-', 'BBB+', 'BBB', 'BBB-'])

// ── Props Interface ──
interface AccountPlansSectionProps {
  companies: any[]
  allData: any
  portfolioCompanies: any[]
  prospectClients?: any[]
}

type TabKey = 'overview' | 'kpis' | 'analytics' | 'products' | 'wallet' | 'strategy'

// ── Signal color mapping ──
function signalBadge(signalType: string, signalText: string) {
  const st = (signalType ?? '').toLowerCase()
  if (st === 'critical') return <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-sans font-medium bg-red-100 text-red-700 border border-red-200 dark:bg-red-900/30 dark:text-red-400 dark:border-red-800">{signalText}</span>
  if (st === 'watch') return <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-sans font-medium bg-amber-100 text-amber-700 border border-amber-200 dark:bg-amber-900/30 dark:text-amber-400 dark:border-amber-800">{signalText}</span>
  if (st === 'opportunity') return <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-sans font-medium bg-emerald-100 text-emerald-700 border border-emerald-200 dark:bg-emerald-900/30 dark:text-emerald-400 dark:border-emerald-800">{signalText}</span>
  if (st === 'active') return <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-sans font-medium bg-blue-100 text-blue-700 border border-blue-200 dark:bg-blue-900/30 dark:text-blue-400 dark:border-blue-800">{signalText}</span>
  return <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-sans font-medium bg-secondary text-muted-foreground border border-border">{signalText || '--'}</span>
}

function importanceBadge(importance: string) {
  switch (importance) {
    case 'Very High': return <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-sans font-medium bg-red-100 text-red-700 border border-red-200 dark:bg-red-900/30 dark:text-red-400 dark:border-red-800">{importance}</span>
    case 'High': return <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-sans font-medium bg-amber-100 text-amber-700 border border-amber-200 dark:bg-amber-900/30 dark:text-amber-400 dark:border-amber-800">{importance}</span>
    case 'Medium': return <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-sans font-medium bg-sky-100 text-sky-700 border border-sky-200 dark:bg-sky-900/30 dark:text-sky-400 dark:border-sky-800">{importance}</span>
    default: return <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-sans font-medium bg-secondary text-muted-foreground border border-border">{importance || 'Low'}</span>
  }
}

// ── Review status helper ──
function reviewStatus(dateStr: string): { label: string; color: string } {
  if (!dateStr) return { label: 'Unknown', color: 'bg-secondary text-muted-foreground border-border' }
  const now = new Date('2026-03-23')
  // Parse quarter format like "2026-Q2"
  const qMatch = dateStr.match(/(\d{4})-Q(\d)/)
  let targetDate: Date
  if (qMatch) {
    const year = parseInt(qMatch[1])
    const quarter = parseInt(qMatch[2])
    const monthMap: Record<number, number> = { 1: 2, 2: 5, 3: 8, 4: 11 }
    targetDate = new Date(year, monthMap[quarter] ?? 2, 28)
  } else {
    targetDate = new Date(dateStr)
    if (isNaN(targetDate.getTime())) return { label: dateStr, color: 'bg-secondary text-muted-foreground border-border' }
  }
  const diffDays = Math.floor((targetDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24))
  if (diffDays < 0) return { label: 'Overdue', color: 'bg-red-100 text-red-700 border-red-200 dark:bg-red-900/30 dark:text-red-400 dark:border-red-800' }
  if (diffDays <= 60) return { label: 'Upcoming', color: 'bg-amber-100 text-amber-700 border-amber-200 dark:bg-amber-900/30 dark:text-amber-400 dark:border-amber-800' }
  return { label: 'Scheduled', color: 'bg-emerald-100 text-emerald-700 border-emerald-200 dark:bg-emerald-900/30 dark:text-emerald-400 dark:border-emerald-800' }
}

// ── KPI Progress Bar component ──
function KPIBar({ label, valueLabel, percentage, color }: {
  label: string; valueLabel: string; percentage: number; color: string
}) {
  const gradientMap: Record<string, string> = {
    emerald: 'linear-gradient(90deg, #34d399, #059669)',
    blue: 'linear-gradient(90deg, #60a5fa, #2563eb)',
    violet: 'linear-gradient(90deg, #a78bfa, #7c3aed)',
    amber: 'linear-gradient(90deg, #fbbf24, #d97706)',
  }
  const gradient = gradientMap[color] ?? 'linear-gradient(90deg, var(--accent), var(--accent))'
  const textColor = color === 'emerald' ? 'text-emerald-600 dark:text-emerald-400'
    : color === 'blue' ? 'text-blue-600 dark:text-blue-400'
    : color === 'violet' ? 'text-violet-600 dark:text-violet-400'
    : color === 'amber' ? 'text-amber-600 dark:text-amber-400'
    : 'text-accent'

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <span className="text-sm font-sans text-foreground font-medium">{label}</span>
        <span className={`text-sm font-mono font-semibold ${textColor}`}>{valueLabel}</span>
      </div>
      <div className="w-full h-3 bg-secondary/50 rounded-full overflow-hidden cursor-pointer hover:h-4 transition-all duration-200 relative">
        <div
          className="h-full rounded-full transition-all duration-700 ease-out shadow-sm"
          style={{ width: `${Math.min(percentage, 100)}%`, background: gradient }}
        />
      </div>
    </div>
  )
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

const apRevenueChartConfig = { value: { label: 'Revenue (£M)', color: 'hsl(var(--accent))' } } satisfies ChartConfig

function RevenueProjectionChart({ data }: { data: { month: string; value: number }[] }) {
  const gid = React.useId().replace(/:/g, '')
  return (
    <div className="rounded-xl border border-border/50 bg-card/40 p-1">
      <ChartContainer config={apRevenueChartConfig} className="h-[200px] w-full aspect-auto">
        <AreaChart data={data} margin={{ top: 8, right: 10, left: 0, bottom: 0 }}>
          <defs>
            <linearGradient id={`revProj-${gid}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="hsl(var(--accent))" stopOpacity={0.32} />
              <stop offset="100%" stopColor="hsl(var(--accent))" stopOpacity={0.02} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" opacity={0.5} />
          <XAxis dataKey="month" tickLine={false} axisLine={false} tickMargin={8} tick={{ fontSize: 11 }} />
          <YAxis
            domain={['dataMin - 2', 'dataMax + 2']}
            width={38}
            tickLine={false}
            axisLine={false}
            tickFormatter={(v) => `£${v}`}
            tick={{ fontSize: 10 }}
          />
          <RechartsTooltip
            content={({ active, payload }) => {
              if (!active || !payload?.[0]) return null
              const row = payload[0].payload as (typeof data)[0]
              const idx = data.findIndex(x => x.month === row.month)
              const prev = idx > 0 ? data[idx - 1] : null
              const delta = prev != null ? row.value - prev.value : null
              return (
                <div className="rounded-lg border border-border bg-popover px-3 py-2 text-xs shadow-lg max-w-xs">
                  <p className="font-semibold text-foreground">{row.month} (2026 model)</p>
                  <p className="text-muted-foreground tabular-nums">{'\u00A3'}{row.value}M projected revenue</p>
                  {delta != null && (
                    <p className={`text-[11px] mt-0.5 ${delta >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'}`}>
                      {delta >= 0 ? `+£${delta.toFixed(1)}M vs prior month` : `£${delta.toFixed(1)}M vs prior month`}
                    </p>
                  )}
                  <p className="text-[10px] text-muted-foreground mt-1 leading-snug">Illustrative trajectory from wallet capture assumptions in account planning.</p>
                </div>
              )
            }}
          />
          <Area
            type="monotone"
            dataKey="value"
            stroke="hsl(var(--accent))"
            strokeWidth={2.5}
            fill={`url(#revProj-${gid})`}
            dot={{ r: 3, strokeWidth: 2, fill: 'hsl(var(--background))', stroke: 'hsl(var(--accent))' }}
            activeDot={{ r: 5, strokeWidth: 0 }}
            isAnimationActive
            animationDuration={850}
          />
        </AreaChart>
      </ChartContainer>
    </div>
  )
}

// ── Main Component ──
export default function AccountPlansSection({ companies, allData, portfolioCompanies, prospectClients }: AccountPlansSectionProps) {
  const [activeTab, setActiveTab] = useState<TabKey>('overview')
  const [selectedRow, setSelectedRow] = useState<number | null>(null)
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc')
  const [hoveredWalletPoint, setHoveredWalletPoint] = useState<number | null>(null)
  const [hoveredBankShare, setHoveredBankShare] = useState<number | null>(null)
  const [hoveredProduct, setHoveredProduct] = useState<number | null>(null)
  const [hoveredGap, setHoveredGap] = useState<number | null>(null)

  // ── All useMemo hooks BEFORE any conditional returns ──
  const safeCompanies = useMemo(() =>
    Array.isArray(portfolioCompanies) ? portfolioCompanies : [],
    [portfolioCompanies]
  )

  const sortedByWallet = useMemo(() =>
    [...safeCompanies].sort((a, b) =>
      sortDir === 'desc'
        ? (b?.wallet_estimate_gbp_m ?? 0) - (a?.wallet_estimate_gbp_m ?? 0)
        : (a?.wallet_estimate_gbp_m ?? 0) - (b?.wallet_estimate_gbp_m ?? 0)
    ),
    [safeCompanies, sortDir]
  )

  const totalClients = safeCompanies.length
  const totalWallet = useMemo(() =>
    safeCompanies.reduce((s, c) => s + (c?.wallet_estimate_gbp_m ?? 0), 0),
    [safeCompanies]
  )
  const avgBankShare = useMemo(() =>
    totalClients > 0
      ? Math.round(safeCompanies.reduce((s, c) => s + (c?.bank_share_est_pct ?? 0), 0) / totalClients * 10) / 10
      : 0,
    [safeCompanies, totalClients]
  )
  const totalGap = useMemo(() =>
    safeCompanies.reduce((s, c) => s + (c?.cross_sell_gap_gbp_m ?? 0), 0),
    [safeCompanies]
  )

  // ── KPIs tab: Top performers ──
  const topPerformers = useMemo(() =>
    [...safeCompanies]
      .sort((a, b) => (b?.wallet_estimate_gbp_m ?? 0) - (a?.wallet_estimate_gbp_m ?? 0))
      .slice(0, 5),
    [safeCompanies]
  )

  const topPerformerMax = useMemo(() =>
    topPerformers.length > 0 ? (topPerformers[0]?.wallet_estimate_gbp_m ?? 1) : 1,
    [topPerformers]
  )

  // ── KPIs tab: Review calendar ──
  const reviewCalendar = useMemo(() =>
    [...safeCompanies]
      .filter(c => c?.annual_review_due)
      .sort((a, b) => {
        const aDate = a?.annual_review_due ?? ''
        const bDate = b?.annual_review_due ?? ''
        return aDate.localeCompare(bDate)
      }),
    [safeCompanies]
  )

  // ── Analytics tab: Sector wallet distribution ──
  const sectorWallet = useMemo(() => {
    const map: Record<string, number> = {}
    safeCompanies.forEach(c => {
      const sector = c?.sector ?? 'Other'
      map[sector] = (map[sector] ?? 0) + (c?.wallet_estimate_gbp_m ?? 0)
    })
    return Object.entries(map)
      .map(([sector, wallet]) => ({ sector, wallet }))
      .sort((a, b) => b.wallet - a.wallet)
  }, [safeCompanies])

  // ── Analytics tab: Strategic importance breakdown ──
  const importanceBreakdown = useMemo(() => {
    const counts: Record<string, number> = { 'Very High': 0, 'High': 0, 'Medium': 0, 'Low': 0 }
    safeCompanies.forEach(c => {
      const imp = c?.strategic_importance ?? 'Low'
      counts[imp] = (counts[imp] ?? 0) + 1
    })
    return counts
  }, [safeCompanies])

  // ── Analytics tab: Rating distribution ──
  const ratingDistribution = useMemo(() => {
    const map: Record<string, number> = {}
    safeCompanies.forEach(c => {
      const rating = c?.sp_rating ?? 'NR'
      map[rating] = (map[rating] ?? 0) + 1
    })
    // Sort by rating order
    const ratingOrder = ['AAA', 'AA+', 'AA', 'AA-', 'A+', 'A', 'A-', 'BBB+', 'BBB', 'BBB-', 'BB+', 'BB', 'BB-', 'B+', 'B', 'B-', 'NR']
    return Object.entries(map)
      .sort((a, b) => {
        const aIdx = ratingOrder.indexOf(a[0])
        const bIdx = ratingOrder.indexOf(b[0])
        return (aIdx === -1 ? 99 : aIdx) - (bIdx === -1 ? 99 : bIdx)
      })
      .map(([rating, count]) => ({ rating, count }))
  }, [safeCompanies])

  // ── Analytics tab: Revenue projection SVG data ──
  const projectionData = useMemo(() => [
    { month: 'Jan', value: 42 },
    { month: 'Feb', value: 45 },
    { month: 'Mar', value: 44 },
    { month: 'Apr', value: 48 },
    { month: 'May', value: 52 },
    { month: 'Jun', value: 55 },
  ], [])

  // Tab definitions
  const tabs: { key: TabKey; label: string; icon: React.ReactNode }[] = [
    { key: 'overview', label: 'Overview', icon: <RiBarChartBoxLine className="w-4 h-4" /> },
    { key: 'kpis', label: 'KPIs & Performance', icon: <RiLineChartLine className="w-4 h-4" /> },
    { key: 'analytics', label: 'Analytics', icon: <RiPieChartLine className="w-4 h-4" /> },
    { key: 'products', label: 'Product Exposure', icon: <RiBriefcaseLine className="w-4 h-4" /> },
    { key: 'wallet', label: 'Wallet Share', icon: <RiPercentLine className="w-4 h-4" /> },
    { key: 'strategy', label: 'Strategy', icon: <RiStarLine className="w-4 h-4" /> },
  ]

  return (
    <div className="space-y-6 font-sans">
      {/* ── Tab navigation ── */}
      <div className="flex items-center gap-1 p-1 bg-secondary/30 rounded-xl w-fit">
        {tabs.map(tab => (
          <button
            key={tab.key}
            onClick={() => setActiveTab(tab.key)}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-sans font-medium transition-all duration-200 ${activeTab === tab.key ? 'bg-accent text-white shadow-sm' : 'text-muted-foreground hover:text-foreground'}`}
          >
            {tab.icon}
            {tab.label}
          </button>
        ))}
      </div>

      {/* ── Agentic Insight Banner ── */}
      <div className="flex items-center gap-2 px-3 py-2.5 rounded-lg bg-accent/5 border border-accent/15">
        <span className="w-1.5 h-1.5 rounded-full bg-accent animate-pulse flex-shrink-0" />
        <span className="text-[11px] font-sans text-foreground">
          <span className="font-medium text-accent">Portfolio Analytics</span>
          {' '}managing {totalClients} accounts with{' '}
          <span className="font-mono font-medium text-emerald-600 dark:text-emerald-400">{'\u00A3'}{totalWallet.toFixed(0)}M</span>
          {' '}total wallet --{' '}
          <span className="font-mono font-medium text-emerald-600 dark:text-emerald-400">{'\u00A3'}{totalGap.toFixed(0)}M</span>
          {' '}cross-sell opportunity identified
        </span>
      </div>

      {/* ════════════════════════════════════════════ */}
      {/* ── OVERVIEW TAB ── */}
      {/* ════════════════════════════════════════════ */}
      {activeTab === 'overview' && (
        <div className="space-y-6">
          {/* Summary cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            <Card className="bg-card border-border">
              <CardContent className="p-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-lg bg-blue-100 dark:bg-blue-900/20 flex items-center justify-center flex-shrink-0">
                    <RiGroupLine className="w-5 h-5 text-blue-600 dark:text-blue-400" />
                  </div>
                  <div>
                    <p className="text-xs font-sans text-muted-foreground uppercase tracking-wider">Total Clients</p>
                    <p className="text-2xl font-mono font-semibold text-foreground">{totalClients}</p>
                  </div>
                </div>
              </CardContent>
            </Card>
            <Card className="bg-card border-border">
              <CardContent className="p-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-lg bg-emerald-100 dark:bg-emerald-900/20 flex items-center justify-center flex-shrink-0">
                    <RiBriefcaseLine className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
                  </div>
                  <div>
                    <p className="text-xs font-sans text-muted-foreground uppercase tracking-wider">Total Wallet</p>
                    <p className="text-2xl font-mono font-semibold text-foreground">{'\u00A3'}{totalWallet.toFixed(1)}M</p>
                  </div>
                </div>
              </CardContent>
            </Card>
            <Card className="bg-card border-border">
              <CardContent className="p-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-lg bg-violet-100 dark:bg-violet-900/20 flex items-center justify-center flex-shrink-0">
                    <RiPercentLine className="w-5 h-5 text-violet-600 dark:text-violet-400" />
                  </div>
                  <div>
                    <p className="text-xs font-sans text-muted-foreground uppercase tracking-wider">Avg Bank Share</p>
                    <p className="text-2xl font-mono font-semibold text-foreground">{avgBankShare}%</p>
                  </div>
                </div>
              </CardContent>
            </Card>
            <Card className="bg-card border-border">
              <CardContent className="p-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-lg bg-amber-100 dark:bg-amber-900/20 flex items-center justify-center flex-shrink-0">
                    <RiFlashlightFill className="w-5 h-5 text-amber-600 dark:text-amber-400" />
                  </div>
                  <div>
                    <p className="text-xs font-sans text-muted-foreground uppercase tracking-wider">Cross-Sell Gap</p>
                    <p className="text-2xl font-mono font-semibold text-foreground">{'\u00A3'}{totalGap.toFixed(1)}M</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Account Plans Table */}
          <Card className="bg-card border-border">
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <CardTitle className="text-sm font-sans font-medium flex items-center gap-2">
                  <RiBuilding2Line className="w-4 h-4 text-accent" />
                  Account Plans
                  <Badge variant="outline" className="ml-2 font-mono text-xs">{sortedByWallet.length}</Badge>
                </CardTitle>
                <button
                  onClick={() => setSortDir(prev => prev === 'desc' ? 'asc' : 'desc')}
                  className="flex items-center gap-1 text-xs font-sans text-muted-foreground hover:text-foreground transition-colors"
                >
                  Wallet
                  {sortDir === 'desc' ? <RiArrowDownSLine className="w-4 h-4" /> : <RiArrowUpSLine className="w-4 h-4" />}
                </button>
              </div>
            </CardHeader>
            <CardContent className="px-0 pb-0">
              <div className="overflow-x-auto">
                <table className="w-full text-xs font-sans">
                  <thead>
                    <tr className="border-b border-border bg-secondary/20">
                      <th className="text-left py-2.5 pl-5 pr-3 text-muted-foreground uppercase tracking-wide font-medium">Company</th>
                      <th className="text-left py-2.5 px-3 text-muted-foreground uppercase tracking-wide font-medium">Sector</th>
                      <th className="text-center py-2.5 px-3 text-muted-foreground uppercase tracking-wide font-medium">S&P Rating</th>
                      <th className="text-right py-2.5 px-3 text-muted-foreground uppercase tracking-wide font-medium">Wallet (GBP M)</th>
                      <th className="text-right py-2.5 px-3 text-muted-foreground uppercase tracking-wide font-medium">Bank Share %</th>
                      <th className="text-right py-2.5 px-3 text-muted-foreground uppercase tracking-wide font-medium">Gap (GBP M)</th>
                      <th className="text-center py-2.5 px-3 text-muted-foreground uppercase tracking-wide font-medium">Signal</th>
                      <th className="text-center py-2.5 px-3 text-muted-foreground uppercase tracking-wide font-medium">Strategic Importance</th>
                      <th className="text-center py-2.5 px-3 pr-5 text-muted-foreground uppercase tracking-wide font-medium">Review Due</th>
                    </tr>
                  </thead>
                  <tbody>
                    {sortedByWallet.map((c: any, i: number) => {
                      const isSelected = selectedRow === i
                      return (
                        <tr
                          key={c?.id ?? i}
                          onClick={() => setSelectedRow(isSelected ? null : i)}
                          className={`border-b border-border/50 cursor-pointer transition-all duration-200 ${isSelected ? 'bg-accent/5 dark:bg-accent/10' : 'hover:bg-secondary/30'}`}
                          style={{ transform: isSelected ? 'scale(1.005)' : 'scale(1)', transformOrigin: 'left center' }}
                        >
                          <td className="py-2.5 pl-5 pr-3 text-foreground font-medium truncate max-w-[200px]">{c?.name ?? 'Unknown'}</td>
                          <td className="py-2.5 px-3 text-muted-foreground">{c?.sector ?? '--'}</td>
                          <td className="py-2.5 px-3 text-center font-mono text-foreground">{c?.sp_rating ?? 'NR'}</td>
                          <td className="py-2.5 px-3 text-right font-mono text-foreground">{(c?.wallet_estimate_gbp_m ?? 0).toFixed(1)}</td>
                          <td className="py-2.5 px-3 text-right font-mono text-foreground">{c?.bank_share_est_pct ?? 0}%</td>
                          <td className="py-2.5 px-3 text-right font-mono text-emerald-600 dark:text-emerald-400">{(c?.cross_sell_gap_gbp_m ?? 0).toFixed(1)}</td>
                          <td className="py-2.5 px-3 text-center">{signalBadge(c?.signal_type ?? '', c?.signal ?? '--')}</td>
                          <td className="py-2.5 px-3 text-center">{importanceBadge(c?.strategic_importance ?? '')}</td>
                          <td className="py-2.5 px-3 pr-5 text-center font-mono text-muted-foreground text-xs">{c?.annual_review_due ?? '--'}</td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
              {sortedByWallet.length === 0 && (
                <div className="text-center py-12 text-muted-foreground text-sm font-sans">No companies in portfolio.</div>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {/* ════════════════════════════════════════════ */}
      {/* ── KPIs & PERFORMANCE TAB ── */}
      {/* ════════════════════════════════════════════ */}
      {activeTab === 'kpis' && (
        <div className="space-y-6">
          {/* KPI Progress Bars */}
          <Card className="bg-card border-border">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-sans font-medium flex items-center gap-2">
                <RiLineChartLine className="w-4 h-4 text-accent" />
                Key Performance Indicators
                <InfoTooltip text="Synthetic KPI benchmarks based on portfolio-level performance metrics" />
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-5">
              <KPIBar label="Revenue vs Target" valueLabel="87%" percentage={87} color="emerald" />
              <KPIBar label="Client Retention" valueLabel="94%" percentage={94} color="blue" />
              <KPIBar label="Product Penetration" valueLabel="72%" percentage={72} color="violet" />
              <KPIBar label="NPS Score" valueLabel="68 / 100" percentage={68} color="amber" />
            </CardContent>
          </Card>

          {/* Two columns: Top Performers + Review Calendar */}
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
            {/* Top Performers */}
            <Card className="bg-card border-border">
              <CardHeader className="pb-3">
                <CardTitle className="text-sm font-sans font-medium flex items-center gap-2">
                  <RiStarLine className="w-4 h-4 text-accent" />
                  Top Performers
                  <span className="ml-auto text-xs font-sans text-muted-foreground font-normal">by wallet size</span>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {topPerformers.map((c: any, i: number) => {
                  const wallet = c?.wallet_estimate_gbp_m ?? 0
                  const barWidth = topPerformerMax > 0 ? (wallet / topPerformerMax) * 100 : 0
                  return (
                    <div key={c?.id ?? i} className="space-y-1">
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-sans text-foreground truncate max-w-[200px]">{c?.name ?? 'Unknown'}</span>
                        <span className="text-sm font-mono font-medium text-accent flex-shrink-0 ml-2">{'\u00A3'}{wallet.toFixed(1)}M</span>
                      </div>
                      <div className="w-full h-2.5 bg-secondary/40 rounded-full overflow-hidden">
                        <div
                          className="h-full rounded-full bg-accent/70 dark:bg-accent/50 transition-all duration-500"
                          style={{ width: `${barWidth}%` }}
                        />
                      </div>
                    </div>
                  )
                })}
                {topPerformers.length === 0 && (
                  <p className="text-sm text-muted-foreground font-sans">No company data available.</p>
                )}
              </CardContent>
            </Card>

            {/* Review Calendar */}
            <Card className="bg-card border-border">
              <CardHeader className="pb-3">
                <CardTitle className="text-sm font-sans font-medium flex items-center gap-2">
                  <RiCalendarLine className="w-4 h-4 text-accent" />
                  Review Calendar
                  <span className="ml-auto text-xs font-sans text-muted-foreground font-normal">{reviewCalendar.length} reviews</span>
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-2 max-h-[320px] overflow-y-auto pr-1">
                  {reviewCalendar.map((c: any, i: number) => {
                    const status = reviewStatus(c?.annual_review_due ?? '')
                    return (
                      <div
                        key={c?.id ?? i}
                        className="flex items-center justify-between p-2.5 rounded-lg border border-border/50 bg-secondary/10 hover:bg-secondary/20 transition-colors"
                      >
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-sans text-foreground truncate">{c?.name ?? 'Unknown'}</p>
                          <p className="text-xs font-mono text-muted-foreground">{c?.annual_review_due ?? '--'}</p>
                        </div>
                        <span className={`inline-flex items-center px-2.5 py-1 rounded-md text-xs font-sans font-medium border flex-shrink-0 ml-3 ${status.color}`}>
                          {status.label}
                        </span>
                      </div>
                    )
                  })}
                  {reviewCalendar.length === 0 && (
                    <p className="text-sm text-muted-foreground font-sans py-4 text-center">No upcoming reviews.</p>
                  )}
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      )}

      {/* ════════════════════════════════════════════ */}
      {/* ── ANALYTICS TAB ── */}
      {/* ════════════════════════════════════════════ */}
      {activeTab === 'analytics' && (
        <div className="space-y-6">
          {/* Row 1: Sector Wallet + Strategic Importance */}
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
            {/* Sector Wallet Distribution (horizontal bar chart) */}
            <Card className="bg-card border-border">
              <CardHeader className="pb-3">
                <CardTitle className="text-sm font-sans font-medium flex items-center gap-2">
                  <RiBarChartBoxLine className="w-4 h-4 text-accent" />
                  Sector Wallet Distribution
                  <InfoTooltip text="Wallet exposure grouped by industry sector across all active clients" />
                </CardTitle>
              </CardHeader>
              <CardContent className="pb-3 pt-0">
                {sectorWallet.length === 0 ? (
                  <p className="text-sm text-muted-foreground font-sans py-2">No sector data.</p>
                ) : (() => {
                  const sectorTotal = sectorWallet.reduce((sum, sw) => sum + sw.wallet, 0)
                  const apSectorConfig = { wallet: { label: 'Wallet (£M)', color: 'hsl(var(--accent))' } } satisfies ChartConfig
                  const data = sectorWallet.map(s => ({
                    sector: s.sector.length > 22 ? `${s.sector.slice(0, 22)}…` : s.sector,
                    sectorFull: s.sector,
                    wallet: Math.round(s.wallet * 10) / 10,
                    pct: sectorTotal > 0 ? Math.round((s.wallet / sectorTotal) * 1000) / 10 : 0,
                  }))
                  return (
                    <ChartContainer config={apSectorConfig} className="w-full aspect-auto min-h-[140px]" style={{ height: `${Math.min(360, 40 + data.length * 30)}px` }}>
                      <BarChart layout="vertical" data={data} margin={{ top: 4, right: 12, left: 2, bottom: 4 }}>
                        <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="hsl(var(--border))" opacity={0.45} />
                        <XAxis type="number" tickLine={false} axisLine={false} tickFormatter={(v) => `£${v}`} tick={{ fontSize: 10 }} />
                        <YAxis type="category" dataKey="sector" width={112} tickLine={false} axisLine={false} tick={{ fontSize: 10 }} />
                        <RechartsTooltip
                          cursor={{ fill: 'hsl(var(--accent) / 0.07)' }}
                          content={({ active, payload }) => {
                            if (!active || !payload?.[0]) return null
                            const d = payload[0].payload as (typeof data)[0]
                            return (
                              <div className="rounded-lg border border-border bg-popover px-3 py-2 text-xs shadow-lg max-w-xs">
                                <p className="font-semibold text-foreground">{d.sectorFull}</p>
                                <p className="text-muted-foreground">{'\u00A3'}{d.wallet}M estimated wallet</p>
                                <p className="text-[11px] text-muted-foreground mt-0.5">{d.pct}% of sector wallet in this view</p>
                              </div>
                            )
                          }}
                        />
                        <Bar dataKey="wallet" radius={[0, 6, 6, 0]} maxBarSize={22} fill="hsl(var(--accent))" fillOpacity={0.88} isAnimationActive animationDuration={600} />
                      </BarChart>
                    </ChartContainer>
                  )
                })()}
              </CardContent>
            </Card>

            {/* Strategic Importance Breakdown */}
            <Card className="bg-card border-border">
              <CardHeader className="pb-3">
                <CardTitle className="text-sm font-sans font-medium flex items-center gap-2">
                  <RiShieldCheckLine className="w-4 h-4 text-accent" />
                  Strategic Importance Breakdown
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-2 gap-4">
                  {[
                    { level: 'Very High', count: importanceBreakdown['Very High'] ?? 0, bg: 'bg-red-100 dark:bg-red-900/20', text: 'text-red-700 dark:text-red-400', border: 'border-red-200 dark:border-red-800' },
                    { level: 'High', count: importanceBreakdown['High'] ?? 0, bg: 'bg-amber-100 dark:bg-amber-900/20', text: 'text-amber-700 dark:text-amber-400', border: 'border-amber-200 dark:border-amber-800' },
                    { level: 'Medium', count: importanceBreakdown['Medium'] ?? 0, bg: 'bg-sky-100 dark:bg-sky-900/20', text: 'text-sky-700 dark:text-sky-400', border: 'border-sky-200 dark:border-sky-800' },
                    { level: 'Low', count: importanceBreakdown['Low'] ?? 0, bg: 'bg-secondary', text: 'text-muted-foreground', border: 'border-border' },
                  ].map((item) => (
                    <div key={item.level} className={`rounded-xl border p-4 ${item.bg} ${item.border} transition-all hover:shadow-sm`}>
                      <p className={`text-xs font-sans font-medium uppercase tracking-wider ${item.text}`}>{item.level}</p>
                      <p className={`text-3xl font-mono font-bold mt-1 ${item.text}`}>{item.count}</p>
                      <p className="text-xs font-sans text-muted-foreground mt-0.5">{item.count === 1 ? 'company' : 'companies'}</p>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Row 2: Rating Distribution + Revenue Projection */}
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
            {/* Rating Distribution (vertical bar chart via SVG) */}
            <Card className="bg-card border-border">
              <CardHeader className="pb-3">
                <CardTitle className="text-sm font-sans font-medium flex items-center gap-2">
                  <RiCheckboxCircleLine className="w-4 h-4 text-accent" />
                  S&P Rating Distribution
                  <InfoTooltip text="Count of portfolio companies grouped by S&P credit rating" />
                </CardTitle>
              </CardHeader>
              <CardContent className="pb-3 pt-0">
                {ratingDistribution.length > 0 ? (() => {
                  const totalR = ratingDistribution.reduce((s, r) => s + r.count, 0) || 1
                  const apRatingConfig = { count: { label: 'Companies', color: 'hsl(var(--accent))' } } satisfies ChartConfig
                  const data = ratingDistribution.map(r => ({
                    rating: r.rating,
                    count: r.count,
                    pct: Math.round((r.count / totalR) * 1000) / 10,
                    isIG: IG_RATINGS_AP.has(r.rating),
                  }))
                  return (
                    <ChartContainer config={apRatingConfig} className="h-[220px] w-full aspect-auto">
                      <BarChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 4 }}>
                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" opacity={0.5} />
                        <XAxis dataKey="rating" tickLine={false} axisLine={false} tick={{ fontSize: 9 }} interval={0} angle={-32} textAnchor="end" height={46} />
                        <YAxis width={28} tickLine={false} axisLine={false} allowDecimals={false} tick={{ fontSize: 10 }} />
                        <RechartsTooltip
                          cursor={{ fill: 'hsl(var(--accent) / 0.08)' }}
                          content={({ active, payload }) => {
                            if (!active || !payload?.[0]) return null
                            const d = payload[0].payload as (typeof data)[0]
                            return (
                              <div className="rounded-lg border border-border bg-popover px-3 py-2 text-xs shadow-lg">
                                <p className="font-semibold">{d.rating}</p>
                                <p className="text-muted-foreground">{d.count} {d.count === 1 ? 'company' : 'companies'} · {d.pct}% of clients</p>
                                <p className={`text-[11px] mt-0.5 ${d.isIG ? 'text-emerald-600 dark:text-emerald-400' : d.rating === 'NR' ? 'text-muted-foreground' : 'text-amber-600 dark:text-amber-400'}`}>
                                  {d.isIG ? 'Investment grade' : d.rating === 'NR' ? 'Not rated bucket' : 'High yield / other'}
                                </p>
                              </div>
                            )
                          }}
                        />
                        <Bar dataKey="count" radius={[4, 4, 0, 0]} maxBarSize={36}>
                          {data.map(d => (
                            <Cell
                              key={d.rating}
                              fill={d.isIG ? 'hsl(var(--accent))' : d.rating === 'NR' ? 'hsl(var(--muted-foreground))' : 'hsl(var(--destructive))'}
                              fillOpacity={d.count > 0 ? 0.9 : 0.2}
                            />
                          ))}
                        </Bar>
                      </BarChart>
                    </ChartContainer>
                  )
                })() : (
                  <p className="text-sm text-muted-foreground font-sans py-4 text-center">No rating data available.</p>
                )}
              </CardContent>
            </Card>

            {/* Revenue Projection (SVG line chart) */}
            <Card className="bg-card border-border">
              <CardHeader className="pb-3">
                <CardTitle className="text-sm font-sans font-medium flex items-center gap-2">
                  <RiLineChartLine className="w-4 h-4 text-accent" />
                  Revenue Projection (2026)
                  <InfoTooltip text="Projected revenue growth based on current wallet capture trends" />
                  <span className="ml-auto text-xs font-sans text-muted-foreground font-normal">GBP Millions</span>
                </CardTitle>
              </CardHeader>
              <CardContent className="pb-3 pt-0">
                <RevenueProjectionChart data={projectionData} />
              </CardContent>
            </Card>
          </div>
        </div>
      )}

      {/* ════════════════════════════════════════════ */}
      {/* ── PRODUCT EXPOSURE TAB ── */}
      {/* ════════════════════════════════════════════ */}
      {activeTab === 'products' && (() => {
        // Build product frequency map
        const productCounts: Record<string, number> = {}
        const productGap: Record<string, number> = {}
        safeCompanies.forEach(c => {
          const prods = Array.isArray(c?.existing_products_likely) ? c.existing_products_likely : []
          prods.forEach(p => { productCounts[p] = (productCounts[p] ?? 0) + 1 })
          const notHeld = Array.isArray(c?.products_not_held) ? c.products_not_held : []
          notHeld.forEach(p => { productGap[p] = (productGap[p] ?? 0) + 1 })
        })
        const sortedProducts = Object.entries(productCounts).sort((a, b) => b[1] - a[1])
        const sortedGaps = Object.entries(productGap).sort((a, b) => b[1] - a[1])
        const maxProd = sortedProducts.length > 0 ? sortedProducts[0][1] : 1

        return (
          <div className="space-y-6">
            <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
              {/* Current Product Penetration */}
              <Card className="bg-card border-border">
                <CardHeader className="pb-3">
                  <CardTitle className="text-sm font-sans font-medium flex items-center gap-2">
                    <RiBriefcaseLine className="w-4 h-4 text-accent" />
                    Product Penetration
                    <InfoTooltip text="Number of clients currently holding each banking product" />
                    <span className="ml-auto text-xs font-sans text-muted-foreground font-normal">{sortedProducts.length} products</span>
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-2">
                  {sortedProducts.map(([product, count], i) => {
                    const pctOfClients = totalClients > 0 ? ((count / totalClients) * 100).toFixed(0) : '0'
                    const isHovered = hoveredProduct === i
                    return (
                      <div
                        key={i}
                        className={`relative flex items-center gap-3 cursor-pointer rounded-lg px-2 py-1 transition-all duration-200 ${isHovered ? 'border-l-[3px] border-l-accent bg-secondary/20' : 'border-l-[3px] border-l-transparent'}`}
                        onMouseEnter={() => setHoveredProduct(i)}
                        onMouseLeave={() => setHoveredProduct(null)}
                      >
                        <span className="text-xs font-sans text-foreground w-[180px] flex-shrink-0 truncate" title={product}>{product}</span>
                        <div className="flex-1 h-5 bg-secondary/30 rounded-lg overflow-hidden relative">
                          <div
                            className="h-full bg-accent/70 dark:bg-accent/50 rounded-lg transition-all duration-200"
                            style={{ width: `${(count / maxProd) * 100}%`, opacity: hoveredProduct === null ? 0.85 : isHovered ? 1 : 0.35, transform: isHovered ? 'scaleY(1.15)' : 'scaleY(1)', transformOrigin: 'center' }}
                          />
                          <span className="absolute inset-0 flex items-center justify-end pr-2 text-[10px] font-mono text-foreground/70">{count} clients</span>
                        </div>
                        {isHovered && (
                          <div className="absolute -top-8 left-1/2 -translate-x-1/2 z-10 px-3 py-1.5 rounded-lg bg-card border border-border shadow-lg text-xs font-sans text-foreground whitespace-nowrap pointer-events-none" style={{ filter: 'drop-shadow(0 4px 12px rgba(0,0,0,0.12))' }}>
                            {product}: {count} out of {totalClients} clients ({pctOfClients}%)
                          </div>
                        )}
                      </div>
                    )
                  })}
                  {sortedProducts.length === 0 && <p className="text-sm text-muted-foreground font-sans">No product data available.</p>}
                </CardContent>
              </Card>

              {/* Cross-Sell Gap (Products Not Held) */}
              <Card className="bg-card border-border">
                <CardHeader className="pb-3">
                  <CardTitle className="text-sm font-sans font-medium flex items-center gap-2">
                    <RiFlashlightFill className="w-4 h-4 text-emerald-500 dark:text-emerald-400" />
                    Cross-Sell Opportunities
                    <InfoTooltip text="Products not currently held by clients, representing growth potential" />
                    <span className="ml-auto text-xs font-sans text-muted-foreground font-normal">Products not held</span>
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-2">
                  {sortedGaps.map(([product, count], i) => {
                    const maxGap = sortedGaps.length > 0 ? sortedGaps[0][1] : 1
                    const isHovered = hoveredGap === i
                    return (
                      <div
                        key={i}
                        className={`relative flex items-center gap-3 cursor-pointer rounded-lg px-2 py-1 transition-all duration-200 ${isHovered ? 'border-l-[3px] border-l-emerald-500 bg-secondary/20' : 'border-l-[3px] border-l-transparent'}`}
                        onMouseEnter={() => setHoveredGap(i)}
                        onMouseLeave={() => setHoveredGap(null)}
                      >
                        <span className="text-xs font-sans text-foreground w-[180px] flex-shrink-0 truncate" title={product}>{product}</span>
                        <div className="flex-1 h-5 bg-secondary/30 rounded-lg overflow-hidden relative">
                          <div
                            className="h-full bg-emerald-500/60 dark:bg-emerald-500/40 rounded-lg transition-all duration-200"
                            style={{ width: `${(count / maxGap) * 100}%`, opacity: hoveredGap === null ? 0.85 : isHovered ? 1 : 0.35, transform: isHovered ? 'scaleY(1.15)' : 'scaleY(1)', transformOrigin: 'center' }}
                          />
                          <span className="absolute inset-0 flex items-center justify-end pr-2 text-[10px] font-mono text-foreground/70">{count} clients</span>
                        </div>
                        {isHovered && (
                          <div className="absolute -top-8 left-1/2 -translate-x-1/2 z-10 px-3 py-1.5 rounded-lg bg-card border border-border shadow-lg text-xs font-sans text-foreground whitespace-nowrap pointer-events-none" style={{ filter: 'drop-shadow(0 4px 12px rgba(0,0,0,0.12))' }}>
                            {product}: {count} clients without this product
                          </div>
                        )}
                      </div>
                    )
                  })}
                  {sortedGaps.length === 0 && <p className="text-sm text-muted-foreground font-sans">No gap data available.</p>}
                </CardContent>
              </Card>
            </div>
          </div>
        )
      })()}

      {/* ════════════════════════════════════════════ */}
      {/* ── WALLET SHARE TAB ── */}
      {/* ════════════════════════════════════════════ */}
      {activeTab === 'wallet' && (() => {
        const walletData = [...safeCompanies]
          .sort((a, b) => (b?.wallet_estimate_gbp_m ?? 0) - (a?.wallet_estimate_gbp_m ?? 0))
          .slice(0, 10)
        const maxW = walletData.length > 0 ? (walletData[0]?.wallet_estimate_gbp_m ?? 1) : 1

        return (
          <div className="space-y-6">
            {/* Wallet Share Waterfall */}
            <Card className="bg-card border-border">
              <CardHeader className="pb-3">
                <CardTitle className="text-sm font-sans font-medium flex items-center gap-2">
                  <RiPercentLine className="w-4 h-4 text-accent" />
                  Bank Share vs Wallet Size
                  <InfoTooltip text="Current bank share of estimated wallet with growth opportunity highlighted" />
                  <span className="ml-auto text-xs font-sans text-muted-foreground font-normal">Top 10 clients</span>
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-2.5">
                  {walletData.map((c, i) => {
                    const wallet = c?.wallet_estimate_gbp_m ?? 0
                    const bankShare = c?.bank_share_est_pct ?? 0
                    const gap = c?.cross_sell_gap_gbp_m ?? 0
                    const isHovered = hoveredBankShare === i
                    const itemOpacity = hoveredBankShare === null ? 1 : isHovered ? 1 : 0.4
                    return (
                      <div
                        key={c?.id ?? i}
                        className={`relative space-y-1 cursor-pointer rounded-lg px-2 py-1.5 transition-all duration-200 ${isHovered ? 'border-l-[3px] border-l-accent bg-secondary/20' : 'border-l-[3px] border-l-transparent'}`}
                        style={{ opacity: itemOpacity, transition: 'opacity 0.2s' }}
                        onMouseEnter={() => setHoveredBankShare(i)}
                        onMouseLeave={() => setHoveredBankShare(null)}
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-sans text-foreground truncate max-w-[200px]">{c?.name ?? 'Unknown'}</span>
                          <div className="flex items-center gap-3 text-xs font-mono">
                            <span className="text-muted-foreground">{'\u00A3'}{wallet}M</span>
                            <span className="text-accent font-medium">{bankShare}%</span>
                            <span className="text-emerald-600 dark:text-emerald-400">+{'\u00A3'}{gap}M</span>
                          </div>
                        </div>
                        <div className="w-full h-3 bg-secondary/30 rounded-lg overflow-hidden flex" style={{ transform: isHovered ? 'scaleY(1.3)' : 'scaleY(1)', transformOrigin: 'center', transition: 'transform 0.2s' }}>
                          <div className="h-full bg-accent/80 rounded-l-lg transition-all duration-200" style={{ width: `${bankShare}%` }} />
                          <div className="h-full bg-emerald-400/40 dark:bg-emerald-500/30 transition-all duration-200" style={{ width: `${Math.min(100 - bankShare, (gap / wallet) * 100)}%` }} />
                        </div>
                        {isHovered && (
                          <div className="absolute -top-8 left-1/2 -translate-x-1/2 z-10 px-3 py-1.5 rounded-lg bg-card border border-border shadow-lg text-xs font-sans text-foreground whitespace-nowrap pointer-events-none" style={{ filter: 'drop-shadow(0 4px 12px rgba(0,0,0,0.12))' }}>
                            {c?.name ?? 'Unknown'}: {'\u00A3'}{wallet}M total, {bankShare}% captured, {'\u00A3'}{gap}M opportunity
                          </div>
                        )}
                      </div>
                    )
                  })}
                </div>
                <div className="mt-4 pt-3 border-t border-border flex items-center gap-4 text-xs font-sans text-muted-foreground">
                  <span className="flex items-center gap-1.5"><span className="w-3 h-2 rounded-sm bg-accent/80 inline-block" />Current Bank Share</span>
                  <span className="flex items-center gap-1.5"><span className="w-3 h-2 rounded-sm bg-emerald-400/40 dark:bg-emerald-500/30 inline-block" />Growth Opportunity</span>
                </div>
              </CardContent>
            </Card>

            {/* Wallet Forecast */}
            <Card className="bg-card border-border">
              <CardHeader className="pb-3">
                <CardTitle className="text-sm font-sans font-medium flex items-center gap-2">
                  <RiLineChartLine className="w-4 h-4 text-accent" />
                  Wallet Growth Forecast
                  <InfoTooltip text="12-month wallet projection assuming 35% cross-sell gap capture rate" />
                  <span className="ml-auto text-xs font-sans text-muted-foreground font-normal">12-month projection</span>
                </CardTitle>
              </CardHeader>
              <CardContent>
                {(() => {
                  const currentWallet = totalWallet
                  const gapCapture = totalGap * 0.35 // assume 35% gap capture
                  const months = ['Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec', 'Jan', 'Feb', 'Mar']
                  const dataPoints = months.map((m, idx) => ({
                    month: m,
                    value: Math.round((currentWallet + (gapCapture * ((idx + 1) / 12))) * 10) / 10
                  }))

                  const chartW = 480
                  const chartH = 200
                  const pad = { top: 35, right: 20, bottom: 35, left: 50 }
                  const iw = chartW - pad.left - pad.right
                  const ih = chartH - pad.top - pad.bottom
                  const vals = dataPoints.map(d => d.value)
                  const minV = Math.min(...vals) - 5
                  const maxV = Math.max(...vals) + 5
                  const scaleX = (idx: number) => pad.left + (idx / (dataPoints.length - 1)) * iw
                  const scaleY = (v: number) => pad.top + ih - ((v - minV) / (maxV - minV)) * ih
                  const linePath = dataPoints.map((d, idx) => `${idx === 0 ? 'M' : 'L'} ${scaleX(idx)} ${scaleY(d.value)}`).join(' ')
                  const areaPath = `${linePath} L ${scaleX(dataPoints.length - 1)} ${scaleY(minV)} L ${scaleX(0)} ${scaleY(minV)} Z`
                  const baselineY = scaleY(minV)

                  return (
                    <svg viewBox={`0 0 ${chartW} ${chartH}`} className="w-full h-auto" preserveAspectRatio="xMidYMid meet">
                      <defs>
                        <linearGradient id="walletAreaGrad" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="var(--accent)" stopOpacity="0.2" />
                          <stop offset="100%" stopColor="var(--accent)" stopOpacity="0.02" />
                        </linearGradient>
                        <filter id="walletDotGlow">
                          <feGaussianBlur stdDeviation="3" result="blur" />
                          <feMerge>
                            <feMergeNode in="blur" />
                            <feMergeNode in="SourceGraphic" />
                          </feMerge>
                        </filter>
                      </defs>
                      {[0, 0.25, 0.5, 0.75, 1].map((frac, i) => {
                        const y = pad.top + ih * (1 - frac)
                        const val = Math.round(minV + (maxV - minV) * frac)
                        return (
                          <g key={i}>
                            <line x1={pad.left} y1={y} x2={chartW - pad.right} y2={y} stroke="var(--border)" strokeWidth="0.5" strokeDasharray="4,4" />
                            <text x={pad.left - 6} y={y + 3} textAnchor="end" className="fill-muted-foreground text-[8px] font-mono">{val}</text>
                          </g>
                        )
                      })}
                      {/* Baseline */}
                      <line x1={pad.left} y1={baselineY} x2={chartW - pad.right} y2={baselineY} stroke="var(--border)" strokeWidth="1" strokeLinecap="round" />
                      {/* Area fill with gradient */}
                      <path d={areaPath} fill="url(#walletAreaGrad)" />
                      <path d={linePath} fill="none" stroke="var(--accent)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
                      {/* Crosshair line for hovered point */}
                      {hoveredWalletPoint !== null && hoveredWalletPoint < dataPoints.length && (
                        <line
                          x1={scaleX(hoveredWalletPoint)} y1={scaleY(dataPoints[hoveredWalletPoint].value)}
                          x2={scaleX(hoveredWalletPoint)} y2={baselineY}
                          stroke="var(--accent)" strokeWidth="1" strokeDasharray="4,4" opacity="0.5"
                          strokeLinecap="round"
                        />
                      )}
                      {dataPoints.map((d, idx) => {
                        const isHovered = hoveredWalletPoint === idx
                        const pointOpacity = hoveredWalletPoint === null ? 1 : isHovered ? 1 : 0.4
                        const cx = scaleX(idx)
                        const cy = scaleY(d.value)
                        const tooltipText = `${d.month}: \u00A3${d.value}M`
                        const tooltipW = 110
                        return (
                          <g key={idx}>
                            {/* Invisible larger hit area */}
                            <circle
                              cx={cx} cy={cy} r="14" fill="transparent"
                              style={{ cursor: 'pointer' }}
                              onMouseEnter={() => setHoveredWalletPoint(idx)}
                              onMouseLeave={() => setHoveredWalletPoint(null)}
                            />
                            {/* Glow ring on hover */}
                            {isHovered && (
                              <circle cx={cx} cy={cy} r="10" fill="var(--accent)" opacity="0.15" filter="url(#walletDotGlow)" style={{ pointerEvents: 'none' }} />
                            )}
                            {/* Visible circle */}
                            <circle
                              cx={cx} cy={cy}
                              r={isHovered ? 7 : 5}
                              fill="var(--accent)" stroke="var(--card)" strokeWidth="2"
                              className="transition-all duration-200"
                              style={{ opacity: pointOpacity, pointerEvents: 'none' }}
                            />
                            {/* Tooltip for hovered point */}
                            {isHovered && (
                              <g>
                                <rect x={cx - tooltipW / 2} y={cy - 34} width={tooltipW} height={24} rx={8} fill="var(--card)" stroke="var(--border)" strokeWidth={1} filter="drop-shadow(0 4px 12px rgba(0,0,0,0.12))" />
                                <text x={cx} y={cy - 22} textAnchor="middle" dominantBaseline="middle" className="fill-foreground font-sans" style={{ fontSize: '11px', fontWeight: 600 }}>
                                  {tooltipText}
                                </text>
                              </g>
                            )}
                            {/* Month labels always visible */}
                            <text x={cx} y={chartH - 10} textAnchor="middle" className="fill-muted-foreground text-[8px] font-sans">{d.month}</text>
                          </g>
                        )
                      })}
                    </svg>
                  )
                })()}
              </CardContent>
            </Card>
          </div>
        )
      })()}

      {/* ════════════════════════════════════════════ */}
      {/* ── STRATEGY TAB ── */}
      {/* ════════════════════════════════════════════ */}
      {activeTab === 'strategy' && (() => {
        const strategies = [
          { title: 'ESG-Linked Lending Expansion', priority: 'High', status: 'Active', detail: 'Target 8 companies for ESG-linked RCF refinancing. Focus on companies with sustainability frameworks and upcoming facility maturities.', targets: safeCompanies.filter(c => Array.isArray(c?.products_not_held) && c.products_not_held.includes('ESG-Linked Loan')).map(c => c?.name).slice(0, 5) },
          { title: 'Supply Chain Finance Deepening', priority: 'High', status: 'Active', detail: 'Expand SCF programmes across Consumer and Retail sectors. Target companies with large supplier networks and existing trade finance relationships.', targets: safeCompanies.filter(c => Array.isArray(c?.products_not_held) && c.products_not_held.includes('Supply Chain Finance')).map(c => c?.name).slice(0, 5) },
          { title: 'Defence & Aerospace Growth', priority: 'Medium', status: 'Planning', detail: 'Capitalise on increased NATO spending and AUKUS programme. Expand export credit and trade finance capabilities for defence clients.', targets: safeCompanies.filter(c => c?.sector === 'Industrials').map(c => c?.name).slice(0, 3) },
          { title: 'Green Bond Market Leadership', priority: 'High', status: 'Active', detail: 'Position as lead arranger for green bond issuances across Utilities and Real Estate sectors. Target companies with upcoming capex programmes.', targets: safeCompanies.filter(c => c?.sector === 'Utilities' || c?.sector === 'Real Estate').map(c => c?.name).slice(0, 4) },
          { title: 'FX Hedging Wallet Growth', priority: 'Medium', status: 'Active', detail: 'Deepen FX hedging relationships with companies having significant non-GBP revenue exposure. Focus on USD, EUR, and emerging market currencies.', targets: safeCompanies.filter(c => Array.isArray(c?.products_not_held) && c.products_not_held.includes('FX Hedging')).map(c => c?.name).slice(0, 3) },
        ]

        const priorityColor = (p: string) => {
          if (p === 'High') return 'bg-red-100 text-red-700 border-red-200 dark:bg-red-900/30 dark:text-red-400 dark:border-red-800'
          if (p === 'Medium') return 'bg-amber-100 text-amber-700 border-amber-200 dark:bg-amber-900/30 dark:text-amber-400 dark:border-amber-800'
          return 'bg-secondary text-muted-foreground border-border'
        }
        const statusColor = (s: string) => {
          if (s === 'Active') return 'bg-emerald-100 text-emerald-700 border-emerald-200 dark:bg-emerald-900/30 dark:text-emerald-400 dark:border-emerald-800'
          if (s === 'Planning') return 'bg-blue-100 text-blue-700 border-blue-200 dark:bg-blue-900/30 dark:text-blue-400 dark:border-blue-800'
          return 'bg-secondary text-muted-foreground border-border'
        }

        return (
          <div className="space-y-4">
            <div className="rounded-xl border border-border/70 bg-gradient-to-br from-accent/5 via-card to-secondary/20 p-4">
              <div className="flex items-start gap-3 mb-4">
                <div className="w-10 h-10 rounded-lg bg-accent/15 flex items-center justify-center shrink-0">
                  <RiStarLine className="w-5 h-5 text-accent" />
                </div>
                <div>
                  <h3 className="text-sm font-sans font-semibold text-foreground">How I am using Strategy</h3>
                  <p className="text-[11px] font-sans text-muted-foreground mt-1 leading-relaxed max-w-2xl">
                    I treat these as my portfolio-level plays—each card is a theme I can reference in reviews and pipeline huddles. I pick one flagship name per theme when I prepare for leadership.
                  </p>
                </div>
              </div>
              <Card className="bg-card/90 border-border shadow-sm backdrop-blur-sm">
                <CardHeader className="pb-2 border-b border-border/50">
                  <CardTitle className="text-sm font-sans font-medium flex items-center gap-2">
                    Strategic initiatives
                    <InfoTooltip text="Themes aligned to wallet growth; use targets as a shortlist for outreach." />
                    <span className="ml-auto text-xs font-sans text-muted-foreground font-normal tabular-nums">{strategies.length} themes</span>
                  </CardTitle>
                </CardHeader>
                <CardContent className="pt-4 space-y-3">
                  {strategies.map((s, i) => (
                    <div
                      key={i}
                      className="relative pl-4 pr-3 py-3 rounded-lg border border-border/60 bg-secondary/5 hover:bg-secondary/15 transition-colors"
                    >
                      <span className="absolute left-0 top-3 bottom-3 w-1 rounded-full bg-gradient-to-b from-accent to-accent/40" aria-hidden />
                      <div className="flex flex-wrap items-center gap-2 mb-1.5">
                        <span className="text-xs font-sans font-semibold text-foreground">{i + 1}. {s.title}</span>
                        <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-medium border ${priorityColor(s.priority)}`}>{s.priority}</span>
                        <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-medium border ${statusColor(s.status)}`}>{s.status}</span>
                      </div>
                      <p className="text-[11px] font-sans text-muted-foreground leading-relaxed text-justify">{s.detail}</p>
                      {s.targets.length > 0 && (
                        <div className="mt-2 pt-2 border-t border-border/40">
                          <span className="text-[10px] font-sans text-muted-foreground uppercase tracking-wide">I will prioritise</span>
                          <div className="flex flex-wrap gap-1.5 mt-1.5">
                            {s.targets.map((t, j) => (
                              <span key={j} className="inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-sans bg-accent/10 text-accent border border-accent/25">{t}</span>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  ))}
                </CardContent>
              </Card>
            </div>
          </div>
        )
      })()}
    </div>
  )
}
