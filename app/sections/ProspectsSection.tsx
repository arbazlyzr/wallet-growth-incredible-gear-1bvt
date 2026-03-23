'use client'

import React, { useState, useMemo } from 'react'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { callAIAgent } from '@/lib/aiAgent'
import parseLLMJson from '@/lib/jsonParser'
import AgentResultModal, { type AgentModalState, INITIAL_MODAL_STATE } from './AgentResultModal'
import {
  RiSearchLine, RiLoader4Line, RiArrowDownSLine, RiArrowUpSLine,
  RiUserSearchLine, RiBuilding2Line, RiTeamLine, RiRefreshLine,
  RiLineChartLine, RiShieldCheckLine, RiBarChartBoxLine, RiFileTextLine,
  RiContactsLine, RiCalendarLine, RiMailLine, RiSparklingLine,
  RiBankLine, RiExchangeLine, RiStarLine, RiPercentLine,
  RiArrowRightSLine, RiAlertLine
} from 'react-icons/ri'

const PROSPECT_AGENT_ID = '69b869701a509b54f0c8ce95'

// ── Bank & Competitor Mapping for UK FTSE companies ──
const BANK_MAP: Record<string, { currentBank: string; competitors: string[] }> = {
  'bp p.l.c.': { currentBank: 'HSBC', competitors: ['Barclays', 'JPMorgan', 'Citi'] },
  'shell plc': { currentBank: 'Citi', competitors: ['HSBC', 'JPMorgan', 'Deutsche Bank'] },
  'centrica plc': { currentBank: 'NatWest', competitors: ['Barclays', 'Lloyds', 'HSBC'] },
  'bae systems plc': { currentBank: 'Barclays', competitors: ['HSBC', 'Lloyds', 'JPMorgan'] },
  'rolls-royce holdings plc': { currentBank: 'Lloyds', competitors: ['HSBC', 'Barclays', 'BNP Paribas'] },
  'smiths group plc': { currentBank: 'HSBC', competitors: ['Barclays', 'Lloyds'] },
  'unilever plc': { currentBank: 'Deutsche Bank', competitors: ['HSBC', 'JPMorgan', 'Citi'] },
  'reckitt benckiser group plc': { currentBank: 'HSBC', competitors: ['Barclays', 'Citi', 'BNP Paribas'] },
  'j sainsbury\'s plc': { currentBank: 'NatWest', competitors: ['Lloyds', 'Barclays', 'HSBC'] },
  'burberry group plc': { currentBank: 'JPMorgan', competitors: ['HSBC', 'Barclays', 'Goldman Sachs'] },
  'vodafone group plc': { currentBank: 'HSBC', competitors: ['Barclays', 'JPMorgan', 'Citi'] },
  'sage group plc': { currentBank: 'Barclays', competitors: ['HSBC', 'Lloyds', 'NatWest'] },
  'halma plc': { currentBank: 'Lloyds', competitors: ['HSBC', 'Barclays'] },
  'hsbc holdings plc': { currentBank: 'Self', competitors: ['Barclays', 'JPMorgan', 'Citi'] },
  'legal & general group plc': { currentBank: 'HSBC', competitors: ['NatWest', 'Barclays', 'JPMorgan'] },
  'aviva plc': { currentBank: 'NatWest', competitors: ['HSBC', 'Lloyds', 'Barclays'] },
  '3i group plc': { currentBank: 'Barclays', competitors: ['HSBC', 'JPMorgan', 'Goldman Sachs'] },
  'astrazeneca plc': { currentBank: 'JPMorgan', competitors: ['HSBC', 'Citi', 'Barclays'] },
  'gsk plc': { currentBank: 'Citi', competitors: ['HSBC', 'JPMorgan', 'Barclays'] },
  'smith+nephew plc': { currentBank: 'HSBC', competitors: ['Barclays', 'JPMorgan'] },
  'segro plc': { currentBank: 'NatWest', competitors: ['HSBC', 'Lloyds'] },
  'land securities group plc': { currentBank: 'Lloyds', competitors: ['NatWest', 'HSBC', 'Barclays'] },
  'tritax big box reit plc': { currentBank: 'NatWest', competitors: ['Lloyds', 'HSBC'] },
  'national grid plc': { currentBank: 'Barclays', competitors: ['HSBC', 'Lloyds', 'BNP Paribas'] },
  'severn trent plc': { currentBank: 'Lloyds', competitors: ['NatWest', 'HSBC'] },
  'sse plc': { currentBank: 'NatWest', competitors: ['Barclays', 'Lloyds', 'HSBC'] },
  'rio tinto plc': { currentBank: 'JPMorgan', competitors: ['HSBC', 'Citi', 'Barclays'] },
  'anglo american plc': { currentBank: 'HSBC', competitors: ['Citi', 'JPMorgan', 'Standard Chartered'] },
  'next plc': { currentBank: 'Barclays', competitors: ['NatWest', 'Lloyds', 'HSBC'] },
  'marks & spencer group plc': { currentBank: 'HSBC', competitors: ['NatWest', 'Barclays', 'Lloyds'] },
  'diageo plc': { currentBank: 'JPMorgan', competitors: ['HSBC', 'Barclays', 'Citi'] },
  'compass group plc': { currentBank: 'Barclays', competitors: ['HSBC', 'Lloyds'] },
  'relx plc': { currentBank: 'HSBC', competitors: ['Barclays', 'JPMorgan'] },
  'tesco plc': { currentBank: 'Barclays', competitors: ['NatWest', 'Lloyds', 'HSBC'] },
  'prudential public limited company': { currentBank: 'HSBC', competitors: ['JPMorgan', 'Citi', 'Goldman Sachs'] },
  'experian limited': { currentBank: 'Barclays', competitors: ['HSBC', 'JPMorgan'] },
}

function getBankInfo(companyName: string): { currentBank: string; competitors: string[] } {
  const key = (companyName ?? '').toLowerCase().trim()
  return BANK_MAP[key] ?? { currentBank: 'Unknown', competitors: ['N/A'] }
}

interface ProspectsSectionProps {
  prospectsData: any
  loading: boolean
  onCompanyClick: (company: any) => void
  portfolioCompanies: any[]
  activeClients?: any[]
}

// ── SVG Circular Progress Ring ──
function ProspectScoreRing({ score, size = 76, strokeWidth = 5 }: { score: number; size?: number; strokeWidth?: number }) {
  const radius = (size - strokeWidth) / 2
  const circumference = 2 * Math.PI * radius
  const offset = circumference - (Math.min(score, 100) / 100) * circumference
  const center = size / 2
  const color = score >= 80 ? '#10b981' : score >= 60 ? '#3b82f6' : score >= 40 ? '#f59e0b' : '#ef4444'
  const bgColor = score >= 80 ? '#d1fae5' : score >= 60 ? '#dbeafe' : score >= 40 ? '#fef3c7' : '#fee2e2'

  return (
    <div className="relative flex-shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        <circle cx={center} cy={center} r={radius} fill="none" stroke={bgColor} strokeWidth={strokeWidth} className="dark:opacity-30" />
        <circle
          cx={center} cy={center} r={radius} fill="none"
          stroke={color} strokeWidth={strokeWidth} strokeLinecap="round"
          strokeDasharray={circumference} strokeDashoffset={offset}
          transform={`rotate(-90 ${center} ${center})`}
          className="transition-all duration-700 ease-out"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="font-serif text-lg font-bold text-foreground leading-none">{score}</span>
        <span className="text-[8px] font-sans text-muted-foreground uppercase tracking-wider">Score</span>
      </div>
    </div>
  )
}

// ── Dynamic prospect tags ──
function getProspectTags(c: any): { label: string; color: string }[] {
  const tags: { label: string; color: string }[] = []
  const gap = c?.cross_sell_gap_gbp_m ?? 0
  const productsNotHeld = Array.isArray(c?.products_not_held) ? c.products_not_held.length : 0
  const bankShare = c?.bank_share_est_pct ?? 0
  const signalType = (c?.signal_type ?? '').toLowerCase()
  const topConf = Array.isArray(c?.top_opportunities) && c.top_opportunities.length > 0 ? (c.top_opportunities[0]?.confidence_pct ?? 0) : 0

  if (gap >= 3.0) tags.push({ label: 'High Gap', color: 'bg-emerald-100 text-emerald-700 border-emerald-200 dark:bg-emerald-900/30 dark:text-emerald-400 dark:border-emerald-800' })
  if (productsNotHeld >= 4) tags.push({ label: 'Multi-product fit', color: 'bg-blue-100 text-blue-700 border-blue-200 dark:bg-blue-900/30 dark:text-blue-400 dark:border-blue-800' })
  else if (productsNotHeld >= 2) tags.push({ label: 'Growth ready', color: 'bg-sky-100 text-sky-700 border-sky-200 dark:bg-sky-900/30 dark:text-sky-400 dark:border-sky-800' })
  if (bankShare < 10) tags.push({ label: 'Untapped', color: 'bg-violet-100 text-violet-700 border-violet-200 dark:bg-violet-900/30 dark:text-violet-400 dark:border-violet-800' })
  if (signalType === 'opportunity') tags.push({ label: 'Opportunity', color: 'bg-amber-100 text-amber-700 border-amber-200 dark:bg-amber-900/30 dark:text-amber-400 dark:border-amber-800' })
  if (topConf >= 80) tags.push({ label: 'High confidence', color: 'bg-emerald-100 text-emerald-700 border-emerald-200 dark:bg-emerald-900/30 dark:text-emerald-400 dark:border-emerald-800' })

  return tags.slice(0, 3)
}

// ── Compute prospect score from data fields ──
function computeProspectScore(c: any): number {
  let score = 50
  const gap = c?.cross_sell_gap_gbp_m ?? 0
  const wallet = c?.wallet_estimate_gbp_m ?? 0
  const bankShare = c?.bank_share_est_pct ?? 0
  const productsNotHeld = Array.isArray(c?.products_not_held) ? c.products_not_held.length : 0
  const topConf = Array.isArray(c?.top_opportunities) && c.top_opportunities.length > 0 ? (c.top_opportunities[0]?.confidence_pct ?? 0) : 0
  const signalType = (c?.signal_type ?? '').toLowerCase()
  const strategic = (c?.strategic_importance ?? '').toLowerCase()

  if (gap >= 5) score += 15; else if (gap >= 3) score += 10; else if (gap >= 1) score += 5
  if (productsNotHeld >= 5) score += 10; else if (productsNotHeld >= 3) score += 6; else if (productsNotHeld >= 1) score += 3
  if (bankShare < 10) score += 8; else if (bankShare < 20) score += 4
  if (topConf >= 80) score += 8; else if (topConf >= 60) score += 4
  if (signalType === 'opportunity') score += 5
  if (strategic.includes('very high')) score += 5; else if (strategic.includes('high')) score += 3
  if (wallet >= 20) score += 4; else if (wallet >= 10) score += 2

  return Math.min(Math.max(score, 10), 99)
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
  const [modalState, setModalState] = useState<AgentModalState>(INITIAL_MODAL_STATE)

  const companies = Array.isArray(portfolioCompanies) ? portfolioCompanies : []
  const sortedCompanies = useMemo(() => [...companies].sort((a, b) => (b?.cross_sell_gap_gbp_m ?? 0) - (a?.cross_sell_gap_gbp_m ?? 0)), [companies])

  const aiData = deepData ?? prospectsData
  const aiProspects = Array.isArray(aiData?.prospects) ? aiData.prospects : (Array.isArray(aiData) ? aiData : [])
  const sectorGaps = Array.isArray(aiData?.sector_gaps) ? aiData.sector_gaps : []

  const aiInsightsMap: Record<string, any> = {}
  aiProspects.forEach((p: any) => {
    if (p?.company_name) aiInsightsMap[p.company_name.toLowerCase().trim()] = p
  })

  const allSectors = useMemo(() => Array.from(new Set(companies.map((c: any) => c?.sector).filter(Boolean))) as string[], [companies])
  const allSignalTypes = useMemo(() => Array.from(new Set(companies.map((c: any) => c?.signal_type).filter(Boolean))) as string[], [companies])

  const opportunityCompanies = sortedCompanies.filter(c => c?.signal_type === 'opportunity')
  const totalCrossSellGap = companies.reduce((sum: number, c: any) => sum + (c?.cross_sell_gap_gbp_m ?? 0), 0)
  const totalWalletEstimate = companies.reduce((sum: number, c: any) => sum + (c?.wallet_estimate_gbp_m ?? 0), 0)

  const filtered = useMemo(() => sortedCompanies.filter((c: any) => {
    const matchesSearch = !search || (c?.name ?? '').toLowerCase().includes(search.toLowerCase()) || (c?.sector ?? '').toLowerCase().includes(search.toLowerCase()) || (c?.ticker ?? '').toLowerCase().includes(search.toLowerCase()) || (c?.sub_sector ?? '').toLowerCase().includes(search.toLowerCase())
    const matchesSector = sectorFilter === 'all' || (c?.sector ?? '').toLowerCase() === sectorFilter.toLowerCase()
    const matchesSignal = signalFilter === 'all' || (c?.signal_type ?? '') === signalFilter
    let matchesConf = confFilter === 'all'
    if (!matchesConf) {
      const topOpp = Array.isArray(c?.top_opportunities) && c.top_opportunities.length > 0 ? c.top_opportunities[0] : null
      const conf = topOpp?.confidence_pct ?? 0
      if (confFilter === 'high') matchesConf = conf >= 80
      else if (confFilter === 'medium') matchesConf = conf >= 60 && conf < 80
      else if (confFilter === 'low') matchesConf = conf < 60
    }
    return matchesSearch && matchesSector && matchesConf && matchesSignal
  }), [sortedCompanies, search, sectorFilter, signalFilter, confFilter])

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
    setModalState({ open: true, companyName: company.name, actionType, loading: true, result: null })
    const prompts: Record<string, string> = {
      prepare_report: `Generate a concise prospect report for "${company.name}" (${company.sector} sector, ${company.sub_sector}). Include: company overview, current banking products (${(company.existing_products_likely || []).join(', ')}), products NOT held (${(company.products_not_held || []).join(', ')}), top opportunities with confidence scores, estimated wallet size (\u00A3${company.wallet_estimate_gbp_m}M), cross-sell gap (\u00A3${company.cross_sell_gap_gbp_m}M), key risks, and recommended approach for initial outreach.`,
      identify_contacts: `Identify and suggest the key contacts to approach at "${company.name}" for banking relationship development. Current known contacts: ${JSON.stringify(company.key_contacts || [])}. The company is in ${company.sector} (${company.sub_sector}). Suggest additional roles to target (e.g., Group Treasurer, Head of Treasury, CFO team), how to approach them, and what topics to lead with based on their banking needs: ${(company.banking_needs || []).join(', ')}.`,
      schedule_meeting: `Create a meeting preparation brief for an initial/follow-up meeting with "${company.name}". Include: meeting agenda (3-4 topics), talking points based on their top opportunities (${JSON.stringify(company.top_opportunities?.map((o: any) => o.opportunity) || [])}), key metrics to reference (Revenue: \u00A3${company.annual_revenue_gbp_bn}B, Wallet: \u00A3${company.wallet_estimate_gbp_m}M, Cross-sell gap: \u00A3${company.cross_sell_gap_gbp_m}M), questions to ask, and follow-up action items to prepare.`,
      draft_outreach: `Draft a professional outreach email to "${company.name}" for banking relationship development. The company is in ${company.sector} (${company.sub_sector}). Their strategic importance is ${company.strategic_importance}. Reference their key banking needs: ${(company.banking_needs || []).join(', ')}. Products we could offer that they don't currently hold: ${(company.products_not_held || []).join(', ')}. Top opportunity: ${company.top_opportunities?.[0]?.opportunity || 'General relationship'}. Keep tone professional and consultative. Include subject line.`,
    }
    try {
      const result = await callAIAgent(prompts[actionType] || '', PROSPECT_AGENT_ID)
      const rawResult = result?.response?.result
      let text: string
      if (typeof rawResult === 'string') text = rawResult
      else if (rawResult && typeof rawResult === 'object') text = JSON.stringify(rawResult)
      else text = result?.response?.message ?? 'No response received.'
      setModalState(prev => ({ ...prev, loading: false, result: text }))
    } catch {
      setModalState(prev => ({ ...prev, loading: false, result: 'Error generating content. Please try again.' }))
    }
  }

  const closeModal = () => setModalState(INITIAL_MODAL_STATE)

  if (loading) return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-4">
        {Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-64 w-full rounded-xl" />)}
      </div>
    </div>
  )

  return (
    <div className="space-y-6">
      {/* Agentic Insight Banner */}
      <div className="flex items-center gap-2 px-3 py-2.5 rounded-lg bg-accent/5 border border-accent/15 mb-4">
        <span className="w-1.5 h-1.5 rounded-full bg-accent animate-pulse flex-shrink-0" />
        <span className="text-[11px] font-sans text-foreground">
          <span className="font-medium text-accent">AI Prospect Agent</span>
          {' '}monitoring {companies.length} prospects across {allSectors.length} sectors --
          <span className="font-mono font-medium text-emerald-600 dark:text-emerald-400">{'\u00A3'}{totalCrossSellGap.toFixed(0)}M</span>
          {' '}total growth opportunity
        </span>
      </div>

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-serif text-base font-medium">Prospect & Growth Pipeline</h2>
          <p className="text-sm font-sans text-muted-foreground">{deepLoading ? 'Analyzing knowledge base for deep insights...' : `${filtered.length} companies sorted by wallet growth opportunity`}</p>
        </div>
        <Button onClick={handleDeepAnalysis} disabled={deepLoading} variant="outline" className="font-sans text-sm border-accent text-accent hover:bg-accent/10">
          {deepLoading ? <><RiLoader4Line className="w-4 h-4 mr-2 animate-spin" />Analyzing...</> : <><RiRefreshLine className="w-4 h-4 mr-2" />Deep Analysis</>}
        </Button>
      </div>

      {/* AI Sector Gaps (from deep analysis) - shown first */}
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
            <span className="text-xs font-sans text-muted-foreground uppercase tracking-wide">Total Wallet Growth Gap</span>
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

      {/* ── Prospect Cards Grid (3-column) ── */}
      <div>
        {filtered.length === 0 && (
          <div className="text-center py-12">
            <RiUserSearchLine className="w-12 h-12 text-muted-foreground mx-auto mb-3" />
            <p className="text-sm text-muted-foreground font-sans">No prospects found matching filters. Try adjusting filters.</p>
          </div>
        )}
        <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtered.map((c: any, i: number) => {
            const isExpanded = expanded[i] ?? false
            const topOpp = Array.isArray(c?.top_opportunities) && c.top_opportunities.length > 0 ? c.top_opportunities[0] : null
            const productsNotHeld = Array.isArray(c?.products_not_held) ? c.products_not_held : []
            const existingProducts = Array.isArray(c?.existing_products_likely) ? c.existing_products_likely : []
            const bankingNeeds = Array.isArray(c?.banking_needs) ? c.banking_needs : []
            const aiInsight = aiInsightsMap[(c?.name ?? '').toLowerCase().trim()] ?? null
            const prospectScore = computeProspectScore(c)
            const tags = getProspectTags(c)
            const bankInfo = getBankInfo(c?.name ?? '')
            const growthPotential = c?.wallet_estimate_gbp_m && c?.cross_sell_gap_gbp_m
              ? Math.round((c.cross_sell_gap_gbp_m / c.wallet_estimate_gbp_m) * 100)
              : 0

            return (
              <Card key={c?.id ?? i} className="bg-card border-border hover:border-accent/40 hover:shadow-lg transition-all duration-200 group flex flex-col">
                <CardContent className="p-4 flex flex-col flex-1">
                  {/* ── Header: Score Ring + Company Info ── */}
                  <div className="flex items-start gap-3 mb-3">
                    <ProspectScoreRing score={prospectScore} />
                    <div className="min-w-0 flex-1">
                      <h3
                        className="font-serif text-base font-semibold text-foreground group-hover:text-accent transition-colors truncate cursor-pointer"
                        onClick={() => setExpanded(prev => ({ ...prev, [i]: !prev[i] }))}
                      >
                        {c?.name ?? 'Unknown'}
                      </h3>
                      <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
                        {c?.ticker && <span className="text-[10px] font-mono text-muted-foreground">{c.ticker}</span>}
                        <Badge variant="outline" className="text-[10px] font-sans py-0 h-4">{c?.sector ?? '--'}</Badge>
                        {c?.sub_sector && <span className="text-[10px] font-sans text-muted-foreground">{c.sub_sector}</span>}
                      </div>
                      {/* Tags */}
                      {tags.length > 0 && (
                        <div className="flex flex-wrap gap-1 mt-1.5">
                          {tags.map((tag, j) => (
                            <span key={j} className={`inline-flex items-center px-1.5 py-0 rounded-full text-[9px] font-sans font-medium border ${tag.color}`}>{tag.label}</span>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* ── Key Metrics Row ── */}
                  <div className="grid grid-cols-3 gap-2 mb-3">
                    <div className="p-2 rounded-md bg-secondary/30 border border-border/50 text-center">
                      <span className="text-[9px] font-sans text-muted-foreground uppercase tracking-wide block">Wallet</span>
                      <p className="text-sm font-mono font-medium text-foreground mt-0.5">{c?.wallet_estimate_gbp_m ?? 0}M</p>
                    </div>
                    <div className="p-2 rounded-md bg-secondary/30 border border-border/50 text-center">
                      <span className="text-[9px] font-sans text-muted-foreground uppercase tracking-wide block">Gap</span>
                      <p className="text-sm font-mono font-medium text-accent mt-0.5">{c?.cross_sell_gap_gbp_m ?? 0}M</p>
                    </div>
                    <div className="p-2 rounded-md bg-secondary/30 border border-border/50 text-center">
                      <span className="text-[9px] font-sans text-muted-foreground uppercase tracking-wide block">Growth</span>
                      <p className={`text-sm font-mono font-medium mt-0.5 ${growthPotential >= 30 ? 'text-emerald-600 dark:text-emerald-400' : 'text-foreground'}`}>{growthPotential}%</p>
                    </div>
                  </div>

                  {/* ── Current Bank & Competitors ── */}
                  <div className="grid grid-cols-2 gap-2 mb-3">
                    <div className="p-2 rounded-md bg-blue-50 dark:bg-blue-900/15 border border-blue-200/50 dark:border-blue-800/30">
                      <div className="flex items-center gap-1 mb-0.5">
                        <RiBankLine className="w-3 h-3 text-blue-600 dark:text-blue-400" />
                        <span className="text-[9px] font-sans text-blue-600 dark:text-blue-400 uppercase tracking-wide font-medium">Current Bank</span>
                      </div>
                      <p className="text-xs font-sans font-medium text-foreground">{bankInfo.currentBank}</p>
                    </div>
                    <div className="p-2 rounded-md bg-amber-50 dark:bg-amber-900/15 border border-amber-200/50 dark:border-amber-800/30">
                      <div className="flex items-center gap-1 mb-0.5">
                        <RiExchangeLine className="w-3 h-3 text-amber-600 dark:text-amber-400" />
                        <span className="text-[9px] font-sans text-amber-600 dark:text-amber-400 uppercase tracking-wide font-medium">Competitors</span>
                      </div>
                      <p className="text-[10px] font-sans text-foreground truncate">{bankInfo.competitors.slice(0, 3).join(', ')}</p>
                    </div>
                  </div>

                  {/* ── Credit & Bank Share Row ── */}
                  <div className="flex items-center gap-3 mb-3 text-xs font-sans">
                    <div className="flex items-center gap-1">
                      <RiShieldCheckLine className="w-3 h-3 text-muted-foreground" />
                      <span className="text-muted-foreground">S&P:</span>
                      <span className="font-mono font-medium text-foreground">{c?.sp_rating ?? 'NR'}</span>
                    </div>
                    <span className={`text-xs font-medium ${(c?.rating_outlook ?? '').toLowerCase() === 'negative' ? 'text-red-600 dark:text-red-400' : (c?.rating_outlook ?? '').toLowerCase() === 'positive' ? 'text-emerald-600 dark:text-emerald-400' : 'text-muted-foreground'}`}>{c?.rating_outlook ?? ''}</span>
                    <div className="flex items-center gap-1 ml-auto">
                      <RiPercentLine className="w-3 h-3 text-muted-foreground" />
                      <span className="text-muted-foreground">Share:</span>
                      <span className="font-mono font-medium text-foreground">{c?.bank_share_est_pct ?? 0}%</span>
                    </div>
                  </div>

                  {/* ── AI Insight (from deep analysis) ── */}
                  {aiInsight && (
                    <div className="mb-3 p-2.5 rounded-md bg-accent/5 border border-accent/20">
                      <div className="flex items-center gap-1.5 mb-1">
                        <RiSparklingLine className="w-3 h-3 text-accent" />
                        <span className="text-[9px] font-sans text-accent uppercase tracking-wide font-medium">AI Insight</span>
                      </div>
                      {aiInsight?.rationale && <p className="text-xs font-sans text-foreground line-clamp-2">{aiInsight.rationale}</p>}
                      {aiInsight?.suggested_approach && <p className="text-[10px] font-sans text-accent mt-1 line-clamp-1">Approach: {aiInsight.suggested_approach}</p>}
                    </div>
                  )}

                  {/* ── Top Opportunity ── */}
                  {topOpp && (
                    <div className="mb-3 p-2.5 rounded-md bg-secondary/20 border border-border">
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-[9px] font-sans text-muted-foreground uppercase tracking-wide">Top Opportunity</span>
                        <span className="text-xs font-mono text-accent">{topOpp?.revenue_potential_gbp ?? ''}</span>
                      </div>
                      <p className="text-xs font-sans font-medium text-foreground line-clamp-1">{topOpp?.opportunity ?? '--'}</p>
                      <div className="mt-1.5">
                        <ConfidenceBar pct={topOpp?.confidence_pct ?? 0} />
                      </div>
                    </div>
                  )}

                  {/* ── Cross-sell targets (compact) ── */}
                  {productsNotHeld.length > 0 && (
                    <div className="mb-3">
                      <span className="text-[9px] font-sans text-muted-foreground uppercase tracking-wide">Opportunity Targets ({productsNotHeld.length})</span>
                      <div className="flex flex-wrap gap-1 mt-1">
                        {productsNotHeld.slice(0, 3).map((p: string, j: number) => (
                          <span key={j} className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-sans bg-orange-100 text-orange-700 border border-orange-200 dark:bg-orange-900/30 dark:text-orange-400 dark:border-orange-800">{p}</span>
                        ))}
                        {productsNotHeld.length > 3 && <span className="text-[10px] font-sans text-muted-foreground">+{productsNotHeld.length - 3}</span>}
                      </div>
                    </div>
                  )}

                  {/* ── Action Buttons (compact) ── */}
                  <div className="flex items-center gap-1.5 flex-wrap mt-auto pt-2 border-t border-border/50">
                    <button
                      onClick={() => onCompanyClick({ company_name: c?.name, sector: c?.sector, segment: c?.sub_sector })}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[10px] font-sans bg-accent/10 text-accent hover:bg-accent/20 transition-colors border border-accent/20"
                    >
                      <RiBuilding2Line className="w-3 h-3" />View 360
                    </button>
                    <button
                      onClick={() => runAgentAction(c, 'prepare_report')}
                      disabled={modalState.loading}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[10px] font-sans bg-blue-50 text-blue-600 hover:bg-blue-100 dark:bg-blue-900/20 dark:text-blue-400 dark:hover:bg-blue-900/30 transition-colors border border-blue-200 dark:border-blue-800 disabled:opacity-50"
                    >
                      <RiFileTextLine className="w-3 h-3" />Report
                    </button>
                    <button
                      onClick={() => runAgentAction(c, 'draft_outreach')}
                      disabled={modalState.loading}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[10px] font-sans bg-amber-50 text-amber-600 hover:bg-amber-100 dark:bg-amber-900/20 dark:text-amber-400 dark:hover:bg-amber-900/30 transition-colors border border-amber-200 dark:border-amber-800 disabled:opacity-50"
                    >
                      <RiMailLine className="w-3 h-3" />Outreach
                    </button>
                    <button
                      className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[10px] font-sans text-muted-foreground hover:text-foreground hover:bg-secondary/50 transition-colors ml-auto"
                      onClick={() => setExpanded(prev => ({ ...prev, [i]: !prev[i] }))}
                    >
                      {isExpanded ? <><RiArrowUpSLine className="w-3 h-3" />Less</> : <><RiArrowDownSLine className="w-3 h-3" />More</>}
                    </button>
                  </div>

                  {/* ── Expanded Details ── */}
                  {isExpanded && (
                    <div className="mt-3 pt-3 border-t border-border space-y-3">
                      {/* RM Notes */}
                      {c?.rm_notes && (
                        <div>
                          <span className="text-[9px] font-sans text-muted-foreground uppercase tracking-wide">RM Notes</span>
                          <p className="text-xs font-sans text-foreground mt-1">{c.rm_notes}</p>
                        </div>
                      )}

                      {/* Existing Products */}
                      {existingProducts.length > 0 && (
                        <div>
                          <span className="text-[9px] font-sans text-muted-foreground uppercase tracking-wide">Current Products ({existingProducts.length})</span>
                          <div className="flex flex-wrap gap-1 mt-1">
                            {existingProducts.map((p: string, j: number) => (
                              <span key={j} className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-sans bg-emerald-100 text-emerald-700 border border-emerald-200 dark:bg-emerald-900/30 dark:text-emerald-400 dark:border-emerald-800">{p}</span>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Banking Needs */}
                      {bankingNeeds.length > 0 && (
                        <div>
                          <span className="text-[9px] font-sans text-muted-foreground uppercase tracking-wide">Banking Needs</span>
                          <div className="mt-1 space-y-0.5">
                            {bankingNeeds.map((need: string, j: number) => (
                              <div key={j} className="flex items-start gap-1.5">
                                <RiArrowRightSLine className="w-3 h-3 text-accent flex-shrink-0 mt-0.5" />
                                <span className="text-xs font-sans text-foreground">{need}</span>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* All Top Opportunities */}
                      {Array.isArray(c?.top_opportunities) && c.top_opportunities.length > 1 && (
                        <div>
                          <span className="text-[9px] font-sans text-muted-foreground uppercase tracking-wide">All Opportunities ({c.top_opportunities.length})</span>
                          <div className="mt-1.5 space-y-1.5">
                            {c.top_opportunities.map((opp: any, j: number) => (
                              <div key={j} className="p-2 rounded-md bg-secondary/20 border border-border">
                                <div className="flex items-start justify-between">
                                  <span className="text-xs font-sans font-medium text-foreground">{opp?.opportunity ?? '--'}</span>
                                  <span className="text-[10px] font-mono text-accent flex-shrink-0 ml-2">{opp?.revenue_potential_gbp ?? '--'}</span>
                                </div>
                                {opp?.rationale && <p className="text-[10px] font-sans text-muted-foreground mt-0.5">{opp.rationale}</p>}
                                <div className="mt-1">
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
                          <span className="text-[9px] font-sans text-muted-foreground uppercase tracking-wide flex items-center gap-1"><RiTeamLine className="w-3 h-3" />Key Contacts</span>
                          <div className="mt-1 space-y-0.5">
                            {c.key_contacts.map((contact: any, j: number) => (
                              <div key={j} className="text-xs font-sans">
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
                          <span className="text-[9px] font-sans text-muted-foreground uppercase tracking-wide flex items-center gap-1"><RiAlertLine className="w-3 h-3 text-red-500" />Risks</span>
                          <div className="mt-1 space-y-0.5">
                            {c.risks.map((risk: string, j: number) => (
                              <div key={j} className="flex items-start gap-1.5">
                                <span className="w-1 h-1 rounded-full bg-red-400 flex-shrink-0 mt-1.5" />
                                <span className="text-xs font-sans text-foreground">{risk}</span>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Financial Snapshot */}
                      <div className="grid grid-cols-2 gap-2">
                        <div className="p-2 rounded-md bg-secondary/20 border border-border">
                          <span className="text-[9px] font-sans text-muted-foreground uppercase tracking-wide block">Revenue</span>
                          <p className="text-xs font-mono text-foreground mt-0.5">{c?.annual_revenue_gbp_bn ?? '--'}B</p>
                        </div>
                        <div className="p-2 rounded-md bg-secondary/20 border border-border">
                          <span className="text-[9px] font-sans text-muted-foreground uppercase tracking-wide block">Market Cap</span>
                          <p className="text-xs font-mono text-foreground mt-0.5">{c?.market_cap_gbp_bn ?? '--'}B</p>
                        </div>
                      </div>

                      {/* Extra action buttons */}
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <button
                          onClick={() => runAgentAction(c, 'identify_contacts')}
                          disabled={modalState.loading}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[10px] font-sans bg-violet-50 text-violet-600 hover:bg-violet-100 dark:bg-violet-900/20 dark:text-violet-400 dark:hover:bg-violet-900/30 transition-colors border border-violet-200 dark:border-violet-800 disabled:opacity-50"
                        >
                          <RiContactsLine className="w-3 h-3" />Identify Contacts
                        </button>
                        <button
                          onClick={() => runAgentAction(c, 'schedule_meeting')}
                          disabled={modalState.loading}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[10px] font-sans bg-emerald-50 text-emerald-600 hover:bg-emerald-100 dark:bg-emerald-900/20 dark:text-emerald-400 dark:hover:bg-emerald-900/30 transition-colors border border-emerald-200 dark:border-emerald-800 disabled:opacity-50"
                        >
                          <RiCalendarLine className="w-3 h-3" />Schedule Meeting
                        </button>
                      </div>

                      {/* AI ownership details */}
                      {aiInsight?.ownership_summary && (
                        <div>
                          <span className="text-[9px] font-sans text-muted-foreground uppercase tracking-wide">AI: Ownership Summary</span>
                          <p className="text-xs font-sans text-foreground mt-1">{aiInsight.ownership_summary}</p>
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

      {/* Agent Result Modal */}
      <AgentResultModal state={modalState} onClose={closeModal} />
    </div>
  )
}
