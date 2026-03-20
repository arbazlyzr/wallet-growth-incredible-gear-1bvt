'use client'

import React, { useState, useEffect, useRef } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { callAIAgent } from '@/lib/aiAgent'
import parseLLMJson from '@/lib/jsonParser'
import { RiAlertLine, RiLightbulbLine, RiLoader4Line, RiShieldCheckLine, RiRefreshLine, RiArrowRightLine, RiFilterLine, RiLineChartLine, RiCalendarLine, RiUser3Line, RiShoppingBag2Line, RiCloseLine } from 'react-icons/ri'

const RISK_AGENT_ID = '69b86981b21591dc4b8e6557'

interface RiskMonitorProps {
  riskData: any
  loading: boolean
  onCompanyClick: (company: any) => void
  portfolioCompanies: any[]
}

// ── Signal type badge ──
function SignalTypeBadge({ signalType }: { signalType: string }) {
  const st = (signalType ?? '').toLowerCase()
  if (st === 'critical') return <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-red-100 text-red-700 border border-red-200 dark:bg-red-900/30 dark:text-red-400 dark:border-red-800">Critical</span>
  if (st === 'watch') return <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-amber-100 text-amber-700 border border-amber-200 dark:bg-amber-900/30 dark:text-amber-400 dark:border-amber-800">Watch</span>
  if (st === 'opportunity' || st === 'active') return <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-emerald-100 text-emerald-700 border border-emerald-200 dark:bg-emerald-900/30 dark:text-emerald-400 dark:border-emerald-800">{signalType}</span>
  return <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-slate-100 text-slate-700 border border-slate-200 dark:bg-slate-900/30 dark:text-slate-400 dark:border-slate-800">{signalType ?? 'Unknown'}</span>
}

// ── Rating outlook badge ──
function OutlookBadge({ outlook }: { outlook: string }) {
  const o = (outlook ?? '').toLowerCase()
  if (o === 'negative') return <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-red-100 text-red-700 border border-red-200 dark:bg-red-900/30 dark:text-red-400 dark:border-red-800">{outlook}</span>
  if (o === 'positive') return <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-emerald-100 text-emerald-700 border border-emerald-200 dark:bg-emerald-900/30 dark:text-emerald-400 dark:border-emerald-800">{outlook}</span>
  if (o === 'stable') return <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-700 border border-blue-200 dark:bg-blue-900/30 dark:text-blue-400 dark:border-blue-800">{outlook}</span>
  return <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-slate-100 text-slate-700 border border-slate-200 dark:bg-slate-900/30 dark:text-slate-400 dark:border-slate-800">{outlook ?? 'N/A'}</span>
}

// ── Leverage bar ──
function LeverageIndicator({ ratio }: { ratio: number | null }) {
  if (ratio == null) return <span className="text-xs font-sans text-muted-foreground">N/A</span>
  const isHigh = ratio > 3.0
  const pct = Math.min((ratio / 10) * 100, 100)
  return (
    <div className="flex items-center gap-2">
      <div className="flex-1 h-1.5 bg-secondary rounded-full overflow-hidden max-w-[80px]">
        <div className={`h-full rounded-full ${isHigh ? 'bg-red-500 dark:bg-red-400' : 'bg-emerald-500 dark:bg-emerald-400'}`} style={{ width: `${pct}%` }} />
      </div>
      <span className={`text-xs font-mono ${isHigh ? 'text-red-600 dark:text-red-400 font-semibold' : 'text-muted-foreground'}`}>{ratio.toFixed(1)}x</span>
    </div>
  )
}

function parseAgentResponse(result: any) {
  if (!result) return null
  let d = result?.response?.result ?? result?.result ?? result?.response
  if (!d && result?.success === false) return null
  if (result?.signals || result?.risk_alerts || result?.sector_trends) d = result
  if (!d) return null
  if (typeof d === 'string') { try { d = JSON.parse(d) } catch { const p = parseLLMJson(d); if (p && typeof p === 'object') d = p; else return null } }
  if (d?.result && typeof d.result === 'object' && !Array.isArray(d.result)) d = d.result
  if (d?.response?.result && typeof d.response.result === 'object') d = d.response.result
  if (d?.text && typeof d.text === 'string') {
    try { const tp = JSON.parse(d.text); if (tp && typeof tp === 'object') d = tp } catch {
      const p = parseLLMJson(d.text); if (p && typeof p === 'object' && (p.signals || p.risk_alerts)) d = p
    }
  }
  if (d?.message && typeof d.message === 'string') {
    try { const mp = JSON.parse(d.message); if (mp && typeof mp === 'object') d = mp } catch {
      const p = parseLLMJson(d.message); if (p && typeof p === 'object' && (p.signals || p.risk_alerts)) d = p
    }
  }
  return d
}

export default function RiskMonitorSection({ riskData, loading, onCompanyClick, portfolioCompanies }: RiskMonitorProps) {
  const [deepData, setDeepData] = useState<any>(null)
  const [deepLoading, setDeepLoading] = useState(false)
  const [typeFilter, setTypeFilter] = useState<'all' | 'critical' | 'watch' | 'negative_outlook' | 'high_leverage'>('all')
  const [sevFilter, setSevFilter] = useState<'all' | 'high' | 'medium' | 'low'>('all')
  const [agentAction, setAgentAction] = useState<{companyName: string; type: string; loading: boolean; result: string | null}>({companyName: '', type: '', loading: false, result: null})

  const companies = Array.isArray(portfolioCompanies) ? portfolioCompanies : []

  // ── Derive risk companies from portfolio data ──
  const riskCompanies = companies.filter(c => {
    const st = (c?.signal_type ?? '').toLowerCase()
    const outlook = (c?.rating_outlook ?? '').toLowerCase()
    const leverage = c?.leverage_ratio ?? 0
    return st === 'critical' || st === 'watch' || outlook === 'negative' || leverage > 3.0
  })

  // ── Summary counts ──
  const criticalCount = companies.filter(c => (c?.signal_type ?? '').toLowerCase() === 'critical').length
  const watchCount = companies.filter(c => (c?.signal_type ?? '').toLowerCase() === 'watch').length
  const negativeOutlookCount = companies.filter(c => (c?.rating_outlook ?? '').toLowerCase() === 'negative').length
  const highLeverageCompanies = companies.filter(c => (c?.leverage_ratio ?? 0) > 3.0)
  const walletAtRisk = riskCompanies.reduce((sum, c) => sum + (c?.wallet_estimate_gbp_m ?? 0), 0)

  // ── Apply filters ──
  const filtered = riskCompanies.filter(c => {
    if (typeFilter === 'critical') return (c?.signal_type ?? '').toLowerCase() === 'critical'
    if (typeFilter === 'watch') return (c?.signal_type ?? '').toLowerCase() === 'watch'
    if (typeFilter === 'negative_outlook') return (c?.rating_outlook ?? '').toLowerCase() === 'negative'
    if (typeFilter === 'high_leverage') return (c?.leverage_ratio ?? 0) > 3.0
    return true
  })

  // ── AI-enriched risk data (merge on top) ──
  const aiSignals = Array.isArray(deepData?.signals) ? deepData.signals : []
  const aiAlerts = Array.isArray(deepData?.risk_alerts) ? deepData.risk_alerts : []
  const sectorTrends = Array.isArray(deepData?.sector_trends) ? deepData.sector_trends : []

  // Build AI risk map keyed by company name for merging
  const aiRiskMap: Record<string, any[]> = {}
  ;[...aiSignals, ...aiAlerts].forEach((s: any) => {
    const name = (s?.company ?? '').toLowerCase()
    if (!name) return
    if (!aiRiskMap[name]) aiRiskMap[name] = []
    aiRiskMap[name].push(s)
  })

  const runAction = async (company: any, type: string) => {
    setAgentAction({ companyName: company?.name ?? '', type, loading: true, result: null })
    const cRisks = Array.isArray(company?.risks) ? company.risks : []
    const cProducts = Array.isArray(company?.existing_products_likely) ? company.existing_products_likely : []
    const prompts: Record<string, string> = {
      deep_risk: `Provide a deep risk analysis for "${company?.name ?? ''}". Current signal: ${company?.signal_type ?? 'unknown'}. Rating: ${company?.sp_rating ?? 'NR'} (${company?.rating_outlook ?? 'N/A'}). Leverage: ${company?.leverage_ratio ?? 'N/A'}x. Known risks: ${cRisks.join(', ') || 'none listed'}. Provide specific risk mitigation actions and early warning indicators to monitor.`,
      hedge_strategy: `Suggest hedging and risk mitigation strategies for "${company?.name ?? ''}". They currently have: ${cProducts.join(', ') || 'no products listed'}. Their key risks are: ${cRisks.join(', ') || 'none listed'}. What additional products or strategies should the RM propose?`,
    }
    try {
      const result = await callAIAgent(prompts[type] || '', RISK_AGENT_ID)
      let text = ''
      const d = result?.response?.result
      if (typeof d === 'string') text = d
      else if (d?.text) text = d.text
      else if (d?.answer) text = d.answer
      else if (result?.response?.message) text = result.response.message
      else text = JSON.stringify(d)
      setAgentAction(prev => ({ ...prev, loading: false, result: text }))
    } catch {
      setAgentAction(prev => ({ ...prev, loading: false, result: 'Error generating analysis. Please try again.' }))
    }
  }

  const hasAutoLoaded = useRef(false)

  const handleDeepAnalysis = async () => {
    setDeepLoading(true)
    try {
      const result = await callAIAgent(
        `Identify ALL risk signals and growth opportunities for our 30 portfolio companies.

UPLOADED DATA FILES:
1. companies.pdf: company_number, name, status (active/dissolved/converted-closed), created, city, country, SIC
2. filings.pdf: ~600 filing records - company_number, type, category, date. Look for dissolution (DS01), insolvency (CAP-SS), gazette notices (GAZ1/GAZ2)
3. trade_signals.pdf: company_number, company_name, sector, trade_signal (General UK trade activity / Increased import volumes / International infrastructure expansion / Export growth in EU)
4. rm_portfolio.pdf: rm_name, company_number, company_name
5. client_products.pdf: company_number, company_name, product (Cash Management/FX Hedging/Trade Finance/Working Capital Loan)

PORTFOLIO COMPANIES:
BP P.L.C., SHELL PLC, CENTRICA PLC, BAE SYSTEMS PLC, ROLLS-ROYCE HOLDINGS PLC, SMITHS GROUP PLC, UNILEVER PLC, RECKITT BENCKISER GROUP PLC, J SAINSBURY'S PLC, BURBERRY GROUP PLC, VODAFONE GROUP PLC, SAGE GROUP PLC, HALMA PLC, HSBC HOLDINGS PLC, LEGAL & GENERAL GROUP PLC, AVIVA PLC, 3I GROUP PLC, ASTRAZENECA PLC, GSK PLC, SMITH+NEPHEW PLC, SEGRO PLC, LAND SECURITIES GROUP PLC, TRITAX BIG BOX REIT PLC, NATIONAL GRID PLC, SEVERN TRENT PLC, SSE PLC, RIO TINTO PLC, ANGLO AMERICAN PLC, NEXT PLC, MARKS & SPENCER GROUP PLC

For each signal provide: type (risk/opportunity), severity, company (EXACT name), sector, description, source (which PDF file), confidence, justification, recommended_action, timestamp.

Also provide sector_trends from trade_signals data.

Return ONLY companies from the list above.`,
        RISK_AGENT_ID
      )
      const parsed = parseAgentResponse(result)
      if (parsed) setDeepData(parsed)
    } catch { /* silently fail */ }
    setDeepLoading(false)
  }

  // Auto-load risk data from the sub-agent if no data available
  useEffect(() => {
    if (!hasAutoLoaded.current && !loading && riskCompanies.length > 0 && !deepLoading) {
      hasAutoLoaded.current = true
      // Only auto-trigger if we want AI enrichment
      // handleDeepAnalysis()
    }
  }, [loading, riskCompanies.length, deepLoading])

  if (loading) return (
    <div className="space-y-4">
      {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-24 w-full" />)}
    </div>
  )

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-serif text-base font-medium">Risk & Opportunity Monitor</h2>
          <p className="text-sm font-sans text-muted-foreground">{deepLoading ? 'Analyzing knowledge base for risk signals...' : 'Portfolio risk signals, credit outlook, and leverage monitoring'}</p>
        </div>
        <Button onClick={handleDeepAnalysis} disabled={deepLoading} variant="outline" className="font-sans text-sm border-accent text-accent hover:bg-accent/10">
          {deepLoading ? <><RiLoader4Line className="w-4 h-4 mr-2 animate-spin" />Analyzing...</> : <><RiRefreshLine className="w-4 h-4 mr-2" />Deep Analysis</>}
        </Button>
      </div>

      {/* ── Risk Summary Section ── */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        <Card className="bg-card border-border">
          <CardContent className="p-4 flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-red-100 dark:bg-red-900/20 flex items-center justify-center flex-shrink-0">
              <RiAlertLine className="w-5 h-5 text-red-600 dark:text-red-400" />
            </div>
            <div>
              <span className="text-xs font-sans text-muted-foreground uppercase tracking-wide">Critical</span>
              <p className="font-serif text-lg font-medium text-foreground">{criticalCount}</p>
            </div>
          </CardContent>
        </Card>
        <Card className="bg-card border-border">
          <CardContent className="p-4 flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-amber-100 dark:bg-amber-900/20 flex items-center justify-center flex-shrink-0">
              <RiShieldCheckLine className="w-5 h-5 text-amber-600 dark:text-amber-400" />
            </div>
            <div>
              <span className="text-xs font-sans text-muted-foreground uppercase tracking-wide">Watch</span>
              <p className="font-serif text-lg font-medium text-foreground">{watchCount}</p>
            </div>
          </CardContent>
        </Card>
        <Card className="bg-card border-border">
          <CardContent className="p-4 flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-red-100 dark:bg-red-900/20 flex items-center justify-center flex-shrink-0">
              <RiLineChartLine className="w-5 h-5 text-red-600 dark:text-red-400" />
            </div>
            <div>
              <span className="text-xs font-sans text-muted-foreground uppercase tracking-wide">Neg. Outlook</span>
              <p className="font-serif text-lg font-medium text-foreground">{negativeOutlookCount}</p>
            </div>
          </CardContent>
        </Card>
        <Card className="bg-card border-border">
          <CardContent className="p-4 flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-amber-100 dark:bg-amber-900/20 flex items-center justify-center flex-shrink-0">
              <RiLineChartLine className="w-5 h-5 text-amber-600 dark:text-amber-400" />
            </div>
            <div>
              <span className="text-xs font-sans text-muted-foreground uppercase tracking-wide">Leverage &gt;3x</span>
              <p className="font-serif text-lg font-medium text-foreground">{highLeverageCompanies.length}</p>
            </div>
          </CardContent>
        </Card>
        <Card className="bg-card border-border sm:col-span-3 lg:col-span-1">
          <CardContent className="p-4 flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-rose-100 dark:bg-rose-900/20 flex items-center justify-center flex-shrink-0">
              <RiShoppingBag2Line className="w-5 h-5 text-rose-600 dark:text-rose-400" />
            </div>
            <div>
              <span className="text-xs font-sans text-muted-foreground uppercase tracking-wide">Wallet at Risk</span>
              <p className="font-serif text-lg font-medium text-foreground">{walletAtRisk}M</p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* ── Filters ── */}
      <Card className="bg-card border-border">
        <CardContent className="p-4">
          <div className="flex flex-wrap items-center gap-2">
            <RiFilterLine className="w-4 h-4 text-muted-foreground" />
            <span className="text-xs font-sans text-muted-foreground mr-2">Filter:</span>
            {([
              { key: 'all', label: 'All Risks' },
              { key: 'critical', label: 'Critical' },
              { key: 'watch', label: 'Watch' },
              { key: 'negative_outlook', label: 'Neg. Outlook' },
              { key: 'high_leverage', label: 'High Leverage' },
            ] as const).map(t => (
              <Button key={t.key} variant={typeFilter === t.key ? 'default' : 'outline'} size="sm" onClick={() => setTypeFilter(t.key)} className="font-sans text-xs">{t.label}</Button>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* ── Risk Company Cards ── */}
      <div>
        {filtered.length === 0 && (
          <div className="text-center py-12">
            <RiShieldCheckLine className="w-12 h-12 text-muted-foreground mx-auto mb-3" />
            <p className="text-sm text-muted-foreground font-sans">{deepLoading ? 'Analyzing knowledge base for risk signals...' : 'No companies match current filters.'}</p>
          </div>
        )}
        <div className="space-y-4 pr-2">
          {filtered.map((c: any) => {
            const st = (c?.signal_type ?? '').toLowerCase()
            const isCritical = st === 'critical'
            const isWatch = st === 'watch'
            const isNegOutlook = (c?.rating_outlook ?? '').toLowerCase() === 'negative'
            const isHighLev = (c?.leverage_ratio ?? 0) > 3.0
            const borderColor = isCritical ? 'border-l-red-500 dark:border-l-red-700' : isNegOutlook ? 'border-l-red-400 dark:border-l-red-800' : isWatch ? 'border-l-amber-400 dark:border-l-amber-700' : 'border-l-amber-300 dark:border-l-amber-800'
            const risks = Array.isArray(c?.risks) ? c.risks : []
            const contacts = Array.isArray(c?.key_contacts) ? c.key_contacts : []
            const products = Array.isArray(c?.existing_products_likely) ? c.existing_products_likely : []
            const aiInsights = aiRiskMap[(c?.name ?? '').toLowerCase()] ?? []

            return (
              <Card key={c?.id ?? c?.name} className={`group bg-card border-border border-l-[3px] ${borderColor}`}>
                <CardContent className="p-5">
                  {/* Row 1: Company identity + Signal */}
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2 mb-3">
                    <div>
                      <div className="flex items-center gap-2 mb-1">
                        <h3 className="font-serif font-medium text-sm text-foreground">{c?.name ?? 'Unknown Company'}</h3>
                        {c?.ticker && <span className="text-xs font-mono text-muted-foreground">{c.ticker}</span>}
                      </div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <Badge variant="outline" className="text-xs font-sans">{c?.sector ?? ''}</Badge>
                        {c?.sub_sector && <span className="text-xs font-sans text-muted-foreground">{c.sub_sector}</span>}
                      </div>
                    </div>
                    <div className="flex items-center gap-2 flex-wrap">
                      {c?.signal && <Badge variant="outline" className="text-xs font-sans">{c.signal}</Badge>}
                      <SignalTypeBadge signalType={c?.signal_type ?? ''} />
                    </div>
                  </div>

                  {/* Row 2: Credit Ratings + Outlook + Leverage */}
                  <div className="flex flex-wrap items-center gap-x-5 gap-y-2 mb-3 p-3 rounded-lg bg-secondary/30 border border-border">
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs font-sans text-muted-foreground">S&P:</span>
                      <span className="text-xs font-sans font-medium text-foreground">{c?.sp_rating ?? 'NR'}</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs font-sans text-muted-foreground">Moody&apos;s:</span>
                      <span className="text-xs font-sans font-medium text-foreground">{c?.moodys_rating ?? 'NR'}</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs font-sans text-muted-foreground">Fitch:</span>
                      <span className="text-xs font-sans font-medium text-foreground">{c?.fitch_rating ?? 'NR'}</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs font-sans text-muted-foreground">Outlook:</span>
                      <OutlookBadge outlook={c?.rating_outlook ?? ''} />
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs font-sans text-muted-foreground">Leverage:</span>
                      <LeverageIndicator ratio={c?.leverage_ratio ?? null} />
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs font-sans text-muted-foreground">Wallet:</span>
                      <span className="text-xs font-mono font-medium text-foreground">{c?.wallet_estimate_gbp_m ?? 0}M</span>
                    </div>
                  </div>

                  {/* Row 3: Risks list */}
                  {risks.length > 0 && (
                    <div className="mb-3">
                      <span className="text-xs font-sans text-muted-foreground uppercase tracking-wide">Risks</span>
                      <div className="mt-1 space-y-1">
                        {risks.map((r: string, j: number) => (
                          <div key={j} className="flex items-start gap-2">
                            <RiAlertLine className="w-3.5 h-3.5 text-red-500 dark:text-red-400 mt-0.5 flex-shrink-0" />
                            <span className="text-xs font-sans text-muted-foreground">{r}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Row 4: AI-enriched insights (if available) */}
                  {aiInsights.length > 0 && (
                    <div className="mb-3 p-2.5 rounded-lg bg-accent/5 border border-accent/20">
                      <span className="text-xs font-sans text-accent uppercase tracking-wide">AI Analysis</span>
                      <div className="mt-1 space-y-1.5">
                        {aiInsights.map((ai: any, j: number) => (
                          <div key={j} className="text-xs font-sans">
                            <p className="text-foreground">{ai?.description ?? ''}</p>
                            {ai?.recommended_action && <p className="text-accent mt-0.5">{ai.recommended_action}</p>}
                            {ai?.source && <span className="text-muted-foreground">Source: {ai.source}</span>}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Row 5: Products at risk + Contacts + Review date */}
                  <div className="flex flex-col sm:flex-row gap-4 text-xs font-sans">
                    {products.length > 0 && (
                      <div className="flex-1 min-w-0">
                        <span className="text-muted-foreground uppercase tracking-wide flex items-center gap-1 mb-1">
                          <RiShoppingBag2Line className="w-3 h-3" />Products at Risk
                        </span>
                        <div className="flex flex-wrap gap-1">
                          {products.slice(0, 4).map((p: string, j: number) => (
                            <span key={j} className="inline-flex px-1.5 py-0.5 rounded bg-secondary/50 text-muted-foreground border border-border">{p}</span>
                          ))}
                          {products.length > 4 && <span className="inline-flex px-1.5 py-0.5 rounded bg-secondary/50 text-muted-foreground border border-border">+{products.length - 4}</span>}
                        </div>
                      </div>
                    )}
                    {contacts.length > 0 && (
                      <div className="min-w-0">
                        <span className="text-muted-foreground uppercase tracking-wide flex items-center gap-1 mb-1">
                          <RiUser3Line className="w-3 h-3" />Key Contacts
                        </span>
                        <div className="space-y-0.5">
                          {contacts.slice(0, 2).map((ct: any, j: number) => (
                            <p key={j} className="text-foreground">{ct?.name ?? ''} <span className="text-muted-foreground">({ct?.role ?? ''})</span></p>
                          ))}
                        </div>
                      </div>
                    )}
                    {c?.annual_review_due && (
                      <div className="min-w-0">
                        <span className="text-muted-foreground uppercase tracking-wide flex items-center gap-1 mb-1">
                          <RiCalendarLine className="w-3 h-3" />Annual Review
                        </span>
                        <p className="text-foreground">{c.annual_review_due}</p>
                      </div>
                    )}
                  </div>

                  {/* Footer: RM notes + Investigate */}
                  <div className="flex items-center justify-between mt-3 pt-3 border-t border-border">
                    {c?.rm_notes && <p className="text-xs font-sans text-muted-foreground italic flex-1 mr-2 line-clamp-2">{c.rm_notes}</p>}
                    <Button variant="ghost" size="sm" className="font-sans text-xs text-accent flex-shrink-0" onClick={() => onCompanyClick({ company_name: c?.name, name: c?.name, sector: c?.sector })}>
                      <RiArrowRightLine className="w-3 h-3 mr-1" />Investigate
                    </Button>
                  </div>

                  {/* Agentic Action Buttons */}
                  <div className="mt-2 pt-2 border-t border-border/50 flex flex-wrap gap-1.5 opacity-0 group-hover:opacity-100 transition-opacity duration-200">
                    <button onClick={() => runAction(c, 'deep_risk')} disabled={agentAction.loading && agentAction.companyName === c?.name} className="flex items-center gap-1 px-2 py-1 rounded-md text-xs font-sans bg-red-50 text-red-700 hover:bg-red-100 dark:bg-red-900/20 dark:text-red-400 dark:hover:bg-red-900/30 transition-colors border border-red-200 dark:border-red-800/50 disabled:opacity-50">
                      <RiShieldCheckLine className="w-3 h-3" />Deep Risk Analysis
                    </button>
                    <button onClick={() => runAction(c, 'hedge_strategy')} disabled={agentAction.loading && agentAction.companyName === c?.name} className="flex items-center gap-1 px-2 py-1 rounded-md text-xs font-sans bg-amber-50 text-amber-700 hover:bg-amber-100 dark:bg-amber-900/20 dark:text-amber-400 dark:hover:bg-amber-900/30 transition-colors border border-amber-200 dark:border-amber-800/50 disabled:opacity-50">
                      <RiLightbulbLine className="w-3 h-3" />Hedge Strategy
                    </button>
                    <button onClick={() => onCompanyClick({ company_name: c?.name, name: c?.name, sector: c?.sector })} className="flex items-center gap-1 px-2 py-1 rounded-md text-xs font-sans bg-blue-50 text-blue-700 hover:bg-blue-100 dark:bg-blue-900/20 dark:text-blue-400 dark:hover:bg-blue-900/30 transition-colors border border-blue-200 dark:border-blue-800/50">
                      <RiArrowRightLine className="w-3 h-3" />View 360
                    </button>
                  </div>

                  {/* Agent Action Result */}
                  {agentAction.companyName === c?.name && (agentAction.loading || agentAction.result) && (
                    <div className="mt-3 p-3 rounded-lg border border-accent/20 bg-accent/5 animate-in fade-in duration-200">
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-xs font-sans text-accent uppercase tracking-wide font-medium">
                          {agentAction.loading ? 'Analyzing...' : agentAction.type === 'deep_risk' ? 'AI Risk Analysis' : 'AI Hedge Strategy'}
                        </span>
                        <button onClick={() => setAgentAction({companyName: '', type: '', loading: false, result: null})} className="text-muted-foreground hover:text-foreground transition-colors">
                          <RiCloseLine className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      {agentAction.loading ? (
                        <div className="flex items-center gap-2">
                          <RiLoader4Line className="w-4 h-4 animate-spin text-accent" />
                          <span className="text-xs text-muted-foreground font-sans">AI agent analyzing risk profile...</span>
                        </div>
                      ) : (
                        <div className="text-sm font-sans text-foreground leading-relaxed whitespace-pre-wrap">{agentAction.result}</div>
                      )}
                    </div>
                  )}
                </CardContent>
              </Card>
            )
          })}
        </div>
      </div>

      {/* ── Sector Trends (from AI analysis) ── */}
      {sectorTrends.length > 0 && (
        <Card className="bg-card border-border">
          <CardHeader className="pb-3">
            <CardTitle className="font-serif text-sm font-medium">Sector Trends</CardTitle>
          </CardHeader>
          <CardContent className="px-6 pb-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {sectorTrends.map((st: any, i: number) => (
                <div key={i} className="p-3 rounded-lg border border-border bg-secondary/30">
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-sm font-sans font-medium text-foreground">{st?.sector ?? 'Unknown'}</span>
                    <Badge variant="outline" className="text-xs font-sans">{st?.trend ?? ''}</Badge>
                  </div>
                  <p className="text-xs font-sans text-muted-foreground">{st?.details ?? st?.impact ?? ''}</p>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* ── High Leverage Watch List ── */}
      {highLeverageCompanies.length > 0 && typeFilter === 'all' && (
        <Card className="bg-card border-border">
          <CardHeader className="pb-3">
            <CardTitle className="font-serif text-sm font-medium flex items-center gap-2">
              <RiLineChartLine className="w-4 h-4 text-amber-600 dark:text-amber-400" />
              High Leverage Watch List (&gt;3.0x)
            </CardTitle>
          </CardHeader>
          <CardContent className="px-6 pb-6">
            <div className="space-y-2">
              {highLeverageCompanies.map((c: any) => (
                <div key={c?.id ?? c?.name} className="flex items-center justify-between p-2.5 rounded-lg border border-border bg-secondary/20">
                  <div className="flex items-center gap-3">
                    <span className="text-sm font-sans font-medium text-foreground">{c?.name ?? ''}</span>
                    <Badge variant="outline" className="text-xs font-sans">{c?.sector ?? ''}</Badge>
                  </div>
                  <div className="flex items-center gap-4">
                    <LeverageIndicator ratio={c?.leverage_ratio ?? null} />
                    <span className="text-xs font-sans text-muted-foreground">{c?.sp_rating ?? 'NR'}</span>
                    <Button variant="ghost" size="sm" className="font-sans text-xs text-accent" onClick={() => onCompanyClick({ company_name: c?.name, name: c?.name, sector: c?.sector })}>
                      <RiArrowRightLine className="w-3 h-3" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  )
}
