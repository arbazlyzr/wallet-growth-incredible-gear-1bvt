'use client'

import React, { useState, useRef, useEffect, useMemo } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Separator } from '@/components/ui/separator'
import { callAIAgent } from '@/lib/aiAgent'
import parseLLMJson from '@/lib/jsonParser'
import {
  RiSendPlaneLine, RiRobotLine, RiUser3Line, RiLoader4Line,
  RiChatSmile2Line, RiBuilding2Line, RiLineChartLine, RiTeamLine,
  RiNewspaperLine, RiSignalTowerLine, RiSparklingLine, RiCheckDoubleLine,
  RiArrowRightSLine, RiFileListLine, RiPulseLine, RiRefreshLine,
  RiBarChartBoxLine, RiShieldCheckLine, RiStarLine, RiGlobalLine
} from 'react-icons/ri'

const CHAT_AGENT_ID = '69b869c10472dd578e2f929a'

interface Client360Props {
  company: any
  allData: any
  rmAssignments?: Record<string, string>
  clientProducts?: Record<string, string[]>
  tradeSignals?: Record<string, { sector: string; signal: string }>
  webResearchAgentId?: string
}

interface ChatMsg {
  role: 'user' | 'assistant' | 'system'
  content: string
  parsed?: any
  agentStep?: string
  source?: string
}

function formatInline(text: string): any {
  const parts = text.split(/\*\*(.*?)\*\*/g)
  if (parts.length === 1) return text
  return parts.map((part, i) => i % 2 === 1 ? <strong key={i} className="font-semibold text-foreground">{part}</strong> : part)
}

function renderMarkdown(text: string) {
  if (!text) return null
  return (
    <div className="space-y-1">
      {text.split('\n').map((line, i) => {
        if (line.startsWith('### ')) return <h4 key={i} className="font-medium text-xs mt-2 mb-1 font-serif text-foreground">{line.slice(4)}</h4>
        if (line.startsWith('## ')) return <h3 key={i} className="font-medium text-sm mt-2 mb-1 font-serif text-foreground">{line.slice(3)}</h3>
        if (line.startsWith('# ')) return <h2 key={i} className="font-semibold text-sm mt-3 mb-1 font-serif text-foreground">{line.slice(2)}</h2>
        if (line.startsWith('- ') || line.startsWith('* ')) return <li key={i} className="ml-4 list-disc text-sm font-sans text-muted-foreground">{formatInline(line.slice(2))}</li>
        if (/^\d+\.\s/.test(line)) return <li key={i} className="ml-4 list-decimal text-sm font-sans text-muted-foreground">{formatInline(line.replace(/^\d+\.\s/, ''))}</li>
        if (!line.trim()) return <div key={i} className="h-1" />
        return <p key={i} className="text-sm font-sans text-muted-foreground leading-relaxed">{formatInline(line)}</p>
      })}
    </div>
  )
}

// Robust response parser that handles all agent response shapes
function parseAgentResponse(result: any) {
  if (!result) return null

  let d = result?.response?.result ?? result?.result ?? result?.response
  if (!d && result?.success === false) return null
  if (result?.answer || result?.data_points) d = result
  if (!d) return null

  if (typeof d === 'string') {
    try { d = JSON.parse(d) } catch {
      const p = parseLLMJson(d)
      if (p && typeof p === 'object') d = p
      else return { answer: d, data_points: [], recommendations: [], suggested_followups: [], confidence: '' }
    }
  }

  if (d?.result && typeof d.result === 'object' && !Array.isArray(d.result)) d = d.result
  if (d?.response?.result && typeof d.response.result === 'object') d = d.response.result

  if (d?.text && typeof d.text === 'string') {
    try {
      const tp = JSON.parse(d.text)
      if (tp && typeof tp === 'object') d = tp
    } catch {
      const p = parseLLMJson(d.text)
      if (p && typeof p === 'object' && (p.answer || p.data_points)) d = p
      else if (!d.answer) d = { ...d, answer: d.text }
    }
  }

  if (!d.answer && d?.message && typeof d.message === 'string') {
    try {
      const mp = JSON.parse(d.message)
      if (mp && typeof mp === 'object') d = mp
    } catch {
      d = { ...d, answer: d.message }
    }
  }

  if (d?.answer && typeof d.answer !== 'string') {
    d.answer = JSON.stringify(d.answer)
  }

  return d
}

function extractAnswer(result: any): string {
  if (!result) return ''
  const parsed = parseAgentResponse(result)
  if (parsed?.answer) return parsed.answer
  const raw = result?.response?.result
  if (typeof raw === 'string') return raw
  if (raw?.text) return raw.text
  if (raw?.message) return raw.message
  if (result?.response?.message) return result.response.message
  return ''
}

export default function Client360Section({ company, allData, rmAssignments, clientProducts, tradeSignals, webResearchAgentId }: Client360Props) {
  const [messages, setMessages] = useState<ChatMsg[]>([])
  const [input, setInput] = useState('')
  const [chatLoading, setChatLoading] = useState(false)
  const [activeTab, setActiveTab] = useState<string>('overview')
  const [useWebSearch, setUseWebSearch] = useState(false)
  const scrollRef = useRef<HTMLDivElement>(null)
  const companyName = company?.company_name ?? 'Select a Company'
  const prevCompanyRef = useRef<string>('')

  // Deep dive data loaded via agent
  const [deepDiveData, setDeepDiveData] = useState<Record<string, any>>({})
  const [deepDiveLoading, setDeepDiveLoading] = useState<Record<string, boolean>>({})

  // Agentic steps for visual flow
  const [agentSteps, setAgentSteps] = useState<string[]>([])
  const [isAgentWorking, setIsAgentWorking] = useState(false)

  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight
  }, [messages])

  // Extract company-specific data from allData (dashboard data already fetched from KB)
  const companyData = useMemo(() => {
    if (!allData || companyName === 'Select a Company') return null

    const nameLower = (companyName ?? '').toLowerCase()

    const topOps = Array.isArray(allData?.top_opportunities) ? allData.top_opportunities : []
    const risks = Array.isArray(allData?.risk_alerts) ? allData.risk_alerts : []
    const prospects = Array.isArray(allData?.prospects) ? allData.prospects : []
    const sectors = Array.isArray(allData?.sector_distribution) ? allData.sector_distribution : []
    const ws = allData?.wallet_summary

    const companyOps = topOps.filter((o: any) => (o?.company_name ?? '').toLowerCase() === nameLower)
    const companyRisks = risks.filter((r: any) => (r?.company ?? '').toLowerCase() === nameLower)
    const companyProspect = prospects.find((p: any) => (p?.company_name ?? '').toLowerCase() === nameLower)
    const companySector = company?.sector ?? companyOps[0]?.sector ?? companyProspect?.sector ?? ''
    const sectorInfo = sectors.find((s: any) => (s?.sector ?? '').toLowerCase() === (companySector ?? '').toLowerCase())

    // Get RM, products and trade signal from static data
    const rmName = rmAssignments?.[companyName] ?? ''
    const products = clientProducts?.[companyName] ?? []
    const tradeSignal = tradeSignals?.[companyName]

    return {
      opportunities: companyOps,
      risks: companyRisks,
      prospect: companyProspect,
      sector: companySector,
      sectorInfo,
      walletSummary: ws,
      executiveSummary: allData?.executive_summary,
      portfolioSummary: allData?.portfolio_summary,
      rmName,
      products,
      tradeSignal,
      hasData: companyOps.length > 0 || companyRisks.length > 0 || !!companyProspect || products.length > 0 || !!rmName
    }
  }, [allData, companyName, company, rmAssignments, clientProducts, tradeSignals])

  // When company changes, reset state and show dashboard data immediately
  useEffect(() => {
    if (companyName && companyName !== 'Select a Company' && companyName !== prevCompanyRef.current) {
      prevCompanyRef.current = companyName
      setMessages([])
      setDeepDiveData({})
      setAgentSteps([])
      setActiveTab('overview')
    }
  }, [companyName])

  // Deep dive: query KB agent for more detailed data on a specific topic
  const loadDeepDive = async (topic: string) => {
    if (deepDiveData[topic] || deepDiveLoading[topic] || companyName === 'Select a Company') return

    setDeepDiveLoading(prev => ({ ...prev, [topic]: true }))

    const prompts: Record<string, string> = {
      financials: `Search the knowledge base first for internal financial data, then search the web for the latest financial information about "${companyName}". This company is from our commercial banking portfolio.

INTERNAL KB FILES TO CHECK FIRST:
- filings.pdf: Contains filing records with company_number, type (SH01-SH06=capital, AA=accounts, AP01/TM01=officers, CS01=confirmation-statement), category, date
- client_products.pdf: Contains products (Cash Management, FX Hedging, Trade Finance, Working Capital Loan) for each company
- companies.pdf: Contains company_number, name, status, created date, city, country, SIC code

THEN SEARCH THE WEB FOR:
- Latest financial results, revenue, and earnings for ${companyName}
- Recent annual/quarterly reports and key financial metrics
- Stock price performance and market capitalisation
- Credit ratings and analyst financial outlook
- Recent financial news, acquisitions, or restructuring activity
- Debt levels, cash flow, and balance sheet highlights

Combine internal KB filing data with external web financial data. Return ALL data as structured data_points with metric, value, and source fields (indicate "KB" or the web source for each). Include: SIC code, filing types and dates, active products, company status from KB, plus revenue, market cap, credit rating, key financial metrics from web. Also return recommendations for RM action items based on the financial picture.`,
      ownership: `Look up the company "${companyName}" in the knowledge base. This company is from our portfolio.

UPLOADED FILES TO SEARCH:
- companies.pdf: Contains company_number, name, status, created date, city, country, SIC
- rm_portfolio.pdf: Contains rm_name (Relationship Manager), company_number, company_name
- filings.pdf: Contains PSC (persons-with-significant-control) filings, officer changes (AP01, TM01, CH01)

Return ALL ownership and governance data as structured data_points: company_number, incorporation date, city, country, SIC code, RM name, officer/PSC filing history. ONLY use data from uploaded files.`,
      news: `Search the knowledge base first for internal filing data, then search the web for the latest external news about "${companyName}". This company is from our commercial banking portfolio.

INTERNAL KB FILES TO CHECK FIRST:
- filings.pdf: Contains corporate filings (officer appointments AP01, resignations TM01, account filings AA, resolutions, address changes, etc.)
- trade_signals.pdf: Contains trade signals (sector activity, import volumes, infrastructure expansion, export growth)

THEN SEARCH THE WEB FOR:
- Latest news articles about ${companyName}
- Recent press releases and announcements
- Regulatory updates affecting this company
- Market analysis and analyst reports
- Industry trends relevant to this company's sector

Combine internal KB filing data with external web news. Return news_items with title, date, summary, source (indicate "KB Filing" or the web source), and url (empty for KB items). Also return data_points for key metrics and recommendations for RM action items.`,
      signals: `Look up the company "${companyName}" in the knowledge base. This company is from our portfolio.

UPLOADED FILES TO SEARCH:
- trade_signals.pdf: Contains company_number, company_name, sector (General/Retail/Telecom/Pharmaceutical), trade_signal (General UK trade activity, Increased import volumes, International infrastructure expansion, Export growth in EU)
- filings.pdf: Contains recent filing activity which indicates corporate health

Return the trade signal for this company and a summary of recent filing activity. ONLY use data from uploaded files.`
    }

    try {
      // Use Web Research Agent for news and financials tabs (Perplexity for KB + web search), Chat Agent for others
      const targetAgentId = (topic === 'news' || topic === 'financials') && webResearchAgentId ? webResearchAgentId : CHAT_AGENT_ID
      const result = await callAIAgent(prompts[topic] || '', targetAgentId)
      const parsed = parseAgentResponse(result)
      const answer = parsed?.answer || extractAnswer(result)
      setDeepDiveData(prev => ({ ...prev, [topic]: { ...parsed, answer } }))
    } catch {
      setDeepDiveData(prev => ({ ...prev, [topic]: { answer: 'Unable to load additional data. Try asking in the chat.', data_points: [] } }))
    }

    setDeepDiveLoading(prev => ({ ...prev, [topic]: false }))
  }

  const chatAgentId = useWebSearch && webResearchAgentId ? webResearchAgentId : CHAT_AGENT_ID

  const sendMessage = async (msg?: string) => {
    const text = msg ?? input
    if (!text.trim()) return
    const contextPrefix = useWebSearch
      ? (companyName !== 'Select a Company'
        ? `Search the knowledge base first, then search the web for the latest information about "${companyName}" from our portfolio. Knowledge base files: companies.pdf (company details, SIC, status), filings.pdf (filing history), trade_signals.pdf (sector, trade signals), rm_portfolio.pdf (RM assignment), client_products.pdf (active products: Cash Management, FX Hedging, Trade Finance, Working Capital Loan). Answer: `
        : `Search the knowledge base first, then search the web for the latest information. Our 30 portfolio companies include: BP P.L.C., SHELL PLC, BARCLAYS PLC, LLOYDS BANKING GROUP PLC, UNILEVER PLC, TESCO PLC, VODAFONE LIMITED, BT GROUP PLC, ASTRAZENECA PLC, GSK PLC, DIAGEO PLC, ROLLS-ROYCE PLC, BAE SYSTEMS PLC, RIO TINTO PLC, ANGLO AMERICAN PLC, DELIVEROO LIMITED, WISE PLC, COMPASS GROUP PLC, NATIONAL GRID PLC, SSE PLC, PRUDENTIAL PUBLIC LIMITED COMPANY, AVIVA PLC, RELX PLC, EXPERIAN LIMITED, and others. Knowledge base files: companies.pdf, filings.pdf, trade_signals.pdf, rm_portfolio.pdf, client_products.pdf. Answer: `)
      : (companyName !== 'Select a Company'
        ? `Regarding the company "${companyName}" from our portfolio. Search ALL uploaded files: companies.pdf (company details, SIC, status), filings.pdf (filing history), trade_signals.pdf (sector, trade signals), rm_portfolio.pdf (RM assignment), client_products.pdf (active products: Cash Management, FX Hedging, Trade Finance, Working Capital Loan). ONLY use data from uploaded files. Answer: `
        : 'Search all uploaded knowledge base files (companies.pdf, filings.pdf, trade_signals.pdf, rm_portfolio.pdf, client_products.pdf). Our 30 portfolio companies include: BP P.L.C., SHELL PLC, BARCLAYS PLC, LLOYDS BANKING GROUP PLC, UNILEVER PLC, TESCO PLC, VODAFONE LIMITED, BT GROUP PLC, ASTRAZENECA PLC, GSK PLC, DIAGEO PLC, ROLLS-ROYCE PLC, BAE SYSTEMS PLC, RIO TINTO PLC, ANGLO AMERICAN PLC, DELIVEROO LIMITED, WISE PLC, COMPASS GROUP PLC, NATIONAL GRID PLC, SSE PLC, PRUDENTIAL PUBLIC LIMITED COMPANY, AVIVA PLC, RELX PLC, EXPERIAN LIMITED, and others. ONLY use data from uploaded files. Answer: ')
    setMessages(prev => [...prev, { role: 'user', content: text }])
    setInput('')
    setChatLoading(true)
    try {
      const result = await callAIAgent(contextPrefix + text, chatAgentId)
      const parsed = parseAgentResponse(result)
      const answer = parsed?.answer || extractAnswer(result) || 'No response received.'
      const sourcesUsed = Array.isArray(parsed?.sources) ? parsed.sources.join(', ') : useWebSearch ? 'KB + Web' : 'Knowledge Base'
      setMessages(prev => [...prev, {
        role: 'assistant',
        content: answer,
        parsed,
        source: sourcesUsed
      }])
    } catch {
      setMessages(prev => [...prev, { role: 'assistant', content: 'An error occurred. Please try again.' }])
    }
    setChatLoading(false)
  }

  const tabs = [
    { key: 'overview', label: 'Overview', icon: <RiBarChartBoxLine className="w-3.5 h-3.5" /> },
    { key: 'financials', label: 'Financials', icon: <RiLineChartLine className="w-3.5 h-3.5" /> },
    { key: 'ownership', label: 'Ownership', icon: <RiTeamLine className="w-3.5 h-3.5" /> },
    { key: 'news', label: 'News', icon: <RiNewspaperLine className="w-3.5 h-3.5" /> },
    { key: 'signals', label: 'Signals', icon: <RiSignalTowerLine className="w-3.5 h-3.5" /> },
    { key: 'chat', label: 'AI Chat', icon: <RiChatSmile2Line className="w-3.5 h-3.5" /> },
  ]

  // Render overview tab with data already available from dashboard
  const renderOverviewTab = () => {
    if (!companyData || companyName === 'Select a Company') {
      return (
        <div className="p-6 text-center">
          <RiBuilding2Line className="w-12 h-12 text-muted-foreground mx-auto mb-3" />
          <p className="text-sm text-muted-foreground font-sans">Select a company from the Dashboard to view its 360 profile.</p>
        </div>
      )
    }

    return (
      <div className="p-5 space-y-5">
        {/* Company Profile Header */}
        <div className="p-4 rounded-lg border border-accent/20 bg-accent/5">
          <div className="flex items-start gap-2 mb-2">
            <RiSparklingLine className="w-4 h-4 text-accent mt-0.5 flex-shrink-0" />
            <span className="text-xs font-sans text-accent uppercase tracking-wide font-medium">Company Profile from Knowledge Base</span>
          </div>
          <div className="text-sm font-sans text-foreground leading-relaxed space-y-1">
            <p>Company <strong>{companyName}</strong> is in the <strong>{companyData.sector || companyData.tradeSignal?.sector || 'General'}</strong> sector.
            {companyData.rmName && <> Relationship Manager: <strong>{companyData.rmName}</strong>.</>}
            {companyData.sectorInfo && <> This sector represents <strong>{companyData.sectorInfo.percentage}%</strong> of the portfolio with <strong>{companyData.sectorInfo.exposure}</strong> exposure.</>}
            {companyData.opportunities.length > 0 && <> There {companyData.opportunities.length === 1 ? 'is' : 'are'} <strong>{companyData.opportunities.length}</strong> identified opportunity{companyData.opportunities.length !== 1 ? 'ies' : 'y'} for this client.</>}
            {companyData.risks.length > 0 && <> <strong>{companyData.risks.length}</strong> risk alert{companyData.risks.length !== 1 ? 's' : ''} require{companyData.risks.length === 1 ? 's' : ''} attention.</>}
            </p>
            {companyData.products.length > 0 && (
              <p>Active Products: <strong>{companyData.products.join(', ')}</strong></p>
            )}
            {companyData.tradeSignal && (
              <p>Trade Signal: <strong>{companyData.tradeSignal.signal}</strong></p>
            )}
          </div>
        </div>

        {/* Opportunities */}
        {companyData.opportunities.length > 0 && (
          <div>
            <h4 className="text-xs font-sans text-muted-foreground uppercase tracking-wide mb-2 flex items-center gap-1.5">
              <RiStarLine className="w-3.5 h-3.5 text-accent" /> Opportunities ({companyData.opportunities.length})
            </h4>
            <div className="space-y-2">
              {companyData.opportunities.map((op: any, i: number) => (
                <div key={i} className="p-3 rounded-lg border border-border bg-secondary/20">
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-sm font-sans font-medium text-foreground">{op?.recommended_action ?? ''}</span>
                    <span className="text-sm font-mono text-accent font-medium">{op?.estimated_wallet ?? ''}</span>
                  </div>
                  <div className="flex items-center gap-2 mb-1">
                    {op?.confidence && (
                      <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${
                        (op.confidence ?? '').toLowerCase().includes('high') ? 'bg-emerald-100 text-emerald-700 border border-emerald-200 dark:bg-emerald-900/30 dark:text-emerald-400 dark:border-emerald-800' :
                        (op.confidence ?? '').toLowerCase().includes('medium') ? 'bg-amber-100 text-amber-700 border border-amber-200 dark:bg-amber-900/30 dark:text-amber-400 dark:border-amber-800' :
                        'bg-secondary text-muted-foreground border border-border'
                      }`}>{op.confidence}</span>
                    )}
                  </div>
                  {op?.justification && <p className="text-xs font-sans text-muted-foreground">{op.justification}</p>}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Risk Alerts */}
        {companyData.risks.length > 0 && (
          <div>
            <h4 className="text-xs font-sans text-muted-foreground uppercase tracking-wide mb-2 flex items-center gap-1.5">
              <RiShieldCheckLine className="w-3.5 h-3.5 text-red-600 dark:text-red-400" /> Risk Alerts ({companyData.risks.length})
            </h4>
            <div className="space-y-2">
              {companyData.risks.map((r: any, i: number) => (
                <div key={i} className="p-3 rounded-lg border border-red-200 bg-red-50 dark:border-red-900/30 dark:bg-red-900/10">
                  <div className="flex items-center justify-between mb-1">
                    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${
                      (r?.severity ?? '').toLowerCase().includes('high') ? 'bg-red-100 text-red-700 border border-red-200 dark:bg-red-900/30 dark:text-red-400 dark:border-red-800' :
                      (r?.severity ?? '').toLowerCase().includes('medium') ? 'bg-amber-100 text-amber-700 border border-amber-200 dark:bg-amber-900/30 dark:text-amber-400 dark:border-amber-800' :
                      'bg-emerald-100 text-emerald-700 border border-emerald-200 dark:bg-emerald-900/30 dark:text-emerald-400 dark:border-emerald-800'
                    }`}>{r?.severity ?? 'Unknown'}</span>
                    {r?.source && <span className="text-xs font-sans text-muted-foreground">{r.source}</span>}
                  </div>
                  <p className="text-sm font-sans text-muted-foreground mt-1">{r?.description ?? ''}</p>
                  {r?.recommended_action && <p className="text-xs font-sans text-accent mt-2">{r.recommended_action}</p>}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Prospect Info */}
        {companyData.prospect && (
          <div>
            <h4 className="text-xs font-sans text-muted-foreground uppercase tracking-wide mb-2 flex items-center gap-1.5">
              <RiBuilding2Line className="w-3.5 h-3.5" /> Prospect Details
            </h4>
            <div className="p-3 rounded-lg border border-border bg-secondary/20">
              {companyData.prospect.estimated_wallet && (
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-sans text-muted-foreground">Estimated Wallet</span>
                  <span className="text-sm font-mono text-accent font-medium">{companyData.prospect.estimated_wallet}</span>
                </div>
              )}
              {companyData.prospect.rationale && <p className="text-sm font-sans text-muted-foreground">{companyData.prospect.rationale}</p>}
              {companyData.prospect.suggested_approach && <p className="text-xs font-sans text-accent mt-2">Approach: {companyData.prospect.suggested_approach}</p>}
            </div>
          </div>
        )}

        {/* No data fallback */}
        {!companyData.hasData && (
          <div className="p-4 rounded-lg border border-border bg-secondary/20 text-center">
            <p className="text-sm font-sans text-muted-foreground mb-3">
              No specific dashboard data available for {companyName}. Use the AI Chat tab or the deep-dive tabs to search the knowledge base for more details.
            </p>
            <Button onClick={() => setActiveTab('chat')} variant="outline" className="font-sans text-xs border-accent text-accent">
              <RiChatSmile2Line className="w-3.5 h-3.5 mr-1.5" />Ask AI Agent
            </Button>
          </div>
        )}
      </div>
    )
  }

  // Render deep-dive tab content (financials, ownership, news, signals)
  const renderDeepDiveTab = (tab: string) => {
    const deepData = deepDiveData[tab]
    const isLoading = deepDiveLoading[tab]

    return (
      <div className="p-5 space-y-4">
        {/* Show dashboard-level data first for context */}
        {tab === 'financials' && companyData?.opportunities && companyData.opportunities.length > 0 && (
          <div className="p-4 rounded-lg border border-accent/20 bg-accent/5">
            <div className="flex items-start gap-2 mb-2">
              <RiSparklingLine className="w-4 h-4 text-accent mt-0.5 flex-shrink-0" />
              <span className="text-xs font-sans text-accent uppercase tracking-wide font-medium">Financial Highlights from Dashboard</span>
            </div>
            <div className="space-y-1.5">
              {companyData.opportunities.map((op: any, i: number) => (
                <div key={i} className="flex items-center justify-between text-sm font-sans">
                  <span className="text-muted-foreground">{op?.recommended_action ?? ''}</span>
                  <span className="font-mono text-accent">{op?.estimated_wallet ?? ''}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {tab === 'news' && companyData?.risks && companyData.risks.length > 0 && (
          <div className="p-4 rounded-lg border border-red-200 bg-red-50 dark:border-red-900/20 dark:bg-red-900/5">
            <div className="flex items-start gap-2 mb-2">
              <RiShieldCheckLine className="w-4 h-4 text-red-600 dark:text-red-400 mt-0.5 flex-shrink-0" />
              <span className="text-xs font-sans text-red-600 dark:text-red-400 uppercase tracking-wide font-medium">Risk Signals from Dashboard</span>
            </div>
            <div className="space-y-1.5">
              {companyData.risks.map((r: any, i: number) => (
                <div key={i} className="text-sm font-sans">
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-red-600 dark:text-red-400 font-medium">{r?.severity ?? ''}</span>
                    <span className="text-muted-foreground">{r?.description ?? ''}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Deep dive agent data */}
        {isLoading && (
          <div className="space-y-4">
            <div className="flex items-center gap-3 text-accent">
              <RiLoader4Line className="w-5 h-5 animate-spin" />
              <div>
                <p className="text-sm font-sans font-medium">{tab === 'news' ? 'Searching KB + Web for latest news...' : tab === 'financials' ? 'Searching KB + Web for financial data...' : 'AI Agent is searching the knowledge base...'}</p>
                <p className="text-xs font-sans text-muted-foreground mt-0.5">{tab === 'news' ? `Fetching internal filings and web news for ${companyName}` : tab === 'financials' ? `Fetching internal filings and web financial data for ${companyName}` : `Extracting ${tab} data for ${companyName}`}</p>
              </div>
            </div>
            <div className="space-y-2">
              <div className="skeleton-shimmer h-4 w-full rounded" />
              <div className="skeleton-shimmer h-4 w-3/4 rounded" />
              <div className="skeleton-shimmer h-4 w-5/6 rounded" />
            </div>
          </div>
        )}

        {deepData && (
          <>
            {deepData.answer && (
              <div className="p-4 rounded-lg border border-accent/20 bg-accent/5">
                <div className="flex items-start gap-2 mb-2">
                  <RiSparklingLine className="w-4 h-4 text-accent mt-0.5 flex-shrink-0" />
                  <span className="text-xs font-sans text-accent uppercase tracking-wide font-medium">AI Deep Dive - {tab}</span>
                </div>
                <div className="text-sm font-sans text-foreground leading-relaxed">
                  {renderMarkdown(deepData.answer)}
                </div>
              </div>
            )}

            {Array.isArray(deepData.data_points) && deepData.data_points.length > 0 && (
              <div>
                <h4 className="text-xs font-sans text-muted-foreground uppercase tracking-wide mb-2 flex items-center gap-1.5">
                  <RiFileListLine className="w-3.5 h-3.5" /> Data Points ({deepData.data_points.length})
                </h4>
                <div className="space-y-1.5">
                  {deepData.data_points.map((dp: any, i: number) => (
                    <div key={i} className="flex items-center justify-between p-2.5 rounded-lg border border-border bg-secondary/20 hover:bg-secondary/30 transition-colors">
                      <span className="text-sm font-sans text-foreground">{dp?.metric ?? ''}</span>
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-mono text-accent font-medium">{dp?.value ?? ''}</span>
                        {dp?.source && <span className="text-xs font-sans text-muted-foreground px-1.5 py-0.5 rounded bg-muted/50">{dp.source}</span>}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {Array.isArray(deepData.news_items) && deepData.news_items.length > 0 && (
              <div>
                <h4 className="text-xs font-sans text-muted-foreground uppercase tracking-wide mb-2 flex items-center gap-1.5">
                  <RiNewspaperLine className="w-3.5 h-3.5" /> News ({deepData.news_items.length})
                </h4>
                <div className="space-y-2">
                  {deepData.news_items.map((n: any, i: number) => (
                    <div key={i} className="p-3 rounded-lg border border-border bg-secondary/20 hover:bg-secondary/30 transition-colors">
                      <div className="flex items-start justify-between gap-2 mb-1">
                        <span className="text-sm font-sans font-medium text-foreground">{n?.title ?? ''}</span>
                        {n?.date && <span className="text-xs font-sans text-muted-foreground whitespace-nowrap">{n.date}</span>}
                      </div>
                      <p className="text-xs font-sans text-muted-foreground">{n?.summary ?? ''}</p>
                      <div className="flex items-center gap-2 mt-1.5">
                        {n?.source && <span className="text-xs font-sans text-accent">{n.source}</span>}
                        {n?.url && n.url !== '' && (
                          <a href={n.url} target="_blank" rel="noopener noreferrer" className="text-xs font-sans text-accent hover:underline">Read more</a>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {Array.isArray(deepData.recommendations) && deepData.recommendations.length > 0 && (
              <div>
                <h4 className="text-xs font-sans text-muted-foreground uppercase tracking-wide mb-2">Recommendations</h4>
                <div className="space-y-2">
                  {deepData.recommendations.map((rec: any, i: number) => (
                    <div key={i} className="p-3 rounded-lg border border-border bg-secondary/20">
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-sans font-medium text-foreground">{rec?.action ?? ''}</span>
                        {rec?.priority && (
                          <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${
                            (rec.priority ?? '').toLowerCase() === 'high' ? 'bg-emerald-100 text-emerald-700 border border-emerald-200 dark:bg-emerald-900/30 dark:text-emerald-400 dark:border-emerald-800' :
                            (rec.priority ?? '').toLowerCase() === 'medium' ? 'bg-amber-100 text-amber-700 border border-amber-200 dark:bg-amber-900/30 dark:text-amber-400 dark:border-amber-800' :
                            'bg-secondary text-muted-foreground border border-border'
                          }`}>{rec.priority}</span>
                        )}
                      </div>
                      {rec?.rationale && <p className="text-xs font-sans text-muted-foreground mt-1">{rec.rationale}</p>}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </>
        )}

        {/* Load deep dive button */}
        {!deepData && !isLoading && (
          <div className="text-center pt-2">
            <Button onClick={() => loadDeepDive(tab)} variant="outline" className="font-sans text-sm border-accent text-accent">
              <RiRefreshLine className="w-4 h-4 mr-2" />{tab === 'news' ? `Search KB + Web for ${companyName} News` : tab === 'financials' ? `Search KB + Web for ${companyName} Financials` : `Search Knowledge Base for ${tab} Details`}
            </Button>
          </div>
        )}
      </div>
    )
  }

  return (
    <div className="grid grid-cols-1 xl:grid-cols-5 gap-5 h-full">
      {/* Left Panel - Company Profile */}
      <div className="xl:col-span-2 space-y-4">
        {/* Company Header Card */}
        <Card className="bg-card border-border">
          <CardContent className="p-5">
            <div className="flex items-start justify-between">
              <div>
                <h2 className="font-serif text-base font-medium text-foreground">{companyName}</h2>
                <div className="flex items-center gap-2 mt-1.5 flex-wrap">
                  {(company?.sector || companyData?.tradeSignal?.sector) && <Badge variant="outline" className="text-xs font-sans">{company?.sector || companyData?.tradeSignal?.sector}</Badge>}
                  {company?.segment && <Badge variant="outline" className="text-xs font-sans">{company.segment}</Badge>}
                  {companyData?.hasData && <Badge variant="outline" className="text-xs font-sans text-emerald-700 border-emerald-300 dark:text-emerald-400 dark:border-emerald-800">KB Data Available</Badge>}
                  {companyData?.rmName && <Badge variant="outline" className="text-xs font-sans text-accent border-accent/50">RM: {companyData.rmName}</Badge>}
                </div>
              </div>
              <div className="w-10 h-10 rounded-lg bg-accent/15 flex items-center justify-center">
                <RiBuilding2Line className="w-5 h-5 text-accent" />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Active Products from client_products.pdf */}
        {companyData?.products && companyData.products.length > 0 && (
          <Card className="bg-card border-border">
            <CardContent className="p-4">
              <div className="flex items-center gap-2 mb-3">
                <RiFileListLine className="w-4 h-4 text-accent" />
                <span className="text-xs font-sans text-accent uppercase tracking-wide font-medium">Active Products ({companyData.products.length})</span>
              </div>
              <div className="space-y-1.5">
                {companyData.products.map((product: string, i: number) => (
                  <div key={i} className="flex items-center gap-2 p-2 rounded-lg bg-secondary/20 border border-border">
                    <RiCheckDoubleLine className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 flex-shrink-0" />
                    <span className="text-sm font-sans text-foreground">{product}</span>
                  </div>
                ))}
              </div>
              {companyData.products.length < 4 && (
                <p className="text-xs font-sans text-muted-foreground mt-2">
                  {4 - companyData.products.length} product{4 - companyData.products.length !== 1 ? 's' : ''} available for cross-sell
                </p>
              )}
            </CardContent>
          </Card>
        )}

        {/* Quick Stats from Dashboard Data */}
        {companyData?.hasData && (
          <Card className="bg-card border-border">
            <CardContent className="p-4">
              <div className="flex items-center gap-2 mb-3">
                <RiSparklingLine className="w-4 h-4 text-accent" />
                <span className="text-xs font-sans text-accent uppercase tracking-wide font-medium">Quick Stats</span>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="p-2.5 rounded-lg bg-secondary/20 border border-border">
                  <span className="text-xs font-sans text-muted-foreground">Opportunities</span>
                  <p className="font-serif text-base font-medium text-foreground">{companyData.opportunities.length}</p>
                </div>
                <div className="p-2.5 rounded-lg bg-secondary/20 border border-border">
                  <span className="text-xs font-sans text-muted-foreground">Risk Alerts</span>
                  <p className="font-serif text-base font-medium text-red-600 dark:text-red-400">{companyData.risks.length}</p>
                </div>
                {companyData.opportunities[0]?.estimated_wallet && (
                  <div className="p-2.5 rounded-lg bg-secondary/20 border border-border col-span-2">
                    <span className="text-xs font-sans text-muted-foreground">Top Wallet Estimate</span>
                    <p className="font-serif text-base font-medium text-accent">{companyData.opportunities[0].estimated_wallet}</p>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        )}

        {/* Sector Context */}
        {companyData?.sectorInfo && (
          <Card className="bg-card border-border">
            <CardContent className="p-4">
              <h4 className="text-xs font-sans text-muted-foreground uppercase tracking-wide mb-2">Sector: {companyData.sector}</h4>
              <div className="flex items-center justify-between text-sm font-sans">
                <span className="text-muted-foreground">Portfolio Share</span>
                <span className="text-foreground font-mono">{companyData.sectorInfo.percentage}%</span>
              </div>
              <div className="flex items-center justify-between text-sm font-sans mt-1">
                <span className="text-muted-foreground">Sector Exposure</span>
                <span className="text-foreground font-mono">{companyData.sectorInfo.exposure}</span>
              </div>
              <div className="h-2 bg-secondary rounded-full overflow-hidden mt-2">
                <div className="h-full bg-accent rounded-full transition-all duration-500" style={{ width: `${parseFloat(String(companyData.sectorInfo.percentage ?? '0').replace('%', '')) || 0}%` }} />
              </div>
            </CardContent>
          </Card>
        )}

        {/* Data Source Indicator */}
        <div className="px-1">
          <p className="text-xs font-sans text-muted-foreground">
            {companyData?.hasData
              ? 'Data displayed is from your uploaded knowledge base files. Use the tabs for detailed views.'
              : 'Select a company from the Dashboard to view data from your uploaded files.'}
          </p>
        </div>
      </div>

      {/* Right Panel - Tabs */}
      <div className="xl:col-span-3">
        <Card className="bg-card border-border h-full flex flex-col" style={{ minHeight: '680px' }}>
          {/* Tab Navigation */}
          <div className="border-b border-border px-3 pt-3 flex-shrink-0">
            <div className="flex gap-1 overflow-x-auto">
              {tabs.map(tab => (
                <button
                  key={tab.key}
                  onClick={() => setActiveTab(tab.key)}
                  className={`flex items-center gap-1.5 px-3 py-2 rounded-t-lg text-xs font-sans transition-colors whitespace-nowrap ${
                    activeTab === tab.key
                      ? 'bg-secondary text-foreground border border-border border-b-0'
                      : 'text-muted-foreground hover:text-foreground hover:bg-secondary/30'
                  }`}
                >
                  {tab.icon}
                  {tab.label}
                  {deepDiveLoading[tab.key] && <RiLoader4Line className="w-3 h-3 animate-spin" />}
                </button>
              ))}
            </div>
          </div>

          {/* Tab Content */}
          {activeTab === 'overview' ? (
            <ScrollArea className="flex-1">
              {renderOverviewTab()}
            </ScrollArea>
          ) : activeTab === 'chat' ? (
            <>
              {/* Web Search Toggle */}
              <div className="px-4 py-2 border-b border-border flex items-center justify-between flex-shrink-0 bg-secondary/20">
                <div className="flex items-center gap-2">
                  <RiGlobalLine className={`w-3.5 h-3.5 ${useWebSearch ? 'text-accent' : 'text-muted-foreground'}`} />
                  <span className="text-xs font-sans text-muted-foreground">
                    {useWebSearch ? 'KB + Web Search (Perplexity)' : 'Knowledge Base Only'}
                  </span>
                </div>
                <button
                  onClick={() => setUseWebSearch(!useWebSearch)}
                  className={`relative w-9 h-5 rounded-full transition-colors ${useWebSearch ? 'bg-accent' : 'bg-secondary'}`}
                >
                  <span className={`absolute top-0.5 w-4 h-4 rounded-full bg-white shadow transition-transform ${useWebSearch ? 'left-[18px]' : 'left-0.5'}`} />
                </button>
              </div>

              <ScrollArea className="flex-1">
                <div ref={scrollRef} className="p-4 space-y-4">
                  {messages.length === 0 && !isAgentWorking && (
                    <div className="text-center py-8">
                      <div className="w-14 h-14 rounded-full bg-accent/10 flex items-center justify-center mx-auto mb-4">
                        <RiRobotLine className="w-7 h-7 text-accent" />
                      </div>
                      <h3 className="font-serif text-sm font-medium mb-1">Client360 AI Agent</h3>
                      <p className="text-xs font-sans text-muted-foreground mb-4 max-w-sm mx-auto">
                        {companyName !== 'Select a Company'
                          ? `Ask me anything about ${companyName}. I search across all knowledge base files.`
                          : 'Select a company from the Dashboard to get started, or ask me about any client.'}
                      </p>
                      <div className="space-y-2 max-w-sm mx-auto">
                        {(companyName !== 'Select a Company' ? [
                          `What are the financial filings for ${companyName}?`,
                          `Who are the directors and shareholders of ${companyName}?`,
                          `What cross-sell opportunities exist for ${companyName}?`,
                          `What recent news or trade signals affect ${companyName}?`
                        ] : [
                          'List all 30 companies in our portfolio from companies.pdf',
                          'What data do we have for BP P.L.C. and SHELL PLC?',
                          'Which companies have risk signals in the knowledge base?',
                          'Show ownership data for BARCLAYS PLC and LLOYDS BANKING GROUP PLC'
                        ]).map((q, i) => (
                          <button
                            key={i}
                            onClick={() => sendMessage(q)}
                            className="flex items-center gap-2 w-full text-left text-xs font-sans text-muted-foreground hover:text-accent p-2.5 rounded-lg border border-border hover:border-accent/30 hover:bg-accent/5 transition-all"
                          >
                            <RiArrowRightSLine className="w-3.5 h-3.5 flex-shrink-0 text-accent" />
                            <span>{q}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {messages.map((msg, i) => {
                    if (msg.role === 'system') {
                      return (
                        <div key={i} className="flex items-center gap-2 p-3 rounded-lg bg-accent/10 border border-accent/20">
                          <RiSparklingLine className="w-4 h-4 text-accent animate-pulse" />
                          <span className="text-sm font-sans text-accent">{msg.content}</span>
                        </div>
                      )
                    }

                    return (
                      <div key={i} className={`flex gap-3 ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                        {msg.role === 'assistant' && (
                          <div className="w-7 h-7 rounded-full bg-accent/15 flex items-center justify-center flex-shrink-0 mt-1">
                            <RiRobotLine className="w-4 h-4 text-accent" />
                          </div>
                        )}
                        <div className={`max-w-[88%] rounded-lg ${msg.role === 'user' ? 'bg-accent/15 p-3' : 'bg-secondary/40 p-4'}`}>
                          {renderMarkdown(msg.content)}

                          {msg.parsed && (
                            <div className="mt-3 space-y-3">
                              {msg.parsed?.confidence && (
                                <div className="flex items-center gap-1.5">
                                  <RiCheckDoubleLine className="w-3.5 h-3.5 text-accent" />
                                  <span className="text-xs font-sans text-accent">Confidence: {msg.parsed.confidence}</span>
                                </div>
                              )}

                              {/* News Items */}
                              {Array.isArray(msg.parsed?.news_items) && msg.parsed.news_items.length > 0 && (
                                <div className="space-y-1.5">
                                  <span className="text-xs font-sans text-muted-foreground uppercase tracking-wide">News</span>
                                  {msg.parsed.news_items.map((n: any, j: number) => (
                                    <div key={j} className="p-2.5 rounded-lg border border-border bg-background/40 text-xs font-sans">
                                      <div className="flex items-center justify-between gap-2">
                                        <span className="font-medium text-foreground">{n?.title ?? ''}</span>
                                        {n?.date && <span className="text-muted-foreground whitespace-nowrap">{n.date}</span>}
                                      </div>
                                      <p className="text-muted-foreground mt-0.5">{n?.summary ?? ''}</p>
                                      <div className="flex items-center gap-2 mt-1">
                                        {n?.source && <span className="text-accent text-xs">{n.source}</span>}
                                        {n?.url && n.url !== '' && (
                                          <a href={n.url} target="_blank" rel="noopener noreferrer" className="text-xs text-accent hover:underline">Read more</a>
                                        )}
                                      </div>
                                    </div>
                                  ))}
                                </div>
                              )}

                              {Array.isArray(msg.parsed?.data_points) && msg.parsed.data_points.length > 0 && (
                                <div className="rounded-lg border border-border overflow-hidden">
                                  <div className="px-3 py-1.5 bg-muted/50">
                                    <span className="text-xs font-sans text-muted-foreground uppercase tracking-wide">Data Points</span>
                                  </div>
                                  {msg.parsed.data_points.map((dp: any, j: number) => (
                                    <div key={j} className="flex justify-between items-center px-3 py-2 border-t border-border text-xs font-sans">
                                      <span className="text-foreground">{dp?.metric ?? ''}</span>
                                      <div className="flex items-center gap-2">
                                        <span className="font-mono text-accent">{dp?.value ?? ''}</span>
                                        {dp?.source && <span className="text-muted-foreground text-xs">({dp.source})</span>}
                                      </div>
                                    </div>
                                  ))}
                                </div>
                              )}

                              {Array.isArray(msg.parsed?.recommendations) && msg.parsed.recommendations.length > 0 && (
                                <div className="space-y-1.5">
                                  <span className="text-xs font-sans text-muted-foreground uppercase tracking-wide">Recommendations</span>
                                  {msg.parsed.recommendations.map((rec: any, j: number) => (
                                    <div key={j} className="flex items-start gap-2 text-xs font-sans p-2 rounded bg-background/40">
                                      <RiArrowRightSLine className="w-3.5 h-3.5 text-accent mt-0.5 flex-shrink-0" />
                                      <div>
                                        <span className="font-medium text-foreground">{rec?.action ?? ''}</span>
                                        {rec?.priority && <Badge variant="outline" className="ml-2 text-xs px-1.5 py-0">{rec.priority}</Badge>}
                                        {rec?.rationale && <p className="text-muted-foreground mt-0.5">{rec.rationale}</p>}
                                      </div>
                                    </div>
                                  ))}
                                </div>
                              )}

                              {Array.isArray(msg.parsed?.suggested_followups) && msg.parsed.suggested_followups.length > 0 && (
                                <div className="flex flex-wrap gap-1.5 pt-1">
                                  {msg.parsed.suggested_followups.map((f: string, j: number) => (
                                    <button key={j} onClick={() => sendMessage(f)} className="text-xs font-sans text-accent border border-accent/30 rounded-full px-2.5 py-1 hover:bg-accent/10 transition-colors">
                                      {f}
                                    </button>
                                  ))}
                                </div>
                              )}
                            </div>
                          )}

                          {/* Source indicator */}
                          {msg.source && (
                            <div className="mt-1.5 flex items-center gap-1">
                              <RiGlobalLine className="w-3 h-3 text-muted-foreground" />
                              <span className="text-xs font-sans text-muted-foreground">Source: {msg.source}</span>
                            </div>
                          )}
                        </div>
                        {msg.role === 'user' && (
                          <div className="w-7 h-7 rounded-full bg-secondary flex items-center justify-center flex-shrink-0 mt-1">
                            <RiUser3Line className="w-4 h-4 text-foreground" />
                          </div>
                        )}
                      </div>
                    )
                  })}

                  {chatLoading && (
                    <div className="flex gap-3">
                      <div className="w-7 h-7 rounded-full bg-accent/15 flex items-center justify-center flex-shrink-0">
                        <RiRobotLine className="w-4 h-4 text-accent" />
                      </div>
                      <div className="bg-secondary/40 rounded-lg p-3 flex items-center gap-2">
                        <RiLoader4Line className="w-4 h-4 text-accent animate-spin" />
                        <span className="text-xs font-sans text-muted-foreground">
                          {useWebSearch ? 'Searching KB + Web...' : 'Searching knowledge base...'}
                        </span>
                      </div>
                    </div>
                  )}
                </div>
              </ScrollArea>

              <Separator />
              <div className="p-3 flex gap-2 flex-shrink-0">
                <Input
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendMessage() } }}
                  placeholder={companyName !== 'Select a Company' ? `Ask about ${companyName}...` : 'Ask about any client, sector, or opportunity...'}
                  className="bg-secondary/30 border-border font-sans text-sm"
                  disabled={chatLoading || isAgentWorking}
                />
                <Button
                  onClick={() => sendMessage()}
                  disabled={chatLoading || !input.trim() || isAgentWorking}
                  size="icon"
                  className="bg-accent hover:bg-accent/80 text-accent-foreground"
                >
                  <RiSendPlaneLine className="w-4 h-4" />
                </Button>
              </div>
            </>
          ) : (
            <ScrollArea className="flex-1">
              {renderDeepDiveTab(activeTab)}
            </ScrollArea>
          )}
        </Card>
      </div>
    </div>
  )
}
