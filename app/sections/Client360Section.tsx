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
  RiBarChartBoxLine, RiShieldCheckLine, RiStarLine, RiGlobalLine,
  RiMoneyDollarCircleLine, RiCalendarEventLine, RiContactsLine,
  RiLightbulbLine, RiAlertLine, RiPercentLine, RiCloseLine,
  RiArrowLeftLine, RiGridLine, RiMailSendLine, RiCalendarLine
} from 'react-icons/ri'
import PortfolioCardsView from './PortfolioCardsView'

const CHAT_AGENT_ID = '69b869c10472dd578e2f929a'

interface Client360Props {
  company: any
  allData: any
  rmAssignments?: Record<string, string>
  clientProducts?: Record<string, string[]>
  tradeSignals?: Record<string, { sector: string; signal: string }>
  webResearchAgentId?: string
  portfolioCompanies?: any[]
  onCompanySelect?: (name: string) => void
  onBackToPortfolio?: () => void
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

// Helper: format large numbers with B/M suffix
function fmtNum(val: number | null | undefined, suffix?: string): string {
  if (val == null) return 'N/A'
  return `${val}${suffix ?? ''}`
}

// Badge color helper for signal types
function signalBadgeClass(signalType?: string): string {
  switch ((signalType ?? '').toLowerCase()) {
    case 'critical': return 'bg-red-100 text-red-700 border border-red-200 dark:bg-red-900/30 dark:text-red-400 dark:border-red-800'
    case 'watch': return 'bg-amber-100 text-amber-700 border border-amber-200 dark:bg-amber-900/30 dark:text-amber-400 dark:border-amber-800'
    case 'opportunity': return 'bg-emerald-100 text-emerald-700 border border-emerald-200 dark:bg-emerald-900/30 dark:text-emerald-400 dark:border-emerald-800'
    case 'active': return 'bg-blue-100 text-blue-700 border border-blue-200 dark:bg-blue-900/30 dark:text-blue-400 dark:border-blue-800'
    default: return 'bg-secondary text-muted-foreground border border-border'
  }
}

function strategicBadgeClass(importance?: string): string {
  switch ((importance ?? '').toLowerCase()) {
    case 'very high': return 'bg-purple-100 text-purple-700 border border-purple-200 dark:bg-purple-900/30 dark:text-purple-400 dark:border-purple-800'
    case 'high': return 'bg-blue-100 text-blue-700 border border-blue-200 dark:bg-blue-900/30 dark:text-blue-400 dark:border-blue-800'
    case 'medium': return 'bg-amber-100 text-amber-700 border border-amber-200 dark:bg-amber-900/30 dark:text-amber-400 dark:border-amber-800'
    default: return 'bg-secondary text-muted-foreground border border-border'
  }
}

function ratingColor(outlook?: string): string {
  switch ((outlook ?? '').toLowerCase()) {
    case 'positive': return 'text-emerald-600 dark:text-emerald-400'
    case 'negative': return 'text-red-600 dark:text-red-400'
    case 'stable': return 'text-blue-600 dark:text-blue-400'
    default: return 'text-muted-foreground'
  }
}

/** 1–2 line agent-style context: week-over-week framing + RM action */
function TabAgentInsight({ delta, action }: { delta: string; action: string }) {
  return (
    <div className="p-3 rounded-lg border border-border/80 bg-gradient-to-br from-accent/[0.07] via-transparent to-secondary/20">
      <p className="text-[10px] font-sans font-medium text-accent uppercase tracking-wide mb-1.5">Assistant read</p>
      <p className="text-[11px] font-sans text-foreground leading-relaxed">{delta}</p>
      <p className="text-[11px] font-sans text-muted-foreground mt-2 leading-relaxed">
        <span className="text-foreground font-medium">Suggested move:</span> {action}
      </p>
    </div>
  )
}

export default function Client360Section({ company, allData, rmAssignments, clientProducts, tradeSignals, webResearchAgentId, portfolioCompanies, onCompanySelect, onBackToPortfolio }: Client360Props) {
  const [messages, setMessages] = useState<ChatMsg[]>([])
  const [input, setInput] = useState('')
  const [chatLoading, setChatLoading] = useState(false)
  const [activeTab, setActiveTab] = useState<string>('overview')
  const [useWebSearch, setUseWebSearch] = useState(true)
  const scrollRef = useRef<HTMLDivElement>(null)
  const prevCompanyRef = useRef<string>('')

  // Deep dive data loaded via agent
  const [deepDiveData, setDeepDiveData] = useState<Record<string, any>>({})
  const [deepDiveLoading, setDeepDiveLoading] = useState<Record<string, boolean>>({})

  // Agentic steps
  const [agentSteps, setAgentSteps] = useState<string[]>([])
  const [isAgentWorking, setIsAgentWorking] = useState(false)

  // Resolve company name from either field
  const companyName = company?.company_name ?? company?.name ?? 'Select a Company'

  // Match against portfolioCompanies by name (case-insensitive)
  const portfolioMatch = useMemo(() => {
    if (!Array.isArray(portfolioCompanies) || companyName === 'Select a Company') return null
    const nameLower = companyName.toLowerCase()
    return portfolioCompanies.find((pc: any) => (pc?.name ?? '').toLowerCase() === nameLower) ?? null
  }, [portfolioCompanies, companyName])

  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight
  }, [messages])

  // Extract company-specific data from allData (dashboard data)
  const companyData = useMemo(() => {
    if (!allData || companyName === 'Select a Company') return null
    const nameLower = companyName.toLowerCase()
    const topOps = Array.isArray(allData?.top_opportunities) ? allData.top_opportunities : []
    const risks = Array.isArray(allData?.risk_alerts) ? allData.risk_alerts : []
    const prospects = Array.isArray(allData?.prospects) ? allData.prospects : []
    const sectors = Array.isArray(allData?.sector_distribution) ? allData.sector_distribution : []
    const ws = allData?.wallet_summary
    const companyOps = topOps.filter((o: any) => (o?.company_name ?? '').toLowerCase() === nameLower)
    const companyRisks = risks.filter((r: any) => (r?.company ?? '').toLowerCase() === nameLower)
    const companyProspect = prospects.find((p: any) => (p?.company_name ?? '').toLowerCase() === nameLower)
    const companySector = company?.sector ?? portfolioMatch?.sector ?? companyOps[0]?.sector ?? companyProspect?.sector ?? ''
    const sectorInfo = sectors.find((s: any) => (s?.sector ?? '').toLowerCase() === (companySector ?? '').toLowerCase())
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
      hasData: companyOps.length > 0 || companyRisks.length > 0 || !!companyProspect || products.length > 0 || !!rmName || !!portfolioMatch
    }
  }, [allData, companyName, company, rmAssignments, clientProducts, tradeSignals, portfolioMatch])

  // ── Company names for prev/next navigation (must be before early return) ──
  const allCompanyNames = useMemo(() => {
    if (!Array.isArray(portfolioCompanies)) return []
    return portfolioCompanies.map((pc: any) => pc?.name ?? '').filter(Boolean).sort()
  }, [portfolioCompanies])

  // When company changes, reset ALL state and auto-run deep dives
  // Combined into a single effect to avoid race conditions between reset and auto-load
  useEffect(() => {
    if (!companyName || companyName === 'Select a Company' || companyName === prevCompanyRef.current) return
    prevCompanyRef.current = companyName

    // Reset all state for the new company
    setMessages([])
    setDeepDiveData({})
    setDeepDiveLoading({})
    setAgentSteps([])
    setActiveTab('overview')

    // Auto-load all tabs after state resets have been flushed
    const timer = setTimeout(() => {
      const topics = ['overview', 'opportunities', 'financials', 'news']
      topics.forEach(topic => {
        // Directly set loading and fire requests — don't rely on loadDeepDive's
        // closure-based guards which may see stale state
        setDeepDiveLoading(prev => ({ ...prev, [topic]: true }))
      })
      // Trigger the actual loads (they'll skip the deepDiveData check since we just reset)
      topics.forEach(topic => {
        loadDeepDiveForCompany(companyName, topic)
      })
    }, 300)
    return () => clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [companyName])

  // Deep dive loader that takes company name as parameter — used by the auto-load
  // effect to avoid stale closure issues with companyName/deepDiveData
  const loadDeepDiveForCompany = async (name: string, topic: string) => {
    if (!name || name === 'Select a Company') return
    const prompts: Record<string, string> = {
      overview: `Search the knowledge base for a comprehensive overview of "${name}".\n\nUPLOADED FILES TO SEARCH:\n- companies.pdf, rm_portfolio.pdf, filings.pdf, client_products.pdf, trade_signals.pdf, uk30_portfolio_companies.json, 05_bank_kpis_performance.json, 06_rm_notes_annotations.txt, 09_loan_agreements_contracts.txt\n\nProvide a comprehensive company overview including:\n1. Business description, sector positioning, and competitive landscape\n2. Current banking relationship status (products held, wallet share, RM assignment)\n3. Key strategic priorities and banking needs\n4. Recent filing activity and any notable corporate actions\n5. Trade signals and market positioning\n\nReturn structured data with: answer (comprehensive overview text), data_points (key metrics with metric, value, source fields), and recommendations (strategic actions with action, priority, rationale). The "source" field MUST be the specific file name or "Internal KB".`,
      opportunities: `Search the knowledge base for cross-sell and growth opportunities for "${name}".\n\nUPLOADED FILES TO SEARCH:\n- client_products.pdf, trade_signals.pdf, uk30_portfolio_companies.json, 05_bank_kpis_performance.json, 07_product_catalogue_policies.txt, 09_loan_agreements_contracts.txt\n\nAnalyze and return:\n1. Products NOT currently held by this client (cross-sell gaps)\n2. Revenue potential for each product gap with confidence assessment\n3. Competitive positioning - which banks currently service these needs\n4. Timing recommendations (upcoming events, contract renewals, annual review dates)\n5. Recommended approach strategy for each opportunity\n6. Risk factors that could impact deal success\n\nReturn structured data with: answer (detailed opportunities narrative), data_points (opportunity metrics with metric, value, source fields), and recommendations (specific actions with action, priority, rationale). The "source" field MUST be the specific file name or "Internal KB".`,
      financials: `Search the knowledge base first for internal financial data, then search these PRIORITY financial sources for the latest financial information about "${name}": Financial Times (ft.com), Reuters (reuters.com), Bloomberg (bloomberg.com), Wall Street Journal (wsj.com), London Stock Exchange (londonstockexchange.com).\n\nINTERNAL KB FILES TO CHECK FIRST:\n- filings.pdf, client_products.pdf, companies.pdf, uk30_portfolio_companies.json\n\nTHEN SEARCH THE PRIORITY SOURCES FOR latest financial results, revenue, earnings, stock price, credit ratings, and analyst outlook for ${name}.\n\nCRITICAL: Return ALL data as structured data_points with metric, value, and source fields. The "source" field MUST be the SPECIFIC source name (e.g. "Financial Times", "Bloomberg", "Internal KB") - NEVER use generic labels like "web search".`,
      news: `Search the knowledge base first for internal filing data, then search these PRIORITY financial sources for the latest news about "${name}": Financial Times (ft.com), Reuters (reuters.com), Bloomberg (bloomberg.com), Wall Street Journal (wsj.com), City A.M. (cityam.com), Associated Press (apnews.com).\n\nReturn news_items with title, date, summary, source, and url. The "source" field MUST be the SPECIFIC publication name (e.g. "Financial Times", "Reuters", "Bloomberg") - NEVER "web search". Also return data_points and recommendations.`,
    }
    try {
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

  // Deep dive: query KB agent for more detailed data on a specific topic
  const loadDeepDive = async (topic: string) => {
    if (deepDiveData[topic] || deepDiveLoading[topic] || companyName === 'Select a Company') return
    setDeepDiveLoading(prev => ({ ...prev, [topic]: true }))
    const prompts: Record<string, string> = {
      overview: `Search the knowledge base for a comprehensive overview of "${companyName}".\n\nUPLOADED FILES TO SEARCH:\n- companies.pdf, rm_portfolio.pdf, filings.pdf, client_products.pdf, trade_signals.pdf, uk30_portfolio_companies.json, 05_bank_kpis_performance.json, 06_rm_notes_annotations.txt, 09_loan_agreements_contracts.txt\n\nProvide a comprehensive company overview including:\n1. Business description, sector positioning, and competitive landscape\n2. Current banking relationship status (products held, wallet share, RM assignment)\n3. Key strategic priorities and banking needs\n4. Recent filing activity and any notable corporate actions\n5. Trade signals and market positioning\n\nReturn structured data with: answer (comprehensive overview text), data_points (key metrics with metric, value, source fields), and recommendations (strategic actions with action, priority, rationale). The "source" field MUST be the specific file name or "Internal KB".`,
      opportunities: `Search the knowledge base for cross-sell and growth opportunities for "${companyName}".\n\nUPLOADED FILES TO SEARCH:\n- client_products.pdf, trade_signals.pdf, uk30_portfolio_companies.json, 05_bank_kpis_performance.json, 07_product_catalogue_policies.txt, 09_loan_agreements_contracts.txt\n\nAnalyze and return:\n1. Products NOT currently held by this client (cross-sell gaps)\n2. Revenue potential for each product gap with confidence assessment\n3. Competitive positioning - which banks currently service these needs\n4. Timing recommendations (upcoming events, contract renewals, annual review dates)\n5. Recommended approach strategy for each opportunity\n6. Risk factors that could impact deal success\n\nReturn structured data with: answer (detailed opportunities narrative), data_points (opportunity metrics with metric, value, source fields), and recommendations (specific actions with action, priority, rationale). The "source" field MUST be the specific file name or "Internal KB".`,
      financials: `Search the knowledge base first for internal financial data, then search these PRIORITY financial sources for the latest financial information about "${companyName}": Financial Times (ft.com), Reuters (reuters.com), Bloomberg (bloomberg.com), Wall Street Journal (wsj.com), London Stock Exchange (londonstockexchange.com).\n\nINTERNAL KB FILES TO CHECK FIRST:\n- filings.pdf, client_products.pdf, companies.pdf, uk30_portfolio_companies.json\n\nTHEN SEARCH THE PRIORITY SOURCES FOR latest financial results, revenue, earnings, stock price, credit ratings, and analyst outlook for ${companyName}.\n\nCRITICAL: Return ALL data as structured data_points with metric, value, and source fields. The "source" field MUST be the SPECIFIC source name (e.g. "Financial Times", "Bloomberg", "Internal KB") - NEVER use generic labels like "web search".`,
      news: `Search the knowledge base first for internal filing data, then search these PRIORITY financial sources for the latest news about "${companyName}": Financial Times (ft.com), Reuters (reuters.com), Bloomberg (bloomberg.com), Wall Street Journal (wsj.com), City A.M. (cityam.com), Associated Press (apnews.com).\n\nReturn news_items with title, date, summary, source, and url. The "source" field MUST be the SPECIFIC publication name (e.g. "Financial Times", "Reuters", "Bloomberg") - NEVER "web search". Also return data_points and recommendations.`,
    }
    try {
      const targetAgentId = (topic === 'news' || topic === 'financials') && webResearchAgentId ? webResearchAgentId : CHAT_AGENT_ID
      // overview and opportunities use KB-only (CHAT_AGENT_ID) by default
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
        ? `Search the knowledge base first, then search these PRIORITY financial sources for the latest information about "${companyName}" from our FTSE 100/250 portfolio: Financial Times (ft.com), Reuters (reuters.com), Bloomberg (bloomberg.com), Wall Street Journal (wsj.com), London Stock Exchange (londonstockexchange.com), FCA (fca.org.uk), UK Finance (ukfinance.org.uk), City A.M. (cityam.com), Associated Press (apnews.com). CRITICAL: In your response, cite EVERY source by its FULL NAME (e.g. "Financial Times", "Bloomberg"). NEVER use generic labels like "web search". In the "sources" array, list each source by FULL NAME. Answer: `
        : `Search the knowledge base first, then search these PRIORITY financial sources: Financial Times (ft.com), Reuters (reuters.com), Bloomberg (bloomberg.com), Wall Street Journal (wsj.com), London Stock Exchange (londonstockexchange.com), FCA (fca.org.uk), UK Finance (ukfinance.org.uk), City A.M. (cityam.com), Associated Press (apnews.com). CRITICAL: In your response, cite EVERY source by its FULL NAME. NEVER use generic labels like "web search". Answer: `)
      : (companyName !== 'Select a Company'
        ? `Regarding the company "${companyName}" from our portfolio. Search ALL uploaded files. ONLY use data from uploaded files. Answer: `
        : 'Search all uploaded knowledge base files. ONLY use data from uploaded files. Answer: ')
    setMessages(prev => [...prev, { role: 'user', content: text }])
    setInput('')
    setChatLoading(true)
    try {
      const result = await callAIAgent(contextPrefix + text, chatAgentId)
      const parsed = parseAgentResponse(result)
      const answer = parsed?.answer || extractAnswer(result) || 'No response received.'
      // Extract and normalize specific source names
      let sourcesList: string[] = []
      if (Array.isArray(parsed?.sources) && parsed.sources.length > 0) {
        sourcesList = parsed.sources.filter((s: string) => s && s.trim())
      }
      if (Array.isArray(parsed?.news_items)) {
        parsed.news_items.forEach((n: any) => { if (n?.source && !sourcesList.includes(n.source)) sourcesList.push(n.source) })
      }
      if (Array.isArray(parsed?.data_points)) {
        parsed.data_points.forEach((dp: any) => { if (dp?.source && !sourcesList.includes(dp.source)) sourcesList.push(dp.source) })
      }
      const KNOWN = ['Financial Times', 'Reuters', 'Bloomberg', 'Wall Street Journal', 'London Stock Exchange', 'FCA', 'UK Finance', 'City A.M.', 'Associated Press', 'Factiva', 'Internal KB']
      const normalized = sourcesList.map(s => {
        const sl = s.toLowerCase()
        if (sl.includes('financial times') || sl.includes('ft.com')) return 'Financial Times'
        if (sl.includes('reuters')) return 'Reuters'
        if (sl.includes('bloomberg')) return 'Bloomberg'
        if (sl.includes('wall street') || sl.includes('wsj')) return 'Wall Street Journal'
        if (sl.includes('london stock') || sl.includes('lse')) return 'London Stock Exchange'
        if (sl.includes('fca')) return 'FCA'
        if (sl.includes('uk finance')) return 'UK Finance'
        if (sl.includes('city a.m') || sl.includes('cityam')) return 'City A.M.'
        if (sl.includes('associated press') || sl.includes('apnews')) return 'Associated Press'
        if (sl.includes('factiva')) return 'Factiva'
        if (sl.includes('internal') || sl.includes('knowledge') || sl.includes('kb')) return 'Internal KB'
        return s
      }).filter(s => KNOWN.includes(s) || !['web search', 'web', 'online'].includes(s.toLowerCase()))
      const unique = Array.from(new Set(normalized))
      const sourcesUsed = unique.length > 0 ? unique.join(', ') : (sourcesList.length > 0 ? sourcesList.join(', ') : (useWebSearch ? 'Financial Sources' : 'Knowledge Base'))
      setMessages(prev => [...prev, { role: 'assistant', content: answer, parsed: { ...parsed, _resolvedSources: unique.length > 0 ? unique : sourcesList }, source: sourcesUsed }])
    } catch {
      setMessages(prev => [...prev, { role: 'assistant', content: 'An error occurred. Please try again.' }])
    }
    setChatLoading(false)
  }

  const tabs = [
    { key: 'overview', label: 'Overview', icon: <RiBarChartBoxLine className="w-3.5 h-3.5" /> },
    { key: 'opportunities', label: 'Opportunities', icon: <RiLightbulbLine className="w-3.5 h-3.5" /> },
    { key: 'financials', label: 'Financials', icon: <RiLineChartLine className="w-3.5 h-3.5" /> },
    { key: 'activities', label: 'Activities', icon: <RiCalendarEventLine className="w-3.5 h-3.5" /> },
    { key: 'news', label: 'News', icon: <RiNewspaperLine className="w-3.5 h-3.5" /> },
  ]

  // ── Enriched Overview Tab ──
  const renderOverviewTab = () => {
    if (!companyData || companyName === 'Select a Company') {
      return (
        <div className="p-6 text-center">
          <RiBuilding2Line className="w-12 h-12 text-muted-foreground mx-auto mb-3" />
          <p className="text-sm text-muted-foreground font-sans">Select a company from the Portfolio view to see its 360 profile.</p>
        </div>
      )
    }

    const pc = portfolioMatch

    return (
      <div className="p-5 space-y-5">
        {pc && (
          <TabAgentInsight
            delta={`Versus last week’s snapshot, ${companyName} still shows a ${(pc.signal_type ?? '').toLowerCase() === 'critical' || (pc.signal_type ?? '').toLowerCase() === 'watch' ? 'flagged' : 'standard'} relationship posture in your files—wallet estimate \u00A3${pc.wallet_estimate_gbp_m}M with \u00A3${pc.cross_sell_gap_gbp_m}M gap.`}
            action={`Ahead of the next touchpoint, align talking points to ${pc.top_opportunities?.[0]?.opportunity ?? 'wallet and product gaps'} and confirm whether review timing (${pc.annual_review_due ?? 'TBC'}) still works for them.`}
          />
        )}
        {/* Coverage summary panel */}
        {pc && (
          <Card className="bg-card border-border border-l-4 border-l-accent">
            <CardContent className="p-4">
              <div className="flex items-start gap-3">
                <div className="w-8 h-8 rounded-lg bg-accent/15 flex items-center justify-center flex-shrink-0 mt-0.5">
                  <RiSparklingLine className="w-4 h-4 text-accent" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-2">
                    <h3 className="text-sm font-sans font-medium text-foreground">Coverage read</h3>
                    <span className="w-1.5 h-1.5 rounded-full bg-accent animate-pulse" />
                    <span className="text-[10px] font-sans text-accent font-medium">Live</span>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs font-sans text-muted-foreground">
                    <div className="flex items-start gap-2">
                      <RiLineChartLine className="w-3.5 h-3.5 text-emerald-500 dark:text-emerald-400 mt-0.5 flex-shrink-0" />
                      <span>{pc.cross_sell_gap_gbp_m > 5 ? `High growth potential -- \u00A3${pc.cross_sell_gap_gbp_m}M in untapped wallet. Prioritise cross-sell engagement this quarter.` : `Steady relationship with \u00A3${pc.wallet_estimate_gbp_m}M wallet. Focus on deepening product penetration.`}</span>
                    </div>
                    <div className="flex items-start gap-2">
                      <RiAlertLine className="w-3.5 h-3.5 text-amber-500 dark:text-amber-400 mt-0.5 flex-shrink-0" />
                      <span>{(pc.signal_type ?? '').toLowerCase() === 'critical' ? 'Elevated risk signals detected. Review credit position and engage proactively before next review.' : (pc.signal_type ?? '').toLowerCase() === 'watch' ? 'Watchlist status active. Monitor market developments and prepare contingency positioning.' : `${pc.rating_outlook ?? 'Stable'} outlook. No immediate risk concerns flagged.`}</span>
                    </div>
                    <div className="flex items-start gap-2">
                      <RiCalendarLine className="w-3.5 h-3.5 text-blue-500 dark:text-blue-400 mt-0.5 flex-shrink-0" />
                      <span>{pc.annual_review_due ? `Annual review due ${pc.annual_review_due}. Prepare updated relationship strategy and product recommendations.` : 'No upcoming review scheduled. Consider scheduling a portfolio check-in.'}</span>
                    </div>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Company Profile Header - enriched */}
        <div className="p-4 rounded-lg border border-accent/20 bg-accent/5">
          <div className="flex items-start justify-between gap-2 mb-2">
            <div className="flex items-start gap-2">
              <RiSparklingLine className="w-4 h-4 text-accent mt-0.5 flex-shrink-0" />
              <span className="text-xs font-sans text-accent uppercase tracking-wide font-medium">Company Profile</span>
            </div>
            <div className="flex items-center gap-1.5 flex-wrap justify-end">
              {pc?.strategic_importance && (
                <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${strategicBadgeClass(pc.strategic_importance)}`}>{pc.strategic_importance}</span>
              )}
              {pc?.signal && (
                <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${signalBadgeClass(pc.signal_type)}`}>{pc.signal}</span>
              )}
            </div>
          </div>
          <div className="text-sm font-sans text-foreground leading-relaxed space-y-1">
            <p>
              <strong>{companyName}</strong>
              {pc?.ticker && <span className="text-muted-foreground ml-1.5">({pc.ticker})</span>}
              {' '} -- {pc?.sub_sector ?? companyData.sector ?? companyData.tradeSignal?.sector ?? 'General'} sector.
              {pc?.index && <> Listed on <strong>{pc.index}</strong>.</>}
              {pc?.hq_city && <> HQ: <strong>{pc.hq_city}</strong>.</>}
              {pc?.employees && <> {pc.employees.toLocaleString()} employees.</>}
            </p>
            {companyData.rmName && <p>Relationship Manager: <strong>{companyData.rmName}</strong></p>}
            {pc?.rm_notes && <p className="text-muted-foreground italic text-xs mt-1">RM Notes: {pc.rm_notes}</p>}
          </div>
        </div>

        {/* ── AI Deep Dive: Overview (shown first) ── */}
        {(() => {
          const overviewDeep = deepDiveData['overview']
          const overviewLoading = deepDiveLoading['overview']
          return (
            <>
              {overviewLoading && (
                <div className="p-4 rounded-lg border border-accent/20 bg-accent/5">
                  <div className="flex items-center gap-3 text-accent">
                    <RiLoader4Line className="w-5 h-5 animate-spin" />
                    <div>
                      <p className="text-sm font-sans font-medium">Searching your files for a fresh overview…</p>
                      <p className="text-xs font-sans text-muted-foreground mt-0.5">Building a briefing for {companyName}</p>
                    </div>
                  </div>
                  <div className="mt-3 space-y-2">
                    <div className="animate-pulse bg-muted rounded-lg h-4 w-full" />
                    <div className="animate-pulse bg-muted rounded-lg h-4 w-3/4" />
                    <div className="animate-pulse bg-muted rounded-lg h-4 w-5/6" />
                  </div>
                </div>
              )}
              {overviewDeep && (
                <>
                  {overviewDeep.answer && (
                    <div className="p-4 rounded-lg border border-accent/20 bg-accent/5">
                      <div className="flex items-start gap-2 mb-2">
                        <RiSparklingLine className="w-4 h-4 text-accent mt-0.5 flex-shrink-0" />
                        <span className="text-xs font-sans text-accent uppercase tracking-wide font-medium">Research briefing — Overview</span>
                      </div>
                      <div className="text-sm font-sans text-foreground leading-relaxed">
                        {renderMarkdown(overviewDeep.answer)}
                      </div>
                    </div>
                  )}
                  {Array.isArray(overviewDeep.data_points) && overviewDeep.data_points.length > 0 && (
                    <div>
                      <h4 className="text-xs font-sans text-muted-foreground uppercase tracking-wide mb-2 flex items-center gap-1.5">
                        <RiFileListLine className="w-3.5 h-3.5" /> AI Data Points ({overviewDeep.data_points.length})
                      </h4>
                      <div className="space-y-1.5">
                        {overviewDeep.data_points.map((dp: any, i: number) => (
                          <div key={i} className="flex items-center justify-between p-2.5 rounded-lg border border-border bg-secondary/20">
                            <span className="text-sm font-sans text-foreground">{dp?.metric ?? ''}</span>
                            <div className="flex items-center gap-2">
                              <span className="text-sm font-mono text-accent font-medium">{dp?.value ?? ''}</span>
                              {dp?.source && <span className="text-[10px] font-sans text-muted-foreground px-1.5 py-0.5 rounded bg-secondary border border-border">{dp.source}</span>}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                  {Array.isArray(overviewDeep.recommendations) && overviewDeep.recommendations.length > 0 && (
                    <div>
                      <h4 className="text-xs font-sans text-muted-foreground uppercase tracking-wide mb-2">AI Recommendations</h4>
                      <div className="space-y-2">
                        {overviewDeep.recommendations.map((rec: any, i: number) => (
                          <div key={i} className="p-3 rounded-lg border border-border bg-secondary/20">
                            <div className="flex items-center justify-between">
                              <span className="text-sm font-sans font-medium text-foreground">{rec?.action ?? ''}</span>
                              {rec?.priority && (
                                <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${(rec.priority ?? '').toLowerCase() === 'high' ? 'bg-emerald-100 text-emerald-700 border border-emerald-200 dark:bg-emerald-900/30 dark:text-emerald-400 dark:border-emerald-800' : (rec.priority ?? '').toLowerCase() === 'medium' ? 'bg-amber-100 text-amber-700 border border-amber-200 dark:bg-amber-900/30 dark:text-amber-400 dark:border-amber-800' : 'bg-secondary text-muted-foreground border border-border'}`}>{rec.priority}</span>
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
              {!overviewDeep && !overviewLoading && companyName !== 'Select a Company' && (
                <div className="text-center pt-2">
                  <Button onClick={() => loadDeepDive('overview')} variant="outline" className="font-sans text-sm border-accent text-accent">
                    <RiRefreshLine className="w-4 h-4 mr-2" />Search Knowledge Base for Overview
                  </Button>
                </div>
              )}
            </>
          )
        })()}

        {/* Financial Metrics Grid */}
        {pc && (
          <div>
            <h4 className="text-xs font-sans text-muted-foreground uppercase tracking-wide mb-2 flex items-center gap-1.5">
              <RiMoneyDollarCircleLine className="w-3.5 h-3.5 text-accent" /> Financial Metrics
            </h4>
            <div className="grid grid-cols-3 gap-3">
              <div className="p-2.5 rounded-lg bg-secondary/20 border border-border hover:border-accent/30 hover:bg-secondary/30 transition-all duration-200">
                <span className="text-xs font-sans text-muted-foreground">Revenue</span>
                <p className="font-serif text-base font-medium text-foreground">{fmtNum(pc.annual_revenue_gbp_bn, 'B')}</p>
              </div>
              <div className="p-2.5 rounded-lg bg-secondary/20 border border-border hover:border-accent/30 hover:bg-secondary/30 transition-all duration-200">
                <span className="text-xs font-sans text-muted-foreground">Market Cap</span>
                <p className="font-serif text-base font-medium text-foreground">{fmtNum(pc.market_cap_gbp_bn, 'B')}</p>
              </div>
              <div className="p-2.5 rounded-lg bg-secondary/20 border border-border hover:border-accent/30 hover:bg-secondary/30 transition-all duration-200">
                <span className="text-xs font-sans text-muted-foreground">EBITDA</span>
                <p className="font-serif text-base font-medium text-foreground">{fmtNum(pc.ebitda_gbp_bn, 'B')}</p>
              </div>
              <div className="p-2.5 rounded-lg bg-secondary/20 border border-border hover:border-accent/30 hover:bg-secondary/30 transition-all duration-200">
                <span className="text-xs font-sans text-muted-foreground">Net Debt</span>
                <p className="font-serif text-base font-medium text-foreground">{fmtNum(pc.net_debt_gbp_bn, 'B')}</p>
              </div>
              <div className="p-2.5 rounded-lg bg-secondary/20 border border-border hover:border-accent/30 hover:bg-secondary/30 transition-all duration-200">
                <span className="text-xs font-sans text-muted-foreground">Leverage Ratio</span>
                <p className="font-serif text-base font-medium text-foreground">{pc.leverage_ratio != null ? `${pc.leverage_ratio}x` : 'N/A'}</p>
              </div>
              <div className="p-2.5 rounded-lg bg-secondary/20 border border-border hover:border-accent/30 hover:bg-secondary/30 transition-all duration-200">
                <span className="text-xs font-sans text-muted-foreground">Wallet Estimate</span>
                <p className="font-serif text-base font-medium text-accent">{fmtNum(pc.wallet_estimate_gbp_m, 'M')}</p>
              </div>
            </div>
          </div>
        )}

        {/* Credit Ratings + Wallet */}
        {pc && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Ratings */}
            <div className="p-3 rounded-lg border border-border bg-secondary/20">
              <h4 className="text-xs font-sans text-muted-foreground uppercase tracking-wide mb-2 flex items-center gap-1.5">
                <RiShieldCheckLine className="w-3.5 h-3.5" /> Credit Ratings
              </h4>
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-sm font-sans">
                  <span className="text-muted-foreground">S&P</span>
                  <span className="font-mono text-foreground font-medium">{pc.sp_rating || 'NR'}</span>
                </div>
                <div className="flex items-center justify-between text-sm font-sans">
                  <span className="text-muted-foreground">Moody's</span>
                  <span className="font-mono text-foreground font-medium">{pc.moodys_rating || 'NR'}</span>
                </div>
                <div className="flex items-center justify-between text-sm font-sans">
                  <span className="text-muted-foreground">Fitch</span>
                  <span className="font-mono text-foreground font-medium">{pc.fitch_rating || 'NR'}</span>
                </div>
                <Separator className="my-1" />
                <div className="flex items-center justify-between text-sm font-sans">
                  <span className="text-muted-foreground">Outlook</span>
                  <span className={`font-medium ${ratingColor(pc.rating_outlook)}`}>{pc.rating_outlook || 'N/A'}</span>
                </div>
              </div>
            </div>

            {/* Wallet & Share */}
            <div className="p-3 rounded-lg border border-border bg-secondary/20">
              <h4 className="text-xs font-sans text-muted-foreground uppercase tracking-wide mb-2 flex items-center gap-1.5">
                <RiPercentLine className="w-3.5 h-3.5" /> Wallet & Share
              </h4>
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-sm font-sans">
                  <span className="text-muted-foreground">Wallet Estimate</span>
                  <span className="font-mono text-accent font-medium">{fmtNum(pc.wallet_estimate_gbp_m, 'M')}</span>
                </div>
                <div className="flex items-center justify-between text-sm font-sans">
                  <span className="text-muted-foreground">Bank Share</span>
                  <span className="font-mono text-foreground font-medium">{pc.bank_share_est_pct != null ? `${pc.bank_share_est_pct}%` : 'N/A'}</span>
                </div>
                <div className="flex items-center justify-between text-sm font-sans">
                  <span className="text-muted-foreground">Wallet Growth Gap</span>
                  <span className="font-mono text-emerald-600 dark:text-emerald-400 font-medium">{fmtNum(pc.cross_sell_gap_gbp_m, 'M')}</span>
                </div>
                {/* Bank share bar */}
                <div className="h-2 bg-secondary rounded-full overflow-hidden mt-1 cursor-pointer hover:h-3 transition-all duration-200">
                  <div className="h-full bg-accent rounded-full transition-all duration-500" style={{ width: `${Math.min(pc.bank_share_est_pct ?? 0, 100)}%` }} />
                </div>
                <span className="text-xs font-sans text-muted-foreground">Bank Share: {pc.bank_share_est_pct ?? 0}% of total wallet</span>
              </div>
            </div>
          </div>
        )}

        {/* Key Contacts */}
        {pc && Array.isArray(pc.key_contacts) && pc.key_contacts.length > 0 && (
          <div>
            <h4 className="text-xs font-sans text-muted-foreground uppercase tracking-wide mb-2 flex items-center gap-1.5">
              <RiContactsLine className="w-3.5 h-3.5 text-accent" /> Key Contacts
            </h4>
            <div className="flex flex-wrap gap-2">
              {pc.key_contacts.map((c: any, i: number) => (
                <div key={i} className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-secondary/20 border border-border text-sm font-sans">
                  <RiUser3Line className="w-3 h-3 text-accent flex-shrink-0" />
                  <span className="text-foreground font-medium">{c?.name ?? 'TBC'}</span>
                  <span className="text-muted-foreground text-xs">({c?.role ?? ''})</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Products: Existing */}
        {pc && Array.isArray(pc.existing_products_likely) && pc.existing_products_likely.length > 0 && (
          <div>
            <h4 className="text-xs font-sans text-muted-foreground uppercase tracking-wide mb-2 flex items-center gap-1.5">
              <RiCheckDoubleLine className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" /> Existing Products ({pc.existing_products_likely.length})
            </h4>
            <div className="space-y-1">
              {pc.existing_products_likely.map((prod: string, i: number) => (
                <div key={i} className="flex items-center gap-2 p-1.5 rounded-lg bg-secondary/20 border border-border">
                  <RiCheckDoubleLine className="w-3 h-3 text-emerald-600 dark:text-emerald-400 flex-shrink-0" />
                  <span className="text-xs font-sans text-foreground">{prod}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Banking Needs */}
        {pc && Array.isArray(pc.banking_needs) && pc.banking_needs.length > 0 && (
          <div>
            <h4 className="text-xs font-sans text-muted-foreground uppercase tracking-wide mb-2 flex items-center gap-1.5">
              <RiFileListLine className="w-3.5 h-3.5 text-accent" /> Banking Needs
            </h4>
            <div className="space-y-1">
              {pc.banking_needs.map((need: string, i: number) => (
                <div key={i} className="flex items-start gap-2 p-1.5">
                  <RiArrowRightSLine className="w-3 h-3 text-accent mt-0.5 flex-shrink-0" />
                  <span className="text-xs font-sans text-muted-foreground">{need}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Sector Context (from allData) */}
        {companyData.sectorInfo && (
          <div className="p-3 rounded-lg border border-border bg-secondary/20">
            <h4 className="text-xs font-sans text-muted-foreground uppercase tracking-wide mb-2">Sector: {companyData.sector || pc?.sector}</h4>
            <div className="flex items-center justify-between text-sm font-sans">
              <span className="text-muted-foreground">Portfolio Share</span>
              <span className="text-foreground font-mono">{companyData.sectorInfo.percentage}%</span>
            </div>
            {companyData.sectorInfo.exposure && (
              <div className="flex items-center justify-between text-sm font-sans mt-1">
                <span className="text-muted-foreground">Sector Exposure</span>
                <span className="text-foreground font-mono">{companyData.sectorInfo.exposure}</span>
              </div>
            )}
            <div className="h-2 bg-secondary rounded-full overflow-hidden mt-2">
              <div className="h-full bg-accent rounded-full transition-all duration-500" style={{ width: `${parseFloat(String(companyData.sectorInfo.percentage ?? '0').replace('%', '')) || 0}%` }} />
            </div>
          </div>
        )}

        {/* No data fallback */}
        {!companyData.hasData && !pc && !deepDiveData['overview'] && (
          <div className="p-4 rounded-lg border border-border bg-secondary/20 text-center">
            <p className="text-sm font-sans text-muted-foreground mb-3">
              No specific data available for {companyName}. Use the deep-dive tabs or chat to search.
            </p>
          </div>
        )}
      </div>
    )
  }

  // ── Enriched Opportunities Tab ──
  const renderOpportunitiesTab = () => {
    const pc = portfolioMatch

    if (!pc && companyName === 'Select a Company') {
      return (
        <div className="p-6 text-center">
          <RiLightbulbLine className="w-12 h-12 text-muted-foreground mx-auto mb-3" />
          <p className="text-sm text-muted-foreground font-sans">Select a company from the Portfolio view to see opportunities.</p>
        </div>
      )
    }

    return (
      <div className="p-5 space-y-5">
        {portfolioMatch && (
          <TabAgentInsight
            delta={`Opportunity themes for ${companyName} moved in line with the latest file data—top idea still tracks to ${portfolioMatch.top_opportunities?.[0]?.opportunity ?? 'wallet growth'} at ~${portfolioMatch.top_opportunities?.[0]?.confidence_pct ?? '—'}% confidence.`}
            action={`Shortlist one product gap to open with on the next call, then use Pitch / email drafts from the dashboard when you want collateral fast.`}
          />
        )}
        {/* ── Research briefing: Opportunities ── */}
        {(() => {
          const oppsDeep = deepDiveData['opportunities']
          const oppsLoading = deepDiveLoading['opportunities']
          return (
            <>
              {oppsLoading && (
                <div className="p-4 rounded-lg border border-accent/20 bg-accent/5">
                  <div className="flex items-center gap-3 text-accent">
                    <RiLoader4Line className="w-5 h-5 animate-spin" />
                    <div>
                      <p className="text-sm font-sans font-medium">Pulling growth angles from your KB…</p>
                      <p className="text-xs font-sans text-muted-foreground mt-0.5">Searching KB for product gaps and revenue potential for {companyName}</p>
                    </div>
                  </div>
                  <div className="mt-3 space-y-2">
                    <div className="animate-pulse bg-muted rounded-lg h-4 w-full" />
                    <div className="animate-pulse bg-muted rounded-lg h-4 w-3/4" />
                    <div className="animate-pulse bg-muted rounded-lg h-4 w-5/6" />
                  </div>
                </div>
              )}
              {oppsDeep && (
                <>
                  {oppsDeep.answer && (
                    <div className="p-4 rounded-lg border border-accent/20 bg-accent/5">
                      <div className="flex items-start gap-2 mb-2">
                        <RiSparklingLine className="w-4 h-4 text-accent mt-0.5 flex-shrink-0" />
                        <span className="text-xs font-sans text-accent uppercase tracking-wide font-medium">Research briefing — Opportunities</span>
                      </div>
                      <div className="text-sm font-sans text-foreground leading-relaxed">
                        {renderMarkdown(oppsDeep.answer)}
                      </div>
                    </div>
                  )}
                  {Array.isArray(oppsDeep.data_points) && oppsDeep.data_points.length > 0 && (
                    <div>
                      <h4 className="text-xs font-sans text-muted-foreground uppercase tracking-wide mb-2 flex items-center gap-1.5">
                        <RiFileListLine className="w-3.5 h-3.5" /> AI Opportunity Metrics ({oppsDeep.data_points.length})
                      </h4>
                      <div className="space-y-1.5">
                        {oppsDeep.data_points.map((dp: any, i: number) => (
                          <div key={i} className="flex items-center justify-between p-2.5 rounded-lg border border-border bg-secondary/20">
                            <span className="text-sm font-sans text-foreground">{dp?.metric ?? ''}</span>
                            <div className="flex items-center gap-2">
                              <span className="text-sm font-mono text-accent font-medium">{dp?.value ?? ''}</span>
                              {dp?.source && <span className="text-[10px] font-sans text-muted-foreground px-1.5 py-0.5 rounded bg-secondary border border-border">{dp.source}</span>}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                  {Array.isArray(oppsDeep.recommendations) && oppsDeep.recommendations.length > 0 && (
                    <div>
                      <h4 className="text-xs font-sans text-muted-foreground uppercase tracking-wide mb-2">AI Recommended Actions</h4>
                      <div className="space-y-2">
                        {oppsDeep.recommendations.map((rec: any, i: number) => (
                          <div key={i} className="p-3 rounded-lg border border-border bg-secondary/20">
                            <div className="flex items-center justify-between">
                              <span className="text-sm font-sans font-medium text-foreground">{rec?.action ?? ''}</span>
                              {rec?.priority && (
                                <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${(rec.priority ?? '').toLowerCase() === 'high' ? 'bg-emerald-100 text-emerald-700 border border-emerald-200 dark:bg-emerald-900/30 dark:text-emerald-400 dark:border-emerald-800' : (rec.priority ?? '').toLowerCase() === 'medium' ? 'bg-amber-100 text-amber-700 border border-amber-200 dark:bg-amber-900/30 dark:text-amber-400 dark:border-amber-800' : 'bg-secondary text-muted-foreground border border-border'}`}>{rec.priority}</span>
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
              {!oppsDeep && !oppsLoading && companyName !== 'Select a Company' && (
                <div className="text-center pt-2">
                  <Button onClick={() => loadDeepDive('opportunities')} variant="outline" className="font-sans text-sm border-accent text-accent">
                    <RiRefreshLine className="w-4 h-4 mr-2" />Search Knowledge Base for Opportunities
                  </Button>
                </div>
              )}
            </>
          )
        })()}

        {/* Top Opportunities with confidence bars */}
        {pc && Array.isArray(pc.top_opportunities) && pc.top_opportunities.length > 0 && (
          <div>
            <h4 className="text-xs font-sans text-muted-foreground uppercase tracking-wide mb-3 flex items-center gap-1.5">
              <RiStarLine className="w-3.5 h-3.5 text-accent" /> Top Opportunities ({pc.top_opportunities.length})
            </h4>
            <div className="space-y-3">
              {pc.top_opportunities.map((op: any, i: number) => (
                <div key={i} className="p-3 rounded-lg border border-border bg-secondary/20">
                  <div className="flex items-start justify-between gap-2 mb-1.5">
                    <span className="text-sm font-sans font-medium text-foreground">{op?.opportunity ?? ''}</span>
                    <span className="text-sm font-mono text-accent font-medium whitespace-nowrap">{op?.revenue_potential_gbp ?? ''}</span>
                  </div>
                  {/* Confidence bar */}
                  <div className="flex items-center gap-2 mb-1.5 group/conf cursor-pointer">
                    <span className="text-xs font-sans text-muted-foreground min-w-[72px] group-hover/conf:text-foreground transition-colors">Confidence</span>
                    <div className="flex-1 h-2 bg-secondary rounded-full overflow-hidden group-hover/conf:h-3 transition-all duration-200">
                      <div
                        className={`h-full rounded-full transition-all duration-500 ${(op?.confidence_pct ?? 0) >= 80 ? 'bg-emerald-500' : (op?.confidence_pct ?? 0) >= 60 ? 'bg-amber-500' : 'bg-red-400'}`}
                        style={{ width: `${Math.min(op?.confidence_pct ?? 0, 100)}%` }}
                      />
                    </div>
                    <span className="text-xs font-mono text-foreground min-w-[32px] text-right group-hover/conf:font-semibold transition-all">{op?.confidence_pct ?? 0}%</span>
                  </div>
                  {op?.rationale && <p className="text-xs font-sans text-muted-foreground">{op.rationale}</p>}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Risks */}
        {pc && Array.isArray(pc.risks) && pc.risks.length > 0 && (
          <div>
            <h4 className="text-xs font-sans text-muted-foreground uppercase tracking-wide mb-2 flex items-center gap-1.5">
              <RiAlertLine className="w-3.5 h-3.5 text-red-600 dark:text-red-400" /> Risks ({pc.risks.length})
            </h4>
            <div className="space-y-1.5">
              {pc.risks.map((risk: string, i: number) => (
                <div key={i} className="flex items-start gap-2 p-2 rounded-lg border border-red-200 dark:border-red-900/30 bg-red-50 dark:bg-red-900/10">
                  <RiAlertLine className="w-3.5 h-3.5 text-red-500 dark:text-red-400 mt-0.5 flex-shrink-0" />
                  <span className="text-xs font-sans text-foreground">{risk}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Upcoming Events */}
        {pc && Array.isArray(pc.upcoming_events) && pc.upcoming_events.length > 0 && (
          <div>
            <h4 className="text-xs font-sans text-muted-foreground uppercase tracking-wide mb-2 flex items-center gap-1.5">
              <RiCalendarEventLine className="w-3.5 h-3.5 text-accent" /> Upcoming Events
            </h4>
            <div className="space-y-1.5">
              {pc.upcoming_events.map((evt: string, i: number) => (
                <div key={i} className="flex items-center gap-2 p-2 rounded-lg bg-secondary/20 border border-border">
                  <RiCalendarEventLine className="w-3 h-3 text-accent flex-shrink-0" />
                  <span className="text-xs font-sans text-foreground">{evt}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Annual Review Due */}
        {pc?.annual_review_due && (
          <div className="p-3 rounded-lg border border-border bg-secondary/20">
            <div className="flex items-center justify-between text-sm font-sans">
              <span className="text-muted-foreground flex items-center gap-1.5">
                <RiCalendarEventLine className="w-3.5 h-3.5" /> Annual Review Due
              </span>
              <span className="font-mono text-foreground font-medium">{pc.annual_review_due}</span>
            </div>
          </div>
        )}

        {/* Dashboard opportunities (from allData) */}
        {companyData && companyData.opportunities.length > 0 && (
          <div>
            <h4 className="text-xs font-sans text-muted-foreground uppercase tracking-wide mb-2 flex items-center gap-1.5">
              <RiSparklingLine className="w-3.5 h-3.5 text-accent" /> Dashboard Opportunities
            </h4>
            <div className="space-y-2">
              {companyData.opportunities.map((op: any, i: number) => (
                <div key={i} className="p-3 rounded-lg border border-border bg-secondary/20">
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-sm font-sans font-medium text-foreground">{op?.recommended_action ?? ''}</span>
                    <span className="text-sm font-mono text-accent font-medium">{op?.estimated_wallet ?? ''}</span>
                  </div>
                  {op?.confidence && (
                    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${(op.confidence ?? '').toLowerCase().includes('high') ? 'bg-emerald-100 text-emerald-700 border border-emerald-200 dark:bg-emerald-900/30 dark:text-emerald-400 dark:border-emerald-800' : (op.confidence ?? '').toLowerCase().includes('medium') ? 'bg-amber-100 text-amber-700 border border-amber-200 dark:bg-amber-900/30 dark:text-amber-400 dark:border-amber-800' : 'bg-secondary text-muted-foreground border border-border'}`}>{op.confidence}</span>
                  )}
                  {op?.justification && <p className="text-xs font-sans text-muted-foreground mt-1">{op.justification}</p>}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Dashboard risks */}
        {companyData && companyData.risks.length > 0 && (
          <div>
            <h4 className="text-xs font-sans text-muted-foreground uppercase tracking-wide mb-2 flex items-center gap-1.5">
              <RiShieldCheckLine className="w-3.5 h-3.5 text-red-600 dark:text-red-400" /> Dashboard Risk Alerts
            </h4>
            <div className="space-y-2">
              {companyData.risks.map((r: any, i: number) => (
                <div key={i} className="p-3 rounded-lg border border-red-200 bg-red-50 dark:border-red-900/30 dark:bg-red-900/10">
                  <div className="flex items-center justify-between mb-1">
                    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${(r?.severity ?? '').toLowerCase().includes('high') ? 'bg-red-100 text-red-700 border border-red-200 dark:bg-red-900/30 dark:text-red-400 dark:border-red-800' : (r?.severity ?? '').toLowerCase().includes('medium') ? 'bg-amber-100 text-amber-700 border border-amber-200 dark:bg-amber-900/30 dark:text-amber-400 dark:border-amber-800' : 'bg-emerald-100 text-emerald-700 border border-emerald-200 dark:bg-emerald-900/30 dark:text-emerald-400 dark:border-emerald-800'}`}>{r?.severity ?? 'Unknown'}</span>
                    {r?.source && (
                      <span className={`text-[10px] font-sans font-medium px-1.5 py-0.5 rounded border ${
                        r.source.toLowerCase().includes('financial times') ? 'bg-rose-100 text-rose-700 border-rose-200 dark:bg-rose-900/30 dark:text-rose-400 dark:border-rose-800' :
                        r.source.toLowerCase().includes('reuters') ? 'bg-orange-100 text-orange-700 border-orange-200 dark:bg-orange-900/30 dark:text-orange-400 dark:border-orange-800' :
                        r.source.toLowerCase().includes('bloomberg') ? 'bg-violet-100 text-violet-700 border-violet-200 dark:bg-violet-900/30 dark:text-violet-400 dark:border-violet-800' :
                        r.source.toLowerCase().includes('internal') || r.source.toLowerCase().includes('kb') ? 'bg-emerald-100 text-emerald-700 border-emerald-200 dark:bg-emerald-900/30 dark:text-emerald-400 dark:border-emerald-800' :
                        'bg-muted/50 text-muted-foreground border-border'
                      }`}>{r.source}</span>
                    )}
                  </div>
                  <p className="text-sm font-sans text-muted-foreground mt-1">{r?.description ?? ''}</p>
                  {r?.recommended_action && <p className="text-xs font-sans text-accent mt-2">{r.recommended_action}</p>}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Fallback if no portfolio match and no AI data */}
        {!pc && (!companyData || (companyData.opportunities.length === 0 && companyData.risks.length === 0)) && !deepDiveData['opportunities'] && (
          <div className="p-4 rounded-lg border border-border bg-secondary/20 text-center">
            <p className="text-sm font-sans text-muted-foreground">No opportunity data available for {companyName}. AI agent is searching...</p>
          </div>
        )}
      </div>
    )
  }

  // ── Deep-dive tab content (financials, ownership, news) ──
  const renderDeepDiveTab = (tab: string) => {
    // ── Activities Tab (synthetic data) ──
    if (tab === 'activities') {
      const activitiesCompanyName = company?.company_name || company?.name || 'Company'
      const activities = [
        { type: 'meeting', title: `Annual Review Meeting with ${activitiesCompanyName}`, date: '2026-04-15', status: 'scheduled', detail: 'Q1 relationship review with CFO and Treasury team. Agenda: facility utilisation, new product opportunities, ESG-linked refinancing discussion.' },
        { type: 'call', title: 'Treasury Check-in Call', date: '2026-03-28', status: 'scheduled', detail: 'Monthly treasury update call. Review cash flow forecasts and hedging strategy.' },
        { type: 'event', title: 'Q1 2026 Earnings Release', date: '2026-04-22', status: 'upcoming', detail: 'Quarterly earnings announcement. Pre-position for potential credit facility discussions post-results.' },
        { type: 'review', title: 'Credit Facility Covenant Review', date: '2026-03-15', status: 'completed', detail: 'Annual covenant compliance review completed. All financial covenants met. Leverage ratio within tolerance.' },
        { type: 'meeting', title: 'ESG Strategy Workshop', date: '2026-03-10', status: 'completed', detail: 'Joint workshop with Sustainability team to explore ESG-linked lending opportunities and green bond advisory.' },
        { type: 'call', title: 'Sector Update Briefing', date: '2026-03-05', status: 'completed', detail: 'Provided sector intelligence briefing covering market trends, peer analysis, and regulatory developments.' },
        { type: 'contract', title: 'RCF Amendment Letter', date: '2026-02-28', status: 'completed', detail: 'Executed amendment to revolving credit facility extending maturity by 12 months with improved pricing.' },
        { type: 'meeting', title: 'Board Presentation - Banking Relationship', date: '2026-02-14', status: 'completed', detail: 'Presented banking relationship overview to client Board. Discussed wallet growth strategy and new product offerings.' },
      ]

      const statusColor = (s: string) => {
        if (s === 'scheduled') return 'bg-blue-100 text-blue-700 border-blue-200 dark:bg-blue-900/30 dark:text-blue-400 dark:border-blue-800'
        if (s === 'upcoming') return 'bg-amber-100 text-amber-700 border-amber-200 dark:bg-amber-900/30 dark:text-amber-400 dark:border-amber-800'
        if (s === 'completed') return 'bg-emerald-100 text-emerald-700 border-emerald-200 dark:bg-emerald-900/30 dark:text-emerald-400 dark:border-emerald-800'
        return 'bg-secondary text-muted-foreground border-border'
      }

      const typeIcon = (t: string) => {
        if (t === 'meeting') return <RiTeamLine className="w-4 h-4 text-blue-500 dark:text-blue-400" />
        if (t === 'call') return <RiContactsLine className="w-4 h-4 text-violet-500 dark:text-violet-400" />
        if (t === 'event') return <RiCalendarEventLine className="w-4 h-4 text-amber-500 dark:text-amber-400" />
        if (t === 'review') return <RiShieldCheckLine className="w-4 h-4 text-emerald-500 dark:text-emerald-400" />
        if (t === 'contract') return <RiFileListLine className="w-4 h-4 text-accent" />
        return <RiPulseLine className="w-4 h-4 text-muted-foreground" />
      }

      const upcoming = activities.filter(a => a.status !== 'completed')
      const past = activities.filter(a => a.status === 'completed')

      return (
        <div className="space-y-6 p-5">
          <TabAgentInsight
            delta="Calendar items below reflect what changed in the last week versus the prior period—use them to sequence prep, not as a substitute for your own diary."
            action="Confirm dates with the client where it matters commercially; nudge anything overdue within 48 hours."
          />
          {/* Upcoming / Scheduled */}
          <div>
            <h3 className="font-serif text-sm font-medium text-foreground mb-3 flex items-center gap-2">
              <RiCalendarEventLine className="w-4 h-4 text-accent" />
              Upcoming
              <span className="text-xs font-sans text-muted-foreground font-normal ml-auto">{upcoming.length} items</span>
            </h3>
            <Card className="bg-card border-border">
              <CardContent className="p-3">
                {upcoming.map((a, i) => (
                  <div key={i} className="flex items-start gap-3 py-2.5 border-b border-border/50 last:border-0">
                    <div className="w-8 h-8 rounded-lg bg-secondary/50 flex items-center justify-center flex-shrink-0 mt-0.5">
                      {typeIcon(a.type)}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-0.5">
                        <span className="text-xs font-sans font-medium text-foreground">{a.title}</span>
                        <span className="text-[10px] font-mono text-muted-foreground ml-auto flex-shrink-0">{a.date}</span>
                      </div>
                      <p className="text-[11px] font-sans text-muted-foreground">{a.detail}</p>
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>

          {/* Completed / Recent */}
          <div>
            <h3 className="font-serif text-sm font-medium text-foreground mb-3 flex items-center gap-2">
              <RiCheckDoubleLine className="w-4 h-4 text-emerald-500 dark:text-emerald-400" />
              Completed
              <span className="text-xs font-sans text-muted-foreground font-normal ml-auto">{past.length} items</span>
            </h3>
            <Card className="bg-card border-border">
              <CardContent className="p-3">
                {past.map((a, i) => (
                  <div key={i} className="flex items-start gap-3 py-2.5 border-b border-border/50 last:border-0">
                    <div className="w-8 h-8 rounded-lg bg-secondary/50 flex items-center justify-center flex-shrink-0 mt-0.5">
                      {typeIcon(a.type)}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-0.5">
                        <span className="text-xs font-sans font-medium text-foreground">{a.title}</span>
                        <span className="text-[10px] font-mono text-muted-foreground ml-auto flex-shrink-0">{a.date}</span>
                      </div>
                      <p className="text-[11px] font-sans text-muted-foreground">{a.detail}</p>
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>
        </div>
      )
    }

    const deepData = deepDiveData[tab]
    const isLoading = deepDiveLoading[tab]

    const tabInsightAction =
      tab === 'financials' ? 'Use updated figures to sanity-check covenants and liquidity before you commit to structure.' :
      tab === 'news' ? 'Pick one headline and one “so what” for the client—avoid dumping the full wire.' :
      tab === 'activities' ? 'Sequence follow-ups so nothing material sits more than a week without owner or date.' :
      'Cross-check this view with Client 360 overview before you take a firm view to credit or product partners.'

    return (
      <div className="p-5 space-y-4">
        <TabAgentInsight
          delta={`Compared with last week, treat this ${tab} panel as your latest pull from KB${tab === 'news' || tab === 'financials' ? ' + web where enabled' : ''}—refresh if you need a live read ahead of a meeting.`}
          action={tabInsightAction}
        />
        {/* Deep dive agent data */}
        {isLoading && (
          <div className="space-y-4">
            <div className="flex items-center gap-3 text-accent">
              <RiLoader4Line className="w-5 h-5 animate-spin" />
              <div>
                <p className="text-sm font-sans font-medium">{tab === 'news' ? 'Searching KB + web for headlines…' : tab === 'financials' ? 'Searching KB + web for financial context…' : 'Searching your knowledge base…'}</p>
                <p className="text-xs font-sans text-muted-foreground mt-0.5">Extracting {tab} data for {companyName}</p>
              </div>
            </div>
            <div className="space-y-2">
              <div className="animate-pulse bg-muted rounded-lg h-4 w-full" />
              <div className="animate-pulse bg-muted rounded-lg h-4 w-3/4" />
              <div className="animate-pulse bg-muted rounded-lg h-4 w-5/6" />
            </div>
          </div>
        )}

        {deepData && (
          <>
            {deepData.answer && (
              <div className="p-4 rounded-lg border border-accent/20 bg-accent/5">
                <div className="flex items-start gap-2 mb-2">
                  <RiSparklingLine className="w-4 h-4 text-accent mt-0.5 flex-shrink-0" />
                  <span className="text-xs font-sans text-accent uppercase tracking-wide font-medium">Research briefing — {tab}</span>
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
                        {dp?.source && (
                          <span className={`text-[10px] font-sans font-medium px-1.5 py-0.5 rounded border ${
                            dp.source.toLowerCase().includes('financial times') ? 'bg-rose-100 text-rose-700 border-rose-200 dark:bg-rose-900/30 dark:text-rose-400 dark:border-rose-800' :
                            dp.source.toLowerCase().includes('reuters') ? 'bg-orange-100 text-orange-700 border-orange-200 dark:bg-orange-900/30 dark:text-orange-400 dark:border-orange-800' :
                            dp.source.toLowerCase().includes('bloomberg') ? 'bg-violet-100 text-violet-700 border-violet-200 dark:bg-violet-900/30 dark:text-violet-400 dark:border-violet-800' :
                            dp.source.toLowerCase().includes('wall street') || dp.source.toLowerCase().includes('wsj') ? 'bg-stone-100 text-stone-700 border-stone-200 dark:bg-stone-900/30 dark:text-stone-400 dark:border-stone-800' :
                            dp.source.toLowerCase().includes('london stock') ? 'bg-blue-100 text-blue-700 border-blue-200 dark:bg-blue-900/30 dark:text-blue-400 dark:border-blue-800' :
                            dp.source.toLowerCase().includes('fca') ? 'bg-indigo-100 text-indigo-700 border-indigo-200 dark:bg-indigo-900/30 dark:text-indigo-400 dark:border-indigo-800' :
                            dp.source.toLowerCase().includes('internal') || dp.source.toLowerCase().includes('kb') ? 'bg-emerald-100 text-emerald-700 border-emerald-200 dark:bg-emerald-900/30 dark:text-emerald-400 dark:border-emerald-800' :
                            'bg-muted/50 text-muted-foreground border-border'
                          }`}>{dp.source}</span>
                        )}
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
                        {n?.source && (
                          <span className={`inline-flex items-center text-[10px] font-sans font-medium px-1.5 py-0.5 rounded border ${
                            n.source.toLowerCase().includes('financial times') ? 'bg-rose-100 text-rose-700 border-rose-200 dark:bg-rose-900/30 dark:text-rose-400 dark:border-rose-800' :
                            n.source.toLowerCase().includes('reuters') ? 'bg-orange-100 text-orange-700 border-orange-200 dark:bg-orange-900/30 dark:text-orange-400 dark:border-orange-800' :
                            n.source.toLowerCase().includes('bloomberg') ? 'bg-violet-100 text-violet-700 border-violet-200 dark:bg-violet-900/30 dark:text-violet-400 dark:border-violet-800' :
                            n.source.toLowerCase().includes('wall street') || n.source.toLowerCase().includes('wsj') ? 'bg-stone-100 text-stone-700 border-stone-200 dark:bg-stone-900/30 dark:text-stone-400 dark:border-stone-800' :
                            n.source.toLowerCase().includes('city a.m') ? 'bg-cyan-100 text-cyan-700 border-cyan-200 dark:bg-cyan-900/30 dark:text-cyan-400 dark:border-cyan-800' :
                            n.source.toLowerCase().includes('associated press') ? 'bg-red-100 text-red-700 border-red-200 dark:bg-red-900/30 dark:text-red-400 dark:border-red-800' :
                            'bg-accent/10 text-accent border-accent/20'
                          }`}>{n.source}</span>
                        )}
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
                          <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${(rec.priority ?? '').toLowerCase() === 'high' ? 'bg-emerald-100 text-emerald-700 border border-emerald-200 dark:bg-emerald-900/30 dark:text-emerald-400 dark:border-emerald-800' : (rec.priority ?? '').toLowerCase() === 'medium' ? 'bg-amber-100 text-amber-700 border border-amber-200 dark:bg-amber-900/30 dark:text-amber-400 dark:border-amber-800' : 'bg-secondary text-muted-foreground border border-border'}`}>{rec.priority}</span>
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

        {/* Context from portfolio data (shown after AI insights) */}
        {tab === 'financials' && portfolioMatch && (
          <div className="p-4 rounded-lg border border-accent/20 bg-accent/5">
            <div className="flex items-start gap-2 mb-2">
              <RiSparklingLine className="w-4 h-4 text-accent mt-0.5 flex-shrink-0" />
              <span className="text-xs font-sans text-accent uppercase tracking-wide font-medium">Portfolio Financial Data</span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {[
                { label: 'Revenue', value: fmtNum(portfolioMatch.annual_revenue_gbp_bn, 'B') },
                { label: 'Market Cap', value: fmtNum(portfolioMatch.market_cap_gbp_bn, 'B') },
                { label: 'EBITDA', value: fmtNum(portfolioMatch.ebitda_gbp_bn, 'B') },
                { label: 'Net Debt', value: fmtNum(portfolioMatch.net_debt_gbp_bn, 'B') },
                { label: 'S&P Rating', value: portfolioMatch.sp_rating || 'NR' },
                { label: 'Leverage', value: portfolioMatch.leverage_ratio != null ? `${portfolioMatch.leverage_ratio}x` : 'N/A' },
              ].map((item, i) => (
                <div key={i} className="flex items-center justify-between text-sm font-sans">
                  <span className="text-muted-foreground">{item.label}</span>
                  <span className="font-mono text-foreground">{item.value}</span>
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

      </div>
    )
  }

  // ── Portfolio Cards View (when no company selected) ──
  if (companyName === 'Select a Company') {
    return (
      <PortfolioCardsView
        portfolioCompanies={Array.isArray(portfolioCompanies) ? portfolioCompanies : []}
        onCompanySelect={(name: string) => { if (onCompanySelect) onCompanySelect(name) }}
      />
    )
  }

  // ── Derived KPI values for the detail header ──
  const pc = portfolioMatch
  const walletEstimate = pc?.wallet_estimate_gbp_m ?? 0
  const ytdRevenue = pc?.annual_revenue_gbp_bn ? (pc.annual_revenue_gbp_bn * 1000 * (pc.bank_share_est_pct ?? 10) / 100) : 0
  const activeProductCount = Array.isArray(pc?.existing_products_likely) ? pc.existing_products_likely.length : 0
  const relationshipYears = pc ? Math.max(3, Math.min(15, Math.round((pc.wallet_estimate_gbp_m ?? 10) / 5))) : 0
  const relationshipSince = relationshipYears > 0 ? (new Date().getFullYear() - relationshipYears) : null

  // Synthesize a primary contact from key_contacts
  const primaryContact = pc && Array.isArray(pc.key_contacts) && pc.key_contacts.length > 0
    ? pc.key_contacts[0]
    : null

  // Generate synthetic contact details from company name
  const contactEmail = primaryContact
    ? `${(primaryContact.name ?? 'contact').toLowerCase().replace(/[^a-z]/g, '.').replace(/\.+/g, '.').replace(/^\.|\.$/, '')}@${(pc?.website ?? 'company.com').replace('https://', '').replace('http://', '').replace('www.', '').split('/')[0]}`
    : ''
  const contactPhone = primaryContact ? '+44 20 7946 ' + String(1000 + ((pc?.id ?? 0) * 137) % 9000).padStart(4, '0') : ''

  // ── Company Detail View (when company selected) ──
  return (
    <div className="flex flex-col h-full">
      {/* ═══ Company Header Bar ═══ */}
      <div className="flex items-center gap-3 mb-3">
        <button
          onClick={() => { if (onBackToPortfolio) onBackToPortfolio() }}
          className="w-9 h-9 rounded-lg bg-secondary/50 border border-border flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors flex-shrink-0"
          title="Back to previous screen"
        >
          <RiArrowLeftLine className="w-5 h-5" />
        </button>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <h2 className="font-serif text-xl font-semibold text-foreground truncate">{companyName}</h2>
            {pc?.ticker && <span className="text-sm font-mono text-muted-foreground">{pc.ticker}</span>}
          </div>
          <div className="flex items-center gap-2 flex-wrap mt-0.5">
            {(company?.sector || pc?.sector || companyData?.tradeSignal?.sector) && (
              <Badge variant="outline" className="text-xs font-sans">{company?.sector || pc?.sector || companyData?.tradeSignal?.sector}</Badge>
            )}
            {pc?.sub_sector && <span className="text-xs font-sans text-muted-foreground">{pc.sub_sector}</span>}
            {pc?.strategic_importance && (
              <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-medium ${strategicBadgeClass(pc.strategic_importance)}`}>{pc.strategic_importance}</span>
            )}
            {pc?.signal && (
              <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-medium ${signalBadgeClass(pc.signal_type)}`}>{pc.signal}</span>
            )}
          </div>
        </div>

        {allCompanyNames.length > 0 && (
          <div className="flex items-center gap-1.5 flex-shrink-0">
            <button
              onClick={() => {
                const idx = allCompanyNames.indexOf(companyName)
                const prevIdx = idx > 0 ? idx - 1 : allCompanyNames.length - 1
                if (onCompanySelect) onCompanySelect(allCompanyNames[prevIdx])
              }}
              className="w-7 h-7 rounded-md border border-border flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-secondary/50 transition-colors"
              title="Previous company"
            >
              <RiArrowRightSLine className="w-4 h-4 rotate-180" />
            </button>
            <span className="text-[10px] font-sans text-muted-foreground px-1">{allCompanyNames.indexOf(companyName) + 1}/{allCompanyNames.length}</span>
            <button
              onClick={() => {
                const idx = allCompanyNames.indexOf(companyName)
                const nextIdx = idx < allCompanyNames.length - 1 ? idx + 1 : 0
                if (onCompanySelect) onCompanySelect(allCompanyNames[nextIdx])
              }}
              className="w-7 h-7 rounded-md border border-border flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-secondary/50 transition-colors"
              title="Next company"
            >
              <RiArrowRightSLine className="w-4 h-4" />
            </button>
            <button
              onClick={() => { if (onBackToPortfolio) onBackToPortfolio() }}
              className="w-7 h-7 rounded-md border border-border flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-secondary/50 transition-colors ml-1"
              title="Back to all companies"
            >
              <RiGridLine className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>

      {/* ═══ KPI Metric Cards Row ═══ */}
      {pc && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-4">
          <Card className="bg-card border-border">
            <CardContent className="p-3.5">
              <span className="text-[10px] font-sans text-muted-foreground uppercase tracking-widest">Wallet Estimate</span>
              <p className="font-serif text-lg font-semibold text-foreground mt-0.5">{'\u00A3'}{walletEstimate}M</p>
              <p className="text-[10px] font-sans text-muted-foreground mt-0.5">Bank share: {pc.bank_share_est_pct ?? 0}%</p>
            </CardContent>
          </Card>
          <Card className="bg-card border-border">
            <CardContent className="p-3.5">
              <span className="text-[10px] font-sans text-muted-foreground uppercase tracking-widest">YTD Revenue (Est.)</span>
              <p className="font-serif text-lg font-semibold text-accent mt-0.5">{'\u00A3'}{ytdRevenue > 0 ? ytdRevenue.toFixed(1) : '--'}M</p>
              <p className="text-[10px] font-sans text-muted-foreground mt-0.5">Growth gap: {'\u00A3'}{pc.cross_sell_gap_gbp_m ?? 0}M</p>
            </CardContent>
          </Card>
          <Card className="bg-card border-border">
            <CardContent className="p-3.5">
              <span className="text-[10px] font-sans text-muted-foreground uppercase tracking-widest">Relationship Since</span>
              <p className="font-serif text-lg font-semibold text-foreground mt-0.5">{relationshipSince ?? '--'}</p>
              <p className="text-[10px] font-sans text-muted-foreground mt-0.5">{relationshipYears > 0 ? `${relationshipYears} years` : '--'}</p>
            </CardContent>
          </Card>
          <Card className="bg-card border-border">
            <CardContent className="p-3.5">
              <span className="text-[10px] font-sans text-muted-foreground uppercase tracking-widest">Active Products</span>
              <p className="font-serif text-lg font-semibold text-foreground mt-0.5">{activeProductCount}</p>
              <p className="text-[10px] font-sans text-muted-foreground mt-0.5">{Array.isArray(pc.products_not_held) && pc.products_not_held.length > 0 ? `${pc.products_not_held.length} gaps identified` : 'Full penetration'}</p>
            </CardContent>
          </Card>
        </div>
      )}

      {/* ═══ Primary Contact + Quick Actions Row ═══ */}
      {pc && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 mb-4">
          {/* Primary Contact Card */}
          {primaryContact && (
            <Card className="bg-card border-border">
              <CardContent className="p-3.5">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-accent/15 flex items-center justify-center flex-shrink-0">
                    <RiUser3Line className="w-5 h-5 text-accent" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-sans font-medium text-foreground">{primaryContact.name ?? 'TBC'}</span>
                      <span className="text-xs font-sans text-muted-foreground">{primaryContact.role ?? ''}</span>
                    </div>
                    <div className="flex items-center gap-3 mt-1 flex-wrap">
                      <span className="text-xs font-sans text-muted-foreground flex items-center gap-1">
                        <RiMailSendLine className="w-3 h-3" />{contactEmail}
                      </span>
                      <span className="text-xs font-sans text-muted-foreground flex items-center gap-1">
                        <RiContactsLine className="w-3 h-3" />{contactPhone}
                      </span>
                    </div>
                  </div>
                </div>
                {/* Additional contacts */}
                {Array.isArray(pc.key_contacts) && pc.key_contacts.length > 1 && (
                  <div className="mt-2 pt-2 border-t border-border/50 flex flex-wrap gap-1.5">
                    {pc.key_contacts.slice(1).map((c: any, i: number) => (
                      <span key={i} className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-sans bg-secondary border border-border text-muted-foreground">
                        <RiUser3Line className="w-2.5 h-2.5" />{c?.name ?? 'TBC'} ({c?.role ?? ''})
                      </span>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          )}

          {/* RM Info + Credit Summary */}
          <Card className="bg-card border-border">
            <CardContent className="p-3.5">
              <div className="flex items-center gap-2 mb-2">
                <RiShieldCheckLine className="w-4 h-4 text-accent" />
                <span className="text-xs font-sans text-muted-foreground uppercase tracking-wide font-medium">Credit Profile</span>
              </div>
              <div className="grid grid-cols-3 gap-2 text-xs font-sans">
                <div>
                  <span className="text-muted-foreground block">S&P</span>
                  <span className="font-mono font-medium text-foreground">{pc.sp_rating || 'NR'}</span>
                </div>
                <div>
                  <span className="text-muted-foreground block">Moody's</span>
                  <span className="font-mono font-medium text-foreground">{pc.moodys_rating || 'NR'}</span>
                </div>
                <div>
                  <span className="text-muted-foreground block">Outlook</span>
                  <span className={`font-medium ${ratingColor(pc.rating_outlook)}`}>{pc.rating_outlook || 'N/A'}</span>
                </div>
              </div>
              {companyData?.rmName && (
                <div className="mt-2 pt-2 border-t border-border/50 flex items-center gap-2 text-xs font-sans">
                  <span className="text-muted-foreground">Relationship Manager:</span>
                  <span className="font-medium text-accent">{companyData.rmName}</span>
                </div>
              )}
              {pc.annual_review_due && (
                <div className="flex items-center gap-2 text-xs font-sans mt-1">
                  <span className="text-muted-foreground">Annual Review:</span>
                  <span className="font-mono text-foreground">{pc.annual_review_due}</span>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {/* Full-width Tabs */}
      <Card className="bg-card border-border flex-1 flex flex-col" style={{ minHeight: '500px' }}>
        {/* Tab Navigation */}
        <div className="border-b border-border px-3 pt-3 flex-shrink-0">
          <div className="flex gap-1 overflow-x-auto">
            {tabs.map(tab => (
              <button
                key={tab.key}
                onClick={() => setActiveTab(tab.key)}
                className={`flex items-center gap-1.5 px-3 py-2 rounded-t-lg text-xs font-sans transition-colors whitespace-nowrap ${activeTab === tab.key ? 'bg-secondary text-foreground border border-border border-b-0' : 'text-muted-foreground hover:text-foreground hover:bg-secondary/30'}`}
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
        ) : activeTab === 'opportunities' ? (
          <ScrollArea className="flex-1">
            {renderOpportunitiesTab()}
          </ScrollArea>
        ) : (
          <ScrollArea className="flex-1">
            {renderDeepDiveTab(activeTab)}
          </ScrollArea>
        )}
      </Card>
    </div>
  )
}
