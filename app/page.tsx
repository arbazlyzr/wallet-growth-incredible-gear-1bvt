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
const WEB_RESEARCH_AGENT_ID = '69b8e4c461719483452b2061'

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
  { id: WEB_RESEARCH_AGENT_ID, name: 'Web Research', purpose: 'KB + Web search (Perplexity)' },
]

// RM Portfolio assignments from rm_portfolio.pdf
const RM_ASSIGNMENTS: Record<string, string> = {
  'BP P.L.C.': 'David Walsh', 'SHELL PLC': 'Michael Roberts', 'TROTT CP LIMITED': 'Sarah Chen',
  'BARCLAYS PLC': 'James Mitchell', 'LLOYDS BANKING GROUP PLC': 'David Walsh', 'UNILEVER PLC': 'James Mitchell',
  'TESCO PLC': 'James Mitchell', 'SAINSBURY BRIDGECO HOLDCO LIMITED': 'Sarah Chen', 'MARKS AND SPENCER P.L.C.': 'Sarah Chen',
  'VODAFONE LIMITED': 'Michael Roberts', 'BT GROUP PLC': 'Sarah Chen', 'ASTRAZENECA PLC': 'Emma Thompson',
  'GSK PLC': 'Emma Thompson', 'DIAGEO PLC': 'Michael Roberts', 'ROLLS-ROYCE PLC': 'Sarah Chen',
  'BAE SYSTEMS PLC': 'Sarah Chen', 'RIO TINTO PLC': 'David Walsh', 'ANGLO AMERICAN PLC': 'Michael Roberts',
  'GLENCORE LIMITED': 'David Walsh', 'DELIVEROO LIMITED': 'James Mitchell', 'WISE PLC': 'James Mitchell',
  'FLUTTER ENTERTAINMENT UK LIMITED': 'Sarah Chen', 'COMPASS GROUP PLC': 'Sarah Chen', 'NATIONAL GRID PLC': 'Michael Roberts',
  'SSE PLC': 'Emma Thompson', 'PRUDENTIAL PUBLIC LIMITED COMPANY': 'David Walsh', 'AVIVA PLC': 'James Mitchell',
  'RELX PLC': 'Sarah Chen', 'EXPERIAN LIMITED': 'Michael Roberts',
}

// Client products from client_products.pdf
const CLIENT_PRODUCTS: Record<string, string[]> = {
  'BP P.L.C.': ['Trade Finance', 'Working Capital Loan'], 'SHELL PLC': ['Cash Management'],
  'TROTT CP LIMITED': ['Working Capital Loan'], 'BARCLAYS PLC': ['Trade Finance', 'FX Hedging'],
  'LLOYDS BANKING GROUP PLC': ['FX Hedging', 'Trade Finance'], 'UNILEVER PLC': ['FX Hedging'],
  'TESCO PLC': ['Working Capital Loan'], 'SAINSBURY BRIDGECO HOLDCO LIMITED': ['Working Capital Loan'],
  'MARKS AND SPENCER P.L.C.': ['Cash Management', 'FX Hedging', 'Trade Finance'],
  'VODAFONE LIMITED': ['FX Hedging', 'Working Capital Loan'], 'BT GROUP PLC': ['Trade Finance', 'Cash Management'],
  'ASTRAZENECA PLC': ['FX Hedging', 'Trade Finance', 'Cash Management'], 'GSK PLC': ['Cash Management'],
  'DIAGEO PLC': ['Trade Finance', 'Cash Management', 'FX Hedging'], 'ROLLS-ROYCE PLC': ['Working Capital Loan'],
  'BAE SYSTEMS PLC': ['FX Hedging'], 'RIO TINTO PLC': ['FX Hedging', 'Working Capital Loan'],
  'ANGLO AMERICAN PLC': ['Cash Management', 'Working Capital Loan'], 'GLENCORE LIMITED': ['Trade Finance'],
  'DELIVEROO LIMITED': ['Cash Management'], 'WISE PLC': ['FX Hedging', 'Cash Management', 'Trade Finance'],
  'FLUTTER ENTERTAINMENT UK LIMITED': ['Cash Management', 'FX Hedging'], 'COMPASS GROUP PLC': ['Working Capital Loan'],
  'NATIONAL GRID PLC': ['Cash Management'], 'SSE PLC': ['Cash Management'],
  'PRUDENTIAL PUBLIC LIMITED COMPANY': ['Trade Finance'], 'AVIVA PLC': ['Working Capital Loan'],
  'RELX PLC': ['Cash Management', 'FX Hedging'], 'EXPERIAN LIMITED': ['Cash Management'],
}

// Trade signals from trade_signals.pdf
const TRADE_SIGNALS: Record<string, { sector: string; signal: string }> = {
  'BP P.L.C.': { sector: 'General', signal: 'General UK trade activity' },
  'SHELL PLC': { sector: 'General', signal: 'General UK trade activity' },
  'BARCLAYS PLC': { sector: 'General', signal: 'General UK trade activity' },
  'TESCO PLC': { sector: 'Retail', signal: 'Increased import volumes' },
  'VODAFONE LIMITED': { sector: 'Telecom', signal: 'International infrastructure expansion' },
  'BT GROUP PLC': { sector: 'Telecom', signal: 'International infrastructure expansion' },
  'ASTRAZENECA PLC': { sector: 'Pharmaceutical', signal: 'Export growth in EU' },
}

const SAMPLE_DATA = {
  executive_summary: 'Portfolio of 30 UK-registered companies managed by 5 RMs (Sarah Chen: 9, Michael Roberts: 7, James Mitchell: 6, David Walsh: 5, Emma Thompson: 3). Active products include Cash Management (15), FX Hedging (14), Trade Finance (11), and Working Capital Loans (10). Key trade signals: TESCO PLC showing increased import volumes, VODAFONE LIMITED and BT GROUP PLC with international infrastructure expansion, ASTRAZENECA PLC with EU export growth. Risk alerts for GLENCORE LIMITED (dissolved) and MARKS AND SPENCER P.L.C. (converted-closed).',
  portfolio_summary: { total_exposure: '$4.8B', active_clients: '30', avg_wallet_utilisation: '58%', pipeline_value: '$620M', risk_alerts_count: '3' },
  top_opportunities: [
    { company_name: 'BP P.L.C.', sector: 'Energy', estimated_wallet: '$120M', confidence: 'High', recommended_action: 'Add Cash Management and FX Hedging to existing Trade Finance and Working Capital Loan', justification: 'Only 2 products active. RM: David Walsh. SIC 70100, active since 1909. High filing activity (25 recent filings) indicates active corporate actions.' },
    { company_name: 'SHELL PLC', sector: 'Energy', estimated_wallet: '$115M', confidence: 'High', recommended_action: 'Cross-sell Trade Finance, FX Hedging and Working Capital Loan alongside existing Cash Management', justification: 'Only 1 product active (Cash Management). RM: Michael Roberts. Major energy company with 19 recent filings.' },
    { company_name: 'ROLLS-ROYCE PLC', sector: 'Defence/Aerospace', estimated_wallet: '$85M', confidence: 'High', recommended_action: 'Add Trade Finance, FX Hedging and Cash Management to existing Working Capital Loan', justification: 'Only 1 product active. RM: Sarah Chen. SIC 25300/25620/28110. 25 recent filings including accounts and PSC changes.' },
    { company_name: 'GSK PLC', sector: 'Pharmaceutical', estimated_wallet: '$72M', confidence: 'High', recommended_action: 'Add FX Hedging, Trade Finance and Working Capital Loan to existing Cash Management', justification: 'Only 1 product active. RM: Emma Thompson. SIC 70100 with 22 recent capital filings indicating share activity.' },
    { company_name: 'NATIONAL GRID PLC', sector: 'Energy/Utilities', estimated_wallet: '$68M', confidence: 'Medium', recommended_action: 'Add Trade Finance, FX Hedging and Working Capital Loan to existing Cash Management', justification: 'Only 1 product active. RM: Michael Roberts. SIC 70100 with 25 recent filings including capital and officer changes.' },
    { company_name: 'BAE SYSTEMS PLC', sector: 'Defence', estimated_wallet: '$65M', confidence: 'Medium', recommended_action: 'Add Trade Finance, Cash Management and Working Capital Loan to existing FX Hedging', justification: 'Only 1 product active. RM: Sarah Chen. Multi-SIC (25400/29100/30110/30300) defence company with 21 recent filings.' },
  ],
  risk_alerts: [
    { severity: 'High', company: 'GLENCORE LIMITED', description: 'Company status: DISSOLVED (2007-12-17). Dissolution filing (DS01) confirmed. Only product: Trade Finance. RM: David Walsh.', source: 'companies.pdf / filings.pdf', recommended_action: 'Immediate review of Trade Finance exposure. Initiate recovery proceedings. Contact RM David Walsh.' },
    { severity: 'Medium', company: 'MARKS AND SPENCER P.L.C.', description: 'Company status: CONVERTED-CLOSED (NF001553). Has 3 active products (Cash Management, FX Hedging, Trade Finance). RM: Sarah Chen.', source: 'companies.pdf / client_products.pdf', recommended_action: 'Verify successor entity. Update all 3 product agreements. RM Sarah Chen to schedule client review.' },
    { severity: 'Low', company: 'TESCO PLC', description: 'Retail sector showing increased import volumes (trade signal). Only 1 product active (Working Capital Loan). Monitor for covenant compliance.', source: 'trade_signals.pdf', recommended_action: 'RM James Mitchell to review Working Capital Loan terms. Consider adding FX Hedging for import exposure.' },
  ],
  prospects: [
    { company_name: 'DELIVEROO LIMITED', sector: 'General', estimated_wallet: '$32M', rationale: 'Recently incorporated (2021), only 1 product (Cash Management). 23 recent filings including restructuring activity. RM: James Mitchell.', suggested_approach: 'Add FX Hedging, Trade Finance and Working Capital Loan.' },
    { company_name: 'WISE PLC', sector: 'Financial Services', estimated_wallet: '$45M', rationale: 'Already has 3 products (FX Hedging, Cash Management, Trade Finance). Strong filing activity. RM: James Mitchell.', suggested_approach: 'Add Working Capital Loan and explore structured finance.' },
    { company_name: 'FLUTTER ENTERTAINMENT UK LIMITED', sector: 'Entertainment', estimated_wallet: '$28M', rationale: 'Recently incorporated (2024), 2 products (Cash Management, FX Hedging). Only 4 filings so far. RM: Sarah Chen.', suggested_approach: 'Add Trade Finance and Working Capital Loan as operations scale.' },
    { company_name: 'COMPASS GROUP PLC', sector: 'Services', estimated_wallet: '$55M', rationale: 'Only 1 product (Working Capital Loan) despite being a major company since 2000. 24 recent filings. RM: Sarah Chen.', suggested_approach: 'Add Cash Management, FX Hedging and Trade Finance for global operations.' },
  ],
  sector_distribution: [
    { sector: 'General', percentage: '70', exposure: '$3,360M' },
    { sector: 'Retail', percentage: '7', exposure: '$336M' },
    { sector: 'Telecom', percentage: '7', exposure: '$336M' },
    { sector: 'Pharmaceutical', percentage: '7', exposure: '$336M' },
    { sector: 'Other', percentage: '9', exposure: '$432M' },
  ],
  wallet_summary: { total_opportunity: '$420M', avg_utilisation: '58%', top_products: [{ product: 'Cash Management', opportunity: '$150M' }, { product: 'FX Hedging', opportunity: '$140M' }, { product: 'Trade Finance', opportunity: '$110M' }, { product: 'Working Capital Loan', opportunity: '$100M' }] },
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
        `You are the Dashboard Insight Coordinator for a commercial banking RM co-pilot. Search the ENTIRE knowledge base for data about our portfolio companies.

UPLOADED DATA FILES IN KNOWLEDGE BASE:
1. companies.pdf: 30 companies with company_number, name, status, created date, city, country, SIC code
2. filings.pdf: ~600 filing records with company_number, type (SH01-SH06, AA, AP01, TM01, CS01, etc.), category (capital, officers, accounts, etc.), date
3. trade_signals.pdf: 30 records with company_number, company_name, sector (General/Retail/Telecom/Pharmaceutical), trade_signal
4. rm_portfolio.pdf: 30 RM assignments with rm_name (David Walsh, Michael Roberts, Sarah Chen, James Mitchell, Emma Thompson), company_number, company_name
5. client_products.pdf: 47 product records with company_number, company_name, product (Cash Management, FX Hedging, Trade Finance, Working Capital Loan)

THE 30 PORTFOLIO COMPANIES:
BP P.L.C., SHELL PLC, TROTT CP LIMITED, BARCLAYS PLC, LLOYDS BANKING GROUP PLC, UNILEVER PLC, TESCO PLC, SAINSBURY BRIDGECO HOLDCO LIMITED, MARKS AND SPENCER P.L.C., VODAFONE LIMITED, BT GROUP PLC, ASTRAZENECA PLC, GSK PLC, DIAGEO PLC, ROLLS-ROYCE PLC, BAE SYSTEMS PLC, RIO TINTO PLC, ANGLO AMERICAN PLC, GLENCORE LIMITED, DELIVEROO LIMITED, WISE PLC, FLUTTER ENTERTAINMENT UK LIMITED, COMPASS GROUP PLC, NATIONAL GRID PLC, SSE PLC, PRUDENTIAL PUBLIC LIMITED COMPANY, AVIVA PLC, RELX PLC, EXPERIAN LIMITED

CRITICAL: ONLY use companies and data from the uploaded files. Do NOT invent data or use external sources.

KEY FACTS:
- GLENCORE LIMITED status: dissolved (risk alert)
- MARKS AND SPENCER P.L.C. status: converted-closed (risk alert)
- Products available: Cash Management (15 clients), FX Hedging (14), Trade Finance (11), Working Capital Loan (10)
- Trade signals: TESCO/Ocado = Increased import volumes, VODAFONE/BT = International infrastructure expansion, ASTRAZENECA = Export growth in EU

Generate dashboard payload:
1. **executive_summary**: 2-3 sentences about portfolio health
2. **portfolio_summary**: { total_exposure, active_clients: "30", avg_wallet_utilisation, pipeline_value, risk_alerts_count }
3. **top_opportunities**: 5-8 companies with fewest products that could be cross-sold more. Include company_name, sector, estimated_wallet, confidence, recommended_action, justification
4. **risk_alerts**: Include GLENCORE (dissolved), M&S (converted-closed), plus any from trade signals. Each: severity, company, description, source, recommended_action
5. **prospects**: 4-6 companies with growth potential. Each: company_name, sector, estimated_wallet, rationale, suggested_approach
6. **sector_distribution**: Group by sector from trade_signals.pdf with percentage and exposure
7. **wallet_summary**: { total_opportunity, avg_utilisation, top_products based on Cash Management/FX Hedging/Trade Finance/Working Capital Loan }`,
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
                  <span className="text-xs font-sans text-muted-foreground">Portfolio: 30 Companies | 5 RMs</span>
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
              <DashboardSection dashboardData={effectiveData} loading={loading} onCompanyClick={handleCompanyClick} chatAgentId={CHAT_AGENT_ID} webResearchAgentId={WEB_RESEARCH_AGENT_ID} />
            )}
            {activePage === 'client360' && (
              <Client360Section company={selectedCompany} allData={effectiveData} rmAssignments={RM_ASSIGNMENTS} clientProducts={CLIENT_PRODUCTS} tradeSignals={TRADE_SIGNALS} webResearchAgentId={WEB_RESEARCH_AGENT_ID} />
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
