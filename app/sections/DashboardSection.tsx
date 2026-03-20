'use client'

import React, { useState } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Skeleton } from '@/components/ui/skeleton'
import { callAIAgent } from '@/lib/aiAgent'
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
  const [agentAction, setAgentAction] = useState<{
    companyName: string
    type: string
    loading: boolean
    result: string | null
  }>({ companyName: '', type: '', loading: false, result: null })

  const handleAgentAction = async (companyName: string, type: string, prompt: string) => {
    setAgentAction({ companyName, type, loading: true, result: null })
    try {
      const result = await callAIAgent(prompt, RISK_AGENT_ID)
      const text = result?.response?.result?.text
        || result?.response?.result?.answer
        || result?.response?.message
        || (result?.response?.result ? JSON.stringify(result.response.result) : 'No response received.')
      setAgentAction({ companyName, type, loading: false, result: text })
    } catch (err) {
      setAgentAction({ companyName, type, loading: false, result: 'Failed to generate report. Please try again.' })
    }
  }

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

  // Sector max wallet
  const maxSectorWallet = safeSectorData.length > 0 ? Math.max(...safeSectorData.map(s => s.wallet)) : 1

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

        {/* ── Sector Distribution ── */}
        <Card className="bg-card border-border">
          <CardHeader className="pb-2">
            <CardTitle className="font-serif text-sm font-medium flex items-center gap-2">
              <RiStackLine className="w-4 h-4 text-accent" />
              Sector Distribution
              <span className="ml-auto text-xs font-sans text-muted-foreground font-normal">{safeSectorData.length} sectors</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="px-5 pb-5">
            {safeSectorData.length === 0 && (
              <p className="text-sm text-muted-foreground font-sans">No sector data available.</p>
            )}
            <div className="space-y-3">
              {safeSectorData.map((s, i) => (
                <div key={i}>
                  <div className="flex items-center justify-between mb-1">
                    <div className="flex items-center gap-2">
                      <div className={`w-2.5 h-2.5 rounded-sm ${getSectorColor(s.sector)}`} />
                      <span className="text-xs font-sans text-foreground font-medium">{s.sector}</span>
                      <span className="text-xs font-sans text-muted-foreground">({s.count})</span>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="text-xs font-mono text-muted-foreground">{`\u00A3${s.wallet}M`}</span>
                      <span className={`text-xs font-mono font-medium ${getSectorTextColor(s.sector)}`}>{s.percentage}%</span>
                    </div>
                  </div>
                  <div className="h-2 bg-secondary/50 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-700 ease-out ${getSectorColor(s.sector)}`}
                      style={{ width: `${Math.round((s.wallet / maxSectorWallet) * 100)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
            {/* Sector summary */}
            <div className="mt-4 pt-3 border-t border-border flex items-center justify-between">
              <span className="text-xs font-sans text-muted-foreground">Total Wallet</span>
              <span className="text-sm font-mono font-semibold text-foreground">{`\u00A3${totalWallet ?? 0}M`}</span>
            </div>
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
                      {/* Inline agent action result for opportunity */}
                      {agentAction.companyName === (co?.name ?? '') && agentAction.type === 'prepare_pitch' && (
                        <div className="mx-3 mb-2 p-3 rounded-lg border border-accent/20 bg-accent/5">
                          <div className="flex items-center justify-between mb-2">
                            <span className="text-xs font-sans text-accent uppercase tracking-wide font-medium">
                              {agentAction.loading ? 'Generating...' : 'AI Cross-Sell Pitch'}
                            </span>
                            <button onClick={(e) => { e.stopPropagation(); setAgentAction({ companyName: '', type: '', loading: false, result: null }); }} className="text-muted-foreground hover:text-foreground transition-colors">
                              <RiCloseLine className="w-3.5 h-3.5" />
                            </button>
                          </div>
                          {agentAction.loading ? (
                            <div className="flex items-center gap-2">
                              <RiLoader4Line className="w-4 h-4 animate-spin text-accent" />
                              <span className="text-xs text-muted-foreground">AI agent is preparing pitch strategy...</span>
                            </div>
                          ) : (
                            <div className="text-sm text-foreground leading-relaxed">
                              {renderMarkdown(agentAction.result ?? '')}
                            </div>
                          )}
                        </div>
                      )}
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

      {/* ═══ Risk Monitor + AI Insights ═══ */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">

        {/* ── Risk Monitor Preview ── */}
        <Card className="bg-card border-border">
          <CardHeader className="pb-2">
            <CardTitle className="font-serif text-sm font-medium flex items-center gap-2">
              <RiAlertLine className="w-4 h-4 text-red-600 dark:text-red-400" />
              Risk Monitor
              {safeRiskCompanies.length > 0 && (
                <Badge variant="outline" className="ml-auto text-[10px] font-mono bg-red-100 text-red-700 border-red-200 dark:bg-red-900/30 dark:text-red-400 dark:border-red-800">
                  {safeRiskCompanies.length} alerts
                </Badge>
              )}
            </CardTitle>
          </CardHeader>
          <CardContent className="px-5 pb-5">
            <ScrollArea className="h-[280px]">
              {safeRiskCompanies.length === 0 && (
                <div className="text-center py-6">
                  <RiShieldCheckLine className="w-8 h-8 text-emerald-600 dark:text-emerald-400 mx-auto mb-2" />
                  <p className="text-sm text-muted-foreground font-sans">No active risk alerts</p>
                </div>
              )}
              <div className="space-y-2.5 pr-2">
                {safeRiskCompanies.map((co, i) => {
                  const isCritical = co?.signal_type === 'critical'
                  const borderColor = isCritical ? 'border-l-red-500' : 'border-l-amber-500'
                  return (
                    <div
                      key={co?.id ?? i}
                      className={`p-3 rounded-lg border border-border border-l-4 ${borderColor} bg-secondary/20 hover:bg-secondary/40 cursor-pointer transition-colors group`}
                    >
                      <div className="flex items-start justify-between mb-1.5" onClick={() => onCompanyClick({ company_name: co?.name, sector: co?.sector })}>
                        <div>
                          <h4 className="text-xs font-sans font-medium text-foreground group-hover:text-accent transition-colors">{co?.name ?? 'Unknown'}</h4>
                          <span className="text-[10px] font-sans text-muted-foreground">{co?.sector ?? ''} | {co?.sub_sector ?? ''}</span>
                        </div>
                        <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-sans font-medium ${getSignalTypeStyle(co?.signal_type ?? '')}`}>
                          {co?.signal_type ?? ''}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 mb-1">
                        <span className="text-[10px] font-sans text-muted-foreground">Signal:</span>
                        <span className="text-xs font-sans text-foreground">{co?.signal ?? ''}</span>
                      </div>
                      <div className="flex items-center gap-3 text-[10px] font-sans text-muted-foreground">
                        <span>Rating: <span className={`font-mono font-medium ${getRatingBadgeClasses(co?.sp_rating ?? 'NR').includes('emerald') ? 'text-emerald-600 dark:text-emerald-400' : 'text-foreground'}`}>{co?.sp_rating ?? 'NR'}</span></span>
                        <span>Outlook: <span className={`font-medium ${co?.rating_outlook === 'Negative' ? 'text-red-600 dark:text-red-400' : co?.rating_outlook === 'Positive' ? 'text-emerald-600 dark:text-emerald-400' : 'text-foreground'}`}>{co?.rating_outlook ?? ''}</span></span>
                      </div>
                      {Array.isArray(co?.risks) && co.risks.length > 0 && (
                        <div className="mt-1.5 flex flex-wrap gap-1">
                          {co.risks.slice(0, 2).map((risk, j) => (
                            <span key={j} className="text-[10px] font-sans text-muted-foreground bg-secondary/50 px-1.5 py-0.5 rounded">{risk}</span>
                          ))}
                        </div>
                      )}
                      {/* Agentic action buttons on hover */}
                      <div className="mt-2 pt-2 border-t border-border/50 flex flex-wrap gap-1.5 opacity-0 group-hover:opacity-100 transition-opacity">
                        <button onClick={(e) => { e.stopPropagation(); onCompanyClick({ company_name: co?.name, sector: co?.sector }); }} className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[10px] font-sans bg-accent/10 text-accent hover:bg-accent/20 transition-colors border border-accent/20">
                          <RiArrowRightSLine className="w-3 h-3" />View Full Profile
                        </button>
                        <button
                          onClick={(e) => {
                            e.stopPropagation()
                            handleAgentAction(
                              co?.name ?? 'Unknown',
                              'risk_report',
                              `Generate a concise risk report for ${co?.name ?? 'this company'}. Focus on: credit rating outlook (currently ${co?.sp_rating ?? 'NR'}, outlook ${co?.rating_outlook ?? 'Stable'}), signal type (${co?.signal_type ?? 'unknown'}), leverage ratio, key risks${Array.isArray(co?.risks) ? ': ' + co.risks.join(', ') : ''}, and recommended actions. Sector: ${co?.sector ?? ''}, Sub-sector: ${co?.sub_sector ?? ''}.`
                            )
                          }}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[10px] font-sans bg-red-50 text-red-600 hover:bg-red-100 dark:bg-red-900/20 dark:text-red-400 dark:hover:bg-red-900/30 transition-colors border border-red-200 dark:border-red-800"
                        >
                          <RiShieldCheckLine className="w-3 h-3" />Risk Report
                        </button>
                        <button
                          onClick={(e) => {
                            e.stopPropagation()
                            handleAgentAction(
                              co?.name ?? 'Unknown',
                              'suggest_actions',
                              `What specific actions should the RM take for ${co?.name ?? 'this company'} given their ${co?.signal_type ?? 'unknown'} signal, ${co?.rating_outlook ?? 'Stable'} rating outlook, and these risks: ${Array.isArray(co?.risks) ? co.risks.join(', ') : 'general market risks'}? Current rating: ${co?.sp_rating ?? 'NR'}, sector: ${co?.sector ?? ''}.`
                            )
                          }}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[10px] font-sans bg-amber-50 text-amber-600 hover:bg-amber-100 dark:bg-amber-900/20 dark:text-amber-400 dark:hover:bg-amber-900/30 transition-colors border border-amber-200 dark:border-amber-800"
                        >
                          <RiLightbulbLine className="w-3 h-3" />Suggest Actions
                        </button>
                      </div>
                      {/* Inline agent action result */}
                      {agentAction.companyName === (co?.name ?? '') && (agentAction.type === 'risk_report' || agentAction.type === 'suggest_actions') && (
                        <div className="mt-3 p-3 rounded-lg border border-accent/20 bg-accent/5">
                          <div className="flex items-center justify-between mb-2">
                            <span className="text-xs font-sans text-accent uppercase tracking-wide font-medium">
                              {agentAction.loading ? 'Generating...' : agentAction.type === 'risk_report' ? 'AI Risk Report' : 'AI Suggested Actions'}
                            </span>
                            <button onClick={(e) => { e.stopPropagation(); setAgentAction({ companyName: '', type: '', loading: false, result: null }); }} className="text-muted-foreground hover:text-foreground transition-colors">
                              <RiCloseLine className="w-3.5 h-3.5" />
                            </button>
                          </div>
                          {agentAction.loading ? (
                            <div className="flex items-center gap-2">
                              <RiLoader4Line className="w-4 h-4 animate-spin text-accent" />
                              <span className="text-xs text-muted-foreground">AI agent is analyzing...</span>
                            </div>
                          ) : (
                            <div className="text-sm text-foreground leading-relaxed">
                              {renderMarkdown(agentAction.result ?? '')}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>
            </ScrollArea>
          </CardContent>
        </Card>

        {/* ── AI Insights Panel ── */}
        <Card className="bg-card border-border">
          <CardHeader className="pb-2">
            <CardTitle className="font-serif text-sm font-medium flex items-center gap-2">
              <RiLightbulbLine className="w-4 h-4 text-accent" />
              AI-Generated Insights
            </CardTitle>
          </CardHeader>
          <CardContent className="px-5 pb-5">
            <ScrollArea className="h-[280px]">
              <div className="space-y-4 pr-2">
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

                {/* Fallback if no AI data */}
                {aiTopOps.length === 0 && aiRisks.length === 0 && aiProspects.length === 0 && !execSummary && (
                  <div className="text-center py-6">
                    <RiLightbulbLine className="w-8 h-8 text-muted-foreground/30 mx-auto mb-2" />
                    <p className="text-sm font-sans text-muted-foreground mb-1">AI insights loading...</p>
                    <p className="text-xs font-sans text-muted-foreground">Click &quot;Analyze&quot; to generate AI-powered portfolio insights from the knowledge base.</p>
                  </div>
                )}
              </div>
            </ScrollArea>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
