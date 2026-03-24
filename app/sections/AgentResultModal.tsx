'use client'

import React, { useEffect, useRef, useState, useMemo } from 'react'
import {
  RiCloseLine, RiLoader4Line, RiSparklingLine, RiFileCopyLine,
  RiArrowRightSLine, RiCheckDoubleLine, RiAlertLine, RiLightbulbLine,
  RiShieldCheckLine, RiLineChartLine, RiMailLine, RiCalendarLine,
  RiContactsLine, RiFileTextLine, RiDownloadLine, RiMailSendLine, RiEditLine
} from 'react-icons/ri'
import parseLLMJson from '@/lib/jsonParser'
import { copyToClipboard as safeCopyToClipboard } from '@/lib/clipboard'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Label } from '@/components/ui/label'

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

const KB_FILES = 'uk30_portfolio_companies.json, KPIs, product catalogue, RM notes, loan agreements'

function getWorkflowSteps(actionType: string): { label: string; detail: string }[] {
  if (actionType === 'draft_email' || actionType === 'draft_outreach') {
    return [
      { label: 'Parse outreach brief', detail: 'Company, contact context, and objective from your prompt' },
      { label: 'Pull KB + portfolio fields', detail: KB_FILES },
      { label: 'Draft subject & body', detail: 'Lyzr formats a ready-to-send email (JSON or text)' },
      { label: 'Hand off to mail', detail: 'Send opens your default client with fields pre-filled' },
    ]
  }
  if (actionType === 'generate_report' || actionType === 'risk_report' || actionType === 'prepare_report') {
    return [
      { label: 'Collect relationship facts', detail: 'Wallet, ratings, gaps, signals from KB' },
      { label: 'Outline memo sections', detail: 'Summary, risks, opportunities, recommended actions' },
      { label: 'Generate long-form output', detail: 'Lyzr agent run on server (/api/agent)' },
      { label: 'Prepare PDF export', detail: 'Structured HTML for print — save as PDF from the dialog' },
    ]
  }
  if (actionType === 'prepare_pitch') {
    return [
      { label: 'Shape pitch ask', detail: 'Company, sector, wallet & gap from your selection' },
      { label: 'Enrich from KB', detail: KB_FILES },
      { label: 'Generate talking points', detail: 'Markdown briefing: snapshot, asks, next step' },
      { label: 'Ready for review', detail: 'Copy, PDF, or take into client meeting' },
    ]
  }
  return [
    { label: 'Understand request', detail: 'Action type + company context' },
    { label: 'Source data', detail: KB_FILES },
    { label: 'Agent execution', detail: 'POST /api/agent → Lyzr task' },
    { label: 'Return result', detail: 'Normalised text/JSON for this panel' },
  ]
}

interface AgentResultModalProps {
  state: AgentModalState
  onClose: () => void
}

// ── Action type display config ──
const ACTION_CONFIG: Record<string, { title: string; icon: React.ReactNode; accentColor: string; description: string }> = {
  prepare_pitch: {
    title: 'Client pitch briefing',
    icon: <RiLineChartLine className="w-5 h-5" />,
    accentColor: 'text-emerald-600 dark:text-emerald-400',
    description: 'Talking points and next steps you can use in conversation',
  },
  draft_email: {
    title: 'Outreach email',
    icon: <RiMailLine className="w-5 h-5" />,
    accentColor: 'text-blue-600 dark:text-blue-400',
    description: 'Ready to send from your mail client or edit first',
  },
  generate_report: {
    title: 'Opportunity memo',
    icon: <RiFileTextLine className="w-5 h-5" />,
    accentColor: 'text-violet-600 dark:text-violet-400',
    description: 'Structured view of the relationship and recommended actions',
  },
  risk_report: {
    title: 'Risk Analysis Report',
    icon: <RiShieldCheckLine className="w-5 h-5" />,
    accentColor: 'text-red-600 dark:text-red-400',
    description: 'Detailed risk assessment with mitigation recommendations',
  },
  suggest_actions: {
    title: 'Suggested RM Actions',
    icon: <RiLightbulbLine className="w-5 h-5" />,
    accentColor: 'text-amber-600 dark:text-amber-400',
    description: 'Recommended next steps tailored to this client',
  },
  deep_risk: {
    title: 'Deep Risk Analysis',
    icon: <RiShieldCheckLine className="w-5 h-5" />,
    accentColor: 'text-red-600 dark:text-red-400',
    description: 'Multi-factor risk assessment covering credit, market, and operational risk',
  },
  hedge_strategy: {
    title: 'Hedging & Risk Mitigation',
    icon: <RiShieldCheckLine className="w-5 h-5" />,
    accentColor: 'text-amber-600 dark:text-amber-400',
    description: 'Product-specific hedging strategies tailored to client risk profile',
  },
  prepare_report: {
    title: 'Prospect Report',
    icon: <RiFileTextLine className="w-5 h-5" />,
    accentColor: 'text-blue-600 dark:text-blue-400',
    description: 'Company profile and opportunity assessment',
  },
  identify_contacts: {
    title: 'Key Contacts & Approach',
    icon: <RiContactsLine className="w-5 h-5" />,
    accentColor: 'text-violet-600 dark:text-violet-400',
    description: 'Key stakeholder mapping and engagement strategy',
  },
  schedule_meeting: {
    title: 'Meeting Preparation Brief',
    icon: <RiCalendarLine className="w-5 h-5" />,
    accentColor: 'text-emerald-600 dark:text-emerald-400',
    description: 'Meeting agenda and discussion points',
  },
  draft_outreach: {
    title: 'Outreach Email Draft',
    icon: <RiMailLine className="w-5 h-5" />,
    accentColor: 'text-amber-600 dark:text-amber-400',
    description: 'Professional outreach email ready to customise',
  },
}

// ── Markdown inline formatting ──
function formatInline(text: string): React.ReactNode {
  const parts = text.split(/\*\*(.*?)\*\*/g)
  if (parts.length === 1) return text
  return parts.map((part, i) =>
    i % 2 === 1
      ? <strong key={i} className="font-semibold text-foreground">{part}</strong>
      : part
  )
}

// ── Render markdown text ──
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

// ── Format a key name for display ──
function formatKey(key: string): string {
  return key
    .replace(/_/g, ' ')
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replace(/\b\w/g, l => l.toUpperCase())
}

// ── Check if a string looks like it has markdown content ──
function hasMarkdownContent(text: string): boolean {
  return /[#*\-]\s|^\d+\.\s|\*\*.*\*\*/m.test(text) || text.includes('\n')
}

// ── Universal recursive renderer ──
// This renders ANY value (string, number, boolean, array, object) as clean UI
// It never outputs raw JSON — everything is formatted as readable elements

function renderValue(value: any, depth: number = 0): React.ReactNode {
  if (value == null || value === '') return null

  // Primitives
  if (typeof value === 'boolean') {
    return <span className="text-sm font-sans text-foreground">{value ? 'Yes' : 'No'}</span>
  }
  if (typeof value === 'number') {
    return <span className="text-sm font-mono text-foreground">{value}</span>
  }
  if (typeof value === 'string') {
    // If the string is long and has markdown formatting, render as markdown
    if (value.length > 80 || hasMarkdownContent(value)) {
      return renderMarkdown(value)
    }
    return <span className="text-sm font-sans text-foreground">{formatInline(value)}</span>
  }

  // Arrays
  if (Array.isArray(value)) {
    if (value.length === 0) return null

    // Array of strings — render as bullet list
    if (value.every(item => typeof item === 'string')) {
      return (
        <div className="space-y-1.5">
          {value.map((item, i) => (
            <div key={i} className="flex items-start gap-2">
              <span className="w-1.5 h-1.5 rounded-full bg-accent flex-shrink-0 mt-1.5" />
              <span className="text-sm font-sans text-muted-foreground leading-relaxed">{formatInline(item)}</span>
            </div>
          ))}
        </div>
      )
    }

    // Array of objects — render as cards
    if (value.every(item => typeof item === 'object' && item !== null && !Array.isArray(item))) {
      return (
        <div className="space-y-2">
          {value.map((item, i) => (
            <div key={i} className="p-3 rounded-lg border border-border bg-secondary/20">
              {renderObjectFields(item, depth + 1)}
            </div>
          ))}
        </div>
      )
    }

    // Mixed array — render each item
    return (
      <div className="space-y-1.5">
        {value.map((item, i) => (
          <div key={i} className="flex items-start gap-2">
            <span className="w-1.5 h-1.5 rounded-full bg-accent flex-shrink-0 mt-1.5" />
            <div className="flex-1">{renderValue(item, depth + 1)}</div>
          </div>
        ))}
      </div>
    )
  }

  // Objects — render as key-value section
  if (typeof value === 'object') {
    return (
      <div className="p-3 rounded-lg border border-border bg-secondary/20">
        {renderObjectFields(value, depth + 1)}
      </div>
    )
  }

  return <span className="text-sm font-sans text-foreground">{String(value)}</span>
}

// ── Render all fields of an object as labeled key-value pairs ──
function renderObjectFields(obj: any, depth: number = 0): React.ReactNode {
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return null

  const entries = Object.entries(obj).filter(([_, v]) => v != null && v !== '')

  return (
    <div className="space-y-2">
      {entries.map(([key, value]) => {
        const label = formatKey(key)

        // Simple primitive — render inline
        if (typeof value === 'string' && value.length < 120 && !hasMarkdownContent(value)) {
          return (
            <div key={key} className="flex items-start gap-2">
              <span className="text-xs font-sans text-muted-foreground min-w-[110px] flex-shrink-0 pt-0.5">{label}:</span>
              <span className="text-sm font-sans text-foreground flex-1">{formatInline(value)}</span>
            </div>
          )
        }
        if (typeof value === 'number' || typeof value === 'boolean') {
          return (
            <div key={key} className="flex items-start gap-2">
              <span className="text-xs font-sans text-muted-foreground min-w-[110px] flex-shrink-0 pt-0.5">{label}:</span>
              <span className="text-sm font-mono text-foreground">{typeof value === 'boolean' ? (value ? 'Yes' : 'No') : value}</span>
            </div>
          )
        }

        // Complex value — render as a sub-section
        return (
          <div key={key}>
            <span className="text-xs font-sans text-muted-foreground">{label}:</span>
            <div className={depth < 2 ? 'mt-1 ml-3' : 'mt-1'}>{renderValue(value, depth)}</div>
          </div>
        )
      })}
    </div>
  )
}

// ── Icon lookup for common field types ──
function getFieldIcon(key: string): React.ReactNode {
  const k = key.toLowerCase()
  if (k.includes('risk') || k.includes('warning') || k.includes('alert')) return <RiAlertLine className="w-4 h-4 text-red-600 dark:text-red-400 flex-shrink-0" />
  if (k.includes('recommendation') || k.includes('suggest') || k.includes('action') || k.includes('approach') || k.includes('strategy')) return <RiLightbulbLine className="w-4 h-4 text-amber-600 dark:text-amber-400 flex-shrink-0" />
  if (k.includes('contact') || k.includes('role') || k.includes('team') || k.includes('director')) return <RiContactsLine className="w-4 h-4 text-violet-600 dark:text-violet-400 flex-shrink-0" />
  if (k.includes('opportunity') || k.includes('product') || k.includes('cross') || k.includes('pitch') || k.includes('revenue') || k.includes('wallet')) return <RiLineChartLine className="w-4 h-4 text-emerald-600 dark:text-emerald-400 flex-shrink-0" />
  if (k.includes('meeting') || k.includes('agenda') || k.includes('schedule') || k.includes('timing') || k.includes('calendar') || k.includes('date')) return <RiCalendarLine className="w-4 h-4 text-accent flex-shrink-0" />
  if (k.includes('email') || k.includes('outreach') || k.includes('subject') || k.includes('body') || k.includes('draft') || k.includes('mail')) return <RiMailLine className="w-4 h-4 text-accent flex-shrink-0" />
  if (k.includes('mitigation') || k.includes('hedge') || k.includes('shield') || k.includes('protect') || k.includes('compliance')) return <RiShieldCheckLine className="w-4 h-4 text-blue-600 dark:text-blue-400 flex-shrink-0" />
  if (k.includes('talking') || k.includes('point') || k.includes('highlight') || k.includes('key_finding') || k.includes('follow') || k.includes('next_step') || k.includes('checklist')) return <RiCheckDoubleLine className="w-4 h-4 text-emerald-600 dark:text-emerald-400 flex-shrink-0" />
  if (k.includes('summary') || k.includes('overview') || k.includes('executive') || k.includes('analysis') || k.includes('conclusion') || k.includes('insight')) return <RiSparklingLine className="w-4 h-4 text-accent flex-shrink-0" />
  if (k.includes('report') || k.includes('document') || k.includes('detail') || k.includes('finding') || k.includes('note')) return <RiFileTextLine className="w-4 h-4 text-accent flex-shrink-0" />
  return <RiArrowRightSLine className="w-4 h-4 text-accent flex-shrink-0" />
}

// ── Determine if a field should be rendered as a "hero" section (summary at top) ──
const SUMMARY_KEYS = new Set([
  'executive_summary', 'summary', 'overview', 'answer', 'analysis',
  'company_overview', 'conclusion', 'key_findings', 'introduction',
])

// ── Determine if a field should be rendered as a highlight block (email subject etc.) ──
const HIGHLIGHT_KEYS = new Set([
  'subject', 'subject_line', 'subjectLine',
])

// ── Main structured data renderer ──
// This handles ANY JSON object by iterating all top-level keys
// and rendering each as a clean, labeled section with appropriate UI

function renderStructuredContent(data: any): React.ReactNode {
  if (!data || typeof data !== 'object' || Array.isArray(data)) return null

  const entries = Object.entries(data).filter(([_, v]) => v != null && v !== '')
  if (entries.length === 0) return null

  const sections: React.ReactNode[] = []

  // First pass: extract summary fields and render at top
  entries.forEach(([key, value]) => {
    if (!SUMMARY_KEYS.has(key)) return
    if (typeof value !== 'string' || !value.trim()) return
    sections.push(
      <div key={`summary-${key}`} className="mb-5 p-4 rounded-lg bg-accent/5 border border-accent/20">
        <div className="flex items-start gap-3">
          <div className="w-8 h-8 rounded-lg bg-accent/15 flex items-center justify-center flex-shrink-0 mt-0.5">
            <RiSparklingLine className="w-4 h-4 text-accent" />
          </div>
          <div className="flex-1 min-w-0">
            <h3 className="font-serif text-xs font-medium text-accent uppercase tracking-wider mb-1.5">{formatKey(key)}</h3>
            {renderMarkdown(value)}
          </div>
        </div>
      </div>
    )
  })

  // Second pass: highlight fields (subject line etc.)
  entries.forEach(([key, value]) => {
    if (!HIGHLIGHT_KEYS.has(key)) return
    if (typeof value !== 'string' || !value.trim()) return
    sections.push(
      <div key={`highlight-${key}`} className="mb-4 p-3 rounded-lg bg-secondary/30 border border-border">
        <span className="text-xs font-sans text-muted-foreground uppercase tracking-wide">{formatKey(key)}</span>
        <p className="text-sm font-sans font-medium text-foreground mt-1">{value}</p>
      </div>
    )
  })

  // Third pass: all remaining fields
  const renderedKeys = new Set([...SUMMARY_KEYS, ...HIGHLIGHT_KEYS])
  entries.forEach(([key, value]) => {
    if (renderedKeys.has(key)) return
    // Skip internal/meta fields
    if (key === 'text' || key === 'message' || key === 'confidence' || key === 'sources' || key === 'response') return

    const label = formatKey(key)
    const icon = getFieldIcon(key)

    // String values
    if (typeof value === 'string') {
      if (!value.trim()) return

      // Long strings or strings with markdown — render as full section
      if (value.length > 120 || hasMarkdownContent(value)) {
        // Special handling for email body fields
        const isEmailBody = key.toLowerCase().includes('body') || key.toLowerCase().includes('email')
        sections.push(
          <div key={key} className="mb-5">
            <div className="flex items-center gap-2 mb-2">
              {icon}
              <h4 className="font-serif text-sm font-medium text-foreground">{label}</h4>
            </div>
            <div className={`pl-6 ${isEmailBody ? 'p-3 rounded-lg bg-secondary/10 border border-border whitespace-pre-wrap' : ''}`}>
              {renderMarkdown(value)}
            </div>
          </div>
        )
      } else {
        // Short strings — render as simple key-value
        sections.push(
          <div key={key} className="mb-3 flex items-start gap-2 pl-6">
            <span className="text-xs font-sans text-muted-foreground min-w-[130px] flex-shrink-0 pt-0.5">{label}:</span>
            <span className="text-sm font-sans text-foreground">{formatInline(value)}</span>
          </div>
        )
      }
      return
    }

    // Number / Boolean
    if (typeof value === 'number' || typeof value === 'boolean') {
      sections.push(
        <div key={key} className="mb-3 flex items-start gap-2 pl-6">
          <span className="text-xs font-sans text-muted-foreground min-w-[130px] flex-shrink-0 pt-0.5">{label}:</span>
          <span className="text-sm font-mono text-foreground">{typeof value === 'boolean' ? (value ? 'Yes' : 'No') : value}</span>
        </div>
      )
      return
    }

    // Arrays
    if (Array.isArray(value) && value.length > 0) {
      sections.push(
        <div key={key} className="mb-5">
          <div className="flex items-center gap-2 mb-2">
            {icon}
            <h4 className="font-serif text-sm font-medium text-foreground">{label}</h4>
            <span className="text-xs font-mono text-muted-foreground">({value.length})</span>
          </div>
          <div className="pl-6">
            {renderValue(value, 0)}
          </div>
        </div>
      )
      return
    }

    // Nested objects
    if (typeof value === 'object' && !Array.isArray(value)) {
      sections.push(
        <div key={key} className="mb-5">
          <div className="flex items-center gap-2 mb-2">
            {icon}
            <h4 className="font-serif text-sm font-medium text-foreground">{label}</h4>
          </div>
          <div className="pl-6">
            {renderValue(value, 0)}
          </div>
        </div>
      )
      return
    }
  })

  // Handle text/message as fallback content at the end
  const textFallback = data.text ?? data.message
  if (typeof textFallback === 'string' && textFallback.trim()) {
    // Only render if we haven't rendered a summary already
    const hasSummary = entries.some(([key]) => SUMMARY_KEYS.has(key) && typeof data[key] === 'string')
    if (!hasSummary) {
      sections.push(
        <div key="text-fallback" className="mb-4">
          {renderMarkdown(textFallback)}
        </div>
      )
    }
  }

  return sections.length > 0 ? <>{sections}</> : null
}

// ── Try to extract meaningful data from agent response string ──
function extractData(raw: string): { parsed: any; isJson: boolean } {
  if (!raw) return { parsed: null, isJson: false }

  // Try direct JSON parse
  let parsed: any = null
  try {
    parsed = JSON.parse(raw)
  } catch {
    parsed = parseLLMJson(raw)
  }

  if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
    // Unwrap nested result/response patterns from agent SDK
    if (parsed.result && typeof parsed.result === 'object' && !Array.isArray(parsed.result)) {
      parsed = parsed.result
    }
    if (parsed.response?.result && typeof parsed.response.result === 'object') {
      parsed = parsed.response.result
    }

    // If the parsed object only has a 'text' field with markdown, treat as plain text
    const keys = Object.keys(parsed).filter(k => parsed[k] != null && parsed[k] !== '')
    if (keys.length === 1 && (keys[0] === 'text' || keys[0] === 'message') && typeof parsed[keys[0]] === 'string') {
      return { parsed: null, isJson: false }
    }

    // If it has a text field that looks like the full response (very long), and no other meaningful fields
    if (keys.length <= 2 && parsed.text && typeof parsed.text === 'string' && parsed.text.length > 200) {
      // Check if there are any other meaningful (non-text, non-message) fields
      const otherKeys = keys.filter(k => k !== 'text' && k !== 'message')
      if (otherKeys.length === 0) {
        return { parsed: null, isJson: false }
      }
    }

    return { parsed, isJson: true }
  }

  return { parsed: null, isJson: false }
}

function tryParseEmailPayload(raw: string): { to: string; subject: string; body: string } | null {
  if (!raw?.trim()) return null
  const trimmed = raw.trim()
  if (trimmed.startsWith('{')) {
    try {
      const p = parseLLMJson(trimmed) as Record<string, unknown>
      if (p && typeof p === 'object') {
        const to = String(p.to ?? p.recipient ?? p.To ?? '')
        const subject = String(p.subject ?? p.subject_line ?? '')
        const body = String(p.body ?? p.email_body ?? p.message ?? '')
        if (to || subject || body) return { to, subject, body }
      }
    } catch {
      /* fall through */
    }
  }
  return null
}

function parseEmailFromText(emailText: string): { to: string; subject: string; body: string } {
  const jsonParsed = tryParseEmailPayload(emailText)
  if (jsonParsed) return jsonParsed
  const subjectMatch = emailText.match(/(?:^|\n)\s*(?:\*\*)?subject(?:\*\*)?[:\s]*(.+?)(?:\n|$)/im)
  const toMatch = emailText.match(/(?:^|\n)\s*(?:\*\*)?to(?:\*\*)?[:\s]*(.+?)(?:\n|$)/im)
  const subject = subjectMatch ? subjectMatch[1].replace(/\*\*/g, '').trim() : ''
  const to = toMatch ? toMatch[1].replace(/\*\*/g, '').trim() : ''
  let emailBody = emailText
    .replace(/(?:^|\n)\s*(?:\*\*)?subject(?:\*\*)?[:\s]*.+?(?:\n|$)/im, '\n')
    .replace(/(?:^|\n)\s*(?:\*\*)?to(?:\*\*)?[:\s]*.+?(?:\n|$)/im, '\n')
    .trim()
  return { to, subject, body: emailBody }
}

function openPrintablePdf(title: string, companyName: string, htmlBody: string) {
  const docTitle = `${title} — ${companyName}`
  const printWindow = window.open('', '_blank')
  if (!printWindow) return
  printWindow.document.write(`
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8" />
      <title>${docTitle.replace(/</g, '')}</title>
      <style>
        @page { margin: 20mm; }
        body { font-family: Georgia, 'Times New Roman', serif; color: #1a1a1a; max-width: 700px; margin: 0 auto; padding: 40px 20px; }
        .header { border-bottom: 2px solid #1a56db; padding-bottom: 16px; margin-bottom: 24px; }
        .header h1 { font-size: 22px; font-weight: 700; color: #1a56db; margin: 0 0 4px; }
        .header p { font-size: 12px; color: #6b7280; margin: 2px 0; }
        .content { font-size: 13px; line-height: 1.7; }
        .footer { border-top: 1px solid #e5e7eb; margin-top: 32px; padding-top: 12px; font-size: 10px; color: #9ca3af; text-align: center; }
        @media print { body { padding: 0; } }
      </style>
    </head>
    <body>
      <div class="header">
        <h1>${docTitle.replace(/</g, '')}</h1>
        <p>${companyName.replace(/</g, '')}</p>
        <p>${new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}</p>
      </div>
      <div class="content">${htmlBody}</div>
      <div class="footer">
        <p>Confidential — for internal use</p>
      </div>
    </body>
    </html>
  `)
  printWindow.document.close()
  setTimeout(() => printWindow.print(), 400)
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

/** Turn agent output into printable HTML — prefers structured sections over raw JSON. */
function printHtmlObjectFields(obj: Record<string, unknown>): string {
  return Object.entries(obj)
    .filter(([, v]) => v != null && v !== '')
    .map(([k, v]) => {
      const label = escapeHtml(formatKey(k))
      if (typeof v === 'string') {
        const inner = hasMarkdownContent(v) || v.length > 60 ? markdownToPrintHtml(v) : escapeHtml(v)
        return `<p style="margin:4px 0;"><strong>${label}:</strong> ${inner}</p>`
      }
      if (typeof v === 'number' || typeof v === 'boolean') {
        return `<p style="margin:4px 0;"><strong>${label}:</strong> ${escapeHtml(String(v))}</p>`
      }
      if (Array.isArray(v)) {
        const lis = v.map(item => {
          if (item != null && typeof item === 'object' && !Array.isArray(item)) {
            return `<li style="margin:8px 0;">${printHtmlObjectFields(item as Record<string, unknown>)}</li>`
          }
          if (typeof item === 'string') return `<li style="margin:4px 0;">${escapeHtml(item)}</li>`
          return `<li style="margin:4px 0;">${escapeHtml(String(item))}</li>`
        }).join('')
        return `<p style="margin:6px 0 2px;"><strong>${label}</strong></p><ul style="margin:4px 0;padding-left:20px;">${lis}</ul>`
      }
      if (typeof v === 'object' && v !== null) {
        return `<p style="margin:6px 0 2px;"><strong>${label}</strong></p><div style="margin-left:12px;border-left:2px solid #e5e7eb;padding-left:10px;">${printHtmlObjectFields(v as Record<string, unknown>)}</div>`
      }
      return ''
    })
    .join('')
}

function contentToPrintHtml(raw: string): string {
  if (!raw?.trim()) return '<p style="margin:8px 0;color:#6b7280;">No content.</p>'
  const { parsed, isJson } = extractData(raw)
  if (isJson && parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
    const parts: string[] = []
    const walk = (obj: Record<string, unknown>, depth: number) => {
      for (const [k, v] of Object.entries(obj)) {
        if (v == null || v === '') continue
        const label = escapeHtml(formatKey(k))
        if (typeof v === 'string') {
          const inner = hasMarkdownContent(v) || v.length > 60 ? markdownToPrintHtml(v) : `<p style="margin:4px 0;">${escapeHtml(v)}</p>`
          parts.push(`<h3 style="font-size:13px;font-weight:600;margin:${depth ? 12 : 16}px 0 6px;color:#111827;">${label}</h3>${inner}`)
        } else if (typeof v === 'number' || typeof v === 'boolean') {
          parts.push(`<p style="margin:4px 0;"><strong>${label}:</strong> ${escapeHtml(String(v))}</p>`)
        } else if (Array.isArray(v)) {
          const lis = v.map(item => {
            if (item != null && typeof item === 'object' && !Array.isArray(item)) {
              return `<li style="margin:10px 0;list-style:disc;">${printHtmlObjectFields(item as Record<string, unknown>)}</li>`
            }
            if (typeof item === 'string') return `<li style="margin:4px 0;">${escapeHtml(item)}</li>`
            return `<li style="margin:4px 0;">${escapeHtml(String(item))}</li>`
          }).join('')
          parts.push(`<h3 style="font-size:13px;font-weight:600;margin:12px 0 6px;">${label}</h3><ul style="margin:4px 0;padding-left:22px;">${lis}</ul>`)
        } else if (typeof v === 'object') {
          parts.push(`<h3 style="font-size:13px;font-weight:600;margin:12px 0 6px;">${label}</h3><div style="margin-left:8px;">${printHtmlObjectFields(v as Record<string, unknown>)}</div>`)
        }
      }
    }
    walk(parsed, 0)
    if (parts.length > 0) return parts.join('')
  }
  let text = raw
  try {
    const q = JSON.parse(raw)
    if (q && typeof q === 'object' && typeof (q as { text?: string }).text === 'string') {
      text = (q as { text: string }).text
    }
  } catch {
    /* use raw */
  }
  return markdownToPrintHtml(text)
}

function markdownToPrintHtml(content: string): string {
  return content
    .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
    .replace(/^### (.*$)/gm, '<h3 style="font-size:14px;font-weight:600;margin:16px 0 8px;">$1</h3>')
    .replace(/^## (.*$)/gm, '<h2 style="font-size:16px;font-weight:700;margin:20px 0 10px;">$1</h2>')
    .replace(/^# (.*$)/gm, '<h1 style="font-size:18px;font-weight:700;margin:24px 0 12px;">$1</h1>')
    .replace(/^- (.*$)/gm, '<li style="margin:4px 0;margin-left:20px;">$1</li>')
    .replace(/^\d+\.\s(.*$)/gm, '<li style="margin:4px 0;margin-left:20px;list-style-type:decimal;">$1</li>')
    .split('\n')
    .map(line => {
      if (line.startsWith('<h') || line.startsWith('<li') || line.startsWith('<strong')) return line
      if (!line.trim()) return '<br/>'
      return `<p style="margin:4px 0;font-size:13px;line-height:1.6;color:#374151;">${line}</p>`
    })
    .join('')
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

  const [emailFields, setEmailFields] = useState({ to: '', subject: '', body: '' })
  const [emailEditing, setEmailEditing] = useState(false)
  const [workflowStepIdx, setWorkflowStepIdx] = useState(0)

  const workflowSteps = useMemo(() => getWorkflowSteps(state.actionType), [state.actionType])

  useEffect(() => {
    if (!state.open || !state.loading) {
      setWorkflowStepIdx(0)
      return
    }
    const id = setInterval(() => {
      setWorkflowStepIdx(i => (i + 1) % Math.max(workflowSteps.length, 1))
    }, 850)
    return () => clearInterval(id)
  }, [state.open, state.loading, workflowSteps.length])

  useEffect(() => {
    if (!state.open) {
      setEmailEditing(false)
      return
    }
    if (state.actionType !== 'draft_email' || !state.result || state.loading) return
    setEmailFields(parseEmailFromText(state.result))
    setEmailEditing(false)
  }, [state.open, state.result, state.loading, state.actionType])

  if (!state.open) return null

  const config = ACTION_CONFIG[state.actionType] ?? {
    title: state.actionType.split('_').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' '),
    icon: <RiSparklingLine className="w-5 h-5" />,
    accentColor: 'text-accent',
    description: 'Prepared from your request and the latest available information',
  }

  // Determine content to render
  let renderedContent: React.ReactNode = null

  if (state.loading) {
    renderedContent = (
      <div className="flex flex-col items-stretch py-6 gap-6 px-1">
        <div className="flex flex-col items-center gap-3">
          <RiLoader4Line className="w-8 h-8 animate-spin text-accent" />
          <div className="text-center">
            <p className="text-sm font-sans font-medium text-foreground">Running agent workflow…</p>
            <p className="text-xs font-sans text-muted-foreground mt-1">{config.title} — {state.companyName}</p>
          </div>
        </div>
        <div className="rounded-lg border border-border bg-secondary/20 p-3 space-y-2">
          <p className="text-[10px] font-sans uppercase tracking-wider text-muted-foreground">Backend pipeline</p>
          <div className="space-y-2">
            {workflowSteps.map((step, i) => {
              const active = i === workflowStepIdx
              return (
                <div
                  key={i}
                  className={`flex gap-2.5 rounded-md px-2 py-1.5 transition-all ${active ? 'bg-accent/10 border border-accent/25' : 'opacity-45 border border-transparent'}`}
                >
                  <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[10px] font-mono font-bold ${active ? 'bg-accent text-accent-foreground' : 'bg-secondary text-muted-foreground'}`}>
                    {i + 1}
                  </span>
                  <div className="min-w-0">
                    <p className="text-xs font-sans font-medium text-foreground">{step.label}</p>
                    <p className="text-[11px] font-sans text-muted-foreground leading-snug">{step.detail}</p>
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      </div>
    )
  } else if (state.result) {
    if (state.actionType === 'draft_email') {
      const { to, subject, body } = emailFields

      renderedContent = (
        <div className="space-y-4">
          {emailEditing ? (
            <div className="space-y-3">
              <div className="space-y-1.5">
                <Label className="text-xs font-sans">To</Label>
                <Input
                  value={to}
                  onChange={(e) => setEmailFields(prev => ({ ...prev, to: e.target.value }))}
                  className="font-sans text-sm"
                  placeholder="Name & email"
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs font-sans">Subject</Label>
                <Input
                  value={subject}
                  onChange={(e) => setEmailFields(prev => ({ ...prev, subject: e.target.value }))}
                  className="font-sans text-sm"
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs font-sans">Body</Label>
                <Textarea
                  value={body}
                  onChange={(e) => setEmailFields(prev => ({ ...prev, body: e.target.value }))}
                  className="font-sans text-sm min-h-[200px]"
                />
              </div>
            </div>
          ) : (
            <>
              <div className="space-y-3 p-4 rounded-lg bg-secondary/20 border border-border">
                <div className="flex flex-col gap-1 sm:flex-row sm:items-baseline sm:gap-3">
                  <span className="text-xs font-sans text-muted-foreground uppercase tracking-wide shrink-0 w-20">To</span>
                  <span className="text-sm font-sans text-foreground break-all">{to || '—'}</span>
                </div>
                <div className="flex flex-col gap-1 sm:flex-row sm:items-baseline sm:gap-3">
                  <span className="text-xs font-sans text-muted-foreground uppercase tracking-wide shrink-0 w-20">Subject</span>
                  <span className="text-sm font-sans font-medium text-foreground break-words">{subject || '—'}</span>
                </div>
              </div>
              <div className="p-4 rounded-lg border border-border bg-card">
                <div className="prose-sm font-sans text-foreground leading-relaxed whitespace-pre-wrap text-sm">
                  {body.split('\n').map((line, i) => {
                    if (!line.trim()) return <br key={i} />
                    if (line.startsWith('Dear ') || line.startsWith('Hi ') || line.startsWith('Hello '))
                      return <p key={i} className="mb-3 text-sm font-sans text-foreground">{line}</p>
                    if (line.match(/^(Kind regards|Best regards|Regards|Sincerely|Yours)/i))
                      return <p key={i} className="mt-4 mb-1 text-sm font-sans text-foreground">{line}</p>
                    return <p key={i} className="mb-1 text-sm font-sans text-muted-foreground leading-relaxed">{formatInline(line)}</p>
                  })}
                </div>
              </div>
            </>
          )}
        </div>
      )
    } else {
      const { parsed, isJson } = extractData(state.result)

      if (isJson && parsed) {
        const structured = renderStructuredContent(parsed)
        renderedContent = structured ?? renderMarkdown(state.result)
      } else {
        const plainText = state.result
        let displayText = plainText
        try {
          const quick = JSON.parse(plainText)
          if (quick && typeof quick === 'object') {
            displayText = quick.text ?? quick.message ?? quick.answer ?? plainText
          }
        } catch {
          // Not JSON, use as-is
        }
        renderedContent = renderMarkdown(displayText)
      }
    }
  }

  return (
    <div
      ref={backdropRef}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6"
      onClick={(e) => { if (e.target === backdropRef.current) onClose() }}
    >
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" />
      <div className="relative w-full max-w-2xl max-h-[85vh] bg-card border border-border rounded-xl shadow-2xl flex flex-col animate-in fade-in zoom-in-95 duration-200">
        <div className="flex items-center justify-between px-5 py-4 border-b border-border flex-shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className={`w-9 h-9 rounded-lg bg-secondary/50 flex items-center justify-center flex-shrink-0 ${config.accentColor}`}>
              {config.icon}
            </div>
            <div className="min-w-0">
              <h2 className="font-serif text-sm font-medium text-foreground truncate">{config.title}</h2>
              <p className="text-xs font-sans text-muted-foreground truncate">{state.companyName}</p>
              {config.description && (
                <p className="text-xs font-sans text-muted-foreground mt-1.5">{config.description}</p>
              )}
              <p className="text-[10px] font-sans text-muted-foreground mt-2">Reflects the latest information available for this request.</p>
            </div>
          </div>
          <div className="flex items-center gap-1.5 flex-shrink-0">
            <button
              onClick={onClose}
              className="w-8 h-8 rounded-lg flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-secondary/50 transition-colors"
            >
              <RiCloseLine className="w-5 h-5" />
            </button>
          </div>
        </div>

        {state.actionType === 'prepare_pitch' && !state.loading && state.result && (
          <div className="flex flex-col gap-2 px-5 py-3 border-b border-border bg-emerald-500/[0.06] dark:bg-emerald-950/30 sm:flex-row sm:items-center sm:justify-between">
            <span className="text-xs font-sans text-muted-foreground">Print or save as PDF from the dialog that opens.</span>
            <button
              type="button"
              onClick={() => {
                openPrintablePdf('Client pitch briefing', state.companyName, contentToPrintHtml(state.result ?? ''))
              }}
              className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg text-sm font-sans font-semibold bg-emerald-600 text-white hover:bg-emerald-700 dark:bg-emerald-600 dark:hover:bg-emerald-500 transition-colors shadow-sm"
            >
              <RiDownloadLine className="w-4 h-4" />
              Export to PDF
            </button>
          </div>
        )}

        <div className="flex-1 overflow-y-auto px-5 py-4">
          {renderedContent}
        </div>
        {!state.loading && (
          <div className="flex flex-col gap-3 px-5 py-3 border-t border-border flex-shrink-0 sm:flex-row sm:items-center sm:justify-between">
            <span className="text-[10px] font-sans text-muted-foreground">Prepared for your review</span>
            <div className="flex flex-wrap items-center gap-2 justify-end">
              {state.actionType === 'draft_email' && state.result && (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      if (emailEditing) {
                        setEmailEditing(false)
                      } else {
                        setEmailEditing(true)
                      }
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-sans font-medium bg-secondary hover:bg-secondary/80 text-foreground transition-colors border border-border"
                  >
                    <RiEditLine className="w-3.5 h-3.5" />
                    {emailEditing ? 'Done editing' : 'Edit'}
                  </button>
                  <div className="flex flex-col items-end gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        const { to, subject, body } = emailFields
                        const sub = subject || `Regarding ${state.companyName}`
                        const trimmed = (to || '').trim()
                        const addr = trimmed.includes('<')
                          ? (trimmed.match(/<([^>]+)>/)?.[1] ?? trimmed).trim()
                          : trimmed
                        const safeAddr = addr || ''
                        if (typeof window !== 'undefined') {
                          const href = safeAddr
                            ? `mailto:${safeAddr}?subject=${encodeURIComponent(sub)}&body=${encodeURIComponent(body)}`
                            : `mailto:?subject=${encodeURIComponent(sub)}&body=${encodeURIComponent(body)}`
                          window.location.href = href
                        }
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-sans font-medium bg-accent text-accent-foreground hover:bg-accent/90 transition-colors"
                    >
                      <RiMailSendLine className="w-3.5 h-3.5" />
                      Send
                    </button>
                    <span className="text-[9px] font-sans text-muted-foreground max-w-[14rem] text-right">Opens your email app with To, subject, and body filled in</span>
                  </div>
                </>
              )}
              {(state.actionType === 'generate_report' || state.actionType === 'risk_report' || state.actionType === 'prepare_report') && state.result && (
                <button
                  type="button"
                  onClick={() => {
                    const titles: Record<string, string> = {
                      generate_report: 'Opportunity memo',
                      risk_report: 'Risk analysis',
                      prepare_report: 'Prospect report',
                    }
                    openPrintablePdf(titles[state.actionType] || 'Report', state.companyName, contentToPrintHtml(state.result ?? ''))
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-sans font-medium bg-accent text-accent-foreground hover:bg-accent/90 transition-colors"
                >
                  <RiDownloadLine className="w-3.5 h-3.5" />
                  Export to PDF
                </button>
              )}
              <button
                type="button"
                onClick={() => void safeCopyToClipboard(state.result ?? '')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-sans font-medium bg-secondary hover:bg-secondary/80 text-foreground transition-colors border border-border"
              >
                <RiFileCopyLine className="w-3.5 h-3.5" />
                Copy
              </button>
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-1.5 rounded-lg text-xs font-sans font-medium bg-secondary hover:bg-secondary/80 text-foreground transition-colors border border-border"
              >
                Close
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
