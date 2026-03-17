'use client'

import React from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Skeleton } from '@/components/ui/skeleton'
import {
  RiArrowUpLine, RiArrowDownLine, RiAlertLine, RiBarChartBoxLine,
  RiBriefcaseLine, RiGroupLine, RiPulseLine, RiStarLine
} from 'react-icons/ri'

interface DashboardSectionProps {
  dashboardData: any
  loading: boolean
  onCompanyClick: (company: any) => void
}

function ConfidenceBadge({ level }: { level: string }) {
  const l = (level ?? '').toLowerCase()
  if (l.includes('high')) return <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-emerald-100 text-emerald-700 border border-emerald-200 dark:bg-emerald-900/30 dark:text-emerald-400 dark:border-emerald-800">High</span>
  if (l.includes('medium') || l.includes('moderate')) return <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-amber-100 text-amber-700 border border-amber-200 dark:bg-amber-900/30 dark:text-amber-400 dark:border-amber-800">Medium</span>
  return <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-red-100 text-red-700 border border-red-200 dark:bg-red-900/30 dark:text-red-400 dark:border-red-800">Low</span>
}

function SeverityBadge({ severity }: { severity: string }) {
  const s = (severity ?? '').toLowerCase()
  if (s.includes('high') || s.includes('critical')) return <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-red-100 text-red-700 border border-red-200 dark:bg-red-900/30 dark:text-red-400 dark:border-red-800">{severity}</span>
  if (s.includes('medium') || s.includes('moderate')) return <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-amber-100 text-amber-700 border border-amber-200 dark:bg-amber-900/30 dark:text-amber-400 dark:border-amber-800">{severity}</span>
  return <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-emerald-100 text-emerald-700 border border-emerald-200 dark:bg-emerald-900/30 dark:text-emerald-400 dark:border-emerald-800">{severity}</span>
}

function MetricCard({ title, value, icon, trend }: { title: string; value: string; icon: React.ReactNode; trend?: string }) {
  const isUp = (trend ?? '').includes('+') || (trend ?? '').toLowerCase().includes('up')
  return (
    <Card className="bg-card border-border">
      <CardContent className="p-4">
        <div className="flex items-center justify-between mb-2">
          <span className="text-muted-foreground text-xs font-sans uppercase tracking-wide">{title}</span>
          <span className="text-accent">{icon}</span>
        </div>
        <div className="font-serif text-base font-medium text-foreground">{value || '--'}</div>
        {trend && (
          <div className={`flex items-center gap-1 mt-1 text-xs font-sans ${isUp ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'}`}>
            {isUp ? <RiArrowUpLine className="w-3 h-3" /> : <RiArrowDownLine className="w-3 h-3" />}
            <span>{trend}</span>
          </div>
        )}
      </CardContent>
    </Card>
  )
}

function SkeletonCards() {
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        {Array.from({ length: 5 }).map((_, i) => (
          <Card key={i} className="bg-card border-border"><CardContent className="p-4"><Skeleton className="h-4 w-24 mb-3" /><Skeleton className="h-8 w-20" /></CardContent></Card>
        ))}
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="bg-card border-border"><CardContent className="p-6"><Skeleton className="h-6 w-40 mb-4" />{Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-20 w-full mb-3" />)}</CardContent></Card>
        <Card className="bg-card border-border"><CardContent className="p-6"><Skeleton className="h-6 w-40 mb-4" />{Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-16 w-full mb-3" />)}</CardContent></Card>
      </div>
    </div>
  )
}

export default function DashboardSection({ dashboardData, loading, onCompanyClick }: DashboardSectionProps) {
  const data = dashboardData
  const ps = data?.portfolio_summary
  const topOps = Array.isArray(data?.top_opportunities) ? data.top_opportunities : []
  const risks = Array.isArray(data?.risk_alerts) ? data.risk_alerts : []
  const sectors = Array.isArray(data?.sector_distribution) ? data.sector_distribution : []
  const ws = data?.wallet_summary
  const topProducts = Array.isArray(ws?.top_products) ? ws.top_products : []

  if (loading) return <SkeletonCards />

  if (!data) return (
    <div className="space-y-6">
      <Card className="bg-card border-border">
        <CardContent className="p-8 text-center">
          <RiBarChartBoxLine className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
          <h3 className="font-serif text-base font-medium text-foreground mb-2">Loading Portfolio Insights</h3>
          <p className="text-sm font-sans text-muted-foreground mb-4">The AI agents are analyzing your knowledge base data (companies, filings, trade signals, news events, ownership, directors) to generate real-time portfolio insights.</p>
          <p className="text-xs font-sans text-muted-foreground">This typically takes 30-60 seconds on first load. If the data doesn&apos;t appear, click &quot;Refresh Insights&quot; in the header.</p>
        </CardContent>
      </Card>
      <SkeletonCards />
    </div>
  )

  return (
    <div className="space-y-6">
      {/* Executive Summary */}
      {data?.executive_summary && (
        <Card className="bg-card border-border">
          <CardContent className="p-4">
            <p className="text-sm font-sans text-muted-foreground leading-relaxed">{data.executive_summary}</p>
          </CardContent>
        </Card>
      )}

      {/* Metric Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-5 gap-3">
        <MetricCard title="Total Exposure" value={ps?.total_exposure ?? '--'} icon={<RiBriefcaseLine className="w-5 h-5" />} trend="+3.2% QoQ" />
        <MetricCard title="Active Clients" value={ps?.active_clients ?? '--'} icon={<RiGroupLine className="w-5 h-5" />} />
        <MetricCard title="Pipeline Value" value={ps?.pipeline_value ?? '--'} icon={<RiBarChartBoxLine className="w-5 h-5" />} trend="+12% MoM" />
        <MetricCard title="Avg Wallet Util." value={ps?.avg_wallet_utilisation ?? ws?.avg_utilisation ?? '--'} icon={<RiPulseLine className="w-5 h-5" />} />
        <MetricCard title="Risk Alerts" value={ps?.risk_alerts_count ?? String(risks.length)} icon={<RiAlertLine className="w-5 h-5" />} />
      </div>

      {/* Two Column Layout */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        {/* Left Column */}
        <div className="space-y-6">
          {/* Top Opportunities */}
          <Card className="bg-card border-border">
            <CardHeader className="pb-3">
              <CardTitle className="font-serif text-sm font-medium flex items-center gap-2"><RiStarLine className="w-4 h-4 text-accent" /> Top Opportunities</CardTitle>
            </CardHeader>
            <CardContent className="px-5 pb-5">
              <ScrollArea className="h-[300px] pr-2">
                {topOps.length === 0 && <p className="text-sm text-muted-foreground font-sans">Opportunities are being analyzed from KB data. Click Refresh Insights if needed.</p>}
                <div className="space-y-3">
                  {topOps.map((op: any, i: number) => (
                    <div key={i} className="p-3.5 rounded-lg border border-border bg-secondary/30 hover:bg-secondary/50 transition-colors cursor-pointer" onClick={() => onCompanyClick({ company_name: op?.company_name, sector: op?.sector })}>
                      <div className="flex items-start justify-between mb-2">
                        <div>
                          <h4 className="font-serif font-medium text-foreground text-xs">{op?.company_name ?? 'Unknown'}</h4>
                          <span className="text-xs font-sans text-muted-foreground">{op?.sector ?? ''}</span>
                        </div>
                        <ConfidenceBadge level={op?.confidence ?? ''} />
                      </div>
                      <div className="flex items-center gap-4 text-xs font-sans text-muted-foreground mb-1.5">
                        <span>Est. Wallet: <span className="text-foreground font-medium">{op?.estimated_wallet ?? '--'}</span></span>
                      </div>
                      <p className="text-xs font-sans text-muted-foreground">{op?.recommended_action ?? ''}</p>
                      {op?.justification && <p className="text-xs font-sans text-muted-foreground mt-1 italic">{op.justification}</p>}
                    </div>
                  ))}
                </div>
              </ScrollArea>
            </CardContent>
          </Card>

          {/* Sector Distribution */}
          <Card className="bg-card border-border">
            <CardHeader className="pb-3">
              <CardTitle className="font-serif text-sm font-medium flex items-center gap-2"><RiBarChartBoxLine className="w-4 h-4 text-accent" /> Sector Distribution</CardTitle>
            </CardHeader>
            <CardContent className="px-5 pb-5">
              {sectors.length === 0 && <p className="text-sm text-muted-foreground font-sans">No sector data available.</p>}
              <div className="space-y-3">
                {sectors.map((s: any, i: number) => (
                  <div key={i} className="flex items-center gap-3">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-sm font-sans text-foreground truncate">{s?.sector ?? 'Unknown'}</span>
                        <span className="text-xs font-mono text-muted-foreground">{s?.percentage ?? '0'}%</span>
                      </div>
                      <div className="h-2 bg-secondary rounded-full overflow-hidden">
                        <div className="h-full bg-accent rounded-full transition-all duration-500" style={{ width: `${parseFloat(String(s?.percentage ?? '0').replace('%', '')) || 0}%` }} />
                      </div>
                    </div>
                    <span className="text-xs font-mono text-muted-foreground w-20 text-right">{s?.exposure ?? '--'}</span>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Right Column */}
        <div className="space-y-6">
          {/* Risk Alerts */}
          <Card className="bg-card border-border">
            <CardHeader className="pb-3">
              <CardTitle className="font-serif text-sm font-medium flex items-center gap-2"><RiAlertLine className="w-4 h-4 text-red-600 dark:text-red-400" /> Risk Alerts</CardTitle>
            </CardHeader>
            <CardContent className="px-5 pb-5">
              <ScrollArea className="h-[200px] pr-2">
                {risks.length === 0 && <p className="text-sm text-muted-foreground font-sans">No active risk alerts.</p>}
                <div className="space-y-3">
                  {risks.map((r: any, i: number) => (
                    <div key={i} className="p-3 rounded-lg border border-border bg-secondary/30 cursor-pointer hover:bg-secondary/50 transition-colors" onClick={() => onCompanyClick({ company_name: r?.company, sector: '' })}>
                      <div className="flex items-start justify-between mb-1">
                        <span className="font-sans font-medium text-xs text-foreground hover:text-accent transition-colors">{r?.company ?? 'Unknown'}</span>
                        <SeverityBadge severity={r?.severity ?? 'Unknown'} />
                      </div>
                      <p className="text-xs font-sans text-muted-foreground">{r?.description ?? ''}</p>
                      {r?.source && <p className="text-xs font-sans text-muted-foreground mt-1">Source: {r.source}</p>}
                      {r?.recommended_action && <p className="text-xs font-sans text-accent mt-1">{r.recommended_action}</p>}
                    </div>
                  ))}
                </div>
              </ScrollArea>
            </CardContent>
          </Card>

          {/* Wallet Summary */}
          <Card className="bg-card border-border">
            <CardHeader className="pb-3">
              <CardTitle className="font-serif text-sm font-medium">Wallet Summary</CardTitle>
            </CardHeader>
            <CardContent className="px-5 pb-5">
              <div className="grid grid-cols-2 gap-3 mb-4">
                <div className="p-3 rounded-lg bg-secondary/30 border border-border">
                  <span className="text-xs font-sans text-muted-foreground uppercase tracking-wide">Total Opportunity</span>
                  <p className="font-serif text-base font-medium text-foreground mt-1">{ws?.total_opportunity ?? '--'}</p>
                </div>
                <div className="p-3 rounded-lg bg-secondary/30 border border-border">
                  <span className="text-xs font-sans text-muted-foreground uppercase tracking-wide">Avg Utilisation</span>
                  <p className="font-serif text-base font-medium text-foreground mt-1">{ws?.avg_utilisation ?? '--'}</p>
                </div>
              </div>
              {topProducts.length > 0 && (
                <div>
                  <span className="text-xs font-sans text-muted-foreground uppercase tracking-wide">Top Products</span>
                  <div className="mt-2 space-y-2">
                    {topProducts.map((p: any, i: number) => (
                      <div key={i} className="flex items-center justify-between text-sm font-sans">
                        <span className="text-foreground">{p?.product ?? 'Unknown'}</span>
                        <span className="text-muted-foreground font-mono">{p?.opportunity ?? '--'}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Prospects Preview */}
          <Card className="bg-card border-border">
            <CardHeader className="pb-3">
              <CardTitle className="font-serif text-sm font-medium">New Prospects</CardTitle>
            </CardHeader>
            <CardContent className="px-5 pb-5">
              {Array.isArray(data?.prospects) && data.prospects.length > 0 ? (
                <div className="space-y-2">
                  {data.prospects.slice(0, 3).map((p: any, i: number) => (
                    <div key={i} className="flex items-center justify-between p-2 rounded border border-border bg-secondary/20 cursor-pointer hover:bg-secondary/40 transition-colors" onClick={() => onCompanyClick({ company_name: p?.company_name, sector: p?.sector })}>
                      <div>
                        <span className="text-sm font-sans text-foreground">{p?.company_name ?? 'Unknown'}</span>
                        <span className="text-xs font-sans text-muted-foreground ml-2">{p?.sector ?? ''}</span>
                      </div>
                      <span className="text-xs font-mono text-accent">{p?.estimated_wallet ?? '--'}</span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-muted-foreground font-sans">No prospects data available.</p>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  )
}
