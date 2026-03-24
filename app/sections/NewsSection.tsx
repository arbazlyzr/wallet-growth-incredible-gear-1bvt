'use client'

import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Separator } from '@/components/ui/separator'
import { callAIAgent } from '@/lib/aiAgent'
import parseLLMJson from '@/lib/jsonParser'
import {
  RiNewspaperLine, RiLoader4Line, RiRefreshLine, RiSearchLine,
  RiArrowRightSLine, RiGlobalLine, RiBuilding2Line, RiLineChartLine,
  RiPieChartLine, RiTimeLine, RiFilterLine, RiExternalLinkLine,
  RiUser3Line, RiFileListLine, RiAlertLine, RiSparklingLine,
  RiSignalTowerLine, RiCalendarLine, RiBankLine, RiGovernmentLine,
  RiShieldCheckLine, RiBookOpenLine
} from 'react-icons/ri'

// ── Agent Configuration ──
const WEB_RESEARCH_AGENT_ID = '69b8e4c461719483452b2061'
const CHAT_AGENT_ID = '69b869c10472dd578e2f929a'

// ── Free News Sources ──
const FREE_SOURCES = [
  'FCA',
  'UK Finance',
  'Companies House',
  'Bank of England',
  'UK Government',
  'Portfolio Data',
  'Associated Press',
  'City A.M.',
  'Yahoo Finance',
  'Google News',
  'London Stock Exchange',
] as const

// ── Source badge styling ──
function sourceBadgeClass(source: string): string {
  const sl = (source ?? '').toLowerCase()
  if (sl.includes('fca')) return 'bg-indigo-100 text-indigo-700 border-indigo-200 dark:bg-indigo-900/30 dark:text-indigo-400 dark:border-indigo-800'
  if (sl.includes('uk finance')) return 'bg-teal-100 text-teal-700 border-teal-200 dark:bg-teal-900/30 dark:text-teal-400 dark:border-teal-800'
  if (sl.includes('companies house')) return 'bg-sky-100 text-sky-700 border-sky-200 dark:bg-sky-900/30 dark:text-sky-400 dark:border-sky-800'
  if (sl.includes('bank of england') || sl.includes('boe')) return 'bg-purple-100 text-purple-700 border-purple-200 dark:bg-purple-900/30 dark:text-purple-400 dark:border-purple-800'
  if (sl.includes('government') || sl.includes('gov.uk')) return 'bg-blue-100 text-blue-700 border-blue-200 dark:bg-blue-900/30 dark:text-blue-400 dark:border-blue-800'
  if (sl.includes('internal') || sl.includes('kb') || sl.includes('knowledge')) return 'bg-emerald-100 text-emerald-700 border-emerald-200 dark:bg-emerald-900/30 dark:text-emerald-400 dark:border-emerald-800'
  if (sl.includes('associated press') || sl.includes('ap')) return 'bg-red-100 text-red-700 border-red-200 dark:bg-red-900/30 dark:text-red-400 dark:border-red-800'
  if (sl.includes('city a.m') || sl.includes('cityam')) return 'bg-cyan-100 text-cyan-700 border-cyan-200 dark:bg-cyan-900/30 dark:text-cyan-400 dark:border-cyan-800'
  if (sl.includes('yahoo')) return 'bg-violet-100 text-violet-700 border-violet-200 dark:bg-violet-900/30 dark:text-violet-400 dark:border-violet-800'
  if (sl.includes('google')) return 'bg-amber-100 text-amber-700 border-amber-200 dark:bg-amber-900/30 dark:text-amber-400 dark:border-amber-800'
  if (sl.includes('london stock') || sl.includes('lse')) return 'bg-blue-100 text-blue-700 border-blue-200 dark:bg-blue-900/30 dark:text-blue-400 dark:border-blue-800'
  return 'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-900/30 dark:text-slate-400 dark:border-slate-800'
}

// ── Category icon ──
function categoryIcon(category: string): React.ReactNode {
  const cl = (category ?? '').toLowerCase()
  if (cl.includes('regulation') || cl.includes('regulatory') || cl.includes('compliance')) return <RiGovernmentLine className="w-3.5 h-3.5" />
  if (cl.includes('market') || cl.includes('economy') || cl.includes('economic')) return <RiLineChartLine className="w-3.5 h-3.5" />
  if (cl.includes('sector') || cl.includes('industry')) return <RiPieChartLine className="w-3.5 h-3.5" />
  if (cl.includes('client') || cl.includes('company') || cl.includes('corporate')) return <RiBuilding2Line className="w-3.5 h-3.5" />
  if (cl.includes('risk') || cl.includes('alert')) return <RiAlertLine className="w-3.5 h-3.5" />
  if (cl.includes('banking') || cl.includes('finance')) return <RiBankLine className="w-3.5 h-3.5" />
  return <RiNewspaperLine className="w-3.5 h-3.5" />
}

// ── Category badge colour ──
function categoryBadgeClass(category: string): string {
  const cl = (category ?? '').toLowerCase()
  if (cl.includes('regulation') || cl.includes('regulatory')) return 'bg-indigo-100 text-indigo-700 border-indigo-200 dark:bg-indigo-900/30 dark:text-indigo-400 dark:border-indigo-800'
  if (cl.includes('market') || cl.includes('economy')) return 'bg-amber-100 text-amber-700 border-amber-200 dark:bg-amber-900/30 dark:text-amber-400 dark:border-amber-800'
  if (cl.includes('sector') || cl.includes('industry')) return 'bg-teal-100 text-teal-700 border-teal-200 dark:bg-teal-900/30 dark:text-teal-400 dark:border-teal-800'
  if (cl.includes('client') || cl.includes('company') || cl.includes('corporate')) return 'bg-blue-100 text-blue-700 border-blue-200 dark:bg-blue-900/30 dark:text-blue-400 dark:border-blue-800'
  if (cl.includes('risk') || cl.includes('alert')) return 'bg-red-100 text-red-700 border-red-200 dark:bg-red-900/30 dark:text-red-400 dark:border-red-800'
  if (cl.includes('banking') || cl.includes('finance')) return 'bg-purple-100 text-purple-700 border-purple-200 dark:bg-purple-900/30 dark:text-purple-400 dark:border-purple-800'
  return 'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-900/30 dark:text-slate-400 dark:border-slate-800'
}

// ── Shorten company display names ──
function shortName(name: string): string {
  return name.replace(/\s+(plc|Group|Holdings|Limited|Ltd)\.?/gi, '').trim()
}

function articleHref(item: NewsItem): string {
  const u = item.url?.trim()
  if (u && /^https?:\/\//i.test(u)) return u
  const q = encodeURIComponent(`${item.title} ${item.source}`.trim())
  return `https://www.google.com/search?q=${q}`
}

// ── Interfaces ──
interface NewsItem {
  title: string
  summary: string
  source: string
  category: string
  date: string
  url?: string
  relevance?: string
  companies?: string[]
  sector?: string
  sentiment?: string
}

interface NewsSectionProps {
  portfolioCompanies: any[]
  onCompanyClick?: (company: any) => void
}

// ── Agent response parser ──
function parseNewsResponse(result: any): any {
  if (!result) return null
  let d = result?.response?.result ?? result?.result ?? result?.response
  if (!d) return null
  if (typeof d === 'string') {
    try { d = JSON.parse(d) } catch {
      const p = parseLLMJson(d)
      if (p && typeof p === 'object') d = p
      else return null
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
      if (p && typeof p === 'object' && (p.news_items || p.articles)) d = p
    }
  }
  if (d?.message && typeof d.message === 'string' && !d.news_items && !d.articles) {
    try {
      const mp = JSON.parse(d.message)
      if (mp && typeof mp === 'object') d = mp
    } catch {
      const p = parseLLMJson(d.message)
      if (p && typeof p === 'object' && (p.news_items || p.articles)) d = p
    }
  }
  return d
}

// ── Markdown renderer (simplified) ──
function formatInline(text: string): any {
  const parts = text.split(/\*\*(.*?)\*\*/g)
  if (parts.length === 1) return text
  return parts.map((part, i) => i % 2 === 1 ? <strong key={i} className="font-semibold text-foreground">{part}</strong> : part)
}

// ── Tab definitions ──
type NewsTab = 'all' | 'clients' | 'economy' | 'sectors'

const NEWS_TABS: { key: NewsTab; label: string; icon: React.ReactNode }[] = [
  { key: 'all', label: 'All News', icon: <RiNewspaperLine className="w-3.5 h-3.5" /> },
  { key: 'clients', label: 'My Clients', icon: <RiBuilding2Line className="w-3.5 h-3.5" /> },
  { key: 'economy', label: 'UK Economy', icon: <RiGlobalLine className="w-3.5 h-3.5" /> },
  { key: 'sectors', label: 'Sectors', icon: <RiPieChartLine className="w-3.5 h-3.5" /> },
]

export default function NewsSection({ portfolioCompanies, onCompanyClick }: NewsSectionProps) {
  const [activeTab, setActiveTab] = useState<NewsTab>('all')
  const [newsItems, setNewsItems] = useState<NewsItem[]>([])
  const [loading, setLoading] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedCategory, setSelectedCategory] = useState<string>('all')
  const [selectedSource, setSelectedSource] = useState<string>('all')
  const [selectedCompany, setSelectedCompany] = useState<string | null>(null)
  const hasAutoLoaded = useRef(false)

  // ── Derive company names for client-specific queries ──
  const clientNames = useMemo(() => {
    if (!Array.isArray(portfolioCompanies)) return []
    return portfolioCompanies.map((c: any) => c?.name ?? '').filter(Boolean)
  }, [portfolioCompanies])

  // ── Build the agent prompt per tab ──
  const buildPrompt = useCallback((tab: NewsTab, companyFilter?: string | null): string => {
    const sourceInstruction = `CRITICAL: Only use and cite FREE, publicly accessible sources. Prioritised sources: FCA (fca.org.uk), UK Finance (ukfinance.org.uk), Companies House (gov.uk/government/organisations/companies-house), Bank of England (bankofengland.co.uk), UK Government (gov.uk), Associated Press (apnews.com), City A.M. (cityam.com), Yahoo Finance (finance.yahoo.com), Google News. NEVER cite Bloomberg, Reuters premium, Financial Times paywall, or Wall Street Journal paywall content. In the "source" field, use the FULL source name (e.g. "FCA", "Bank of England").`

    const companyFocus = companyFilter ? `\nFocus specifically on news about ${companyFilter}.` : ''

    const formatInstruction = `Return a JSON object with:
- "news_items": array of objects, each with: "title" (string), "summary" (2-3 sentences), "source" (FULL source name), "category" (one of: Regulatory, Market Update, Sector News, Client Specific, Risk Alert, Banking & Finance), "date" (YYYY-MM-DD or relative like "Today", "Yesterday"), "url" (REQUIRED: a real https link to the specific article, press release, or official page you are summarising — use the actual publisher URL from your search results, e.g. Yahoo Finance article URL, Companies House filing page, regulator news URL, or LSE announcement URL. Never invent domains; if you cannot find a direct link, use the best official search or listing URL for that story), "companies" (array of company names mentioned, empty array if none), "sector" (sector if applicable), "sentiment" (positive/negative/neutral), "relevance" (high/medium/low)
- "summary": object with "total_count" (number), "client_specific_count" (number), "market_updates_count" (number), "sector_news_count" (number)
Return 8-12 news items.`

    switch (tab) {
      case 'clients':
        return `Search for the latest news about these UK FTSE 100/250 portfolio companies: ${clientNames.slice(0, 15).join(', ')}. Focus on corporate actions, earnings, M&A activity, credit rating changes, regulatory filings, and material events affecting these specific companies.${companyFocus}

${sourceInstruction}

${formatInstruction}`

      case 'economy':
        return `Search for the latest UK economy and macroeconomic news relevant to corporate banking. Focus on: Bank of England interest rate decisions, UK GDP data, inflation figures (CPI/RPI), UK Government fiscal policy, gilt yields, GBP exchange rates, UK employment data, housing market, consumer confidence, and business investment trends.${companyFocus}

${sourceInstruction}

${formatInstruction}`

      case 'sectors':
        return `Search for the latest sector-specific news for these UK sectors: Energy (oil & gas, renewables), Mining (metals, commodities), Utilities (water, electricity), Industrials (defence, aerospace, manufacturing), Financial Services (banking, insurance, asset management), Healthcare (pharma, medtech), Technology (SaaS, telecoms), Real Estate (REITs, property), Retail (fashion, food), Consumer (FMCG). Focus on sector trends, regulatory changes, and market dynamics.${companyFocus}

${sourceInstruction}

${formatInstruction}`

      default: // 'all'
        return `Search for the latest UK financial and corporate banking news. Include a mix of:
1. Client-specific news for FTSE 100/250 companies (BP, Shell, AstraZeneca, Unilever, Vodafone, BAE Systems, National Grid, HSBC, Rio Tinto, Anglo American, etc.)
2. UK macroeconomic updates (Bank of England, GDP, inflation, fiscal policy)
3. Sector trends (Energy, Mining, Financial Services, Healthcare, Technology, etc.)
4. Regulatory updates (FCA announcements, UK Finance publications, Companies House filings)${companyFocus}

${sourceInstruction}

${formatInstruction}`
    }
  }, [clientNames])

  // ── Fetch news from agent ──
  const fetchNews = useCallback(async (tab?: NewsTab, companyFilter?: string | null) => {
    const targetTab = tab ?? activeTab
    const company = companyFilter !== undefined ? companyFilter : selectedCompany
    setLoading(true)
    try {
      const prompt = buildPrompt(targetTab, company)
      const result = await callAIAgent(prompt, WEB_RESEARCH_AGENT_ID)
      const parsed = parseNewsResponse(result)

      if (parsed) {
        const items: NewsItem[] = Array.isArray(parsed.news_items)
          ? parsed.news_items
          : Array.isArray(parsed.articles)
            ? parsed.articles
            : []

        // Normalize and validate each item
        const normalized = items.map((item: any) => ({
          title: item?.title ?? '',
          summary: item?.summary ?? item?.description ?? '',
          source: item?.source ?? 'Unknown',
          category: item?.category ?? 'General',
          date: item?.date ?? 'Recent',
          url: item?.url ?? '',
          relevance: item?.relevance ?? 'medium',
          companies: Array.isArray(item?.companies) ? item.companies : [],
          sector: item?.sector ?? '',
          sentiment: item?.sentiment ?? 'neutral',
        })).filter((item: NewsItem) => item.title.length > 0)

        // Sort latest-first
        const sorted = normalized.sort((a: NewsItem, b: NewsItem) => {
          const dateRank = (d: string): number => {
            if (!d) return -Infinity
            const dl = d.toLowerCase()
            if (dl === 'today') return Date.now()
            if (dl === 'yesterday') return Date.now() - 86400000
            if (dl === 'recent') return Date.now() - 172800000
            const parsed = new Date(d).getTime()
            return isNaN(parsed) ? -Infinity : parsed
          }
          return dateRank(b.date) - dateRank(a.date)
        })

        setNewsItems(sorted)
      }
    } catch {
      setNewsItems([])
    }
    setLoading(false)
  }, [activeTab, buildPrompt, selectedCompany])

  // ── Auto-load on mount ──
  useEffect(() => {
    if (!hasAutoLoaded.current) {
      hasAutoLoaded.current = true
      fetchNews('all')
    }
  }, [fetchNews])

  // ── Handle tab change ──
  const handleTabChange = useCallback((tab: NewsTab) => {
    setActiveTab(tab)
    setSelectedCategory('all')
    setSelectedSource('all')
    setSelectedCompany(null)
    setSearchQuery('')
    fetchNews(tab, null)
  }, [fetchNews])

  // ── Derive unique categories and sources from news items ──
  const categories = useMemo(() => {
    const cats = new Set<string>()
    newsItems.forEach(item => { if (item.category) cats.add(item.category) })
    return ['all', ...Array.from(cats).sort()]
  }, [newsItems])

  const sources = useMemo(() => {
    const srcs = new Set<string>()
    newsItems.forEach(item => { if (item.source) srcs.add(item.source) })
    return ['all', ...Array.from(srcs).sort()]
  }, [newsItems])

  // ── Filter news items ──
  const filteredItems = useMemo(() => {
    let items = [...newsItems]

    if (selectedCategory !== 'all') {
      items = items.filter(item => (item.category ?? '').toLowerCase() === selectedCategory.toLowerCase())
    }

    if (selectedSource !== 'all') {
      items = items.filter(item => (item.source ?? '').toLowerCase() === selectedSource.toLowerCase())
    }

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase()
      items = items.filter(item =>
        item.title.toLowerCase().includes(q) ||
        item.summary.toLowerCase().includes(q) ||
        (Array.isArray(item.companies) && item.companies.some(c => c.toLowerCase().includes(q))) ||
        (item.sector ?? '').toLowerCase().includes(q)
      )
    }

    return items
  }, [newsItems, selectedCategory, selectedSource, searchQuery])

  // ── Summary metric counts ──
  const metrics = useMemo(() => {
    const total = newsItems.length
    const clientSpecific = newsItems.filter(item =>
      Array.isArray(item.companies) && item.companies.length > 0
    ).length
    const marketUpdates = newsItems.filter(item =>
      (item.category ?? '').toLowerCase().includes('market') ||
      (item.category ?? '').toLowerCase().includes('economy') ||
      (item.category ?? '').toLowerCase().includes('economic')
    ).length
    const sectorNews = newsItems.filter(item =>
      (item.category ?? '').toLowerCase().includes('sector') ||
      (item.category ?? '').toLowerCase().includes('industry')
    ).length
    // Anything remaining is regulatory/banking/other
    const regulatory = newsItems.filter(item =>
      (item.category ?? '').toLowerCase().includes('regulat') ||
      (item.category ?? '').toLowerCase().includes('compliance') ||
      (item.category ?? '').toLowerCase().includes('banking')
    ).length

    return { total, clientSpecific, marketUpdates, sectorNews, regulatory }
  }, [newsItems])

  // ── Sentiment badge ──
  const sentimentBadge = (sentiment: string) => {
    const s = (sentiment ?? '').toLowerCase()
    if (s === 'positive') return <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-medium bg-emerald-100 text-emerald-700 border border-emerald-200 dark:bg-emerald-900/30 dark:text-emerald-400 dark:border-emerald-800">Positive</span>
    if (s === 'negative') return <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-medium bg-red-100 text-red-700 border border-red-200 dark:bg-red-900/30 dark:text-red-400 dark:border-red-800">Negative</span>
    return <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-medium bg-slate-100 text-slate-700 border border-slate-200 dark:bg-slate-900/30 dark:text-slate-400 dark:border-slate-800">Neutral</span>
  }

  // ── Relevance indicator ──
  const relevanceDot = (relevance: string) => {
    const r = (relevance ?? '').toLowerCase()
    if (r === 'high') return <span className="w-2 h-2 rounded-full bg-accent flex-shrink-0" title="High relevance" />
    if (r === 'medium') return <span className="w-2 h-2 rounded-full bg-amber-500 dark:bg-amber-400 flex-shrink-0" title="Medium relevance" />
    return <span className="w-2 h-2 rounded-full bg-muted-foreground/30 flex-shrink-0" title="Low relevance" />
  }

  return (
    <div className="space-y-5">
      {/* ── Page Header ── */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-serif text-xl font-semibold text-foreground">Market & Portfolio News</h1>
          <p className="text-xs font-sans text-muted-foreground mt-0.5">
            Latest news from free, publicly accessible sources relevant to your portfolio
          </p>
        </div>
        <Button
          onClick={() => fetchNews()}
          disabled={loading}
          variant="outline"
          size="sm"
          className="font-sans text-xs border-accent text-accent hover:bg-accent/10"
        >
          {loading ? <RiLoader4Line className="w-4 h-4 mr-1.5 animate-spin" /> : <RiRefreshLine className="w-4 h-4 mr-1.5" />}
          Refresh
        </Button>
      </div>

      {/* ── Metric Summary Cards ── */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Card className="bg-card border-border">
          <CardContent className="p-4">
            <div className="flex items-center gap-2 mb-1.5">
              <div className="w-8 h-8 rounded-lg bg-accent/15 flex items-center justify-center">
                <RiNewspaperLine className="w-4 h-4 text-accent" />
              </div>
              <span className="text-xs font-sans text-muted-foreground">Total Articles</span>
            </div>
            <p className="font-serif text-2xl font-bold text-foreground">{loading ? '--' : metrics.total}</p>
          </CardContent>
        </Card>

        <Card className="bg-card border-border">
          <CardContent className="p-4">
            <div className="flex items-center gap-2 mb-1.5">
              <div className="w-8 h-8 rounded-lg bg-blue-100 dark:bg-blue-900/30 flex items-center justify-center">
                <RiBuilding2Line className="w-4 h-4 text-blue-600 dark:text-blue-400" />
              </div>
              <span className="text-xs font-sans text-muted-foreground">Client Specific</span>
            </div>
            <p className="font-serif text-2xl font-bold text-foreground">{loading ? '--' : metrics.clientSpecific}</p>
          </CardContent>
        </Card>

        <Card className="bg-card border-border">
          <CardContent className="p-4">
            <div className="flex items-center gap-2 mb-1.5">
              <div className="w-8 h-8 rounded-lg bg-amber-100 dark:bg-amber-900/30 flex items-center justify-center">
                <RiLineChartLine className="w-4 h-4 text-amber-600 dark:text-amber-400" />
              </div>
              <span className="text-xs font-sans text-muted-foreground">Market Updates</span>
            </div>
            <p className="font-serif text-2xl font-bold text-foreground">{loading ? '--' : metrics.marketUpdates}</p>
          </CardContent>
        </Card>

        <Card className="bg-card border-border">
          <CardContent className="p-4">
            <div className="flex items-center gap-2 mb-1.5">
              <div className="w-8 h-8 rounded-lg bg-teal-100 dark:bg-teal-900/30 flex items-center justify-center">
                <RiPieChartLine className="w-4 h-4 text-teal-600 dark:text-teal-400" />
              </div>
              <span className="text-xs font-sans text-muted-foreground">Sector News</span>
            </div>
            <p className="font-serif text-2xl font-bold text-foreground">{loading ? '--' : metrics.sectorNews}</p>
          </CardContent>
        </Card>
      </div>

      <div className="flex items-center gap-2 px-3 py-2.5 rounded-lg bg-accent/5 border border-accent/15">
        <span className="w-1.5 h-1.5 rounded-full bg-accent animate-pulse flex-shrink-0" />
        <span className="text-[11px] font-sans text-foreground">
          <span className="font-medium text-accent">Market brief</span>
          {' '}
          {newsItems.length > 0 ? `${newsItems.length} articles loaded` : 'Loading headlines'}
          {selectedCompany && <span className="text-muted-foreground"> — filtered to {selectedCompany}</span>}
        </span>
      </div>

      {/* ── Tab Navigation ── */}
      <div className="flex items-center gap-1 border-b border-border pb-0">
        {NEWS_TABS.map(tab => (
          <button
            key={tab.key}
            onClick={() => handleTabChange(tab.key)}
            className={`flex items-center gap-1.5 px-3.5 py-2 rounded-t-lg text-xs font-sans transition-colors whitespace-nowrap ${
              activeTab === tab.key
                ? 'bg-secondary text-foreground border border-border border-b-0 -mb-px'
                : 'text-muted-foreground hover:text-foreground hover:bg-secondary/30'
            }`}
          >
            {tab.icon}
            {tab.label}
            {loading && activeTab === tab.key && <RiLoader4Line className="w-3 h-3 animate-spin" />}
          </button>
        ))}
      </div>

      {/* ── Company Filter Chips ── */}
      {Array.isArray(portfolioCompanies) && portfolioCompanies.length > 0 && (
        <div className="flex gap-1.5 overflow-x-auto pb-2" style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}>
          <button
            onClick={() => { setSelectedCompany(null); fetchNews(activeTab, null) }}
            className={`px-2.5 py-1 rounded-full text-xs font-sans whitespace-nowrap cursor-pointer transition-colors border ${selectedCompany === null ? 'bg-accent text-white border-accent' : 'bg-secondary/30 text-muted-foreground border-border hover:border-accent/50 hover:text-foreground'}`}
          >
            All Companies
          </button>
          {portfolioCompanies.map((company: any, idx: number) => {
            const name = company?.name ?? ''
            if (!name) return null
            return (
              <button
                key={idx}
                onClick={() => { setSelectedCompany(name); fetchNews(activeTab, name) }}
                className={`px-2.5 py-1 rounded-full text-xs font-sans whitespace-nowrap cursor-pointer transition-colors border ${selectedCompany === name ? 'bg-accent text-white border-accent' : 'bg-secondary/30 text-muted-foreground border-border hover:border-accent/50 hover:text-foreground'}`}
              >
                {shortName(name)}
              </button>
            )
          })}
        </div>
      )}

      {/* ── Filters Row ── */}
      <div className="flex items-center gap-3 flex-wrap">
        {/* Search */}
        <div className="relative flex-1 min-w-[200px] max-w-[320px]">
          <RiSearchLine className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
          <Input
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search news..."
            className="pl-8 bg-secondary/30 border-border font-sans text-sm h-8"
          />
        </div>

        {/* Category filter */}
        <div className="flex items-center gap-1.5">
          <RiFilterLine className="w-3.5 h-3.5 text-muted-foreground" />
          <select
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
            className="bg-secondary/30 border border-border rounded-md text-xs font-sans text-foreground px-2 py-1.5 focus:outline-none focus:ring-1 focus:ring-accent"
          >
            {categories.map(cat => (
              <option key={cat} value={cat}>{cat === 'all' ? 'All Categories' : cat}</option>
            ))}
          </select>
        </div>

        {/* Source filter */}
        <div className="flex items-center gap-1.5">
          <RiGlobalLine className="w-3.5 h-3.5 text-muted-foreground" />
          <select
            value={selectedSource}
            onChange={(e) => setSelectedSource(e.target.value)}
            className="bg-secondary/30 border border-border rounded-md text-xs font-sans text-foreground px-2 py-1.5 focus:outline-none focus:ring-1 focus:ring-accent"
          >
            {sources.map(src => (
              <option key={src} value={src}>{src === 'all' ? 'All Sources' : src}</option>
            ))}
          </select>
        </div>

        {/* Results count */}
        <span className="text-xs font-sans text-muted-foreground ml-auto">
          {filteredItems.length} article{filteredItems.length !== 1 ? 's' : ''}
        </span>
      </div>

      {/* ── Loading State ── */}
      {loading && (
        <div className="space-y-3">
          <div className="flex items-center gap-3 text-accent p-4 rounded-lg border border-accent/20 bg-accent/5">
            <RiLoader4Line className="w-5 h-5 animate-spin" />
            <div>
              <p className="text-sm font-sans font-medium">Searching free news sources...</p>
              <p className="text-xs font-sans text-muted-foreground mt-0.5">
                Querying FCA, UK Finance, Companies House, Bank of England, Associated Press, City A.M.
              </p>
            </div>
          </div>
          {[1, 2, 3, 4].map(i => (
            <div key={i} className="p-4 rounded-lg border border-border bg-card animate-pulse">
              <div className="flex items-center gap-2 mb-3">
                <div className="h-4 w-16 bg-muted rounded" />
                <div className="h-4 w-20 bg-muted rounded" />
              </div>
              <div className="h-5 w-3/4 bg-muted rounded mb-2" />
              <div className="h-4 w-full bg-muted rounded mb-1" />
              <div className="h-4 w-2/3 bg-muted rounded" />
            </div>
          ))}
        </div>
      )}

      {/* ── Empty State ── */}
      {!loading && filteredItems.length === 0 && newsItems.length === 0 && (
        <div className="text-center py-12">
          <RiNewspaperLine className="w-12 h-12 text-muted-foreground/30 mx-auto mb-3" />
          <p className="text-sm font-sans text-muted-foreground mb-4">No news articles loaded yet.</p>
          <Button onClick={() => fetchNews()} variant="outline" className="font-sans text-sm border-accent text-accent">
            <RiRefreshLine className="w-4 h-4 mr-2" />
            Load Latest News
          </Button>
        </div>
      )}

      {/* ── Filtered empty state ── */}
      {!loading && filteredItems.length === 0 && newsItems.length > 0 && (
        <div className="text-center py-8">
          <RiSearchLine className="w-10 h-10 text-muted-foreground/30 mx-auto mb-3" />
          <p className="text-sm font-sans text-muted-foreground">No articles match your filters.</p>
          <button
            onClick={() => { setSelectedCategory('all'); setSelectedSource('all'); setSearchQuery('') }}
            className="text-xs font-sans text-accent hover:underline mt-2"
          >
            Clear all filters
          </button>
        </div>
      )}

      {/* ── News Article Cards ── */}
      {!loading && filteredItems.length > 0 && (
        <div className="space-y-3">
          {filteredItems.map((item, i) => (
            <Card key={i} className="bg-card border-border hover:border-accent/30 hover:shadow-sm transition-all duration-200 group overflow-hidden">
              <CardContent className="p-4">
                {/* Top row: source + category + sentiment + relevance + date */}
                <div className="flex items-center gap-2 mb-2 flex-wrap">
                  {relevanceDot(item.relevance ?? '')}
                  <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-sans font-medium border ${sourceBadgeClass(item.source)}`}>
                    <RiGlobalLine className="w-2.5 h-2.5" />
                    {item.source}
                  </span>
                  <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-sans font-medium border ${categoryBadgeClass(item.category)}`}>
                    {categoryIcon(item.category)}
                    {item.category}
                  </span>
                  {sentimentBadge(item.sentiment ?? '')}
                  <span className="ml-auto text-xs font-sans text-muted-foreground flex items-center gap-1">
                    <RiTimeLine className="w-3 h-3" />
                    {item.date}
                  </span>
                </div>

                <h3 className="font-serif text-sm font-medium text-foreground mb-1.5 leading-snug group-hover:text-accent transition-colors">
                  <a
                    href={articleHref(item)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="hover:underline"
                  >
                    {item.title}
                  </a>
                </h3>

                {/* Summary */}
                <p className="text-xs font-sans text-muted-foreground leading-relaxed mb-2">
                  {formatInline(item.summary)}
                </p>

                {/* Bottom row: companies + sector + read more */}
                <div className="flex items-center gap-2 flex-wrap">
                  {/* Company tags */}
                  {Array.isArray(item.companies) && item.companies.length > 0 && item.companies.map((company, ci) => {
                    // Check if company is in portfolio
                    const isPortfolio = clientNames.some(cn => cn.toLowerCase() === company.toLowerCase())
                    return (
                      <button
                        key={ci}
                        onClick={() => {
                          if (isPortfolio && onCompanyClick) {
                            const match = portfolioCompanies.find((pc: any) => (pc?.name ?? '').toLowerCase() === company.toLowerCase())
                            if (match) onCompanyClick({ company_name: match.name, name: match.name, sector: match.sector })
                          }
                        }}
                        className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-sans font-medium border transition-colors ${
                          isPortfolio
                            ? 'bg-accent/10 text-accent border-accent/30 hover:bg-accent/20 cursor-pointer'
                            : 'bg-secondary text-muted-foreground border-border cursor-default'
                        }`}
                      >
                        <RiBuilding2Line className="w-2.5 h-2.5" />
                        {company}
                      </button>
                    )
                  })}

                  {/* Sector tag */}
                  {item.sector && (
                    <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-sans text-muted-foreground bg-secondary border border-border">
                      <RiPieChartLine className="w-2.5 h-2.5" />
                      {item.sector}
                    </span>
                  )}

                  <a
                    href={articleHref(item)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="ml-auto inline-flex items-center gap-1 text-xs font-sans text-accent hover:underline transition-colors shrink-0"
                  >
                    Read full article
                    <RiExternalLinkLine className="w-3 h-3" />
                  </a>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* ── Source Attribution Footer ── */}
      {!loading && newsItems.length > 0 && (
        <div className="p-3 rounded-lg border border-border bg-secondary/20">
          <div className="flex items-center gap-1.5 mb-2">
            <RiShieldCheckLine className="w-3.5 h-3.5 text-muted-foreground" />
            <span className="text-xs font-sans text-muted-foreground uppercase tracking-wide font-medium">Sources Used</span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {Array.from(new Set(newsItems.map(item => item.source))).filter(Boolean).sort().map((src, i) => (
              <span
                key={i}
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-sans font-medium border ${sourceBadgeClass(src)}`}
              >
                <RiGlobalLine className="w-2.5 h-2.5" />
                {src}
              </span>
            ))}
          </div>
          <p className="text-[10px] font-sans text-muted-foreground mt-2">
            All news sourced from free, publicly accessible services. No paid or premium data sources used.
          </p>
        </div>
      )}
    </div>
  )
}
