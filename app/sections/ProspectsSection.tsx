'use client'

import React, { useState, useEffect, useRef } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Skeleton } from '@/components/ui/skeleton'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { callAIAgent } from '@/lib/aiAgent'
import parseLLMJson from '@/lib/jsonParser'
import { RiSearchLine, RiLoader4Line, RiArrowDownSLine, RiArrowUpSLine, RiUserSearchLine, RiBuilding2Line, RiTeamLine, RiRefreshLine } from 'react-icons/ri'

const PROSPECT_AGENT_ID = '69b869701a509b54f0c8ce95'

interface ProspectsSectionProps {
  prospectsData: any
  loading: boolean
  onCompanyClick: (company: any) => void
}

function ConfidenceBadge({ level }: { level: string }) {
  const l = (level ?? '').toLowerCase()
  if (l.includes('high')) return <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-emerald-100 text-emerald-700 border border-emerald-200 dark:bg-emerald-900/30 dark:text-emerald-400 dark:border-emerald-800">High</span>
  if (l.includes('medium') || l.includes('moderate')) return <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-amber-100 text-amber-700 border border-amber-200 dark:bg-amber-900/30 dark:text-amber-400 dark:border-amber-800">Medium</span>
  return <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-red-100 text-red-700 border border-red-200 dark:bg-red-900/30 dark:text-red-400 dark:border-red-800">Low</span>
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

export default function ProspectsSection({ prospectsData, loading, onCompanyClick }: ProspectsSectionProps) {
  const [deepData, setDeepData] = useState<any>(null)
  const [deepLoading, setDeepLoading] = useState(false)
  const [search, setSearch] = useState('')
  const [sectorFilter, setSectorFilter] = useState('all')
  const [confFilter, setConfFilter] = useState('all')
  const [expanded, setExpanded] = useState<Record<number, boolean>>({})

  const data = deepData ?? prospectsData
  const prospects = Array.isArray(data?.prospects) ? data.prospects : (Array.isArray(data) ? data : [])
  const sectorGaps = Array.isArray(data?.sector_gaps) ? data.sector_gaps : []
  const totalProspects = data?.total_prospects ?? String(prospects.length)

  const allSectors = Array.from(new Set(prospects.map((p: any) => p?.sector).filter(Boolean))) as string[]

  const filtered = prospects.filter((p: any) => {
    const matchesSearch = !search || (p?.company_name ?? '').toLowerCase().includes(search.toLowerCase()) || (p?.sector ?? '').toLowerCase().includes(search.toLowerCase())
    const matchesSector = sectorFilter === 'all' || (p?.sector ?? '').toLowerCase() === sectorFilter.toLowerCase()
    const matchesConf = confFilter === 'all' || (p?.confidence ?? '').toLowerCase().includes(confFilter.toLowerCase())
    return matchesSearch && matchesSector && matchesConf
  })

  const hasAutoLoaded = useRef(false)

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

  // Auto-load prospects data from the sub-agent if no manager data available
  useEffect(() => {
    if (!hasAutoLoaded.current && !loading && prospects.length === 0 && !deepLoading) {
      hasAutoLoaded.current = true
      handleDeepAnalysis()
    }
  }, [loading, prospects.length, deepLoading])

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
          <h2 className="font-serif text-base font-medium">Prospect Identification</h2>
          <p className="text-sm font-sans text-muted-foreground">{deepLoading ? 'Searching knowledge base for prospects...' : `${totalProspects} prospects identified across sectors`}</p>
        </div>
        <Button onClick={handleDeepAnalysis} disabled={deepLoading} variant="outline" className="font-sans text-sm border-accent text-accent hover:bg-accent/10">
          {deepLoading ? <><RiLoader4Line className="w-4 h-4 mr-2 animate-spin" />Analyzing...</> : <><RiRefreshLine className="w-4 h-4 mr-2" />Deep Analysis</>}
        </Button>
      </div>

      {/* Sector Gaps */}
      {sectorGaps.length > 0 && (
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
      )}

      {/* Filters */}
      <Card className="bg-card border-border">
        <CardContent className="p-4">
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <RiSearchLine className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search prospects..." className="pl-9 bg-secondary/30 border-border font-sans text-sm" />
            </div>
            <Select value={sectorFilter} onValueChange={setSectorFilter}>
              <SelectTrigger className="w-full sm:w-[180px] bg-secondary/30 border-border font-sans text-sm"><SelectValue placeholder="All Sectors" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Sectors</SelectItem>
                {allSectors.map((s, i) => <SelectItem key={i} value={s}>{s}</SelectItem>)}
              </SelectContent>
            </Select>
            <Select value={confFilter} onValueChange={setConfFilter}>
              <SelectTrigger className="w-full sm:w-[150px] bg-secondary/30 border-border font-sans text-sm"><SelectValue placeholder="Confidence" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Levels</SelectItem>
                <SelectItem value="high">High</SelectItem>
                <SelectItem value="medium">Medium</SelectItem>
                <SelectItem value="low">Low</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {/* Prospect Cards */}
      <ScrollArea className="h-[calc(100vh-400px)]">
        {filtered.length === 0 && <div className="text-center py-12"><RiUserSearchLine className="w-12 h-12 text-muted-foreground mx-auto mb-3" /><p className="text-sm text-muted-foreground font-sans">{deepLoading ? 'Analyzing knowledge base for prospects...' : 'No prospects found matching filters. Try adjusting filters or run Deep Analysis.'}</p></div>}
        <div className="space-y-3 pr-2">
          {filtered.map((p: any, i: number) => {
            const isExpanded = expanded[i] ?? false
            return (
              <Card key={i} className="bg-card border-border hover:border-accent/30 transition-colors">
                <CardContent className="p-5">
                  <div className="flex items-start justify-between mb-2">
                    <div className="cursor-pointer" onClick={() => onCompanyClick({ company_name: p?.company_name, sector: p?.sector, segment: p?.segment })}>
                      <h3 className="font-serif font-medium text-sm text-foreground hover:text-accent transition-colors">{p?.company_name ?? 'Unknown'}</h3>
                      <div className="flex items-center gap-2 mt-1">
                        {p?.sector && <Badge variant="outline" className="text-xs font-sans">{p.sector}</Badge>}
                        {p?.segment && <Badge variant="outline" className="text-xs font-sans">{p.segment}</Badge>}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-mono text-accent">{p?.estimated_wallet ?? '--'}</span>
                      <ConfidenceBadge level={p?.confidence ?? ''} />
                    </div>
                  </div>
                  <p className="text-sm font-sans text-muted-foreground mt-2">{p?.rationale ?? ''}</p>
                  {p?.suggested_approach && <p className="text-xs font-sans text-accent mt-2">Approach: {p.suggested_approach}</p>}

                  <div className="flex items-center gap-2 mt-3">
                    <Button variant="outline" size="sm" className="font-sans text-xs border-accent/30 text-accent hover:bg-accent/10" onClick={() => onCompanyClick({ company_name: p?.company_name, sector: p?.sector, segment: p?.segment })}>
                      <RiBuilding2Line className="w-3 h-3 mr-1" />View Details
                    </Button>
                    <Button variant="ghost" size="sm" className="font-sans text-xs text-muted-foreground" onClick={() => setExpanded(prev => ({ ...prev, [i]: !prev[i] }))}>
                      {isExpanded ? <><RiArrowUpSLine className="w-3 h-3 mr-1" />Less</> : <><RiArrowDownSLine className="w-3 h-3 mr-1" />More</>}
                    </Button>
                  </div>

                  {isExpanded && (
                    <div className="mt-4 pt-3 border-t border-border space-y-3">
                      {p?.ownership_summary && <div><span className="text-xs font-sans text-muted-foreground uppercase tracking-wide">Ownership</span><p className="text-sm font-sans text-foreground mt-1">{p.ownership_summary}</p></div>}
                      {Array.isArray(p?.key_directors) && p.key_directors.length > 0 && (
                        <div>
                          <span className="text-xs font-sans text-muted-foreground uppercase tracking-wide flex items-center gap-1"><RiTeamLine className="w-3 h-3" />Key Directors</span>
                          <div className="mt-1 space-y-1">
                            {p.key_directors.map((d: any, j: number) => <div key={j} className="text-sm font-sans"><span className="text-foreground">{d?.name ?? ''}</span> <span className="text-muted-foreground">- {d?.title ?? ''}</span></div>)}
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
      </ScrollArea>
    </div>
  )
}
