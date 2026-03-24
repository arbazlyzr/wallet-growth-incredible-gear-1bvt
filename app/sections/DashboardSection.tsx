'use client'

import React, { useState, useMemo } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { HoverCard, HoverCardContent, HoverCardTrigger } from '@/components/ui/hover-card'
import { callAIAgent } from '@/lib/aiAgent'
import AgentResultModal, { type AgentModalState, INITIAL_MODAL_STATE } from './AgentResultModal'
import type { PortfolioCompany } from '../page'
import {
  RiAlertLine, RiBarChartBoxLine, RiBriefcaseLine, RiGroupLine,
  RiPulseLine, RiStarLine, RiArrowRightSLine, RiShieldCheckLine,
  RiLineChartLine, RiStackLine,
  RiPercentLine,
  RiFlashlightFill, RiNewspaperLine,
  RiMailSendLine, RiFileTextLine, RiHeartPulseLine,
  RiErrorWarningLine,
  RiBuilding2Line,
  RiInformationLine,
  RiExternalLinkLine
} from 'react-icons/ri'

/** Client360 Chat (gpt-4.1) — optimised for fast, short pitch drafts */
const PITCH_AGENT_ID = '69b869c10472dd578e2f929a'
/** Portfolio analyst (KB) — structured email & memo without slow web round-trips */
const PORTFOLIO_AGENT_ID = '69b8695e07a69b5a224179e0'

const DASHBOARD_WEB_ACTIONS = new Set(['prepare_pitch', 'draft_email', 'generate_report'])

function buildPitchPrompt(companyName: string, portfolioContext: string): string {
  const ctx = portfolioContext.trim()
  return `Relationship manager pitch for **${companyName}** (UK corporate banking).

Use this portfolio context (and your knowledge where it helps); stay factual to the context:
${ctx}

Return **Markdown only** (no preamble):
## Snapshot
## Why this matters now
## Talking points (3 bullets)
## Suggested products to lead with
## One clear next step

Rules: first person ("I would…"); **maximum 200 words**; tight and demo-ready; no mention of AI, chatbots, or software.`
}

function buildEmailPrompt(companyName: string, portfolioContext: string): string {
  const ctx = portfolioContext.trim()
  return `Draft an outreach email for **${companyName}**.

Portfolio / opportunity context (must inform tone and ask):
${ctx}

Return **only** one valid JSON object (no markdown fences, no backticks) with exactly:
{"to":"Full Name <realistic-email@company-domain>","subject":"...","body":"..."}

- "to": primary treasury or CFO-style contact with plausible address for this issuer.
- "body": full email with greeting, 2–3 short paragraphs, one call to action (meeting), sign-off **Sarah Chen, Director, Energy & Natural Resources**.

No AI or automation disclaimers.`
}

function buildReportPrompt(companyName: string, portfolioContext: string): string {
  const ctx = portfolioContext.trim()
  return `Internal opportunity memo: **${companyName}**.

Source context:
${ctx}

Output **Markdown** with:
# Executive summary
# Relationship snapshot
# Opportunity
# Key risks
# Recommended actions (bulleted, with rough timing)

**Maximum 380 words.** Professional UK corporate banking tone. No AI or system references.`
}

interface DashboardSectionProps {
  dashboardData: any
  loading: boolean
  onCompanyClick: (company: any) => void
  portfolioCompanies: PortfolioCompany[]
  sectorData: { sector: string; count: number; wallet: number; revenue: number; market_cap: number; percentage: number }[]
  totalWallet: number
  totalCrossSellGap: number
  avgBankShare: number
  topOpportunities: PortfolioCompany[]
  riskCompanies: PortfolioCompany[]
  signalTypes: Record<string, number>
  ratingDist: Record<string, number>
  strategicDist: Record<string, number>
  activeClients?: PortfolioCompany[]
  prospectClients?: PortfolioCompany[]
  totalExposure?: number
}

// ── Sector color mapping ──────────────────────────
function getSectorColor(sector: string): string {
  const colors: Record<string, string> = {
    'Energy': 'bg-amber-500 dark:bg-amber-600',
    'Consumer': 'bg-blue-500 dark:bg-blue-600',
    'Technology': 'bg-violet-500 dark:bg-violet-600',
    'Financial Services': 'bg-emerald-500 dark:bg-emerald-600',
    'Healthcare': 'bg-rose-500 dark:bg-rose-600',
    'Industrials': 'bg-orange-500 dark:bg-orange-600',
    'Mining': 'bg-stone-500 dark:bg-stone-600',
    'Real Estate': 'bg-teal-500 dark:bg-teal-600',
    'Utilities': 'bg-cyan-500 dark:bg-cyan-600',
    'Retail': 'bg-pink-500 dark:bg-pink-600',
  }
  return colors[sector] || 'bg-accent'
}

function getSectorTextColor(sector: string): string {
  const colors: Record<string, string> = {
    'Energy': 'text-amber-600 dark:text-amber-400',
    'Consumer': 'text-blue-600 dark:text-blue-400',
    'Technology': 'text-violet-600 dark:text-violet-400',
    'Financial Services': 'text-emerald-600 dark:text-emerald-400',
    'Healthcare': 'text-rose-600 dark:text-rose-400',
    'Industrials': 'text-orange-600 dark:text-orange-400',
    'Mining': 'text-stone-600 dark:text-stone-400',
    'Real Estate': 'text-teal-600 dark:text-teal-400',
    'Utilities': 'text-cyan-600 dark:text-cyan-400',
    'Retail': 'text-pink-600 dark:text-pink-400',
  }
  return colors[sector] || 'text-accent'
}

function getSignalTypeStyle(type: string): string {
  const t = (type ?? '').toLowerCase()
  if (t === 'critical') return 'bg-red-100 text-red-700 border border-red-200 dark:bg-red-900/30 dark:text-red-400 dark:border-red-800'
  if (t === 'watch') return 'bg-amber-100 text-amber-700 border border-amber-200 dark:bg-amber-900/30 dark:text-amber-400 dark:border-amber-800'
  if (t === 'opportunity') return 'bg-emerald-100 text-emerald-700 border border-emerald-200 dark:bg-emerald-900/30 dark:text-emerald-400 dark:border-emerald-800'
  if (t === 'active') return 'bg-blue-100 text-blue-700 border border-blue-200 dark:bg-blue-900/30 dark:text-blue-400 dark:border-blue-800'
  return 'bg-stone-100 text-stone-700 border border-stone-200 dark:bg-stone-900/30 dark:text-stone-400 dark:border-stone-800'
}

// ── Hex colors for SVG pie chart ──
function getSectorHexColor(sector: string): string {
  const colors: Record<string, string> = {
    'Energy': '#f59e0b',
    'Consumer': '#3b82f6',
    'Technology': '#8b5cf6',
    'Financial Services': '#10b981',
    'Healthcare': '#f43f5e',
    'Industrials': '#f97316',
    'Mining': '#78716c',
    'Real Estate': '#14b8a6',
    'Utilities': '#06b6d4',
    'Retail': '#ec4899',
  }
  return colors[sector] || '#6366f1'
}

function formatRmBullet(text: string): React.ReactNode {
  const parts = text.split(/\*\*(.*?)\*\*/g)
  if (parts.length === 1) return text
  return parts.map((part, i) =>
    i % 2 === 1 ? <strong key={i} className="text-foreground font-semibold">{part}</strong> : <span key={i}>{part}</span>
  )
}

/** Short first-person bullets for RMs (suggested next step column). */
function getRmActionBullets(opp: {
  company: string; sector: string; rationale: string; gap: number;
  bankShare: number; wallet: number; signalType: string; confidence?: number; title: string
}): string[] {
  const st = (opp.signalType ?? '').toLowerCase()
  const hasLargeGap = opp.gap > 5
  const hasLowShare = opp.bankShare < 25
  const hasHighConfidence = (opp.confidence ?? 0) >= 70
  const rationale = (opp.rationale || 'Strong fit with their stated banking needs.').replace(/\s*\.\.\.\s*$/g, '').trim()
  const oneLineCtx = rationale.length > 120 ? `${rationale.slice(0, 117)}…` : rationale

  const bullets: string[] = []
  bullets.push(`I'm treating **${opp.title}** as my lead angle (${oneLineCtx}).`)
  if (st === 'critical' || st === 'watch') {
    bullets.push(`I'll open with risk and liquidity—I want clarity on covenants and their plan before I propose new structures.`)
    bullets.push(`I'll pull credit into a short huddle so we speak with one voice on the next client touchpoint.`)
  } else if (hasLowShare && hasLargeGap) {
    bullets.push(`I'm only at **${opp.bankShare}%** of a ~£${opp.wallet}M wallet—I'll frame this as a win-back, not a routine check-in.`)
    bullets.push(`I'll propose a treasury working session and come with **three** named products to compare (with owners on our side).`)
  } else if (hasHighConfidence) {
    bullets.push(`I'm moving this to my **near-term** call list and I'll brief product before I offer dates.`)
  } else if (hasLargeGap) {
    bullets.push(`I'll target the **£${opp.gap}M** gap explicitly and ask for a 30-day diagnostic + solution design cadence.`)
  } else if (hasLowShare) {
    bullets.push(`I'll reset with a simple partnership agenda and one flagship mandate I want to win this quarter.`)
  } else {
    bullets.push(`I'll book a short discovery slot, then follow with a focused term-sheet conversation inside two weeks.`)
  }
  bullets.push(`My next move: **confirm the right C-level or treasurer contact** and **send a tight meeting ask** referencing this opportunity.`)
  return bullets.slice(0, 5)
}

// ── Info hint (Radix portal — avoids clipping in scroll/overflow layouts) ──
function InfoTooltip({ text }: { text: string }) {
  return (
    <Tooltip delayDuration={200}>
      <TooltipTrigger asChild>
        <button
          type="button"
          aria-label="More information"
          className="inline-flex items-center justify-center min-h-[22px] min-w-[22px] shrink-0 rounded-full border border-muted-foreground/40 text-[11px] font-serif font-semibold leading-none text-muted-foreground transition-colors hover:border-accent hover:text-accent"
        >
          i
        </button>
      </TooltipTrigger>
      <TooltipContent side="top" align="center" className="max-w-[min(20rem,calc(100vw-2rem))] text-xs leading-relaxed">
        {text}
      </TooltipContent>
    </Tooltip>
  )
}

function findPortfolioCompanyByName(name: string | undefined, list: PortfolioCompany[] | undefined): PortfolioCompany | undefined {
  if (!name || !Array.isArray(list)) return undefined
  const n = name.toLowerCase()
  return list.find(c => (c?.name ?? '').toLowerCase() === n)
}

function resolveIntelligenceArticleUrl(
  item: { headline: string; source?: string; company?: string; url?: string },
  portfolioCompanies: PortfolioCompany[]
): string {
  const u = item.url?.trim()
  if (u && /^https?:\/\//i.test(u)) return u
  const co = findPortfolioCompanyByName(item.company, portfolioCompanies)
  const name = item.company ?? co?.name ?? ''
  const q = encodeURIComponent(`${name} ${item.headline}`.trim())
  const src = (item.source ?? '').toLowerCase()
  if (src.includes('google news')) return `https://news.google.com/search?q=${encodeURIComponent(`${name} stock UK`)}&hl=en-GB&gl=GB`
  if (src.includes('reuters')) return `https://www.reuters.com/site-search/?query=${encodeURIComponent(name)}`
  if (src.includes('bloomberg')) return `https://www.bloomberg.com/search?query=${encodeURIComponent(name)}`
  if (src.includes('financial times') || src.includes('ft ')) return `https://www.ft.com/search?q=${encodeURIComponent(name)}`
  if (src.includes('lse') || src.includes('regulatory')) {
    const t = (co?.ticker ?? '').replace(/\.L$/i, '')
    if (t) return `https://www.londonstockexchange.com/stock/${t}/`
  }
  if (src.includes('city a.m')) return `https://www.cityam.com/?s=${encodeURIComponent(name)}`
  if (src.includes('cnbc')) return `https://www.cnbc.com/search/?query=${encodeURIComponent(name)}`
  if (src.includes('marketwatch')) return `https://www.marketwatch.com/search?q=${encodeURIComponent(name)}`
  if (co?.ticker) return `https://finance.yahoo.com/quote/${encodeURIComponent(co.ticker)}`
  if (co?.website && /^https?:\/\//i.test(co.website)) return co.website
  return `https://news.google.com/search?q=${q}&hl=en-GB&gl=GB`
}

// ── Sector Distribution (SVG donut — angles match wallet / Σ wallet exactly) ──
function SectorPieChart({ data, totalWalletValue: _totalWalletValue, portfolioCompanies }: { data: { sector: string; count: number; wallet: number; percentage: number }[]; totalWalletValue: number; portfolioCompanies?: PortfolioCompany[] }) {
  const gradId = React.useId().replace(/:/g, '')
  const [hoveredIndex, setHoveredIndex] = React.useState<number | null>(null)
  const [expandedSector, setExpandedSector] = React.useState<string | null>(null)
  const [tip, setTip] = React.useState<{ sector: string; wallet: number; pct: number; count: number } | null>(null)

  if (data.length === 0) return <p className="text-sm text-muted-foreground font-sans">No sector data available.</p>

  const total = data.reduce((sum, s) => sum + s.wallet, 0)
  if (total === 0) return <p className="text-sm text-muted-foreground font-sans">No wallet data available.</p>

  const getCompaniesInSector = (sector: string) => {
    if (!Array.isArray(portfolioCompanies)) return []
    return portfolioCompanies
      .filter(c => (c?.sector ?? '') === sector)
      .map(c => ({ name: c?.name ?? '', wallet: c?.wallet_estimate_gbp_m ?? 0, bankShare: c?.bank_share_est_pct ?? 0, gap: c?.cross_sell_gap_gbp_m ?? 0 }))
      .sort((a, b) => b.wallet - a.wallet)
  }

  const maxWallet = data.length > 0 ? Math.max(...data.map(s => s.wallet)) : 1
  const cx = 88
  const cy = 88
  const outerRadius = 76
  const innerRadius = 48

  let cumulativeAngle = -90
  const arcs = data.map((s, i) => {
    const sliceAngle = (s.wallet / total) * 360
    const startAngle = cumulativeAngle
    const endAngle = cumulativeAngle + sliceAngle
    cumulativeAngle = endAngle

    const startRad = (startAngle * Math.PI) / 180
    const endRad = (endAngle * Math.PI) / 180

    const x1Outer = cx + outerRadius * Math.cos(startRad)
    const y1Outer = cy + outerRadius * Math.sin(startRad)
    const x2Outer = cx + outerRadius * Math.cos(endRad)
    const y2Outer = cy + outerRadius * Math.sin(endRad)
    const x1Inner = cx + innerRadius * Math.cos(endRad)
    const y1Inner = cy + innerRadius * Math.sin(endRad)
    const x2Inner = cx + innerRadius * Math.cos(startRad)
    const y2Inner = cy + innerRadius * Math.sin(startRad)

    const largeArc = sliceAngle > 180 ? 1 : 0
    const pathD = [
      `M ${x1Outer} ${y1Outer}`,
      `A ${outerRadius} ${outerRadius} 0 ${largeArc} 1 ${x2Outer} ${y2Outer}`,
      `L ${x1Inner} ${y1Inner}`,
      `A ${innerRadius} ${innerRadius} 0 ${largeArc} 0 ${x2Inner} ${y2Inner}`,
      'Z',
    ].join(' ')

    const midAngle = (startAngle + endAngle) / 2
    const midRad = (midAngle * Math.PI) / 180
    const explodeX = 2.5 * Math.cos(midRad)
    const explodeY = 2.5 * Math.sin(midRad)
    const pctComputed = Math.round((s.wallet / total) * 1000) / 10

    return {
      pathD,
      sector: s.sector,
      percentage: pctComputed,
      wallet: s.wallet,
      count: s.count,
      index: i,
      explodeX,
      explodeY,
    }
  })

  const centerM = Math.round(total * 10) / 10

  return (
    <div className="space-y-2">
      <p className="text-[10px] font-sans text-muted-foreground leading-snug">
        Share of wallet by sector (chart and % column both use sector wallet ÷ sum of sectors shown). Hover a slice or row for detail; click to drill into clients.
      </p>
      <div className="flex flex-col sm:flex-row items-start gap-4 sm:gap-5">
        <div className="relative flex-shrink-0 mx-auto sm:mx-0">
          {tip && (
            <div className="pointer-events-none absolute left-1/2 top-0 z-[10000] w-max max-w-[16rem] -translate-x-1/2 -translate-y-full rounded-lg border border-border bg-popover px-2.5 py-2 text-left shadow-xl">
              <p className="text-xs font-sans font-semibold text-foreground">{tip.sector}</p>
              <p className="text-[11px] font-sans tabular-nums text-muted-foreground">{`\u00A3${tip.wallet}M · ${tip.pct}% of chart · ${tip.count} clients`}</p>
            </div>
          )}
          <svg
            viewBox="0 0 176 176"
            width={176}
            height={176}
            className="overflow-visible drop-shadow-md"
            onMouseLeave={() => { setHoveredIndex(null); setTip(null) }}
          >
            <defs>
              {data.map((s, i) => {
                const c = getSectorHexColor(s.sector)
                return (
                  <linearGradient key={i} id={`${gradId}-g${i}`} x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor={c} stopOpacity={1} />
                    <stop offset="100%" stopColor={c} stopOpacity={0.72} />
                  </linearGradient>
                )
              })}
            </defs>
            {arcs.map((arc) => (
              <path
                key={arc.index}
                d={arc.pathD}
                fill={`url(#${gradId}-g${arc.index})`}
                stroke="hsl(var(--card))"
                strokeWidth={2}
                className="cursor-pointer transition-all duration-200"
                style={{
                  filter: hoveredIndex === arc.index ? 'brightness(1.06) drop-shadow(0 2px 8px rgb(0 0 0 / 0.15))' : undefined,
                  opacity: hoveredIndex === null ? 0.95 : hoveredIndex === arc.index ? 1 : 0.35,
                }}
                transform={hoveredIndex === arc.index ? `translate(${arc.explodeX}, ${arc.explodeY})` : ''}
                onMouseEnter={() => {
                  setHoveredIndex(arc.index)
                  setTip({ sector: arc.sector, wallet: arc.wallet, pct: arc.percentage, count: arc.count })
                }}
                onClick={() => setExpandedSector(expandedSector === arc.sector ? null : arc.sector)}
              />
            ))}
            <text x={cx} y={cy - 4} textAnchor="middle" className="fill-foreground font-sans text-sm font-bold tabular-nums">{`\u00A3${centerM}M`}</text>
            <text x={cx} y={cy + 12} textAnchor="middle" className="fill-muted-foreground font-sans text-[7px] uppercase tracking-wider">Σ sectors</text>
          </svg>
        </div>

        <div className="flex-1 min-w-0 w-full">
          <div className="grid grid-cols-[1fr_32px_40px_48px] gap-1.5 px-1 pb-1.5 mb-1 border-b border-border/50">
            <span className="text-[9px] font-sans font-medium text-muted-foreground uppercase tracking-wider">Sector</span>
            <span className="text-[9px] font-sans font-medium text-muted-foreground uppercase tracking-wider text-right">#</span>
            <span className="text-[9px] font-sans font-medium text-muted-foreground uppercase tracking-wider text-right">%</span>
            <span className="text-[9px] font-sans font-medium text-muted-foreground uppercase tracking-wider text-right">Wallet</span>
          </div>
          {data.map((s, i) => {
            const pctRow = arcs[i]?.percentage ?? Math.round((s.wallet / total) * 1000) / 10
            const isHovered = hoveredIndex === i
            const isExpanded = expandedSector === s.sector
            const barWidth = maxWallet > 0 ? (s.wallet / maxWallet) * 100 : 0
            return (
              <div
                key={i}
                className={`grid grid-cols-[1fr_32px_40px_48px] gap-1.5 items-center px-1 py-1 rounded-md cursor-pointer transition-all duration-150 ${isHovered || isExpanded ? 'bg-secondary/50' : 'hover:bg-secondary/20'}`}
                onMouseEnter={() => {
                  setHoveredIndex(i)
                  setTip({ sector: s.sector, wallet: s.wallet, pct: pctRow, count: s.count })
                }}
                onMouseLeave={() => setTip(null)}
                onClick={() => setExpandedSector(isExpanded ? null : s.sector)}
              >
                <div className="flex items-center gap-1.5 min-w-0">
                  <div
                    className="w-2 h-2 rounded-sm flex-shrink-0"
                    style={{ backgroundColor: getSectorHexColor(s.sector) }}
                  />
                  <div className="flex-1 min-w-0 relative">
                    <span className={`text-[11px] font-sans truncate block relative z-10 ${isHovered ? 'text-foreground font-medium' : 'text-foreground'}`}>{s.sector}</span>
                    <div
                      className="absolute inset-y-0 left-0 rounded-sm transition-all duration-300"
                      style={{ width: `${barWidth}%`, backgroundColor: getSectorHexColor(s.sector), opacity: isHovered || isExpanded ? 0.14 : 0.07 }}
                    />
                  </div>
                </div>
                <span className="text-[10px] font-sans tabular-nums text-muted-foreground text-right">{s.count}</span>
                <span className={`text-[10px] font-sans tabular-nums font-medium text-right ${getSectorTextColor(s.sector)}`}>{pctRow}%</span>
                <span className="text-[10px] font-sans tabular-nums text-foreground text-right">{`\u00A3${s.wallet}M`}</span>
              </div>
            )
          })}
        </div>
      </div>

      {/* Expanded Sector Drill-Down */}
      {expandedSector && (() => {
        const sectorCompanies = getCompaniesInSector(expandedSector)
        if (sectorCompanies.length === 0) return null
        const maxSectorWallet = sectorCompanies.length > 0 ? sectorCompanies[0].wallet : 1
        const sectorTotal = sectorCompanies.reduce((s, c) => s + c.wallet, 0)
        return (
          <div className="p-2.5 rounded-lg border border-border/60 bg-secondary/5">
            <div className="flex items-center justify-between mb-1.5">
              <div className="flex items-center gap-1.5">
                <div className="w-2 h-2 rounded-sm" style={{ backgroundColor: getSectorHexColor(expandedSector) }} />
                <span className="text-[11px] font-sans font-medium text-foreground">{expandedSector}</span>
                <span className="text-[9px] font-sans tabular-nums text-muted-foreground">{sectorCompanies.length} companies</span>
                <span className="text-[9px] font-sans tabular-nums text-muted-foreground">{`\u00A3${sectorTotal.toFixed(1)}M`}</span>
              </div>
              <button onClick={() => setExpandedSector(null)} className="text-[9px] font-sans text-muted-foreground hover:text-foreground transition-colors px-1.5 py-0.5 rounded hover:bg-secondary/30">Close</button>
            </div>
            {/* Column headers */}
            <div className="grid grid-cols-[1fr_auto_48px_40px] gap-2 px-0.5 mb-1">
              <span className="text-[8px] font-sans text-muted-foreground uppercase tracking-wider">Company</span>
              <span className="text-[8px] font-sans text-muted-foreground uppercase tracking-wider w-[80px]" />
              <span className="text-[8px] font-sans text-muted-foreground uppercase tracking-wider text-right">Wallet</span>
              <span className="text-[8px] font-sans text-muted-foreground uppercase tracking-wider text-right">Share</span>
            </div>
            <div className="space-y-[2px]">
              {sectorCompanies.map((comp, ci) => {
                const barPct = maxSectorWallet > 0 ? (comp.wallet / maxSectorWallet) * 100 : 0
                return (
                  <div key={ci} className="grid grid-cols-[1fr_auto_48px_40px] gap-2 items-center px-0.5 py-[2px] rounded hover:bg-secondary/20 transition-colors">
                    <span className="text-[11px] font-sans text-foreground truncate">{comp.name}</span>
                    <div className="w-[80px] h-[5px] bg-secondary/30 rounded-full overflow-hidden flex-shrink-0">
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{ width: `${barPct}%`, backgroundColor: getSectorHexColor(expandedSector), opacity: 0.65 }}
                      />
                    </div>
                    <span className="text-[10px] font-sans tabular-nums text-foreground text-right">{`\u00A3${comp.wallet}M`}</span>
                    <span className="text-[10px] font-sans tabular-nums text-muted-foreground text-right">{comp.bankShare}%</span>
                  </div>
                )
              })}
            </div>
          </div>
        )
      })()}
    </div>
  )
}

// ── Skeleton loading state ──────────────────────────
function SkeletonDashboard() {
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-3">
        <Card className="bg-card border-border">
          <CardContent className="p-4">
            <Skeleton className="h-3 w-24 mb-3" />
            {Array.from({ length: 3 }).map((_, i) => (
              <Skeleton key={i} className="h-12 w-full mb-2" />
            ))}
          </CardContent>
        </Card>
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-5 gap-3">
        {Array.from({ length: 5 }).map((_, i) => (
          <Card key={i} className="bg-card border-border">
            <CardContent className="p-4">
              <Skeleton className="h-3 w-20 mb-3" />
              <Skeleton className="h-7 w-16 mb-1" />
              <Skeleton className="h-3 w-12" />
            </CardContent>
          </Card>
        ))}
      </div>
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        {Array.from({ length: 2 }).map((_, i) => (
          <Card key={i} className="bg-card border-border">
            <CardContent className="p-6">
              <Skeleton className="h-5 w-40 mb-4" />
              {Array.from({ length: 4 }).map((_, j) => (
                <Skeleton key={j} className="h-16 w-full mb-3" />
              ))}
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  )
}

// ── Portfolio Health Score (Composite Model Dashboard) ──────────────────────────
function PortfolioHealthScore({ companies, riskCompanies }: { companies: PortfolioCompany[]; riskCompanies: PortfolioCompany[] }) {
  const ringGlowId = React.useId().replace(/:/g, '')
  const radarFillId = React.useId().replace(/:/g, '')
  const [hoveredMetric, setHoveredMetric] = useState<number | null>(null)
  const [expandedMetric, setExpandedMetric] = useState<number | null>(null)

  if (!Array.isArray(companies) || companies.length === 0) {
    return <p className="text-sm text-muted-foreground font-sans">No portfolio data available.</p>
  }

  const total = companies.length
  const criticalCount = companies.filter(c => (c?.signal_type ?? '').toLowerCase() === 'critical').length
  const watchCount = companies.filter(c => (c?.signal_type ?? '').toLowerCase() === 'watch').length
  const negOutlookCount = companies.filter(c => (c?.rating_outlook ?? '').toLowerCase() === 'negative').length
  const highLeverageCount = companies.filter(c => (c?.leverage_ratio ?? 0) > 3.0).length
  const opportunityCount = companies.filter(c => (c?.signal_type ?? '').toLowerCase() === 'opportunity').length
  const activeCount = companies.filter(c => (c?.signal_type ?? '').toLowerCase() === 'active').length

  const creditScore = Math.max(0, Math.min(100, 90 - criticalCount * 20 - watchCount * 10 - negOutlookCount * 12))
  const leverageScore = Math.max(0, Math.min(100, 95 - highLeverageCount * 15))
  const growthScore = Math.max(0, Math.min(100, 50 + opportunityCount * 6 + activeCount * 4))
  const diversificationScore = Math.max(0, Math.min(100, (() => {
    const sectors = new Set(companies.map(c => c?.sector ?? ''))
    return Math.min(sectors.size * 12, 100)
  })()))

  let score = Math.round(creditScore * 0.35 + leverageScore * 0.2 + growthScore * 0.25 + diversificationScore * 0.2)
  score = Math.max(0, Math.min(100, score))

  let label = 'Healthy'
  let labelColor = 'text-emerald-600 dark:text-emerald-400'
  let labelBg = 'bg-emerald-500/10 border-emerald-500/20'
  let ringColor = '#10b981'
  if (score < 45) {
    label = 'At Risk'; labelColor = 'text-red-600 dark:text-red-400'
    labelBg = 'bg-red-500/10 border-red-500/20'; ringColor = '#ef4444'
  } else if (score < 70) {
    label = 'Moderate'; labelColor = 'text-amber-600 dark:text-amber-400'
    labelBg = 'bg-amber-500/10 border-amber-500/20'; ringColor = '#f59e0b'
  } else if (score < 80) {
    label = 'Good'; labelColor = 'text-blue-600 dark:text-blue-400'
    labelBg = 'bg-blue-500/10 border-blue-500/20'; ringColor = '#3b82f6'
  }

  // SVG arc helpers
  function polarToCartesian(centerX: number, centerY: number, radius: number, angleDeg: number) {
    const angleRad = (angleDeg * Math.PI) / 180
    return { x: centerX + radius * Math.cos(angleRad), y: centerY + radius * Math.sin(angleRad) }
  }
  function describeArc(centerX: number, centerY: number, radius: number, startDeg: number, endDeg: number) {
    const s = polarToCartesian(centerX, centerY, radius, endDeg - 90)
    const e = polarToCartesian(centerX, centerY, radius, startDeg - 90)
    const large = endDeg - startDeg > 180 ? 1 : 0
    return `M ${s.x} ${s.y} A ${radius} ${radius} 0 ${large} 0 ${e.x} ${e.y}`
  }

  const subMetrics = [
    {
      label: 'Credit Quality', score: creditScore, weight: 35,
      color: creditScore >= 70 ? '#10b981' : creditScore >= 50 ? '#f59e0b' : '#ef4444',
      icon: <RiShieldCheckLine className="w-4 h-4" />,
      insight: criticalCount > 0 ? `${criticalCount} critical, ${negOutlookCount} neg outlook` : negOutlookCount > 0 ? `${negOutlookCount} negative outlook${negOutlookCount > 1 ? 's' : ''}` : 'All ratings stable',
      explainer: `Shows how strong credit profiles look across your ${total} covered names. We use displayed ratings, outlooks (stable / negative / positive), and your internal watch flags. More critical or negative-outlook names lower this score.`,
      methodology: `Built from ratings and outlooks on file, plus internal signals: each critical name deducts more than a watchlist name; negative rating outlooks also weigh down the score.`,
      details: companies.filter(c => (c?.signal_type ?? '').toLowerCase() === 'critical' || (c?.rating_outlook ?? '').toLowerCase() === 'negative').map(c => c?.name ?? '').filter(Boolean),
    },
    {
      label: 'Leverage Health', score: leverageScore, weight: 20,
      color: leverageScore >= 70 ? '#10b981' : leverageScore >= 50 ? '#f59e0b' : '#ef4444',
      icon: <RiBarChartBoxLine className="w-4 h-4" />,
      insight: highLeverageCount > 0 ? `${highLeverageCount} above 3.0x D/E` : 'All within threshold',
      explainer: `Uses each company’s leverage ratio from your portfolio data. We treat roughly 3.0x debt/EBITDA as a stress threshold — more names above that drag the score, reflecting refinancing and covenant risk.`,
      methodology: `Leverage figures from your coverage file versus a 3.0x guideline; each highly leveraged name reduces the dimension until the cap is reached.`,
      details: companies.filter(c => (c?.leverage_ratio ?? 0) > 3.0).map(c => `${c?.name} (${c?.leverage_ratio?.toFixed(1)}x)`).filter(Boolean),
    },
    {
      label: 'Growth Pipeline', score: growthScore, weight: 25,
      color: growthScore >= 70 ? '#10b981' : growthScore >= 50 ? '#3b82f6' : '#f59e0b',
      icon: <RiLineChartLine className="w-4 h-4" />,
      insight: `${opportunityCount} opportunities, ${activeCount} active`,
      explainer: `Reflects how many clients are tagged with growth-style signals (opportunities and active mandates) in your book. More flagged growth stories lift this score — it is a simple read on pipeline richness, not a revenue forecast.`,
      methodology: `Counts opportunity and active relationship signals in your data and maps them into a 0–100 scale with a neutral midpoint.`,
      details: companies.filter(c => (c?.signal_type ?? '').toLowerCase() === 'opportunity').map(c => c?.name ?? '').filter(Boolean),
    },
    {
      label: 'Diversification', score: diversificationScore, weight: 20,
      color: diversificationScore >= 70 ? '#10b981' : diversificationScore >= 50 ? '#3b82f6' : '#f59e0b',
      icon: <RiStackLine className="w-4 h-4" />,
      insight: `${new Set(companies.map(c => c?.sector ?? '')).size} sectors covered`,
      explainer: `Measures how spread wallet risk is across industries. More distinct sectors (up to a cap) mean less concentration in one macro story — helpful when a single sector faces stress.`,
      methodology: `Each unique sector in your portfolio adds points up to a maximum, so very concentrated books score lower.`,
      details: Array.from(new Set(companies.map(c => c?.sector ?? '').filter(Boolean))),
    },
  ]

  // Central ring chart config
  const ringCx = 56, ringCy = 56, ringR = 44, ringStroke = 7

  // Score drivers
  const drivers = [
    { show: criticalCount > 0, title: `${criticalCount} critical signal${criticalCount > 1 ? 's' : ''}`, impact: -20 * criticalCount, color: 'text-red-600 dark:text-red-400', dot: 'bg-red-500' },
    { show: negOutlookCount > 0, title: `${negOutlookCount} negative outlook${negOutlookCount > 1 ? 's' : ''}`, impact: -12 * negOutlookCount, color: 'text-amber-600 dark:text-amber-400', dot: 'bg-amber-500' },
    { show: highLeverageCount > 0, title: `${highLeverageCount} high leverage (>3.0x)`, impact: -15 * highLeverageCount, color: 'text-orange-600 dark:text-orange-400', dot: 'bg-orange-500' },
    { show: opportunityCount > 0, title: `${opportunityCount} growth opportunit${opportunityCount > 1 ? 'ies' : 'y'}`, impact: 6 * opportunityCount, color: 'text-emerald-600 dark:text-emerald-400', dot: 'bg-emerald-500' },
  ].filter(d => d.show)

  const radarVals = [creditScore, leverageScore, growthScore, diversificationScore]
  const radarCx = 80
  const radarCy = 80
  const radarMaxR = 54
  const angleAt = (i: number) => ((-90 + i * 90) * Math.PI) / 180
  const radarPoly = radarVals
    .map((sc, i) => {
      const t = sc / 100
      const a = angleAt(i)
      return `${radarCx + radarMaxR * t * Math.cos(a)},${radarCy + radarMaxR * t * Math.sin(a)}`
    })
    .join(' ')
  const axisEnds = [0, 1, 2, 3].map((i) => {
    const a = angleAt(i)
    return { x2: radarCx + radarMaxR * Math.cos(a), y2: radarCy + radarMaxR * Math.sin(a), i }
  })

  return (
    <div className="space-y-3">
      {/* Multi-dimensional radar (Credit → Leverage → Growth → Diversification, clockwise from top) */}
      <div className="rounded-xl border border-border/70 bg-gradient-to-br from-secondary/25 via-transparent to-accent/5 p-2 sm:p-2.5 relative overflow-hidden">
        {/* CSS chart grid (freefrontend-style repeating-linear-gradient graph paper) */}
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.3] dark:opacity-[0.22]"
          style={{
            backgroundImage:
              'repeating-linear-gradient(90deg, transparent, transparent 21px, hsl(var(--border) / 0.5) 21px, hsl(var(--border) / 0.5) 22px), repeating-linear-gradient(0deg, transparent, transparent 21px, hsl(var(--border) / 0.5) 21px, hsl(var(--border) / 0.5) 22px)',
          }}
        />
        <div className="relative flex flex-col sm:flex-row items-center gap-3 sm:gap-5">
          <svg viewBox="0 0 160 160" className="w-[132px] h-[132px] sm:w-[148px] sm:h-[148px] shrink-0 overflow-visible drop-shadow-sm" aria-hidden>
            <defs>
              <linearGradient id={radarFillId} x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor={ringColor} stopOpacity={0.35} />
                <stop offset="100%" stopColor={ringColor} stopOpacity={0.08} />
              </linearGradient>
            </defs>
            {[0.33, 0.66, 1].map((scale, gi) => (
              <polygon
                key={gi}
                fill="none"
                stroke="var(--border)"
                strokeWidth={0.75}
                opacity={0.55}
                points={[0, 1, 2, 3]
                  .map((i) => {
                    const a = angleAt(i)
                    const r = radarMaxR * scale
                    return `${radarCx + r * Math.cos(a)},${radarCy + r * Math.sin(a)}`
                  })
                  .join(' ')}
              />
            ))}
            {axisEnds.map(({ x2, y2, i }) => (
              <line key={i} x1={radarCx} y1={radarCy} x2={x2} y2={y2} stroke="var(--border)" strokeWidth={0.75} opacity={0.45} />
            ))}
            <polygon
              points={radarPoly}
              fill={`url(#${radarFillId})`}
              stroke={ringColor}
              strokeWidth={1.75}
              className="transition-all duration-700 ease-out"
            />
            {radarVals.map((sc, i) => {
              const a = angleAt(i)
              const t = sc / 100
              const px = radarCx + radarMaxR * t * Math.cos(a)
              const py = radarCy + radarMaxR * t * Math.sin(a)
              return <circle key={i} cx={px} cy={py} r={3.2} fill="var(--card)" stroke={ringColor} strokeWidth={1.5} className="transition-all duration-500" />
            })}
            <text x={radarCx} y={14} textAnchor="middle" className="fill-muted-foreground font-sans text-[8px] uppercase tracking-wide">Credit</text>
            <text x={152} y={radarCy + 4} textAnchor="end" className="fill-muted-foreground font-sans text-[8px] uppercase tracking-wide">Lev.</text>
            <text x={radarCx} y={156} textAnchor="middle" className="fill-muted-foreground font-sans text-[8px] uppercase tracking-wide">Growth</text>
            <text x={8} y={radarCy + 4} textAnchor="start" className="fill-muted-foreground font-sans text-[8px] uppercase tracking-wide">Div.</text>
          </svg>
          <div className="flex-1 min-w-0 grid grid-cols-2 gap-x-3 gap-y-2 w-full">
            {subMetrics.map((m, i) => (
              <div key={i} className="flex items-center gap-2 min-w-0 rounded-md border border-border/40 bg-card/40 px-2 py-1.5">
                <span className="flex-shrink-0" style={{ color: m.color }}>{m.icon}</span>
                <div className="min-w-0 flex-1">
                  <p className="text-[9px] font-sans font-medium text-foreground truncate">{m.label}</p>
                  <p className="text-[10px] font-sans tabular-nums text-muted-foreground">{m.score}/100</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* ── Row 1: Central Score + Dimension Cards ── */}
      <div className="flex gap-3 items-stretch">
        {/* Central Score Ring */}
        <div className={`flex flex-col items-center justify-center p-3 rounded-xl border ${labelBg} flex-shrink-0 min-w-[130px]`}>
          <svg viewBox="0 0 112 112" className="w-[88px] h-[88px]">
            <defs>
              <filter id={ringGlowId} x="-30%" y="-30%" width="160%" height="160%">
                <feGaussianBlur stdDeviation="2.5" result="blur" />
                <feMerge><feMergeNode in="blur" /><feMergeNode in="SourceGraphic" /></feMerge>
              </filter>
            </defs>
            <circle cx={ringCx} cy={ringCy} r={ringR} fill="none" stroke="var(--secondary)" strokeWidth={ringStroke} />
            <path
              d={describeArc(ringCx, ringCy, ringR, 0, Math.min((score / 100) * 360, 359.9))}
              fill="none" stroke={ringColor} strokeWidth={ringStroke} strokeLinecap="round"
              filter={`url(#${ringGlowId})`}
              className="transition-all duration-1000 ease-out motion-safe:animate-[pulse_2.8s_ease-in-out_infinite] motion-reduce:animate-none"
            />
            <text x={ringCx} y={ringCy - 4} textAnchor="middle" dominantBaseline="middle" className="fill-foreground font-sans font-bold" style={{ fontSize: '24px', fontFamily: 'ui-sans-serif, system-ui, sans-serif' }}>{score}</text>
            <text x={ringCx} y={ringCy + 12} textAnchor="middle" className="fill-muted-foreground font-sans" style={{ fontSize: '8px' }}>/100</text>
          </svg>
          <span className={`text-xs font-sans font-semibold mt-1 ${labelColor}`}>{label}</span>
          <span className="text-[9px] font-sans text-muted-foreground mt-0.5">{total} companies</span>
        </div>

        {/* Dimension Cards - 2x2 Grid */}
        <div className="grid grid-cols-2 gap-2 flex-1 min-w-0">
          {subMetrics.map((metric, i) => {
            const isHovered = hoveredMetric === i
            const isExpanded = expandedMetric === i
            const arcAngle = (metric.score / 100) * 360
            const arcPath = describeArc(32, 32, 24, 0, Math.min(arcAngle, 359.9))
            const scoreLabel = metric.score >= 70 ? 'Strong' : metric.score >= 50 ? 'Fair' : 'Weak'

            return (
              <HoverCard key={i} openDelay={100}>
                <HoverCardTrigger asChild>
                  <div
                    className={`relative rounded-lg border p-2.5 cursor-pointer transition-all duration-200 ${isHovered || isExpanded ? 'border-accent/30 bg-accent/5 shadow-sm' : 'border-border/60 bg-secondary/5 hover:bg-secondary/10'}`}
                    onMouseEnter={() => setHoveredMetric(i)}
                    onMouseLeave={() => setHoveredMetric(null)}
                    onClick={() => setExpandedMetric(isExpanded ? null : i)}
                  >
                    <div className="flex items-center justify-between mb-1.5 gap-1">
                      <div className="flex items-center gap-1 min-w-0">
                        <span style={{ color: metric.color }} className="flex-shrink-0">{metric.icon}</span>
                        <span className="text-[10px] font-sans font-medium text-foreground leading-tight truncate">{metric.label}</span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <svg viewBox="0 0 64 64" className="w-10 h-10 flex-shrink-0 motion-safe:animate-[pulse_2.5s_ease-in-out_infinite] motion-reduce:animate-none">
                        <circle cx="32" cy="32" r="24" fill="none" stroke="var(--secondary)" strokeWidth="5" />
                        <path d={arcPath} fill="none" stroke={metric.color} strokeWidth="5" strokeLinecap="round" className="transition-all duration-700 ease-out" style={{ opacity: isHovered || isExpanded ? 1 : 0.8 }} />
                        <text x="32" y="30" textAnchor="middle" dominantBaseline="middle" className="fill-foreground font-sans font-bold" style={{ fontSize: '14px', fontFamily: 'ui-sans-serif, system-ui, sans-serif' }}>{metric.score}</text>
                        <text x="32" y="42" textAnchor="middle" className="fill-muted-foreground font-sans" style={{ fontSize: '6px' }}>{scoreLabel}</text>
                      </svg>
                      <div className="flex-1 min-w-0">
                        <p className="text-[10px] font-sans text-muted-foreground leading-snug">{metric.insight}</p>
                        <div className="mt-1.5 h-1.5 w-full rounded-full bg-secondary/70 overflow-hidden border border-border/30">
                          <div
                            className="h-full rounded-full transition-all duration-700 ease-out shadow-sm"
                            style={{
                              width: `${metric.score}%`,
                              background: `linear-gradient(90deg, ${metric.color}99, ${metric.color})`,
                              boxShadow: `0 0 10px ${metric.color}40`,
                            }}
                          />
                        </div>
                      </div>
                    </div>

                    {isExpanded && (
                      <div className="mt-2 pt-2 border-t border-border/40 space-y-1.5">
                        <div className="flex items-start gap-1.5">
                          <RiInformationLine className="w-3 h-3 text-accent mt-0.5 flex-shrink-0" />
                          <p className="text-[9px] font-sans text-muted-foreground leading-relaxed">{metric.methodology}</p>
                        </div>
                        {metric.details.length > 0 && (
                          <div className="flex flex-wrap gap-1">
                            {metric.details.slice(0, 4).map((d, di) => (
                              <span key={di} className="inline-flex items-center px-1.5 py-0.5 rounded text-[8px] font-sans bg-secondary/40 text-muted-foreground border border-border/40">{d}</span>
                            ))}
                            {metric.details.length > 4 && (
                              <span className="text-[8px] font-sans text-muted-foreground">+{metric.details.length - 4} more</span>
                            )}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </HoverCardTrigger>
                <HoverCardContent className="w-80 max-h-64 overflow-y-auto text-xs font-sans" side="top" align="start">
                  <p className="font-semibold text-foreground">{metric.label}</p>
                  <p className="text-muted-foreground mt-1.5 leading-relaxed">{metric.explainer}</p>
                  <p className="text-[11px] text-muted-foreground mt-2 pt-2 border-t border-border leading-relaxed">{metric.methodology}</p>
                  <p className="text-[11px] mt-2"><span className="text-muted-foreground">Snapshot:</span> <span className="text-foreground font-medium">{metric.insight}</span></p>
                </HoverCardContent>
              </HoverCard>
            )
          })}
        </div>
      </div>

      {/* ── Row 2: Score Drivers (compact inline) ── */}
      {drivers.length > 0 && (
        <div className="flex items-center gap-3 flex-wrap px-1">
          <span className="text-[9px] font-sans text-muted-foreground uppercase tracking-widest flex-shrink-0">Drivers</span>
          {drivers.map((driver, i) => (
            <div key={i} className="flex items-center gap-1.5">
              <span className={`w-1.5 h-1.5 rounded-full ${driver.dot} flex-shrink-0`} />
              <span className="text-[10px] font-sans text-foreground">{driver.title}</span>
              <span className={`text-[10px] font-sans tabular-nums font-medium ${driver.color}`}>{driver.impact > 0 ? '+' : ''}{driver.impact}</span>
            </div>
          ))}
        </div>
      )}

      {/* ── Row 3: Methodology Footer ── */}
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="w-1.5 h-1.5 rounded-full bg-accent animate-pulse shrink-0" />
        <span className="text-[9px] font-sans text-muted-foreground">
          Overall score blends <span className="font-medium text-foreground">Credit quality (35%)</span>,{' '}
          <span className="font-medium text-foreground">Growth pipeline (25%)</span>,{' '}
          <span className="font-medium text-foreground">Leverage health (20%)</span>, and{' '}
          <span className="font-medium text-foreground">Sector diversification (20%)</span> — all from your portfolio data on file.
        </span>
      </div>
    </div>
  )
}

// ── KPI Card ──────────────────────────
function KPICard({ title, value, subtitle, icon, accentColor }: {
  title: string
  value: string
  subtitle?: string
  icon: React.ReactNode
  accentColor?: string
}) {
  return (
    <Card className="bg-card border-border hover:shadow-md transition-shadow">
      <CardContent className="p-4">
        <div className="flex items-center justify-between mb-2">
          <span className="text-muted-foreground text-[10px] font-sans uppercase tracking-widest">{title}</span>
          <span className={accentColor ?? 'text-accent'}>{icon}</span>
        </div>
        <div className="font-serif text-xl font-semibold text-foreground tracking-tight">{value}</div>
        {subtitle && (
          <p className="text-xs font-sans text-muted-foreground mt-1">{subtitle}</p>
        )}
      </CardContent>
    </Card>
  )
}

// ── Main component ──────────────────────────
export default function DashboardSection({
  dashboardData,
  loading,
  onCompanyClick,
  portfolioCompanies,
  sectorData,
  totalWallet,
  totalCrossSellGap,
  avgBankShare,
  topOpportunities,
  riskCompanies,
  signalTypes,
  ratingDist,
  strategicDist,
  activeClients,
  prospectClients,
  totalExposure,
}: DashboardSectionProps) {
  const [modalState, setModalState] = useState<AgentModalState>(INITIAL_MODAL_STATE)

  const handleAgentAction = async (companyName: string, type: string, prompt: string) => {
    setModalState({ open: true, companyName, actionType: type, loading: true, result: null })
    try {
      if (!DASHBOARD_WEB_ACTIONS.has(type)) {
        setModalState(prev => ({
          ...prev,
          loading: false,
          result: 'This action is not available from the dashboard.',
        }))
        return
      }
      let agentId = PORTFOLIO_AGENT_ID
      let fullPrompt: string
      if (type === 'prepare_pitch') {
        agentId = PITCH_AGENT_ID
        fullPrompt = buildPitchPrompt(companyName, prompt)
      } else if (type === 'draft_email') {
        fullPrompt = buildEmailPrompt(companyName, prompt)
      } else {
        fullPrompt = buildReportPrompt(companyName, prompt)
      }
      const result = await callAIAgent(fullPrompt, agentId)
      const rawResult = result?.response?.result
      let text: string
      if (typeof rawResult === 'string') {
        text = rawResult
      } else if (rawResult && typeof rawResult === 'object') {
        text = (rawResult as { text?: string; answer?: string }).text
          ?? (rawResult as { text?: string; answer?: string }).answer
          ?? JSON.stringify(rawResult)
      } else {
        text = result?.response?.message ?? 'No response received.'
      }
      setModalState(prev => ({ ...prev, loading: false, result: text }))
    } catch {
      setModalState(prev => ({ ...prev, loading: false, result: 'Something went wrong. Please try again in a moment.' }))
    }
  }

  const closeModal = () => setModalState(INITIAL_MODAL_STATE)

  // All derived values and useMemo hooks MUST be above any early returns
  // to satisfy React's Rules of Hooks (consistent hook count every render)
  const hasData = Array.isArray(portfolioCompanies) && portfolioCompanies.length > 0
  const safeSectorData = Array.isArray(sectorData) ? sectorData : []
  const safeTopOps = Array.isArray(topOpportunities) ? topOpportunities : []
  const safeRiskCompanies = Array.isArray(riskCompanies) ? riskCompanies : []

  // AI dashboard data
  const aiTopOps = Array.isArray(dashboardData?.top_opportunities) ? dashboardData.top_opportunities : []
  const aiRisks = Array.isArray(dashboardData?.risk_alerts) ? dashboardData.risk_alerts : []
  const aiProspects = Array.isArray(dashboardData?.prospects) ? dashboardData.prospects : []

  // ── Live-style intel: AI items + one card per portfolio name with rotated “source” deep-links (opens in new tab) ──
  const newsItems = useMemo(() => {
    type Item = { headline: string; source: string; impact: string; company?: string; sector?: string; url?: string }
    const items: Item[] = []
    const seen = new Set<string>()

    const pushUnique = (it: Item) => {
      const k = `${(it.company ?? '').toLowerCase()}|${it.headline.slice(0, 80)}`
      if (seen.has(k)) return
      seen.add(k)
      items.push(it)
    }

    const sourceTemplates = [
      { name: 'Google News', url: (co: PortfolioCompany, h: string) => `https://news.google.com/search?q=${encodeURIComponent(`${co.name} ${co.sector ?? ''} UK`)}&hl=en-GB&gl=GB` },
      { name: 'Reuters', url: (co: PortfolioCompany) => `https://www.reuters.com/site-search/?query=${encodeURIComponent(co.name)}` },
      { name: 'Bloomberg', url: (co: PortfolioCompany) => `https://www.bloomberg.com/search?query=${encodeURIComponent(co.name)}` },
      { name: 'Financial Times', url: (co: PortfolioCompany) => `https://www.ft.com/search?q=${encodeURIComponent(co.name)}` },
      { name: 'LSE / RNS', url: (co: PortfolioCompany) => {
        const t = (co.ticker ?? '').replace(/\.L$/i, '')
        return t ? `https://www.londonstockexchange.com/stock/${encodeURIComponent(t)}/` : `https://www.londonstockexchange.com/search?query=${encodeURIComponent(co.name)}`
      } },
      { name: 'City A.M.', url: (co: PortfolioCompany) => `https://www.cityam.com/?s=${encodeURIComponent(co.name)}` },
      { name: 'CNBC', url: (co: PortfolioCompany) => `https://www.cnbc.com/search/?query=${encodeURIComponent(co.name)}` },
      { name: 'MarketWatch', url: (co: PortfolioCompany) => `https://www.marketwatch.com/search?q=${encodeURIComponent(co.name)}` },
      { name: 'Investing.com', url: (co: PortfolioCompany) => `https://www.investing.com/search/?q=${encodeURIComponent(co.name)}` },
      { name: 'Yahoo Finance', url: (co: PortfolioCompany) => co.ticker ? `https://finance.yahoo.com/quote/${encodeURIComponent(co.ticker)}` : `https://finance.yahoo.com/lookup?s=${encodeURIComponent(co.name)}` },
      { name: 'Portfolio desk', url: (co: PortfolioCompany, h: string) => `https://www.google.com/search?q=${encodeURIComponent(`${co.name} ${h} investor relations`)}` },
    ] as const

    if (Array.isArray(aiRisks)) {
      aiRisks.forEach((r: any) => {
        pushUnique({
          headline: `${r?.company ?? 'Company'}: ${r?.description ?? 'Risk alert'}`,
          source: r?.source ?? 'Portfolio coverage',
          impact: r?.recommended_action ?? r?.severity ?? '',
          company: r?.company,
          sector: '',
          url: typeof r?.url === 'string' ? r.url : undefined,
        })
      })
    }

    if (Array.isArray(aiTopOps)) {
      aiTopOps.forEach((op: any) => {
        pushUnique({
          headline: `${op?.company_name ?? 'Company'}: ${op?.recommended_action ?? op?.justification ?? 'Opportunity'}`,
          source: op?.source ?? 'Portfolio coverage',
          impact: `Est. wallet: ${op?.estimated_wallet ?? 'N/A'}`,
          company: op?.company_name,
          sector: op?.sector ?? '',
          url: typeof op?.url === 'string' ? op.url : undefined,
        })
      })
    }

    if (Array.isArray(portfolioCompanies) && portfolioCompanies.length > 0) {
      const sorted = [...portfolioCompanies].sort(
        (a, b) => (b?.wallet_estimate_gbp_m ?? 0) - (a?.wallet_estimate_gbp_m ?? 0)
      )

      sorted.forEach((co, idx) => {
        const name = co?.name ?? ''
        if (!name) return
        const topOp = Array.isArray(co?.top_opportunities) && co.top_opportunities.length > 0 ? co.top_opportunities[0] : null
        const risks = Array.isArray(co?.risks) ? co.risks : []
        const ev = Array.isArray(co?.upcoming_events) && co.upcoming_events.length > 0 ? co.upcoming_events[0] : null
        const st = (co?.signal_type ?? '').toLowerCase()

        const variants: { headline: string; impact: string }[] = []
        if (topOp?.opportunity) {
          variants.push({
            headline: `${name}: ${topOp.opportunity}`,
            impact: `${topOp.revenue_potential_gbp ?? ''} · ${topOp.confidence_pct ?? '—'}% conf. · \u00A3${co.wallet_estimate_gbp_m ?? 0}M wallet`,
          })
        }
        if (risks.length > 0) {
          variants.push({
            headline: `${name}: ${risks[0]}`,
            impact: `${co.sp_rating ?? 'NR'} outlook ${co.rating_outlook ?? '—'} · ${st || 'signal'}`,
          })
        }
        if (ev) {
          variants.push({
            headline: `${name}: ${ev}`,
            impact: `Wallet \u00A3${co.wallet_estimate_gbp_m ?? 0}M · ${co.sector ?? ''}`,
          })
        }
        if (variants.length === 0) {
          variants.push({
            headline: `${name}: ${co.signal ?? 'Coverage'} — ${co.sector ?? 'Sector'} monitor`,
            impact: `\u00A3${co.wallet_estimate_gbp_m ?? 0}M wallet · ${co.bank_share_est_pct ?? 0}% share`,
          })
        }

        const pick = variants[idx % variants.length]
        const tpl = sourceTemplates[idx % sourceTemplates.length]
        pushUnique({
          headline: pick.headline,
          source: tpl.name,
          impact: pick.impact,
          company: name,
          sector: co.sector,
          url: tpl.url(co as PortfolioCompany, pick.headline),
        })
      })
    }

    return items.slice(0, 28)
  }, [aiRisks, aiTopOps, portfolioCompanies])

  // ── Build unified opportunities list (merge AI + portfolio data) ──
  const unifiedOpportunities = useMemo(() => {
    const opps: {
      company: string
      sector: string
      title: string
      rationale: string
      confidence?: number
      revenueEstimate: string
      wallet: number
      gap: number
      bankShare: number
      signalType: string
    }[] = []

    const seen = new Set<string>()

    // Primary source: AI-generated opportunities (freshest data)
    if (Array.isArray(aiTopOps)) {
      aiTopOps.forEach((op: any) => {
        const name = op?.company_name ?? op?.company ?? ''
        if (!name || seen.has(name.toLowerCase())) return
        seen.add(name.toLowerCase())
        // Try to find matching portfolio company for enrichment
        const match = Array.isArray(portfolioCompanies) ? portfolioCompanies.find(
          (c: any) => (c?.name ?? '').toLowerCase() === name.toLowerCase()
        ) : null
        opps.push({
          company: name,
          sector: op?.sector ?? match?.sector ?? '',
          title: (op?.recommended_action ?? op?.justification ?? 'Identified opportunity').replace(/\s*\.{2,}\s*$/g, '').trim(),
          rationale: (op?.justification ?? op?.recommended_action ?? '').replace(/\s*\.{2,}\s*$/g, '').trim(),
          confidence: op?.confidence ?? (match?.top_opportunities?.[0]?.confidence_pct),
          revenueEstimate: op?.estimated_wallet ?? match?.top_opportunities?.[0]?.revenue_potential_gbp ?? '',
          wallet: match?.wallet_estimate_gbp_m ?? 0,
          gap: match?.cross_sell_gap_gbp_m ?? 0,
          bankShare: match?.bank_share_est_pct ?? 0,
          signalType: match?.signal_type ?? '',
        })
      })
    }

    // Secondary source: portfolio companies sorted by gap (fill remaining)
    safeTopOps.forEach(co => {
      if (seen.has((co?.name ?? '').toLowerCase())) return
      seen.add((co?.name ?? '').toLowerCase())
      const topOp = Array.isArray(co?.top_opportunities) && co.top_opportunities.length > 0 ? co.top_opportunities[0] : null
      opps.push({
        company: co?.name ?? 'Unknown',
        sector: co?.sector ?? '',
        title: (topOp?.opportunity ?? 'Wallet growth opportunity').replace(/\s*\.{2,}\s*$/g, '').trim(),
        rationale: (topOp?.rationale ?? '').replace(/\s*\.{2,}\s*$/g, '').trim(),
        confidence: topOp?.confidence_pct,
        revenueEstimate: topOp?.revenue_potential_gbp ?? '',
        wallet: co?.wallet_estimate_gbp_m ?? 0,
        gap: co?.cross_sell_gap_gbp_m ?? 0,
        bankShare: co?.bank_share_est_pct ?? 0,
        signalType: co?.signal_type ?? '',
      })
    })

    return opps
  }, [aiTopOps, safeTopOps, portfolioCompanies])

  // Early returns AFTER all hooks
  if (loading) return <SkeletonDashboard />

  if (!hasData && !dashboardData) {
    return (
      <div className="space-y-6">
        <Card className="bg-card border-border">
          <CardContent className="p-8 text-center">
            <RiBarChartBoxLine className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
            <h3 className="font-serif text-base font-medium text-foreground mb-2">Loading portfolio insights</h3>
            <p className="text-sm font-sans text-muted-foreground mb-4">We are refreshing your dashboard view from the latest portfolio analysis.</p>
            <p className="text-xs font-sans text-muted-foreground">This can take up to a minute on first load. Use &quot;Analyze&quot; in the header to refresh.</p>
          </CardContent>
        </Card>
        <SkeletonDashboard />
      </div>
    )
  }

  return (
    <TooltipProvider delayDuration={200}>
    <div className="space-y-6">
      {/* === 1. LIVE PORTFOLIO INTELLIGENCE === */}
      {newsItems.length > 0 && (
        <Card className="bg-card border-border">
          <CardHeader className="pb-2">
            <CardTitle className="font-sans text-sm font-medium flex flex-wrap items-center gap-x-2 gap-y-1.5">
              <span className="inline-flex items-center gap-2">
                <RiPulseLine className="w-4 h-4 text-accent shrink-0" />
                <span>Live Portfolio Intelligence</span>
              </span>
              <InfoTooltip text="Highlights from your latest portfolio analysis, risk flags, and upcoming events. Open a headline to view quotes, filings, or company pages on the web." />
              <span className="inline-flex items-center gap-1 shrink-0">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                <span className="text-[10px] font-sans text-emerald-600 dark:text-emerald-400 font-normal">Live</span>
              </span>
              <span className="text-xs font-sans text-muted-foreground font-normal sm:ml-auto">{newsItems.length} updates</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="px-5 pb-5">
            <div className="relative overflow-x-auto overflow-y-visible rounded-xl py-1 -mx-1 px-1 group">
              <div className="flex gap-3 min-w-min animate-scroll group-hover:[animation-play-state:paused]">
                {[...newsItems, ...newsItems].map((item, i) => {
                  const href = resolveIntelligenceArticleUrl(item, Array.isArray(portfolioCompanies) ? portfolioCompanies : [])
                  return (
                    <a
                      key={`news-${i}`}
                      href={href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="min-w-[280px] max-w-[320px] flex-shrink-0 bg-secondary/20 border border-border rounded-xl p-4 hover:bg-secondary/40 hover:shadow-md hover:-translate-y-0.5 transition-all duration-200 block no-underline text-inherit"
                    >
                      <div className="flex items-start gap-2 mb-2">
                        <RiNewspaperLine className="w-4 h-4 text-accent mt-0.5 flex-shrink-0" />
                        <p className="text-sm font-sans text-foreground leading-snug line-clamp-3">{item.headline}</p>
                      </div>
                      <p className="text-[11px] font-sans text-muted-foreground mt-1 line-clamp-2">{item.impact}</p>
                      <div className="flex items-center justify-between mt-2.5 gap-2">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span className="text-[10px] font-sans text-muted-foreground shrink-0">Source</span>
                          <span className="text-[10px] font-sans text-foreground truncate">{item.source || 'Portfolio coverage'}</span>
                        </div>
                        <span className="inline-flex items-center gap-1 text-xs font-sans text-accent shrink-0">
                          Read more
                          <RiExternalLinkLine className="w-3.5 h-3.5" />
                        </span>
                      </div>
                    </a>
                  )
                })}
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* === 2. KPI SUMMARY ROW === */}
      <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-5 gap-3">
        <KPICard
          title="Portfolio Wallet"
          value={`\u00A3${totalWallet ?? 0}M`}
          subtitle="Total estimated wallet"
          icon={<RiBriefcaseLine className="w-5 h-5" />}
        />
        <KPICard
          title="Wallet Growth Gap"
          value={`\u00A3${totalCrossSellGap ?? 0}M`}
          subtitle="Uncaptured revenue"
          icon={<RiLineChartLine className="w-5 h-5" />}
          accentColor="text-emerald-600 dark:text-emerald-400"
        />
        <KPICard
          title="Active Clients"
          value={String(Array.isArray(portfolioCompanies) ? portfolioCompanies.length : 0)}
          subtitle={`${Array.isArray(prospectClients) ? prospectClients.length : 0} prospects in pipeline`}
          icon={<RiGroupLine className="w-5 h-5" />}
          accentColor="text-blue-600 dark:text-blue-400"
        />
        <KPICard
          title="Total Exposure"
          value={`\u00A3${totalExposure ?? Math.round((totalWallet ?? 0) * (avgBankShare ?? 0) / 100)}M`}
          subtitle={`${avgBankShare ?? 0}% average bank share`}
          icon={<RiPercentLine className="w-5 h-5" />}
          accentColor="text-violet-600 dark:text-violet-400"
        />
        <KPICard
          title="Risk Alerts"
          value={String(safeRiskCompanies.length)}
          subtitle={safeRiskCompanies.length > 0 ? 'Require attention' : 'No active alerts'}
          icon={<RiAlertLine className="w-5 h-5" />}
          accentColor={safeRiskCompanies.length > 0 ? 'text-red-600 dark:text-red-400' : 'text-emerald-600 dark:text-emerald-400'}
        />
      </div>

      {/* === 3b. RISK WATCHLIST (under KPIs / portfolio metrics) === */}
      {safeRiskCompanies.length > 0 && (
        <Card className="bg-card border-border border-l-4 border-l-red-500 dark:border-l-red-700">
          <CardHeader className="pb-2">
            <CardTitle className="font-serif text-sm font-medium flex items-center gap-2">
              <RiAlertLine className="w-4 h-4 text-red-600 dark:text-red-400" />
              Risk watchlist
              <InfoTooltip text="Names with critical or watch signals or negative outlook—review before reviews and pipeline conversations." />
              <span className="ml-auto text-xs font-sans text-muted-foreground font-normal">{safeRiskCompanies.length} companies</span>
            </CardTitle>
            <p className="text-[11px] font-sans text-muted-foreground font-normal pt-1">Tied to your KPI risk count above—prioritise outreach where signals moved since last week.</p>
          </CardHeader>
          <CardContent className="px-5 pb-5">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
              {safeRiskCompanies.map((co, i) => {
                const risks = Array.isArray(co?.risks) ? co.risks : []
                const st = (co?.signal_type ?? '').toLowerCase()
                const isCritical = st === 'critical'
                return (
                  <div
                    key={co?.id ?? i}
                    className={`p-3 rounded-lg border ${isCritical ? 'border-red-200 bg-red-50/30 dark:border-red-900/40 dark:bg-red-950/20' : 'border-amber-200 bg-amber-50/30 dark:border-amber-900/40 dark:bg-amber-950/20'} hover:shadow-sm cursor-pointer transition-all group`}
                    onClick={() => onCompanyClick({ company_name: co?.name, sector: co?.sector })}
                  >
                    <div className="flex items-start gap-2 mb-1.5">
                      {isCritical
                        ? <RiErrorWarningLine className="w-3.5 h-3.5 text-red-500 dark:text-red-400 mt-0.5 flex-shrink-0" />
                        : <RiShieldCheckLine className="w-3.5 h-3.5 text-amber-500 dark:text-amber-400 mt-0.5 flex-shrink-0" />
                      }
                      <p className="text-xs font-sans font-medium text-foreground leading-snug line-clamp-2">
                        {risks.length > 0 ? risks[0] : `${(co?.signal_type ?? 'Watch').charAt(0).toUpperCase() + (co?.signal_type ?? 'watch').slice(1)} signal — keep on your radar`}
                      </p>
                    </div>
                    <div className="flex items-center flex-wrap gap-1.5 pl-5">
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-sans font-medium bg-card border border-border text-foreground">
                        <RiBuilding2Line className="w-3 h-3 text-muted-foreground" />
                        {co?.name ?? 'Unknown'}
                      </span>
                      <span className={`inline-flex items-center px-1.5 py-0.5 rounded-full text-[9px] font-medium ${getSignalTypeStyle(co?.signal_type ?? '')}`}>
                        {(co?.signal_type ?? '').charAt(0).toUpperCase() + (co?.signal_type ?? '').slice(1)}
                      </span>
                      <span className="text-[9px] font-sans text-muted-foreground">{co?.sp_rating ?? 'NR'} · {co?.rating_outlook ?? 'N/A'} · {`\u00A3${co?.wallet_estimate_gbp_m ?? 0}M`}</span>
                    </div>
                    <div className="flex items-center gap-1 mt-2 pl-5">
                      <span className="text-[9px] font-sans text-muted-foreground">Open Client 360</span>
                      <RiArrowRightSLine className="w-3 h-3 text-muted-foreground ml-auto opacity-0 group-hover:opacity-100 transition-opacity" />
                    </div>
                  </div>
                )
              })}
            </div>
          </CardContent>
        </Card>
      )}

      {/* === 4. RM ACTIONS — opportunities (compact) === */}
      <Card className="bg-card border-border">
        <CardHeader className="pb-2">
          <CardTitle className="font-serif text-sm font-medium flex flex-wrap items-center gap-2">
            <RiStarLine className="w-4 h-4 text-accent shrink-0" />
            Suggested RM actions
            <InfoTooltip text="Ranked from wallet, cross-sell gap, and relationship signals—each row is a concrete move you can make this week." />
            <span className="ml-auto text-xs font-sans text-muted-foreground font-normal">{unifiedOpportunities.length} items</span>
          </CardTitle>
          <p className="text-[11px] font-sans text-muted-foreground font-normal pt-0.5">Prioritised for your coverage book—use Pitch / Email / Memo when you are ready to engage.</p>
        </CardHeader>
        <CardContent className="px-4 pb-4 min-h-0 flex flex-col">
          <div className="h-[min(420px,58vh)] min-h-[220px] max-h-[70vh] overflow-y-auto overflow-x-hidden overscroll-y-contain rounded-lg border border-border/40 bg-secondary/5 pr-1 scroll-smooth">
            {unifiedOpportunities.length > 0 && (
              <div className="grid grid-cols-12 gap-1.5 px-2 py-1.5 text-[9px] font-sans text-muted-foreground uppercase tracking-wider border-b border-border mb-1 sticky top-0 z-10 bg-card/95 backdrop-blur-sm">
                <div className="col-span-12 sm:col-span-3">Company</div>
                <div className="col-span-12 sm:col-span-5">My suggested next steps</div>
                <div className="col-span-12 sm:col-span-4 text-left sm:text-right">Quick actions</div>
              </div>
            )}
            <div className="space-y-0.5 pb-1">
              {unifiedOpportunities.map((opp, i) => {
                const confidence = opp.confidence ?? 0
                const stepBullets = getRmActionBullets(opp)
                return (
                  <div key={i} className="group">
                    <div className="grid grid-cols-12 gap-1.5 items-start px-2 py-2 rounded-md hover:bg-secondary/40 transition-colors border border-transparent hover:border-border/60">
                      {/* Company */}
                      <div className="col-span-12 sm:col-span-3 min-w-0">
                        <button
                          onClick={() => onCompanyClick({ company_name: opp.company, sector: opp.sector })}
                          className="text-left w-full"
                        >
                          <span className="text-xs font-sans font-medium text-foreground hover:text-accent transition-colors block break-words">{opp.company}</span>
                          <span className="text-[10px] font-sans text-muted-foreground">{opp.sector}</span>
                        </button>
                      </div>

                      <div className="col-span-12 sm:col-span-5 min-w-0">
                        <Tooltip delayDuration={300}>
                          <TooltipTrigger asChild>
                            <div className="cursor-default text-left">
                              <span className="text-xs font-sans font-semibold text-foreground block break-words">{opp.title}</span>
                              <span className="text-[10px] font-sans font-medium text-accent tabular-nums">{opp.revenueEstimate}</span>
                              <ul className="mt-1.5 space-y-1 pl-0 list-none">
                                {stepBullets.map((b, bi) => (
                                  <li key={bi} className="text-[10px] font-sans text-muted-foreground leading-snug flex gap-1.5 text-justify">
                                    <span className="text-accent shrink-0 mt-0.5" aria-hidden>▸</span>
                                    <span className="min-w-0">{formatRmBullet(b)}</span>
                                  </li>
                                ))}
                              </ul>
                            </div>
                          </TooltipTrigger>
                          <TooltipContent side="bottom" align="start" className="max-w-md text-xs leading-relaxed">
                            <p className="font-medium text-foreground mb-1">{opp.title}</p>
                            <ul className="list-disc pl-4 space-y-1">
                              {stepBullets.map((b, bi) => (
                                <li key={bi}>{b.replace(/\*\*/g, '')}</li>
                              ))}
                            </ul>
                          </TooltipContent>
                        </Tooltip>
                      </div>

                      {/* Action Buttons */}
                      <div className="col-span-12 sm:col-span-4 flex flex-wrap items-center justify-start sm:justify-end gap-1">
                        <button
                          onClick={(e) => {
                            e.stopPropagation()
                            handleAgentAction(
                              opp.company,
                              'prepare_pitch',
                              `Prepare a pitch strategy for ${opp.company}. Sector: ${opp.sector}. Current wallet: ${opp.wallet}M GBP, opportunity gap: ${opp.gap}M GBP, bank share: ${opp.bankShare}%. Top opportunity: ${opp.title} with ${confidence}% confidence (${opp.revenueEstimate}). Include: key talking points, recommended products, timing, and approach strategy. Rationale: ${opp.rationale}`
                            )
                          }}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[10px] font-sans bg-emerald-50 text-emerald-600 hover:bg-emerald-100 dark:bg-emerald-900/20 dark:text-emerald-400 dark:hover:bg-emerald-900/30 transition-colors border border-emerald-200 dark:border-emerald-800"
                        >
                          <RiFlashlightFill className="w-3 h-3" />Pitch
                        </button>
                        <button
                          onClick={(e) => {
                            e.stopPropagation()
                            handleAgentAction(
                              opp.company,
                              'draft_email',
                              `Draft a professional outreach email to the relationship contact at ${opp.company} regarding the opportunity: "${opp.title}". Context: ${opp.rationale}. Revenue potential: ${opp.revenueEstimate}. The email should be warm, professional, and suggest a meeting to discuss. Sign off as Sarah Chen, Director, Energy & Natural Resources.`
                            )
                          }}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[10px] font-sans bg-blue-50 text-blue-600 hover:bg-blue-100 dark:bg-blue-900/20 dark:text-blue-400 dark:hover:bg-blue-900/30 transition-colors border border-blue-200 dark:border-blue-800"
                        >
                          <RiMailSendLine className="w-3 h-3" />Email
                        </button>
                        <button
                          onClick={(e) => {
                            e.stopPropagation()
                            handleAgentAction(
                              opp.company,
                              'generate_report',
                              `Generate a comprehensive opportunity report for ${opp.company}. Include: 1) Company overview and sector positioning, 2) Current banking relationship (wallet: ${opp.wallet}M, bank share: ${opp.bankShare}%), 3) Opportunity analysis: "${opp.title}" - ${opp.rationale}, estimated revenue: ${opp.revenueEstimate}, 4) Competitive landscape, 5) Risk assessment, 6) Recommended next steps and timeline. Format as a professional internal memo.`
                            )
                          }}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[10px] font-sans bg-violet-50 text-violet-600 hover:bg-violet-100 dark:bg-violet-900/20 dark:text-violet-400 dark:hover:bg-violet-900/30 transition-colors border border-violet-200 dark:border-violet-800"
                        >
                          <RiFileTextLine className="w-3 h-3" />Report
                        </button>
                        <button
                          onClick={() => onCompanyClick({ company_name: opp.company, sector: opp.sector })}
                          className="inline-flex items-center gap-0.5 px-1.5 py-1 rounded-md text-[10px] font-sans text-muted-foreground hover:text-accent hover:bg-secondary/50 transition-colors"
                        >
                          <RiArrowRightSLine className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
            {unifiedOpportunities.length === 0 && (
              <p className="text-sm text-muted-foreground font-sans text-center py-6">No opportunities data available. Click &quot;Analyze&quot; to refresh.</p>
            )}
            {unifiedOpportunities.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5 pt-2 mt-1 border-t border-border">
                <span className="w-1.5 h-1.5 rounded-full bg-accent animate-pulse shrink-0" />
                <span className="text-[10px] font-sans text-muted-foreground">Largest gaps first—scroll the list. Hover a row for the same steps in a tooltip.</span>
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {/* === 5. TWO COLUMN: Portfolio Health + Sector Distribution === */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">

        {/* -- Portfolio Health Score (with info button) -- */}
        <Card className="bg-card border-border overflow-visible">
          <CardHeader className="pb-2 overflow-visible">
            <CardTitle className="font-serif text-sm font-medium flex items-center gap-2">
              <RiHeartPulseLine className="w-4 h-4 text-accent" />
              Portfolio Health Score
              <Popover>
                <PopoverTrigger asChild>
                  <button
                    type="button"
                    className="inline-flex items-center justify-center w-4 h-4 rounded-full border border-muted-foreground/40 text-muted-foreground hover:border-accent hover:text-accent transition-colors shrink-0"
                    aria-label="Health score methodology"
                  >
                    <span className="text-[9px] font-serif font-semibold leading-none">i</span>
                  </button>
                </PopoverTrigger>
                <PopoverContent side="bottom" align="start" className="max-w-sm text-xs font-sans leading-relaxed">
                  <p className="font-medium text-foreground mb-1.5">How this score works</p>
                  <p className="text-muted-foreground">We combine credit quality (35%), leverage health (20%), growth pipeline (25%), and sector diversification (20%) using ratings, leverage, and relationship flags from your portfolio records.</p>
                </PopoverContent>
              </Popover>
              <span className="ml-auto text-xs font-sans text-muted-foreground font-normal">
                {Array.isArray(portfolioCompanies) ? portfolioCompanies.length : 0} companies
              </span>
            </CardTitle>
          </CardHeader>
          <CardContent className="px-5 pb-5 overflow-visible">
            <PortfolioHealthScore
              companies={Array.isArray(portfolioCompanies) ? portfolioCompanies : []}
              riskCompanies={safeRiskCompanies}
            />
          </CardContent>
        </Card>

        {/* -- Sector Distribution (Pie Chart with company hover) -- */}
        <Card className="bg-card border-border overflow-visible">
          <CardHeader className="pb-2 overflow-visible">
            <CardTitle className="font-serif text-sm font-medium flex items-center gap-2">
              <RiStackLine className="w-4 h-4 text-accent" />
              Sector Distribution
              <InfoTooltip text="Each sector’s share of total estimated wallet. Hover the chart or list for amounts; click a sector to see underlying clients." />
              <span className="ml-auto text-xs font-sans text-muted-foreground font-normal">{safeSectorData.length} sectors</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="px-5 pb-5 overflow-visible">
            <SectorPieChart
              data={safeSectorData}
              totalWalletValue={totalWallet ?? 0}
              portfolioCompanies={Array.isArray(portfolioCompanies) ? portfolioCompanies : []}
            />
          </CardContent>
        </Card>
      </div>

      {/* Agent Result Modal */}
      <AgentResultModal state={modalState} onClose={closeModal} />
    </div>
    </TooltipProvider>
  )
}
