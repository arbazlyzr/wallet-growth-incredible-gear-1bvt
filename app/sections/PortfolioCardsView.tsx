'use client'

import React, { useState, useMemo } from 'react'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import {
  RiSearchLine, RiBuilding2Line, RiLineChartLine, RiShieldCheckLine,
  RiUser3Line, RiArrowRightSLine, RiStarLine, RiAlertLine,
  RiCheckDoubleLine, RiCalendarEventLine, RiPercentLine,
  RiMoneyDollarCircleLine, RiBriefcaseLine, RiPulseLine
} from 'react-icons/ri'

interface PortfolioCardsViewProps {
  portfolioCompanies: any[]
  onCompanySelect: (name: string) => void
}

function SignalBadge({ type }: { type: string }) {
  const t = (type ?? '').toLowerCase()
  if (t === 'critical') return <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium bg-red-100 text-red-700 border border-red-200 dark:bg-red-900/30 dark:text-red-400 dark:border-red-800"><RiAlertLine className="w-2.5 h-2.5" />Critical</span>
  if (t === 'watch') return <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium bg-amber-100 text-amber-700 border border-amber-200 dark:bg-amber-900/30 dark:text-amber-400 dark:border-amber-800">Watch</span>
  if (t === 'opportunity') return <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium bg-emerald-100 text-emerald-700 border border-emerald-200 dark:bg-emerald-900/30 dark:text-emerald-400 dark:border-emerald-800">Opportunity</span>
  if (t === 'active') return <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium bg-blue-100 text-blue-700 border border-blue-200 dark:bg-blue-900/30 dark:text-blue-400 dark:border-blue-800">Active</span>
  return <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-medium bg-secondary text-muted-foreground border border-border">{type ?? '--'}</span>
}

function StrategicBadge({ importance }: { importance: string }) {
  const s = (importance ?? '').toLowerCase()
  if (s.includes('very high')) return <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-medium bg-purple-100 text-purple-700 border border-purple-200 dark:bg-purple-900/30 dark:text-purple-400 dark:border-purple-800">Very High</span>
  if (s.includes('high')) return <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-medium bg-indigo-100 text-indigo-700 border border-indigo-200 dark:bg-indigo-900/30 dark:text-indigo-400 dark:border-indigo-800">High</span>
  if (s.includes('medium')) return <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-medium bg-sky-100 text-sky-700 border border-sky-200 dark:bg-sky-900/30 dark:text-sky-400 dark:border-sky-800">Medium</span>
  return null
}

function OutlookDot({ outlook }: { outlook: string }) {
  const o = (outlook ?? '').toLowerCase()
  if (o === 'negative') return <span className="w-2 h-2 rounded-full bg-red-500 dark:bg-red-400 flex-shrink-0" title="Negative Outlook" />
  if (o === 'positive') return <span className="w-2 h-2 rounded-full bg-emerald-500 dark:bg-emerald-400 flex-shrink-0" title="Positive Outlook" />
  return <span className="w-2 h-2 rounded-full bg-blue-400 dark:bg-blue-500 flex-shrink-0" title="Stable Outlook" />
}

export default function PortfolioCardsView({ portfolioCompanies, onCompanySelect }: PortfolioCardsViewProps) {
  const [search, setSearch] = useState('')
  const [sectorFilter, setSectorFilter] = useState('all')
  const [signalFilter, setSignalFilter] = useState('all')
  const [strategicFilter, setStrategicFilter] = useState('all')

  const companies = Array.isArray(portfolioCompanies) ? portfolioCompanies : []

  // Unique filter values
  const allSectors = useMemo(() => Array.from(new Set(companies.map(c => c?.sector).filter(Boolean))).sort() as string[], [companies])
  const allSignalTypes = useMemo(() => Array.from(new Set(companies.map(c => c?.signal_type).filter(Boolean))) as string[], [companies])
  const allStrategic = useMemo(() => {
    const vals = Array.from(new Set(companies.map(c => c?.strategic_importance).filter(Boolean))) as string[]
    const order = ['Very High', 'High', 'Medium', 'Low']
    return vals.sort((a, b) => order.indexOf(a) - order.indexOf(b))
  }, [companies])

  // Filter + search
  const filtered = useMemo(() => {
    return companies
      .filter(c => {
        const matchSearch = !search ||
          (c?.name ?? '').toLowerCase().includes(search.toLowerCase()) ||
          (c?.ticker ?? '').toLowerCase().includes(search.toLowerCase()) ||
          (c?.sector ?? '').toLowerCase().includes(search.toLowerCase()) ||
          (c?.sub_sector ?? '').toLowerCase().includes(search.toLowerCase())
        const matchSector = sectorFilter === 'all' || c?.sector === sectorFilter
        const matchSignal = signalFilter === 'all' || c?.signal_type === signalFilter
        const matchStrategic = strategicFilter === 'all' || c?.strategic_importance === strategicFilter
        return matchSearch && matchSector && matchSignal && matchStrategic
      })
      .sort((a, b) => (b?.cross_sell_gap_gbp_m ?? 0) - (a?.cross_sell_gap_gbp_m ?? 0))
  }, [companies, search, sectorFilter, signalFilter, strategicFilter])

  // Summary KPIs
  const totalWallet = companies.reduce((s, c) => s + (c?.wallet_estimate_gbp_m ?? 0), 0)
  const totalCrossSell = companies.reduce((s, c) => s + (c?.cross_sell_gap_gbp_m ?? 0), 0)
  const avgBankShare = companies.length > 0 ? Math.round(companies.reduce((s, c) => s + (c?.bank_share_est_pct ?? 0), 0) / companies.length) : 0
  const criticalCount = companies.filter(c => (c?.signal_type ?? '').toLowerCase() === 'critical' || (c?.rating_outlook ?? '').toLowerCase() === 'negative').length

  return (
    <div className="space-y-5">
      {/* Header */}
      <div>
        <h2 className="font-serif text-lg font-medium text-foreground">Client Portfolio</h2>
        <p className="text-sm font-sans text-muted-foreground mt-0.5">{companies.length} companies across {allSectors.length} sectors -- Select a company to view full 360 profile</p>
      </div>

      {/* KPI Summary Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Card className="bg-card border-border">
          <CardContent className="p-3.5">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-accent/15 flex items-center justify-center flex-shrink-0">
                <RiMoneyDollarCircleLine className="w-4 h-4 text-accent" />
              </div>
              <div>
                <span className="text-[10px] font-sans text-muted-foreground uppercase tracking-wide">Total Wallet</span>
                <p className="font-serif text-base font-semibold text-foreground">{totalWallet}M</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card className="bg-card border-border">
          <CardContent className="p-3.5">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-emerald-100 dark:bg-emerald-900/20 flex items-center justify-center flex-shrink-0">
                <RiStarLine className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              </div>
              <div>
                <span className="text-[10px] font-sans text-muted-foreground uppercase tracking-wide">Wallet Growth Gap</span>
                <p className="font-serif text-base font-semibold text-accent">{totalCrossSell.toFixed(1)}M</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card className="bg-card border-border">
          <CardContent className="p-3.5">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-blue-100 dark:bg-blue-900/20 flex items-center justify-center flex-shrink-0">
                <RiPercentLine className="w-4 h-4 text-blue-600 dark:text-blue-400" />
              </div>
              <div>
                <span className="text-[10px] font-sans text-muted-foreground uppercase tracking-wide">Avg Bank Share</span>
                <p className="font-serif text-base font-semibold text-foreground">{avgBankShare}%</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card className="bg-card border-border">
          <CardContent className="p-3.5">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-red-100 dark:bg-red-900/20 flex items-center justify-center flex-shrink-0">
                <RiAlertLine className="w-4 h-4 text-red-600 dark:text-red-400" />
              </div>
              <div>
                <span className="text-[10px] font-sans text-muted-foreground uppercase tracking-wide">Risk Signals</span>
                <p className="font-serif text-base font-semibold text-foreground">{criticalCount}</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Search + Filters */}
      <Card className="bg-card border-border">
        <CardContent className="p-3.5">
          <div className="flex flex-col sm:flex-row gap-2.5">
            <div className="relative flex-1">
              <RiSearchLine className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search by name, ticker, sector..."
                className="pl-9 bg-secondary/30 border-border font-sans text-sm h-9"
              />
            </div>
            <Select value={sectorFilter} onValueChange={setSectorFilter}>
              <SelectTrigger className="w-full sm:w-[160px] bg-secondary/30 border-border font-sans text-xs h-9">
                <SelectValue placeholder="All Sectors" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Sectors</SelectItem>
                {allSectors.map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}
              </SelectContent>
            </Select>
            <Select value={signalFilter} onValueChange={setSignalFilter}>
              <SelectTrigger className="w-full sm:w-[150px] bg-secondary/30 border-border font-sans text-xs h-9">
                <SelectValue placeholder="All Signals" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Signals</SelectItem>
                {allSignalTypes.map(s => <SelectItem key={s} value={s}>{s.charAt(0).toUpperCase() + s.slice(1)}</SelectItem>)}
              </SelectContent>
            </Select>
            <Select value={strategicFilter} onValueChange={setStrategicFilter}>
              <SelectTrigger className="w-full sm:w-[150px] bg-secondary/30 border-border font-sans text-xs h-9">
                <SelectValue placeholder="All Priorities" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Priorities</SelectItem>
                {allStrategic.map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {/* Results count */}
      <div className="flex items-center justify-between">
        <p className="text-xs font-sans text-muted-foreground">{filtered.length} of {companies.length} companies</p>
        <p className="text-xs font-sans text-muted-foreground">Sorted by wallet growth opportunity</p>
      </div>

      {/* Company Cards Grid */}
      {filtered.length === 0 ? (
        <div className="text-center py-16">
          <RiBuilding2Line className="w-12 h-12 text-muted-foreground mx-auto mb-3" />
          <p className="text-sm text-muted-foreground font-sans">No companies match the current filters. Try adjusting your search.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">
          {filtered.map((c: any) => {
            const topOpp = Array.isArray(c?.top_opportunities) && c.top_opportunities.length > 0 ? c.top_opportunities[0] : null
            const productsCount = Array.isArray(c?.existing_products_likely) ? c.existing_products_likely.length : 0
            const gapProducts = Array.isArray(c?.products_not_held) ? c.products_not_held : []
            const contact = Array.isArray(c?.key_contacts) && c.key_contacts.length > 0 ? c.key_contacts[0] : null
            const isCritical = (c?.signal_type ?? '').toLowerCase() === 'critical'
            const isNegOutlook = (c?.rating_outlook ?? '').toLowerCase() === 'negative'
            const borderClass = isCritical ? 'border-l-[3px] border-l-red-500 dark:border-l-red-700' : isNegOutlook ? 'border-l-[3px] border-l-amber-400 dark:border-l-amber-700' : ''

            return (
              <Card
                key={c?.id ?? c?.name}
                className={`bg-card border-border hover:border-accent/40 hover:shadow-md transition-all duration-200 cursor-pointer group ${borderClass}`}
                onClick={() => onCompanySelect(c?.name ?? '')}
              >
                <CardContent className="p-4">
                  {/* Row 1: Company Name + Badges */}
                  <div className="flex items-start justify-between gap-2 mb-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <h3 className="font-serif text-base font-semibold text-foreground group-hover:text-accent transition-colors truncate">{c?.name ?? 'Unknown'}</h3>
                        <span className="text-[10px] font-mono text-muted-foreground flex-shrink-0">{c?.ticker ?? ''}</span>
                      </div>
                      <div className="flex items-center gap-1.5 mt-1 flex-wrap">
                        <Badge variant="outline" className="text-[10px] font-sans py-0 h-5">{c?.sector ?? '--'}</Badge>
                        {c?.sub_sector && <span className="text-[10px] font-sans text-muted-foreground">{c.sub_sector}</span>}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 flex-shrink-0 flex-wrap justify-end">
                      <SignalBadge type={c?.signal_type ?? ''} />
                      <StrategicBadge importance={c?.strategic_importance ?? ''} />
                    </div>
                  </div>

                  {/* Row 2: Key Metrics Grid */}
                  <div className="grid grid-cols-3 gap-2 mb-3">
                    <div className="p-2 rounded-md bg-secondary/30 border border-border/50">
                      <span className="text-[10px] font-sans text-muted-foreground uppercase tracking-wide block">Wallet</span>
                      <p className="text-sm font-mono font-medium text-foreground mt-0.5">{c?.wallet_estimate_gbp_m ?? 0}M</p>
                    </div>
                    <div className="p-2 rounded-md bg-secondary/30 border border-border/50">
                      <span className="text-[10px] font-sans text-muted-foreground uppercase tracking-wide block">Gap</span>
                      <p className="text-sm font-mono font-medium text-accent mt-0.5">{c?.cross_sell_gap_gbp_m ?? 0}M</p>
                    </div>
                    <div className="p-2 rounded-md bg-secondary/30 border border-border/50">
                      <span className="text-[10px] font-sans text-muted-foreground uppercase tracking-wide block">Share</span>
                      <p className="text-sm font-mono font-medium text-foreground mt-0.5">{c?.bank_share_est_pct ?? 0}%</p>
                    </div>
                  </div>

                  {/* Row 3: Credit + Revenue */}
                  <div className="flex items-center gap-3 mb-3 text-xs font-sans">
                    <div className="flex items-center gap-1.5">
                      <RiShieldCheckLine className="w-3 h-3 text-muted-foreground" />
                      <span className="text-muted-foreground">S&P:</span>
                      <span className="font-mono font-medium text-foreground">{c?.sp_rating ?? 'NR'}</span>
                    </div>
                    <OutlookDot outlook={c?.rating_outlook ?? ''} />
                    <div className="flex items-center gap-1 ml-auto">
                      <RiLineChartLine className="w-3 h-3 text-muted-foreground" />
                      <span className="text-muted-foreground">Rev:</span>
                      <span className="font-mono font-medium text-foreground">{c?.annual_revenue_gbp_bn ?? '--'}B</span>
                    </div>
                  </div>

                  {/* Row 4: Products held + gap count */}
                  <div className="flex items-center justify-between mb-3 text-xs font-sans">
                    <div className="flex items-center gap-1.5">
                      <RiCheckDoubleLine className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                      <span className="text-muted-foreground">{productsCount} products held</span>
                    </div>
                    {gapProducts.length > 0 && (
                      <div className="flex items-center gap-1.5">
                        <RiStarLine className="w-3 h-3 text-amber-600 dark:text-amber-400" />
                        <span className="text-amber-700 dark:text-amber-400 font-medium">{gapProducts.length} opportunity targets</span>
                      </div>
                    )}
                  </div>

                  {/* Row 5: Top opportunity (if exists) */}
                  {topOpp && (
                    <div className="p-2 rounded-md bg-accent/5 border border-accent/15 mb-3">
                      <div className="flex items-center justify-between text-xs font-sans">
                        <span className="text-accent font-medium truncate mr-2">{topOpp.opportunity}</span>
                        <span className="font-mono text-accent flex-shrink-0">{topOpp.revenue_potential_gbp}</span>
                      </div>
                      <div className="flex items-center gap-2 mt-1">
                        <div className="flex-1 h-1 bg-secondary rounded-full overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all duration-500 ${(topOpp.confidence_pct ?? 0) >= 80 ? 'bg-emerald-500' : (topOpp.confidence_pct ?? 0) >= 60 ? 'bg-amber-500' : 'bg-red-400'}`}
                            style={{ width: `${Math.min(topOpp.confidence_pct ?? 0, 100)}%` }}
                          />
                        </div>
                        <span className="text-[10px] font-mono text-muted-foreground">{topOpp.confidence_pct ?? 0}%</span>
                      </div>
                    </div>
                  )}

                  {/* Row 6: Footer - Contact + Review + Navigate */}
                  <div className="flex items-center justify-between pt-2 border-t border-border/50">
                    <div className="flex items-center gap-3 text-xs font-sans">
                      {contact && (
                        <div className="flex items-center gap-1 text-muted-foreground">
                          <RiUser3Line className="w-3 h-3" />
                          <span>{contact.name}</span>
                          <span className="text-muted-foreground/60">({contact.role})</span>
                        </div>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      {c?.annual_review_due && (
                        <span className="flex items-center gap-1 text-[10px] font-sans text-muted-foreground">
                          <RiCalendarEventLine className="w-3 h-3" />
                          {c.annual_review_due}
                        </span>
                      )}
                      <RiArrowRightSLine className="w-4 h-4 text-muted-foreground group-hover:text-accent transition-colors" />
                    </div>
                  </div>
                </CardContent>
              </Card>
            )
          })}
        </div>
      )}
    </div>
  )
}
