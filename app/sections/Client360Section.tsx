'use client'

import React, { useState, useRef, useEffect } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Separator } from '@/components/ui/separator'
import { callAIAgent } from '@/lib/aiAgent'
import parseLLMJson from '@/lib/jsonParser'
import { RiSendPlaneLine, RiRobotLine, RiUser3Line, RiLoader4Line, RiChatSmile2Line, RiBuilding2Line, RiLineChartLine, RiTeamLine, RiNewspaperLine, RiSignalTowerLine } from 'react-icons/ri'

const CHAT_AGENT_ID = '69b869c10472dd578e2f929a'

interface Client360Props {
  company: any
  allData: any
}

interface ChatMsg {
  role: 'user' | 'assistant'
  content: string
  parsed?: any
}

function renderMarkdown(text: string) {
  if (!text) return null
  return (
    <div className="space-y-1.5">
      {text.split('\n').map((line, i) => {
        if (line.startsWith('### ')) return <h4 key={i} className="font-semibold text-sm mt-2 mb-1 font-serif">{line.slice(4)}</h4>
        if (line.startsWith('## ')) return <h3 key={i} className="font-semibold text-base mt-2 mb-1 font-serif">{line.slice(3)}</h3>
        if (line.startsWith('# ')) return <h2 key={i} className="font-bold text-lg mt-3 mb-1 font-serif">{line.slice(2)}</h2>
        if (line.startsWith('- ') || line.startsWith('* ')) return <li key={i} className="ml-4 list-disc text-sm font-sans">{formatInline(line.slice(2))}</li>
        if (/^\d+\.\s/.test(line)) return <li key={i} className="ml-4 list-decimal text-sm font-sans">{formatInline(line.replace(/^\d+\.\s/, ''))}</li>
        if (!line.trim()) return <div key={i} className="h-1" />
        return <p key={i} className="text-sm font-sans">{formatInline(line)}</p>
      })}
    </div>
  )
}

function formatInline(text: string) {
  const parts = text.split(/\*\*(.*?)\*\*/g)
  if (parts.length === 1) return text
  return parts.map((part, i) => i % 2 === 1 ? <strong key={i} className="font-semibold">{part}</strong> : part)
}

function parseAgentResponse(result: any) {
  if (!result?.success || !result?.response?.result) return null
  let d = result.response.result
  if (typeof d === 'string') {
    try { d = JSON.parse(d) } catch { const p = parseLLMJson(d); if (p && typeof p === 'object') d = p; else return null }
  }
  if (d?.result && typeof d.result === 'object' && !Array.isArray(d.result)) d = d.result
  if (d?.response?.result && typeof d.response.result === 'object') d = d.response.result
  return d
}

export default function Client360Section({ company, allData }: Client360Props) {
  const [messages, setMessages] = useState<ChatMsg[]>([])
  const [input, setInput] = useState('')
  const [chatLoading, setChatLoading] = useState(false)
  const [activeTab, setActiveTab] = useState('overview')
  const scrollRef = useRef<HTMLDivElement>(null)
  const companyName = company?.company_name ?? 'Select a Company'

  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight
  }, [messages])

  const sendMessage = async (msg?: string) => {
    const text = msg ?? input
    if (!text.trim()) return
    setMessages(prev => [...prev, { role: 'user', content: text }])
    setInput('')
    setChatLoading(true)
    try {
      const result = await callAIAgent(text, CHAT_AGENT_ID)
      const parsed = parseAgentResponse(result)
      const answer = parsed?.answer ?? result?.response?.result?.text ?? result?.response?.message ?? 'No response received.'
      setMessages(prev => [...prev, { role: 'assistant', content: typeof answer === 'string' ? answer : JSON.stringify(answer), parsed }])
    } catch {
      setMessages(prev => [...prev, { role: 'assistant', content: 'An error occurred. Please try again.' }])
    }
    setChatLoading(false)
  }

  const topOps = Array.isArray(allData?.top_opportunities) ? allData.top_opportunities : []
  const risks = Array.isArray(allData?.risk_alerts) ? allData.risk_alerts : []
  const prospects = Array.isArray(allData?.prospects) ? allData.prospects : []
  const companyOps = topOps.filter((o: any) => (o?.company_name ?? '').toLowerCase() === (companyName ?? '').toLowerCase())
  const companyRisks = risks.filter((r: any) => (r?.company ?? '').toLowerCase() === (companyName ?? '').toLowerCase())
  const companyProspect = prospects.find((p: any) => (p?.company_name ?? '').toLowerCase() === (companyName ?? '').toLowerCase())

  return (
    <div className="grid grid-cols-1 lg:grid-cols-5 gap-6 h-full">
      {/* Left Panel - Company Details */}
      <div className="lg:col-span-3 space-y-6">
        <Card className="bg-card border-border">
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="font-serif text-2xl">{companyName}</CardTitle>
                <div className="flex items-center gap-2 mt-1">
                  {company?.sector && <Badge variant="outline" className="text-xs font-sans">{company.sector}</Badge>}
                  {company?.segment && <Badge variant="outline" className="text-xs font-sans">{company.segment}</Badge>}
                </div>
              </div>
              <RiBuilding2Line className="w-8 h-8 text-accent" />
            </div>
          </CardHeader>
        </Card>

        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
          <TabsList className="bg-secondary border border-border w-full justify-start">
            <TabsTrigger value="overview" className="font-sans text-xs"><RiLineChartLine className="w-3.5 h-3.5 mr-1" />Overview</TabsTrigger>
            <TabsTrigger value="financials" className="font-sans text-xs"><RiLineChartLine className="w-3.5 h-3.5 mr-1" />Financials</TabsTrigger>
            <TabsTrigger value="ownership" className="font-sans text-xs"><RiTeamLine className="w-3.5 h-3.5 mr-1" />Ownership</TabsTrigger>
            <TabsTrigger value="news" className="font-sans text-xs"><RiNewspaperLine className="w-3.5 h-3.5 mr-1" />News</TabsTrigger>
            <TabsTrigger value="signals" className="font-sans text-xs"><RiSignalTowerLine className="w-3.5 h-3.5 mr-1" />Signals</TabsTrigger>
          </TabsList>

          <TabsContent value="overview" className="mt-4">
            <Card className="bg-card border-border">
              <CardContent className="p-6">
                {companyOps.length > 0 ? (
                  <div className="space-y-4">
                    <h3 className="font-serif font-semibold">Opportunities</h3>
                    {companyOps.map((op: any, i: number) => (
                      <div key={i} className="p-3 rounded-lg border border-border bg-secondary/30">
                        <div className="flex justify-between mb-1"><span className="text-sm font-sans font-medium">{op?.recommended_action ?? ''}</span><span className="text-xs font-mono text-accent">{op?.estimated_wallet ?? ''}</span></div>
                        <p className="text-xs font-sans text-muted-foreground">{op?.justification ?? ''}</p>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-center py-8">
                    <RiBuilding2Line className="w-12 h-12 text-muted-foreground mx-auto mb-3" />
                    <p className="text-sm text-muted-foreground font-sans">Select a company from the Dashboard or Prospects tab to view detailed information here.</p>
                    <p className="text-xs text-muted-foreground font-sans mt-2">Use the chat panel to ask questions about any client.</p>
                  </div>
                )}
                {companyRisks.length > 0 && (
                  <div className="mt-4 space-y-3">
                    <h3 className="font-serif font-semibold">Risk Alerts</h3>
                    {companyRisks.map((r: any, i: number) => (
                      <div key={i} className="p-3 rounded-lg border border-red-900/30 bg-red-900/10">
                        <span className="text-sm font-sans font-medium text-red-400">{r?.severity ?? 'Unknown'}</span>
                        <p className="text-xs font-sans text-muted-foreground mt-1">{r?.description ?? ''}</p>
                      </div>
                    ))}
                  </div>
                )}
                {companyProspect && (
                  <div className="mt-4">
                    <h3 className="font-serif font-semibold mb-2">Prospect Rationale</h3>
                    <p className="text-sm font-sans text-muted-foreground">{companyProspect?.rationale ?? ''}</p>
                    {companyProspect?.suggested_approach && <p className="text-sm font-sans text-accent mt-2">Approach: {companyProspect.suggested_approach}</p>}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="financials" className="mt-4">
            <Card className="bg-card border-border"><CardContent className="p-6"><p className="text-sm text-muted-foreground font-sans">Financial data will be populated when you query the chat agent about this company's financials. Try asking: "What are the financial details for {companyName}?"</p></CardContent></Card>
          </TabsContent>
          <TabsContent value="ownership" className="mt-4">
            <Card className="bg-card border-border"><CardContent className="p-6">
              {companyProspect?.ownership_summary ? <p className="text-sm font-sans text-foreground">{companyProspect.ownership_summary}</p> : <p className="text-sm text-muted-foreground font-sans">Ownership data available via the Chat agent. Ask about key directors and shareholders.</p>}
              {Array.isArray(companyProspect?.key_directors) && companyProspect.key_directors.length > 0 && (
                <div className="mt-3 space-y-2">
                  <h4 className="font-serif font-semibold text-sm">Key Directors</h4>
                  {companyProspect.key_directors.map((d: any, i: number) => <div key={i} className="text-sm font-sans"><span className="text-foreground">{d?.name ?? ''}</span> <span className="text-muted-foreground">- {d?.title ?? ''}</span></div>)}
                </div>
              )}
            </CardContent></Card>
          </TabsContent>
          <TabsContent value="news" className="mt-4">
            <Card className="bg-card border-border"><CardContent className="p-6"><p className="text-sm text-muted-foreground font-sans">Recent news and events. Ask the chat agent: "What are the latest news for {companyName}?"</p></CardContent></Card>
          </TabsContent>
          <TabsContent value="signals" className="mt-4">
            <Card className="bg-card border-border"><CardContent className="p-6"><p className="text-sm text-muted-foreground font-sans">Trade signals and market indicators. Ask the chat agent for analysis.</p></CardContent></Card>
          </TabsContent>
        </Tabs>
      </div>

      {/* Right Panel - Chat */}
      <div className="lg:col-span-2">
        <Card className="bg-card border-border h-full flex flex-col" style={{ minHeight: '600px' }}>
          <CardHeader className="pb-3 flex-shrink-0">
            <CardTitle className="font-serif text-lg flex items-center gap-2"><RiChatSmile2Line className="w-5 h-5 text-accent" /> Client360 Chat</CardTitle>
            <p className="text-xs font-sans text-muted-foreground">Ask questions about clients, markets, and opportunities</p>
          </CardHeader>
          <Separator />
          <div ref={scrollRef} className="flex-1 overflow-y-auto p-4 space-y-4">
            {messages.length === 0 && (
              <div className="text-center py-12">
                <RiRobotLine className="w-10 h-10 text-muted-foreground mx-auto mb-3" />
                <p className="text-sm text-muted-foreground font-sans">Start a conversation about your portfolio</p>
                <div className="mt-4 space-y-2">
                  {['What is the wallet share for our top clients?', 'Show me risk alerts for the energy sector', 'What are the best cross-sell opportunities?'].map((q, i) => (
                    <button key={i} onClick={() => sendMessage(q)} className="block w-full text-left text-xs font-sans text-accent hover:text-foreground p-2 rounded border border-border hover:bg-secondary/30 transition-colors">{q}</button>
                  ))}
                </div>
              </div>
            )}
            {messages.map((msg, i) => (
              <div key={i} className={`flex gap-3 ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                {msg.role === 'assistant' && <div className="w-7 h-7 rounded-full bg-accent/20 flex items-center justify-center flex-shrink-0 mt-1"><RiRobotLine className="w-4 h-4 text-accent" /></div>}
                <div className={`max-w-[85%] rounded-lg p-3 ${msg.role === 'user' ? 'bg-accent/20 text-foreground' : 'bg-secondary/50 text-foreground'}`}>
                  {renderMarkdown(msg.content)}
                  {msg.parsed && (
                    <div className="mt-3 space-y-2">
                      {msg.parsed?.confidence && <Badge variant="outline" className="text-xs font-sans">Confidence: {msg.parsed.confidence}</Badge>}
                      {Array.isArray(msg.parsed?.data_points) && msg.parsed.data_points.length > 0 && (
                        <div className="mt-2 space-y-1">
                          <span className="text-xs font-sans text-muted-foreground uppercase tracking-wide">Data Points</span>
                          {msg.parsed.data_points.map((dp: any, j: number) => (
                            <div key={j} className="flex justify-between text-xs font-sans p-1.5 rounded bg-background/50">
                              <span>{dp?.metric ?? ''}</span><span className="font-mono text-accent">{dp?.value ?? ''}</span>
                            </div>
                          ))}
                        </div>
                      )}
                      {Array.isArray(msg.parsed?.recommendations) && msg.parsed.recommendations.length > 0 && (
                        <div className="mt-2 space-y-1">
                          <span className="text-xs font-sans text-muted-foreground uppercase tracking-wide">Recommendations</span>
                          {msg.parsed.recommendations.map((rec: any, j: number) => (
                            <div key={j} className="text-xs font-sans p-1.5 rounded bg-background/50">
                              <span className="font-medium">{rec?.action ?? ''}</span>
                              {rec?.priority && <Badge variant="outline" className="ml-2 text-xs">{rec.priority}</Badge>}
                            </div>
                          ))}
                        </div>
                      )}
                      {Array.isArray(msg.parsed?.suggested_followups) && msg.parsed.suggested_followups.length > 0 && (
                        <div className="mt-2 flex flex-wrap gap-1">
                          {msg.parsed.suggested_followups.map((f: string, j: number) => (
                            <button key={j} onClick={() => sendMessage(f)} className="text-xs font-sans text-accent border border-accent/30 rounded-full px-2 py-0.5 hover:bg-accent/10 transition-colors">{f}</button>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
                {msg.role === 'user' && <div className="w-7 h-7 rounded-full bg-secondary flex items-center justify-center flex-shrink-0 mt-1"><RiUser3Line className="w-4 h-4 text-foreground" /></div>}
              </div>
            ))}
            {chatLoading && (
              <div className="flex gap-3">
                <div className="w-7 h-7 rounded-full bg-accent/20 flex items-center justify-center flex-shrink-0"><RiRobotLine className="w-4 h-4 text-accent" /></div>
                <div className="bg-secondary/50 rounded-lg p-3"><RiLoader4Line className="w-4 h-4 text-accent animate-spin" /></div>
              </div>
            )}
          </div>
          <Separator />
          <div className="p-3 flex gap-2 flex-shrink-0">
            <Input value={input} onChange={(e) => setInput(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendMessage() } }} placeholder="Ask about clients, sectors, opportunities..." className="bg-secondary/30 border-border font-sans text-sm" disabled={chatLoading} />
            <Button onClick={() => sendMessage()} disabled={chatLoading || !input.trim()} size="icon" className="bg-accent hover:bg-accent/80 text-accent-foreground"><RiSendPlaneLine className="w-4 h-4" /></Button>
          </div>
        </Card>
      </div>
    </div>
  )
}
