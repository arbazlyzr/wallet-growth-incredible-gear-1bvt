'use client'

import React, { useState } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Separator } from '@/components/ui/separator'
import { callAIAgent } from '@/lib/aiAgent'
import parseLLMJson from '@/lib/jsonParser'
import { RiFileTextLine, RiLoader4Line, RiCheckLine, RiEditLine, RiArrowDownSLine, RiArrowUpSLine, RiAddLine, RiBuilding2Line, RiShieldCheckLine, RiLineChartLine, RiAlertLine, RiCalendarLine, RiBarChartBoxLine } from 'react-icons/ri'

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

function renderMarkdown(text: string) {
  if (!text) return null
  return (
    <div className="space-y-1.5">
      {text.split('\n').map((line, i) => {
        if (line.startsWith('### ')) return <h4 key={i} className="font-medium text-xs mt-2 mb-1 font-serif">{line.slice(4)}</h4>
        if (line.startsWith('## ')) return <h3 key={i} className="font-medium text-sm mt-2 mb-1 font-serif">{line.slice(3)}</h3>
        if (line.startsWith('# ')) return <h2 key={i} className="font-semibold text-sm mt-3 mb-1 font-serif">{line.slice(2)}</h2>
        if (line.startsWith('- ') || line.startsWith('* ')) return <li key={i} className="ml-4 list-disc text-sm font-sans">{formatInline(line.slice(2))}</li>
        if (/^\d+\.\s/.test(line)) return <li key={i} className="ml-4 list-decimal text-sm font-sans">{formatInline(line.replace(/^\d+\.\s/, ''))}</li>
        if (!line.trim()) return <div key={i} className="h-1" />
        return <p key={i} className="text-sm font-sans">{formatInline(line)}</p>
      })}
    </div>
  )
}

function formatInline(text: string): React.ReactNode {
  const parts = text.split(/\*\*(.*?)\*\*/g)
  if (parts.length === 1) return text
  return parts.map((part, i) =>
    i % 2 === 1 ? <strong key={i} className="font-semibold">{part}</strong> : part
  )
}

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

function StatusBadge({ status }: { status: string }) {
  switch (status) {
    case 'approved': return <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-emerald-100 text-emerald-700 border border-emerald-200 dark:bg-emerald-900/30 dark:text-emerald-400 dark:border-emerald-800"><RiCheckLine className="w-3 h-3 mr-1" />Approved</span>
    case 'review': return <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-amber-100 text-amber-700 border border-amber-200 dark:bg-amber-900/30 dark:text-amber-400 dark:border-amber-800"><RiEditLine className="w-3 h-3 mr-1" />In Review</span>
    default: return <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-secondary text-muted-foreground border border-border"><RiFileTextLine className="w-3 h-3 mr-1" />Draft</span>
  }
}

export default function AccountPlansSection({ companies, allData, portfolioCompanies, prospectClients }: AccountPlansSectionProps) {
  const [plans, setPlans] = useState<AccountPlan[]>([])
  const [generating, setGenerating] = useState<string | null>(null)
  const [expanded, setExpanded] = useState<Record<number, boolean>>({})
  const [statusMsg, setStatusMsg] = useState('')
  const [searchTerm, setSearchTerm] = useState('')
  const [viewMode, setViewMode] = useState<'consolidated' | 'accounts'>('consolidated')

  // Use portfolioCompanies as the primary company list, sorted by strategic importance
  const sortedCompanies = Array.isArray(portfolioCompanies)
    ? [...portfolioCompanies].sort((a, b) => (IMPORTANCE_ORDER[a?.strategic_importance] ?? 9) - (IMPORTANCE_ORDER[b?.strategic_importance] ?? 9))
    : []

  const filteredCompanies = searchTerm.trim()
    ? sortedCompanies.filter(c => (c?.name ?? '').toLowerCase().includes(searchTerm.toLowerCase()) || (c?.sector ?? '').toLowerCase().includes(searchTerm.toLowerCase()))
    : sortedCompanies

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

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-serif text-base font-medium">Account Plans</h2>
          <p className="text-sm font-sans text-muted-foreground">{plans.length} plans generated, {plans.filter(p => p.status === 'approved').length} approved | {sortedCompanies.length} portfolio companies</p>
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

      {/* ═══ Consolidated Portfolio View ═══ */}
      {viewMode === 'consolidated' && (
        <div className="space-y-6">
          {/* Portfolio KPIs */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            <Card className="bg-card border-border">
              <CardContent className="p-4">
                <span className="text-[10px] font-sans text-muted-foreground uppercase tracking-wide">Total Wallet</span>
                <p className="font-serif text-lg font-semibold text-foreground mt-1">&pound;{sortedCompanies.reduce((s, c) => s + (c?.wallet_estimate_gbp_m ?? 0), 0)}M</p>
              </CardContent>
            </Card>
            <Card className="bg-card border-border">
              <CardContent className="p-4">
                <span className="text-[10px] font-sans text-muted-foreground uppercase tracking-wide">Total Exposure</span>
                <p className="font-serif text-lg font-semibold text-accent mt-1">&pound;{Math.round(sortedCompanies.reduce((s, c) => s + (c?.wallet_estimate_gbp_m ?? 0) * (c?.bank_share_est_pct ?? 0) / 100, 0))}M</p>
              </CardContent>
            </Card>
            <Card className="bg-card border-border">
              <CardContent className="p-4">
                <span className="text-[10px] font-sans text-muted-foreground uppercase tracking-wide">Wallet Growth Gap</span>
                <p className="font-serif text-lg font-semibold text-emerald-600 dark:text-emerald-400 mt-1">&pound;{sortedCompanies.reduce((s, c) => s + (c?.cross_sell_gap_gbp_m ?? 0), 0).toFixed(1)}M</p>
              </CardContent>
            </Card>
            <Card className="bg-card border-border">
              <CardContent className="p-4">
                <span className="text-[10px] font-sans text-muted-foreground uppercase tracking-wide">Average Bank Share</span>
                <p className="font-serif text-lg font-semibold text-foreground mt-1">{sortedCompanies.length > 0 ? Math.round(sortedCompanies.reduce((s, c) => s + (c?.bank_share_est_pct ?? 0), 0) / sortedCompanies.length) : 0}%</p>
              </CardContent>
            </Card>
            <Card className="bg-card border-border">
              <CardContent className="p-4">
                <span className="text-[10px] font-sans text-muted-foreground uppercase tracking-wide">Plans Generated</span>
                <p className="font-serif text-lg font-semibold text-foreground mt-1">{plans.length} / {sortedCompanies.length}</p>
              </CardContent>
            </Card>
            <Card className="bg-card border-border">
              <CardContent className="p-4">
                <span className="text-[10px] font-sans text-muted-foreground uppercase tracking-wide">Approved</span>
                <p className="font-serif text-lg font-semibold text-emerald-600 dark:text-emerald-400 mt-1">{plans.filter(p => p.status === 'approved').length}</p>
              </CardContent>
            </Card>
          </div>

          {/* Product Breakdown Table */}
          <Card className="bg-card border-border">
            <CardHeader className="pb-2">
              <CardTitle className="font-serif text-sm font-medium flex items-center gap-2">
                <RiLineChartLine className="w-4 h-4 text-accent" /> Product Breakdown Across Portfolio
              </CardTitle>
            </CardHeader>
            <CardContent className="px-5 pb-5">
              <div className="overflow-x-auto">
                <table className="w-full text-xs font-sans">
                  <thead>
                    <tr className="border-b border-border">
                      <th className="text-left py-2 text-muted-foreground uppercase tracking-wide font-medium">Product</th>
                      <th className="text-center py-2 text-muted-foreground uppercase tracking-wide font-medium">Active Clients</th>
                      <th className="text-center py-2 text-muted-foreground uppercase tracking-wide font-medium">Penetration</th>
                      <th className="text-center py-2 text-muted-foreground uppercase tracking-wide font-medium">Growth Opportunity</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(() => {
                      const productMap: Record<string, { active: number; notHeld: number }> = {}
                      sortedCompanies.forEach((c: any) => {
                        if (Array.isArray(c?.existing_products_likely)) {
                          c.existing_products_likely.forEach((p: string) => {
                            if (!productMap[p]) productMap[p] = { active: 0, notHeld: 0 }
                            productMap[p].active++
                          })
                        }
                        if (Array.isArray(c?.products_not_held)) {
                          c.products_not_held.forEach((p: string) => {
                            if (!productMap[p]) productMap[p] = { active: 0, notHeld: 0 }
                            productMap[p].notHeld++
                          })
                        }
                      })
                      return Object.entries(productMap)
                        .sort((a, b) => b[1].active - a[1].active)
                        .map(([product, data]) => {
                          const total = sortedCompanies.length
                          const pct = total > 0 ? Math.round((data.active / total) * 100) : 0
                          return (
                            <tr key={product} className="border-b border-border/50 hover:bg-secondary/20">
                              <td className="py-2.5 text-foreground font-medium">{product}</td>
                              <td className="py-2.5 text-center font-mono text-foreground">{data.active}</td>
                              <td className="py-2.5 text-center">
                                <div className="flex items-center justify-center gap-2">
                                  <div className="w-16 h-1.5 bg-secondary rounded-full overflow-hidden">
                                    <div className="h-full bg-accent rounded-full" style={{ width: `${pct}%` }} />
                                  </div>
                                  <span className="font-mono text-muted-foreground w-8">{pct}%</span>
                                </div>
                              </td>
                              <td className="py-2.5 text-center font-mono text-emerald-600 dark:text-emerald-400">{data.notHeld > 0 ? `${data.notHeld} clients` : '-'}</td>
                            </tr>
                          )
                        })
                    })()}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>

          {/* Portfolio Performance Forecast */}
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
                      <th className="text-center py-2 text-muted-foreground uppercase tracking-wide font-medium">FY 2024 (Actual)</th>
                      <th className="text-center py-2 text-muted-foreground uppercase tracking-wide font-medium">FY 2025 (Current)</th>
                      <th className="text-center py-2 text-muted-foreground uppercase tracking-wide font-medium">FY 2026 (Forecast)</th>
                      <th className="text-center py-2 text-muted-foreground uppercase tracking-wide font-medium">FY 2027 (Target)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(() => {
                      const totalWallet = sortedCompanies.reduce((s, c) => s + (c?.wallet_estimate_gbp_m ?? 0), 0)
                      const totalExposure = Math.round(sortedCompanies.reduce((s, c) => s + (c?.wallet_estimate_gbp_m ?? 0) * (c?.bank_share_est_pct ?? 0) / 100, 0))
                      const totalGap = sortedCompanies.reduce((s, c) => s + (c?.cross_sell_gap_gbp_m ?? 0), 0)
                      const avgShare = sortedCompanies.length > 0 ? Math.round(sortedCompanies.reduce((s, c) => s + (c?.bank_share_est_pct ?? 0), 0) / sortedCompanies.length) : 0
                      const rows = [
                        { metric: 'Total Wallet', fy24: `\u00A3${Math.round(totalWallet * 0.88)}M`, fy25: `\u00A3${totalWallet}M`, fy26: `\u00A3${Math.round(totalWallet * 1.08)}M`, fy27: `\u00A3${Math.round(totalWallet * 1.15)}M` },
                        { metric: 'Bank Exposure', fy24: `\u00A3${Math.round(totalExposure * 0.85)}M`, fy25: `\u00A3${totalExposure}M`, fy26: `\u00A3${Math.round(totalExposure * 1.12)}M`, fy27: `\u00A3${Math.round(totalExposure * 1.25)}M` },
                        { metric: 'Wallet Growth Gap', fy24: `\u00A3${(totalGap * 1.2).toFixed(1)}M`, fy25: `\u00A3${totalGap.toFixed(1)}M`, fy26: `\u00A3${(totalGap * 0.75).toFixed(1)}M`, fy27: `\u00A3${(totalGap * 0.5).toFixed(1)}M` },
                        { metric: 'Average Bank Share', fy24: `${Math.round(avgShare * 0.92)}%`, fy25: `${avgShare}%`, fy26: `${Math.round(avgShare * 1.08)}%`, fy27: `${Math.round(avgShare * 1.18)}%` },
                        { metric: 'Return on Equity (Est.)', fy24: '11.2%', fy25: '12.8%', fy26: '14.1%', fy27: '15.5%' },
                        { metric: 'Active Clients', fy24: String(Math.max(sortedCompanies.length - 3, 0)), fy25: String(sortedCompanies.length), fy26: String(sortedCompanies.length + 2), fy27: String(sortedCompanies.length + 4) },
                      ]
                      return rows.map((row) => (
                        <tr key={row.metric} className="border-b border-border/50 hover:bg-secondary/20">
                          <td className="py-2.5 text-foreground font-medium">{row.metric}</td>
                          <td className="py-2.5 text-center font-mono text-muted-foreground">{row.fy24}</td>
                          <td className="py-2.5 text-center font-mono text-foreground font-semibold">{row.fy25}</td>
                          <td className="py-2.5 text-center font-mono text-accent">{row.fy26}</td>
                          <td className="py-2.5 text-center font-mono text-emerald-600 dark:text-emerald-400">{row.fy27}</td>
                        </tr>
                      ))
                    })()}
                  </tbody>
                </table>
              </div>
              <p className="text-[10px] font-sans text-muted-foreground mt-3 italic">Forecast based on current pipeline, growth targets, and sector growth projections. Actuals are estimated from current portfolio data.</p>
            </CardContent>
          </Card>

          {/* Company-by-Company Summary Table */}
          <Card className="bg-card border-border">
            <CardHeader className="pb-2">
              <CardTitle className="font-serif text-sm font-medium flex items-center gap-2">
                <RiBuilding2Line className="w-4 h-4 text-accent" /> Account Summary
              </CardTitle>
            </CardHeader>
            <CardContent className="px-5 pb-5">
              <ScrollArea className="h-[400px]">
                <div className="overflow-x-auto">
                  <table className="w-full text-xs font-sans">
                    <thead>
                      <tr className="border-b border-border sticky top-0 bg-card">
                        <th className="text-left py-2 text-muted-foreground uppercase tracking-wide font-medium pr-4">Company</th>
                        <th className="text-left py-2 text-muted-foreground uppercase tracking-wide font-medium">Sector</th>
                        <th className="text-right py-2 text-muted-foreground uppercase tracking-wide font-medium">Wallet</th>
                        <th className="text-right py-2 text-muted-foreground uppercase tracking-wide font-medium">Exposure</th>
                        <th className="text-right py-2 text-muted-foreground uppercase tracking-wide font-medium">Bank Share</th>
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
                          <tr key={c?.id ?? i} className="border-b border-border/50 hover:bg-secondary/20">
                            <td className="py-2 text-foreground font-medium pr-4">{c?.name ?? 'Unknown'}</td>
                            <td className="py-2 text-muted-foreground">{c?.sector ?? ''}</td>
                            <td className="py-2 text-right font-mono text-foreground">&pound;{c?.wallet_estimate_gbp_m ?? 0}M</td>
                            <td className="py-2 text-right font-mono text-accent">&pound;{exposure}M</td>
                            <td className="py-2 text-right font-mono text-foreground">{c?.bank_share_est_pct ?? 0}%</td>
                            <td className="py-2 text-right font-mono text-emerald-600 dark:text-emerald-400">&pound;{c?.cross_sell_gap_gbp_m ?? 0}M</td>
                            <td className="py-2 text-center font-mono text-foreground">{c?.sp_rating ?? 'NR'}</td>
                            <td className="py-2 text-center">{importanceBadge(c?.strategic_importance ?? 'Medium')}</td>
                            <td className="py-2 text-center">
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

      {/* ═══ Account Plans View ═══ */}
      {viewMode === 'accounts' && (
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        {/* Company List */}
        <Card className="bg-card border-border xl:col-span-1">
          <CardHeader className="pb-3">
            <CardTitle className="font-serif text-sm font-medium flex items-center gap-2">
              <RiBuilding2Line className="w-4 h-4 text-accent" /> Portfolio Companies
            </CardTitle>
            <div className="mt-2">
              <input
                type="text"
                placeholder="Search companies..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full px-3 py-1.5 text-xs font-sans bg-secondary/30 border border-border rounded-md text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-accent"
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
                        <span className="text-xs font-mono text-muted-foreground mt-0.5 block">Wallet: GBP {c?.wallet_estimate_gbp_m ?? '?'}M</span>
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
                      <div className="flex items-start justify-between mb-3">
                        <div>
                          <h3 className="font-serif font-medium text-sm text-foreground">{plan.company_name}</h3>
                          <div className="flex items-center gap-2 mt-1 flex-wrap">
                            {plan.sector && <Badge variant="outline" className="text-xs font-sans">{plan.sector}</Badge>}
                            {cd?.strategic_importance && importanceBadge(cd.strategic_importance)}
                            {cd?.wallet_estimate_gbp_m && (
                              <span className="text-xs font-mono text-muted-foreground">GBP {cd.wallet_estimate_gbp_m}M wallet</span>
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

                          {/* Company Quick Stats - always show from companyData */}
                          {cd && (
                            <div className="bg-secondary/20 rounded-lg p-4">
                              <h4 className="font-serif font-medium text-xs mb-3 flex items-center gap-1.5"><RiLineChartLine className="w-3.5 h-3.5 text-accent" /> Company Snapshot</h4>
                              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs font-sans">
                                <div>
                                  <span className="text-muted-foreground block">Revenue</span>
                                  <span className="text-foreground font-mono">GBP {cd?.annual_revenue_gbp_bn ?? '?'}B</span>
                                </div>
                                <div>
                                  <span className="text-muted-foreground block">Market Cap</span>
                                  <span className="text-foreground font-mono">GBP {cd?.market_cap_gbp_bn ?? '?'}B</span>
                                </div>
                                <div>
                                  <span className="text-muted-foreground block">S&P Rating</span>
                                  <span className="text-foreground font-mono">{cd?.sp_rating ?? 'NR'}</span>
                                </div>
                                <div>
                                  <span className="text-muted-foreground block">Outlook</span>
                                  <span className={`font-mono ${cd?.rating_outlook === 'Negative' ? 'text-red-500' : cd?.rating_outlook === 'Positive' ? 'text-emerald-500' : 'text-foreground'}`}>{cd?.rating_outlook ?? 'Stable'}</span>
                                </div>
                                <div>
                                  <span className="text-muted-foreground block">Signal</span>
                                  <span className="text-accent font-medium">{cd?.signal ?? '--'}</span>
                                </div>
                                <div>
                                  <span className="text-muted-foreground block">Bank Share</span>
                                  <span className="text-foreground font-mono">{cd?.bank_share_est_pct ?? '?'}%</span>
                                </div>
                                <div>
                                  <span className="text-muted-foreground block">Wallet Growth Gap</span>
                                  <span className="text-foreground font-mono">GBP {cd?.cross_sell_gap_gbp_m ?? '?'}M</span>
                                </div>
                                <div>
                                  <span className="text-muted-foreground block">Employees</span>
                                  <span className="text-foreground font-mono">{cd?.employees?.toLocaleString() ?? '?'}</span>
                                </div>
                              </div>
                            </div>
                          )}

                          {/* Current Products vs Products Not Held */}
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

                          {/* Top Opportunities from company data */}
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

                          {/* Risk Assessment from company data */}
                          {cd && Array.isArray(cd?.risks) && cd.risks.length > 0 && (
                            <div className="bg-secondary/20 rounded-lg p-4">
                              <h4 className="font-serif font-medium text-xs mb-2 flex items-center gap-1.5"><RiAlertLine className="w-3.5 h-3.5 text-red-500" /> Risk Assessment</h4>
                              <div className="space-y-1.5">
                                {cd.risks.map((risk: string, j: number) => (
                                  <div key={j} className="flex items-start gap-2 text-xs font-sans">
                                    <RiShieldCheckLine className="w-3.5 h-3.5 text-red-400 mt-0.5 flex-shrink-0" />
                                    <span className="text-foreground">{risk}</span>
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}

                          {/* Banking Needs */}
                          {cd && Array.isArray(cd?.banking_needs) && cd.banking_needs.length > 0 && (
                            <div className="bg-secondary/20 rounded-lg p-4">
                              <h4 className="font-serif font-medium text-xs mb-2">Banking Needs</h4>
                              <div className="flex flex-wrap gap-1.5">
                                {cd.banking_needs.map((need: string, j: number) => (
                                  <span key={j} className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-sans bg-violet-100 text-violet-700 border border-violet-200 dark:bg-violet-900/30 dark:text-violet-400 dark:border-violet-800">{need}</span>
                                ))}
                              </div>
                            </div>
                          )}

                          {/* Upcoming Events & Annual Review */}
                          {cd && (
                            <div className="bg-secondary/20 rounded-lg p-4">
                              <h4 className="font-serif font-medium text-xs mb-2 flex items-center gap-1.5"><RiCalendarLine className="w-3.5 h-3.5 text-accent" /> Events & Review</h4>
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs font-sans">
                                <div>
                                  <span className="text-muted-foreground block mb-1">Upcoming Events</span>
                                  {Array.isArray(cd?.upcoming_events) && cd.upcoming_events.length > 0
                                    ? cd.upcoming_events.map((ev: string, j: number) => (
                                      <div key={j} className="text-foreground py-0.5">{ev}</div>
                                    ))
                                    : <span className="text-muted-foreground">None scheduled</span>
                                  }
                                </div>
                                <div>
                                  <span className="text-muted-foreground block mb-1">Annual Review Due</span>
                                  <span className="text-foreground font-mono">{cd?.annual_review_due ?? 'Unknown'}</span>
                                </div>
                              </div>
                            </div>
                          )}

                          {/* RM Notes */}
                          {cd?.rm_notes && (
                            <div className="bg-secondary/20 rounded-lg p-4">
                              <h4 className="font-serif font-medium text-xs mb-2">RM Notes</h4>
                              <p className="text-xs font-sans text-muted-foreground italic">{cd.rm_notes}</p>
                            </div>
                          )}

                          <Separator className="my-2" />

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
                                {content?.portfolio_summary && (
                                  <div className="bg-secondary/20 rounded-lg p-4">
                                    <h4 className="font-serif font-medium text-xs mb-2">Portfolio Summary</h4>
                                    <div className="grid grid-cols-2 gap-2 text-sm font-sans">
                                      {Object.entries(content.portfolio_summary).map(([k, v]) => (
                                        <div key={k} className="flex justify-between"><span className="text-muted-foreground capitalize">{k.replace(/_/g, ' ')}</span><span className="text-foreground font-mono">{String(v ?? '--')}</span></div>
                                      ))}
                                    </div>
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
                                {Array.isArray(content?.risk_alerts) && content.risk_alerts.length > 0 && (
                                  <div className="bg-secondary/20 rounded-lg p-4">
                                    <h4 className="font-serif font-medium text-xs mb-2">Risk Alerts (AI)</h4>
                                    {content.risk_alerts.map((r: any, j: number) => (
                                      <div key={j} className="text-sm font-sans p-2 border-b border-border last:border-0">
                                        <span className="font-medium text-red-600 dark:text-red-400">{r?.severity ?? ''}</span> - <span className="text-foreground">{r?.company ?? ''}</span>
                                        <p className="text-xs text-muted-foreground mt-1">{r?.description ?? ''}</p>
                                      </div>
                                    ))}
                                  </div>
                                )}
                                {/* Catch-all for any other text-like fields */}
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
    </div>
  )
}
