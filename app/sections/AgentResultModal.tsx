'use client'

import React, { useEffect, useRef } from 'react'
import {
  RiCloseLine, RiLoader4Line, RiSparklingLine, RiFileCopyLine,
  RiArrowRightSLine, RiCheckDoubleLine, RiAlertLine, RiLightbulbLine,
  RiShieldCheckLine, RiLineChartLine, RiMailLine, RiCalendarLine,
  RiContactsLine, RiFileTextLine
} from 'react-icons/ri'
import parseLLMJson from '@/lib/jsonParser'

// ── Types ──
export interface AgentModalState {
  open: boolean
  companyName: string
  actionType: string
  loading: boolean
  result: string | null
}

export const INITIAL_MODAL_STATE: AgentModalState = {
  open: false,
  companyName: '',
  actionType: '',
  loading: false,
  result: null,
}

interface AgentResultModalProps {
  state: AgentModalState
  onClose: () => void
}

// ── Action type display config ──
const ACTION_CONFIG: Record<string, { title: string; icon: React.ReactNode; accentColor: string }> = {
  prepare_pitch: {
    title: 'Cross-Sell Pitch Strategy',
    icon: <RiLineChartLine className="w-5 h-5" />,
    accentColor: 'text-emerald-600 dark:text-emerald-400',
  },
  risk_report: {
    title: 'Risk Analysis Report',
    icon: <RiShieldCheckLine className="w-5 h-5" />,
    accentColor: 'text-red-600 dark:text-red-400',
  },
  suggest_actions: {
    title: 'Suggested RM Actions',
    icon: <RiLightbulbLine className="w-5 h-5" />,
    accentColor: 'text-amber-600 dark:text-amber-400',
  },
  deep_risk: {
    title: 'Deep Risk Analysis',
    icon: <RiShieldCheckLine className="w-5 h-5" />,
    accentColor: 'text-red-600 dark:text-red-400',
  },
  hedge_strategy: {
    title: 'Hedge & Mitigation Strategy',
    icon: <RiLightbulbLine className="w-5 h-5" />,
    accentColor: 'text-amber-600 dark:text-amber-400',
  },
  prepare_report: {
    title: 'Prospect Report',
    icon: <RiFileTextLine className="w-5 h-5" />,
    accentColor: 'text-blue-600 dark:text-blue-400',
  },
  identify_contacts: {
    title: 'Key Contacts & Approach',
    icon: <RiContactsLine className="w-5 h-5" />,
    accentColor: 'text-violet-600 dark:text-violet-400',
  },
  schedule_meeting: {
    title: 'Meeting Preparation Brief',
    icon: <RiCalendarLine className="w-5 h-5" />,
    accentColor: 'text-emerald-600 dark:text-emerald-400',
  },
  draft_outreach: {
    title: 'Outreach Email Draft',
    icon: <RiMailLine className="w-5 h-5" />,
    accentColor: 'text-amber-600 dark:text-amber-400',
  },
}

// ── Markdown renderer ──
function formatInline(text: string): React.ReactNode {
  const parts = text.split(/\*\*(.*?)\*\*/g)
  if (parts.length === 1) return text
  return parts.map((part, i) =>
    i % 2 === 1
      ? <strong key={i} className="font-semibold text-foreground">{part}</strong>
      : part
  )
}

function renderMarkdown(text: string): React.ReactNode {
  if (!text) return null
  return (
    <div className="space-y-1.5">
      {text.split('\n').map((line, i) => {
        if (line.startsWith('### '))
          return <h4 key={i} className="font-medium text-sm mt-3 mb-1 font-serif text-foreground">{line.slice(4)}</h4>
        if (line.startsWith('## '))
          return <h3 key={i} className="font-semibold text-sm mt-4 mb-1.5 font-serif text-foreground">{line.slice(3)}</h3>
        if (line.startsWith('# '))
          return <h2 key={i} className="font-bold text-base mt-4 mb-2 font-serif text-foreground">{line.slice(2)}</h2>
        if (line.startsWith('- ') || line.startsWith('* '))
          return (
            <li key={i} className="ml-4 list-disc text-sm font-sans text-muted-foreground leading-relaxed">
              {formatInline(line.slice(2))}
            </li>
          )
        if (/^\d+\.\s/.test(line))
          return (
            <li key={i} className="ml-4 list-decimal text-sm font-sans text-muted-foreground leading-relaxed">
              {formatInline(line.replace(/^\d+\.\s/, ''))}
            </li>
          )
        if (!line.trim()) return <div key={i} className="h-2" />
        return (
          <p key={i} className="text-sm font-sans text-muted-foreground leading-relaxed">
            {formatInline(line)}
          </p>
        )
      })}
    </div>
  )
}

// ── Try to parse structured JSON from agent response ──
function tryParseStructured(raw: string): { isStructured: boolean; data: any } {
  if (!raw) return { isStructured: false, data: null }

  // Try direct JSON parse
  let parsed: any = null
  try {
    parsed = JSON.parse(raw)
  } catch {
    parsed = parseLLMJson(raw)
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return { isStructured: false, data: null }
  }

  // Check if it has any recognizable structured fields
  const structuredKeys = [
    'talking_points', 'talkingPoints', 'talking_point',
    'recommended_products', 'recommendedProducts', 'products',
    'approach_strategy', 'approachStrategy', 'strategy',
    'timing', 'timing_recommendations',
    'key_talking_points', 'keyTalkingPoints',
    'risks', 'risk_factors', 'riskFactors',
    'recommendations', 'actions', 'action_items', 'actionItems',
    'mitigation', 'mitigation_actions', 'mitigationActions',
    'early_warning', 'earlyWarning', 'early_warning_indicators',
    'contacts', 'key_contacts', 'keyContacts', 'roles',
    'agenda', 'meeting_agenda', 'meetingAgenda',
    'questions', 'follow_up', 'followUp',
    'subject', 'subject_line', 'subjectLine',
    'body', 'email_body', 'emailBody',
    'overview', 'summary', 'executive_summary',
    'opportunities', 'cross_sell', 'crossSell',
    'data_points', 'dataPoints', 'metrics',
    'hedging_strategies', 'hedgingStrategies',
    'answer', 'response', 'analysis',
  ]

  const hasStructured = structuredKeys.some(k => parsed[k] !== undefined)
  if (!hasStructured && !parsed.text && !parsed.answer && !parsed.message) {
    // If it's a simple object with just a few string values, treat as key-value
    const entries = Object.entries(parsed)
    if (entries.length > 0 && entries.every(([_, v]) => typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean')) {
      return { isStructured: true, data: parsed }
    }
    return { isStructured: false, data: null }
  }

  return { isStructured: true, data: parsed }
}

// ── Render a structured JSON response as formatted UI ──
function renderStructuredData(data: any): React.ReactNode {
  if (!data || typeof data !== 'object') return null

  const sections: React.ReactNode[] = []
  let sectionIdx = 0

  // Helper: render a string value as markdown
  const renderStringField = (label: string, value: string, icon?: React.ReactNode) => {
    sections.push(
      <div key={`str-${sectionIdx++}`} className="mb-4">
        <div className="flex items-center gap-2 mb-2">
          {icon ?? <RiArrowRightSLine className="w-4 h-4 text-accent flex-shrink-0" />}
          <h4 className="font-serif text-sm font-medium text-foreground">{label}</h4>
        </div>
        <div className="pl-6">
          {renderMarkdown(value)}
        </div>
      </div>
    )
  }

  // Helper: render an array of strings as bullet list
  const renderStringList = (label: string, items: string[], icon?: React.ReactNode) => {
    sections.push(
      <div key={`list-${sectionIdx++}`} className="mb-4">
        <div className="flex items-center gap-2 mb-2">
          {icon ?? <RiArrowRightSLine className="w-4 h-4 text-accent flex-shrink-0" />}
          <h4 className="font-serif text-sm font-medium text-foreground">{label}</h4>
        </div>
        <div className="pl-6 space-y-1.5">
          {items.map((item, i) => (
            <div key={i} className="flex items-start gap-2">
              <span className="w-1.5 h-1.5 rounded-full bg-accent flex-shrink-0 mt-1.5" />
              <span className="text-sm font-sans text-muted-foreground leading-relaxed">{formatInline(item)}</span>
            </div>
          ))}
        </div>
      </div>
    )
  }

  // Helper: render an array of objects as cards
  const renderObjectList = (label: string, items: any[], icon?: React.ReactNode) => {
    sections.push(
      <div key={`objlist-${sectionIdx++}`} className="mb-4">
        <div className="flex items-center gap-2 mb-2">
          {icon ?? <RiArrowRightSLine className="w-4 h-4 text-accent flex-shrink-0" />}
          <h4 className="font-serif text-sm font-medium text-foreground">{label}</h4>
        </div>
        <div className="pl-6 space-y-2">
          {items.map((item, i) => {
            if (typeof item === 'string') {
              return (
                <div key={i} className="flex items-start gap-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-accent flex-shrink-0 mt-1.5" />
                  <span className="text-sm font-sans text-muted-foreground">{formatInline(item)}</span>
                </div>
              )
            }
            return (
              <div key={i} className="p-3 rounded-lg border border-border bg-secondary/20">
                {Object.entries(item).map(([k, v]) => {
                  if (v == null || v === '') return null
                  const displayKey = k.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase())
                  if (typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean') {
                    return (
                      <div key={k} className="flex items-start gap-2 mb-1 last:mb-0">
                        <span className="text-xs font-sans text-muted-foreground min-w-[100px] flex-shrink-0">{displayKey}:</span>
                        <span className="text-sm font-sans text-foreground">{formatInline(String(v))}</span>
                      </div>
                    )
                  }
                  if (Array.isArray(v)) {
                    return (
                      <div key={k} className="mb-1 last:mb-0">
                        <span className="text-xs font-sans text-muted-foreground">{displayKey}:</span>
                        <div className="ml-4 mt-0.5 space-y-0.5">
                          {(v as any[]).map((subItem, j) => (
                            <div key={j} className="flex items-start gap-1.5">
                              <span className="w-1 h-1 rounded-full bg-muted-foreground flex-shrink-0 mt-1.5" />
                              <span className="text-xs font-sans text-muted-foreground">{typeof subItem === 'string' ? subItem : JSON.stringify(subItem)}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )
                  }
                  return null
                })}
              </div>
            )
          })}
        </div>
      </div>
    )
  }

  // ── Process known fields in priority order ──

  // Summary / Overview / Answer
  const summaryField = data.executive_summary ?? data.summary ?? data.overview ?? data.answer ?? data.analysis ?? data.response
  if (typeof summaryField === 'string' && summaryField.trim()) {
    renderStringField('Summary', summaryField, <RiSparklingLine className="w-4 h-4 text-accent flex-shrink-0" />)
  }

  // Subject line (for email drafts)
  const subjectField = data.subject ?? data.subject_line ?? data.subjectLine
  if (typeof subjectField === 'string' && subjectField.trim()) {
    sections.push(
      <div key={`subject-${sectionIdx++}`} className="mb-4 p-3 rounded-lg bg-secondary/30 border border-border">
        <span className="text-xs font-sans text-muted-foreground uppercase tracking-wide">Subject Line</span>
        <p className="text-sm font-sans font-medium text-foreground mt-1">{subjectField}</p>
      </div>
    )
  }

  // Email body
  const bodyField = data.body ?? data.email_body ?? data.emailBody ?? data.email
  if (typeof bodyField === 'string' && bodyField.trim()) {
    sections.push(
      <div key={`body-${sectionIdx++}`} className="mb-4">
        <div className="flex items-center gap-2 mb-2">
          <RiMailLine className="w-4 h-4 text-accent flex-shrink-0" />
          <h4 className="font-serif text-sm font-medium text-foreground">Email Body</h4>
        </div>
        <div className="pl-6 p-3 rounded-lg bg-secondary/10 border border-border font-sans text-sm text-foreground whitespace-pre-wrap leading-relaxed">
          {formatInline(bodyField)}
        </div>
      </div>
    )
  }

  // Talking points
  const talkingPoints = data.talking_points ?? data.talkingPoints ?? data.key_talking_points ?? data.keyTalkingPoints
  if (Array.isArray(talkingPoints) && talkingPoints.length > 0) {
    if (typeof talkingPoints[0] === 'string') {
      renderStringList('Key Talking Points', talkingPoints, <RiCheckDoubleLine className="w-4 h-4 text-emerald-600 dark:text-emerald-400 flex-shrink-0" />)
    } else {
      renderObjectList('Key Talking Points', talkingPoints, <RiCheckDoubleLine className="w-4 h-4 text-emerald-600 dark:text-emerald-400 flex-shrink-0" />)
    }
  }

  // Recommended products
  const products = data.recommended_products ?? data.recommendedProducts ?? data.products ?? data.cross_sell ?? data.crossSell
  if (Array.isArray(products) && products.length > 0) {
    if (typeof products[0] === 'string') {
      renderStringList('Recommended Products', products, <RiLineChartLine className="w-4 h-4 text-blue-600 dark:text-blue-400 flex-shrink-0" />)
    } else {
      renderObjectList('Recommended Products', products, <RiLineChartLine className="w-4 h-4 text-blue-600 dark:text-blue-400 flex-shrink-0" />)
    }
  }

  // Opportunities
  const opportunities = data.opportunities ?? data.top_opportunities
  if (Array.isArray(opportunities) && opportunities.length > 0) {
    renderObjectList('Opportunities', opportunities, <RiLightbulbLine className="w-4 h-4 text-emerald-600 dark:text-emerald-400 flex-shrink-0" />)
  }

  // Approach / Strategy
  const strategy = data.approach_strategy ?? data.approachStrategy ?? data.strategy ?? data.approach ?? data.suggested_approach
  if (typeof strategy === 'string' && strategy.trim()) {
    renderStringField('Approach Strategy', strategy, <RiLightbulbLine className="w-4 h-4 text-accent flex-shrink-0" />)
  } else if (Array.isArray(strategy)) {
    renderObjectList('Approach Strategy', strategy, <RiLightbulbLine className="w-4 h-4 text-accent flex-shrink-0" />)
  }

  // Timing
  const timing = data.timing ?? data.timing_recommendations ?? data.timingRecommendations
  if (typeof timing === 'string' && timing.trim()) {
    renderStringField('Timing', timing, <RiCalendarLine className="w-4 h-4 text-accent flex-shrink-0" />)
  } else if (Array.isArray(timing)) {
    renderObjectList('Timing Recommendations', timing, <RiCalendarLine className="w-4 h-4 text-accent flex-shrink-0" />)
  }

  // Meeting agenda
  const agenda = data.agenda ?? data.meeting_agenda ?? data.meetingAgenda
  if (Array.isArray(agenda) && agenda.length > 0) {
    if (typeof agenda[0] === 'string') {
      renderStringList('Meeting Agenda', agenda, <RiCalendarLine className="w-4 h-4 text-emerald-600 dark:text-emerald-400 flex-shrink-0" />)
    } else {
      renderObjectList('Meeting Agenda', agenda, <RiCalendarLine className="w-4 h-4 text-emerald-600 dark:text-emerald-400 flex-shrink-0" />)
    }
  }

  // Questions
  const questions = data.questions ?? data.questions_to_ask ?? data.questionsToAsk
  if (Array.isArray(questions) && questions.length > 0) {
    if (typeof questions[0] === 'string') {
      renderStringList('Questions to Ask', questions)
    } else {
      renderObjectList('Questions to Ask', questions)
    }
  }

  // Follow-up / Action Items
  const followUp = data.follow_up ?? data.followUp ?? data.action_items ?? data.actionItems ?? data.follow_up_actions
  if (Array.isArray(followUp) && followUp.length > 0) {
    if (typeof followUp[0] === 'string') {
      renderStringList('Follow-Up Actions', followUp, <RiCheckDoubleLine className="w-4 h-4 text-accent flex-shrink-0" />)
    } else {
      renderObjectList('Follow-Up Actions', followUp, <RiCheckDoubleLine className="w-4 h-4 text-accent flex-shrink-0" />)
    }
  }

  // Contacts
  const contacts = data.contacts ?? data.key_contacts ?? data.keyContacts ?? data.roles ?? data.suggested_contacts
  if (Array.isArray(contacts) && contacts.length > 0) {
    renderObjectList('Key Contacts', contacts, <RiContactsLine className="w-4 h-4 text-violet-600 dark:text-violet-400 flex-shrink-0" />)
  }

  // Risks
  const risks = data.risks ?? data.risk_factors ?? data.riskFactors
  if (Array.isArray(risks) && risks.length > 0) {
    if (typeof risks[0] === 'string') {
      renderStringList('Risk Factors', risks, <RiAlertLine className="w-4 h-4 text-red-600 dark:text-red-400 flex-shrink-0" />)
    } else {
      renderObjectList('Risk Factors', risks, <RiAlertLine className="w-4 h-4 text-red-600 dark:text-red-400 flex-shrink-0" />)
    }
  }

  // Mitigation
  const mitigation = data.mitigation ?? data.mitigation_actions ?? data.mitigationActions ?? data.hedging_strategies ?? data.hedgingStrategies
  if (Array.isArray(mitigation) && mitigation.length > 0) {
    if (typeof mitigation[0] === 'string') {
      renderStringList('Mitigation Strategies', mitigation, <RiShieldCheckLine className="w-4 h-4 text-amber-600 dark:text-amber-400 flex-shrink-0" />)
    } else {
      renderObjectList('Mitigation Strategies', mitigation, <RiShieldCheckLine className="w-4 h-4 text-amber-600 dark:text-amber-400 flex-shrink-0" />)
    }
  }

  // Early warning
  const earlyWarning = data.early_warning ?? data.earlyWarning ?? data.early_warning_indicators ?? data.warning_indicators
  if (Array.isArray(earlyWarning) && earlyWarning.length > 0) {
    if (typeof earlyWarning[0] === 'string') {
      renderStringList('Early Warning Indicators', earlyWarning, <RiAlertLine className="w-4 h-4 text-amber-600 dark:text-amber-400 flex-shrink-0" />)
    } else {
      renderObjectList('Early Warning Indicators', earlyWarning, <RiAlertLine className="w-4 h-4 text-amber-600 dark:text-amber-400 flex-shrink-0" />)
    }
  }

  // Recommendations / Actions
  const recommendations = data.recommendations ?? data.actions ?? data.suggested_actions ?? data.recommended_actions
  if (Array.isArray(recommendations) && recommendations.length > 0) {
    if (typeof recommendations[0] === 'string') {
      renderStringList('Recommendations', recommendations, <RiLightbulbLine className="w-4 h-4 text-accent flex-shrink-0" />)
    } else {
      renderObjectList('Recommendations', recommendations, <RiLightbulbLine className="w-4 h-4 text-accent flex-shrink-0" />)
    }
  }

  // Data points / metrics
  const dataPoints = data.data_points ?? data.dataPoints ?? data.metrics ?? data.key_metrics
  if (Array.isArray(dataPoints) && dataPoints.length > 0) {
    sections.push(
      <div key={`dp-${sectionIdx++}`} className="mb-4">
        <div className="flex items-center gap-2 mb-2">
          <RiLineChartLine className="w-4 h-4 text-accent flex-shrink-0" />
          <h4 className="font-serif text-sm font-medium text-foreground">Key Metrics</h4>
        </div>
        <div className="pl-6 space-y-1.5">
          {dataPoints.map((dp: any, i: number) => (
            <div key={i} className="flex items-center justify-between p-2.5 rounded-lg border border-border bg-secondary/20">
              <span className="text-sm font-sans text-foreground">{dp?.metric ?? dp?.name ?? dp?.label ?? Object.keys(dp)[0] ?? ''}</span>
              <span className="text-sm font-mono text-accent font-medium">{dp?.value ?? dp?.amount ?? Object.values(dp)[1] ?? ''}</span>
            </div>
          ))}
        </div>
      </div>
    )
  }

  // ── Catch any remaining top-level fields not yet rendered ──
  const renderedKeys = new Set([
    'executive_summary', 'summary', 'overview', 'answer', 'analysis', 'response',
    'subject', 'subject_line', 'subjectLine',
    'body', 'email_body', 'emailBody', 'email',
    'talking_points', 'talkingPoints', 'key_talking_points', 'keyTalkingPoints',
    'recommended_products', 'recommendedProducts', 'products', 'cross_sell', 'crossSell',
    'opportunities', 'top_opportunities',
    'approach_strategy', 'approachStrategy', 'strategy', 'approach', 'suggested_approach',
    'timing', 'timing_recommendations', 'timingRecommendations',
    'agenda', 'meeting_agenda', 'meetingAgenda',
    'questions', 'questions_to_ask', 'questionsToAsk',
    'follow_up', 'followUp', 'action_items', 'actionItems', 'follow_up_actions',
    'contacts', 'key_contacts', 'keyContacts', 'roles', 'suggested_contacts',
    'risks', 'risk_factors', 'riskFactors',
    'mitigation', 'mitigation_actions', 'mitigationActions', 'hedging_strategies', 'hedgingStrategies',
    'early_warning', 'earlyWarning', 'early_warning_indicators', 'warning_indicators',
    'recommendations', 'actions', 'suggested_actions', 'recommended_actions',
    'data_points', 'dataPoints', 'metrics', 'key_metrics',
    'text', 'message', 'confidence', 'sources',
  ])

  Object.entries(data).forEach(([key, value]) => {
    if (renderedKeys.has(key) || value == null || value === '') return
    const displayKey = key.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase())

    if (typeof value === 'string') {
      renderStringField(displayKey, value)
    } else if (Array.isArray(value) && value.length > 0) {
      if (typeof value[0] === 'string') {
        renderStringList(displayKey, value)
      } else if (typeof value[0] === 'object') {
        renderObjectList(displayKey, value)
      }
    } else if (typeof value === 'object' && !Array.isArray(value)) {
      // Nested object — render as key-value pairs
      const entries = Object.entries(value as Record<string, any>)
      if (entries.length > 0) {
        sections.push(
          <div key={`nested-${sectionIdx++}`} className="mb-4">
            <div className="flex items-center gap-2 mb-2">
              <RiArrowRightSLine className="w-4 h-4 text-accent flex-shrink-0" />
              <h4 className="font-serif text-sm font-medium text-foreground">{displayKey}</h4>
            </div>
            <div className="pl-6 p-3 rounded-lg border border-border bg-secondary/20 space-y-1.5">
              {entries.map(([k, v]) => {
                if (v == null || v === '') return null
                const subKey = k.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase())
                return (
                  <div key={k} className="flex items-start gap-2">
                    <span className="text-xs font-sans text-muted-foreground min-w-[100px] flex-shrink-0">{subKey}:</span>
                    <span className="text-sm font-sans text-foreground">{typeof v === 'string' ? formatInline(v) : JSON.stringify(v)}</span>
                  </div>
                )
              })}
            </div>
          </div>
        )
      }
    }
  })

  // If we have a text/message field as fallback, render it too
  if (data.text && typeof data.text === 'string' && !summaryField) {
    renderStringField('Details', data.text)
  }
  if (data.message && typeof data.message === 'string' && !summaryField && !data.text) {
    renderStringField('Details', data.message)
  }

  return sections.length > 0 ? <>{sections}</> : null
}

// ── Copy to clipboard helper ──
function copyToClipboard(text: string) {
  if (navigator?.clipboard?.writeText) {
    navigator.clipboard.writeText(text)
  }
}

// ── Main Modal Component ──
export default function AgentResultModal({ state, onClose }: AgentResultModalProps) {
  const backdropRef = useRef<HTMLDivElement>(null)

  // Close on Escape key
  useEffect(() => {
    if (!state.open) return
    const handler = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    document.addEventListener('keydown', handler)
    return () => document.removeEventListener('keydown', handler)
  }, [state.open, onClose])

  // Prevent body scroll when open
  useEffect(() => {
    if (state.open) {
      document.body.style.overflow = 'hidden'
    } else {
      document.body.style.overflow = ''
    }
    return () => { document.body.style.overflow = '' }
  }, [state.open])

  if (!state.open) return null

  const config = ACTION_CONFIG[state.actionType] ?? {
    title: state.actionType.split('_').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' '),
    icon: <RiSparklingLine className="w-5 h-5" />,
    accentColor: 'text-accent',
  }

  // Parse result for structured rendering
  let renderedContent: React.ReactNode = null

  if (state.loading) {
    renderedContent = (
      <div className="flex flex-col items-center justify-center py-16 gap-4">
        <RiLoader4Line className="w-8 h-8 animate-spin text-accent" />
        <div className="text-center">
          <p className="text-sm font-sans font-medium text-foreground">AI Agent Analyzing...</p>
          <p className="text-xs font-sans text-muted-foreground mt-1">Generating {config.title.toLowerCase()} for {state.companyName}</p>
        </div>
      </div>
    )
  } else if (state.result) {
    const { isStructured, data } = tryParseStructured(state.result)
    if (isStructured && data) {
      const structuredContent = renderStructuredData(data)
      renderedContent = structuredContent ?? renderMarkdown(state.result)
    } else {
      // Plain text / markdown
      renderedContent = renderMarkdown(state.result)
    }
  }

  return (
    <div
      ref={backdropRef}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6"
      onClick={(e) => { if (e.target === backdropRef.current) onClose() }}
    >
      {/* Backdrop */}
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" />

      {/* Modal */}
      <div className="relative w-full max-w-2xl max-h-[85vh] bg-card border border-border rounded-xl shadow-2xl flex flex-col animate-in fade-in zoom-in-95 duration-200">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-border flex-shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className={`w-9 h-9 rounded-lg bg-secondary/50 flex items-center justify-center flex-shrink-0 ${config.accentColor}`}>
              {config.icon}
            </div>
            <div className="min-w-0">
              <h2 className="font-serif text-sm font-medium text-foreground truncate">{config.title}</h2>
              <p className="text-xs font-sans text-muted-foreground truncate">{state.companyName}</p>
            </div>
          </div>
          <div className="flex items-center gap-1.5 flex-shrink-0">
            {!state.loading && state.result && (
              <button
                onClick={() => copyToClipboard(state.result ?? '')}
                className="w-8 h-8 rounded-lg flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-secondary/50 transition-colors"
                title="Copy to clipboard"
              >
                <RiFileCopyLine className="w-4 h-4" />
              </button>
            )}
            <button
              onClick={onClose}
              className="w-8 h-8 rounded-lg flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-secondary/50 transition-colors"
            >
              <RiCloseLine className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto px-5 py-4">
          {renderedContent}
        </div>

        {/* Footer */}
        {!state.loading && (
          <div className="flex items-center justify-between px-5 py-3 border-t border-border flex-shrink-0">
            <span className="text-[10px] font-sans text-muted-foreground uppercase tracking-wider">AI-Generated Content</span>
            <button
              onClick={onClose}
              className="px-4 py-1.5 rounded-lg text-xs font-sans font-medium bg-secondary hover:bg-secondary/80 text-foreground transition-colors border border-border"
            >
              Close
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
