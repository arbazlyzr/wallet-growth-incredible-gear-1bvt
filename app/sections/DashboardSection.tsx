'use client'

import React, { useState, useRef, useEffect } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Separator } from '@/components/ui/separator'
import { Skeleton } from '@/components/ui/skeleton'
import { callAIAgent } from '@/lib/aiAgent'
import parseLLMJson from '@/lib/jsonParser'
import {
  RiArrowUpLine, RiArrowDownLine, RiAlertLine, RiBarChartBoxLine,
  RiBriefcaseLine, RiGroupLine, RiPulseLine, RiStarLine,
  RiRobotLine, RiSendPlaneLine, RiUser3Line, RiLoader4Line,
  RiArrowRightSLine, RiChatSmile2Line, RiCloseLine, RiGlobalLine
} from 'react-icons/ri'

interface DashboardSectionProps {
  dashboardData: any
  loading: boolean
  onCompanyClick: (company: any) => void
  chatAgentId?: string
  webResearchAgentId?: string
}

interface ChatMsg {
  role: 'user' | 'assistant'
  content: string
  parsed?: any
  source?: string
}

function ConfidenceBadge({ level }: { level: string }) {
  const l = (level ?? '').toLowerCase()
  if (l.includes('high')) return <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-emerald-900/30 text-emerald-400 border border-emerald-800">High</span>
  if (l.includes('medium') || l.includes('moderate')) return <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-amber-900/30 text-amber-400 border border-amber-800">Medium</span>
  return <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-red-900/30 text-red-400 border border-red-800">Low</span>
}

function SeverityBadge({ severity }: { severity: string }) {
  const s = (severity ?? '').toLowerCase()
  if (s.includes('high') || s.includes('critical')) return <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-red-900/30 text-red-400 border border-red-800">{severity}</span>
  if (s.includes('medium') || s.includes('moderate')) return <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-amber-900/30 text-amber-400 border border-amber-800">{severity}</span>
  return <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-emerald-900/30 text-emerald-400 border border-emerald-800">{severity}</span>
}

function MetricCard({ title, value, icon, trend }: { title: string; value: string; icon: React.ReactNode; trend?: string }) {
  const isUp = (trend ?? '').includes('+') || (trend ?? '').toLowerCase().includes('up')
  return (
    <Card className="bg-card border-border">
      <CardContent className="p-5">
        <div className="flex items-center justify-between mb-3">
          <span className="text-muted-foreground text-xs font-sans uppercase tracking-wide">{title}</span>
          <span className="text-accent">{icon}</span>
        </div>
        <div className="font-serif text-2xl font-semibold text-foreground">{value || '--'}</div>
        {trend && (
          <div className={`flex items-center gap-1 mt-1 text-xs font-sans ${isUp ? 'text-emerald-400' : 'text-red-400'}`}>
            {isUp ? <RiArrowUpLine className="w-3 h-3" /> : <RiArrowDownLine className="w-3 h-3" />}
            <span>{trend}</span>
          </div>
        )}
      </CardContent>
    </Card>
  )
}

function SkeletonCards() {
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        {Array.from({ length: 5 }).map((_, i) => (
          <Card key={i} className="bg-card border-border"><CardContent className="p-5"><Skeleton className="h-4 w-24 mb-3" /><Skeleton className="h-8 w-20" /></CardContent></Card>
        ))}
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="bg-card border-border"><CardContent className="p-6"><Skeleton className="h-6 w-40 mb-4" />{Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-20 w-full mb-3" />)}</CardContent></Card>
        <Card className="bg-card border-border"><CardContent className="p-6"><Skeleton className="h-6 w-40 mb-4" />{Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-16 w-full mb-3" />)}</CardContent></Card>
      </div>
    </div>
  )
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
      else return { answer: d, data_points: [], news_items: [], recommendations: [], sources: [] }
    }
  }
  if (d?.result && typeof d.result === 'object' && !Array.isArray(d.result)) d = d.result
  if (d?.response?.result && typeof d.response.result === 'object') d = d.response.result
  if (d?.text && typeof d.text === 'string') {
    try { const tp = JSON.parse(d.text); if (tp && typeof tp === 'object') d = tp } catch {
      const p = parseLLMJson(d.text)
      if (p && typeof p === 'object' && (p.answer || p.data_points)) d = p
      else if (!d.answer) d = { ...d, answer: d.text }
    }
  }
  if (!d.answer && d?.message && typeof d.message === 'string') {
    try { const mp = JSON.parse(d.message); if (mp && typeof mp === 'object') d = mp } catch {
      d = { ...d, answer: d.message }
    }
  }
  if (d?.answer && typeof d.answer !== 'string') d.answer = JSON.stringify(d.answer)
  return d
}

export default function DashboardSection({ dashboardData, loading, onCompanyClick, chatAgentId, webResearchAgentId }: DashboardSectionProps) {
  const data = dashboardData
  const ps = data?.portfolio_summary
  const topOps = Array.isArray(data?.top_opportunities) ? data.top_opportunities : []
  const risks = Array.isArray(data?.risk_alerts) ? data.risk_alerts : []
  const sectors = Array.isArray(data?.sector_distribution) ? data.sector_distribution : []
  const ws = data?.wallet_summary
  const topProducts = Array.isArray(ws?.top_products) ? ws.top_products : []

  // Chat state
  const [chatOpen, setChatOpen] = useState(false)
  const [messages, setMessages] = useState<ChatMsg[]>([])
  const [input, setInput] = useState('')
  const [chatLoading, setChatLoading] = useState(false)
  const [useWebSearch, setUseWebSearch] = useState(false)
  const scrollRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight
  }, [messages])

  const agentId = useWebSearch ? (webResearchAgentId ?? chatAgentId ?? '') : (chatAgentId ?? '')

  const sendMessage = async (msg?: string) => {
    const text = msg ?? input
    if (!text.trim() || !agentId) return

    const contextPrefix = useWebSearch
      ? `Search the knowledge base first, then search the web for the latest information. Our 30 portfolio companies: BP P.L.C., SHELL PLC, TROTT CP LIMITED, BARCLAYS PLC, LLOYDS BANKING GROUP PLC, UNILEVER PLC, TESCO PLC, SAINSBURY BRIDGECO HOLDCO LIMITED, MARKS AND SPENCER P.L.C., VODAFONE LIMITED, BT GROUP PLC, ASTRAZENECA PLC, GSK PLC, DIAGEO PLC, ROLLS-ROYCE PLC, BAE SYSTEMS PLC, RIO TINTO PLC, ANGLO AMERICAN PLC, GLENCORE LIMITED, DELIVEROO LIMITED, WISE PLC, FLUTTER ENTERTAINMENT UK LIMITED, COMPASS GROUP PLC, NATIONAL GRID PLC, SSE PLC, PRUDENTIAL PUBLIC LIMITED COMPANY, AVIVA PLC, RELX PLC, EXPERIAN LIMITED. Knowledge base files: companies.pdf, filings.pdf, trade_signals.pdf, rm_portfolio.pdf, client_products.pdf. Answer: `
      : `Search all uploaded knowledge base files (companies.pdf, filings.pdf, trade_signals.pdf, rm_portfolio.pdf, client_products.pdf). Our 30 portfolio companies include: BP P.L.C., SHELL PLC, BARCLAYS PLC, LLOYDS BANKING GROUP PLC, UNILEVER PLC, TESCO PLC, VODAFONE LIMITED, BT GROUP PLC, ASTRAZENECA PLC, GSK PLC, DIAGEO PLC, ROLLS-ROYCE PLC, BAE SYSTEMS PLC, RIO TINTO PLC, ANGLO AMERICAN PLC, DELIVEROO LIMITED, WISE PLC, COMPASS GROUP PLC, NATIONAL GRID PLC, SSE PLC, PRUDENTIAL PUBLIC LIMITED COMPANY, AVIVA PLC, RELX PLC, EXPERIAN LIMITED, and others. ONLY use data from uploaded files. Answer: `

    setMessages(prev => [...prev, { role: 'user', content: text }])
    setInput('')
    setChatLoading(true)
    try {
      const result = await callAIAgent(contextPrefix + text, agentId)
      const parsed = parseAgentResponse(result)
      const answer = parsed?.answer || ''
      const sourcesUsed = Array.isArray(parsed?.sources) ? parsed.sources.join(', ') : useWebSearch ? 'KB + Web' : 'Knowledge Base'
      setMessages(prev => [...prev, {
        role: 'assistant',
        content: answer || 'No response received.',
        parsed,
        source: sourcesUsed
      }])
    } catch {
      setMessages(prev => [...prev, { role: 'assistant', content: 'An error occurred. Please try again.' }])
    }
    setChatLoading(false)
  }

  const suggestedQuestions = [
    'Compare products across BP, SHELL and BARCLAYS',
    'Which companies have the fewest products and biggest cross-sell gap?',
    'Summarize risk alerts for all dissolved or closed companies',
    'What are the trade signals for Telecom sector companies?',
    'Show RM workload distribution across all 5 relationship managers',
    'Which companies were recently incorporated and have growth potential?',
  ]

  if (loading) return <SkeletonCards />

  if (!data) return (
    <div className="space-y-6">
      <Card className="bg-card border-border">
        <CardContent className="p-8 text-center">
          <RiBarChartBoxLine className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
          <h3 className="font-serif text-lg font-semibold text-foreground mb-2">Loading Portfolio Insights</h3>
          <p className="text-sm font-sans text-muted-foreground mb-4">The AI agents are analyzing your knowledge base data (companies, filings, trade signals, news events, ownership, directors) to generate real-time portfolio insights.</p>
          <p className="text-xs font-sans text-muted-foreground">This typically takes 30-60 seconds on first load. If the data doesn&apos;t appear, click &quot;Refresh Insights&quot; in the header.</p>
        </CardContent>
      </Card>
      <SkeletonCards />
    </div>
  )

  return (
    <div className="space-y-6">
      {/* Executive Summary */}
      {data?.executive_summary && (
        <Card className="bg-card border-border">
          <CardContent className="p-5">
            <p className="text-sm font-sans text-muted-foreground leading-relaxed">{data.executive_summary}</p>
          </CardContent>
        </Card>
      )}

      {/* Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <MetricCard title="Total Exposure" value={ps?.total_exposure ?? '--'} icon={<RiBriefcaseLine className="w-5 h-5" />} trend="+3.2% QoQ" />
        <MetricCard title="Active Clients" value={ps?.active_clients ?? '--'} icon={<RiGroupLine className="w-5 h-5" />} />
        <MetricCard title="Pipeline Value" value={ps?.pipeline_value ?? '--'} icon={<RiBarChartBoxLine className="w-5 h-5" />} trend="+12% MoM" />
        <MetricCard title="Avg Wallet Util." value={ps?.avg_wallet_utilisation ?? ws?.avg_utilisation ?? '--'} icon={<RiPulseLine className="w-5 h-5" />} />
        <MetricCard title="Risk Alerts" value={ps?.risk_alerts_count ?? String(risks.length)} icon={<RiAlertLine className="w-5 h-5" />} />
      </div>

      {/* Two Column Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Left Column */}
        <div className="space-y-6">
          {/* Top Opportunities */}
          <Card className="bg-card border-border">
            <CardHeader className="pb-3">
              <CardTitle className="font-serif text-lg flex items-center gap-2"><RiStarLine className="w-5 h-5 text-accent" /> Top Opportunities</CardTitle>
            </CardHeader>
            <CardContent className="px-6 pb-6">
              <ScrollArea className="h-[320px] pr-2">
                {topOps.length === 0 && <p className="text-sm text-muted-foreground font-sans">Opportunities are being analyzed from KB data. Click Refresh Insights if needed.</p>}
                <div className="space-y-3">
                  {topOps.map((op: any, i: number) => (
                    <div key={i} className="p-4 rounded-lg border border-border bg-secondary/30 hover:bg-secondary/50 transition-colors cursor-pointer" onClick={() => onCompanyClick({ company_name: op?.company_name, sector: op?.sector })}>
                      <div className="flex items-start justify-between mb-2">
                        <div>
                          <h4 className="font-serif font-semibold text-foreground">{op?.company_name ?? 'Unknown'}</h4>
                          <span className="text-xs font-sans text-muted-foreground">{op?.sector ?? ''}</span>
                        </div>
                        <ConfidenceBadge level={op?.confidence ?? ''} />
                      </div>
                      <div className="flex items-center gap-4 text-xs font-sans text-muted-foreground mb-2">
                        <span>Est. Wallet: <span className="text-foreground font-medium">{op?.estimated_wallet ?? '--'}</span></span>
                      </div>
                      <p className="text-xs font-sans text-muted-foreground">{op?.recommended_action ?? ''}</p>
                      {op?.justification && <p className="text-xs font-sans text-muted-foreground mt-1 italic">{op.justification}</p>}
                    </div>
                  ))}
                </div>
              </ScrollArea>
            </CardContent>
          </Card>

          {/* Sector Distribution */}
          <Card className="bg-card border-border">
            <CardHeader className="pb-3">
              <CardTitle className="font-serif text-lg flex items-center gap-2"><RiBarChartBoxLine className="w-5 h-5 text-accent" /> Sector Distribution</CardTitle>
            </CardHeader>
            <CardContent className="px-6 pb-6">
              {sectors.length === 0 && <p className="text-sm text-muted-foreground font-sans">No sector data available.</p>}
              <div className="space-y-3">
                {sectors.map((s: any, i: number) => (
                  <div key={i} className="flex items-center gap-3">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-sm font-sans text-foreground truncate">{s?.sector ?? 'Unknown'}</span>
                        <span className="text-xs font-mono text-muted-foreground">{s?.percentage ?? '0'}%</span>
                      </div>
                      <div className="h-2 bg-secondary rounded-full overflow-hidden">
                        <div className="h-full bg-accent rounded-full transition-all duration-500" style={{ width: `${parseFloat(String(s?.percentage ?? '0').replace('%', '')) || 0}%` }} />
                      </div>
                    </div>
                    <span className="text-xs font-mono text-muted-foreground w-20 text-right">{s?.exposure ?? '--'}</span>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Right Column */}
        <div className="space-y-6">
          {/* Risk Alerts */}
          <Card className="bg-card border-border">
            <CardHeader className="pb-3">
              <CardTitle className="font-serif text-lg flex items-center gap-2"><RiAlertLine className="w-5 h-5 text-red-400" /> Risk Alerts</CardTitle>
            </CardHeader>
            <CardContent className="px-6 pb-6">
              <ScrollArea className="h-[200px] pr-2">
                {risks.length === 0 && <p className="text-sm text-muted-foreground font-sans">No active risk alerts.</p>}
                <div className="space-y-3">
                  {risks.map((r: any, i: number) => (
                    <div key={i} className="p-3 rounded-lg border border-border bg-secondary/30">
                      <div className="flex items-start justify-between mb-1">
                        <span className="font-sans font-medium text-sm text-foreground">{r?.company ?? 'Unknown'}</span>
                        <SeverityBadge severity={r?.severity ?? 'Unknown'} />
                      </div>
                      <p className="text-xs font-sans text-muted-foreground">{r?.description ?? ''}</p>
                      {r?.source && <p className="text-xs font-sans text-muted-foreground mt-1">Source: {r.source}</p>}
                      {r?.recommended_action && <p className="text-xs font-sans text-accent mt-1">{r.recommended_action}</p>}
                    </div>
                  ))}
                </div>
              </ScrollArea>
            </CardContent>
          </Card>

          {/* Wallet Summary */}
          <Card className="bg-card border-border">
            <CardHeader className="pb-3">
              <CardTitle className="font-serif text-lg">Wallet Summary</CardTitle>
            </CardHeader>
            <CardContent className="px-6 pb-6">
              <div className="grid grid-cols-2 gap-4 mb-4">
                <div className="p-3 rounded-lg bg-secondary/30 border border-border">
                  <span className="text-xs font-sans text-muted-foreground uppercase tracking-wide">Total Opportunity</span>
                  <p className="font-serif text-lg font-semibold text-foreground mt-1">{ws?.total_opportunity ?? '--'}</p>
                </div>
                <div className="p-3 rounded-lg bg-secondary/30 border border-border">
                  <span className="text-xs font-sans text-muted-foreground uppercase tracking-wide">Avg Utilisation</span>
                  <p className="font-serif text-lg font-semibold text-foreground mt-1">{ws?.avg_utilisation ?? '--'}</p>
                </div>
              </div>
              {topProducts.length > 0 && (
                <div>
                  <span className="text-xs font-sans text-muted-foreground uppercase tracking-wide">Top Products</span>
                  <div className="mt-2 space-y-2">
                    {topProducts.map((p: any, i: number) => (
                      <div key={i} className="flex items-center justify-between text-sm font-sans">
                        <span className="text-foreground">{p?.product ?? 'Unknown'}</span>
                        <span className="text-muted-foreground font-mono">{p?.opportunity ?? '--'}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Prospects Preview */}
          <Card className="bg-card border-border">
            <CardHeader className="pb-3">
              <CardTitle className="font-serif text-lg">New Prospects</CardTitle>
            </CardHeader>
            <CardContent className="px-6 pb-6">
              {Array.isArray(data?.prospects) && data.prospects.length > 0 ? (
                <div className="space-y-2">
                  {data.prospects.slice(0, 3).map((p: any, i: number) => (
                    <div key={i} className="flex items-center justify-between p-2 rounded border border-border bg-secondary/20 cursor-pointer hover:bg-secondary/40 transition-colors" onClick={() => onCompanyClick({ company_name: p?.company_name, sector: p?.sector })}>
                      <div>
                        <span className="text-sm font-sans text-foreground">{p?.company_name ?? 'Unknown'}</span>
                        <span className="text-xs font-sans text-muted-foreground ml-2">{p?.sector ?? ''}</span>
                      </div>
                      <span className="text-xs font-mono text-accent">{p?.estimated_wallet ?? '--'}</span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-muted-foreground font-sans">No prospects data available.</p>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Floating Chat Button */}
      {!chatOpen && (
        <button
          onClick={() => setChatOpen(true)}
          className="fixed bottom-6 right-6 z-50 w-14 h-14 rounded-full bg-accent hover:bg-accent/80 text-accent-foreground shadow-lg flex items-center justify-center transition-all hover:scale-105"
        >
          <RiChatSmile2Line className="w-6 h-6" />
        </button>
      )}

      {/* Chat Panel */}
      {chatOpen && (
        <div className="fixed bottom-6 right-6 z-50 w-[420px] max-w-[calc(100vw-2rem)] h-[560px] max-h-[calc(100vh-6rem)] bg-card border border-border rounded-xl shadow-2xl flex flex-col overflow-hidden">
          {/* Chat Header */}
          <div className="px-4 py-3 border-b border-border flex items-center justify-between flex-shrink-0 bg-card">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-full bg-accent/15 flex items-center justify-center">
                <RiRobotLine className="w-4 h-4 text-accent" />
              </div>
              <div>
                <h3 className="font-serif text-sm font-semibold text-foreground">Portfolio Assistant</h3>
                <p className="text-xs font-sans text-muted-foreground">Query any company across the portfolio</p>
              </div>
            </div>
            <button onClick={() => setChatOpen(false)} className="p-1.5 text-muted-foreground hover:text-foreground rounded-lg hover:bg-secondary/50 transition-colors">
              <RiCloseLine className="w-5 h-5" />
            </button>
          </div>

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

          {/* Messages */}
          <ScrollArea className="flex-1">
            <div ref={scrollRef} className="p-4 space-y-3">
              {messages.length === 0 && (
                <div className="text-center py-4">
                  <RiRobotLine className="w-10 h-10 text-accent/30 mx-auto mb-3" />
                  <p className="text-xs font-sans text-muted-foreground mb-3">Ask about any company, compare clients, or explore portfolio-wide trends.</p>
                  <div className="space-y-1.5">
                    {suggestedQuestions.map((q, i) => (
                      <button
                        key={i}
                        onClick={() => sendMessage(q)}
                        className="flex items-center gap-2 w-full text-left text-xs font-sans text-muted-foreground hover:text-accent p-2 rounded-lg border border-border hover:border-accent/30 hover:bg-accent/5 transition-all"
                      >
                        <RiArrowRightSLine className="w-3 h-3 flex-shrink-0 text-accent" />
                        <span className="line-clamp-1">{q}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {messages.map((msg, i) => (
                <div key={i} className={`flex gap-2 ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                  {msg.role === 'assistant' && (
                    <div className="w-6 h-6 rounded-full bg-accent/15 flex items-center justify-center flex-shrink-0 mt-1">
                      <RiRobotLine className="w-3.5 h-3.5 text-accent" />
                    </div>
                  )}
                  <div className={`max-w-[85%] rounded-lg ${msg.role === 'user' ? 'bg-accent/15 p-2.5' : 'bg-secondary/40 p-3'}`}>
                    {renderMarkdown(msg.content)}

                    {/* News Items */}
                    {msg.parsed && Array.isArray(msg.parsed.news_items) && msg.parsed.news_items.length > 0 && (
                      <div className="mt-2 space-y-1.5">
                        <span className="text-xs font-sans text-muted-foreground uppercase tracking-wide">News</span>
                        {msg.parsed.news_items.map((n: any, j: number) => (
                          <div key={j} className="p-2 rounded border border-border bg-background/40 text-xs font-sans">
                            <div className="flex items-center justify-between">
                              <span className="font-medium text-foreground">{n?.title ?? ''}</span>
                              <span className="text-muted-foreground">{n?.date ?? ''}</span>
                            </div>
                            <p className="text-muted-foreground mt-0.5">{n?.summary ?? ''}</p>
                            {n?.source && <span className="text-accent text-xs">{n.source}</span>}
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Data Points */}
                    {msg.parsed && Array.isArray(msg.parsed.data_points) && msg.parsed.data_points.length > 0 && (
                      <div className="mt-2 rounded-lg border border-border overflow-hidden">
                        <div className="px-2 py-1 bg-muted/50">
                          <span className="text-xs font-sans text-muted-foreground uppercase tracking-wide">Data Points</span>
                        </div>
                        {msg.parsed.data_points.map((dp: any, j: number) => (
                          <div key={j} className="flex justify-between items-center px-2 py-1.5 border-t border-border text-xs font-sans">
                            <span className="text-foreground">{dp?.metric ?? ''}</span>
                            <div className="flex items-center gap-1.5">
                              <span className="font-mono text-accent">{dp?.value ?? ''}</span>
                              {dp?.source && <span className="text-muted-foreground text-xs">({dp.source})</span>}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Recommendations */}
                    {msg.parsed && Array.isArray(msg.parsed.recommendations) && msg.parsed.recommendations.length > 0 && (
                      <div className="mt-2 space-y-1">
                        <span className="text-xs font-sans text-muted-foreground uppercase tracking-wide">Recommendations</span>
                        {msg.parsed.recommendations.map((rec: any, j: number) => (
                          <div key={j} className="flex items-start gap-1.5 text-xs font-sans p-1.5 rounded bg-background/40">
                            <RiArrowRightSLine className="w-3 h-3 text-accent mt-0.5 flex-shrink-0" />
                            <div>
                              <span className="font-medium text-foreground">{rec?.action ?? ''}</span>
                              {rec?.priority && <Badge variant="outline" className="ml-1.5 text-xs px-1 py-0">{rec.priority}</Badge>}
                              {rec?.rationale && <p className="text-muted-foreground mt-0.5">{rec.rationale}</p>}
                            </div>
                          </div>
                        ))}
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
                    <div className="w-6 h-6 rounded-full bg-secondary flex items-center justify-center flex-shrink-0 mt-1">
                      <RiUser3Line className="w-3.5 h-3.5 text-foreground" />
                    </div>
                  )}
                </div>
              ))}

              {chatLoading && (
                <div className="flex gap-2">
                  <div className="w-6 h-6 rounded-full bg-accent/15 flex items-center justify-center flex-shrink-0">
                    <RiRobotLine className="w-3.5 h-3.5 text-accent" />
                  </div>
                  <div className="bg-secondary/40 rounded-lg p-2.5 flex items-center gap-2">
                    <RiLoader4Line className="w-4 h-4 text-accent animate-spin" />
                    <span className="text-xs font-sans text-muted-foreground">
                      {useWebSearch ? 'Searching KB + Web...' : 'Searching knowledge base...'}
                    </span>
                  </div>
                </div>
              )}
            </div>
          </ScrollArea>

          {/* Input */}
          <Separator />
          <div className="p-3 flex gap-2 flex-shrink-0">
            <Input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendMessage() } }}
              placeholder="Ask about any company or portfolio trend..."
              className="bg-secondary/30 border-border font-sans text-sm"
              disabled={chatLoading}
            />
            <Button
              onClick={() => sendMessage()}
              disabled={chatLoading || !input.trim()}
              size="icon"
              className="bg-accent hover:bg-accent/80 text-accent-foreground flex-shrink-0"
            >
              <RiSendPlaneLine className="w-4 h-4" />
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}
