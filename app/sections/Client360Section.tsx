'use client'

import React, { useState, useRef, useEffect } from 'react'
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
  RiArrowRightSLine, RiFileListLine, RiPulseLine, RiRefreshLine
} from 'react-icons/ri'

const CHAT_AGENT_ID = '69b869c10472dd578e2f929a'

interface Client360Props {
  company: any
  allData: any
}

interface ChatMsg {
  role: 'user' | 'assistant' | 'system'
  content: string
  parsed?: any
  agentStep?: string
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
        if (line.startsWith('### ')) return <h4 key={i} className="font-semibold text-sm mt-2 mb-1 font-serif text-foreground">{line.slice(4)}</h4>
        if (line.startsWith('## ')) return <h3 key={i} className="font-semibold text-base mt-2 mb-1 font-serif text-foreground">{line.slice(3)}</h3>
        if (line.startsWith('# ')) return <h2 key={i} className="font-bold text-lg mt-3 mb-1 font-serif text-foreground">{line.slice(2)}</h2>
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

  // Path 1: Standard success response
  let d = result?.response?.result ?? result?.result ?? result?.response
  if (!d && result?.success === false) return null

  // If the whole result has answer/data_points at top level
  if (result?.answer || result?.data_points) d = result

  if (!d) return null

  // Handle string responses
  if (typeof d === 'string') {
    try { d = JSON.parse(d) } catch {
      const p = parseLLMJson(d)
      if (p && typeof p === 'object') d = p
      else return { answer: d, data_points: [], recommendations: [], suggested_followups: [], confidence: '' }
    }
  }

  // Unwrap nested result/response
  if (d?.result && typeof d.result === 'object' && !Array.isArray(d.result)) d = d.result
  if (d?.response?.result && typeof d.response.result === 'object') d = d.response.result

  // Handle text field containing JSON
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

  // Handle message field
  if (!d.answer && d?.message && typeof d.message === 'string') {
    try {
      const mp = JSON.parse(d.message)
      if (mp && typeof mp === 'object') d = mp
    } catch {
      d = { ...d, answer: d.message }
    }
  }

  // Ensure answer is a string
  if (d?.answer && typeof d.answer !== 'string') {
    d.answer = JSON.stringify(d.answer)
  }

  return d
}

// Extract a plain text answer from any response shape
function extractAnswer(result: any): string {
  if (!result) return ''
  const parsed = parseAgentResponse(result)
  if (parsed?.answer) return parsed.answer
  // Fallback: try raw paths
  const raw = result?.response?.result
  if (typeof raw === 'string') return raw
  if (raw?.text) return raw.text
  if (raw?.message) return raw.message
  if (result?.response?.message) return result.response.message
  return ''
}

export default function Client360Section({ company, allData }: Client360Props) {
  const [messages, setMessages] = useState<ChatMsg[]>([])
  const [input, setInput] = useState('')
  const [chatLoading, setChatLoading] = useState(false)
  const [activeTab, setActiveTab] = useState<string>('chat')
  const scrollRef = useRef<HTMLDivElement>(null)
  const companyName = company?.company_name ?? 'Select a Company'
  const prevCompanyRef = useRef<string>('')

  // Tab-specific data loaded via agent
  const [tabData, setTabData] = useState<Record<string, any>>({})
  const [tabLoading, setTabLoading] = useState<Record<string, boolean>>({})

  // Agentic steps for visual flow
  const [agentSteps, setAgentSteps] = useState<string[]>([])
  const [isAgentWorking, setIsAgentWorking] = useState(false)

  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight
  }, [messages])

  // When company changes, auto-trigger the overview analysis
  useEffect(() => {
    if (companyName && companyName !== 'Select a Company' && companyName !== prevCompanyRef.current) {
      prevCompanyRef.current = companyName
      setMessages([])
      setTabData({})
      setAgentSteps([])
      setActiveTab('chat')
      runAgenticOverview(companyName)
    }
  }, [companyName])

  // Agentic overview: shows step-by-step agent workflow
  const runAgenticOverview = async (name: string) => {
    setIsAgentWorking(true)
    setAgentSteps([])

    // Step 1: Searching
    setAgentSteps(['Searching knowledge base for company profile...'])
    setMessages([{
      role: 'system',
      content: `Analyzing ${name} across all knowledge base sources...`,
      agentStep: 'searching'
    }])

    try {
      setAgentSteps(prev => [...prev, 'Querying knowledge base for company data...'])

      const result = await callAIAgent(
        `Search the ENTIRE knowledge base thoroughly for ALL information about the company "${name}".

CRITICAL: ONLY use data found in the uploaded knowledge base files. Do NOT use any external or internet data. Do NOT fabricate or invent any information.

Look through ALL uploaded documents and extract EVERY data point you can find about this company:
- Company profile: sector, segment, relationship status, identifiers
- Financial data: filings, revenue figures, exposure amounts, dates
- Directors/Officers: names and titles
- Ownership: shareholders, ownership percentages, parent/subsidiary relationships
- News/Events: recent news, events, press releases
- Trade activity: signals, volumes, market indicators

IMPORTANT: Return ALL data you find from the uploaded files. For the answer field, provide a comprehensive narrative summary of what was found. For data_points, list EVERY individual fact found. For recommendations, suggest actions based on the data found.

If the company name appears slightly different in the uploaded data, still include those results. If no data is found for this company in the knowledge base, clearly state that.`,
        CHAT_AGENT_ID
      )

      setAgentSteps(prev => [...prev, 'Processing and structuring findings...'])

      const parsed = parseAgentResponse(result)
      const answer = parsed?.answer || extractAnswer(result)

      setAgentSteps(prev => [...prev, 'Analysis complete'])

      // Build the response message
      const responseMsg: ChatMsg = {
        role: 'assistant',
        content: answer || `Here is the comprehensive analysis for ${name} based on the knowledge base data.`,
        parsed: parsed,
        agentStep: 'complete'
      }

      setMessages([responseMsg])

      // Store the overview data for tabs
      if (parsed) {
        setTabData(prev => ({ ...prev, overview: parsed }))
      }

    } catch (err) {
      setMessages([{
        role: 'assistant',
        content: `I was unable to retrieve data for ${name}. This could mean the company name doesn't exactly match entries in the knowledge base. Try asking me directly in the chat below.`,
        agentStep: 'error'
      }])
      setAgentSteps(prev => [...prev, 'Could not complete - try the chat for specific queries'])
    }

    setIsAgentWorking(false)
  }

  // Load tab-specific data on demand
  const loadTabData = async (tab: string) => {
    if (tabData[tab] || tabLoading[tab] || companyName === 'Select a Company') return

    setTabLoading(prev => ({ ...prev, [tab]: true }))

    const prompts: Record<string, string> = {
      financials: `Search the knowledge base for ALL financial data about "${companyName}". ONLY use data from the uploaded files - do NOT use external or internet data. Return every filing, revenue figure, exposure amount, financial metric, and date you can find in the knowledge base. Be thorough - include ALL records that match this company. If no financial data exists for this company in the knowledge base, clearly state that.`,
      ownership: `Search the knowledge base for ALL ownership and governance data about "${companyName}". ONLY use data from the uploaded files - do NOT use external or internet data. Return every shareholder, ownership percentage, director name, title, and corporate relationship you can find. If no ownership data exists for this company in the knowledge base, clearly state that.`,
      news: `Search the knowledge base for ALL news, events, and announcements related to "${companyName}". ONLY use data from the uploaded files - do NOT use external or internet data. Return every news item with its date, headline, description, and source. If no news data exists for this company in the knowledge base, clearly state that.`,
      signals: `Search the knowledge base for ALL trade signals and market indicators related to "${companyName}". ONLY use data from the uploaded files - do NOT use external or internet data. Return every signal with its type, date, value, direction, and any market implications. If no trade signal data exists for this company in the knowledge base, clearly state that.`
    }

    try {
      const result = await callAIAgent(prompts[tab] || '', CHAT_AGENT_ID)
      const parsed = parseAgentResponse(result)
      const answer = parsed?.answer || extractAnswer(result)
      setTabData(prev => ({ ...prev, [tab]: { ...parsed, answer } }))
    } catch {
      setTabData(prev => ({ ...prev, [tab]: { answer: 'Unable to load data. Try asking in the chat.', data_points: [] } }))
    }

    setTabLoading(prev => ({ ...prev, [tab]: false }))
  }

  // When switching tabs, auto-load data
  useEffect(() => {
    if (activeTab !== 'chat' && activeTab !== 'overview') {
      loadTabData(activeTab)
    }
  }, [activeTab])

  const sendMessage = async (msg?: string) => {
    const text = msg ?? input
    if (!text.trim()) return
    const contextPrefix = companyName !== 'Select a Company'
      ? `Regarding the company "${companyName}" in the ${company?.sector ?? 'unknown'} sector, search the ENTIRE knowledge base (all uploaded files) and provide detailed findings. ONLY use data from the uploaded files - do NOT use external or internet data. Answer: `
      : 'Search the entire knowledge base (all uploaded files) and answer using ONLY data from the uploaded files - do NOT use external or internet data: '
    setMessages(prev => [...prev, { role: 'user', content: text }])
    setInput('')
    setChatLoading(true)
    try {
      const result = await callAIAgent(contextPrefix + text, CHAT_AGENT_ID)
      const parsed = parseAgentResponse(result)
      const answer = parsed?.answer || extractAnswer(result) || 'No response received.'
      setMessages(prev => [...prev, {
        role: 'assistant',
        content: answer,
        parsed
      }])
    } catch {
      setMessages(prev => [...prev, { role: 'assistant', content: 'An error occurred. Please try again.' }])
    }
    setChatLoading(false)
  }

  // Data from the dashboard for this company
  const topOps = Array.isArray(allData?.top_opportunities) ? allData.top_opportunities : []
  const risks = Array.isArray(allData?.risk_alerts) ? allData.risk_alerts : []
  const prospects = Array.isArray(allData?.prospects) ? allData.prospects : []
  const companyOps = topOps.filter((o: any) => (o?.company_name ?? '').toLowerCase() === (companyName ?? '').toLowerCase())
  const companyRisks = risks.filter((r: any) => (r?.company ?? '').toLowerCase() === (companyName ?? '').toLowerCase())
  const companyProspect = prospects.find((p: any) => (p?.company_name ?? '').toLowerCase() === (companyName ?? '').toLowerCase())

  const tabs = [
    { key: 'chat', label: 'AI Chat', icon: <RiChatSmile2Line className="w-3.5 h-3.5" /> },
    { key: 'financials', label: 'Financials', icon: <RiLineChartLine className="w-3.5 h-3.5" /> },
    { key: 'ownership', label: 'Ownership', icon: <RiTeamLine className="w-3.5 h-3.5" /> },
    { key: 'news', label: 'News', icon: <RiNewspaperLine className="w-3.5 h-3.5" /> },
    { key: 'signals', label: 'Signals', icon: <RiSignalTowerLine className="w-3.5 h-3.5" /> },
  ]

  // Render tab data content (used for financials, ownership, news, signals)
  const renderTabContent = (tab: string) => {
    if (tabLoading[tab]) {
      return (
        <div className="space-y-4 p-6">
          <div className="flex items-center gap-3 text-accent">
            <RiLoader4Line className="w-5 h-5 animate-spin" />
            <div>
              <p className="text-sm font-sans font-medium">AI Agent is searching the knowledge base...</p>
              <p className="text-xs font-sans text-muted-foreground mt-0.5">Extracting {tab} data for {companyName}</p>
            </div>
          </div>
          <div className="space-y-2">
            <div className="skeleton-shimmer h-4 w-full rounded" />
            <div className="skeleton-shimmer h-4 w-3/4 rounded" />
            <div className="skeleton-shimmer h-4 w-5/6 rounded" />
            <div className="skeleton-shimmer h-12 w-full rounded mt-3" />
            <div className="skeleton-shimmer h-12 w-full rounded" />
          </div>
        </div>
      )
    }

    const data = tabData[tab]
    if (!data) {
      return (
        <div className="p-6 text-center">
          <Button onClick={() => loadTabData(tab)} variant="outline" className="font-sans text-sm border-accent text-accent">
            <RiRefreshLine className="w-4 h-4 mr-2" />Load {tab} Data
          </Button>
        </div>
      )
    }

    return (
      <div className="p-5 space-y-4">
        {/* Agent answer narrative */}
        {data.answer && (
          <div className="p-4 rounded-lg border border-accent/20 bg-accent/5">
            <div className="flex items-start gap-2 mb-2">
              <RiSparklingLine className="w-4 h-4 text-accent mt-0.5 flex-shrink-0" />
              <span className="text-xs font-sans text-accent uppercase tracking-wide font-medium">AI Analysis</span>
            </div>
            <div className="text-sm font-sans text-foreground leading-relaxed">
              {renderMarkdown(data.answer)}
            </div>
          </div>
        )}

        {/* Data points */}
        {Array.isArray(data.data_points) && data.data_points.length > 0 && (
          <div>
            <h4 className="text-xs font-sans text-muted-foreground uppercase tracking-wide mb-2 flex items-center gap-1.5">
              <RiFileListLine className="w-3.5 h-3.5" /> Data Points ({data.data_points.length})
            </h4>
            <div className="space-y-1.5">
              {data.data_points.map((dp: any, i: number) => (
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

        {/* Recommendations */}
        {Array.isArray(data.recommendations) && data.recommendations.length > 0 && (
          <div>
            <h4 className="text-xs font-sans text-muted-foreground uppercase tracking-wide mb-2">Recommendations</h4>
            <div className="space-y-2">
              {data.recommendations.map((rec: any, i: number) => (
                <div key={i} className="p-3 rounded-lg border border-border bg-secondary/20">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-sans font-medium text-foreground">{rec?.action ?? ''}</span>
                    {rec?.priority && (
                      <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${
                        (rec.priority ?? '').toLowerCase() === 'high' ? 'bg-emerald-900/30 text-emerald-400 border border-emerald-800' :
                        (rec.priority ?? '').toLowerCase() === 'medium' ? 'bg-amber-900/30 text-amber-400 border border-amber-800' :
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
      </div>
    )
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-5 gap-6 h-full">
      {/* Left Panel - Company Profile + Agentic Context */}
      <div className="lg:col-span-2 space-y-4">
        {/* Company Header Card */}
        <Card className="bg-card border-border">
          <CardContent className="p-5">
            <div className="flex items-start justify-between">
              <div>
                <h2 className="font-serif text-xl font-semibold text-foreground">{companyName}</h2>
                <div className="flex items-center gap-2 mt-1.5">
                  {company?.sector && <Badge variant="outline" className="text-xs font-sans">{company.sector}</Badge>}
                  {company?.segment && <Badge variant="outline" className="text-xs font-sans">{company.segment}</Badge>}
                </div>
              </div>
              <div className="w-10 h-10 rounded-lg bg-accent/15 flex items-center justify-center">
                <RiBuilding2Line className="w-5 h-5 text-accent" />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Agent Workflow Steps */}
        {(agentSteps.length > 0 || isAgentWorking) && (
          <Card className="bg-card border-border">
            <CardContent className="p-4">
              <div className="flex items-center gap-2 mb-3">
                <RiSparklingLine className="w-4 h-4 text-accent" />
                <span className="text-xs font-sans text-accent uppercase tracking-wide font-medium">Agent Workflow</span>
                {isAgentWorking && <RiLoader4Line className="w-3.5 h-3.5 text-accent animate-spin ml-auto" />}
              </div>
              <div className="space-y-2">
                {agentSteps.map((step, i) => (
                  <div key={i} className="flex items-start gap-2">
                    <div className={`w-4 h-4 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5 ${
                      i === agentSteps.length - 1 && isAgentWorking ? 'bg-accent/20' : 'bg-emerald-900/30'
                    }`}>
                      {i === agentSteps.length - 1 && isAgentWorking
                        ? <RiPulseLine className="w-2.5 h-2.5 text-accent animate-pulse" />
                        : <RiCheckDoubleLine className="w-2.5 h-2.5 text-emerald-400" />
                      }
                    </div>
                    <span className="text-xs font-sans text-muted-foreground">{step}</span>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        )}

        {/* Dashboard Context Cards */}
        {companyOps.length > 0 && (
          <Card className="bg-card border-border">
            <CardHeader className="pb-2 pt-4 px-5">
              <CardTitle className="font-serif text-sm flex items-center gap-1.5">
                <RiLineChartLine className="w-4 h-4 text-accent" /> Opportunities
              </CardTitle>
            </CardHeader>
            <CardContent className="px-5 pb-4">
              <div className="space-y-2">
                {companyOps.map((op: any, i: number) => (
                  <div key={i} className="p-2.5 rounded-lg border border-border bg-secondary/20 text-sm">
                    <div className="flex justify-between mb-1">
                      <span className="font-sans font-medium text-foreground text-xs">{op?.recommended_action ?? ''}</span>
                      <span className="font-mono text-accent text-xs">{op?.estimated_wallet ?? ''}</span>
                    </div>
                    {op?.justification && <p className="text-xs font-sans text-muted-foreground">{op.justification}</p>}
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        )}

        {companyRisks.length > 0 && (
          <Card className="bg-card border-border">
            <CardHeader className="pb-2 pt-4 px-5">
              <CardTitle className="font-serif text-sm flex items-center gap-1.5 text-red-400">
                <RiPulseLine className="w-4 h-4" /> Risk Alerts
              </CardTitle>
            </CardHeader>
            <CardContent className="px-5 pb-4">
              <div className="space-y-2">
                {companyRisks.map((r: any, i: number) => (
                  <div key={i} className="p-2.5 rounded-lg border border-red-900/30 bg-red-900/10 text-sm">
                    <span className="text-xs font-sans font-medium text-red-400">{r?.severity ?? ''}</span>
                    <p className="text-xs font-sans text-muted-foreground mt-1">{r?.description ?? ''}</p>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        )}

        {companyProspect && (
          <Card className="bg-card border-border">
            <CardHeader className="pb-2 pt-4 px-5">
              <CardTitle className="font-serif text-sm">Prospect Info</CardTitle>
            </CardHeader>
            <CardContent className="px-5 pb-4 text-sm">
              <p className="text-xs font-sans text-muted-foreground">{companyProspect.rationale ?? ''}</p>
              {companyProspect.suggested_approach && (
                <p className="text-xs font-sans text-accent mt-2">Approach: {companyProspect.suggested_approach}</p>
              )}
            </CardContent>
          </Card>
        )}

        {/* Reload Button */}
        {companyName !== 'Select a Company' && !isAgentWorking && (
          <Button
            onClick={() => runAgenticOverview(companyName)}
            variant="outline"
            className="w-full font-sans text-xs border-accent/30 text-accent hover:bg-accent/10"
          >
            <RiRefreshLine className="w-3.5 h-3.5 mr-1.5" />Re-analyze from Knowledge Base
          </Button>
        )}
      </div>

      {/* Right Panel - Agentic Chat + Data Tabs */}
      <div className="lg:col-span-3">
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
                  {tabLoading[tab.key] && <RiLoader4Line className="w-3 h-3 animate-spin" />}
                </button>
              ))}
            </div>
          </div>

          {/* Tab Content */}
          {activeTab === 'chat' ? (
            <>
              <ScrollArea className="flex-1">
                <div ref={scrollRef} className="p-4 space-y-4">
                  {messages.length === 0 && !isAgentWorking && (
                    <div className="text-center py-8">
                      <div className="w-14 h-14 rounded-full bg-accent/10 flex items-center justify-center mx-auto mb-4">
                        <RiRobotLine className="w-7 h-7 text-accent" />
                      </div>
                      <h3 className="font-serif text-base font-semibold mb-1">Client360 AI Agent</h3>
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
                          'List all companies in the portfolio with their sectors',
                          'Which sectors have the highest risk signals?',
                          'What are the top wallet growth opportunities?',
                          'Show companies with the largest trade activity'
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

                          {/* Structured data from parsed response */}
                          {msg.parsed && (
                            <div className="mt-3 space-y-3">
                              {msg.parsed?.confidence && (
                                <div className="flex items-center gap-1.5">
                                  <RiCheckDoubleLine className="w-3.5 h-3.5 text-accent" />
                                  <span className="text-xs font-sans text-accent">Confidence: {msg.parsed.confidence}</span>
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
                        <span className="text-xs font-sans text-muted-foreground">Searching knowledge base...</span>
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
              {renderTabContent(activeTab)}
            </ScrollArea>
          )}
        </Card>
      </div>
    </div>
  )
}
