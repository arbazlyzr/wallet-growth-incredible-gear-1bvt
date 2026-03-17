'use client'

import React, { useState, useCallback, useEffect, useRef } from 'react'
import { Button } from '@/components/ui/button'
import { Switch } from '@/components/ui/switch'
import { Badge } from '@/components/ui/badge'
import { Separator } from '@/components/ui/separator'
import { ScrollArea } from '@/components/ui/scroll-area'
import { callAIAgent } from '@/lib/aiAgent'
import parseLLMJson from '@/lib/jsonParser'
import { RiDashboardLine, RiUser3Line, RiSearchEyeLine, RiShieldCheckLine, RiFileTextLine, RiRefreshLine, RiLoader4Line, RiMenuLine, RiCloseLine, RiPulseLine } from 'react-icons/ri'

import DashboardSection from './sections/DashboardSection'
import Client360Section from './sections/Client360Section'
import ProspectsSection from './sections/ProspectsSection'
import RiskMonitorSection from './sections/RiskMonitorSection'
import AccountPlansSection from './sections/AccountPlansSection'

const MANAGER_AGENT_ID = '69b869aea4bc5b5556d8e19b'
const PORTFOLIO_AGENT_ID = '69b8695e07a69b5a224179e0'
const PROSPECT_AGENT_ID = '69b869701a509b54f0c8ce95'
const RISK_AGENT_ID = '69b86981b21591dc4b8e6557'
const WALLET_AGENT_ID = '69b86993e83b9fee4577a7f5'
const CHAT_AGENT_ID = '69b869c10472dd578e2f929a'

type NavPage = 'dashboard' | 'client360' | 'prospects' | 'risk' | 'plans'

const NAV_ITEMS: { key: NavPage; label: string; icon: React.ReactNode }[] = [
  { key: 'dashboard', label: 'Dashboard', icon: <RiDashboardLine className="w-5 h-5" /> },
  { key: 'client360', label: 'Client 360', icon: <RiUser3Line className="w-5 h-5" /> },
  { key: 'prospects', label: 'Prospects', icon: <RiSearchEyeLine className="w-5 h-5" /> },
  { key: 'risk', label: 'Risk Monitor', icon: <RiShieldCheckLine className="w-5 h-5" /> },
  { key: 'plans', label: 'Account Plans', icon: <RiFileTextLine className="w-5 h-5" /> },
]

const AGENTS = [
  { id: MANAGER_AGENT_ID, name: 'Dashboard Coordinator', purpose: 'Orchestrates all sub-agents' },
  { id: PORTFOLIO_AGENT_ID, name: 'Portfolio Analyst', purpose: 'Portfolio analysis & metrics' },
  { id: PROSPECT_AGENT_ID, name: 'Prospect Identifier', purpose: 'New client identification' },
  { id: RISK_AGENT_ID, name: 'Risk & Opportunity', purpose: 'Risk signals & opportunities' },
  { id: WALLET_AGENT_ID, name: 'Wallet Estimator', purpose: 'Wallet share estimation' },
  { id: CHAT_AGENT_ID, name: 'Client360 Chat', purpose: 'Conversational Q&A' },
]

const SAMPLE_DATA = {
  executive_summary: 'Portfolio health remains strong with total exposure of $2.4B across 47 active clients. Three high-confidence cross-sell opportunities identified in the energy and technology sectors, with an estimated incremental wallet of $180M. Two risk alerts require immediate attention.',
  portfolio_summary: { total_exposure: '$2.4B', active_clients: '47', avg_wallet_utilisation: '62%', pipeline_value: '$340M', risk_alerts_count: '3' },
  top_opportunities: [
    { company_name: 'Meridian Energy Ltd', sector: 'Energy', estimated_wallet: '$45M', confidence: 'High', recommended_action: 'Cross-sell structured finance products', justification: 'Strong balance sheet with upcoming capex cycle for renewable energy expansion' },
    { company_name: 'TechVantage Solutions', sector: 'Technology', estimated_wallet: '$38M', confidence: 'High', recommended_action: 'Introduce FX hedging and trade finance', justification: 'Rapidly expanding international operations require sophisticated treasury solutions' },
    { company_name: 'Pacific Infrastructure Corp', sector: 'Infrastructure', estimated_wallet: '$52M', confidence: 'Medium', recommended_action: 'Project finance for PPP pipeline', justification: 'Shortlisted for three government PPP projects worth $1.2B total' },
    { company_name: 'Oceanic Shipping Co', sector: 'Logistics', estimated_wallet: '$22M', confidence: 'Medium', recommended_action: 'Fleet financing and trade credit facilities', justification: 'Expanding fleet with 5 new vessels on order, need financing solutions' },
  ],
  risk_alerts: [
    { severity: 'High', company: 'Oceanic Shipping Co', description: 'Credit rating downgrade watch by S&P. Revenue decline of 15% QoQ.', source: 'Credit Bureau', recommended_action: 'Initiate enhanced monitoring and schedule client review meeting' },
    { severity: 'Medium', company: 'AgriGrow Holdings', description: 'Commodity price volatility impacting margins. Debt covenant breach risk.', source: 'Market Intelligence', recommended_action: 'Review covenant terms and discuss hedging strategies' },
    { severity: 'Low', company: 'RetailMax Group', description: 'Management restructuring announced. New CEO appointment pending.', source: 'News Feed', recommended_action: 'Monitor developments and schedule introductory meeting with new leadership' },
  ],
  prospects: [
    { company_name: 'Nova Pharmaceuticals', sector: 'Healthcare', estimated_wallet: '$28M', rationale: 'Fast-growing pharma company with $500M revenue, currently underbanked with only basic lending facilities', suggested_approach: 'Leverage health sector expertise to offer comprehensive banking solutions' },
    { company_name: 'GreenField Minerals', sector: 'Mining', estimated_wallet: '$65M', rationale: 'Major mining operation with significant FX exposure and project finance needs, currently with competitor bank', suggested_approach: 'Lead with commodity hedging expertise and project finance capabilities' },
    { company_name: 'CloudScale Technologies', sector: 'Technology', estimated_wallet: '$18M', rationale: 'Series D funded SaaS company with $200M ARR preparing for IPO', suggested_approach: 'Offer pre-IPO advisory services and growth capital solutions' },
  ],
  sector_distribution: [
    { sector: 'Energy', percentage: '28', exposure: '$672M' },
    { sector: 'Technology', percentage: '22', exposure: '$528M' },
    { sector: 'Infrastructure', percentage: '18', exposure: '$432M' },
    { sector: 'Healthcare', percentage: '15', exposure: '$360M' },
    { sector: 'Mining', percentage: '12', exposure: '$288M' },
    { sector: 'Retail', percentage: '5', exposure: '$120M' },
  ],
  wallet_summary: { total_opportunity: '$180M', avg_utilisation: '62%', top_products: [{ product: 'Structured Finance', opportunity: '$65M' }, { product: 'FX Hedging', opportunity: '$42M' }, { product: 'Trade Finance', opportunity: '$38M' }, { product: 'Project Finance', opportunity: '$35M' }] },
}

function parseAgentResponse(result: any) {
  if (!result) return null
  if (result?.success === false) return null

  // Try multiple paths to find the data
  let d = result?.response?.result ?? result?.result ?? result?.response
  if (!d) {
    // Check if top-level result has dashboard fields directly
    if (result?.portfolio_summary || result?.top_opportunities || result?.executive_summary) d = result
    else return null
  }

  // Handle string responses (agent may return stringified JSON)
  if (typeof d === 'string') {
    try { d = JSON.parse(d) } catch {
      const p = parseLLMJson(d)
      if (p && typeof p === 'object') d = p; else return null
    }
  }

  // Unwrap nested result objects
  if (d?.result && typeof d.result === 'object' && !Array.isArray(d.result)) d = d.result
  if (d?.response?.result && typeof d.response.result === 'object') d = d.response.result

  // Handle case where text field contains JSON
  if (d?.text && typeof d.text === 'string') {
    try {
      const textParsed = JSON.parse(d.text)
      if (textParsed && typeof textParsed === 'object') d = textParsed
    } catch {
      const p = parseLLMJson(d.text)
      if (p && typeof p === 'object' && (p.portfolio_summary || p.top_opportunities || p.executive_summary)) d = p
    }
  }

  // Handle message field containing JSON
  if (d?.message && typeof d.message === 'string') {
    try {
      const msgParsed = JSON.parse(d.message)
      if (msgParsed && typeof msgParsed === 'object') d = msgParsed
    } catch {
      const p = parseLLMJson(d.message)
      if (p && typeof p === 'object' && (p.portfolio_summary || p.top_opportunities || p.executive_summary)) d = p
    }
  }

  return d
}

class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; error: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props)
    this.state = { hasError: false, error: '' }
  }
  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error: error.message }
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-background text-foreground">
          <div className="text-center p-8 max-w-md">
            <h2 className="text-xl font-semibold mb-2">Something went wrong</h2>
            <p className="text-muted-foreground mb-4 text-sm">{this.state.error}</p>
            <button onClick={() => this.setState({ hasError: false, error: '' })} className="px-4 py-2 bg-primary text-primary-foreground rounded-md text-sm">Try again</button>
          </div>
        </div>
      )
    }
    return this.props.children
  }
}

export default function Page() {
  const [activePage, setActivePage] = useState<NavPage>('dashboard')
  const [dashboardData, setDashboardData] = useState<any>(null)
  const [loading, setLoading] = useState(false)
  const [selectedCompany, setSelectedCompany] = useState<any>(null)
  const [activeAgentId, setActiveAgentId] = useState<string | null>(null)
  const [sampleMode, setSampleMode] = useState(false)
  const [lastRefresh, setLastRefresh] = useState<string>('')
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const effectiveData = sampleMode ? SAMPLE_DATA : dashboardData

  const hasAutoLoaded = useRef(false)

  const refreshInsights = useCallback(async () => {
    setLoading(true)
    setError(null)
    setActiveAgentId(MANAGER_AGENT_ID)
    try {
      const result = await callAIAgent(
        `You are the Dashboard Insight Coordinator for a commercial banking RM co-pilot. Search the ENTIRE knowledge base thoroughly - look through ALL uploaded documents and files for company data, financial filings, trade signals, news events, ownership records, and director information.

CRITICAL RULES:
- ONLY use data that exists in the uploaded knowledge base files. Do NOT invent, fabricate, or use any external/internet data.
- Every company name, sector, figure, and metric MUST come directly from the uploaded files.
- If a field has no data in the knowledge base, omit it rather than making something up.

Generate a comprehensive dashboard payload with these sections using ONLY data found in the knowledge base:

1. **executive_summary**: A 2-3 sentence overview of the portfolio health based on the actual companies and financial data found in the knowledge base.

2. **portfolio_summary**: Extract from the uploaded files:
   - total_exposure: Sum or estimate total exposure from financial/filings data
   - active_clients: Count of companies found in the knowledge base
   - avg_wallet_utilisation: Calculate from financial and trade data if available
   - pipeline_value: Estimate from trade signals and filings if available
   - risk_alerts_count: Count of risk signals found in news/events data

3. **top_opportunities**: Identify 5-8 companies from the knowledge base with highest wallet growth potential. For each: company_name (exact name from the files), sector, estimated_wallet, confidence (High/Medium/Low), recommended_action, justification.

4. **risk_alerts**: Identify 3-6 risk signals from news/events and trade signal data. For each: severity (High/Medium/Low), company (exact name from the files), description, source, recommended_action.

5. **prospects**: Identify 4-6 companies that could be better served. For each: company_name, sector, estimated_wallet, rationale, suggested_approach.

6. **sector_distribution**: Group companies by sector with percentage and exposure for each sector.

7. **wallet_summary**:
   - total_opportunity: Total estimated wallet opportunity
   - avg_utilisation: Average wallet utilisation percentage
   - top_products: Array of product opportunities with product name and opportunity value

Return ONLY companies and data that exist in the knowledge base. Do NOT generate fictional companies or data.`,
        MANAGER_AGENT_ID
      )
      const parsed = parseAgentResponse(result)
      if (parsed) {
        setDashboardData(parsed)
        setLastRefresh(new Date().toLocaleTimeString())
      } else {
        setError('Failed to parse dashboard data. Try again or toggle Sample Data.')
      }
    } catch {
      setError('Failed to load insights. Please try again or toggle Sample Data.')
    }
    setActiveAgentId(null)
    setLoading(false)
  }, [])

  // Auto-trigger refresh on mount to load real KB data
  useEffect(() => {
    if (!hasAutoLoaded.current && !sampleMode) {
      hasAutoLoaded.current = true
      refreshInsights()
    }
  }, [refreshInsights, sampleMode])

  const handleCompanyClick = useCallback((company: any) => {
    setSelectedCompany(company)
    setActivePage('client360')
    setSidebarOpen(false)
  }, [])

  const handleNavClick = useCallback((page: NavPage) => {
    setActivePage(page)
    setSidebarOpen(false)
  }, [])

  return (
    <ErrorBoundary>
      <div className="min-h-screen bg-background text-foreground flex">
        {/* Mobile sidebar overlay */}
        {sidebarOpen && <div className="fixed inset-0 bg-black/50 z-30 lg:hidden" onClick={() => setSidebarOpen(false)} />}

        {/* Sidebar */}
        <aside className={`fixed lg:static inset-y-0 left-0 z-40 w-60 bg-card border-r border-border flex flex-col transition-transform duration-300 ${sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}`}>
          <div className="p-5 border-b border-border">
            <h1 className="font-serif text-lg font-semibold text-foreground tracking-wide">DeloitteRM</h1>
            <p className="text-xs font-sans text-accent tracking-widest uppercase mt-0.5">Co-Pilot</p>
          </div>

          <nav className="flex-1 p-3 space-y-1">
            {NAV_ITEMS.map(item => (
              <button key={item.key} onClick={() => handleNavClick(item.key)} className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-sans transition-colors ${activePage === item.key ? 'bg-accent/15 text-accent' : 'text-muted-foreground hover:text-foreground hover:bg-secondary/50'}`}>
                {item.icon}
                <span>{item.label}</span>
              </button>
            ))}
          </nav>

          <Separator />

          <div className="p-4">
            <span className="text-xs font-sans text-muted-foreground uppercase tracking-wide">AI Agents</span>
            <ScrollArea className="h-[180px] mt-2">
              <div className="space-y-1.5 pr-2">
                {AGENTS.map(agent => (
                  <div key={agent.id} className="flex items-center gap-2 py-1">
                    <div className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${activeAgentId === agent.id ? 'bg-emerald-400 animate-pulse' : 'bg-muted-foreground/30'}`} />
                    <div className="min-w-0">
                      <p className="text-xs font-sans text-foreground truncate">{agent.name}</p>
                      <p className="text-xs font-sans text-muted-foreground truncate">{agent.purpose}</p>
                    </div>
                  </div>
                ))}
              </div>
            </ScrollArea>
          </div>
        </aside>

        {/* Main Content */}
        <main className="flex-1 flex flex-col min-w-0">
          <header className="border-b border-border bg-card px-4 sm:px-6 py-3 flex items-center justify-between flex-shrink-0">
            <div className="flex items-center gap-3">
              <button onClick={() => setSidebarOpen(!sidebarOpen)} className="lg:hidden p-1 text-muted-foreground hover:text-foreground">
                {sidebarOpen ? <RiCloseLine className="w-5 h-5" /> : <RiMenuLine className="w-5 h-5" />}
              </button>
              <div>
                <h2 className="font-serif text-base font-semibold text-foreground">{NAV_ITEMS.find(n => n.key === activePage)?.label ?? 'Dashboard'}</h2>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-sans text-muted-foreground">RM: Sarah Mitchell</span>
                  {lastRefresh && <span className="text-xs font-sans text-muted-foreground">| Last refresh: {lastRefresh}</span>}
                </div>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-2">
                <span className="text-xs font-sans text-muted-foreground hidden sm:inline">Sample Data</span>
                <Switch checked={sampleMode} onCheckedChange={setSampleMode} />
              </div>
              <Button onClick={refreshInsights} disabled={loading} variant="outline" size="sm" className="font-sans text-xs border-accent text-accent hover:bg-accent/10">
                {loading ? <RiLoader4Line className="w-4 h-4 mr-1 animate-spin" /> : <RiRefreshLine className="w-4 h-4 mr-1" />}
                <span className="hidden sm:inline">Refresh Insights</span>
              </Button>
              {activeAgentId && (
                <Badge variant="outline" className="text-xs font-sans text-emerald-400 border-emerald-800 animate-pulse">
                  <RiPulseLine className="w-3 h-3 mr-1" />Processing
                </Badge>
              )}
            </div>
          </header>

          {error && (
            <div className="mx-4 sm:mx-6 mt-3 p-3 rounded-lg bg-destructive/10 border border-destructive/30 text-sm font-sans text-red-400">
              {error}
            </div>
          )}

          <div className="flex-1 overflow-y-auto p-4 sm:p-6">
            {activePage === 'dashboard' && (
              <DashboardSection dashboardData={effectiveData} loading={loading} onCompanyClick={handleCompanyClick} />
            )}
            {activePage === 'client360' && (
              <Client360Section company={selectedCompany} allData={effectiveData} />
            )}
            {activePage === 'prospects' && (
              <ProspectsSection prospectsData={effectiveData} loading={loading} onCompanyClick={handleCompanyClick} />
            )}
            {activePage === 'risk' && (
              <RiskMonitorSection riskData={effectiveData} loading={loading} onCompanyClick={handleCompanyClick} />
            )}
            {activePage === 'plans' && (
              <AccountPlansSection companies={[]} allData={effectiveData} />
            )}
          </div>
        </main>
      </div>
    </ErrorBoundary>
  )
}
