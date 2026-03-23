'use client'

import React, { useState, useCallback, useEffect, useRef, useMemo } from 'react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Separator } from '@/components/ui/separator'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Input } from '@/components/ui/input'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip'
import { callAIAgent } from '@/lib/aiAgent'
import parseLLMJson from '@/lib/jsonParser'
import {
  RiDashboardLine, RiUser3Line, RiSearchEyeLine, RiShieldCheckLine, RiFileTextLine,
  RiRefreshLine, RiLoader4Line, RiMenuLine, RiCloseLine, RiPulseLine,
  RiRobotLine, RiSendPlaneLine, RiChatSmile2Line, RiArrowRightSLine,
  RiGlobalLine, RiArrowLeftSLine, RiArrowRightLine,
  RiSunLine, RiMoonLine, RiNewspaperLine, RiKanbanView2
} from 'react-icons/ri'

import DashboardSection from './sections/DashboardSection'
import Client360Section from './sections/Client360Section'
import ProspectsSection from './sections/ProspectsSection'
import RiskMonitorSection from './sections/RiskMonitorSection'
import AccountPlansSection from './sections/AccountPlansSection'
import NewsSection from './sections/NewsSection'
import PipelineSection from './sections/PipelineSection'

const MANAGER_AGENT_ID = '69b869aea4bc5b5556d8e19b'
const PORTFOLIO_AGENT_ID = '69b8695e07a69b5a224179e0'
const PROSPECT_AGENT_ID = '69b869701a509b54f0c8ce95'
const RISK_AGENT_ID = '69b86981b21591dc4b8e6557'
const WALLET_AGENT_ID = '69b86993e83b9fee4577a7f5'
const CHAT_AGENT_ID = '69b869c10472dd578e2f929a'
const WEB_RESEARCH_AGENT_ID = '69b8e4c461719483452b2061'

// ── Single RM Portfolio Configuration ──────────────────────────
export const RM_NAME = 'Sarah Chen'
export const RM_TITLE = 'Director, Energy & Natural Resources'
export const RM_SECTORS = ['Energy', 'Mining', 'Utilities', 'Industrials']

type NavPage = 'dashboard' | 'client360' | 'prospects' | 'risk' | 'plans' | 'pipeline' | 'news'

const NAV_ITEMS: { key: NavPage; label: string; icon: React.ReactNode }[] = [
  { key: 'dashboard', label: 'Dashboard', icon: <RiDashboardLine className="w-5 h-5" /> },
  { key: 'client360', label: 'Client 360', icon: <RiUser3Line className="w-5 h-5" /> },
  { key: 'prospects', label: 'Prospects', icon: <RiSearchEyeLine className="w-5 h-5" /> },
  { key: 'risk', label: 'Risk Profile', icon: <RiShieldCheckLine className="w-5 h-5" /> },
  { key: 'plans', label: 'Account Plans', icon: <RiFileTextLine className="w-5 h-5" /> },
  { key: 'pipeline', label: 'Pipeline', icon: <RiKanbanView2 className="w-5 h-5" /> },
  { key: 'news', label: 'News', icon: <RiNewspaperLine className="w-5 h-5" /> },
]

type TopCategory = 'revenue' | 'portfolio' | 'pipeline' | 'risk_category'

const TOP_CATEGORIES: { key: TopCategory; label: string; pages: NavPage[]; icon: React.ReactNode }[] = [
  { key: 'revenue', label: 'Revenue', pages: ['dashboard', 'plans'], icon: <RiDashboardLine className="w-4 h-4" /> },
  { key: 'portfolio', label: 'Portfolio', pages: ['client360', 'prospects'], icon: <RiUser3Line className="w-4 h-4" /> },
  { key: 'pipeline', label: 'Pipeline', pages: ['pipeline', 'news'], icon: <RiKanbanView2 className="w-4 h-4" /> },
  { key: 'risk_category', label: 'Risk', pages: ['risk'], icon: <RiShieldCheckLine className="w-4 h-4" /> },
]

const AGENTS = [
  { id: MANAGER_AGENT_ID, name: 'Dashboard Coordinator', purpose: `Orchestrates for ${RM_NAME}` },
  { id: PORTFOLIO_AGENT_ID, name: 'Portfolio Analyst', purpose: 'Portfolio analysis & metrics' },
  { id: PROSPECT_AGENT_ID, name: 'Prospect Identifier', purpose: 'New client identification' },
  { id: RISK_AGENT_ID, name: 'Risk & Opportunity', purpose: 'Risk signals & opportunities' },
  { id: WALLET_AGENT_ID, name: 'Wallet Estimator', purpose: 'Wallet share estimation' },
  { id: CHAT_AGENT_ID, name: 'Client360 Chat', purpose: 'Conversational Q&A' },
  { id: WEB_RESEARCH_AGENT_ID, name: 'Web Research', purpose: 'KB + Web search (Perplexity)' },
]

// ── Portfolio Company Data (from uk30_portfolio_companies.json) ──────────────

export interface PortfolioCompany {
  id: number; name: string; ticker: string; index: string; sector: string; sub_sector: string;
  hq_city: string; company_number: string; website: string; employees: number;
  annual_revenue_gbp_bn: number; market_cap_gbp_bn: number; ebitda_gbp_bn: number | null;
  net_debt_gbp_bn: number | null; sp_rating: string; moodys_rating: string; fitch_rating: string;
  rating_outlook: string; leverage_ratio: number | null; signal: string; signal_type: string;
  key_contacts: { role: string; name: string }[];
  existing_products_likely: string[]; banking_needs: string[];
  top_opportunities: { opportunity: string; confidence_pct: number; revenue_potential_gbp: string; rationale: string }[];
  risks: string[]; wallet_estimate_gbp_m: number; bank_share_est_pct: number;
  cross_sell_gap_gbp_m: number; strategic_importance: string; rm_notes: string;
  products_not_held: string[]; upcoming_events: string[]; annual_review_due: string;
}

export const PORTFOLIO_COMPANIES: PortfolioCompany[] = [
  { id:1, name:'BP plc', ticker:'BP.L', index:'FTSE 100', sector:'Energy', sub_sector:'Integrated Oil & Gas', hq_city:'London', company_number:'00102498', website:'https://www.bp.com', employees:87000, annual_revenue_gbp_bn:168, market_cap_gbp_bn:65, ebitda_gbp_bn:22.4, net_debt_gbp_bn:18.1, sp_rating:'BBB+', moodys_rating:'Baa1', fitch_rating:'BBB+', rating_outlook:'Stable', leverage_ratio:0.81, signal:'Cross-sell', signal_type:'opportunity', key_contacts:[{role:'CFO',name:'Kate Thomson'},{role:'Group Treasurer',name:'TBC'}], existing_products_likely:['Revolving Credit Facility','Trade Finance – Letters of Credit','FX Hedging','Interest Rate Swap','Commodity Hedging'], banking_needs:['Large syndicated RCF','Commodity and FX hedging','Trade finance for crude oil','ESG-linked facility refinancing','Interest rate swaps'], top_opportunities:[{opportunity:'ESG-linked RCF refinancing',confidence_pct:82,revenue_potential_gbp:'£2–4M',rationale:'Net zero by 2050, ESG-linked margin ratchet'},{opportunity:'Commodity hedging expansion',confidence_pct:71,revenue_potential_gbp:'£1–2M annually',rationale:'Oil price volatility increasing hedging appetite'},{opportunity:'Supply chain finance',confidence_pct:65,revenue_potential_gbp:'£500K–1M annually',rationale:'Trading division large supplier network'}], risks:['Energy transition headwinds','Oil price volatility','Concentration risk in Energy'], wallet_estimate_gbp_m:38, bank_share_est_pct:12, cross_sell_gap_gbp_m:4.5, strategic_importance:'Very High', rm_notes:'Massive trade finance and FX hedging wallet. ESG-linked lending opportunity.', products_not_held:['ESG-Linked Loan','Supply Chain Finance'], upcoming_events:['Q2 2026 results','Strategy update H2 2026'], annual_review_due:'2026-Q3' },
  { id:2, name:'Shell plc', ticker:'SHEL.L', index:'FTSE 100', sector:'Energy', sub_sector:'Integrated Oil & Gas', hq_city:'London', company_number:'04366849', website:'https://www.shell.com', employees:93000, annual_revenue_gbp_bn:263, market_cap_gbp_bn:160, ebitda_gbp_bn:42, net_debt_gbp_bn:30, sp_rating:'AA-', moodys_rating:'Aa2', fitch_rating:'AA-', rating_outlook:'Stable', leverage_ratio:0.71, signal:'Featured', signal_type:'active', key_contacts:[{role:'CFO',name:'Sinead Gorman'}], existing_products_likely:['Syndicated RCF','Trade Finance','FX Hedging','Interest Rate Swap','Commodity Hedging','Cash Management'], banking_needs:['Large multi-currency syndicated RCF','Commodity price hedging','FX hedging across 70+ currencies','ESG/Transition-linked facilities'], top_opportunities:[{opportunity:'LNG trade finance expansion',confidence_pct:80,revenue_potential_gbp:'£3–5M annually',rationale:'Shell LNG business growing'},{opportunity:'Margin compression monitoring',confidence_pct:75,revenue_potential_gbp:'£500K annually',rationale:'Interest margins declining, currently 5.1%'}], risks:['Margin compression on existing facilities','Energy transition forcing changes','Regulatory risk from windfall taxes'], wallet_estimate_gbp_m:55, bank_share_est_pct:10, cross_sell_gap_gbp_m:6, strategic_importance:'Very High', rm_notes:'Premium anchor relationship. Margin compression risk — set alert at 4.8%.', products_not_held:['ESG-Linked Loan'], upcoming_events:['Q2 2026 earnings','Capital markets day'], annual_review_due:'2026-Q2' },
  { id:3, name:'Centrica plc', ticker:'CNA.L', index:'FTSE 100', sector:'Energy', sub_sector:'Integrated Gas & Services', hq_city:'Windsor', company_number:'03033654', website:'https://www.centrica.com', employees:22000, annual_revenue_gbp_bn:28, market_cap_gbp_bn:6.8, ebitda_gbp_bn:2.8, net_debt_gbp_bn:1.4, sp_rating:'BBB', moodys_rating:'Baa2', fitch_rating:'BBB', rating_outlook:'Stable', leverage_ratio:0.5, signal:'Opportunity', signal_type:'opportunity', key_contacts:[{role:'CFO',name:'Russell O\'Brien'}], existing_products_likely:['Revolving Credit Facility','Interest Rate Swap'], banking_needs:['Working capital RCF','Commodity hedging','Interest rate management','Capex financing for energy storage'], top_opportunities:[{opportunity:'Energy storage capex facility',confidence_pct:70,revenue_potential_gbp:'£800K annually',rationale:'Investing in battery energy storage'},{opportunity:'Rate/commodity hedging',confidence_pct:74,revenue_potential_gbp:'£400K annually',rationale:'Volatile gas prices and SONIA movements'}], risks:['Regulatory risk from UK energy price cap','Gas price volatility','Customer attrition risk'], wallet_estimate_gbp_m:14, bank_share_est_pct:18, cross_sell_gap_gbp_m:2.5, strategic_importance:'Medium', rm_notes:'British Gas parent. Energy storage investment cycle creating new capex financing needs.', products_not_held:['ESG-Linked Loan','Supply Chain Finance','Asset Finance'], upcoming_events:['FY 2026 results'], annual_review_due:'2026-Q4' },
  { id:4, name:'BAE Systems plc', ticker:'BA.L', index:'FTSE 100', sector:'Industrials', sub_sector:'Defence & Aerospace', hq_city:'London', company_number:'01470151', website:'https://www.baesystems.com', employees:100000, annual_revenue_gbp_bn:25, market_cap_gbp_bn:39, ebitda_gbp_bn:2.9, net_debt_gbp_bn:2.1, sp_rating:'BBB+', moodys_rating:'Baa1', fitch_rating:'BBB+', rating_outlook:'Positive', leverage_ratio:0.72, signal:'Trade Finance', signal_type:'opportunity', key_contacts:[{role:'CFO',name:'Brad Greve'}], existing_products_likely:['Revolving Credit Facility','Trade Finance – Letters of Credit','FX Hedging','Interest Rate Swap'], banking_needs:['Letters of credit for government exports','Multi-currency RCF','FX hedging USD-heavy contracts','Working capital financing'], top_opportunities:[{opportunity:'Export credit trade finance expansion',confidence_pct:85,revenue_potential_gbp:'£2M annually',rationale:'NATO spending increases, AUKUS submarine programme'},{opportunity:'USD FX hedging programme expansion',confidence_pct:78,revenue_potential_gbp:'£1.2M annually',rationale:'65%+ revenues in USD vs GBP cost base'}], risks:['Government spending constraints','Long payment cycles on government contracts'], wallet_estimate_gbp_m:22, bank_share_est_pct:15, cross_sell_gap_gbp_m:3.8, strategic_importance:'High', rm_notes:'Defence spending boom. AUKUS nuclear submarine programme is multi-decade financing mandate. Rating on positive watch.', products_not_held:['Supply Chain Finance','ESG-Linked Loan'], upcoming_events:['H1 2026 results','AUKUS milestone'], annual_review_due:'2026-Q3' },
  { id:5, name:'Rolls-Royce Holdings plc', ticker:'RR.L', index:'FTSE 100', sector:'Industrials', sub_sector:'Aerospace Engines', hq_city:'London', company_number:'01003142', website:'https://www.rolls-royce.com', employees:42000, annual_revenue_gbp_bn:15, market_cap_gbp_bn:31, ebitda_gbp_bn:2.4, net_debt_gbp_bn:0.7, sp_rating:'BBB-', moodys_rating:'Baa3', fitch_rating:'BB+', rating_outlook:'Positive', leverage_ratio:0.29, signal:'Recovery Play', signal_type:'watch', key_contacts:[{role:'CEO',name:'Tufan Erginbilgic'},{role:'CFO',name:'Helen McCabe'}], existing_products_likely:['Revolving Credit Facility','FX Hedging','Interest Rate Swap'], banking_needs:['RCF refinancing at improved terms','USD FX hedging','Capex financing for SMR programme','ESG-linked facilities'], top_opportunities:[{opportunity:'Investment-grade upgrade RCF refinancing',confidence_pct:80,revenue_potential_gbp:'£1.5M + £600K annually',rationale:'Dramatic credit profile improvement, rating upgrade likely'},{opportunity:'SMR project finance advisory',confidence_pct:55,revenue_potential_gbp:'£2–5M',rationale:'UK government-backed SMR programme'}], risks:['Aviation sector recovery slower than expected','Supply chain constraints','SMR planning delays'], wallet_estimate_gbp_m:12, bank_share_est_pct:20, cross_sell_gap_gbp_m:2.2, strategic_importance:'High', rm_notes:'Dramatic turnaround under Erginbilgic. Net debt nearly eliminated. SMR programme is decade-long financing opportunity.', products_not_held:['ESG-Linked Loan','Project Finance','Supply Chain Finance'], upcoming_events:['H1 2026 results','SMR planning decision','Potential rating upgrade'], annual_review_due:'2026-Q2' },
  { id:6, name:'Smiths Group plc', ticker:'SMIN.L', index:'FTSE 100', sector:'Industrials', sub_sector:'Diversified Industrial Tech', hq_city:'London', company_number:'00137013', website:'https://www.smiths.com', employees:14000, annual_revenue_gbp_bn:3.1, market_cap_gbp_bn:4.2, ebitda_gbp_bn:0.62, net_debt_gbp_bn:0.45, sp_rating:'BBB-', moodys_rating:'Baa3', fitch_rating:'BBB-', rating_outlook:'Stable', leverage_ratio:0.73, signal:'M&A Activity', signal_type:'opportunity', key_contacts:[{role:'CEO',name:'Roland Carter'},{role:'CFO',name:'Clare Stephenson'}], existing_products_likely:['Revolving Credit Facility','FX Hedging'], banking_needs:['Acquisition financing','Disposal proceeds management','Cash management across restructured group','FX hedging'], top_opportunities:[{opportunity:'Post-restructuring acquisition facility',confidence_pct:68,revenue_potential_gbp:'£800K',rationale:'Reshaping portfolio — each bolt-on creates mandate'},{opportunity:'Group cash management consolidation',confidence_pct:72,revenue_potential_gbp:'£300K annually',rationale:'Simplified group structure creates cash pooling opportunity'}], risks:['Portfolio restructuring may reduce wallet','US tariff risk on detection equipment'], wallet_estimate_gbp_m:6.5, bank_share_est_pct:22, cross_sell_gap_gbp_m:1.2, strategic_importance:'Medium', rm_notes:'Active portfolio reshaping creates recurring M&A financing mandates.', products_not_held:['Cash Management','Interest Rate Swap'], upcoming_events:['Full year results July 2026'], annual_review_due:'2026-Q3' },
  { id:7, name:'Unilever plc', ticker:'ULVR.L', index:'FTSE 100', sector:'Consumer', sub_sector:'FMCG – Personal Care', hq_city:'London', company_number:'00041424', website:'https://www.unilever.com', employees:128000, annual_revenue_gbp_bn:52, market_cap_gbp_bn:91, ebitda_gbp_bn:10.2, net_debt_gbp_bn:9.8, sp_rating:'A-', moodys_rating:'A1', fitch_rating:'A-', rating_outlook:'Stable', leverage_ratio:0.96, signal:'SCF Anchor', signal_type:'opportunity', key_contacts:[{role:'CFO',name:'Fernando Fernandez'}], existing_products_likely:['Syndicated RCF','Supply Chain Finance','FX Hedging','Trade Finance','Cash Management','Interest Rate Swap','ESG-Linked Loan'], banking_needs:['Massive global SCF programme','Multi-currency FX hedging','ESG-linked facilities','Ice cream demerger financing'], top_opportunities:[{opportunity:'Ice cream demerger financing',confidence_pct:85,revenue_potential_gbp:'£3–5M',rationale:'Standalone entity needs new RCF, trade finance, treasury infrastructure'},{opportunity:'SCF programme expansion – emerging markets',confidence_pct:78,revenue_potential_gbp:'£2M annually',rationale:'Asia and Africa SCF deepening'}], risks:['Ice cream demerger reduces group size','Emerging market FX volatility'], wallet_estimate_gbp_m:85, bank_share_est_pct:8, cross_sell_gap_gbp_m:12, strategic_importance:'Very High', rm_notes:'Enormous SCF, FX, and ESG-lending wallet. Ice cream demerger is significant new business trigger.', products_not_held:[], upcoming_events:['Ice cream demerger completion','H1 2026 results'], annual_review_due:'2026-Q1' },
  { id:8, name:'Reckitt Benckiser Group plc', ticker:'RKT.L', index:'FTSE 100', sector:'Consumer', sub_sector:'FMCG – Health & Hygiene', hq_city:'Slough', company_number:'00078415', website:'https://www.reckitt.com', employees:43000, annual_revenue_gbp_bn:14, market_cap_gbp_bn:27, ebitda_gbp_bn:3.5, net_debt_gbp_bn:5.2, sp_rating:'BBB+', moodys_rating:'Baa1', fitch_rating:'BBB+', rating_outlook:'Stable', leverage_ratio:1.49, signal:'Cross-sell', signal_type:'opportunity', key_contacts:[{role:'CEO',name:'Kris Licht'},{role:'CFO',name:'Shannon Eisenhardt'}], existing_products_likely:['Syndicated RCF','FX Hedging','Interest Rate Swap','Trade Finance'], banking_needs:['M&A acquisition financing','Supply chain finance','Multi-currency FX hedging','Legal/litigation reserve financing'], top_opportunities:[{opportunity:'Supply chain finance programme',confidence_pct:76,revenue_potential_gbp:'£900K annually',rationale:'Large emerging market supplier base without SCF'},{opportunity:'Nutrition business disposal financing',confidence_pct:62,revenue_potential_gbp:'£2M advisory fee',rationale:'Likely to exit infant nutrition business'}], risks:['US infant formula litigation','Portfolio restructuring pace'], wallet_estimate_gbp_m:24, bank_share_est_pct:16, cross_sell_gap_gbp_m:4, strategic_importance:'High', rm_notes:'Global FMCG with complex multi-currency exposure. Litigation liability on Mead Johnson is key credit watch.', products_not_held:['Supply Chain Finance','Cash Management'], upcoming_events:['H1 2026 results','Nutrition review'], annual_review_due:'2026-Q2' },
  { id:9, name:'J Sainsbury\'s plc', ticker:'SBRY.L', index:'FTSE 100', sector:'Consumer', sub_sector:'Food Retail', hq_city:'London', company_number:'00185647', website:'https://www.sainsburys.co.uk', employees:148000, annual_revenue_gbp_bn:32, market_cap_gbp_bn:4.5, ebitda_gbp_bn:1.9, net_debt_gbp_bn:5.8, sp_rating:'BBB-', moodys_rating:'Baa3', fitch_rating:'BBB-', rating_outlook:'Stable', leverage_ratio:3.05, signal:'SCF', signal_type:'opportunity', key_contacts:[{role:'CEO',name:'Simon Roberts'},{role:'CFO',name:'Blathnaid Bergin'}], existing_products_likely:['Revolving Credit Facility','Supply Chain Finance','Cash Management'], banking_needs:['Working capital RCF','Supplier SCF programme','Insurance and card acquiring','Property portfolio financing'], top_opportunities:[{opportunity:'Expanded supplier SCF programme',confidence_pct:82,revenue_potential_gbp:'£1.2M annually',rationale:'10,000+ UK food suppliers eligible for SCF'},{opportunity:'Sale and leaseback property financing',confidence_pct:58,revenue_potential_gbp:'£2M advisory fee',rationale:'Owns significant freehold retail estate'}], risks:['Grocery market share pressure from Aldi/Lidl','High leverage ratio (3.05x)','Consumer spending squeeze'], wallet_estimate_gbp_m:16, bank_share_est_pct:20, cross_sell_gap_gbp_m:2.5, strategic_importance:'Medium', rm_notes:'UK No.2 grocer. Cyclically resilient. Leverage on higher end — monitor covenant headroom.', products_not_held:['Trade Finance','FX Hedging'], upcoming_events:['Full year results May 2026'], annual_review_due:'2026-Q3' },
  { id:10, name:'Burberry Group plc', ticker:'BRBY.L', index:'FTSE 100', sector:'Consumer', sub_sector:'Luxury Fashion', hq_city:'London', company_number:'00162636', website:'https://www.burberryplc.com', employees:9000, annual_revenue_gbp_bn:2.8, market_cap_gbp_bn:3.1, ebitda_gbp_bn:0.44, net_debt_gbp_bn:0.52, sp_rating:'BBB', moodys_rating:'Baa2', fitch_rating:'NR', rating_outlook:'Negative', leverage_ratio:1.18, signal:'FX Hedging', signal_type:'opportunity', key_contacts:[{role:'CEO',name:'Joshua Schulman'},{role:'CFO',name:'Zesty Nkosi'}], existing_products_likely:['Revolving Credit Facility','FX Hedging'], banking_needs:['FX hedging (JPY, CNY, EUR, USD)','Trade finance for luxury goods','Working capital RCF','Cash management for Asian wholesale'], top_opportunities:[{opportunity:'FX hedging programme deepening',confidence_pct:86,revenue_potential_gbp:'£600K annually',rationale:'60%+ revenues in Asia and Americas'},{opportunity:'Trade finance – Asia distribution',confidence_pct:65,revenue_potential_gbp:'£350K annually',rationale:'Complex multi-tier distribution in Japan, Korea, China'}], risks:['Luxury demand slowdown in China','Negative rating outlook','Brand repositioning risk'], wallet_estimate_gbp_m:7, bank_share_est_pct:24, cross_sell_gap_gbp_m:1.4, strategic_importance:'Medium', rm_notes:'Iconic UK luxury brand undergoing turnaround. Premium brand banking relationship with reputational value.', products_not_held:['Trade Finance – Letters of Credit','Cash Management'], upcoming_events:['Full year results May 2026'], annual_review_due:'2026-Q3' },
  { id:11, name:'Vodafone Group plc', ticker:'VOD.L', index:'FTSE 100', sector:'Technology', sub_sector:'Telecoms', hq_city:'Newbury', company_number:'01833679', website:'https://www.vodafone.com', employees:97000, annual_revenue_gbp_bn:36, market_cap_gbp_bn:14, ebitda_gbp_bn:11, net_debt_gbp_bn:33, sp_rating:'BBB-', moodys_rating:'Baa2', fitch_rating:'BBB-', rating_outlook:'Stable', leverage_ratio:3.0, signal:'Refi Pipeline', signal_type:'watch', key_contacts:[{role:'CEO',name:'Margherita Della Valle'},{role:'CFO',name:'Luka Mucic'}], existing_products_likely:['Syndicated RCF','EUR/USD Bonds','FX Hedging','Interest Rate Swap','Cash Management'], banking_needs:['Multi-currency syndicated RCF','EUR/USD bond refinancing','FX hedging across 20+ markets','Three UK merger financing'], top_opportunities:[{opportunity:'Three UK merger debt structuring',confidence_pct:88,revenue_potential_gbp:'£5–8M',rationale:'Vodafone/Three merger approved. Integration financing mandate.'},{opportunity:'Bond refinancing – maturing EUR debt',confidence_pct:82,revenue_potential_gbp:'£2–3M annually',rationale:'Large and frequent bond issuance calendar'}], risks:['High leverage (3.0x) post-Three merger','Competition from BT, Sky','Macro risk in emerging markets'], wallet_estimate_gbp_m:48, bank_share_est_pct:7, cross_sell_gap_gbp_m:8, strategic_importance:'Very High', rm_notes:'One of the most active corporate debt issuers in EMEA. Three UK merger creates landmark financing mandate.', products_not_held:['Supply Chain Finance'], upcoming_events:['Three UK merger completion','H1 2026 results'], annual_review_due:'2026-Q2' },
  { id:12, name:'Sage Group plc', ticker:'SGE.L', index:'FTSE 100', sector:'Technology', sub_sector:'Business Software (SaaS)', hq_city:'Newcastle upon Tyne', company_number:'02231246', website:'https://www.sage.com', employees:14000, annual_revenue_gbp_bn:2.2, market_cap_gbp_bn:10, ebitda_gbp_bn:0.56, net_debt_gbp_bn:0.42, sp_rating:'BBB', moodys_rating:'Baa2', fitch_rating:'NR', rating_outlook:'Stable', leverage_ratio:0.75, signal:'M&A Target', signal_type:'opportunity', key_contacts:[{role:'CEO',name:'Steve Hare'},{role:'CFO',name:'Jonathan Howell'}], existing_products_likely:['Revolving Credit Facility','FX Hedging'], banking_needs:['Bolt-on acquisition facility','USD/EUR revenue hedging','Share buyback financing','Working capital RCF'], top_opportunities:[{opportunity:'Acquisition financing – cloud capabilities',confidence_pct:72,revenue_potential_gbp:'£800K',rationale:'Acquiring cloud-native capabilities to accelerate SaaS transition'},{opportunity:'USD FX hedging programme',confidence_pct:68,revenue_potential_gbp:'£300K annually',rationale:'North American revenues growing as proportion'}], risks:['Competition from Microsoft, Intuit, Xero','SaaS transition reducing near-term cash conversion'], wallet_estimate_gbp_m:8, bank_share_est_pct:25, cross_sell_gap_gbp_m:1.5, strategic_importance:'Medium', rm_notes:'UK-listed SaaS leader. Rapidly shifting to cloud. Clean balance sheet gives significant M&A capacity.', products_not_held:['Interest Rate Swap','Cash Management'], upcoming_events:['H1 2026 results'], annual_review_due:'2026-Q4' },
  { id:13, name:'Halma plc', ticker:'HLMA.L', index:'FTSE 100', sector:'Technology', sub_sector:'Safety & Detection Technology', hq_city:'Amersham', company_number:'00040932', website:'https://www.halma.com', employees:7500, annual_revenue_gbp_bn:2.4, market_cap_gbp_bn:9.5, ebitda_gbp_bn:0.58, net_debt_gbp_bn:0.65, sp_rating:'BBB+', moodys_rating:'Baa1', fitch_rating:'NR', rating_outlook:'Stable', leverage_ratio:1.12, signal:'Acquisition Finance', signal_type:'opportunity', key_contacts:[{role:'CEO',name:'Marc Ronchetti'},{role:'CFO',name:'Andrea Ibarra'}], existing_products_likely:['Revolving Credit Facility','FX Hedging','Interest Rate Swap'], banking_needs:['Recurring acquisition RCF drawdowns','Multi-currency treasury','Cash management across 45+ subsidiaries','ESG reporting-linked facilities'], top_opportunities:[{opportunity:'Dedicated acquisition finance facility',confidence_pct:88,revenue_potential_gbp:'£1.2M annually',rationale:'Business model is 2–3 acquisitions per year'},{opportunity:'Cash management consolidation for subsidiaries',confidence_pct:75,revenue_potential_gbp:'£400K annually',rationale:'45+ subsidiaries, notional pooling opportunity'}], risks:['Acquisition pipeline drying up','Integration risk'], wallet_estimate_gbp_m:10, bank_share_est_pct:28, cross_sell_gap_gbp_m:1.8, strategic_importance:'High', rm_notes:'Business model built on serial acquisitions. One of the most consistent acquisition finance clients on the FTSE.', products_not_held:['Cash Management','Supply Chain Finance'], upcoming_events:['Full year results June 2026'], annual_review_due:'2026-Q3' },
  { id:14, name:'HSBC Holdings plc', ticker:'HSBA.L', index:'FTSE 100', sector:'Financial Services', sub_sector:'Global Banking', hq_city:'London', company_number:'00617987', website:'https://www.hsbc.com', employees:222000, annual_revenue_gbp_bn:39, market_cap_gbp_bn:118, ebitda_gbp_bn:null, net_debt_gbp_bn:null, sp_rating:'A+', moodys_rating:'Aa3', fitch_rating:'AA-', rating_outlook:'Stable', leverage_ratio:null, signal:'FI Relationship', signal_type:'opportunity', key_contacts:[{role:'CEO',name:'Georges Elhedery'},{role:'CFO',name:'Pam Kaur'}], existing_products_likely:['Interbank Liquidity Lines','Repo Facilities','FX Lines','Correspondent Banking'], banking_needs:['Interbank liquidity lines','Correspondent banking','FX and rates lines','Co-lending on large syndications'], top_opportunities:[{opportunity:'Interbank liquidity facility expansion',confidence_pct:78,revenue_potential_gbp:'£2.5M annually',rationale:'Global footprint creates interbank demand'},{opportunity:'Co-lending on large UK corporate syndications',confidence_pct:65,revenue_potential_gbp:'£1M+ per deal',rationale:'Participates in large FTSE 100 syndications'}], risks:['Competitor overlap on common corporate clients','Geopolitical risk from Hong Kong/China','Regulatory capital requirements'], wallet_estimate_gbp_m:42, bank_share_est_pct:5, cross_sell_gap_gbp_m:6, strategic_importance:'Very High', rm_notes:'Financial institution relationship. Interbank liquidity lines, repo facilities, and correspondent banking revenues.', products_not_held:[], upcoming_events:['Q2 2026 results'], annual_review_due:'2026-Q2' },
  { id:15, name:'Legal & General Group plc', ticker:'LGEN.L', index:'FTSE 100', sector:'Financial Services', sub_sector:'Insurance & Asset Management', hq_city:'London', company_number:'01417162', website:'https://www.legalandgeneral.com', employees:10000, annual_revenue_gbp_bn:8.2, market_cap_gbp_bn:13, ebitda_gbp_bn:null, net_debt_gbp_bn:null, sp_rating:'A', moodys_rating:'A1', fitch_rating:'A+', rating_outlook:'Stable', leverage_ratio:null, signal:'Bulk Annuity', signal_type:'opportunity', key_contacts:[{role:'CEO',name:'António Simões'},{role:'CFO',name:'Jeff Davies'}], existing_products_likely:['Repo Facilities','Credit Facilities','FX Lines','Structured Products'], banking_needs:['Repo and liquidity management','Structured products for BPA','Credit facilities for LGIM','Infrastructure debt financing'], top_opportunities:[{opportunity:'BPA-backing infrastructure credit',confidence_pct:82,revenue_potential_gbp:'£3M annually',rationale:'UK largest BPA provider. Co-origination opportunity.'},{opportunity:'LGIM cash management and liquidity',confidence_pct:71,revenue_potential_gbp:'£1.5M annually',rationale:'LGIM manages £1.3T+ AUM'}], risks:['Interest rate sensitivity','Credit spread widening'], wallet_estimate_gbp_m:35, bank_share_est_pct:9, cross_sell_gap_gbp_m:7, strategic_importance:'Very High', rm_notes:'UK largest BPA provider. Growing rapidly as DB pension schemes de-risk.', products_not_held:[], upcoming_events:['H1 2026 results'], annual_review_due:'2026-Q2' },
  { id:16, name:'Aviva plc', ticker:'AV.L', index:'FTSE 100', sector:'Financial Services', sub_sector:'Life & General Insurance', hq_city:'London', company_number:'02468686', website:'https://www.aviva.com', employees:22000, annual_revenue_gbp_bn:8.8, market_cap_gbp_bn:10, ebitda_gbp_bn:null, net_debt_gbp_bn:4.2, sp_rating:'A-', moodys_rating:'A2', fitch_rating:'A-', rating_outlook:'Stable', leverage_ratio:null, signal:'Wealth Management', signal_type:'opportunity', key_contacts:[{role:'CEO',name:'Jason Windsor'},{role:'CFO',name:'Charlotte Jones'}], existing_products_likely:['Revolving Credit Facility','Repo Facilities','FX Lines','Cash Management'], banking_needs:['Acquisition financing for wealth M&A','Corporate lending','Repo and liquidity','FX for international reinsurance'], top_opportunities:[{opportunity:'Acquisition financing – wealth management consolidation',confidence_pct:78,revenue_potential_gbp:'£2M',rationale:'Consolidating in UK wealth management. Recent acquisitions of AIG Life, Succession Wealth.'},{opportunity:'Group treasury cash management',confidence_pct:70,revenue_potential_gbp:'£800K annually',rationale:'Simplified group structure rationalising banking relationships'}], risks:['UK motor insurance claims inflation','Integration risk from multiple acquisitions'], wallet_estimate_gbp_m:18, bank_share_est_pct:15, cross_sell_gap_gbp_m:3.5, strategic_importance:'High', rm_notes:'Restructuring complete. Now growing via acquisitions in wealth management.', products_not_held:['Supply Chain Finance'], upcoming_events:['H1 2026 results'], annual_review_due:'2026-Q3' },
  { id:17, name:'3i Group plc', ticker:'III.L', index:'FTSE 100', sector:'Financial Services', sub_sector:'Private Equity', hq_city:'London', company_number:'01142830', website:'https://www.3i.com', employees:310, annual_revenue_gbp_bn:4.1, market_cap_gbp_bn:27, ebitda_gbp_bn:null, net_debt_gbp_bn:null, sp_rating:'A-', moodys_rating:'A3', fitch_rating:'A-', rating_outlook:'Stable', leverage_ratio:null, signal:'NAV Facility', signal_type:'opportunity', key_contacts:[{role:'CEO',name:'Simon Borrows'},{role:'CFO',name:'Rajesh Choithramani'}], existing_products_likely:['NAV Facility','Subscription Line','FX Hedging','Cash Management'], banking_needs:['NAV facility backed by Action holding','EUR/GBP FX hedging','Co-investment financing','Subscription line credit facility'], top_opportunities:[{opportunity:'Enlarged NAV facility – Action growth',confidence_pct:85,revenue_potential_gbp:'£3M annually',rationale:'Action growing at 15%+ revenue CAGR'},{opportunity:'New fund subscription line',confidence_pct:72,revenue_potential_gbp:'£1.2M annually',rationale:'Raising new infrastructure and PE capital'}], risks:['Concentration risk — Action ~65% of NAV','European consumer spending slowdown','EUR/GBP FX risk'], wallet_estimate_gbp_m:22, bank_share_est_pct:18, cross_sell_gap_gbp_m:4, strategic_importance:'High', rm_notes:'FTSE 100 PE firm anchored by Action — Europe fastest growing non-food discount retailer.', products_not_held:[], upcoming_events:['Annual results May 2026'], annual_review_due:'2026-Q2' },
  { id:18, name:'AstraZeneca plc', ticker:'AZN.L', index:'FTSE 100', sector:'Healthcare', sub_sector:'Pharmaceuticals', hq_city:'Cambridge', company_number:'02723534', website:'https://www.astrazeneca.com', employees:83000, annual_revenue_gbp_bn:45, market_cap_gbp_bn:176, ebitda_gbp_bn:14.2, net_debt_gbp_bn:12, sp_rating:'A-', moodys_rating:'A3', fitch_rating:'A-', rating_outlook:'Stable', leverage_ratio:0.85, signal:'R&D Financing', signal_type:'opportunity', key_contacts:[{role:'CEO',name:'Pascal Soriot'},{role:'CFO',name:'Aradhana Sarin'}], existing_products_likely:['Syndicated RCF','FX Hedging','Interest Rate Swap','Trade Finance','Cash Management'], banking_needs:['Large M&A acquisition financing','USD FX hedging','API and clinical supply chain trade finance','ESG-linked facilities','R&D partnership financing'], top_opportunities:[{opportunity:'Next major acquisition financing',confidence_pct:82,revenue_potential_gbp:'£5–10M per deal',rationale:'Most active M&A acquirer in global pharma'},{opportunity:'USD FX hedging deepening',confidence_pct:88,revenue_potential_gbp:'£2M annually',rationale:'90%+ revenues in USD vs GBP/SEK cost base'}], risks:['US drug pricing regulation','Patent cliff risk post-2028','Clinical trial failure risk'], wallet_estimate_gbp_m:65, bank_share_est_pct:6, cross_sell_gap_gbp_m:10, strategic_importance:'Very High', rm_notes:'UK largest company by market cap. Massive FX hedging programme. Frequent large M&A.', products_not_held:['ESG-Linked Loan','Supply Chain Finance'], upcoming_events:['Q2 2026 results','ASCO conference'], annual_review_due:'2026-Q1' },
  { id:19, name:'GSK plc', ticker:'GSK.L', index:'FTSE 100', sector:'Healthcare', sub_sector:'Pharmaceuticals & Vaccines', hq_city:'London', company_number:'03888792', website:'https://www.gsk.com', employees:70000, annual_revenue_gbp_bn:30, market_cap_gbp_bn:53, ebitda_gbp_bn:8.9, net_debt_gbp_bn:12.5, sp_rating:'BBB+', moodys_rating:'Baa1', fitch_rating:'BBB+', rating_outlook:'Stable', leverage_ratio:1.4, signal:'Post-Haleon Refi', signal_type:'watch', key_contacts:[{role:'CEO',name:'Emma Walmsley'},{role:'CFO',name:'Julie Brown'}], existing_products_likely:['Syndicated RCF','FX Hedging','Interest Rate Swap','Trade Finance'], banking_needs:['Post-Haleon debt optimisation','USD FX hedging','Supply chain trade finance','ESG-linked RCF','M&A acquisition financing'], top_opportunities:[{opportunity:'Post-Haleon capital structure refinancing',confidence_pct:78,revenue_potential_gbp:'£3–4M',rationale:'Actively optimising capital structure and refinancing legacy debt'},{opportunity:'ESG-linked RCF – vaccine access KPIs',confidence_pct:70,revenue_potential_gbp:'£1.5M',rationale:'World-leading sustainability commitments including vaccine access'}], risks:['Zantac litigation liability','US drug pricing reform','R&D pipeline concentration risk'], wallet_estimate_gbp_m:32, bank_share_est_pct:10, cross_sell_gap_gbp_m:5, strategic_importance:'High', rm_notes:'Post-demerger capital structure being optimised. Monitor Zantac litigation as key credit watch item.', products_not_held:['ESG-Linked Loan','Supply Chain Finance'], upcoming_events:['H1 2026 results','Zantac litigation update'], annual_review_due:'2026-Q3' },
  { id:20, name:'Smith+Nephew plc', ticker:'SN.L', index:'FTSE 100', sector:'Healthcare', sub_sector:'Medical Devices', hq_city:'London', company_number:'00324357', website:'https://www.smith-nephew.com', employees:18000, annual_revenue_gbp_bn:5.2, market_cap_gbp_bn:8.2, ebitda_gbp_bn:1.04, net_debt_gbp_bn:1.9, sp_rating:'BBB', moodys_rating:'Baa2', fitch_rating:'NR', rating_outlook:'Stable', leverage_ratio:1.83, signal:'FX Hedging', signal_type:'opportunity', key_contacts:[{role:'CEO',name:'Deepak Nath'},{role:'CFO',name:'John Rogers'}], existing_products_likely:['Revolving Credit Facility','FX Hedging','Interest Rate Swap'], banking_needs:['USD/EUR FX hedging','RCF for orthopaedics','ESG-linked facility','Supply chain finance for medical devices'], top_opportunities:[{opportunity:'ESG-linked RCF refinancing',confidence_pct:75,revenue_potential_gbp:'£900K',rationale:'Healthcare sustainability commitments align with ESG-linked margin ratchet'},{opportunity:'FX hedging deepening',confidence_pct:80,revenue_potential_gbp:'£500K annually',rationale:'75% of revenues from North America and EM'}], risks:['US elective surgery volumes','Competition from Stryker, Zimmer, J&J'], wallet_estimate_gbp_m:9, bank_share_est_pct:22, cross_sell_gap_gbp_m:1.8, strategic_importance:'Medium', rm_notes:'Orthopaedics and wound care global leader. 75% revenue from US and EM creates large FX hedging need.', products_not_held:['ESG-Linked Loan','Supply Chain Finance'], upcoming_events:['H1 2026 results'], annual_review_due:'2026-Q3' },
  { id:21, name:'Segro plc', ticker:'SGRO.L', index:'FTSE 100', sector:'Real Estate', sub_sector:'Industrial & Logistics REIT', hq_city:'Slough', company_number:'00167591', website:'https://www.segro.com', employees:500, annual_revenue_gbp_bn:0.73, market_cap_gbp_bn:9.1, ebitda_gbp_bn:0.58, net_debt_gbp_bn:4.6, sp_rating:'BBB+', moodys_rating:'Baa1', fitch_rating:'BBB+', rating_outlook:'Stable', leverage_ratio:7.93, signal:'Debt Capital Mkts', signal_type:'opportunity', key_contacts:[{role:'CEO',name:'David Sleath'},{role:'CFO',name:'Soumen Das'}], existing_products_likely:['Revolving Credit Facility','Green Bonds','Interest Rate Swap','JV Financing'], banking_needs:['Green bond issuance','JV financing for development','Large multi-currency RCF','Interest rate swap'], top_opportunities:[{opportunity:'Green bond issuance',confidence_pct:88,revenue_potential_gbp:'£2M+ per issuance',rationale:'UK leader in green bond issuance for logistics REITs'},{opportunity:'Development JV financing',confidence_pct:78,revenue_potential_gbp:'£1.5M',rationale:'Joint venture with pension funds for urban logistics'}], risks:['Rising vacancy rates in logistics','Interest rate sensitivity','EUR/GBP FX risk'], wallet_estimate_gbp_m:18, bank_share_est_pct:14, cross_sell_gap_gbp_m:4, strategic_importance:'High', rm_notes:'Europe leading industrial REIT. Booming logistics demand. Green bond market leader.', products_not_held:['Supply Chain Finance'], upcoming_events:['H1 2026 results'], annual_review_due:'2026-Q3' },
  { id:22, name:'Land Securities Group plc', ticker:'LAND.L', index:'FTSE 100', sector:'Real Estate', sub_sector:'Diversified REIT', hq_city:'London', company_number:'04369054', website:'https://www.landsec.com', employees:900, annual_revenue_gbp_bn:1.4, market_cap_gbp_bn:4.6, ebitda_gbp_bn:0.88, net_debt_gbp_bn:3.8, sp_rating:'BBB+', moodys_rating:'Baa1', fitch_rating:'BBB', rating_outlook:'Stable', leverage_ratio:4.32, signal:'Refinancing', signal_type:'watch', key_contacts:[{role:'CEO',name:'Mark Allan'},{role:'CFO',name:'Vanessa Simms'}], existing_products_likely:['Revolving Credit Facility','Investment Property Facility','Interest Rate Swap','Green Bonds'], banking_needs:['Large RCF refinancing','Interest rate swap programme','Green bond issuance','Development financing'], top_opportunities:[{opportunity:'RCF refinancing',confidence_pct:80,revenue_potential_gbp:'£1.8M',rationale:'Large regular refinancing cycle. Current RCF maturity approaching.'},{opportunity:'Mixed-use development financing',confidence_pct:65,revenue_potential_gbp:'£1.2M',rationale:'Victoria portfolio redevelopment and Mayfield Manchester'}], risks:['London office market structural shift','Retail estate devaluation','Interest rate sensitivity'], wallet_estimate_gbp_m:20, bank_share_est_pct:12, cross_sell_gap_gbp_m:4.5, strategic_importance:'High', rm_notes:'UK oldest and largest REITs. Large debt programme with frequent refinancing activity.', products_not_held:['ESG-Linked Loan'], upcoming_events:['Full year results May 2026'], annual_review_due:'2026-Q2' },
  { id:23, name:'Tritax Big Box REIT plc', ticker:'BBOX.L', index:'FTSE 250', sector:'Real Estate', sub_sector:'Big Box Logistics REIT', hq_city:'London', company_number:'08215888', website:'https://www.tritaxbigbox.co.uk', employees:100, annual_revenue_gbp_bn:0.24, market_cap_gbp_bn:2.8, ebitda_gbp_bn:0.18, net_debt_gbp_bn:1.6, sp_rating:'BBB', moodys_rating:'Baa2', fitch_rating:'NR', rating_outlook:'Stable', leverage_ratio:8.89, signal:'Green Finance', signal_type:'opportunity', key_contacts:[{role:'CEO',name:'Colin Godfrey'},{role:'CFO',name:'Frankie Whitehead'}], existing_products_likely:['Revolving Credit Facility','Green Bonds','Interest Rate Swap'], banking_needs:['Green bond issuance','Sustainability-linked RCF','Interest rate swap','Development financing for new builds'], top_opportunities:[{opportunity:'Sustainability-linked RCF',confidence_pct:82,revenue_potential_gbp:'£700K',rationale:'ESG credentials for logistics assets'},{opportunity:'Development facility for new build pipeline',confidence_pct:70,revenue_potential_gbp:'£900K',rationale:'£2B+ forward-funded development pipeline'}], risks:['Occupier covenant quality','Rising construction costs'], wallet_estimate_gbp_m:9, bank_share_est_pct:18, cross_sell_gap_gbp_m:2, strategic_importance:'Medium', rm_notes:'Rapidly growing logistics REIT backed by Amazon, DHL, major retailers.', products_not_held:['ESG-Linked Loan'], upcoming_events:['H1 2026 results'], annual_review_due:'2026-Q4' },
  { id:24, name:'National Grid plc', ticker:'NG.L', index:'FTSE 100', sector:'Utilities', sub_sector:'Electricity Transmission', hq_city:'London', company_number:'04303988', website:'https://www.nationalgrid.com', employees:29000, annual_revenue_gbp_bn:20, market_cap_gbp_bn:34, ebitda_gbp_bn:5.8, net_debt_gbp_bn:42, sp_rating:'BBB+', moodys_rating:'Baa1', fitch_rating:'BBB+', rating_outlook:'Stable', leverage_ratio:7.24, signal:'Infrastructure Bond', signal_type:'opportunity', key_contacts:[{role:'CEO',name:'John Pettigrew'},{role:'CFO',name:'Andrew Agg'}], existing_products_likely:['Revolving Credit Facility','Green Bonds','Infrastructure Bonds','Interest Rate Swap','USD FX Hedging'], banking_needs:['Green bond issuance','US infrastructure financing','Interest rate swap','Large RCF','USD/GBP FX hedging'], top_opportunities:[{opportunity:'Green bond programme – £60B capex plan',confidence_pct:90,revenue_potential_gbp:'£5–8M per issuance',rationale:'Committed to £60B capex by 2029 for grid upgrades'},{opportunity:'US infrastructure financing',confidence_pct:78,revenue_potential_gbp:'£3–4M annually',rationale:'US networks create separate USD financing needs'}], risks:['Ofgem regulatory price review','Rights issue dilution','High leverage driven by regulated asset base'], wallet_estimate_gbp_m:60, bank_share_est_pct:5, cross_sell_gap_gbp_m:14, strategic_importance:'Very High', rm_notes:'Cornerstone UK regulated utility. Largest green bond issuer. £60B capex to 2029 creates exceptional long-term pipeline.', products_not_held:['Supply Chain Finance'], upcoming_events:['H1 2026 results','RIIO-T3 submission'], annual_review_due:'2026-Q2' },
  { id:25, name:'Severn Trent plc', ticker:'SVT.L', index:'FTSE 100', sector:'Utilities', sub_sector:'Water & Waste', hq_city:'Coventry', company_number:'02366619', website:'https://www.severntrent.com', employees:7600, annual_revenue_gbp_bn:2.1, market_cap_gbp_bn:6.5, ebitda_gbp_bn:0.92, net_debt_gbp_bn:6.8, sp_rating:'BBB', moodys_rating:'Baa1', fitch_rating:'BBB', rating_outlook:'Stable', leverage_ratio:7.39, signal:'ESG Finance', signal_type:'opportunity', key_contacts:[{role:'CEO',name:'Liv Garfield'},{role:'CFO',name:'James Bowling'}], existing_products_likely:['Revolving Credit Facility','ESG-Linked Bonds','Interest Rate Swap'], banking_needs:['AMP8 capex financing','Green and sustainability-linked bonds','RPI-linked debt management','Interest rate swap programme'], top_opportunities:[{opportunity:'AMP8 ESG bond programme',confidence_pct:88,revenue_potential_gbp:'£2–3M per issuance',rationale:'AMP8 requires £3B+ of new capital investment'},{opportunity:'Sustainability-linked RCF refinancing',confidence_pct:80,revenue_potential_gbp:'£800K',rationale:'RCF maturity approaching — ESG-linked refinance'}], risks:['Ofwat regulatory enforcement','Public scrutiny on water quality','High RCV leverage'], wallet_estimate_gbp_m:14, bank_share_est_pct:16, cross_sell_gap_gbp_m:3, strategic_importance:'High', rm_notes:'Entering major investment cycle (AMP8). ESG-linked instruments central to strategy.', products_not_held:['Supply Chain Finance'], upcoming_events:['Full year results May 2026'], annual_review_due:'2026-Q3' },
  { id:26, name:'SSE plc', ticker:'SSE.L', index:'FTSE 100', sector:'Utilities', sub_sector:'Renewables & Networks', hq_city:'Perth', company_number:'SC117119', website:'https://www.sse.com', employees:12000, annual_revenue_gbp_bn:16, market_cap_gbp_bn:16, ebitda_gbp_bn:2.6, net_debt_gbp_bn:11.4, sp_rating:'BBB+', moodys_rating:'Baa1', fitch_rating:'BBB+', rating_outlook:'Stable', leverage_ratio:4.38, signal:'Green Bond', signal_type:'opportunity', key_contacts:[{role:'CEO',name:'Alistair Phillips-Davies'},{role:'CFO',name:'Barry O\'Dwyer'}], existing_products_likely:['Revolving Credit Facility','Green Bonds','Project Finance','Interest Rate Swap','JV Financing'], banking_needs:['Offshore wind project finance','Green bond issuance','Networks capex financing','JV financing for renewables'], top_opportunities:[{opportunity:'Offshore wind project finance',confidence_pct:88,revenue_potential_gbp:'£4–6M per project',rationale:'Developing multiple offshore wind projects including Dogger Bank'},{opportunity:'Green bond issuance',confidence_pct:85,revenue_potential_gbp:'£2–3M per issuance',rationale:'UK largest renewables developer'}], risks:['Offshore wind construction cost inflation','CfD strike price risk','Regulatory risk on network returns'], wallet_estimate_gbp_m:30, bank_share_est_pct:10, cross_sell_gap_gbp_m:6, strategic_importance:'Very High', rm_notes:'Largest renewable energy infrastructure company in UK. Dogger Bank is landmark financing opportunity.', products_not_held:['Supply Chain Finance'], upcoming_events:['Full year results May 2026','Dogger Bank Phase C update'], annual_review_due:'2026-Q2' },
  { id:27, name:'Rio Tinto plc', ticker:'RIO.L', index:'FTSE 100', sector:'Mining', sub_sector:'Diversified Mining', hq_city:'London', company_number:'00003177', website:'https://www.riotinto.com', employees:55000, annual_revenue_gbp_bn:41, market_cap_gbp_bn:68, ebitda_gbp_bn:16, net_debt_gbp_bn:4.2, sp_rating:'A-', moodys_rating:'A3', fitch_rating:'A-', rating_outlook:'Stable', leverage_ratio:0.26, signal:'Commodity FX', signal_type:'opportunity', key_contacts:[{role:'CEO',name:'Jakob Stausholm'},{role:'CFO',name:'Peter Cunningham'}], existing_products_likely:['Syndicated RCF','FX Hedging','Commodity Derivatives','Trade Finance','Cash Management'], banking_needs:['FX hedging (USD vs AUD/GBP)','Commodity derivatives','Trade finance for bulk exports','M&A acquisition financing','Project financing'], top_opportunities:[{opportunity:'Lithium project financing',confidence_pct:78,revenue_potential_gbp:'£3–5M per project',rationale:'Acquired Arcadium Lithium for $6.7B. Lithium processing capex.'},{opportunity:'Copper expansion trade finance',confidence_pct:82,revenue_potential_gbp:'£2–3M annually',rationale:'Oyu Tolgoi copper expansion in Mongolia'}], risks:['Iron ore price risk','Geopolitical risk on Mongolian/Indonesian assets','ESG and community relations risk'], wallet_estimate_gbp_m:45, bank_share_est_pct:8, cross_sell_gap_gbp_m:8, strategic_importance:'Very High', rm_notes:'One of the world largest mining companies. Huge FX hedging wallet. Arcadium Lithium acquisition creates new project finance.', products_not_held:['ESG-Linked Loan','Supply Chain Finance'], upcoming_events:['H1 2026 results','Lithium integration update'], annual_review_due:'2026-Q2' },
  { id:28, name:'Anglo American plc', ticker:'AAL.L', index:'FTSE 100', sector:'Mining', sub_sector:'Diversified Mining', hq_city:'London', company_number:'03564138', website:'https://www.angloamerican.com', employees:92000, annual_revenue_gbp_bn:24, market_cap_gbp_bn:24, ebitda_gbp_bn:5.8, net_debt_gbp_bn:7.2, sp_rating:'BBB+', moodys_rating:'Baa1', fitch_rating:'BBB+', rating_outlook:'Negative', leverage_ratio:1.24, signal:'M&A Defence', signal_type:'critical', key_contacts:[{role:'CEO',name:'Duncan Wanblad'},{role:'CFO',name:'John Heasley'}], existing_products_likely:['Syndicated RCF','FX Hedging','Trade Finance','Interest Rate Swap'], banking_needs:['Portfolio disposal financing','Copper-focused entity refinancing','FX hedging','Trade finance for platinum and copper','Restructuring advisory'], top_opportunities:[{opportunity:'Portfolio disposal and reinvestment financing',confidence_pct:85,revenue_potential_gbp:'£5–8M',rationale:'Actively divesting non-core assets. Each disposal creates advisory mandates.'},{opportunity:'Copper-focused entity refinancing',confidence_pct:72,revenue_potential_gbp:'£3–4M',rationale:'Post-simplification needs new capital structure'}], risks:['BHP takeover risk if market cap falls','Negative rating outlook','De Beers diamond market weakness'], wallet_estimate_gbp_m:35, bank_share_est_pct:10, cross_sell_gap_gbp_m:7, strategic_importance:'Very High', rm_notes:'Post-BHP takeover attempt created significant restructuring activity. Negative outlook — disposal execution is key credit watch.', products_not_held:['ESG-Linked Loan','Supply Chain Finance'], upcoming_events:['H1 2026 results','De Beers disposal update'], annual_review_due:'2026-Q2' },
  { id:29, name:'Next plc', ticker:'NXT.L', index:'FTSE 100', sector:'Retail', sub_sector:'Fashion & Home Retail', hq_city:'Leicester', company_number:'04388187', website:'https://www.nextplc.co.uk', employees:44000, annual_revenue_gbp_bn:5.8, market_cap_gbp_bn:11, ebitda_gbp_bn:1.02, net_debt_gbp_bn:0.95, sp_rating:'BBB+', moodys_rating:'Baa1', fitch_rating:'BBB+', rating_outlook:'Stable', leverage_ratio:0.93, signal:'Platform Finance', signal_type:'opportunity', key_contacts:[{role:'CEO',name:'Simon Wolfson'},{role:'CFO',name:'Amanda James'}], existing_products_likely:['Revolving Credit Facility','FX Hedging','Trade Finance'], banking_needs:['Acquisition financing for brand partnerships','Working capital RCF','Trade finance for Asian sourcing','FX hedging'], top_opportunities:[{opportunity:'Next Total Platform acquisition financing',confidence_pct:80,revenue_potential_gbp:'£1.2M',rationale:'Platform strategy involves licensing fulfilment and tech to third-party brands'},{opportunity:'Trade finance for Asia sourcing',confidence_pct:74,revenue_potential_gbp:'£600K annually',rationale:'Expanding sourcing from Bangladesh and Vietnam'}], risks:['UK consumer discretionary pressure','Platform brand partner defaults'], wallet_estimate_gbp_m:11, bank_share_est_pct:20, cross_sell_gap_gbp_m:2.2, strategic_importance:'Medium', rm_notes:'Exceptional UK retail success story. Growing third-party brand platform creates recurring acquisition demand.', products_not_held:['Supply Chain Finance','Cash Management'], upcoming_events:['Full year results March 2026'], annual_review_due:'2026-Q3' },
  { id:30, name:'Marks & Spencer Group plc', ticker:'MKS.L', index:'FTSE 100', sector:'Retail', sub_sector:'Food & Fashion Retail', hq_city:'London', company_number:'00214436', website:'https://corporate.marksandspencer.com', employees:80000, annual_revenue_gbp_bn:13, market_cap_gbp_bn:7.1, ebitda_gbp_bn:1.3, net_debt_gbp_bn:2.8, sp_rating:'BB+', moodys_rating:'Ba1', fitch_rating:'BB+', rating_outlook:'Positive', leverage_ratio:2.15, signal:'Recovery Story', signal_type:'watch', key_contacts:[{role:'CEO',name:'Stuart Machin'},{role:'CFO',name:'Jeremy Townsend'}], existing_products_likely:['Revolving Credit Facility','Trade Finance','Supply Chain Finance'], banking_needs:['RCF refinancing at improved terms','Supply chain finance for UK food suppliers','FX hedging for Clothing & Home','International franchise expansion financing'], top_opportunities:[{opportunity:'Rating upgrade RCF repricing',confidence_pct:78,revenue_potential_gbp:'£1.5M',rationale:'Positive Outlook at BB+. IG upgrade would trigger full RCF refinancing.'},{opportunity:'FX hedging programme – Clothing & Home',confidence_pct:72,revenue_potential_gbp:'£500K annually',rationale:'40%+ of C&H from USD/HKD markets'},{opportunity:'International franchise SCF expansion',confidence_pct:65,revenue_potential_gbp:'£400K annually',rationale:'Franchise partners in 57 countries'}], risks:['April 2025 cyber attack impact','Consumer discretionary spend pressure','Recovery dependent on food market share'], wallet_estimate_gbp_m:12, bank_share_est_pct:22, cross_sell_gap_gbp_m:2.8, strategic_importance:'Medium', rm_notes:'Dramatic turnaround under Stuart Machin. Cyber attack in April 2025 disrupted online operations. Rating on Positive Watch — IG upgrade is key catalyst.', products_not_held:['FX Hedging','ESG-Linked Loan','Interest Rate Swap'], upcoming_events:['FY2026 results','H1 2026 trading statement'], annual_review_due:'2026-Q3' },
]

// Active clients: companies in RM's sector coverage
export const ACTIVE_CLIENTS: PortfolioCompany[] = PORTFOLIO_COMPANIES.filter(
  c => RM_SECTORS.includes(c.sector)
)

// Prospect clients: companies outside RM's primary sectors
export const PROSPECT_CLIENTS: PortfolioCompany[] = PORTFOLIO_COMPANIES.filter(
  c => !RM_SECTORS.includes(c.sector)
)

// ── Derived lookup maps ──────────────────────────
const RM_ASSIGNMENTS: Record<string, string> = {}
const CLIENT_PRODUCTS: Record<string, string[]> = {}
const TRADE_SIGNALS: Record<string, { sector: string; signal: string }> = {}

ACTIVE_CLIENTS.forEach(c => {
  RM_ASSIGNMENTS[c.name] = RM_NAME
  CLIENT_PRODUCTS[c.name] = c.existing_products_likely
  TRADE_SIGNALS[c.name] = { sector: c.sector, signal: c.signal }
})

// Also add prospects to lookups for Client360 navigation
PROSPECT_CLIENTS.forEach(c => {
  CLIENT_PRODUCTS[c.name] = c.existing_products_likely
  TRADE_SIGNALS[c.name] = { sector: c.sector, signal: c.signal }
})

// ── Computed portfolio metrics (active clients only) ──────────────────────────
const TOTAL_WALLET = ACTIVE_CLIENTS.reduce((s, c) => s + c.wallet_estimate_gbp_m, 0)
const TOTAL_CROSS_SELL_GAP = ACTIVE_CLIENTS.reduce((s, c) => s + c.cross_sell_gap_gbp_m, 0)
const AVG_BANK_SHARE = Math.round(ACTIVE_CLIENTS.reduce((s, c) => s + c.bank_share_est_pct, 0) / ACTIVE_CLIENTS.length)

// Total exposure = sum of (wallet * bank_share/100) for each active client
const TOTAL_EXPOSURE = Math.round(ACTIVE_CLIENTS.reduce((s, c) => s + (c.wallet_estimate_gbp_m * c.bank_share_est_pct / 100), 0))

// Sector breakdown (active only)
const SECTOR_MAP = ACTIVE_CLIENTS.reduce((m, c) => {
  if (!m[c.sector]) m[c.sector] = { count: 0, wallet: 0, revenue: 0, market_cap: 0 }
  m[c.sector].count++
  m[c.sector].wallet += c.wallet_estimate_gbp_m
  m[c.sector].revenue += c.annual_revenue_gbp_bn
  m[c.sector].market_cap += c.market_cap_gbp_bn
  return m
}, {} as Record<string, { count: number; wallet: number; revenue: number; market_cap: number }>)

const SECTOR_DATA = Object.entries(SECTOR_MAP)
  .map(([sector, d]) => ({ sector, ...d, percentage: Math.round((d.wallet / TOTAL_WALLET) * 100) }))
  .sort((a, b) => b.wallet - a.wallet)

// Top opportunities by cross-sell gap (active only)
const TOP_OPPORTUNITIES = [...ACTIVE_CLIENTS]
  .sort((a, b) => b.cross_sell_gap_gbp_m - a.cross_sell_gap_gbp_m)
  .slice(0, 8)

// Risk alerts (active clients with critical/watch signals or negative outlook)
const RISK_COMPANIES = ACTIVE_CLIENTS.filter(c =>
  c.signal_type === 'critical' || c.signal_type === 'watch' || c.rating_outlook === 'Negative'
)

// Signal type distribution (active only)
const SIGNAL_TYPES = ACTIVE_CLIENTS.reduce((m, c) => {
  m[c.signal_type] = (m[c.signal_type] || 0) + 1
  return m
}, {} as Record<string, number>)

// Rating distribution (active only)
const RATING_DIST = ACTIVE_CLIENTS.reduce((m, c) => {
  const r = c.sp_rating || 'NR'
  m[r] = (m[r] || 0) + 1
  return m
}, {} as Record<string, number>)

// Strategic importance distribution (active only)
const STRATEGIC_DIST = ACTIVE_CLIENTS.reduce((m, c) => {
  m[c.strategic_importance] = (m[c.strategic_importance] || 0) + 1
  return m
}, {} as Record<string, number>)

// ── Chat helpers (moved from DashboardSection) ──────────────────────────

interface ChatMsg {
  role: 'user' | 'assistant'
  content: string
  parsed?: any
  source?: string
}

function formatInline(text: string): any {
  const parts = text.split(/\*\*(.*?)\*\*/g)
  if (parts.length === 1) return text
  return parts.map((part, i) => i % 2 === 1 ? <strong key={i} className="font-semibold text-foreground">{part}</strong> : part)
}

function renderChatMarkdown(text: string) {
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

function parseChatAgentResponse(result: any) {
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

// ── Dashboard data parser ──────────────────────────

function parseAgentResponse(result: any) {
  if (!result) return null
  if (result?.success === false) return null
  let d = result?.response?.result ?? result?.result ?? result?.response
  if (!d) {
    if (result?.portfolio_summary || result?.top_opportunities || result?.executive_summary) d = result
    else return null
  }
  if (typeof d === 'string') {
    try { d = JSON.parse(d) } catch {
      const p = parseLLMJson(d)
      if (p && typeof p === 'object') d = p; else return null
    }
  }
  if (d?.result && typeof d.result === 'object' && !Array.isArray(d.result)) d = d.result
  if (d?.response?.result && typeof d.response.result === 'object') d = d.response.result
  if (d?.text && typeof d.text === 'string') {
    try {
      const textParsed = JSON.parse(d.text)
      if (textParsed && typeof textParsed === 'object') d = textParsed
    } catch {
      const p = parseLLMJson(d.text)
      if (p && typeof p === 'object' && (p.portfolio_summary || p.top_opportunities || p.executive_summary)) d = p
    }
  }
  if (d?.message && typeof d.message === 'string') {
    try {
      const msgParsed = JSON.parse(d.message)
      if (msgParsed && typeof msgParsed === 'object') d = msgParsed
    } catch {
      const p = parseLLMJson(d.message)
      if (p && typeof p === 'object' && (p.portfolio_summary || p.top_opportunities || p.executive_summary)) d = p
    }
  }
  return d
}

class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; error: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props)
    this.state = { hasError: false, error: '' }
  }
  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error: error.message }
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-background text-foreground">
          <div className="text-center p-8 max-w-md">
            <h2 className="text-base font-medium mb-2">Something went wrong</h2>
            <p className="text-muted-foreground mb-4 text-sm">{this.state.error}</p>
            <button onClick={() => this.setState({ hasError: false, error: '' })} className="px-4 py-2 bg-primary text-primary-foreground rounded-md text-sm">Try again</button>
          </div>
        </div>
      )
    }
    return this.props.children
  }
}

// ── Suggested questions by page context ──────────────────────────
function getSuggestedQuestions(page: NavPage, companyName?: string): string[] {
  if (page === 'client360' && companyName && companyName !== 'Select a Company') {
    return [
      `What are the financial filings for ${companyName}?`,
      `Who are the directors and shareholders of ${companyName}?`,
      `What wallet growth opportunities exist for ${companyName}?`,
      `What recent news or trade signals affect ${companyName}?`
    ]
  }
  if (page === 'prospects') {
    return [
      'Which companies have the fewest products and biggest wallet growth gap?',
      'Compare products across BP, SHELL and BARCLAYS',
      'Which companies were recently incorporated and have growth potential?',
      'Show prospect pipeline by RM assignment'
    ]
  }
  if (page === 'risk') {
    return [
      'Summarize risk alerts for all dissolved or closed companies',
      'What are the trade signals for Telecom sector companies?',
      'Which companies have insolvency or dissolution filings?',
      'List all high-severity risks in the portfolio'
    ]
  }
  if (page === 'news') {
    return [
      'What are the latest FCA regulatory announcements affecting our portfolio?',
      'Summarise recent Bank of England interest rate commentary',
      'What corporate actions or filings have our FTSE 100 clients made recently?',
      'What are the latest sector trends for Energy and Mining in the UK?',
    ]
  }
  if (page === 'plans') {
    return [
      'Generate an account plan summary for BP P.L.C.',
      'Compare wallet utilisation across top 5 clients',
      'Which RMs have the most accounts and what are their priorities?',
      'Suggest growth strategies for Energy sector clients'
    ]
  }
  // dashboard default
  return [
    'What are the top wallet growth opportunities across the FTSE 100 portfolio?',
    'Compare wallet estimates for BP, Shell, and AstraZeneca',
    'Which companies have critical or watch signals that need attention?',
    'What are the ESG-linked financing opportunities across the portfolio?',
    'Show the credit rating distribution and any negative outlooks',
    'Which sectors have the highest total wallet opportunity?',
  ]
}

export default function Page() {
  const [activePage, setActivePage] = useState<NavPage>('dashboard')
  const [activeTopCategory, setActiveTopCategory] = useState<TopCategory>('revenue')
  const [dashboardData, setDashboardData] = useState<any>(null)
  const [loading, setLoading] = useState(false)
  const [selectedCompany, setSelectedCompany] = useState<any>(null)
  const [activeAgentId, setActiveAgentId] = useState<string | null>(null)
  const [lastRefresh, setLastRefresh] = useState<string>('')
  const [error, setError] = useState<string | null>(null)

  // Layout state
  const [sidebarCollapsed, setSidebarCollapsed] = useState(true)
  const [sidebarMobileOpen, setSidebarMobileOpen] = useState(false)
  const [chatPanelOpen, setChatPanelOpen] = useState(true)
  const [isDarkMode, setIsDarkMode] = useState(false)

  // Theme toggle
  const toggleTheme = useCallback(() => {
    setIsDarkMode(prev => {
      const next = !prev
      if (next) {
        document.documentElement.classList.add('dark')
      } else {
        document.documentElement.classList.remove('dark')
      }
      return next
    })
  }, [])

  // Chat state (global, persistent across all pages)
  const [chatMessages, setChatMessages] = useState<ChatMsg[]>([])
  const [chatInput, setChatInput] = useState('')
  const [chatLoading, setChatLoading] = useState(false)
  const [useWebSearch, setUseWebSearch] = useState(true)
  const [chatWorkflowStep, setChatWorkflowStep] = useState(0)
  const chatScrollRef = useRef<HTMLDivElement>(null)
  const workflowTimerRef = useRef<NodeJS.Timeout | null>(null)

  const effectiveData = dashboardData
  const hasAutoLoaded = useRef(false)

  // Time-based greeting for RM
  const greeting = useMemo(() => {
    const hour = new Date().getHours()
    if (hour < 12) return `Good morning, ${RM_NAME}`
    if (hour < 17) return `Good afternoon, ${RM_NAME}`
    return `Good evening, ${RM_NAME}`
  }, [])

  // Sync top category with active page
  const computedTopCategory = useMemo(() => {
    const match = TOP_CATEGORIES.find(cat => cat.pages.includes(activePage))
    return match?.key ?? 'revenue'
  }, [activePage])

  // Auto-scroll chat
  useEffect(() => {
    if (chatScrollRef.current) chatScrollRef.current.scrollTop = chatScrollRef.current.scrollHeight
  }, [chatMessages])

  const refreshInsights = useCallback(async () => {
    setLoading(true)
    setError(null)
    setActiveAgentId(MANAGER_AGENT_ID)
    try {
      const result = await callAIAgent(
        `You are the Dashboard Insight Coordinator for a commercial banking RM co-pilot. Search the ENTIRE knowledge base for data about our Energy & Natural Resources portfolio companies.

KNOWLEDGE BASE FILES:
1. uk30_portfolio_companies.json: 30 FTSE 100/250 companies with full details — financials (revenue, market cap, EBITDA, net debt), credit ratings (S&P, Moody's, Fitch), key contacts, existing products, banking needs, top opportunities with confidence %, risks, wallet estimates, cross-sell gaps, strategic importance, RM notes
2. uk30_portfolio_simple.json: Simplified 30 company data with basic info
3. 05_bank_kpis_performance.json: Bank-wide KPIs, sector breakdown, RM performance metrics, deal pipeline
4. 06_rm_notes_annotations.txt: RM notes (RMN-001 to RMN-010) with priorities, action items, credit flags
5. 07_product_catalogue_policies.txt: Product catalog with pricing, policies, covenants, credit requirements
6. 09_loan_agreements_contracts.txt: Loan facility details, covenants, ESG metrics, amendment history
7. MASTER_synthetic_data.json: 25 clients, 5 RMs, 15 credit facilities with detailed financials

THE 30 PORTFOLIO COMPANIES (FTSE 100/250):
BP plc, Shell plc, Centrica plc, BAE Systems plc, Rolls-Royce Holdings plc, Smiths Group plc, Unilever plc, Reckitt Benckiser Group plc, J Sainsbury's plc, Burberry Group plc, Vodafone Group plc, Sage Group plc, Halma plc, HSBC Holdings plc, Legal & General Group plc, Aviva plc, 3i Group plc, AstraZeneca plc, GSK plc, Smith+Nephew plc, Segro plc, Land Securities Group plc, Tritax Big Box REIT plc, National Grid plc, Severn Trent plc, SSE plc, Rio Tinto plc, Anglo American plc, Next plc, Marks & Spencer Group plc

10 SECTORS: Energy, Industrials, Consumer, Technology, Financial Services, Healthcare, Real Estate, Utilities, Mining, Retail

CRITICAL: Search all uploaded files. Use ONLY data from knowledge base.

KEY SIGNALS:
- Anglo American: M&A Defence (critical) — BHP takeover risk, negative rating outlook
- Rolls-Royce: Recovery Play (watch) — dramatic turnaround, rating upgrade expected
- Marks & Spencer: Recovery Story (watch) — cyber attack April 2025, positive rating outlook
- Vodafone: Refi Pipeline (watch) — Three UK merger creating landmark financing mandate
- National Grid: £60B capex plan — largest green bond issuer in UK utilities

Generate dashboard insights with:
1. **executive_summary**: 2-3 sentences about portfolio health, total wallet opportunity, key signals
2. **portfolio_summary**: { total_exposure, active_clients: "${ACTIVE_CLIENTS.length}", avg_wallet_utilisation, pipeline_value, risk_alerts_count }
3. **top_opportunities**: 6-8 companies with highest cross-sell gap. Include company_name, sector, estimated_wallet, confidence, recommended_action, justification
4. **risk_alerts**: Companies with critical/watch signals or negative outlook. Each: severity, company, description, source, recommended_action
5. **prospects**: 4-6 companies with growth potential. Each: company_name, sector, estimated_wallet, rationale, suggested_approach
6. **sector_distribution**: Group by sector with percentage and exposure
7. **wallet_summary**: { total_opportunity, avg_utilisation, top_products }`,
        MANAGER_AGENT_ID
      )
      const parsed = parseAgentResponse(result)
      if (parsed) {
        setDashboardData(parsed)
        setLastRefresh(new Date().toLocaleTimeString())
      } else {
        setError('Failed to parse dashboard data. Click Analyze to retry.')
      }
    } catch {
      setError('Failed to load insights. Please click Analyze to retry.')
    }
    setActiveAgentId(null)
    setLoading(false)
  }, [])

  // Auto-trigger refresh on mount
  useEffect(() => {
    if (!hasAutoLoaded.current) {
      hasAutoLoaded.current = true
      refreshInsights()
    }
  }, [refreshInsights])

  const handleCompanyClick = useCallback((company: any) => {
    setSelectedCompany(company)
    setActivePage('client360')
    setSidebarMobileOpen(false)
  }, [])

  const handleNavClick = useCallback((page: NavPage) => {
    setActivePage(page)
    setSidebarMobileOpen(false)
    setSidebarCollapsed(true)
    // When navigating to client360 via sidebar, show portfolio cards view
    if (page === 'client360') setSelectedCompany(null)
  }, [])

  // ── Chat send handler ──────────────────────────
  const chatAgentId = useWebSearch ? WEB_RESEARCH_AGENT_ID : CHAT_AGENT_ID

  const sendChatMessage = useCallback(async (msg?: string) => {
    const text = msg ?? chatInput
    if (!text.trim() || !chatAgentId) return

    const companyName = selectedCompany?.company_name || selectedCompany?.name
    const contextPrefix = useWebSearch
      ? (companyName && activePage === 'client360'
        ? `Search the knowledge base first, then search these PRIORITY financial sources for the latest information about "${companyName}" from our FTSE 100/250 portfolio: Financial Times (ft.com), Reuters (reuters.com), Bloomberg (bloomberg.com), Wall Street Journal (wsj.com), London Stock Exchange (londonstockexchange.com), FCA (fca.org.uk), UK Finance (ukfinance.org.uk), City A.M. (cityam.com), Associated Press (apnews.com), Factiva. Knowledge base files: uk30_portfolio_companies.json, 05_bank_kpis_performance.json, 06_rm_notes_annotations.txt, 07_product_catalogue_policies.txt, 09_loan_agreements_contracts.txt, MASTER_synthetic_data.json. CRITICAL: In your response, EVERY fact must include a specific source citation (e.g. "Source: Financial Times" or "Source: Bloomberg"). In the "sources" array, list each source by FULL NAME (never "web search"). Answer: `
        : `Search the knowledge base first, then search these PRIORITY financial sources: Financial Times (ft.com), Reuters (reuters.com), Bloomberg (bloomberg.com), Wall Street Journal (wsj.com), London Stock Exchange (londonstockexchange.com), FCA (fca.org.uk), UK Finance (ukfinance.org.uk), City A.M. (cityam.com), Associated Press (apnews.com), Factiva. Our 30 FTSE 100/250 portfolio companies across 10 sectors: BP plc, Shell plc, Centrica plc, BAE Systems plc, Rolls-Royce, Smiths Group, Unilever, Reckitt Benckiser, J Sainsbury's, Burberry, Vodafone, Sage Group, Halma, HSBC, Legal & General, Aviva, 3i Group, AstraZeneca, GSK, Smith+Nephew, Segro, Land Securities, Tritax Big Box REIT, National Grid, Severn Trent, SSE, Rio Tinto, Anglo American, Next, Marks & Spencer. Knowledge base files: uk30_portfolio_companies.json, 05_bank_kpis_performance.json, 06_rm_notes_annotations.txt, 07_product_catalogue_policies.txt, 09_loan_agreements_contracts.txt, MASTER_synthetic_data.json. CRITICAL: In your response, EVERY fact must include a specific source citation (e.g. "Source: Financial Times" or "Source: Bloomberg"). In the "sources" array, list each source by FULL NAME (never "web search"). Answer: `)
      : (companyName && activePage === 'client360'
        ? `Regarding the company "${companyName}" from our FTSE 100/250 portfolio. Search ALL uploaded files including uk30_portfolio_companies.json (full financials, credit ratings, opportunities, risks, wallet estimates), 05_bank_kpis_performance.json, 06_rm_notes_annotations.txt, 07_product_catalogue_policies.txt, 09_loan_agreements_contracts.txt, MASTER_synthetic_data.json. ONLY use data from uploaded files. Answer: `
        : 'Search all uploaded knowledge base files (uk30_portfolio_companies.json, 05_bank_kpis_performance.json, 06_rm_notes_annotations.txt, 07_product_catalogue_policies.txt, 09_loan_agreements_contracts.txt, MASTER_synthetic_data.json). Our 30 FTSE 100/250 portfolio companies across 10 sectors: BP plc, Shell plc, Centrica plc, BAE Systems, Rolls-Royce, Smiths Group, Unilever, Reckitt Benckiser, J Sainsbury\'s, Burberry, Vodafone, Sage Group, Halma, HSBC, Legal & General, Aviva, 3i Group, AstraZeneca, GSK, Smith+Nephew, Segro, Land Securities, Tritax Big Box, National Grid, Severn Trent, SSE, Rio Tinto, Anglo American, Next, Marks & Spencer. ONLY use data from uploaded files. Answer: ')

    setChatMessages(prev => [...prev, { role: 'user', content: text }])
    setChatInput('')
    setChatLoading(true)
    setChatWorkflowStep(0)
    // Simulate agentic workflow progression
    if (workflowTimerRef.current) clearInterval(workflowTimerRef.current)
    workflowTimerRef.current = setInterval(() => {
      setChatWorkflowStep(prev => {
        if (prev >= (useWebSearch ? 5 : 3)) {
          if (workflowTimerRef.current) clearInterval(workflowTimerRef.current)
          return prev
        }
        return prev + 1
      })
    }, 1800)
    try {
      const result = await callAIAgent(contextPrefix + text, chatAgentId)
      const parsed = parseChatAgentResponse(result)
      const answer = parsed?.answer || ''
      // Extract specific source names from agent response
      let sourcesList: string[] = []
      if (Array.isArray(parsed?.sources) && parsed.sources.length > 0) {
        sourcesList = parsed.sources.filter((s: string) => s && s.trim())
      }
      // Also extract sources from news_items and data_points if available
      if (Array.isArray(parsed?.news_items)) {
        parsed.news_items.forEach((n: any) => {
          if (n?.source && !sourcesList.includes(n.source)) sourcesList.push(n.source)
        })
      }
      if (Array.isArray(parsed?.data_points)) {
        parsed.data_points.forEach((dp: any) => {
          if (dp?.source && !sourcesList.includes(dp.source)) sourcesList.push(dp.source)
        })
      }
      // Filter out generic labels, keep only specific source names
      const KNOWN_SOURCES = ['Financial Times', 'Reuters', 'Bloomberg', 'Wall Street Journal', 'London Stock Exchange', 'FCA', 'UK Finance', 'City A.M.', 'Associated Press', 'Factiva', 'Internal KB']
      const specificSources = sourcesList.length > 0
        ? sourcesList.filter(s => {
            const sl = s.toLowerCase()
            return KNOWN_SOURCES.some(ks => sl.includes(ks.toLowerCase())) || sl.includes('ft.com') || sl.includes('reuters') || sl.includes('bloomberg') || sl.includes('wsj') || sl.includes('fca') || sl.includes('lse') || sl.includes('internal') || sl.includes('knowledge')
          })
        : []
      // Normalize source names
      const normalizedSources = specificSources.map(s => {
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
      })
      const uniqueSources = Array.from(new Set(normalizedSources))
      // If no specific sources found but we used web search, use raw sources or fallback
      const sourcesUsed = uniqueSources.length > 0
        ? uniqueSources.join(', ')
        : (sourcesList.length > 0 ? sourcesList.join(', ') : (useWebSearch ? 'Financial Sources' : 'Knowledge Base'))
      setChatMessages(prev => [...prev, {
        role: 'assistant',
        content: answer || 'No response received.',
        parsed: { ...parsed, _resolvedSources: uniqueSources.length > 0 ? uniqueSources : sourcesList },
        source: sourcesUsed
      }])
    } catch {
      setChatMessages(prev => [...prev, { role: 'assistant', content: 'An error occurred. Please try again.' }])
    }
    if (workflowTimerRef.current) clearInterval(workflowTimerRef.current)
    setChatWorkflowStep(0)
    setChatLoading(false)
  }, [chatInput, chatAgentId, useWebSearch, selectedCompany, activePage])

  const suggestedQuestions = getSuggestedQuestions(activePage, selectedCompany?.company_name)

  // ── Page label helper ──
  const currentPageLabel = NAV_ITEMS.find(n => n.key === activePage)?.label ?? 'Dashboard'

  return (
    <ErrorBoundary>
      <div className="min-h-screen h-screen bg-background text-foreground flex overflow-hidden">
        {/* ═══ Mobile sidebar overlay ═══ */}
        {sidebarMobileOpen && <div className="fixed inset-0 bg-black/50 z-30 lg:hidden" onClick={() => setSidebarMobileOpen(false)} />}

        {/* ═══ LEFT SIDEBAR (Charcoal Dark) ═══ */}
        <aside
          className={`
            fixed lg:relative inset-y-0 left-0 z-40
            bg-[hsl(var(--sidebar-background))] text-[hsl(var(--sidebar-foreground))] border-r border-[hsl(var(--sidebar-border))] flex flex-col flex-shrink-0
            transition-all duration-300 ease-in-out
            ${sidebarMobileOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}
            ${sidebarCollapsed ? 'w-16' : 'w-60'}
          `}
        >
          {/* Brand */}
          <div className={`border-b border-[hsl(var(--sidebar-border))] flex items-center ${sidebarCollapsed ? 'px-3 py-4 justify-center' : 'p-5 justify-between'}`}>
            {!sidebarCollapsed && (
              <div>
                <h1 className="font-sans text-base font-semibold text-white tracking-tight">RM Co-Pilot</h1>
                <p className="text-[10px] font-sans text-[hsl(var(--sidebar-primary))] tracking-widest uppercase mt-0.5">{RM_NAME}</p>
              </div>
            )}
            {sidebarCollapsed && (
              <span className="font-sans text-lg font-bold text-[hsl(var(--sidebar-primary))]">R</span>
            )}
            {/* Collapse toggle (desktop only) */}
            <button
              onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
              className="hidden lg:flex items-center justify-center w-6 h-6 rounded-md text-[hsl(var(--sidebar-foreground))]/60 hover:text-white hover:bg-[hsl(var(--sidebar-accent))] transition-colors"
              title={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            >
              {sidebarCollapsed ? <RiArrowRightSLine className="w-4 h-4" /> : <RiArrowLeftSLine className="w-4 h-4" />}
            </button>
          </div>

          {/* Navigation */}
          <nav className="flex-1 p-2 space-y-0.5 overflow-y-auto">
            <TooltipProvider delayDuration={200}>
              {NAV_ITEMS.map(item => (
                <Tooltip key={item.key}>
                  <TooltipTrigger asChild>
                    <button
                      onClick={() => handleNavClick(item.key)}
                      className={`w-full flex items-center gap-3 rounded-lg text-xs font-sans transition-colors
                        ${sidebarCollapsed ? 'justify-center px-2 py-2.5' : 'px-3 py-2.5'}
                        ${activePage === item.key
                          ? 'bg-[hsl(var(--sidebar-primary))]/15 text-[hsl(var(--sidebar-primary))]'
                          : 'text-[hsl(var(--sidebar-foreground))]/70 hover:text-white hover:bg-[hsl(var(--sidebar-accent))]'
                        }`}
                    >
                      {item.icon}
                      {!sidebarCollapsed && <span>{item.label}</span>}
                    </button>
                  </TooltipTrigger>
                  <TooltipContent side="right" className="text-xs">
                    {item.label}
                  </TooltipContent>
                </Tooltip>
              ))}
            </TooltipProvider>
          </nav>

          {/* Mobile close */}
          <button
            onClick={() => setSidebarMobileOpen(false)}
            className="lg:hidden absolute top-3 right-3 p-1 text-[hsl(var(--sidebar-foreground))]/60 hover:text-white"
          >
            <RiCloseLine className="w-5 h-5" />
          </button>
        </aside>

        {/* ═══ MAIN CONTENT AREA ═══ */}
        <main className="flex-1 flex flex-col min-w-0 overflow-hidden">
          {/* Top Header */}
          <header className="border-b border-border bg-card px-4 sm:px-5 py-2.5 flex items-center justify-between flex-shrink-0">
            <div className="flex items-center gap-3">
              <button onClick={() => setSidebarMobileOpen(!sidebarMobileOpen)} className="lg:hidden p-1 text-muted-foreground hover:text-foreground">
                <RiMenuLine className="w-5 h-5" />
              </button>
              <div>
                <h2 className="font-serif text-sm font-medium text-foreground">{currentPageLabel}</h2>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-sans text-muted-foreground">{greeting}</span>
                  {lastRefresh && <span className="text-xs font-sans text-muted-foreground">| {lastRefresh}</span>}
                </div>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Button onClick={refreshInsights} disabled={loading} variant="outline" size="sm" className="font-sans text-xs border-accent text-accent hover:bg-accent/10">
                {loading ? <RiLoader4Line className="w-4 h-4 mr-1 animate-spin" /> : <RiRefreshLine className="w-4 h-4 mr-1" />}
                <span className="hidden sm:inline">Analyze</span>
              </Button>
              {activeAgentId && (
                <Badge variant="outline" className="text-xs font-sans text-emerald-700 border-emerald-300 dark:text-emerald-400 dark:border-emerald-800 animate-pulse">
                  <RiPulseLine className="w-3 h-3 mr-1" />Active
                </Badge>
              )}
              {/* Theme toggle */}
              <Button
                onClick={toggleTheme}
                variant="outline"
                size="sm"
                className="font-sans text-xs border-border text-muted-foreground hover:text-foreground hover:bg-secondary/50"
                title={isDarkMode ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
              >
                {isDarkMode ? <RiSunLine className="w-4 h-4" /> : <RiMoonLine className="w-4 h-4" />}
              </Button>
            </div>
          </header>

          {/* Top Category Tabs */}
          <div className="border-b border-border bg-card/80 backdrop-blur-sm px-4 sm:px-5 flex items-center gap-0 flex-shrink-0 overflow-x-auto" style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' } as React.CSSProperties}>
            {TOP_CATEGORIES.map(cat => {
              const isActive = computedTopCategory === cat.key
              return (
                <div key={cat.key} className="flex items-center">
                  <button
                    onClick={() => {
                      setActiveTopCategory(cat.key)
                      handleNavClick(cat.pages[0])
                    }}
                    className={`flex items-center gap-1.5 px-4 py-2 text-xs font-sans font-medium border-b-2 transition-colors whitespace-nowrap ${isActive ? 'border-accent text-accent' : 'border-transparent text-muted-foreground hover:text-foreground hover:border-border'}`}
                  >
                    {cat.icon}
                    {cat.label}
                  </button>
                  {isActive && cat.pages.length > 1 && (
                    <div className="flex items-center gap-1 ml-1">
                      {cat.pages.map(pageKey => {
                        const navItem = NAV_ITEMS.find(n => n.key === pageKey)
                        if (!navItem) return null
                        return (
                          <button
                            key={pageKey}
                            onClick={() => handleNavClick(pageKey)}
                            className={`px-2.5 py-1 rounded-full text-[10px] font-sans font-medium transition-colors ${activePage === pageKey ? 'bg-accent/15 text-accent' : 'text-muted-foreground hover:text-foreground hover:bg-secondary/50'}`}
                          >
                            {navItem.label}
                          </button>
                        )
                      })}
                    </div>
                  )}
                </div>
              )
            })}
          </div>

          {error && (
            <div className="mx-4 sm:mx-5 mt-2 p-2.5 rounded-lg bg-destructive/10 border border-destructive/30 text-sm font-sans text-red-600 dark:text-red-400">
              {error}
            </div>
          )}

          {/* Content + Chat Panel Row */}
          <div className="flex-1 flex overflow-hidden">
            {/* Page content */}
            <div className="flex-1 overflow-y-auto p-4 sm:p-5">
              {activePage === 'dashboard' && (
                <DashboardSection
                  dashboardData={effectiveData}
                  loading={loading}
                  onCompanyClick={handleCompanyClick}
                  portfolioCompanies={ACTIVE_CLIENTS}
                  sectorData={SECTOR_DATA}
                  totalWallet={TOTAL_WALLET}
                  totalCrossSellGap={TOTAL_CROSS_SELL_GAP}
                  avgBankShare={AVG_BANK_SHARE}
                  topOpportunities={TOP_OPPORTUNITIES}
                  riskCompanies={RISK_COMPANIES}
                  signalTypes={SIGNAL_TYPES}
                  ratingDist={RATING_DIST}
                  strategicDist={STRATEGIC_DIST}
                  activeClients={ACTIVE_CLIENTS}
                  prospectClients={PROSPECT_CLIENTS}
                  totalExposure={TOTAL_EXPOSURE}
                />
              )}
              {activePage === 'client360' && (
                <Client360Section company={selectedCompany} allData={effectiveData} rmAssignments={RM_ASSIGNMENTS} clientProducts={CLIENT_PRODUCTS} tradeSignals={TRADE_SIGNALS} webResearchAgentId={WEB_RESEARCH_AGENT_ID} portfolioCompanies={PORTFOLIO_COMPANIES} onCompanySelect={(name: string) => {
  const match = PORTFOLIO_COMPANIES.find(pc => pc.name === name)
  if (match) setSelectedCompany({ company_name: match.name, name: match.name, sector: match.sector })
}} onBackToPortfolio={() => setSelectedCompany(null)} />
              )}
              {activePage === 'prospects' && (
                <ProspectsSection prospectsData={effectiveData} loading={loading} onCompanyClick={handleCompanyClick} portfolioCompanies={PROSPECT_CLIENTS} activeClients={ACTIVE_CLIENTS} />
              )}
              {activePage === 'risk' && (
                <RiskMonitorSection riskData={effectiveData} loading={loading} onCompanyClick={handleCompanyClick} portfolioCompanies={ACTIVE_CLIENTS} />
              )}
              {activePage === 'plans' && (
                <AccountPlansSection companies={[]} allData={effectiveData} portfolioCompanies={ACTIVE_CLIENTS} prospectClients={PROSPECT_CLIENTS} />
              )}
              {activePage === 'pipeline' && (
                <PipelineSection portfolioCompanies={PORTFOLIO_COMPANIES} onCompanyClick={handleCompanyClick} />
              )}
              {activePage === 'news' && (
                <NewsSection portfolioCompanies={PORTFOLIO_COMPANIES} onCompanyClick={handleCompanyClick} />
              )}
            </div>

            {/* ═══ CHAT PANEL EXPAND BUTTON (when collapsed) ═══ */}
            {!chatPanelOpen && (
              <button
                onClick={() => setChatPanelOpen(true)}
                className="flex-shrink-0 w-10 border-l border-border bg-card hover:bg-secondary/50 flex flex-col items-center justify-center gap-2 transition-colors group"
                title="Open Portfolio Assistant"
              >
                <div className="w-7 h-7 rounded-full bg-accent/15 flex items-center justify-center group-hover:bg-accent/25 transition-colors">
                  <RiChatSmile2Line className="w-4 h-4 text-accent" />
                </div>
                <span className="text-xs font-sans text-muted-foreground group-hover:text-foreground transition-colors [writing-mode:vertical-lr] tracking-wider">Chat</span>
              </button>
            )}

            {/* ═══ RIGHT CHAT PANEL ═══ */}
            <div
              className={`
                flex-shrink-0 border-l border-border bg-card flex flex-col
                transition-all duration-300 ease-in-out overflow-hidden
                ${chatPanelOpen ? 'w-[340px] xl:w-[380px] 2xl:w-[420px]' : 'w-0'}
              `}
            >
              {chatPanelOpen && (
                <>
                  {/* Chat Header */}
                  <div className="px-4 py-3 border-b border-border flex items-center justify-between flex-shrink-0">
                    <div className="flex items-center gap-2">
                      <div className="w-7 h-7 rounded-full bg-accent/15 flex items-center justify-center">
                        <RiRobotLine className="w-4 h-4 text-accent" />
                      </div>
                      <div>
                        <h3 className="font-serif text-xs font-medium text-foreground">Portfolio Assistant</h3>
                        <p className="text-xs font-sans text-muted-foreground">
                          {activePage === 'client360' && selectedCompany?.company_name
                            ? selectedCompany.company_name
                            : 'Ask about any company'}
                        </p>
                      </div>
                    </div>
                    <button onClick={() => setChatPanelOpen(false)} className="p-1 text-muted-foreground hover:text-foreground rounded-md hover:bg-secondary/50 transition-colors">
                      <RiArrowRightLine className="w-4 h-4" />
                    </button>
                  </div>

                  {/* Web Search Toggle */}
                  <div className="px-4 py-1.5 border-b border-border flex items-center justify-between flex-shrink-0 bg-secondary/20">
                    <div className="flex items-center gap-2">
                      <RiGlobalLine className={`w-3.5 h-3.5 ${useWebSearch ? 'text-accent' : 'text-muted-foreground'}`} />
                      <span className="text-xs font-sans text-muted-foreground">
                        {useWebSearch ? 'KB + Web (Perplexity)' : 'Knowledge Base Only'}
                      </span>
                    </div>
                    <button
                      onClick={() => setUseWebSearch(!useWebSearch)}
                      className={`relative w-8 h-[18px] rounded-full transition-colors ${useWebSearch ? 'bg-accent' : 'bg-secondary'}`}
                    >
                      <span className={`absolute top-[1px] w-4 h-4 rounded-full bg-white shadow transition-transform ${useWebSearch ? 'left-[14px]' : 'left-[1px]'}`} />
                    </button>
                  </div>

                  {/* Chat Messages */}
                  <ScrollArea className="flex-1">
                    <div ref={chatScrollRef} className="p-3 space-y-3">
                      {chatMessages.length === 0 && (
                        <div className="text-center py-6">
                          <RiRobotLine className="w-10 h-10 text-accent/30 mx-auto mb-3" />
                          <p className="text-xs font-sans text-muted-foreground mb-3">
                            Ask about any company, compare clients, or explore portfolio-wide trends.
                          </p>
                          <div className="space-y-1.5">
                            {suggestedQuestions.map((q, i) => (
                              <button
                                key={i}
                                onClick={() => sendChatMessage(q)}
                                className="flex items-center gap-2 w-full text-left text-xs font-sans text-muted-foreground hover:text-accent p-2 rounded-lg border border-border hover:border-accent/30 hover:bg-accent/5 transition-all"
                              >
                                <RiArrowRightSLine className="w-3 h-3 flex-shrink-0 text-accent" />
                                <span className="line-clamp-2">{q}</span>
                              </button>
                            ))}
                          </div>
                        </div>
                      )}

                      {chatMessages.map((msg, i) => (
                        <div key={i} className={`flex gap-2 ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                          {msg.role === 'assistant' && (
                            <div className="w-6 h-6 rounded-full bg-accent/15 flex items-center justify-center flex-shrink-0 mt-1">
                              <RiRobotLine className="w-3.5 h-3.5 text-accent" />
                            </div>
                          )}
                          <div className={`max-w-[88%] rounded-lg ${msg.role === 'user' ? 'bg-accent/15 p-2.5' : 'bg-secondary/40 p-3'}`}>
                            {renderChatMarkdown(msg.content)}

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
                                    {n?.source && (
                                      <span className={`inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-sans font-medium border mt-1 ${
                                        n.source.toLowerCase().includes('financial times') ? 'bg-rose-100 text-rose-700 border-rose-200 dark:bg-rose-900/30 dark:text-rose-400 dark:border-rose-800' :
                                        n.source.toLowerCase().includes('reuters') ? 'bg-orange-100 text-orange-700 border-orange-200 dark:bg-orange-900/30 dark:text-orange-400 dark:border-orange-800' :
                                        n.source.toLowerCase().includes('bloomberg') ? 'bg-violet-100 text-violet-700 border-violet-200 dark:bg-violet-900/30 dark:text-violet-400 dark:border-violet-800' :
                                        n.source.toLowerCase().includes('wall street') ? 'bg-stone-100 text-stone-700 border-stone-200 dark:bg-stone-900/30 dark:text-stone-400 dark:border-stone-800' :
                                        'bg-accent/10 text-accent border-accent/20'
                                      }`}>{n.source}</span>
                                    )}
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
                                      {dp?.source && (
                                        <span className={`inline-flex items-center px-1 py-0 rounded text-[10px] font-sans border ${
                                          dp.source.toLowerCase().includes('financial times') ? 'bg-rose-100 text-rose-700 border-rose-200 dark:bg-rose-900/30 dark:text-rose-400 dark:border-rose-800' :
                                          dp.source.toLowerCase().includes('reuters') ? 'bg-orange-100 text-orange-700 border-orange-200 dark:bg-orange-900/30 dark:text-orange-400 dark:border-orange-800' :
                                          dp.source.toLowerCase().includes('bloomberg') ? 'bg-violet-100 text-violet-700 border-violet-200 dark:bg-violet-900/30 dark:text-violet-400 dark:border-violet-800' :
                                          dp.source.toLowerCase().includes('internal') || dp.source.toLowerCase().includes('kb') ? 'bg-emerald-100 text-emerald-700 border-emerald-200 dark:bg-emerald-900/30 dark:text-emerald-400 dark:border-emerald-800' :
                                          'bg-secondary text-muted-foreground border-border'
                                        }`}>{dp.source}</span>
                                      )}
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

                            {/* Source citation badges */}
                            {msg.source && (
                              <div className="mt-2 pt-1.5 border-t border-border/50">
                                <div className="flex items-center gap-1 mb-1">
                                  <RiGlobalLine className="w-3 h-3 text-muted-foreground" />
                                  <span className="text-[10px] font-sans text-muted-foreground uppercase tracking-wider">Sources</span>
                                </div>
                                <div className="flex flex-wrap gap-1">
                                  {(Array.isArray(msg.parsed?._resolvedSources) && msg.parsed._resolvedSources.length > 0
                                    ? msg.parsed._resolvedSources
                                    : msg.source.split(', ')
                                  ).map((src: string, si: number) => {
                                    const sl = (src ?? '').toLowerCase()
                                    const badgeClass =
                                      sl.includes('financial times') || sl.includes('ft') ? 'bg-rose-100 text-rose-700 border-rose-200 dark:bg-rose-900/30 dark:text-rose-400 dark:border-rose-800' :
                                      sl.includes('reuters') ? 'bg-orange-100 text-orange-700 border-orange-200 dark:bg-orange-900/30 dark:text-orange-400 dark:border-orange-800' :
                                      sl.includes('bloomberg') ? 'bg-violet-100 text-violet-700 border-violet-200 dark:bg-violet-900/30 dark:text-violet-400 dark:border-violet-800' :
                                      sl.includes('wall street') || sl.includes('wsj') ? 'bg-stone-100 text-stone-700 border-stone-200 dark:bg-stone-900/30 dark:text-stone-400 dark:border-stone-800' :
                                      sl.includes('london stock') || sl.includes('lse') ? 'bg-blue-100 text-blue-700 border-blue-200 dark:bg-blue-900/30 dark:text-blue-400 dark:border-blue-800' :
                                      sl.includes('fca') ? 'bg-indigo-100 text-indigo-700 border-indigo-200 dark:bg-indigo-900/30 dark:text-indigo-400 dark:border-indigo-800' :
                                      sl.includes('uk finance') ? 'bg-teal-100 text-teal-700 border-teal-200 dark:bg-teal-900/30 dark:text-teal-400 dark:border-teal-800' :
                                      sl.includes('city a.m') ? 'bg-cyan-100 text-cyan-700 border-cyan-200 dark:bg-cyan-900/30 dark:text-cyan-400 dark:border-cyan-800' :
                                      sl.includes('associated press') || sl.includes('ap') ? 'bg-red-100 text-red-700 border-red-200 dark:bg-red-900/30 dark:text-red-400 dark:border-red-800' :
                                      sl.includes('factiva') ? 'bg-amber-100 text-amber-700 border-amber-200 dark:bg-amber-900/30 dark:text-amber-400 dark:border-amber-800' :
                                      sl.includes('internal') || sl.includes('knowledge') || sl.includes('kb') ? 'bg-emerald-100 text-emerald-700 border-emerald-200 dark:bg-emerald-900/30 dark:text-emerald-400 dark:border-emerald-800' :
                                      'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-900/30 dark:text-slate-400 dark:border-slate-800'
                                    return (
                                      <span key={si} className={`inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-sans font-medium border ${badgeClass}`}>
                                        {src}
                                      </span>
                                    )
                                  })}
                                </div>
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

                      {chatLoading && (() => {
                        const kbSteps = [
                          { label: 'Parsing query', detail: 'Understanding context & intent', icon: <RiRobotLine className="w-3 h-3" /> },
                          { label: 'Searching Knowledge Base', detail: 'uk30_portfolio, KPIs, RM notes...', icon: <RiSearchEyeLine className="w-3 h-3" /> },
                          { label: 'Analyzing data', detail: 'Cross-referencing portfolio data', icon: <RiPulseLine className="w-3 h-3" /> },
                          { label: 'Generating response', detail: 'Formatting insights', icon: <RiRobotLine className="w-3 h-3" /> },
                        ]
                        const webSteps = [
                          { label: 'Parsing query', detail: 'Understanding context & intent', icon: <RiRobotLine className="w-3 h-3" /> },
                          { label: 'Searching Knowledge Base', detail: 'uk30_portfolio, KPIs, RM notes...', icon: <RiSearchEyeLine className="w-3 h-3" /> },
                          { label: 'Querying financial sources', detail: 'FT, Reuters, Bloomberg, WSJ...', icon: <RiGlobalLine className="w-3 h-3" /> },
                          { label: 'Cross-referencing data', detail: 'KB + web results validation', icon: <RiPulseLine className="w-3 h-3" /> },
                          { label: 'Synthesizing insights', detail: 'Citing sources, ranking relevance', icon: <RiShieldCheckLine className="w-3 h-3" /> },
                          { label: 'Generating response', detail: 'Formatting with citations', icon: <RiRobotLine className="w-3 h-3" /> },
                        ]
                        const steps = useWebSearch ? webSteps : kbSteps
                        return (
                          <div className="flex gap-2">
                            <div className="w-6 h-6 rounded-full bg-accent/15 flex items-center justify-center flex-shrink-0 mt-1">
                              <RiRobotLine className="w-3.5 h-3.5 text-accent" />
                            </div>
                            <div className="bg-secondary/40 rounded-lg p-3 flex-1 max-w-[88%]">
                              {/* Header */}
                              <div className="flex items-center gap-2 mb-3">
                                <RiLoader4Line className="w-3.5 h-3.5 text-accent animate-spin" />
                                <span className="text-xs font-sans font-medium text-foreground">Agent Processing</span>
                                <span className="text-[10px] font-mono text-muted-foreground ml-auto">{chatWorkflowStep + 1}/{steps.length}</span>
                              </div>

                              {/* Workflow Steps */}
                              <div className="relative pl-3">
                                {/* Vertical connecting line */}
                                <div className="absolute left-[7px] top-1 bottom-1 w-px bg-border" />
                                {/* Animated progress line */}
                                <div
                                  className="absolute left-[7px] top-1 w-px bg-accent transition-all duration-700 ease-out"
                                  style={{ height: `${Math.min(((chatWorkflowStep) / (steps.length - 1)) * 100, 100)}%` }}
                                />

                                <div className="space-y-2.5">
                                  {steps.map((step, idx) => {
                                    const isComplete = idx < chatWorkflowStep
                                    const isActive = idx === chatWorkflowStep
                                    const isPending = idx > chatWorkflowStep
                                    return (
                                      <div key={idx} className="flex items-start gap-2.5 relative">
                                        {/* Node dot */}
                                        <div className={`
                                          w-[15px] h-[15px] rounded-full flex items-center justify-center flex-shrink-0 border-2 transition-all duration-300 z-10
                                          ${isComplete ? 'bg-accent border-accent' : isActive ? 'bg-accent/20 border-accent animate-pulse' : 'bg-card border-border'}
                                        `}>
                                          {isComplete ? (
                                            <svg className="w-2 h-2 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="3"><path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" /></svg>
                                          ) : isActive ? (
                                            <div className="w-1.5 h-1.5 rounded-full bg-accent" />
                                          ) : null}
                                        </div>

                                        {/* Step content */}
                                        <div className={`flex-1 min-w-0 transition-opacity duration-300 ${isPending ? 'opacity-40' : 'opacity-100'}`}>
                                          <div className="flex items-center gap-1.5">
                                            <span className={`${isActive ? 'text-accent' : isComplete ? 'text-muted-foreground' : 'text-muted-foreground/60'}`}>{step.icon}</span>
                                            <span className={`text-xs font-sans ${isActive ? 'text-foreground font-medium' : isComplete ? 'text-muted-foreground' : 'text-muted-foreground/60'}`}>{step.label}</span>
                                          </div>
                                          {(isActive || isComplete) && (
                                            <p className="text-[10px] font-sans text-muted-foreground mt-0.5 ml-[18px]">{step.detail}</p>
                                          )}
                                        </div>

                                        {/* Status indicator */}
                                        {isActive && (
                                          <div className="flex items-center gap-1 flex-shrink-0 mt-0.5">
                                            <span className="w-1 h-1 rounded-full bg-accent animate-ping" />
                                            <span className="w-1 h-1 rounded-full bg-accent animate-ping" style={{ animationDelay: '0.2s' }} />
                                            <span className="w-1 h-1 rounded-full bg-accent animate-ping" style={{ animationDelay: '0.4s' }} />
                                          </div>
                                        )}
                                      </div>
                                    )
                                  })}
                                </div>
                              </div>

                              {/* Data sources being accessed */}
                              <div className="mt-3 pt-2 border-t border-border/50">
                                <div className="flex items-center gap-1 mb-1.5">
                                  <RiGlobalLine className="w-3 h-3 text-muted-foreground" />
                                  <span className="text-[10px] font-sans text-muted-foreground uppercase tracking-wider">Sources</span>
                                </div>
                                <div className="flex flex-wrap gap-1">
                                  {['Internal KB', ...(useWebSearch ? ['Financial Times', 'Reuters', 'Bloomberg'] : [])].map((src, si) => {
                                    const isSourceActive = useWebSearch ? chatWorkflowStep >= (si === 0 ? 1 : 2) : chatWorkflowStep >= 1
                                    return (
                                      <span key={si} className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-sans border transition-all duration-300 ${
                                        isSourceActive
                                          ? (src === 'Internal KB'
                                            ? 'bg-emerald-100 text-emerald-700 border-emerald-200 dark:bg-emerald-900/30 dark:text-emerald-400 dark:border-emerald-800'
                                            : src === 'Financial Times'
                                            ? 'bg-rose-100 text-rose-700 border-rose-200 dark:bg-rose-900/30 dark:text-rose-400 dark:border-rose-800'
                                            : src === 'Reuters'
                                            ? 'bg-orange-100 text-orange-700 border-orange-200 dark:bg-orange-900/30 dark:text-orange-400 dark:border-orange-800'
                                            : 'bg-violet-100 text-violet-700 border-violet-200 dark:bg-violet-900/30 dark:text-violet-400 dark:border-violet-800')
                                          : 'bg-secondary/30 text-muted-foreground/40 border-border/50'
                                      }`}>
                                        {isSourceActive && <span className="w-1 h-1 rounded-full bg-current" />}
                                        {src}
                                      </span>
                                    )
                                  })}
                                </div>
                              </div>
                            </div>
                          </div>
                        )
                      })()}
                    </div>
                  </ScrollArea>

                  {/* Chat Input */}
                  <Separator />
                  <div className="p-2.5 flex gap-2 flex-shrink-0">
                    <Input
                      value={chatInput}
                      onChange={(e) => setChatInput(e.target.value)}
                      onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendChatMessage() } }}
                      placeholder={
                        activePage === 'client360' && selectedCompany?.company_name
                          ? `Ask about ${selectedCompany.company_name}...`
                          : 'Ask about any company or trend...'
                      }
                      className="bg-secondary/30 border-border font-sans text-sm"
                      disabled={chatLoading}
                    />
                    <Button
                      onClick={() => sendChatMessage()}
                      disabled={chatLoading || !chatInput.trim()}
                      size="icon"
                      className="bg-accent hover:bg-accent/80 text-accent-foreground flex-shrink-0"
                    >
                      <RiSendPlaneLine className="w-4 h-4" />
                    </Button>
                  </div>
                </>
              )}
            </div>
          </div>
        </main>
      </div>
    </ErrorBoundary>
  )
}
