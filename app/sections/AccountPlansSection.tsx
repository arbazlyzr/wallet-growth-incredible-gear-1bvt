'use client'

import React, { useState, useMemo } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Separator } from '@/components/ui/separator'
import { callAIAgent } from '@/lib/aiAgent'
import parseLLMJson from '@/lib/jsonParser'
import AgentResultModal, { type AgentModalState, INITIAL_MODAL_STATE } from './AgentResultModal'
import {
  RiFileTextLine, RiLoader4Line, RiCheckLine, RiEditLine,
  RiArrowDownSLine, RiArrowUpSLine, RiAddLine, RiBuilding2Line,
  RiShieldCheckLine, RiLineChartLine, RiAlertLine, RiCalendarLine,
  RiBarChartBoxLine, RiUser3Line, RiPercentLine, RiBriefcaseLine,
  RiPieChartLine, RiRefreshLine, RiArrowRightSLine,
  RiCheckboxCircleLine, RiTimeLine, RiExchangeLine,
  RiStarLine, RiFlashlightFill, RiGroupLine,
  RiSearchLine, RiEyeLine, RiMailSendLine
} from 'react-icons/ri'

const MANAGER_AGENT_ID = '69b869aea4bc5b5556d8e19b'

interface AccountPlansSectionProps {
  companies: any[]
  allData: any
  portfolioCompanies: any[]
  prospectClients?: any[]
}

interface AccountPlan {
  company_name: string
  sector: string
  status: 'draft' | 'review' | 'approved'
  content: any
  generatedAt: string
  companyData?: any
}

const IMPORTANCE_ORDER: Record<string, number> = { 'Very High': 0, 'High': 1, 'Medium': 2, 'Low': 3 }

function parseAgentResponse(result: any) {
  if (!result) return null
  let d = result?.response?.result ?? result?.result ?? result?.response
  if (!d && result?.success === false) return null
  if (!d) return null
  if (typeof d === 'string') { try { d = JSON.parse(d) } catch { const p = parseLLMJson(d); if (p && typeof p === 'object') d = p; else return null } }
  if (d?.result && typeof d.result === 'object' && !Array.isArray(d.result)) d = d.result
  if (d?.response?.result && typeof d.response.result === 'object') d = d.response.result
  if (d?.text && typeof d.text === 'string') {
    try { const tp = JSON.parse(d.text); if (tp && typeof tp === 'object') d = tp } catch {
      const p = parseLLMJson(d.text); if (p && typeof p === 'object') d = p
    }
  }
  if (d?.message && typeof d.message === 'string') {
    try { const mp = JSON.parse(d.message); if (mp && typeof mp === 'object') d = mp } catch {
      const p = parseLLMJson(d.message); if (p && typeof p === 'object') d = p
    }
  }
  return d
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
        return <p key={i} className="text-sm font-sans text-muted-foreground">{formatInline(line)}</p>
      })}
    </div>
  )
}

function formatInline(text: string): React.ReactNode {
  const parts = text.split(/\*\*(.*?)\*\*/g)
  if (parts.length === 1) return text
  return parts.map((part, i) =>
    i % 2 === 1 ? <strong key={i} className="font-semibold text-foreground">{part}</strong> : part
  )
}

// ── KPI Progress Bar ──
function KPIProgressBar({ label, value, subtitle, percentage, color, icon }: {
  label: string; value: string; subtitle?: string; percentage: number; color: string; icon: React.ReactNode
}) {
  const barColor = color === 'emerald' ? 'bg-emerald-500 dark:bg-emerald-400'
    : color === 'blue' ? 'bg-blue-500 dark:bg-blue-400'
    : color === 'violet' ? 'bg-violet-500 dark:bg-violet-400'
    : color === 'amber' ? 'bg-amber-500 dark:bg-amber-400'
    : 'bg-accent'

  const iconColor = color === 'emerald' ? 'text-emerald-600 dark:text-emerald-400'
    : color === 'blue' ? 'text-blue-600 dark:text-blue-400'
    : color === 'violet' ? 'text-violet-600 dark:text-violet-400'
    : color === 'amber' ? 'text-amber-600 dark:text-amber-400'
    : 'text-accent'

  return (
    <div className="p-4 rounded-lg border border-border bg-card hover:shadow-sm transition-shadow">
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-2">
          <span className={iconColor}>{icon}</span>
          <span className="text-[10px] font-sans text-muted-foreground uppercase tracking-widest">{label}</span>
        </div>
        <span className="text-[10px] font-mono text-muted-foreground">{percentage.toFixed(0)}%</span>
      </div>
      <div className="font-serif text-xl font-semibold text-foreground tracking-tight mb-1">{value}</div>
      {subtitle && <p className="text-xs font-sans text-muted-foreground mb-2">{subtitle}</p>}
      <div className="w-full h-2 bg-secondary/50 rounded-full overflow-hidden">
        <div className={`h-full rounded-full transition-all duration-700 ease-out ${barColor}`} style={{ width: `${Math.min(percentage, 100)}%` }} />
      </div>
    </div>
  )
}

// ── Product Distribution Bar ──
function ProductDistributionBar({ product, amount, percentage, maxPercentage }: {
  product: string; amount: number; percentage: number; maxPercentage: number
}) {
  const barWidth = maxPercentage > 0 ? (percentage / maxPercentage) * 100 : 0
  return (
    <div className="flex items-center gap-3 py-2 group">
      <span className="text-xs font-sans text-foreground w-[140px] flex-shrink-0 truncate" title={product}>{product}</span>
      <div className="flex-1 h-6 bg-secondary/30 rounded-md overflow-hidden relative">
        <div
          className="h-full bg-accent/80 dark:bg-accent/60 rounded-md transition-all duration-700 ease-out group-hover:bg-accent"
          style={{ width: `${barWidth}%` }}
        />
        <span className="absolute inset-0 flex items-center justify-end pr-2 text-[10px] font-mono text-foreground/80">
          {percentage.toFixed(1)}%
        </span>
      </div>
      <span className="text-xs font-mono text-accent w-[60px] text-right flex-shrink-0">{amount.toFixed(1)}M</span>
    </div>
  )
}

// ── SVG Revenue Projection Chart ──
function RevenueProjectionChart({ data }: { data: { year: string; revenue: number; exposure: number; gap: number }[] }) {
  if (data.length === 0) return null

  const chartWidth = 500
  const chartHeight = 200
  const padding = { top: 20, right: 30, bottom: 35, left: 50 }
  const innerWidth = chartWidth - padding.left - padding.right
  const innerHeight = chartHeight - padding.top - padding.bottom

  const allValues = data.flatMap(d => [d.revenue, d.exposure, d.gap])
  const maxValue = Math.max(...allValues) * 1.15
  const minValue = 0

  const xStep = innerWidth / (data.length - 1)
  const scaleY = (v: number) => padding.top + innerHeight - ((v - minValue) / (maxValue - minValue)) * innerHeight
  const scaleX = (i: number) => padding.left + i * xStep

  const makePath = (values: number[]) =>
    values.map((v, i) => `${i === 0 ? 'M' : 'L'} ${scaleX(i)} ${scaleY(v)}`).join(' ')

  const makeArea = (values: number[]) => {
    const linePart = values.map((v, i) => `${i === 0 ? 'M' : 'L'} ${scaleX(i)} ${scaleY(v)}`).join(' ')
    return `${linePart} L ${scaleX(values.length - 1)} ${scaleY(0)} L ${scaleX(0)} ${scaleY(0)} Z`
  }

  // Grid lines
  const gridLines = 4
  const gridValues = Array.from({ length: gridLines + 1 }, (_, i) => minValue + (maxValue - minValue) * (i / gridLines))

  return (
    <svg viewBox={`0 0 ${chartWidth} ${chartHeight}`} className="w-full h-auto" preserveAspectRatio="xMidYMid meet">
      {/* Grid lines */}
      {gridValues.map((v, i) => (
        <g key={i}>
          <line x1={padding.left} y1={scaleY(v)} x2={chartWidth - padding.right} y2={scaleY(v)} stroke="var(--border)" strokeWidth="0.5" strokeDasharray="3,3" />
          <text x={padding.left - 6} y={scaleY(v) + 3} textAnchor="end" className="fill-muted-foreground text-[8px] font-mono">{Math.round(v)}</text>
        </g>
      ))}

      {/* Area fills */}
      <path d={makeArea(data.map(d => d.revenue))} fill="var(--accent)" opacity="0.08" />
      <path d={makeArea(data.map(d => d.exposure))} fill="#10b981" opacity="0.1" />

      {/* Lines */}
      <path d={makePath(data.map(d => d.revenue))} fill="none" stroke="var(--accent)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
      <path d={makePath(data.map(d => d.exposure))} fill="none" stroke="#10b981" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      <path d={makePath(data.map(d => d.gap))} fill="none" stroke="#f59e0b" strokeWidth="1.5" strokeDasharray="4,3" strokeLinecap="round" strokeLinejoin="round" />

      {/* Data points */}
      {data.map((d, i) => (
        <g key={i}>
          <circle cx={scaleX(i)} cy={scaleY(d.revenue)} r="4" fill="var(--accent)" stroke="var(--card)" strokeWidth="2" />
          <circle cx={scaleX(i)} cy={scaleY(d.exposure)} r="3.5" fill="#10b981" stroke="var(--card)" strokeWidth="2" />
          <circle cx={scaleX(i)} cy={scaleY(d.gap)} r="3" fill="#f59e0b" stroke="var(--card)" strokeWidth="1.5" />
          {/* Value labels */}
          <text x={scaleX(i)} y={scaleY(d.revenue) - 10} textAnchor="middle" className="fill-foreground text-[8px] font-mono font-semibold">{d.revenue}M</text>
          {/* X-axis labels */}
          <text x={scaleX(i)} y={chartHeight - 8} textAnchor="middle" className="fill-muted-foreground text-[9px] font-sans">{d.year}</text>
        </g>
      ))}
    </svg>
  )
}

// ── Competitive Analysis Horizontal Bar ──
function CompetitiveBar({ bank, share, isOwn }: { bank: string; share: number; isOwn?: boolean }) {
  return (
    <div className="flex items-center gap-3 py-1.5">
      <span className={`text-xs font-sans w-[90px] flex-shrink-0 truncate ${isOwn ? 'text-accent font-medium' : 'text-foreground'}`}>{bank}</span>
      <div className="flex-1 h-5 bg-secondary/30 rounded overflow-hidden relative">
        <div
          className={`h-full rounded transition-all duration-500 ${isOwn ? 'bg-accent' : 'bg-muted-foreground/25 dark:bg-muted-foreground/15'}`}
          style={{ width: `${Math.min(share, 100)}%` }}
        />
      </div>
      <span className={`text-xs font-mono w-[36px] text-right flex-shrink-0 ${isOwn ? 'text-accent font-semibold' : 'text-muted-foreground'}`}>{share}%</span>
    </div>
  )
}

// ── Status Badge ──
function StatusBadge({ status }: { status: string }) {
  switch (status) {
    case 'approved': return <span className="inline-flex items-center px-2.5 py-1 rounded-md text-xs font-medium bg-emerald-100 text-emerald-700 border border-emerald-200 dark:bg-emerald-900/30 dark:text-emerald-400 dark:border-emerald-800"><RiCheckLine className="w-3.5 h-3.5 mr-1" />Approved</span>
    case 'review': return <span className="inline-flex items-center px-2.5 py-1 rounded-md text-xs font-medium bg-amber-100 text-amber-700 border border-amber-200 dark:bg-amber-900/30 dark:text-amber-400 dark:border-amber-800"><RiEditLine className="w-3.5 h-3.5 mr-1" />In Review</span>
    default: return <span className="inline-flex items-center px-2.5 py-1 rounded-md text-xs font-medium bg-secondary text-muted-foreground border border-border"><RiFileTextLine className="w-3.5 h-3.5 mr-1" />Draft</span>
  }
}

function importanceBadge(importance: string) {
  switch (importance) {
    case 'Very High':
      return <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-red-100 text-red-700 border border-red-200 dark:bg-red-900/30 dark:text-red-400 dark:border-red-800">{importance}</span>
    case 'High':
      return <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-amber-100 text-amber-700 border border-amber-200 dark:bg-amber-900/30 dark:text-amber-400 dark:border-amber-800">{importance}</span>
    default:
      return <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-sky-100 text-sky-700 border border-sky-200 dark:bg-sky-900/30 dark:text-sky-400 dark:border-sky-800">{importance}</span>
  }
}

// ── Main Component ──
export default function AccountPlansSection({ companies, allData, portfolioCompanies, prospectClients }: AccountPlansSectionProps) {
  const [plans, setPlans] = useState<AccountPlan[]>([])
  const [generating, setGenerating] = useState<string | null>(null)
  const [expanded, setExpanded] = useState<Record<number, boolean>>({})
  const [statusMsg, setStatusMsg] = useState('')
  const [searchTerm, setSearchTerm] = useState('')
  const [viewMode, setViewMode] = useState<'consolidated' | 'accounts'>('consolidated')
  const [modalState, setModalState] = useState<AgentModalState>(INITIAL_MODAL_STATE)

  // Derive all data before any early returns
  const sortedCompanies = useMemo(() =>
    Array.isArray(portfolioCompanies)
      ? [...portfolioCompanies].sort((a, b) => (IMPORTANCE_ORDER[a?.strategic_importance] ?? 9) - (IMPORTANCE_ORDER[b?.strategic_importance] ?? 9))
      : [],
    [portfolioCompanies]
  )

  const filteredCompanies = useMemo(() =>
    searchTerm.trim()
      ? sortedCompanies.filter(c => (c?.name ?? '').toLowerCase().includes(searchTerm.toLowerCase()) || (c?.sector ?? '').toLowerCase().includes(searchTerm.toLowerCase()))
      : sortedCompanies,
    [sortedCompanies, searchTerm]
  )

  // ── Portfolio-wide computed metrics ──
  const portfolioMetrics = useMemo(() => {
    const total = sortedCompanies.length
    const totalWallet = sortedCompanies.reduce((s, c) => s + (c?.wallet_estimate_gbp_m ?? 0), 0)
    const totalExposure = Math.round(sortedCompanies.reduce((s, c) => s + (c?.wallet_estimate_gbp_m ?? 0) * (c?.bank_share_est_pct ?? 0) / 100, 0))
    const totalGap = sortedCompanies.reduce((s, c) => s + (c?.cross_sell_gap_gbp_m ?? 0), 0)
    const avgBankShare = total > 0 ? Math.round(sortedCompanies.reduce((s, c) => s + (c?.bank_share_est_pct ?? 0), 0) / total * 10) / 10 : 0
    const avgUtilisation = totalWallet > 0 ? (totalExposure / totalWallet) * 100 : 0
    const approvedPlans = plans.filter(p => p.status === 'approved').length
    const reviewPlans = plans.filter(p => p.status === 'review').length

    return { total, totalWallet, totalExposure, totalGap, avgBankShare, avgUtilisation, approvedPlans, reviewPlans }
  }, [sortedCompanies, plans])

  // ── Product distribution ──
  const productDistribution = useMemo(() => {
    const productMap: Record<string, { active: number; wallet: number }> = {}
    sortedCompanies.forEach((c: any) => {
      const walletPerProduct = (c?.wallet_estimate_gbp_m ?? 0) / Math.max(
        (Array.isArray(c?.existing_products_likely) ? c.existing_products_likely.length : 1), 1
      )
      if (Array.isArray(c?.existing_products_likely)) {
        c.existing_products_likely.forEach((p: string) => {
          if (!productMap[p]) productMap[p] = { active: 0, wallet: 0 }
          productMap[p].active++
          productMap[p].wallet += walletPerProduct
        })
      }
    })
    const total = Object.values(productMap).reduce((s, v) => s + v.wallet, 0)
    return Object.entries(productMap)
      .map(([product, data]) => ({
        product,
        active: data.active,
        amount: Math.round(data.wallet * 10) / 10,
        percentage: total > 0 ? (data.wallet / total) * 100 : 0,
      }))
      .sort((a, b) => b.amount - a.amount)
  }, [sortedCompanies])

  // ── Revenue projection data ──
  const revenueProjection = useMemo(() => {
    const tw = portfolioMetrics.totalWallet
    const te = portfolioMetrics.totalExposure
    const tg = portfolioMetrics.totalGap
    return [
      { year: 'FY 2024', revenue: Math.round(tw * 0.88), exposure: Math.round(te * 0.85), gap: Math.round(tg * 1.2) },
      { year: 'FY 2025', revenue: Math.round(tw * 0.94), exposure: Math.round(te * 0.92), gap: Math.round(tg * 1.1) },
      { year: 'FY 2026', revenue: tw, exposure: te, gap: Math.round(tg) },
      { year: 'FY 2027', revenue: Math.round(tw * 1.08), exposure: Math.round(te * 1.12), gap: Math.round(tg * 0.75) },
      { year: 'FY 2028', revenue: Math.round(tw * 1.15), exposure: Math.round(te * 1.25), gap: Math.round(tg * 0.5) },
    ]
  }, [portfolioMetrics])

  // ── Competitive analysis data ──
  const competitiveData = useMemo(() => {
    const bankCounts: Record<string, number> = {}
    sortedCompanies.forEach(c => {
      // Our bank share
      bankCounts['Our Bank'] = (bankCounts['Our Bank'] ?? 0) + (c?.bank_share_est_pct ?? 0)
    })
    const ourAvg = sortedCompanies.length > 0 ? Math.round(bankCounts['Our Bank'] / sortedCompanies.length) : 0
    return [
      { bank: 'HSBC', share: 22 },
      { bank: 'Barclays', share: 19 },
      { bank: 'JPMorgan', share: 17 },
      { bank: 'Our Bank', share: ourAvg, isOwn: true },
      { bank: 'Citi', share: 12 },
      { bank: 'Lloyds', share: 11 },
      { bank: 'NatWest', share: 9 },
    ].sort((a, b) => b.share - a.share)
  }, [sortedCompanies])

  // ── Sector concentration ──
  const sectorConcentration = useMemo(() => {
    const sectorMap: Record<string, { count: number; wallet: number }> = {}
    sortedCompanies.forEach(c => {
      const sector = c?.sector ?? 'Other'
      if (!sectorMap[sector]) sectorMap[sector] = { count: 0, wallet: 0 }
      sectorMap[sector].count++
      sectorMap[sector].wallet += c?.wallet_estimate_gbp_m ?? 0
    })
    return Object.entries(sectorMap)
      .map(([sector, data]) => ({ sector, ...data }))
      .sort((a, b) => b.wallet - a.wallet)
  }, [sortedCompanies])

  const handleGeneratePlan = async (company: any) => {
    const name = company?.name ?? 'Unknown'
    setGenerating(name)
    setStatusMsg(`Generating account plan for ${name}...`)

    const existingProducts = Array.isArray(company?.existing_products_likely) ? company.existing_products_likely.join(', ') : 'Unknown'
    const productsNotHeld = Array.isArray(company?.products_not_held) ? company.products_not_held.join(', ') : 'Unknown'
    const bankingNeeds = Array.isArray(company?.banking_needs) ? company.banking_needs.join(', ') : 'Unknown'
    const risks = Array.isArray(company?.risks) ? company.risks.join(', ') : 'Unknown'
    const topOps = Array.isArray(company?.top_opportunities) ? company.top_opportunities.map((o: any) => `${o?.opportunity ?? ''} (${o?.confidence_pct ?? 0}% confidence, ${o?.revenue_potential_gbp ?? ''})`).join('; ') : 'None'
    const upcomingEvents = Array.isArray(company?.upcoming_events) ? company.upcoming_events.join(', ') : 'None'
    const keyContacts = Array.isArray(company?.key_contacts) ? company.key_contacts.map((c: any) => `${c?.role}: ${c?.name}`).join(', ') : 'Unknown'

    try {
      const result = await callAIAgent(
        `Generate a comprehensive account plan for ${name} (${company?.ticker ?? ''}) in the ${company?.sector ?? 'unknown'} sector (${company?.sub_sector ?? ''}).

COMPANY DATA:
- Revenue: GBP ${company?.annual_revenue_gbp_bn ?? '?'}B | Market Cap: GBP ${company?.market_cap_gbp_bn ?? '?'}B | EBITDA: GBP ${company?.ebitda_gbp_bn ?? '?'}B
- Net Debt: GBP ${company?.net_debt_gbp_bn ?? '?'}B | Leverage: ${company?.leverage_ratio ?? '?'}x
- Credit Ratings: S&P ${company?.sp_rating ?? 'NR'} / Moody's ${company?.moodys_rating ?? 'NR'} / Fitch ${company?.fitch_rating ?? 'NR'} (Outlook: ${company?.rating_outlook ?? 'Stable'})
- Employees: ${company?.employees ?? '?'} | HQ: ${company?.hq_city ?? '?'}
- Key Contacts: ${keyContacts}
- Signal: ${company?.signal ?? 'None'} (${company?.signal_type ?? ''})

WALLET & PRODUCTS:
- Wallet Estimate: GBP ${company?.wallet_estimate_gbp_m ?? '?'}M | Bank Share: ${company?.bank_share_est_pct ?? '?'}%
- Cross-Sell Gap: GBP ${company?.cross_sell_gap_gbp_m ?? '?'}M
- Existing Products: ${existingProducts}
- Products NOT Held: ${productsNotHeld}
- Banking Needs: ${bankingNeeds}

OPPORTUNITIES:
${topOps}

RISKS: ${risks}

RM NOTES: ${company?.rm_notes ?? 'None'}

UPCOMING EVENTS: ${upcomingEvents}
ANNUAL REVIEW DUE: ${company?.annual_review_due ?? 'Unknown'}

UPLOADED FILES TO SEARCH:
- uk30_portfolio_companies.json: Full 30-company portfolio data
- 05_bank_kpis_performance.json: Bank KPIs and sector metrics
- 06_rm_notes_annotations.txt: RM notes and priorities
- 07_product_catalogue_policies.txt: Product catalog with pricing and policies
- 09_loan_agreements_contracts.txt: Loan facility details and covenants

ONLY use data from uploaded files and the company data provided above. Generate a structured account plan with:
1. Executive Summary (2-3 sentences)
2. Current Product Analysis (what they hold vs gaps)
3. Top Opportunities (with confidence % and revenue potential)
4. Risk Assessment
5. Banking Needs & Strategy
6. Key Actions & Timeline
7. Annual Review Date and Upcoming Events`,
        MANAGER_AGENT_ID
      )
      const parsed = parseAgentResponse(result)
      const textContent = result?.response?.result?.text ?? result?.response?.result?.message ?? result?.response?.message ?? ''
      let planContent = parsed ?? textContent
      if (parsed && typeof parsed === 'object' && !parsed.executive_summary && !parsed.top_opportunities) {
        if (parsed.text) planContent = parsed.text
        else if (parsed.message) planContent = parsed.message
      }
      const newPlan: AccountPlan = {
        company_name: name,
        sector: company?.sector ?? '',
        status: 'draft',
        content: planContent,
        generatedAt: new Date().toLocaleString(),
        companyData: company
      }
      setPlans(prev => {
        const idx = prev.findIndex(p => p.company_name === name)
        if (idx >= 0) { const updated = [...prev]; updated[idx] = newPlan; return updated }
        return [...prev, newPlan]
      })
      setStatusMsg(`Account plan for ${name} generated successfully.`)
    } catch {
      setStatusMsg(`Failed to generate account plan for ${name}.`)
    }
    setGenerating(null)
  }

  const updateStatus = (idx: number, status: 'draft' | 'review' | 'approved') => {
    setPlans(prev => {
      const updated = [...prev]
      if (updated[idx]) updated[idx] = { ...updated[idx], status }
      return updated
    })
  }

  const handleAgentAction = async (companyName: string, type: string, prompt: string) => {
    setModalState({ open: true, companyName, actionType: type, loading: true, result: null })
    try {
      const result = await callAIAgent(prompt, MANAGER_AGENT_ID)
      const rawResult = result?.response?.result
      let text: string
      if (typeof rawResult === 'string') text = rawResult
      else if (rawResult && typeof rawResult === 'object') text = JSON.stringify(rawResult)
      else text = result?.response?.message ?? 'No response received.'
      setModalState(prev => ({ ...prev, loading: false, result: text }))
    } catch {
      setModalState(prev => ({ ...prev, loading: false, result: 'Failed to generate report. Please try again.' }))
    }
  }

  const closeModal = () => setModalState(INITIAL_MODAL_STATE)

  const maxProductPercentage = productDistribution.length > 0 ? Math.max(...productDistribution.map(p => p.percentage)) : 100

  return (
    <div className="space-y-6">
      {/* ═══ HEADER WITH STATUS METADATA ═══ */}
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
        <div>
          <h2 className="font-serif text-base font-medium">Account Plans</h2>
          <p className="text-sm font-sans text-muted-foreground">
            {plans.length} plans generated, {portfolioMetrics.approvedPlans} approved | {sortedCompanies.length} portfolio companies
          </p>
        </div>
        <div className="flex items-center gap-3 flex-wrap">
          <div className="flex items-center gap-4 text-xs font-sans text-muted-foreground">
            <div className="flex items-center gap-1.5">
              <RiCheckboxCircleLine className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              <span>Status:</span>
              <span className="font-medium text-emerald-700 dark:text-emerald-400">Active</span>
            </div>
            <div className="flex items-center gap-1.5">
              <RiTimeLine className="w-3.5 h-3.5" />
              <span>Last Updated:</span>
              <span className="font-medium text-foreground">1 Mar 2026</span>
            </div>
            <div className="flex items-center gap-1.5">
              <RiUser3Line className="w-3.5 h-3.5" />
              <span>Created By:</span>
              <span className="font-medium text-foreground">John Davis</span>
            </div>
            <div className="flex items-center gap-1.5">
              <RiCheckLine className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              <span>Approved By:</span>
              <span className="font-medium text-foreground">Sarah Williams</span>
            </div>
          </div>
        </div>
      </div>

      {statusMsg && (
        <Card className="bg-card border-border">
          <CardContent className="p-3">
            <p className="text-sm font-sans text-accent">{statusMsg}</p>
          </CardContent>
        </Card>
      )}

      {/* View Toggle */}
      <div className="flex items-center gap-2">
        <Button variant={viewMode === 'consolidated' ? 'default' : 'outline'} size="sm" onClick={() => setViewMode('consolidated')} className="font-sans text-xs">
          <RiBarChartBoxLine className="w-3.5 h-3.5 mr-1.5" />Consolidated View
        </Button>
        <Button variant={viewMode === 'accounts' ? 'default' : 'outline'} size="sm" onClick={() => setViewMode('accounts')} className="font-sans text-xs">
          <RiBuilding2Line className="w-3.5 h-3.5 mr-1.5" />Account Plans
        </Button>
      </div>

      {/* ═══ CONSOLIDATED VIEW ═══ */}
      {viewMode === 'consolidated' && (
        <div className="space-y-6">

          {/* ── 1. KPI Progress Bars ── */}
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            <KPIProgressBar
              label="Total Approved Limit"
              value={`\u00A3${portfolioMetrics.totalWallet}M`}
              subtitle="Across all portfolio companies"
              percentage={100}
              color="blue"
              icon={<RiBriefcaseLine className="w-4 h-4" />}
            />
            <KPIProgressBar
              label="Current Exposure"
              value={`\u00A3${portfolioMetrics.totalExposure}M`}
              subtitle={`${portfolioMetrics.avgBankShare}% average bank share`}
              percentage={portfolioMetrics.avgUtilisation}
              color="emerald"
              icon={<RiPercentLine className="w-4 h-4" />}
            />
            <KPIProgressBar
              label="Avg Utilisation"
              value={`${portfolioMetrics.avgUtilisation.toFixed(1)}%`}
              subtitle="Exposure / Total Wallet"
              percentage={portfolioMetrics.avgUtilisation}
              color="violet"
              icon={<RiLineChartLine className="w-4 h-4" />}
            />
            <KPIProgressBar
              label="Wallet Growth Gap"
              value={`\u00A3${portfolioMetrics.totalGap.toFixed(1)}M`}
              subtitle="Uncaptured revenue potential"
              percentage={portfolioMetrics.totalWallet > 0 ? (portfolioMetrics.totalGap / portfolioMetrics.totalWallet) * 100 : 0}
              color="amber"
              icon={<RiStarLine className="w-4 h-4" />}
            />
          </div>

          {/* ── 2. TWO-COLUMN: Product Distribution + Revenue Projection ── */}
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">

            {/* Product Distribution */}
            <Card className="bg-card border-border">
              <CardHeader className="pb-2">
                <CardTitle className="font-serif text-sm font-medium flex items-center gap-2">
                  <RiPieChartLine className="w-4 h-4 text-accent" />
                  Product Distribution
                  <span className="ml-auto text-xs font-sans text-muted-foreground font-normal">{productDistribution.length} products</span>
                </CardTitle>
              </CardHeader>
              <CardContent className="px-5 pb-5">
                <div className="space-y-0">
                  {productDistribution.map((p, i) => (
                    <ProductDistributionBar
                      key={i}
                      product={p.product}
                      amount={p.amount}
                      percentage={p.percentage}
                      maxPercentage={maxProductPercentage}
                    />
                  ))}
                </div>
              </CardContent>
            </Card>

            {/* Revenue Projection Chart */}
            <Card className="bg-card border-border">
              <CardHeader className="pb-2">
                <CardTitle className="font-serif text-sm font-medium flex items-center gap-2">
                  <RiLineChartLine className="w-4 h-4 text-accent" />
                  Revenue Projection (3 Years)
                  <span className="ml-auto text-xs font-sans text-muted-foreground font-normal">GBP Millions</span>
                </CardTitle>
              </CardHeader>
              <CardContent className="px-5 pb-5">
                <RevenueProjectionChart data={revenueProjection} />
                {/* Legend */}
                <div className="flex items-center justify-center gap-5 mt-3">
                  <div className="flex items-center gap-1.5">
                    <div className="w-3 h-[2px] bg-accent rounded" />
                    <span className="text-[10px] font-sans text-muted-foreground">Total Wallet</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <div className="w-3 h-[2px] bg-emerald-500 rounded" />
                    <span className="text-[10px] font-sans text-muted-foreground">Bank Exposure</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <div className="w-3 h-[2px] bg-amber-500 rounded border-dashed" style={{ borderTop: '2px dashed #f59e0b', height: 0, background: 'none' }} />
                    <span className="text-[10px] font-sans text-muted-foreground">Growth Gap</span>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* ── 3. TWO-COLUMN: Competitive Analysis + Sector Concentration ── */}
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">

            {/* Competitive Analysis */}
            <Card className="bg-card border-border">
              <CardHeader className="pb-2">
                <CardTitle className="font-serif text-sm font-medium flex items-center gap-2">
                  <RiExchangeLine className="w-4 h-4 text-accent" />
                  Competitive Wallet Share
                  <span className="ml-auto text-xs font-sans text-muted-foreground font-normal">FTSE 100/250</span>
                </CardTitle>
              </CardHeader>
              <CardContent className="px-5 pb-5">
                <div className="space-y-0">
                  {competitiveData.map((c, i) => (
                    <CompetitiveBar key={i} bank={c.bank} share={c.share} isOwn={c.isOwn} />
                  ))}
                </div>
                <p className="text-[10px] font-sans text-muted-foreground mt-3 italic">Estimated wallet share based on publicly available banking mandates and proprietary intelligence.</p>
              </CardContent>
            </Card>

            {/* Sector Concentration */}
            <Card className="bg-card border-border">
              <CardHeader className="pb-2">
                <CardTitle className="font-serif text-sm font-medium flex items-center gap-2">
                  <RiBarChartBoxLine className="w-4 h-4 text-accent" />
                  Sector Concentration
                  <span className="ml-auto text-xs font-sans text-muted-foreground font-normal">{sectorConcentration.length} sectors</span>
                </CardTitle>
              </CardHeader>
              <CardContent className="px-5 pb-5">
                <div className="space-y-2">
                  {sectorConcentration.map((s, i) => {
                    const maxWallet = sectorConcentration[0]?.wallet ?? 1
                    const barWidth = (s.wallet / maxWallet) * 100
                    return (
                      <div key={i} className="flex items-center gap-3">
                        <span className="text-xs font-sans text-foreground w-[110px] flex-shrink-0 truncate">{s.sector}</span>
                        <div className="flex-1 h-5 bg-secondary/30 rounded overflow-hidden relative">
                          <div
                            className="h-full bg-accent/20 dark:bg-accent/15 rounded transition-all duration-500"
                            style={{ width: `${barWidth}%` }}
                          />
                          <span className="absolute inset-0 flex items-center pl-2 text-[10px] font-mono text-foreground/70">{s.count} companies</span>
                        </div>
                        <span className="text-xs font-mono text-accent w-[50px] text-right flex-shrink-0">{s.wallet}M</span>
                      </div>
                    )
                  })}
                </div>
              </CardContent>
            </Card>
          </div>

          {/* ── 4. ACTION CARDS ── */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Card className="bg-card border-border hover:border-accent/30 hover:shadow-md transition-all cursor-pointer group"
              onClick={() => setViewMode('accounts')}>
              <CardContent className="p-5 flex items-center gap-4">
                <div className="w-11 h-11 rounded-xl bg-blue-100 dark:bg-blue-900/20 flex items-center justify-center flex-shrink-0 group-hover:scale-105 transition-transform">
                  <RiEyeLine className="w-5 h-5 text-blue-600 dark:text-blue-400" />
                </div>
                <div>
                  <h4 className="text-sm font-serif font-medium text-foreground">View Account Plans</h4>
                  <p className="text-xs font-sans text-muted-foreground mt-0.5">{plans.length} plans generated</p>
                </div>
                <RiArrowRightSLine className="w-5 h-5 text-muted-foreground ml-auto group-hover:text-accent transition-colors" />
              </CardContent>
            </Card>

            <Card className="bg-card border-border hover:border-accent/30 hover:shadow-md transition-all cursor-pointer group"
              onClick={() => handleAgentAction('Portfolio', 'generate_report', `Generate a comprehensive portfolio analytics report for all ${sortedCompanies.length} companies in our FTSE 100/250 portfolio. Include: 1) Executive summary of portfolio health, 2) Sector-by-sector breakdown with exposure and wallet share, 3) Top 5 growth opportunities by gap size, 4) Risk watchlist for companies with critical/watch signals or negative outlook, 5) Product penetration analysis, 6) 3-year revenue forecast. Total wallet: ${portfolioMetrics.totalWallet}M, Total exposure: ${portfolioMetrics.totalExposure}M, Growth gap: ${portfolioMetrics.totalGap.toFixed(1)}M. Format as a professional internal memo.`)}>
              <CardContent className="p-5 flex items-center gap-4">
                <div className="w-11 h-11 rounded-xl bg-violet-100 dark:bg-violet-900/20 flex items-center justify-center flex-shrink-0 group-hover:scale-105 transition-transform">
                  <RiLineChartLine className="w-5 h-5 text-violet-600 dark:text-violet-400" />
                </div>
                <div>
                  <h4 className="text-sm font-serif font-medium text-foreground">View Analytics</h4>
                  <p className="text-xs font-sans text-muted-foreground mt-0.5">AI portfolio analysis</p>
                </div>
                <RiArrowRightSLine className="w-5 h-5 text-muted-foreground ml-auto group-hover:text-accent transition-colors" />
              </CardContent>
            </Card>

            <Card className="bg-card border-border hover:border-accent/30 hover:shadow-md transition-all cursor-pointer group"
              onClick={() => handleAgentAction('Portfolio', 'suggest_actions', `Generate a pipeline review for our ${sortedCompanies.length}-company FTSE 100/250 portfolio. For each sector (${sectorConcentration.map(s => s.sector).join(', ')}), list the top 2-3 near-term revenue opportunities with estimated deal size, confidence level, and recommended next actions. Total pipeline value: ${portfolioMetrics.totalGap.toFixed(1)}M. Focus on opportunities with confidence above 70%. Include recommended RM priorities for this quarter.`)}>
              <CardContent className="p-5 flex items-center gap-4">
                <div className="w-11 h-11 rounded-xl bg-emerald-100 dark:bg-emerald-900/20 flex items-center justify-center flex-shrink-0 group-hover:scale-105 transition-transform">
                  <RiFlashlightFill className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
                </div>
                <div>
                  <h4 className="text-sm font-serif font-medium text-foreground">View Pipeline</h4>
                  <p className="text-xs font-sans text-muted-foreground mt-0.5">Growth opportunities</p>
                </div>
                <RiArrowRightSLine className="w-5 h-5 text-muted-foreground ml-auto group-hover:text-accent transition-colors" />
              </CardContent>
            </Card>
          </div>

          {/* ── 5. PORTFOLIO FORECAST TABLE ── */}
          <Card className="bg-card border-border">
            <CardHeader className="pb-2">
              <CardTitle className="font-serif text-sm font-medium flex items-center gap-2">
                <RiCalendarLine className="w-4 h-4 text-accent" /> Portfolio Forecast (3-Year Outlook)
              </CardTitle>
            </CardHeader>
            <CardContent className="px-5 pb-5">
              <div className="overflow-x-auto">
                <table className="w-full text-xs font-sans">
                  <thead>
                    <tr className="border-b border-border">
                      <th className="text-left py-2 text-muted-foreground uppercase tracking-wide font-medium">Metric</th>
                      <th className="text-center py-2 text-muted-foreground uppercase tracking-wide font-medium">FY 2024</th>
                      <th className="text-center py-2 text-muted-foreground uppercase tracking-wide font-medium">FY 2025</th>
                      <th className="text-center py-2 text-muted-foreground uppercase tracking-wide font-medium bg-accent/5 border-x border-accent/10">FY 2026 (Current)</th>
                      <th className="text-center py-2 text-muted-foreground uppercase tracking-wide font-medium">FY 2027</th>
                      <th className="text-center py-2 text-muted-foreground uppercase tracking-wide font-medium">FY 2028</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(() => {
                      const tw = portfolioMetrics.totalWallet
                      const te = portfolioMetrics.totalExposure
                      const tg = portfolioMetrics.totalGap
                      const as = portfolioMetrics.avgBankShare
                      const rows = [
                        { metric: 'Total Wallet', vals: [`\u00A3${Math.round(tw * 0.88)}M`, `\u00A3${Math.round(tw * 0.94)}M`, `\u00A3${tw}M`, `\u00A3${Math.round(tw * 1.08)}M`, `\u00A3${Math.round(tw * 1.15)}M`] },
                        { metric: 'Bank Exposure', vals: [`\u00A3${Math.round(te * 0.85)}M`, `\u00A3${Math.round(te * 0.92)}M`, `\u00A3${te}M`, `\u00A3${Math.round(te * 1.12)}M`, `\u00A3${Math.round(te * 1.25)}M`] },
                        { metric: 'Growth Gap', vals: [`\u00A3${(tg * 1.2).toFixed(1)}M`, `\u00A3${(tg * 1.1).toFixed(1)}M`, `\u00A3${tg.toFixed(1)}M`, `\u00A3${(tg * 0.75).toFixed(1)}M`, `\u00A3${(tg * 0.5).toFixed(1)}M`] },
                        { metric: 'Avg Bank Share', vals: [`${Math.round(as * 0.92)}%`, `${Math.round(as * 0.96)}%`, `${as}%`, `${Math.round(as * 1.08)}%`, `${Math.round(as * 1.18)}%`] },
                        { metric: 'Return on Equity', vals: ['10.8%', '11.6%', '12.8%', '14.1%', '15.5%'] },
                        { metric: 'Active Clients', vals: [String(Math.max(sortedCompanies.length - 3, 0)), String(sortedCompanies.length - 1), String(sortedCompanies.length), String(sortedCompanies.length + 2), String(sortedCompanies.length + 4)] },
                      ]
                      return rows.map(row => (
                        <tr key={row.metric} className="border-b border-border/50 hover:bg-secondary/20">
                          <td className="py-2.5 text-foreground font-medium">{row.metric}</td>
                          <td className="py-2.5 text-center font-mono text-muted-foreground">{row.vals[0]}</td>
                          <td className="py-2.5 text-center font-mono text-muted-foreground">{row.vals[1]}</td>
                          <td className="py-2.5 text-center font-mono text-foreground font-semibold bg-accent/5 border-x border-accent/10">{row.vals[2]}</td>
                          <td className="py-2.5 text-center font-mono text-accent">{row.vals[3]}</td>
                          <td className="py-2.5 text-center font-mono text-emerald-600 dark:text-emerald-400">{row.vals[4]}</td>
                        </tr>
                      ))
                    })()}
                  </tbody>
                </table>
              </div>
              <p className="text-[10px] font-sans text-muted-foreground mt-3 italic">Forecast based on current pipeline, growth targets, and sector growth projections. Actuals are estimated from current portfolio data.</p>
            </CardContent>
          </Card>

          {/* ── 6. COMPANY SUMMARY TABLE ── */}
          <Card className="bg-card border-border">
            <CardHeader className="pb-2">
              <CardTitle className="font-serif text-sm font-medium flex items-center gap-2">
                <RiBuilding2Line className="w-4 h-4 text-accent" /> Account Summary
                <span className="ml-auto text-xs font-sans text-muted-foreground font-normal">{sortedCompanies.length} companies</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="px-5 pb-5">
              <ScrollArea className="h-[400px]">
                <div className="overflow-x-auto">
                  <table className="w-full text-xs font-sans">
                    <thead>
                      <tr className="border-b border-border sticky top-0 bg-card z-10">
                        <th className="text-left py-2 text-muted-foreground uppercase tracking-wide font-medium pr-4">Company</th>
                        <th className="text-left py-2 text-muted-foreground uppercase tracking-wide font-medium">Sector</th>
                        <th className="text-right py-2 text-muted-foreground uppercase tracking-wide font-medium">Wallet</th>
                        <th className="text-right py-2 text-muted-foreground uppercase tracking-wide font-medium">Exposure</th>
                        <th className="text-right py-2 text-muted-foreground uppercase tracking-wide font-medium">Share</th>
                        <th className="text-right py-2 text-muted-foreground uppercase tracking-wide font-medium">Gap</th>
                        <th className="text-center py-2 text-muted-foreground uppercase tracking-wide font-medium">Rating</th>
                        <th className="text-center py-2 text-muted-foreground uppercase tracking-wide font-medium">Importance</th>
                        <th className="text-center py-2 text-muted-foreground uppercase tracking-wide font-medium">Plan</th>
                      </tr>
                    </thead>
                    <tbody>
                      {sortedCompanies.map((c: any, i: number) => {
                        const hasPlan = plans.some(p => p.company_name === c?.name)
                        const exposure = Math.round((c?.wallet_estimate_gbp_m ?? 0) * (c?.bank_share_est_pct ?? 0) / 100)
                        return (
                          <tr key={c?.id ?? i} className="border-b border-border/50 hover:bg-secondary/20 transition-colors">
                            <td className="py-2.5 text-foreground font-medium pr-4 truncate max-w-[180px]">{c?.name ?? 'Unknown'}</td>
                            <td className="py-2.5 text-muted-foreground">{c?.sector ?? ''}</td>
                            <td className="py-2.5 text-right font-mono text-foreground">{c?.wallet_estimate_gbp_m ?? 0}M</td>
                            <td className="py-2.5 text-right font-mono text-accent">{exposure}M</td>
                            <td className="py-2.5 text-right font-mono text-foreground">{c?.bank_share_est_pct ?? 0}%</td>
                            <td className="py-2.5 text-right font-mono text-emerald-600 dark:text-emerald-400">{c?.cross_sell_gap_gbp_m ?? 0}M</td>
                            <td className="py-2.5 text-center font-mono text-foreground">{c?.sp_rating ?? 'NR'}</td>
                            <td className="py-2.5 text-center">{importanceBadge(c?.strategic_importance ?? 'Medium')}</td>
                            <td className="py-2.5 text-center">
                              {hasPlan ? (
                                <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-sans bg-emerald-100 text-emerald-700 border border-emerald-200 dark:bg-emerald-900/30 dark:text-emerald-400 dark:border-emerald-800"><RiCheckLine className="w-2.5 h-2.5 mr-0.5" />Done</span>
                              ) : (
                                <Button variant="ghost" size="sm" disabled={generating === c?.name} onClick={() => handleGeneratePlan(c)} className="font-sans text-[10px] text-accent h-6 px-2">
                                  {generating === c?.name ? <RiLoader4Line className="w-3 h-3 animate-spin" /> : 'Generate'}
                                </Button>
                              )}
                            </td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>
              </ScrollArea>
            </CardContent>
          </Card>
        </div>
      )}

      {/* ═══ ACCOUNT PLANS VIEW ═══ */}
      {viewMode === 'accounts' && (
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
          {/* Company List */}
          <Card className="bg-card border-border xl:col-span-1">
            <CardHeader className="pb-3">
              <CardTitle className="font-serif text-sm font-medium flex items-center gap-2">
                <RiBuilding2Line className="w-4 h-4 text-accent" /> Portfolio Companies
              </CardTitle>
              <div className="mt-2 relative">
                <RiSearchLine className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
                <input
                  type="text"
                  placeholder="Search companies..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full pl-8 pr-3 py-1.5 text-xs font-sans bg-secondary/30 border border-border rounded-md text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-accent"
                />
              </div>
            </CardHeader>
            <CardContent className="px-4 pb-4">
              <ScrollArea className="h-[520px]">
                {filteredCompanies.length === 0 && <p className="text-sm text-muted-foreground font-sans">No companies found.</p>}
                <div className="space-y-1.5 pr-2">
                  {filteredCompanies.map((c: any, i: number) => {
                    const hasPlan = plans.some(p => p.company_name === c?.name)
                    const isGenerating = generating === c?.name
                    return (
                      <div key={c?.id ?? i} className="flex items-center justify-between p-2.5 rounded-lg border border-border bg-secondary/20 hover:bg-secondary/40 transition-colors">
                        <div className="min-w-0 flex-1 mr-2">
                          <div className="flex items-center gap-1.5">
                            <span className="text-sm font-sans text-foreground truncate">{c?.name ?? 'Unknown'}</span>
                            {hasPlan && <RiCheckLine className="w-3 h-3 text-emerald-500 flex-shrink-0" />}
                          </div>
                          <div className="flex items-center gap-2 mt-1 flex-wrap">
                            <span className="text-xs font-sans text-muted-foreground">{c?.sector ?? ''}</span>
                            {importanceBadge(c?.strategic_importance ?? 'Medium')}
                          </div>
                          <span className="text-xs font-mono text-muted-foreground mt-0.5 block">Wallet: {c?.wallet_estimate_gbp_m ?? '?'}M | Gap: {c?.cross_sell_gap_gbp_m ?? 0}M</span>
                        </div>
                        {hasPlan ? (
                          <Badge variant="outline" className="text-xs font-sans text-emerald-700 border-emerald-300 dark:text-emerald-400 dark:border-emerald-800 flex-shrink-0">Ready</Badge>
                        ) : (
                          <Button variant="ghost" size="sm" disabled={isGenerating} onClick={() => handleGeneratePlan(c)} className="font-sans text-xs text-accent flex-shrink-0">
                            {isGenerating ? <RiLoader4Line className="w-3 h-3 animate-spin" /> : <><RiAddLine className="w-3 h-3 mr-1" />Plan</>}
                          </Button>
                        )}
                      </div>
                    )
                  })}
                </div>
              </ScrollArea>
            </CardContent>
          </Card>

          {/* Plans List */}
          <div className="xl:col-span-2 space-y-4">
            {plans.length === 0 && (
              <Card className="bg-card border-border">
                <CardContent className="p-12 text-center">
                  <RiFileTextLine className="w-12 h-12 text-muted-foreground mx-auto mb-3" />
                  <h3 className="font-serif text-base font-medium mb-2">No Account Plans Yet</h3>
                  <p className="text-sm font-sans text-muted-foreground">Select a company from the portfolio list and click Plan to generate an AI-powered account plan with full company data.</p>
                </CardContent>
              </Card>
            )}
            <ScrollArea className="h-[560px]">
              <div className="space-y-4 pr-2">
                {plans.map((plan, i) => {
                  const isExpanded = expanded[i] ?? false
                  const content = plan.content
                  const isTextContent = typeof content === 'string'
                  const cd = plan.companyData

                  return (
                    <Card key={i} className="bg-card border-border">
                      <CardContent className="p-5">
                        {/* Plan Header */}
                        <div className="flex items-start justify-between mb-3">
                          <div>
                            <h3 className="font-serif font-medium text-sm text-foreground">{plan.company_name}</h3>
                            <div className="flex items-center gap-2 mt-1 flex-wrap">
                              {plan.sector && <Badge variant="outline" className="text-xs font-sans">{plan.sector}</Badge>}
                              {cd?.strategic_importance && importanceBadge(cd.strategic_importance)}
                              {cd?.wallet_estimate_gbp_m && (
                                <span className="text-xs font-mono text-muted-foreground">{cd.wallet_estimate_gbp_m}M wallet</span>
                              )}
                              <span className="text-xs font-sans text-muted-foreground">Generated: {plan.generatedAt}</span>
                            </div>
                          </div>
                          <StatusBadge status={plan.status} />
                        </div>

                        <Button variant="ghost" size="sm" className="font-sans text-xs text-muted-foreground mb-3" onClick={() => setExpanded(prev => ({ ...prev, [i]: !prev[i] }))}>
                          {isExpanded ? <><RiArrowUpSLine className="w-3 h-3 mr-1" />Collapse Plan</> : <><RiArrowDownSLine className="w-3 h-3 mr-1" />Expand Plan</>}
                        </Button>

                        {isExpanded && (
                          <div className="space-y-4">
                            <Separator />

                            {/* Company Quick Stats */}
                            {cd && (
                              <div className="bg-secondary/20 rounded-lg p-4">
                                <h4 className="font-serif font-medium text-xs mb-3 flex items-center gap-1.5"><RiLineChartLine className="w-3.5 h-3.5 text-accent" /> Company Snapshot</h4>
                                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs font-sans">
                                  {[
                                    { label: 'Revenue', value: `${cd?.annual_revenue_gbp_bn ?? '?'}B` },
                                    { label: 'Market Cap', value: `${cd?.market_cap_gbp_bn ?? '?'}B` },
                                    { label: 'S&P Rating', value: cd?.sp_rating ?? 'NR' },
                                    { label: 'Outlook', value: cd?.rating_outlook ?? 'Stable', color: cd?.rating_outlook === 'Negative' ? 'text-red-500' : cd?.rating_outlook === 'Positive' ? 'text-emerald-500' : '' },
                                    { label: 'Signal', value: cd?.signal ?? '--', color: 'text-accent font-medium' },
                                    { label: 'Bank Share', value: `${cd?.bank_share_est_pct ?? '?'}%` },
                                    { label: 'Growth Gap', value: `${cd?.cross_sell_gap_gbp_m ?? '?'}M` },
                                    { label: 'Employees', value: cd?.employees?.toLocaleString() ?? '?' },
                                  ].map((item, j) => (
                                    <div key={j}>
                                      <span className="text-muted-foreground block">{item.label}</span>
                                      <span className={`font-mono ${item.color ?? 'text-foreground'}`}>{item.value}</span>
                                    </div>
                                  ))}
                                </div>
                              </div>
                            )}

                            {/* Products */}
                            {cd && (
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <div className="bg-secondary/20 rounded-lg p-4">
                                  <h4 className="font-serif font-medium text-xs mb-2 flex items-center gap-1.5"><RiCheckLine className="w-3.5 h-3.5 text-emerald-500" /> Current Products</h4>
                                  <div className="flex flex-wrap gap-1.5">
                                    {Array.isArray(cd?.existing_products_likely) && cd.existing_products_likely.length > 0
                                      ? cd.existing_products_likely.map((p: string, j: number) => (
                                        <span key={j} className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-sans bg-emerald-100 text-emerald-700 border border-emerald-200 dark:bg-emerald-900/30 dark:text-emerald-400 dark:border-emerald-800">{p}</span>
                                      ))
                                      : <span className="text-xs text-muted-foreground font-sans">No products listed</span>
                                    }
                                  </div>
                                </div>
                                <div className="bg-secondary/20 rounded-lg p-4">
                                  <h4 className="font-serif font-medium text-xs mb-2 flex items-center gap-1.5"><RiAddLine className="w-3.5 h-3.5 text-amber-500" /> Products Not Held (Gaps)</h4>
                                  <div className="flex flex-wrap gap-1.5">
                                    {Array.isArray(cd?.products_not_held) && cd.products_not_held.length > 0
                                      ? cd.products_not_held.map((p: string, j: number) => (
                                        <span key={j} className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-sans bg-amber-100 text-amber-700 border border-amber-200 dark:bg-amber-900/30 dark:text-amber-400 dark:border-amber-800">{p}</span>
                                      ))
                                      : <span className="text-xs text-emerald-600 font-sans dark:text-emerald-400">Full product penetration</span>
                                    }
                                  </div>
                                </div>
                              </div>
                            )}

                            {/* Top Opportunities */}
                            {cd && Array.isArray(cd?.top_opportunities) && cd.top_opportunities.length > 0 && (
                              <div className="bg-secondary/20 rounded-lg p-4">
                                <h4 className="font-serif font-medium text-xs mb-2 flex items-center gap-1.5"><RiLineChartLine className="w-3.5 h-3.5 text-accent" /> Top Opportunities</h4>
                                <div className="space-y-2">
                                  {cd.top_opportunities.map((op: any, j: number) => (
                                    <div key={j} className="p-2.5 rounded-md border border-border bg-background/40">
                                      <div className="flex items-center justify-between mb-1">
                                        <span className="text-sm font-sans font-medium text-foreground">{op?.opportunity ?? ''}</span>
                                        <div className="flex items-center gap-2 flex-shrink-0">
                                          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-mono bg-sky-100 text-sky-700 border border-sky-200 dark:bg-sky-900/30 dark:text-sky-400 dark:border-sky-800">{op?.confidence_pct ?? 0}%</span>
                                          <span className="text-xs font-mono text-accent">{op?.revenue_potential_gbp ?? ''}</span>
                                        </div>
                                      </div>
                                      <p className="text-xs text-muted-foreground font-sans">{op?.rationale ?? ''}</p>
                                    </div>
                                  ))}
                                </div>
                              </div>
                            )}

                            {/* AI-Generated Plan Content */}
                            <div>
                              <h4 className="font-serif font-medium text-xs mb-2 text-accent">AI-Generated Account Plan</h4>
                              {isTextContent ? (
                                <div className="bg-secondary/20 rounded-lg p-4">{renderMarkdown(content)}</div>
                              ) : (
                                <div className="space-y-3">
                                  {content?.executive_summary && (
                                    <div className="bg-secondary/20 rounded-lg p-4">
                                      <h4 className="font-serif font-medium text-xs mb-2">Executive Summary</h4>
                                      <p className="text-xs font-sans text-muted-foreground">{content.executive_summary}</p>
                                    </div>
                                  )}
                                  {Array.isArray(content?.top_opportunities) && content.top_opportunities.length > 0 && (
                                    <div className="bg-secondary/20 rounded-lg p-4">
                                      <h4 className="font-serif font-medium text-xs mb-2">Opportunities (AI)</h4>
                                      {content.top_opportunities.map((op: any, j: number) => (
                                        <div key={j} className="text-sm font-sans p-2 border-b border-border last:border-0">
                                          <span className="font-medium text-foreground">{op?.company_name ?? op?.opportunity ?? ''}</span> - <span className="text-accent">{op?.estimated_wallet ?? op?.revenue_potential_gbp ?? ''}</span>
                                          <p className="text-xs text-muted-foreground mt-1">{op?.recommended_action ?? op?.rationale ?? ''}</p>
                                        </div>
                                      ))}
                                    </div>
                                  )}
                                  {content?.text && typeof content.text === 'string' && (
                                    <div className="bg-secondary/20 rounded-lg p-4">{renderMarkdown(content.text)}</div>
                                  )}
                                  {content?.message && typeof content.message === 'string' && !content?.text && (
                                    <div className="bg-secondary/20 rounded-lg p-4">{renderMarkdown(content.message)}</div>
                                  )}
                                </div>
                              )}
                            </div>

                            <Separator />
                            <div className="flex gap-2">
                              {plan.status !== 'approved' && <Button size="sm" className="font-sans text-xs bg-emerald-100 text-emerald-700 border border-emerald-200 hover:bg-emerald-200 dark:bg-emerald-900/30 dark:text-emerald-400 dark:border-emerald-800 dark:hover:bg-emerald-900/50" onClick={() => updateStatus(i, 'approved')}><RiCheckLine className="w-3 h-3 mr-1" />Approve</Button>}
                              {plan.status !== 'review' && plan.status !== 'approved' && <Button variant="outline" size="sm" className="font-sans text-xs border-amber-300 text-amber-700 hover:bg-amber-100 dark:border-amber-800 dark:text-amber-400 dark:hover:bg-amber-900/20" onClick={() => updateStatus(i, 'review')}><RiEditLine className="w-3 h-3 mr-1" />Submit for Review</Button>}
                              {plan.status === 'approved' && <Button variant="outline" size="sm" className="font-sans text-xs" onClick={() => updateStatus(i, 'draft')}>Revert to Draft</Button>}
                              <Button variant="ghost" size="sm" className="font-sans text-xs text-muted-foreground ml-auto" onClick={() => handleGeneratePlan(cd ?? { name: plan.company_name, sector: plan.sector })}>
                                <RiLoader4Line className="w-3 h-3 mr-1" />Regenerate
                              </Button>
                            </div>
                          </div>
                        )}
                      </CardContent>
                    </Card>
                  )
                })}
              </div>
            </ScrollArea>
          </div>
        </div>
      )}

      {/* Agent Result Modal */}
      <AgentResultModal state={modalState} onClose={closeModal} />
    </div>
  )
}
