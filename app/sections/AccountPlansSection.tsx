'use client'

import React, { useState } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Separator } from '@/components/ui/separator'
import { callAIAgent } from '@/lib/aiAgent'
import parseLLMJson from '@/lib/jsonParser'
import { RiFileTextLine, RiLoader4Line, RiCheckLine, RiEditLine, RiArrowDownSLine, RiArrowUpSLine, RiAddLine, RiBuilding2Line } from 'react-icons/ri'

const MANAGER_AGENT_ID = '69b869aea4bc5b5556d8e19b'

interface AccountPlansSectionProps {
  companies: any[]
  allData: any
}

interface AccountPlan {
  company_name: string
  sector: string
  status: 'draft' | 'review' | 'approved'
  content: any
  generatedAt: string
}

function renderMarkdown(text: string) {
  if (!text) return null
  return (
    <div className="space-y-1.5">
      {text.split('\n').map((line, i) => {
        if (line.startsWith('### ')) return <h4 key={i} className="font-medium text-xs mt-2 mb-1 font-serif">{line.slice(4)}</h4>
        if (line.startsWith('## ')) return <h3 key={i} className="font-medium text-sm mt-2 mb-1 font-serif">{line.slice(3)}</h3>
        if (line.startsWith('# ')) return <h2 key={i} className="font-semibold text-sm mt-3 mb-1 font-serif">{line.slice(2)}</h2>
        if (line.startsWith('- ') || line.startsWith('* ')) return <li key={i} className="ml-4 list-disc text-sm font-sans">{line.slice(2)}</li>
        if (/^\d+\.\s/.test(line)) return <li key={i} className="ml-4 list-decimal text-sm font-sans">{line.replace(/^\d+\.\s/, '')}</li>
        if (!line.trim()) return <div key={i} className="h-1" />
        return <p key={i} className="text-sm font-sans">{line}</p>
      })}
    </div>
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

export default function AccountPlansSection({ companies, allData }: AccountPlansSectionProps) {
  const [plans, setPlans] = useState<AccountPlan[]>([])
  const [generating, setGenerating] = useState<string | null>(null)
  const [expanded, setExpanded] = useState<Record<number, boolean>>({})
  const [statusMsg, setStatusMsg] = useState('')

  // Build company list from dashboard data
  const companyList = Array.isArray(companies) ? companies : []
  const topOps = Array.isArray(allData?.top_opportunities) ? allData.top_opportunities : []
  const prospects = Array.isArray(allData?.prospects) ? allData.prospects : []
  const allCompanies = [...topOps.map((o: any) => ({ company_name: o?.company_name, sector: o?.sector })), ...prospects.map((p: any) => ({ company_name: p?.company_name, sector: p?.sector })), ...companyList]
  const uniqueCompanies = allCompanies.filter((c, i, arr) => c?.company_name && arr.findIndex(a => a?.company_name === c?.company_name) === i)

  const handleGeneratePlan = async (company: any) => {
    const name = company?.company_name ?? 'Unknown'
    setGenerating(name)
    setStatusMsg(`Generating account plan for ${name}...`)
    try {
      const result = await callAIAgent(
        `Generate a comprehensive account plan for ${name} in the ${company?.sector ?? 'unknown'} sector.

UPLOADED FILES TO SEARCH:
- companies.pdf: company_number, name, status, created date, city, country, SIC code
- filings.pdf: filing history with type, category, date
- trade_signals.pdf: sector and trade signal for this company
- rm_portfolio.pdf: Relationship Manager assignment
- client_products.pdf: active products (Cash Management, FX Hedging, Trade Finance, Working Capital Loan)

ONLY use data from uploaded files. Include: executive summary, current products, product gaps (which of the 4 products they don't have), wallet analysis, risk assessment (company status, filing activity), RM details, relationship strategy, and action plan with timelines.`,
        MANAGER_AGENT_ID
      )
      const parsed = parseAgentResponse(result)
      const textContent = result?.response?.result?.text ?? result?.response?.result?.message ?? result?.response?.message ?? ''
      // Extract text from parsed if it's an object with a text/message field
      let planContent = parsed ?? textContent
      if (parsed && typeof parsed === 'object' && !parsed.executive_summary && !parsed.top_opportunities) {
        // If parsed is an object but doesn't have expected plan fields, try text/message
        if (parsed.text) planContent = parsed.text
        else if (parsed.message) planContent = parsed.message
      }
      const newPlan: AccountPlan = {
        company_name: name,
        sector: company?.sector ?? '',
        status: 'draft',
        content: planContent,
        generatedAt: new Date().toLocaleString()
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
          <p className="text-sm font-sans text-muted-foreground">{plans.length} plans generated, {plans.filter(p => p.status === 'approved').length} approved</p>
        </div>
      </div>

      {statusMsg && (
        <Card className="bg-card border-border">
          <CardContent className="p-3">
            <p className="text-sm font-sans text-accent">{statusMsg}</p>
          </CardContent>
        </Card>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        {/* Company List */}
        <Card className="bg-card border-border xl:col-span-1">
          <CardHeader className="pb-3">
            <CardTitle className="font-serif text-sm font-medium flex items-center gap-2"><RiBuilding2Line className="w-4 h-4 text-accent" /> Companies</CardTitle>
          </CardHeader>
          <CardContent className="px-6 pb-6">
            <ScrollArea className="h-[500px]">
              {uniqueCompanies.length === 0 && <p className="text-sm text-muted-foreground font-sans">Load dashboard data first to see companies.</p>}
              <div className="space-y-2 pr-2">
                {uniqueCompanies.map((c: any, i: number) => {
                  const hasPlan = plans.some(p => p.company_name === c?.company_name)
                  const isGenerating = generating === c?.company_name
                  return (
                    <div key={i} className="flex items-center justify-between p-3 rounded-lg border border-border bg-secondary/20 hover:bg-secondary/40 transition-colors">
                      <div>
                        <span className="text-sm font-sans text-foreground">{c?.company_name ?? 'Unknown'}</span>
                        <span className="text-xs font-sans text-muted-foreground ml-2">{c?.sector ?? ''}</span>
                      </div>
                      {hasPlan ? (
                        <Badge variant="outline" className="text-xs font-sans text-emerald-700 border-emerald-300 dark:text-emerald-400 dark:border-emerald-800">Plan Ready</Badge>
                      ) : (
                        <Button variant="ghost" size="sm" disabled={isGenerating} onClick={() => handleGeneratePlan(c)} className="font-sans text-xs text-accent">
                          {isGenerating ? <RiLoader4Line className="w-3 h-3 animate-spin" /> : <><RiAddLine className="w-3 h-3 mr-1" />Generate</>}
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
                <p className="text-sm font-sans text-muted-foreground">Select a company from the list and click Generate to create an AI-powered account plan.</p>
              </CardContent>
            </Card>
          )}
          <ScrollArea className="h-[560px]">
            <div className="space-y-4 pr-2">
              {plans.map((plan, i) => {
                const isExpanded = expanded[i] ?? false
                const content = plan.content
                const isTextContent = typeof content === 'string'
                return (
                  <Card key={i} className="bg-card border-border">
                    <CardContent className="p-5">
                      <div className="flex items-start justify-between mb-3">
                        <div>
                          <h3 className="font-serif font-medium text-sm text-foreground">{plan.company_name}</h3>
                          <div className="flex items-center gap-2 mt-1">
                            {plan.sector && <Badge variant="outline" className="text-xs font-sans">{plan.sector}</Badge>}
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
                          {isTextContent ? (
                            <div className="bg-secondary/20 rounded-lg p-4">{renderMarkdown(content)}</div>
                          ) : (
                            <div className="space-y-3">
                              {content?.executive_summary && <div className="bg-secondary/20 rounded-lg p-4"><h4 className="font-serif font-medium text-xs mb-2">Executive Summary</h4><p className="text-xs font-sans text-muted-foreground">{content.executive_summary}</p></div>}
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
                                  <h4 className="font-serif font-medium text-xs mb-2">Top Opportunities</h4>
                                  {content.top_opportunities.map((op: any, j: number) => (
                                    <div key={j} className="text-sm font-sans p-2 border-b border-border last:border-0">
                                      <span className="font-medium text-foreground">{op?.company_name ?? ''}</span> - <span className="text-accent">{op?.estimated_wallet ?? ''}</span>
                                      <p className="text-xs text-muted-foreground mt-1">{op?.recommended_action ?? ''}</p>
                                    </div>
                                  ))}
                                </div>
                              )}
                              {Array.isArray(content?.risk_alerts) && content.risk_alerts.length > 0 && (
                                <div className="bg-secondary/20 rounded-lg p-4">
                                  <h4 className="font-serif font-medium text-xs mb-2">Risk Assessment</h4>
                                  {content.risk_alerts.map((r: any, j: number) => (
                                    <div key={j} className="text-sm font-sans p-2 border-b border-border last:border-0">
                                      <span className="font-medium text-red-600 dark:text-red-400">{r?.severity ?? ''}</span> - <span className="text-foreground">{r?.company ?? ''}</span>
                                      <p className="text-xs text-muted-foreground mt-1">{r?.description ?? ''}</p>
                                    </div>
                                  ))}
                                </div>
                              )}
                            </div>
                          )}
                          <Separator />
                          <div className="flex gap-2">
                            {plan.status !== 'approved' && <Button size="sm" className="font-sans text-xs bg-emerald-100 text-emerald-700 border border-emerald-200 hover:bg-emerald-200 dark:bg-emerald-900/30 dark:text-emerald-400 dark:border-emerald-800 dark:hover:bg-emerald-900/50" onClick={() => updateStatus(i, 'approved')}><RiCheckLine className="w-3 h-3 mr-1" />Approve</Button>}
                            {plan.status !== 'review' && plan.status !== 'approved' && <Button variant="outline" size="sm" className="font-sans text-xs border-amber-300 text-amber-700 hover:bg-amber-100 dark:border-amber-800 dark:text-amber-400 dark:hover:bg-amber-900/20" onClick={() => updateStatus(i, 'review')}><RiEditLine className="w-3 h-3 mr-1" />Submit for Review</Button>}
                            {plan.status === 'approved' && <Button variant="outline" size="sm" className="font-sans text-xs" onClick={() => updateStatus(i, 'draft')}>Revert to Draft</Button>}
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
    </div>
  )
}
