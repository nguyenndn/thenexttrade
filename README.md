# TheNextTrade

TheNextTrade is a trading education and journal platform built around one loop:

`Connect or log trades -> Analyze behavior -> Build rules -> Plan trades -> Review execution -> Improve the next decision`

## Current Product Areas

- **Trading Style & Personality Assessment**: 14-question psychology assessment mapping traders into 8 distinct archetypes across 6 core skill dimensions (`/trading-style` and `/dashboard/settings/trading-style`).
- **Public Education & Academy**: Curated articles, structured Academy lessons with 20+ interactive SVG diagrams, brokers comparison, and trader utility tools.
- **Community Hub & Signals**: GoldScalperNinja Telegram community showcase with curated multi-asset trading signals, randomizer refresh, and media lightbox (`/community`).
- **Auth, Onboarding, Guide & Activation**: Multi-step onboarding flow, first-session wizard, interactive User Guide (`/dashboard/guide` with walkthroughs and `Sync & Plans` tab), and personalized next-action guidance.
- **Automated & Manual Trade Capture**: MT5 sync via free **Trade Manager EA** (`product.isFree = true`), cross-platform **MT5 Cloud Sync** (`mt5-cloud-sync/`), and touch-friendly Manual Journal fallback.
- **Membership Tiers & Partner IB Ecosystem**: Free & 7-Day Pro Trial both support up to 3 connected MT5 accounts (including up to 3 active Demo accounts auto-approved for EA testing) and free Trade Manager EA download; 7-Day Pro Trial unlocks Pro Intelligence & AI tools (`EdgeLeakDetector`, `RuleViolationTracker`, `AiCoachCard`, `CognitiveBiasProfiler`, `AutoWeeklyPlan`) + AI Gateway Pro quota (50 req/day, vs 10 req/day Free). Verified Partner IB Pro (`Exness, Vantage, VT Markets, Ultima Markets`; Exness Real auto-approved via Exness Partner API) removes the 3-account cap for Unlimited Live accounts and unlocks Live EA `.ex5` licenses (`GoldScalperNinja EA`, `GSN Shadow Matrix`, `GSN SNR System`), VIP Telegram, and Loyalty USDT rewards ($200+ REAL balance + 2.0 verified lots / 30 days after 30-day starter grace).
- **Trading Journal & Deep Analytics**: Journal metrics, session analytics (London/NY/Asian), psychology mistake detection, Disposition Effect, Tilt Index, and 24-hour intraday heatmaps.
- **AI Coach & Improvement Loop**: Auto Weekly Action Plan, Cognitive Bias Profiler, Edge Leak Detector, Rule Violation Tracker, and 1-click 10-trade behavioral experiment loops.
- **Public Proof & Social Sharing**: Live Trading Card (3D Tilt) with customizable Privacy Presets, Trading Style badge, and OpenGraph share card generator.
- **AI Gateway & Infrastructure Security**: Centralized AI routing (Google Gemini + OpenRouter), per-record AES-256 salt encryption for broker credentials, and stale request sweepers.
- **Admin Control Plane**: Admin operations cockpit, AI Gateway controls, IB/VIP partner pipeline, Email Lab, and security audit logging.

## Documentation

Start here:

- [docs/README.md](docs/README.md) - documentation index and read order.
- [docs/PRODUCT.md](docs/PRODUCT.md) - product feature inventory and behavior rules.
- [docs/FEATURE_SPECS.md](docs/FEATURE_SPECS.md) - route-by-route specs for bug fixing.
- [docs/SYSTEM.md](docs/SYSTEM.md) - architecture, ownership map, data flow, and common bug entry points.

Current hardening scope:

- Completed QA reports are removed after verification.
- Current feature behavior lives in [docs/PRODUCT.md](docs/PRODUCT.md), [docs/FEATURE_SPECS.md](docs/FEATURE_SPECS.md), and [docs/SYSTEM.md](docs/SYSTEM.md).

Competitor research reference:

- [competitor-research/TRADERWAVES_RESEARCH_SUMMARY.md](competitor-research/TRADERWAVES_RESEARCH_SUMMARY.md)

## Quick Start

```bash
npm install
npm run dev:local
```

Default local URL:

```text
http://localhost:3000
```

## Common Commands

```bash
npm run dev
npm run dev:local
npm run type-check
npm run lint
npm test
npm run build
```

Database:

```bash
npm run db:push
npm run db:migrate
npm run db:seed
npm run db:studio
```

Regression checks:

```bash
npx tsx scripts/audit-sync-source.ts
npx playwright test tests/e2e/traderwaves-existing-user-regression.spec.ts --reporter=list --workers=1
npx playwright test tests/e2e/traderwaves-fresh-user-regression.spec.ts --reporter=list --workers=1
```

## Tech Stack

- Next.js App Router, React, TypeScript.
- Tailwind CSS, Radix primitives, Lucide icons.
- PostgreSQL with Prisma.
- Supabase Auth plus app-owned user/profile/session/security data.
- Cloudflare R2 storage.
- SMTP-compatible email service.
- Internal analytics plus optional GA4.
- VPS + Coolify (`https://thenexttrade.app`) behind Cloudflare for production hosting (not Vercel).

## Windows Build Note

If `npm run build` fails with an `EPERM` rename error for Prisma's Windows query engine, stop local `node.exe` / Next dev processes and rerun the command.

For a compile-only local check without Prisma generate:

```bash
npm run build:next
```
