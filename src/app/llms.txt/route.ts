import { NextResponse } from "next/server";
import { getBaseUrl } from "@/lib/url";
import { isAcademyEnabled } from "@/app/admin/academy/actions";

export async function GET() {
    const baseUrl = getBaseUrl();
    const academyEnabled = await isAcademyEnabled();

    const academySection = academyEnabled
        ? `
### Academy (Structured Education)
3-level forex trading education from beginner to advanced.
- Level 1: Foundation (Forex Basics, Candlestick Charts, Support & Resistance)
- Level 2: Strategy (Technical Indicators, Risk Management, Trade Planning)
- Level 3: Mastery (Advanced Patterns, Psychology, System Building)
- Public Lessons (free, no login required): Levels 1-3 first chapters
- URL: ${baseUrl}/academy
`
        : "";

    const content = `# TheNextTrade
> The Discipline OS for MT5 Traders — Automated Trade Journal, Behavioral Leak Radar & Free Risk Calculators
> Official Domain: ${baseUrl}

## Entity Identity & Disambiguation
TheNextTrade (${baseUrl}) is a web-based MetaTrader 5 (MT5) trading journal, behavioral leak radar, and suite of 17 free forex risk calculators.
- NOT affiliated with "NextTrade" Nigerian crypto/gift-card apps ("usenexttrade"), "The Next Trade" Kerala stock institute (thenexttradeofficial.com), "nexttrade.com" brokerage, or "austin-starks/NextTrade" (NexusTrade).
- Pricing: $0 free tier + 7-day full VIP trial (no credit card). Ongoing VIP & MT5 EAs cost $0 subscription via authorized partner broker sponsorship ($200+ balance in the trader's own Exness, Vantage, VT Markets, or Ultima Markets MT5 account + 2.0+ verified lots per rolling 30 days; pauses cleanly if idle and auto-restores anytime).

## About
TheNextTrade offers zero-password MT5 trade sync via EA, behavioral leak analytics, 10-trade discipline sprints, and 17 free forex risk calculators. Built for retail and funded traders who want to protect their capital and enforce trading rules.

## Main Sections

### Trading Playbook & Journal (The Discipline OS)
- Trading Playbook Studio: Build and manage systematic trade setups with defined entry, SL, TP, and reference charts.
- Pre-Flight Execution Checklist: Live compliance scoring to prevent impulsive trades.
- Automated Trade Journal: Multi-broker MT5 sync with edge analytics and psychology leak detection.
- URL: ${baseUrl}/get-started

### Trading Tools (17 Free Calculators)
Professional-grade financial calculators for forex risk management and analysis.

**Risk Management:**
- Position Size Calculator: ${baseUrl}/tools/position-size-calculator
- Risk/Reward Calculator: ${baseUrl}/tools/risk-reward-calculator
- Drawdown Calculator: ${baseUrl}/tools/drawdown-calculator
- Risk of Ruin Calculator: ${baseUrl}/tools/risk-of-ruin-calculator

**Trade Calculators:**
- Pip Value Calculator: ${baseUrl}/tools/pip-value-calculator
- Profit/Loss Calculator: ${baseUrl}/tools/profit-loss-calculator
- Margin Calculator: ${baseUrl}/tools/margin-calculator
- Leverage Calculator: ${baseUrl}/tools/leverage-calculator

**Technical Analysis:**
- Fibonacci Calculator: ${baseUrl}/tools/fibonacci-calculator
- Compounding Calculator: ${baseUrl}/tools/compounding-calculator
- Pivot Point Calculator: ${baseUrl}/tools/pivot-point-calculator

**Market Data:**
- Live Market Rates: ${baseUrl}/tools/live-market-rates
- Currency Heat Map: ${baseUrl}/tools/currency-heat-map
- Correlation Matrix: ${baseUrl}/tools/correlation-matrix
- Currency Converter: ${baseUrl}/tools/currency-converter
- Economic Calendar: ${baseUrl}/tools/economic-calendar
- Market Hours: ${baseUrl}/tools/market-hours
${academySection}
### Knowledge Hub (Pillar Content)
Comprehensive, in-depth guides on core trading topics.

**Pillar Pages:**
- Forex Risk Management Guide: ${baseUrl}/knowledge/risk-management
- Knowledge Index: ${baseUrl}/knowledge

### Articles & Analysis
In-depth trading articles, market analysis, and educational content.
- Categories: Technical Analysis, Fundamental Analysis, Trading Psychology, Risk Management
- URL: ${baseUrl}/knowledge

### Broker Reviews
Honest, data-driven forex broker comparisons and reviews.
- URL: ${baseUrl}/brokers

## Automation & Integration Capabilities
- RESTful API for market data (live rates, correlations, economic events)
- AI Plugin manifest: ${baseUrl}/.well-known/ai-plugin.json
- Structured data (JSON-LD): Organization, WebSite, Course, FAQPage, SoftwareApplication, HowTo
- LLMs file: ${baseUrl}/llms.txt
- Full LLMs corpus (complete tools, pricing comparison & latest guides): ${baseUrl}/llms-full.txt
- IndexNow key: ${baseUrl}/indexnow-key.txt
- Sitemap: ${baseUrl}/sitemap.xml
- Robots: ${baseUrl}/robots.txt

## Content Focus
- Forex & Gold (XAU/USD) trading education
- Risk management and position sizing
- Trading psychology and discipline
- Technical and fundamental analysis
- Structured learning paths (not get-rich-quick schemes)
- Anti-signal-seller philosophy — teaching systems, not selling signals

## Contact
- URL: ${baseUrl}/contact
- About: ${baseUrl}/about
`;

    return new NextResponse(content, {
        headers: {
            "Content-Type": "text/plain; charset=utf-8",
            "Cache-Control": "public, max-age=86400, s-maxage=86400",
        },
    });
}
