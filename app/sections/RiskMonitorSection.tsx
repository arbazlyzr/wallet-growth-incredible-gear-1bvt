'use client'

import React, { useState, useEffect, useRef } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Skeleton } from '@/components/ui/skeleton'
import { callAIAgent } from '@/lib/aiAgent'
import parseLLMJson from '@/lib/jsonParser'
import { RiAlertLine, RiLightbulbLine, RiLoader4Line, RiShieldCheckLine, RiRefreshLine, RiArrowRightLine, RiFilterLine } from 'react-icons/ri'

const RISK_AGENT_ID = '69b86981b21591dc4b8e6557'

interface RiskMonitorProps {
  riskData: any
  loading: boolean
  onCompanyClick: (company: any) => void
}

function SeverityBadge({ severity }: { severity: string }) {
  const s = (severity ?? '').toLowerCase()
  if (s.includes('high') || s.includes('critical')) return <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-red-100 text-red-700 border border-red-200 dark:bg-red-900/30 dark:text-red-400 dark:border-red-800">{severity}</span>
  if (s.includes('medium') || s.includes('moderate')) return <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-amber-100 text-amber-700 border border-amber-200 dark:bg-amber-900/30 dark:text-amber-400 dark:border-amber-800">{severity}</span>
  return <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-emerald-100 text-emerald-700 border border-emerald-200 dark:bg-emerald-900/30 dark:text-emerald-400 dark:border-emerald-800">{severity}</span>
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

export default function RiskMonitorSection({ riskData, loading, onCompanyClick }: RiskMonitorProps) {
  const [deepData, setDeepData] = useState<any>(null)
  const [deepLoading, setDeepLoading] = useState(false)
  const [typeFilter, setTypeFilter] = useState<'all' | 'risk' | 'opportunity'>('all')
  const [sevFilter, setSevFilter] = useState<'all' | 'high' | 'medium' | 'low'>('all')

  const data = deepData ?? riskData
  const signals = Array.isArray(data?.signals) ? data.signals : []
  const risksFromManager = Array.isArray(data?.risk_alerts) ? data.risk_alerts : []
  const sectorTrends = Array.isArray(data?.sector_trends) ? data.sector_trends : []
  const riskCount = data?.risk_alerts_count ?? String(signals.filter((s: any) => (s?.type ?? '').toLowerCase() === 'risk').length || risksFromManager.length)
  const oppCount = data?.opportunities_count ?? String(signals.filter((s: any) => (s?.type ?? '').toLowerCase() === 'opportunity').length)

  // Merge manager risk_alerts into signals format if no deep data
  const allSignals = signals.length > 0 ? signals : risksFromManager.map((r: any) => ({
    type: 'risk', severity: r?.severity, company: r?.company, description: r?.description, source: r?.source, recommended_action: r?.recommended_action, sector: '', confidence: '', timestamp: '', justification: ''
  }))

  const filtered = allSignals.filter((s: any) => {
    const matchesType = typeFilter === 'all' || (s?.type ?? '').toLowerCase() === typeFilter
    const matchesSev = sevFilter === 'all' || (s?.severity ?? '').toLowerCase().includes(sevFilter)
    return matchesType && matchesSev
  })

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

KNOWN RISKS:
- GLENCORE LIMITED: status "dissolved" (2007-12-17), has DS01 dissolution filing, 1 product (Trade Finance), RM: David Walsh
- MARKS AND SPENCER P.L.C.: status "converted-closed" (NF001553), has 3 products, RM: Sarah Chen
- VODAFONE LIMITED: insolvency filing (CAP-SS) on 2025-04-28

PORTFOLIO COMPANIES:
BP P.L.C., SHELL PLC, TROTT CP LIMITED, BARCLAYS PLC, LLOYDS BANKING GROUP PLC, UNILEVER PLC, TESCO PLC, SAINSBURY BRIDGECO HOLDCO LIMITED, MARKS AND SPENCER P.L.C., VODAFONE LIMITED, BT GROUP PLC, ASTRAZENECA PLC, GSK PLC, DIAGEO PLC, ROLLS-ROYCE PLC, BAE SYSTEMS PLC, RIO TINTO PLC, ANGLO AMERICAN PLC, GLENCORE LIMITED, DELIVEROO LIMITED, WISE PLC, FLUTTER ENTERTAINMENT UK LIMITED, COMPASS GROUP PLC, NATIONAL GRID PLC, SSE PLC, PRUDENTIAL PUBLIC LIMITED COMPANY, AVIVA PLC, RELX PLC, EXPERIAN LIMITED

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

  // Auto-load risk data from the sub-agent if no manager data available
  useEffect(() => {
    if (!hasAutoLoaded.current && !loading && allSignals.length === 0 && !deepLoading) {
      hasAutoLoaded.current = true
      handleDeepAnalysis()
    }
  }, [loading, allSignals.length, deepLoading])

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
          <p className="text-sm font-sans text-muted-foreground">{deepLoading ? 'Analyzing knowledge base for risk signals...' : 'Real-time signals across your portfolio'}</p>
        </div>
        <Button onClick={handleDeepAnalysis} disabled={deepLoading} variant="outline" className="font-sans text-sm border-accent text-accent hover:bg-accent/10">
          {deepLoading ? <><RiLoader4Line className="w-4 h-4 mr-2 animate-spin" />Analyzing...</> : <><RiRefreshLine className="w-4 h-4 mr-2" />Deep Analysis</>}
        </Button>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Card className="bg-card border-border">
          <CardContent className="p-5 flex items-center gap-4">
            <div className="w-12 h-12 rounded-lg bg-red-100 dark:bg-red-900/20 flex items-center justify-center"><RiAlertLine className="w-6 h-6 text-red-600 dark:text-red-400" /></div>
            <div>
              <span className="text-xs font-sans text-muted-foreground uppercase tracking-wide">Risk Alerts</span>
              <p className="font-serif text-lg font-medium text-foreground">{riskCount}</p>
            </div>
          </CardContent>
        </Card>
        <Card className="bg-card border-border">
          <CardContent className="p-5 flex items-center gap-4">
            <div className="w-12 h-12 rounded-lg bg-emerald-100 dark:bg-emerald-900/20 flex items-center justify-center"><RiLightbulbLine className="w-6 h-6 text-emerald-600 dark:text-emerald-400" /></div>
            <div>
              <span className="text-xs font-sans text-muted-foreground uppercase tracking-wide">Opportunities</span>
              <p className="font-serif text-lg font-medium text-foreground">{oppCount}</p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Filters */}
      <Card className="bg-card border-border">
        <CardContent className="p-4">
          <div className="flex flex-wrap items-center gap-2">
            <RiFilterLine className="w-4 h-4 text-muted-foreground" />
            <span className="text-xs font-sans text-muted-foreground mr-2">Type:</span>
            {(['all', 'risk', 'opportunity'] as const).map(t => (
              <Button key={t} variant={typeFilter === t ? 'default' : 'outline'} size="sm" onClick={() => setTypeFilter(t)} className="font-sans text-xs capitalize">{t}</Button>
            ))}
            <span className="text-xs font-sans text-muted-foreground ml-4 mr-2">Severity:</span>
            {(['all', 'high', 'medium', 'low'] as const).map(s => (
              <Button key={s} variant={sevFilter === s ? 'default' : 'outline'} size="sm" onClick={() => setSevFilter(s)} className="font-sans text-xs capitalize">{s}</Button>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Signals Feed */}
      <ScrollArea className="h-[calc(100vh-460px)]">
        {filtered.length === 0 && (
          <div className="text-center py-12">
            <RiShieldCheckLine className="w-12 h-12 text-muted-foreground mx-auto mb-3" />
            <p className="text-sm text-muted-foreground font-sans">{deepLoading ? 'Analyzing knowledge base for risk signals and opportunities...' : 'No signals match current filters. Adjust filters or run Deep Analysis.'}</p>
          </div>
        )}
        <div className="space-y-3 pr-2">
          {filtered.map((s: any, i: number) => {
            const isRisk = (s?.type ?? '').toLowerCase() === 'risk'
            return (
              <Card key={i} className={`bg-card border-border ${isRisk ? 'border-l-2 border-l-red-400 dark:border-l-red-800' : 'border-l-2 border-l-emerald-400 dark:border-l-emerald-800'}`}>
                <CardContent className="p-5">
                  <div className="flex items-start justify-between mb-2">
                    <div className="flex items-center gap-2">
                      {isRisk ? <RiAlertLine className="w-4 h-4 text-red-600 dark:text-red-400" /> : <RiLightbulbLine className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />}
                      <Badge variant="outline" className={`text-xs font-sans ${isRisk ? 'text-red-600 border-red-300 dark:text-red-400 dark:border-red-800' : 'text-emerald-600 border-emerald-300 dark:text-emerald-400 dark:border-emerald-800'}`}>{s?.type ?? 'Signal'}</Badge>
                      <SeverityBadge severity={s?.severity ?? 'Unknown'} />
                    </div>
                    {s?.timestamp && <span className="text-xs font-sans text-muted-foreground">{s.timestamp}</span>}
                  </div>
                  <div className="flex items-center gap-2 mb-2">
                    <h3 className="font-serif font-medium text-sm text-foreground">{s?.company ?? 'Unknown Company'}</h3>
                    {s?.sector && <Badge variant="outline" className="text-xs font-sans">{s.sector}</Badge>}
                  </div>
                  <p className="text-sm font-sans text-muted-foreground">{s?.description ?? ''}</p>
                  {s?.justification && <p className="text-xs font-sans text-muted-foreground mt-1 italic">{s.justification}</p>}
                  {s?.source && <p className="text-xs font-sans text-muted-foreground mt-1">Source: {s.source}</p>}
                  {s?.confidence && <Badge variant="outline" className="text-xs font-sans mt-2">Confidence: {s.confidence}</Badge>}
                  <div className="flex items-center justify-between mt-3">
                    {s?.recommended_action && <p className="text-xs font-sans text-accent flex-1">{s.recommended_action}</p>}
                    <Button variant="ghost" size="sm" className="font-sans text-xs text-accent ml-2" onClick={() => onCompanyClick({ company_name: s?.company, sector: s?.sector })}>
                      <RiArrowRightLine className="w-3 h-3 mr-1" />Investigate
                    </Button>
                  </div>
                </CardContent>
              </Card>
            )
          })}
        </div>
      </ScrollArea>

      {/* Sector Trends */}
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
    </div>
  )
}
