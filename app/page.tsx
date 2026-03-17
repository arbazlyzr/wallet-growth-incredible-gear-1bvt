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
  executive_summary: 'Portfolio health remains strong with total exposure of $4.8B across 30 active clients spanning Energy, Banking, Pharmaceuticals, Defence, Mining and Consumer sectors. High-confidence cross-sell opportunities identified for BP P.L.C., SHELL PLC, BARCLAYS PLC, and NATIONAL GRID PLC. Risk alerts flagged for GLENCORE LIMITED (dissolved status) and MARKS AND SPENCER P.L.C. (converted-closed status).',
  portfolio_summary: { total_exposure: '$4.8B', active_clients: '30', avg_wallet_utilisation: '58%', pipeline_value: '$620M', risk_alerts_count: '3' },
  top_opportunities: [
    { company_name: 'BP P.L.C.', sector: 'Energy', estimated_wallet: '$120M', confidence: 'High', recommended_action: 'Cross-sell structured finance and commodity hedging products', justification: 'Major energy company (SIC 70100) active since 1909 with significant capex requirements for energy transition' },
    { company_name: 'SHELL PLC', sector: 'Energy', estimated_wallet: '$115M', confidence: 'High', recommended_action: 'Introduce project finance and FX hedging solutions', justification: 'Global energy major with diversified operations requiring sophisticated treasury and trade finance solutions' },
    { company_name: 'BARCLAYS PLC', sector: 'Banking', estimated_wallet: '$85M', confidence: 'High', recommended_action: 'Offer interbank lending and structured products', justification: 'Major UK bank (SIC 64191) headquartered in London with extensive financial services operations since 1896' },
    { company_name: 'ASTRAZENECA PLC', sector: 'Pharmaceuticals', estimated_wallet: '$72M', confidence: 'High', recommended_action: 'FX hedging and R&D project finance', justification: 'Global pharma company in Cambridge with multi-SIC operations (21100, 21200, 46460, 72110) indicating diversified revenue streams' },
    { company_name: 'NATIONAL GRID PLC', sector: 'Energy/Utilities', estimated_wallet: '$68M', confidence: 'Medium', recommended_action: 'Infrastructure project finance and green bonds', justification: 'Major utility company (SIC 70100) with significant infrastructure investment pipeline' },
    { company_name: 'RIO TINTO PLC', sector: 'Mining', estimated_wallet: '$65M', confidence: 'Medium', recommended_action: 'Commodity hedging and trade finance facilities', justification: 'Global mining giant headquartered in London with extensive commodity exposure requiring hedging solutions' },
  ],
  risk_alerts: [
    { severity: 'High', company: 'GLENCORE LIMITED', description: 'Company status: DISSOLVED. Ceased operations as of 2007-12-17. Potential exposure write-down required.', source: 'Companies House', recommended_action: 'Immediate review of any outstanding exposure. Initiate recovery proceedings if applicable.' },
    { severity: 'Medium', company: 'MARKS AND SPENCER P.L.C.', description: 'Company status: CONVERTED-CLOSED. Entity restructuring may impact existing banking relationships.', source: 'Companies House', recommended_action: 'Verify successor entity and update banking agreements. Schedule client review meeting.' },
    { severity: 'Low', company: 'TESCO PLC', description: 'Retail sector under pressure from changing consumer patterns. Monitor revenue trends and covenant compliance.', source: 'Market Intelligence', recommended_action: 'Review covenant terms and schedule quarterly review with treasury team.' },
  ],
  prospects: [
    { company_name: 'DELIVEROO LIMITED', sector: 'Financial Services/Technology', estimated_wallet: '$32M', rationale: 'Recently incorporated (2021) fintech-adjacent company with SIC 64209, currently underbanked with growth potential', suggested_approach: 'Offer growth capital, FX hedging for international expansion, and working capital facilities' },
    { company_name: 'WISE PLC', sector: 'Financial Services', estimated_wallet: '$45M', rationale: 'Global payments company (SIC 64205) incorporated 2021 with significant FX flows and international treasury needs', suggested_approach: 'Lead with FX solutions and correspondent banking services' },
    { company_name: 'FLUTTER ENTERTAINMENT UK LIMITED', sector: 'Entertainment/Services', estimated_wallet: '$28M', rationale: 'Recently incorporated (2024) UK entity of major entertainment group, likely establishing UK banking relationships', suggested_approach: 'Offer comprehensive corporate banking package including cash management and payment solutions' },
    { company_name: 'COMPASS GROUP PLC', sector: 'Services/Hospitality', estimated_wallet: '$55M', rationale: 'Major services company (SIC 70100) based in Chertsey with global operations since 2000', suggested_approach: 'Multi-currency cash management and trade finance for global food services operations' },
  ],
  sector_distribution: [
    { sector: 'Energy/Utilities', percentage: '20', exposure: '$960M' },
    { sector: 'Banking/Financial Services', percentage: '17', exposure: '$816M' },
    { sector: 'Pharmaceuticals/Healthcare', percentage: '13', exposure: '$624M' },
    { sector: 'Mining/Resources', percentage: '13', exposure: '$624M' },
    { sector: 'Defence/Aerospace', percentage: '10', exposure: '$480M' },
    { sector: 'Consumer/Retail', percentage: '10', exposure: '$480M' },
    { sector: 'Telecommunications', percentage: '7', exposure: '$336M' },
    { sector: 'Insurance/Financial', percentage: '7', exposure: '$336M' },
    { sector: 'Technology/Services', percentage: '3', exposure: '$144M' },
  ],
  wallet_summary: { total_opportunity: '$420M', avg_utilisation: '58%', top_products: [{ product: 'Structured Finance', opportunity: '$95M' }, { product: 'FX Hedging', opportunity: '$78M' }, { product: 'Trade Finance', opportunity: '$65M' }, { product: 'Project Finance', opportunity: '$62M' }, { product: 'Commodity Hedging', opportunity: '$55M' }, { product: 'Cash Management', opportunity: '$45M' }] },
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
        `You are the Dashboard Insight Coordinator for a commercial banking RM co-pilot. Search the ENTIRE knowledge base thoroughly for all data about these specific companies from our portfolio.

THE ONLY COMPANIES IN OUR PORTFOLIO (from companies.pdf):
BP P.L.C., SHELL PLC, TROTT CP LIMITED, BARCLAYS PLC, LLOYDS BANKING GROUP PLC, UNILEVER PLC, TESCO PLC, SAINSBURY BRIDGECO HOLDCO LIMITED, MARKS AND SPENCER P.L.C., VODAFONE LIMITED, BT GROUP PLC, ASTRAZENECA PLC, GSK PLC, DIAGEO PLC, ROLLS-ROYCE PLC, BAE SYSTEMS PLC, RIO TINTO PLC, ANGLO AMERICAN PLC, GLENCORE LIMITED, DELIVEROO LIMITED, WISE PLC, FLUTTER ENTERTAINMENT UK LIMITED, COMPASS GROUP PLC, NATIONAL GRID PLC, SSE PLC, PRUDENTIAL PUBLIC LIMITED COMPANY, AVIVA PLC, RELX PLC, EXPERIAN LIMITED

CRITICAL RULES:
- ONLY use companies from the list above. Do NOT invent or use any other company names.
- ONLY use data that exists in the uploaded knowledge base files. Do NOT use external/internet data.
- Every company name MUST match exactly as listed above.
- If a field has no data in the knowledge base, omit it rather than making something up.

Generate a comprehensive dashboard payload with these sections:

1. **executive_summary**: A 2-3 sentence overview of the portfolio health based on the companies listed above and any financial data found in the knowledge base.

2. **portfolio_summary**: { total_exposure, active_clients: "30", avg_wallet_utilisation, pipeline_value, risk_alerts_count }

3. **top_opportunities**: Identify 5-8 companies FROM THE LIST ABOVE with highest wallet growth potential. For each: company_name (EXACT name from list above), sector, estimated_wallet, confidence (High/Medium/Low), recommended_action, justification.

4. **risk_alerts**: Identify 3-6 risk signals. Note: GLENCORE LIMITED has status "dissolved" and MARKS AND SPENCER P.L.C. has status "converted-closed". For each: severity (High/Medium/Low), company (EXACT name from list above), description, source, recommended_action.

5. **prospects**: Identify 4-6 companies FROM THE LIST ABOVE that could be better served. For each: company_name, sector, estimated_wallet, rationale, suggested_approach.

6. **sector_distribution**: Group the 30 companies by sector with percentage and exposure for each sector.

7. **wallet_summary**: { total_opportunity, avg_utilisation, top_products: [{ product, opportunity }] }

Return ONLY companies from the list above. Do NOT generate fictional companies.`,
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
