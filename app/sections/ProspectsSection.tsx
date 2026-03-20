'use client'

import React, { useState } from 'react'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { callAIAgent } from '@/lib/aiAgent'
import parseLLMJson from '@/lib/jsonParser'
import { RiSearchLine, RiLoader4Line, RiArrowDownSLine, RiArrowUpSLine, RiUserSearchLine, RiBuilding2Line, RiTeamLine, RiRefreshLine, RiLineChartLine, RiShieldCheckLine, RiBarChartBoxLine, RiFileTextLine, RiContactsLine, RiCalendarLine, RiMailLine, RiSparklingLine, RiCloseLine } from 'react-icons/ri'

const PROSPECT_AGENT_ID = '69b869701a509b54f0c8ce95'

interface ProspectsSectionProps {
  prospectsData: any
  loading: boolean
  onCompanyClick: (company: any) => void
  portfolioCompanies: any[]
  activeClients?: any[]
}

function ConfidenceBadge({ level }: { level: string }) {
  const l = (level ?? '').toLowerCase()
  if (l.includes('high')) return <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-emerald-100 text-emerald-700 border border-emerald-200 dark:bg-emerald-900/30 dark:text-emerald-400 dark:border-emerald-800">High</span>
  if (l.includes('medium') || l.includes('moderate')) return <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-amber-100 text-amber-700 border border-amber-200 dark:bg-amber-900/30 dark:text-amber-400 dark:border-amber-800">Medium</span>
  return <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-red-100 text-red-700 border border-red-200 dark:bg-red-900/30 dark:text-red-400 dark:border-red-800">Low</span>
}

function SignalTypeBadge({ type }: { type: string }) {
  const t = (type ?? '').toLowerCase()
  if (t === 'opportunity') return <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-700 border border-blue-200 dark:bg-blue-900/30 dark:text-blue-400 dark:border-blue-800">Opportunity</span>
  if (t === 'critical') return <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-red-100 text-red-700 border border-red-200 dark:bg-red-900/30 dark:text-red-400 dark:border-red-800">Critical</span>
  if (t === 'watch') return <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-yellow-100 text-yellow-700 border border-yellow-200 dark:bg-yellow-900/30 dark:text-yellow-400 dark:border-yellow-800">Watch</span>
  if (t === 'active') return <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-emerald-100 text-emerald-700 border border-emerald-200 dark:bg-emerald-900/30 dark:text-emerald-400 dark:border-emerald-800">Active</span>
  return <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-slate-100 text-slate-700 border border-slate-200 dark:bg-slate-900/30 dark:text-slate-400 dark:border-slate-800">{type ?? '--'}</span>
}

function StrategicBadge({ importance }: { importance: string }) {
  const s = (importance ?? '').toLowerCase()
  if (s.includes('very high')) return <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-purple-100 text-purple-700 border border-purple-200 dark:bg-purple-900/30 dark:text-purple-400 dark:border-purple-800">Very High</span>
  if (s.includes('high')) return <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-indigo-100 text-indigo-700 border border-indigo-200 dark:bg-indigo-900/30 dark:text-indigo-400 dark:border-indigo-800">High</span>
  if (s.includes('medium')) return <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-sky-100 text-sky-700 border border-sky-200 dark:bg-sky-900/30 dark:text-sky-400 dark:border-sky-800">Medium</span>
  return <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-slate-100 text-slate-700 border border-slate-200 dark:bg-slate-900/30 dark:text-slate-400 dark:border-slate-800">{importance ?? '--'}</span>
}

function ConfidenceBar({ pct }: { pct: number }) {
  const color = pct >= 80 ? 'bg-emerald-500' : pct >= 60 ? 'bg-amber-500' : 'bg-red-400'
  return (
    <div className="flex items-center gap-2 w-full">
      <div className="flex-1 h-1.5 rounded-full bg-secondary/50 overflow-hidden">
        <div className={`h-full rounded-full ${color} transition-all duration-500`} style={{ width: `${Math.min(pct, 100)}%` }} />
      </div>
      <span className="text-xs font-mono text-muted-foreground w-8 text-right">{pct}%</span>
    </div>
  )
}

function parseAgentResponse(result: any) {
  if (!result) return null
  let d = result?.response?.result ?? result?.result ?? result?.response
  if (!d && result?.success === false) return null
  if (result?.prospects || result?.sector_gaps) d = result
  if (!d) return null
  if (typeof d === 'string') { try { d = JSON.parse(d) } catch { const p = parseLLMJson(d); if (p && typeof p === 'object') d = p; else return null } }
  if (d?.result && typeof d.result === 'object' && !Array.isArray(d.result)) d = d.result
  if (d?.response?.result && typeof d.response.result === 'object') d = d.response.result
  if (d?.text && typeof d.text === 'string') {
    try { const tp = JSON.parse(d.text); if (tp && typeof tp === 'object') d = tp } catch {
      const p = parseLLMJson(d.text); if (p && typeof p === 'object' && (p.prospects || p.sector_gaps)) d = p
    }
  }
  if (d?.message && typeof d.message === 'string') {
    try { const mp = JSON.parse(d.message); if (mp && typeof mp === 'object') d = mp } catch {
      const p = parseLLMJson(d.message); if (p && typeof p === 'object' && (p.prospects || p.sector_gaps)) d = p
    }
  }
  return d
}

export default function ProspectsSection({ prospectsData, loading, onCompanyClick, portfolioCompanies, activeClients }: ProspectsSectionProps) {
  const [deepData, setDeepData] = useState<any>(null)
  const [deepLoading, setDeepLoading] = useState(false)
  const [search, setSearch] = useState('')
  const [sectorFilter, setSectorFilter] = useState('all')
  const [confFilter, setConfFilter] = useState('all')
  const [signalFilter, setSignalFilter] = useState('all')
  const [expanded, setExpanded] = useState<Record<number, boolean>>({})
  const [actionLoading, setActionLoading] = useState<Record<string, boolean>>({})
  const [agentResult, setAgentResult] = useState<{companyName: string; type: string; loading: boolean; result: string | null}>({companyName: '', type: '', loading: false, result: null})

  // Use portfolioCompanies as PRIMARY data source, sorted by cross-sell gap
  const companies = Array.isArray(portfolioCompanies) ? portfolioCompanies : []
  const sortedCompanies = [...companies].sort((a, b) => (b?.cross_sell_gap_gbp_m ?? 0) - (a?.cross_sell_gap_gbp_m ?? 0))

  // AI-generated deep data from the prospect agent
  const aiData = deepData ?? prospectsData
  const aiProspects = Array.isArray(aiData?.prospects) ? aiData.prospects : (Array.isArray(aiData) ? aiData : [])
  const sectorGaps = Array.isArray(aiData?.sector_gaps) ? aiData.sector_gaps : []

  // Build a map of AI insights by company name for merging
  const aiInsightsMap: Record<string, any> = {}
  aiProspects.forEach((p: any) => {
    if (p?.company_name) {
      aiInsightsMap[p.company_name.toLowerCase().trim()] = p
    }
  })

  // Get unique sectors and signal types from portfolio data
  const allSectors = Array.from(new Set(companies.map((c: any) => c?.sector).filter(Boolean))) as string[]
  const allSignalTypes = Array.from(new Set(companies.map((c: any) => c?.signal_type).filter(Boolean))) as string[]

  // Summary stats
  const opportunityCompanies = sortedCompanies.filter(c => c?.signal_type === 'opportunity')
  const totalCrossSellGap = companies.reduce((sum: number, c: any) => sum + (c?.cross_sell_gap_gbp_m ?? 0), 0)
  const totalWalletEstimate = companies.reduce((sum: number, c: any) => sum + (c?.wallet_estimate_gbp_m ?? 0), 0)

  // Filter logic
  const filtered = sortedCompanies.filter((c: any) => {
    const matchesSearch = !search || (c?.name ?? '').toLowerCase().includes(search.toLowerCase()) || (c?.sector ?? '').toLowerCase().includes(search.toLowerCase()) || (c?.ticker ?? '').toLowerCase().includes(search.toLowerCase()) || (c?.sub_sector ?? '').toLowerCase().includes(search.toLowerCase())
    const matchesSector = sectorFilter === 'all' || (c?.sector ?? '').toLowerCase() === sectorFilter.toLowerCase()
    const matchesSignal = signalFilter === 'all' || (c?.signal_type ?? '') === signalFilter
    // Confidence filter: map to top opportunity confidence
    let matchesConf = confFilter === 'all'
    if (!matchesConf) {
      const topOpp = Array.isArray(c?.top_opportunities) && c.top_opportunities.length > 0 ? c.top_opportunities[0] : null
      const conf = topOpp?.confidence_pct ?? 0
      if (confFilter === 'high') matchesConf = conf >= 80
      else if (confFilter === 'medium') matchesConf = conf >= 60 && conf < 80
      else if (confFilter === 'low') matchesConf = conf < 60
    }
    return matchesSearch && matchesSector && matchesConf && matchesSignal
  })

  const handleDeepAnalysis = async () => {
    setDeepLoading(true)
    try {
      const result = await callAIAgent(
        `Identify prospect and cross-sell opportunities from our 30 portfolio companies.

UPLOADED DATA FILES:
1. companies.pdf: company_number, name, status, created, city, country, SIC
2. filings.pdf: company_number, type, category (capital/officers/accounts/etc.), date
3. trade_signals.pdf: company_number, company_name, sector (General/Retail/Telecom/Pharmaceutical), trade_signal
4. rm_portfolio.pdf: rm_name, company_number, company_name
5. client_products.pdf: company_number, company_name, product (Cash Management/FX Hedging/Trade Finance/Working Capital Loan)

PORTFOLIO COMPANIES:
BP P.L.C., SHELL PLC, TROTT CP LIMITED, BARCLAYS PLC, LLOYDS BANKING GROUP PLC, UNILEVER PLC, TESCO PLC, SAINSBURY BRIDGECO HOLDCO LIMITED, MARKS AND SPENCER P.L.C., VODAFONE LIMITED, BT GROUP PLC, ASTRAZENECA PLC, GSK PLC, DIAGEO PLC, ROLLS-ROYCE PLC, BAE SYSTEMS PLC, RIO TINTO PLC, ANGLO AMERICAN PLC, GLENCORE LIMITED, DELIVEROO LIMITED, WISE PLC, FLUTTER ENTERTAINMENT UK LIMITED, COMPASS GROUP PLC, NATIONAL GRID PLC, SSE PLC, PRUDENTIAL PUBLIC LIMITED COMPANY, AVIVA PLC, RELX PLC, EXPERIAN LIMITED

CRITICAL: ONLY use companies from the list above. Focus on companies with fewer active products as cross-sell prospects.

For each prospect, provide:
- company_name: EXACT name from list above
- sector: From trade_signals.pdf
- segment: SIC code from companies.pdf
- estimated_wallet: Based on company size and product gaps
- confidence: High/Medium/Low
- rationale: Why this is a prospect (e.g., only 1 product active, could add 3 more)
- suggested_approach: Which products to cross-sell
- ownership_summary: RM assignment from rm_portfolio.pdf

Also provide sector_gaps showing product distribution gaps.

Return ONLY companies from the list above.`,
        PROSPECT_AGENT_ID
      )
      const parsed = parseAgentResponse(result)
      if (parsed) setDeepData(parsed)
    } catch { /* silently fail */ }
    setDeepLoading(false)
  }

  const runAgentAction = async (company: any, actionType: string) => {
    setAgentResult({ companyName: company.name, type: actionType, loading: true, result: null })
    const prompts: Record<string, string> = {
      prepare_report: `Generate a concise prospect report for "${company.name}" (${company.sector} sector, ${company.sub_sector}). Include: company overview, current banking products (${(company.existing_products_likely || []).join(', ')}), products NOT held (${(company.products_not_held || []).join(', ')}), top opportunities with confidence scores, estimated wallet size (£${company.wallet_estimate_gbp_m}M), cross-sell gap (£${company.cross_sell_gap_gbp_m}M), key risks, and recommended approach for initial outreach.`,
      identify_contacts: `Identify and suggest the key contacts to approach at "${company.name}" for banking relationship development. Current known contacts: ${JSON.stringify(company.key_contacts || [])}. The company is in ${company.sector} (${company.sub_sector}). Suggest additional roles to target (e.g., Group Treasurer, Head of Treasury, CFO team), how to approach them, and what topics to lead with based on their banking needs: ${(company.banking_needs || []).join(', ')}.`,
      schedule_meeting: `Create a meeting preparation brief for an initial/follow-up meeting with "${company.name}". Include: meeting agenda (3-4 topics), talking points based on their top opportunities (${JSON.stringify(company.top_opportunities?.map((o: any) => o.opportunity) || [])}), key metrics to reference (Revenue: £${company.annual_revenue_gbp_bn}B, Wallet: £${company.wallet_estimate_gbp_m}M, Cross-sell gap: £${company.cross_sell_gap_gbp_m}M), questions to ask, and follow-up action items to prepare.`,
      draft_outreach: `Draft a professional outreach email to "${company.name}" for banking relationship development. The company is in ${company.sector} (${company.sub_sector}). Their strategic importance is ${company.strategic_importance}. Reference their key banking needs: ${(company.banking_needs || []).join(', ')}. Products we could offer that they don't currently hold: ${(company.products_not_held || []).join(', ')}. Top opportunity: ${company.top_opportunities?.[0]?.opportunity || 'General relationship'}. Keep tone professional and consultative. Include subject line.`,
    }
    try {
      const result = await callAIAgent(prompts[actionType] || '', PROSPECT_AGENT_ID)
      let text = ''
      const d = result?.response?.result
      if (typeof d === 'string') text = d
      else if (d?.text) text = d.text
      else if (d?.answer) text = d.answer
      else if (result?.response?.message) text = result.response.message
      else text = JSON.stringify(d)
      setAgentResult(prev => ({ ...prev, loading: false, result: text }))
    } catch {
      setAgentResult(prev => ({ ...prev, loading: false, result: 'Error generating content. Please try again.' }))
    }
  }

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
          <h2 className="font-serif text-base font-medium">Prospect & Cross-Sell Pipeline</h2>
          <p className="text-sm font-sans text-muted-foreground">{deepLoading ? 'Analyzing knowledge base for deep insights...' : `${filtered.length} companies sorted by cross-sell opportunity`}</p>
        </div>
        <Button onClick={handleDeepAnalysis} disabled={deepLoading} variant="outline" className="font-sans text-sm border-accent text-accent hover:bg-accent/10">
          {deepLoading ? <><RiLoader4Line className="w-4 h-4 mr-2 animate-spin" />Analyzing...</> : <><RiRefreshLine className="w-4 h-4 mr-2" />Deep Analysis</>}
        </Button>
      </div>

      {/* Summary Stats Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Card className="bg-card border-border">
          <CardContent className="p-4">
            <span className="text-xs font-sans text-muted-foreground uppercase tracking-wide">Opportunity Companies</span>
            <div className="flex items-baseline gap-1 mt-1">
              <span className="text-xl font-serif font-semibold text-foreground">{opportunityCompanies.length}</span>
              <span className="text-xs font-sans text-muted-foreground">/ {companies.length}</span>
            </div>
          </CardContent>
        </Card>
        <Card className="bg-card border-border">
          <CardContent className="p-4">
            <span className="text-xs font-sans text-muted-foreground uppercase tracking-wide">Total Cross-Sell Gap</span>
            <div className="mt-1">
              <span className="text-xl font-serif font-semibold text-accent">{totalCrossSellGap.toFixed(1)}M</span>
            </div>
          </CardContent>
        </Card>
        <Card className="bg-card border-border">
          <CardContent className="p-4">
            <span className="text-xs font-sans text-muted-foreground uppercase tracking-wide">Total Wallet Estimate</span>
            <div className="mt-1">
              <span className="text-xl font-serif font-semibold text-foreground">{totalWalletEstimate.toFixed(0)}M</span>
            </div>
          </CardContent>
        </Card>
        <Card className="bg-card border-border">
          <CardContent className="p-4">
            <span className="text-xs font-sans text-muted-foreground uppercase tracking-wide">Sectors Covered</span>
            <div className="mt-1">
              <span className="text-xl font-serif font-semibold text-foreground">{allSectors.length}</span>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* AI Sector Gaps (from deep analysis) */}
      {sectorGaps.length > 0 && (
        <div>
          <h3 className="font-serif text-sm font-medium mb-3 text-foreground">AI-Identified Sector Gaps</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {sectorGaps.map((sg: any, i: number) => (
              <Card key={i} className="bg-card border-border">
                <CardContent className="p-4">
                  <span className="text-xs font-sans text-muted-foreground uppercase tracking-wide">Sector Gap</span>
                  <h4 className="font-serif font-medium text-sm text-foreground mt-1">{sg?.sector ?? 'Unknown'}</h4>
                  <div className="flex items-center justify-between mt-2 text-xs font-sans">
                    <span className="text-muted-foreground">{sg?.uncovered_count ?? '0'} uncovered</span>
                    <span className="text-accent font-mono">{sg?.total_estimated_opportunity ?? '--'}</span>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      )}

      {/* Filters */}
      <Card className="bg-card border-border">
        <CardContent className="p-4">
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <RiSearchLine className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search by name, ticker, sector..." className="pl-9 bg-secondary/30 border-border font-sans text-sm" />
            </div>
            <Select value={sectorFilter} onValueChange={setSectorFilter}>
              <SelectTrigger className="w-full sm:w-[180px] bg-secondary/30 border-border font-sans text-sm"><SelectValue placeholder="All Sectors" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Sectors</SelectItem>
                {allSectors.map((s, i) => <SelectItem key={i} value={s}>{s}</SelectItem>)}
              </SelectContent>
            </Select>
            <Select value={signalFilter} onValueChange={setSignalFilter}>
              <SelectTrigger className="w-full sm:w-[160px] bg-secondary/30 border-border font-sans text-sm"><SelectValue placeholder="Signal Type" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Signals</SelectItem>
                {allSignalTypes.map((s, i) => <SelectItem key={i} value={s}>{s.charAt(0).toUpperCase() + s.slice(1)}</SelectItem>)}
              </SelectContent>
            </Select>
            <Select value={confFilter} onValueChange={setConfFilter}>
              <SelectTrigger className="w-full sm:w-[150px] bg-secondary/30 border-border font-sans text-sm"><SelectValue placeholder="Confidence" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Levels</SelectItem>
                <SelectItem value="high">High (80%+)</SelectItem>
                <SelectItem value="medium">Medium (60-79%)</SelectItem>
                <SelectItem value="low">Low (&lt;60%)</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {/* Prospect Cards */}
      <div>
        {filtered.length === 0 && (
          <div className="text-center py-12">
            <RiUserSearchLine className="w-12 h-12 text-muted-foreground mx-auto mb-3" />
            <p className="text-sm text-muted-foreground font-sans">No prospects found matching filters. Try adjusting filters.</p>
          </div>
        )}
        <div className="space-y-3 pr-2">
          {filtered.map((c: any, i: number) => {
            const isExpanded = expanded[i] ?? false
            const topOpp = Array.isArray(c?.top_opportunities) && c.top_opportunities.length > 0 ? c.top_opportunities[0] : null
            const productsNotHeld = Array.isArray(c?.products_not_held) ? c.products_not_held : []
            const bankingNeeds = Array.isArray(c?.banking_needs) ? c.banking_needs : []
            const aiInsight = aiInsightsMap[(c?.name ?? '').toLowerCase().trim()] ?? null

            return (
              <Card key={c?.id ?? i} className="bg-card border-border hover:border-accent/30 transition-colors">
                <CardContent className="p-5">
                  {/* Row 1: Name + Index + Signal + Strategic */}
                  <div className="flex items-start justify-between mb-3">
                    <div className="cursor-pointer" onClick={() => onCompanyClick({ company_name: c?.name, sector: c?.sector, segment: c?.sub_sector })}>
                      <div className="flex items-center gap-2">
                        <h3 className="font-serif font-medium text-sm text-foreground hover:text-accent transition-colors">{c?.name ?? 'Unknown'}</h3>
                        <span className="text-xs font-mono text-muted-foreground">{c?.ticker ?? ''}</span>
                      </div>
                      <div className="flex items-center gap-2 mt-1 flex-wrap">
                        <Badge variant="outline" className="text-xs font-sans bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-900/30 dark:text-slate-400 dark:border-slate-800">{c?.index ?? '--'}</Badge>
                        <Badge variant="outline" className="text-xs font-sans">{c?.sector ?? '--'}</Badge>
                        {c?.sub_sector && <Badge variant="outline" className="text-xs font-sans text-muted-foreground">{c.sub_sector}</Badge>}
                      </div>
                    </div>
                    <div className="flex items-center gap-2 flex-shrink-0 flex-wrap justify-end">
                      <SignalTypeBadge type={c?.signal_type ?? ''} />
                      <StrategicBadge importance={c?.strategic_importance ?? ''} />
                    </div>
                  </div>

                  {/* Row 2: Signal label + Wallet + Cross-sell gap */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-3">
                    <div>
                      <span className="text-xs font-sans text-muted-foreground uppercase tracking-wide">Signal</span>
                      <p className="text-sm font-sans font-medium text-foreground mt-0.5">{c?.signal ?? '--'}</p>
                    </div>
                    <div>
                      <span className="text-xs font-sans text-muted-foreground uppercase tracking-wide">Wallet Estimate</span>
                      <p className="text-sm font-mono font-medium text-foreground mt-0.5">&pound;{c?.wallet_estimate_gbp_m ?? '--'}M</p>
                      <p className="text-[10px] font-sans text-muted-foreground">Estimated total banking wallet</p>
                    </div>
                    <div>
                      <span className="text-xs font-sans text-muted-foreground uppercase tracking-wide">Cross-Sell Gap</span>
                      <p className="text-sm font-mono font-medium text-accent mt-0.5">&pound;{c?.cross_sell_gap_gbp_m ?? '--'}M</p>
                      <p className="text-[10px] font-sans text-muted-foreground">Uncaptured revenue opportunity</p>
                    </div>
                    <div>
                      <span className="text-xs font-sans text-muted-foreground uppercase tracking-wide">Credit Ratings</span>
                      <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                        <span className="text-xs font-sans text-muted-foreground">S&P: <span className="font-mono font-medium text-foreground">{c?.sp_rating ?? 'NR'}</span></span>
                        <span className="text-xs font-sans text-muted-foreground">Moody&apos;s: <span className="font-mono font-medium text-foreground">{c?.moodys_rating ?? 'NR'}</span></span>
                        <span className="text-xs font-sans text-muted-foreground">Fitch: <span className="font-mono font-medium text-foreground">{c?.fitch_rating ?? 'NR'}</span></span>
                        <span className={`text-xs font-sans font-medium ${(c?.rating_outlook ?? '').toLowerCase() === 'negative' ? 'text-red-500' : (c?.rating_outlook ?? '').toLowerCase() === 'positive' ? 'text-emerald-500' : 'text-muted-foreground'}`}>{c?.rating_outlook ?? ''}</span>
                      </div>
                    </div>
                  </div>

                  {/* Row 3: Products Not Held (cross-sell targets) */}
                  {productsNotHeld.length > 0 && (
                    <div className="mb-3">
                      <span className="text-xs font-sans text-muted-foreground uppercase tracking-wide">Products Not Held (Cross-Sell Targets)</span>
                      <div className="flex flex-wrap gap-1.5 mt-1.5">
                        {productsNotHeld.map((p: string, j: number) => (
                          <span key={j} className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-sans bg-orange-100 text-orange-700 border border-orange-200 dark:bg-orange-900/30 dark:text-orange-400 dark:border-orange-800">{p}</span>
                        ))}
                      </div>
                    </div>
                  )}
                  {productsNotHeld.length === 0 && (
                    <div className="mb-3">
                      <span className="text-xs font-sans text-muted-foreground uppercase tracking-wide">Products Not Held</span>
                      <p className="text-xs font-sans text-emerald-600 dark:text-emerald-400 mt-1">Full product suite in place</p>
                    </div>
                  )}

                  {/* Row 4: Top Opportunity with confidence bar */}
                  {topOpp && (
                    <div className="mb-3 p-3 rounded-lg bg-secondary/20 border border-border">
                      <div className="flex items-start justify-between mb-1.5">
                        <div className="flex items-center gap-1.5">
                          <RiLineChartLine className="w-3.5 h-3.5 text-accent flex-shrink-0" />
                          <span className="text-xs font-sans text-muted-foreground uppercase tracking-wide">Top Opportunity</span>
                        </div>
                        <span className="text-xs font-mono text-accent">{topOpp?.revenue_potential_gbp ?? '--'}</span>
                      </div>
                      <p className="text-sm font-sans font-medium text-foreground">{topOpp?.opportunity ?? '--'}</p>
                      <p className="text-xs font-sans text-muted-foreground mt-1">{topOpp?.rationale ?? ''}</p>
                      <div className="mt-2">
                        <ConfidenceBar pct={topOpp?.confidence_pct ?? 0} />
                      </div>
                    </div>
                  )}

                  {/* AI Insight (merged from deep analysis) */}
                  {aiInsight && (
                    <div className="mb-3 p-3 rounded-lg bg-accent/5 border border-accent/20">
                      <div className="flex items-center gap-1.5 mb-1.5">
                        <RiBarChartBoxLine className="w-3.5 h-3.5 text-accent" />
                        <span className="text-xs font-sans text-accent uppercase tracking-wide">AI Deep Analysis</span>
                        {aiInsight?.confidence && <ConfidenceBadge level={aiInsight.confidence} />}
                      </div>
                      {aiInsight?.rationale && <p className="text-sm font-sans text-foreground">{aiInsight.rationale}</p>}
                      {aiInsight?.suggested_approach && <p className="text-xs font-sans text-accent mt-1.5">Approach: {aiInsight.suggested_approach}</p>}
                      {aiInsight?.estimated_wallet && <p className="text-xs font-sans text-muted-foreground mt-1">AI Wallet Est: {aiInsight.estimated_wallet}</p>}
                    </div>
                  )}

                  {/* Agentic Action Buttons */}
                  <div className="flex items-center gap-2 flex-wrap">
                    <Button variant="outline" size="sm" className="font-sans text-xs border-accent/30 text-accent hover:bg-accent/10" onClick={() => onCompanyClick({ company_name: c?.name, sector: c?.sector, segment: c?.sub_sector })}>
                      <RiBuilding2Line className="w-3 h-3 mr-1" />View Profile
                    </Button>
                    <Button variant="outline" size="sm" className={`font-sans text-xs border-blue-300 text-blue-600 hover:bg-blue-50 dark:border-blue-800 dark:text-blue-400 dark:hover:bg-blue-900/20 ${agentResult.loading ? 'opacity-50' : ''}`} disabled={agentResult.loading} onClick={() => runAgentAction(c, 'prepare_report')}>
                      <RiFileTextLine className="w-3 h-3 mr-1" />Prepare Report
                    </Button>
                    <Button variant="outline" size="sm" className={`font-sans text-xs border-violet-300 text-violet-600 hover:bg-violet-50 dark:border-violet-800 dark:text-violet-400 dark:hover:bg-violet-900/20 ${agentResult.loading ? 'opacity-50' : ''}`} disabled={agentResult.loading} onClick={() => runAgentAction(c, 'identify_contacts')}>
                      <RiContactsLine className="w-3 h-3 mr-1" />Identify Contacts
                    </Button>
                    <Button variant="outline" size="sm" className={`font-sans text-xs border-emerald-300 text-emerald-600 hover:bg-emerald-50 dark:border-emerald-800 dark:text-emerald-400 dark:hover:bg-emerald-900/20 ${agentResult.loading ? 'opacity-50' : ''}`} disabled={agentResult.loading} onClick={() => runAgentAction(c, 'schedule_meeting')}>
                      <RiCalendarLine className="w-3 h-3 mr-1" />Schedule Meeting
                    </Button>
                    <Button variant="outline" size="sm" className={`font-sans text-xs border-amber-300 text-amber-600 hover:bg-amber-50 dark:border-amber-800 dark:text-amber-400 dark:hover:bg-amber-900/20 ${agentResult.loading ? 'opacity-50' : ''}`} disabled={agentResult.loading} onClick={() => runAgentAction(c, 'draft_outreach')}>
                      <RiMailLine className="w-3 h-3 mr-1" />Draft Outreach
                    </Button>
                    <Button variant="ghost" size="sm" className="font-sans text-xs text-muted-foreground ml-auto" onClick={() => setExpanded(prev => ({ ...prev, [i]: !prev[i] }))}>
                      {isExpanded ? <><RiArrowUpSLine className="w-3 h-3 mr-1" />Less</> : <><RiArrowDownSLine className="w-3 h-3 mr-1" />More</>}
                    </Button>
                  </div>

                  {/* Agent Action Result */}
                  {agentResult.companyName === c.name && (
                    <div className="mt-3 p-3 rounded-lg border border-accent/20 bg-accent/5">
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-xs font-sans text-accent uppercase tracking-wide font-medium">
                          {agentResult.loading ? 'AI Agent Working...' : `AI ${agentResult.type.split('_').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ')}`}
                        </span>
                        {!agentResult.loading && (
                          <button onClick={() => setAgentResult({companyName:'',type:'',loading:false,result:null})} className="text-muted-foreground hover:text-foreground">
                            <RiCloseLine className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                      {agentResult.loading ? (
                        <div className="flex items-center gap-2">
                          <RiLoader4Line className="w-4 h-4 animate-spin text-accent" />
                          <span className="text-xs text-muted-foreground">Generating {agentResult.type.replace('_', ' ')}...</span>
                        </div>
                      ) : (
                        <div className="text-sm text-foreground leading-relaxed whitespace-pre-wrap font-sans">{agentResult.result}</div>
                      )}
                    </div>
                  )}

                  {/* Expanded details */}
                  {isExpanded && (
                    <div className="mt-4 pt-3 border-t border-border space-y-4">
                      {/* RM Notes */}
                      {c?.rm_notes && (
                        <div>
                          <span className="text-xs font-sans text-muted-foreground uppercase tracking-wide">RM Notes</span>
                          <p className="text-sm font-sans text-foreground mt-1">{c.rm_notes}</p>
                        </div>
                      )}

                      {/* Banking Needs */}
                      {bankingNeeds.length > 0 && (
                        <div>
                          <span className="text-xs font-sans text-muted-foreground uppercase tracking-wide">Banking Needs</span>
                          <div className="mt-1 space-y-1">
                            {bankingNeeds.map((need: string, j: number) => (
                              <div key={j} className="flex items-start gap-1.5">
                                <span className="w-1 h-1 rounded-full bg-accent flex-shrink-0 mt-1.5" />
                                <span className="text-sm font-sans text-foreground">{need}</span>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* All Top Opportunities */}
                      {Array.isArray(c?.top_opportunities) && c.top_opportunities.length > 1 && (
                        <div>
                          <span className="text-xs font-sans text-muted-foreground uppercase tracking-wide">All Opportunities</span>
                          <div className="mt-1.5 space-y-2">
                            {c.top_opportunities.map((opp: any, j: number) => (
                              <div key={j} className="p-2.5 rounded-lg bg-secondary/20 border border-border">
                                <div className="flex items-start justify-between">
                                  <span className="text-sm font-sans font-medium text-foreground">{opp?.opportunity ?? '--'}</span>
                                  <span className="text-xs font-mono text-accent flex-shrink-0 ml-2">{opp?.revenue_potential_gbp ?? '--'}</span>
                                </div>
                                <p className="text-xs font-sans text-muted-foreground mt-1">{opp?.rationale ?? ''}</p>
                                <div className="mt-1.5">
                                  <ConfidenceBar pct={opp?.confidence_pct ?? 0} />
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Key Contacts */}
                      {Array.isArray(c?.key_contacts) && c.key_contacts.length > 0 && (
                        <div>
                          <span className="text-xs font-sans text-muted-foreground uppercase tracking-wide flex items-center gap-1"><RiTeamLine className="w-3 h-3" />Key Contacts</span>
                          <div className="mt-1 space-y-1">
                            {c.key_contacts.map((contact: any, j: number) => (
                              <div key={j} className="text-sm font-sans">
                                <span className="text-foreground">{contact?.name ?? 'TBC'}</span>
                                <span className="text-muted-foreground"> - {contact?.role ?? ''}</span>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Risks */}
                      {Array.isArray(c?.risks) && c.risks.length > 0 && (
                        <div>
                          <span className="text-xs font-sans text-muted-foreground uppercase tracking-wide flex items-center gap-1"><RiShieldCheckLine className="w-3 h-3" />Risks</span>
                          <div className="mt-1 space-y-1">
                            {c.risks.map((risk: string, j: number) => (
                              <div key={j} className="flex items-start gap-1.5">
                                <span className="w-1 h-1 rounded-full bg-red-400 flex-shrink-0 mt-1.5" />
                                <span className="text-sm font-sans text-foreground">{risk}</span>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Upcoming Events */}
                      {Array.isArray(c?.upcoming_events) && c.upcoming_events.length > 0 && (
                        <div>
                          <span className="text-xs font-sans text-muted-foreground uppercase tracking-wide">Upcoming Events</span>
                          <div className="flex flex-wrap gap-1.5 mt-1">
                            {c.upcoming_events.map((ev: string, j: number) => (
                              <span key={j} className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-sans bg-cyan-100 text-cyan-700 border border-cyan-200 dark:bg-cyan-900/30 dark:text-cyan-400 dark:border-cyan-800">{ev}</span>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Annual Review + Financial Snapshot */}
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                        <div>
                          <span className="text-xs font-sans text-muted-foreground uppercase tracking-wide">Revenue</span>
                          <p className="text-sm font-mono text-foreground mt-0.5">{c?.annual_revenue_gbp_bn ?? '--'}B</p>
                        </div>
                        <div>
                          <span className="text-xs font-sans text-muted-foreground uppercase tracking-wide">Market Cap</span>
                          <p className="text-sm font-mono text-foreground mt-0.5">{c?.market_cap_gbp_bn ?? '--'}B</p>
                        </div>
                        <div>
                          <span className="text-xs font-sans text-muted-foreground uppercase tracking-wide">Bank Share</span>
                          <p className="text-sm font-mono text-foreground mt-0.5">{c?.bank_share_est_pct ?? '--'}%</p>
                        </div>
                        <div>
                          <span className="text-xs font-sans text-muted-foreground uppercase tracking-wide">Review Due</span>
                          <p className="text-sm font-sans text-foreground mt-0.5">{c?.annual_review_due ?? '--'}</p>
                        </div>
                      </div>

                      {/* AI Deep Analysis details if available (from agent) */}
                      {aiInsight?.ownership_summary && (
                        <div>
                          <span className="text-xs font-sans text-muted-foreground uppercase tracking-wide">AI: Ownership Summary</span>
                          <p className="text-sm font-sans text-foreground mt-1">{aiInsight.ownership_summary}</p>
                        </div>
                      )}
                      {Array.isArray(aiInsight?.key_directors) && aiInsight.key_directors.length > 0 && (
                        <div>
                          <span className="text-xs font-sans text-muted-foreground uppercase tracking-wide flex items-center gap-1"><RiTeamLine className="w-3 h-3" />AI: Key Directors</span>
                          <div className="mt-1 space-y-1">
                            {aiInsight.key_directors.map((d: any, j: number) => <div key={j} className="text-sm font-sans"><span className="text-foreground">{d?.name ?? ''}</span> <span className="text-muted-foreground">- {d?.title ?? ''}</span></div>)}
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </CardContent>
              </Card>
            )
          })}
        </div>
      </div>
    </div>
  )
}
