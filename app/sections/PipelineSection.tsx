'use client'

import React, { useState, useMemo } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { ScrollArea } from '@/components/ui/scroll-area'
import {
  RiAddLine, RiCalendarLine, RiUser3Line, RiPercentLine,
  RiMoneyPoundCircleLine, RiFundsLine, RiTrophyLine,
  RiArrowRightSLine, RiBarChartBoxLine, RiBriefcaseLine,
  RiFilterLine, RiStackLine, RiCloseLine, RiExternalLinkLine,
  RiFileTextLine
} from 'react-icons/ri'

// ── Types ──────────────────────────────────────────

interface PipelineSectionProps {
  portfolioCompanies: any[]
  onCompanyClick: (company: any) => void
}

interface PipelineDeal {
  id: number
  companyName: string
  companyId: number
  product: string
  value: number
  probability: number
  stage: string
  expectedClose: string
  owner: string
  notes: string
}

type StageKey = 'Prospect' | 'Qualification' | 'Proposal' | 'Negotiation' | 'Closed Won'

// ── Stage configuration ────────────────────────────

const STAGES: { key: StageKey; label: string; headerColor: string; darkHeaderColor: string; dotColor: string }[] = [
  { key: 'Prospect', label: 'Prospect', headerColor: 'bg-blue-100', darkHeaderColor: 'dark:bg-blue-900/40', dotColor: 'bg-blue-500' },
  { key: 'Qualification', label: 'Qualification', headerColor: 'bg-amber-100', darkHeaderColor: 'dark:bg-amber-900/40', dotColor: 'bg-amber-500' },
  { key: 'Proposal', label: 'Proposal', headerColor: 'bg-violet-100', darkHeaderColor: 'dark:bg-violet-900/40', dotColor: 'bg-violet-500' },
  { key: 'Negotiation', label: 'Negotiation', headerColor: 'bg-orange-100', darkHeaderColor: 'dark:bg-orange-900/40', dotColor: 'bg-orange-500' },
  { key: 'Closed Won', label: 'Closed Won', headerColor: 'bg-emerald-100', darkHeaderColor: 'dark:bg-emerald-900/40', dotColor: 'bg-emerald-500' },
]

// ── Synthetic deals ────────────────────────────────

const PIPELINE_DEALS: PipelineDeal[] = [
  // Prospect (4 deals)
  { id: 1, companyName: 'BP plc', companyId: 1, product: 'ESG-Linked RCF Refinancing', value: 3.2, probability: 35, stage: 'Prospect', expectedClose: '2026-09-30', owner: 'Sarah Chen', notes: 'Initial discussion at Q1 review. ESG margin ratchet structure proposed.' },
  { id: 2, companyName: 'Rio Tinto plc', companyId: 27, product: 'Commodity Hedging Programme', value: 2.8, probability: 25, stage: 'Prospect', expectedClose: '2026-10-15', owner: 'Sarah Chen', notes: 'Copper price volatility driving hedging appetite. Early-stage scoping.' },
  { id: 3, companyName: 'Severn Trent plc', companyId: 25, product: 'Green Bond Issuance', value: 2.5, probability: 30, stage: 'Prospect', expectedClose: '2026-11-30', owner: 'Sarah Chen', notes: 'AMP8 capex programme creating green bond pipeline.' },
  { id: 4, companyName: 'Sage Group plc', companyId: 12, product: 'Acquisition Financing', value: 0.8, probability: 20, stage: 'Prospect', expectedClose: '2026-12-15', owner: 'James Wright', notes: 'Cloud capability bolt-on acquisitions under discussion.' },

  // Qualification (3 deals)
  { id: 5, companyName: 'Shell plc', companyId: 2, product: 'Trade Finance Expansion', value: 4.5, probability: 55, stage: 'Qualification', expectedClose: '2026-08-15', owner: 'Sarah Chen', notes: 'LNG trade finance volumes expanding. Credit committee pre-approval obtained.' },
  { id: 6, companyName: 'BAE Systems plc', companyId: 4, product: 'Supply Chain Finance', value: 1.8, probability: 50, stage: 'Qualification', expectedClose: '2026-09-01', owner: 'Sarah Chen', notes: 'AUKUS supplier network SCF programme. 120+ eligible suppliers identified.' },
  { id: 7, companyName: 'Vodafone Group plc', companyId: 11, product: 'Acquisition Financing', value: 6.2, probability: 45, stage: 'Qualification', expectedClose: '2026-07-30', owner: 'Sarah Chen', notes: 'Three UK merger integration financing. Complex multi-tranche structure.' },
  { id: 8, companyName: 'Marks & Spencer Group plc', companyId: 30, product: 'FX Hedging Deepening', value: 0.5, probability: 52, stage: 'Qualification', expectedClose: '2026-08-30', owner: 'James Wright', notes: 'Clothing & Home FX hedging programme. USD/HKD exposure analysis complete.' },

  // Proposal (4 deals)
  { id: 9, companyName: 'AstraZeneca plc', companyId: 18, product: 'FX Hedging Deepening', value: 2.1, probability: 72, stage: 'Proposal', expectedClose: '2026-06-30', owner: 'Sarah Chen', notes: 'USD hedging programme expansion. Proposal submitted for 3-year rolling programme.' },
  { id: 10, companyName: 'National Grid plc', companyId: 24, product: 'Project Finance Advisory', value: 5.8, probability: 68, stage: 'Proposal', expectedClose: '2026-07-15', owner: 'Sarah Chen', notes: 'Grid upgrade infrastructure financing. Part of GBP 60B capex plan.' },
  { id: 11, companyName: 'Unilever plc', companyId: 7, product: 'Supply Chain Finance', value: 2.2, probability: 75, stage: 'Proposal', expectedClose: '2026-06-15', owner: 'Sarah Chen', notes: 'Emerging markets SCF deepening. Asia and Africa supplier onboarding.' },
  { id: 12, companyName: 'Anglo American plc', companyId: 28, product: 'Acquisition Financing', value: 4.2, probability: 60, stage: 'Proposal', expectedClose: '2026-08-01', owner: 'Sarah Chen', notes: 'Portfolio disposal proceeds reinvestment facility. Copper-focused entity.' },

  // Negotiation (3 deals)
  { id: 13, companyName: 'Rolls-Royce Holdings plc', companyId: 5, product: 'ESG-Linked RCF Refinancing', value: 1.5, probability: 82, stage: 'Negotiation', expectedClose: '2026-05-30', owner: 'Sarah Chen', notes: 'IG upgrade anticipated. Final pricing and covenant negotiations underway.' },
  { id: 14, companyName: 'SSE plc', companyId: 26, product: 'Green Bond Issuance', value: 3.4, probability: 85, stage: 'Negotiation', expectedClose: '2026-05-15', owner: 'Sarah Chen', notes: 'Offshore wind project finance green bond. Term sheet agreed, documentation in progress.' },
  { id: 15, companyName: 'Halma plc', companyId: 13, product: 'Acquisition Financing', value: 1.2, probability: 78, stage: 'Negotiation', expectedClose: '2026-06-01', owner: 'James Wright', notes: 'Dedicated bolt-on acquisition facility. Final legal review.' },

  // Closed Won (3 deals)
  { id: 16, companyName: '3i Group plc', companyId: 17, product: 'NAV Facility Expansion', value: 3.0, probability: 100, stage: 'Closed Won', expectedClose: '2026-03-15', owner: 'Sarah Chen', notes: 'Action-backed NAV facility expanded. Mandate signed.' },
  { id: 17, companyName: 'Segro plc', companyId: 21, product: 'Green Bond Issuance', value: 2.2, probability: 100, stage: 'Closed Won', expectedClose: '2026-03-01', owner: 'Sarah Chen', notes: 'GBP 500M green bond issued. Book 3.2x oversubscribed.' },
  { id: 18, companyName: 'Legal & General Group plc', companyId: 15, product: 'Project Finance Advisory', value: 3.5, probability: 100, stage: 'Closed Won', expectedClose: '2026-02-28', owner: 'Sarah Chen', notes: 'BPA-backing infrastructure credit facility. GBP 1.2B mandate.' },
]

// ── Helpers ─────────────────────────────────────────

function probabilityColor(prob: number): { bar: string; text: string; bg: string } {
  if (prob >= 80) return { bar: 'bg-emerald-500', text: 'text-emerald-700 dark:text-emerald-400', bg: 'bg-emerald-50 dark:bg-emerald-900/30' }
  if (prob >= 60) return { bar: 'bg-amber-500', text: 'text-amber-700 dark:text-amber-400', bg: 'bg-amber-50 dark:bg-amber-900/30' }
  return { bar: 'bg-red-500', text: 'text-red-700 dark:text-red-400', bg: 'bg-red-50 dark:bg-red-900/30' }
}

function formatGBP(value: number): string {
  if (value >= 1) return `£${value.toFixed(1)}M`
  return `£${(value * 1000).toFixed(0)}K`
}

function formatDate(dateStr: string): string {
  const d = new Date(dateStr)
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
}

// ── Deal Card sub-component ─────────────────────────

function DealCard({
  deal,
  onDealSelect,
  companies,
}: {
  deal: PipelineDeal
  onDealSelect: (deal: PipelineDeal) => void
  companies: any[]
}) {
  const probColors = probabilityColor(deal.probability)

  return (
    <Card className="mb-3 hover:shadow-md transition-shadow duration-200 cursor-default border border-border/60">
      <CardContent className="p-3 space-y-2.5">
        {/* Company name - clickable to show inline detail */}
        <div className="flex items-start justify-between gap-2">
          <button
            onClick={() => onDealSelect(deal)}
            className="text-sm font-semibold font-serif text-accent hover:underline text-left leading-tight"
          >
            {deal.companyName}
          </button>
          <Badge variant="outline" className="text-[10px] px-1.5 py-0 shrink-0 font-sans">
            {deal.stage}
          </Badge>
        </div>

        {/* Product name */}
        <p className="text-xs font-sans text-muted-foreground leading-snug">
          {deal.product}
        </p>

        {/* Deal value */}
        <div className="flex items-center gap-1.5">
          <RiMoneyPoundCircleLine className="w-3.5 h-3.5 text-accent/70 shrink-0" />
          <span className="text-sm font-semibold font-sans text-foreground">
            {formatGBP(deal.value)}
          </span>
        </div>

        {/* Probability bar */}
        <div className="space-y-1">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-sans text-muted-foreground">Probability</span>
            <span className={`text-[10px] font-semibold font-sans ${probColors.text}`}>
              {deal.probability}%
            </span>
          </div>
          <div className="h-1.5 w-full rounded-full bg-muted/50 overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-500 ${probColors.bar}`}
              style={{ width: `${deal.probability}%` }}
            />
          </div>
        </div>

        {/* Expected close & owner */}
        <div className="flex items-center justify-between pt-1 border-t border-border/40">
          <div className="flex items-center gap-1 text-[10px] text-muted-foreground font-sans">
            <RiCalendarLine className="w-3 h-3 shrink-0" />
            <span>{formatDate(deal.expectedClose)}</span>
          </div>
          <div className="flex items-center gap-1 text-[10px] text-muted-foreground font-sans">
            <RiUser3Line className="w-3 h-3 shrink-0" />
            <span>{deal.owner}</span>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}

// ── KPI Card sub-component ──────────────────────────

function KPICard({
  icon,
  label,
  value,
  subtext,
}: {
  icon: React.ReactNode
  label: string
  value: string
  subtext: string
}) {
  return (
    <Card className="border border-border/60">
      <CardContent className="p-4 flex items-center gap-3">
        <div className="flex items-center justify-center w-10 h-10 rounded-lg bg-accent/10 shrink-0">
          {icon}
        </div>
        <div className="min-w-0">
          <p className="text-xs font-sans text-muted-foreground">{label}</p>
          <p className="text-lg font-bold font-serif text-foreground leading-tight">{value}</p>
          <p className="text-[10px] font-sans text-muted-foreground">{subtext}</p>
        </div>
      </CardContent>
    </Card>
  )
}

// ── Main Component ──────────────────────────────────

export default function PipelineSection({ portfolioCompanies, onCompanyClick }: PipelineSectionProps) {
  const [selectedStage, setSelectedStage] = useState<StageKey | 'All'>('All')
  const [selectedDeal, setSelectedDeal] = useState<PipelineDeal | null>(null)

  const companies = Array.isArray(portfolioCompanies) ? portfolioCompanies : []

  // All useMemo hooks MUST be above any early returns
  const dealsByStage = useMemo(() => {
    const grouped: Record<StageKey, PipelineDeal[]> = {
      'Prospect': [],
      'Qualification': [],
      'Proposal': [],
      'Negotiation': [],
      'Closed Won': [],
    }
    for (const deal of PIPELINE_DEALS) {
      if (deal.stage in grouped) {
        grouped[deal.stage as StageKey].push(deal)
      }
    }
    return grouped
  }, [])

  const totalPipeline = useMemo(() => {
    return PIPELINE_DEALS.reduce((sum, d) => sum + d.value, 0)
  }, [])

  const avgDealSize = useMemo(() => {
    return PIPELINE_DEALS.length > 0 ? totalPipeline / PIPELINE_DEALS.length : 0
  }, [totalPipeline])

  const winRate = 68.4

  const filteredStages = useMemo(() => {
    if (selectedStage === 'All') return STAGES
    return STAGES.filter(s => s.key === selectedStage)
  }, [selectedStage])

  return (
    <div className="space-y-5 min-w-0">
      {/* Header row */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h2 className="text-xl font-bold font-serif text-foreground flex items-center gap-2">
            <RiFundsLine className="w-5 h-5 text-accent" />
            Deal Pipeline
          </h2>
          <p className="text-xs font-sans text-muted-foreground mt-0.5">
            {PIPELINE_DEALS.length} active deals across {STAGES.length} stages
          </p>
        </div>
        <Button size="sm" className="gap-1.5 font-sans">
          <RiAddLine className="w-4 h-4" />
          New Deal
        </Button>
      </div>

      {/* Agentic insight — week context + RM action */}
      <div className="rounded-lg border border-border/80 bg-gradient-to-br from-accent/[0.06] to-transparent px-3 py-3 space-y-2">
        <div className="flex items-start gap-2">
          <span className="w-1.5 h-1.5 rounded-full bg-accent animate-pulse flex-shrink-0 mt-1.5" />
          <div className="min-w-0">
            <p className="text-[10px] font-sans font-medium text-accent uppercase tracking-wide">Assistant read</p>
            <p className="text-[11px] font-sans text-foreground leading-relaxed mt-1">
              Versus last week, forward value is concentrated in <span className="font-medium">Negotiation</span> and <span className="font-medium">Proposal</span>—two more names moved into doc stage, so your near-term revenue skews to May–June closes.
            </p>
            <p className="text-[11px] font-sans text-muted-foreground mt-2 leading-relaxed">
              <span className="text-foreground font-medium">Suggested move:</span> Block 30 minutes today to unblock the top three by probability (&gt;70%) before month-end reporting.
            </p>
          </div>
        </div>
        <p className="text-[10px] font-sans text-muted-foreground pl-3.5 border-l-2 border-accent/30">
          Pipeline Tracker — {PIPELINE_DEALS.length} deals ·{' '}
          <span className="font-sans tabular-nums font-medium text-emerald-600 dark:text-emerald-400">{'\u00A3'}{totalPipeline.toFixed(1)}M</span>
          {' '}notional across {STAGES.length} stages
        </p>
      </div>

      {/* KPI Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <KPICard
          icon={<RiStackLine className="w-5 h-5 text-accent" />}
          label="Total Pipeline"
          value={`£${totalPipeline.toFixed(1)}M`}
          subtext={`${PIPELINE_DEALS.length} deals across all stages`}
        />
        <KPICard
          icon={<RiBarChartBoxLine className="w-5 h-5 text-accent" />}
          label="Average Deal Size"
          value={`£${avgDealSize.toFixed(1)}M`}
          subtext="Weighted by deal count"
        />
        <KPICard
          icon={<RiTrophyLine className="w-5 h-5 text-accent" />}
          label="Win Rate"
          value={`${winRate}%`}
          subtext="Last 12 months"
        />
      </div>

      {/* Stage filter bar */}
      <div className="flex items-center gap-2 flex-wrap">
        <RiFilterLine className="w-4 h-4 text-muted-foreground shrink-0" />
        <button
          onClick={() => setSelectedStage('All')}
          className={`px-3 py-1 rounded-full text-xs font-sans transition-colors ${selectedStage === 'All' ? 'bg-accent text-white' : 'bg-muted text-muted-foreground hover:bg-muted/80'}`}
        >
          All Stages
        </button>
        {STAGES.map((stage) => (
          <button
            key={stage.key}
            onClick={() => setSelectedStage(stage.key)}
            className={`px-3 py-1 rounded-full text-xs font-sans transition-colors flex items-center gap-1.5 ${selectedStage === stage.key ? 'bg-accent text-white' : 'bg-muted text-muted-foreground hover:bg-muted/80'}`}
          >
            <span className={`w-2 h-2 rounded-full ${stage.dotColor} shrink-0`} />
            {stage.label}
            <span className="opacity-70">({dealsByStage[stage.key]?.length ?? 0})</span>
          </button>
        ))}
      </div>

      {/* Kanban Board */}
      <ScrollArea className="w-full">
        <div className="flex gap-4 pb-4 min-w-[1000px]">
          {filteredStages.map((stage) => {
            const stageDeals = dealsByStage[stage.key] ?? []
            const stageTotal = stageDeals.reduce((sum, d) => sum + d.value, 0)

            return (
              <div key={stage.key} className="flex-1 min-w-[220px] max-w-[280px]">
                {/* Column header */}
                <div className={`rounded-t-lg px-3 py-2.5 ${stage.headerColor} ${stage.darkHeaderColor}`}>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className={`w-2.5 h-2.5 rounded-full ${stage.dotColor} shrink-0`} />
                      <h3 className="text-sm font-bold font-serif text-foreground">
                        {stage.label}
                      </h3>
                    </div>
                    <Badge variant="secondary" className="text-[10px] px-1.5 py-0 font-sans">
                      {stageDeals.length}
                    </Badge>
                  </div>
                  <p className="text-[10px] font-sans text-muted-foreground mt-1 pl-[18px]">
                    {formatGBP(stageTotal)} total
                  </p>
                </div>

                {/* Column body */}
                <div className="bg-muted/30 dark:bg-muted/10 rounded-b-lg border border-t-0 border-border/40 p-2 min-h-[200px]">
                  {stageDeals.length === 0 ? (
                    <div className="flex flex-col items-center justify-center py-8 text-muted-foreground">
                      <RiBriefcaseLine className="w-6 h-6 mb-2 opacity-40" />
                      <p className="text-xs font-sans opacity-60">No deals</p>
                    </div>
                  ) : (
                    stageDeals.map((deal) => (
                      <DealCard
                        key={deal.id}
                        deal={deal}
                        onDealSelect={(d) => setSelectedDeal(d)}
                        companies={companies}
                      />
                    ))
                  )}
                </div>
              </div>
            )
          })}
        </div>
      </ScrollArea>

      {/* Deal Detail Panel (inline) */}
      {selectedDeal && (
        <Card className="border border-accent/30 shadow-md">
          <CardHeader className="p-4 pb-3 flex flex-row items-start justify-between gap-3">
            <div className="space-y-1 min-w-0">
              <CardTitle className="text-base font-serif text-foreground leading-tight">
                {selectedDeal.companyName}
              </CardTitle>
              <p className="text-xs font-sans text-muted-foreground">{selectedDeal.product}</p>
            </div>
            <button
              onClick={() => setSelectedDeal(null)}
              className="p-1 rounded-md hover:bg-muted transition-colors shrink-0"
              aria-label="Close deal detail"
            >
              <RiCloseLine className="w-4 h-4 text-muted-foreground" />
            </button>
          </CardHeader>
          <CardContent className="p-4 pt-0 space-y-4">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="space-y-0.5">
                <p className="text-[10px] font-sans text-muted-foreground uppercase tracking-wide">Value</p>
                <p className="text-sm font-bold font-sans text-foreground">{formatGBP(selectedDeal.value)}</p>
              </div>
              <div className="space-y-0.5">
                <p className="text-[10px] font-sans text-muted-foreground uppercase tracking-wide">Probability</p>
                <p className={`text-sm font-bold font-sans ${probabilityColor(selectedDeal.probability).text}`}>{selectedDeal.probability}%</p>
              </div>
              <div className="space-y-0.5">
                <p className="text-[10px] font-sans text-muted-foreground uppercase tracking-wide">Expected Close</p>
                <p className="text-sm font-semibold font-sans text-foreground">{formatDate(selectedDeal.expectedClose)}</p>
              </div>
              <div className="space-y-0.5">
                <p className="text-[10px] font-sans text-muted-foreground uppercase tracking-wide">Owner</p>
                <p className="text-sm font-semibold font-sans text-foreground">{selectedDeal.owner}</p>
              </div>
            </div>

            {/* Notes */}
            <div className="space-y-1">
              <p className="text-[10px] font-sans text-muted-foreground uppercase tracking-wide flex items-center gap-1">
                <RiFileTextLine className="w-3 h-3" />
                Notes
              </p>
              <p className="text-xs font-sans text-foreground/80 leading-relaxed bg-muted/30 rounded-md px-3 py-2">
                {selectedDeal.notes}
              </p>
            </div>

            {/* Action: View Client 360 */}
            <div className="flex items-center gap-2 pt-1">
              <Button
                size="sm"
                variant="outline"
                className="gap-1.5 text-xs font-sans"
                onClick={() => {
                  const matchedCompany = Array.isArray(companies)
                    ? companies.find((c: any) => c?.id === selectedDeal.companyId)
                    : undefined
                  onCompanyClick(matchedCompany ?? { name: selectedDeal.companyName, id: selectedDeal.companyId })
                }}
              >
                <RiExternalLinkLine className="w-3.5 h-3.5" />
                View Client 360
              </Button>
              <Button
                size="sm"
                variant="ghost"
                className="text-xs font-sans text-muted-foreground"
                onClick={() => setSelectedDeal(null)}
              >
                Dismiss
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Pipeline summary footer */}
      <div className="flex items-center justify-between px-3 py-2.5 rounded-lg bg-muted/40 border border-border/40">
        <div className="flex items-center gap-4 text-xs font-sans text-muted-foreground flex-wrap">
          <span className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" />
            High probability (80%+)
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-amber-500 shrink-0" />
            Medium (60-79%)
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-red-500 shrink-0" />
            Low (&lt;60%)
          </span>
        </div>
        <div className="flex items-center gap-1 text-xs font-sans text-muted-foreground">
          <RiArrowRightSLine className="w-3.5 h-3.5" />
          <span>Scroll for more</span>
        </div>
      </div>
    </div>
  )
}
