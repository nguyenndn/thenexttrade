# TheNextTrade Docs

Last reviewed: 2026-12-14

This folder is the active source of truth for the product, system, operations, design, and email behavior. Old sprint plans, completed QA reports, and stale implementation notes should not live here.

## Read Order

| File | Purpose |
| --- | --- |
| [MASTER_BA_SPECIFICATION.md](MASTER_BA_SPECIFICATION.md) | **Master BA / SRS Specification (Vietnamese)**: Full end-to-end functional specification across all 10 domains (Public, Auth, Trader Workspace, EA Ecosystem, Remote Control, MT5 Cloud Sync via Android APK emulation, Academy, Gamification, and 100% Admin Portal + 128 APIs & 79 Prisma models) |
| [SYSTEM.md](SYSTEM.md) | Architecture, data flow, database areas, routes, APIs, security |
| [PRODUCT.md](PRODUCT.md) | User-facing modules, admin modules, product rules, current behavior |
| [PROJECT_HANDOFF.md](PROJECT_HANDOFF.md) | Practical handoff for new developers: what exists, what matters, where to work |
| [FEATURE_CATALOG.md](FEATURE_CATALOG.md) | Product scope map: which features are necessary, where they belong, what to hide/remove |
| [FEATURE_SPECS.md](FEATURE_SPECS.md) | Detailed route/function specs for bug fixing and feature continuation |
| [OPERATIONS.md](OPERATIONS.md) | Environment, self-host stack, deploy, storage, monitoring, release ops |
| [DEPLOYMENT.md](DEPLOYMENT.md) | **Disaster-recovery runbook**: every Coolify setting, volume, tmpfs and env var, which secrets are irreplaceable, and how to rebuild production on a new VPS |
| [DESIGN.md](DESIGN.md) | UI standards for dashboard, auth pages, cards, buttons, metrics |
| [EMAIL.md](EMAIL.md) | Transactional email strategy, templates needed, delivery rules |
| [EA-TELEMETRY-INTEGRATION-GUIDE.md](EA-TELEMETRY-INTEGRATION-GUIDE.md) | Unified MQL5 3-Tier License (`GSN_EA_License.mqh`), EA Farm Telemetry, and Trade/Commission/Swap Sync (`GSN_EA_Telemetry.mqh`) |
| [EA-TRADE-MANAGER-MOBILE-REMOTE-SPEC.md](EA-TRADE-MANAGER-MOBILE-REMOTE-SPEC.md) | Web & Mobile Remote Control specification for Trade Manager EA (`/dashboard/trade-manager`, `/api/remote/*`, `/api/ea/commands/*`) via .NET Direct Socket Bridge |
| [VIP-MEMBERSHIP-AND-TRIAL-SPEC.md](VIP-MEMBERSHIP-AND-TRIAL-SPEC.md) | 7-Day Free Trial, Active Trader Retention Policy (VIP/Pro), Support-Sync concierge & funding rules |
| [features/trading-style-assessment.md](features/trading-style-assessment.md) | Spec and scoring engine for Trading Style Assessment & Archetypes |
| [features/personalized-improvement-loop.md](features/personalized-improvement-loop.md) | Deep architecture/spec for the Personalized Trading Improvement Loop |

## Admin Growth & Revenue Docs

These four specs cover the admin tooling that turns user trading activity into revenue and support decisions. All are shipped; treat them as reference, not as pending work.

| File | Covers |
| --- | --- |
| [features/admin-user-data-coverage-plan.md](features/admin-user-data-coverage-plan.md) | What trader data exists and what admin screens surface it |
| [features/admin-user-behavior-segmentation-plan.md](features/admin-user-behavior-segmentation-plan.md) | Behaviour segmentation console at `/admin/users/behavior` |
| [features/admin-user-narrative-summary-plan.md](features/admin-user-narrative-summary-plan.md) | Template-generated narrative summary on `/admin/users/[id]` |
| [features/admin-revenue-pipeline-plan.md](features/admin-revenue-pipeline-plan.md) | IB revenue pipeline and eligible volume |

## Current Snapshot

- App: Next.js App Router, React, TypeScript, Tailwind CSS, Lucide icons.
- Database: PostgreSQL through Prisma.
- Auth: Supabase Auth plus app-owned `User`, `Profile`, role, session, and security records. Supports custom 8-digit OTP signup verification via `supabaseAdmin.auth.admin.generateLink` + SMTP/Mailtrap delivery.
- Deploy target: VPS + Coolify (`https://thenexttrade.app`) with Node.js + OpenJDK 17+ JRE behind Cloudflare (not Vercel; no Windows VPS required).
- Storage: Cloudflare R2 for generated assets, uploads, article media, and backups.
- Email: SMTP-compatible service (`SMTP_HOST` / Mailtrap in local dev; Brevo or Postmark recommended for production).
- Analytics: internal Postgres analytics plus optional GA4.
- Trade sync: Trade Manager EA is the primary real-time sync path via the streamlined **3-step `TradeSyncWizard`** (env-driven WebRequest URL from `NEXT_PUBLIC_SYNC_SERVER_URL || NEXT_PUBLIC_APP_URL` + 4-step MT5 guide). **MT5 Cloud Sync** (`mt5-cloud-sync/`, emulating the official `metatrader5.apk` Android app via Node.js + Java UniDBG directly in-process without any Windows VPS, using AES-256-GCM `v1` encrypted credentials and monitored at `/admin/ib/sync-requests`) provides no-PC automated history imports, while Manual Journal and Support-Sync tickets remain the fallbacks. Main account resolution follows a 4-tier fallback (`resolveDefaultAccountId`) with 1-year cookie persistence.
- Trade Manager Remote Control: Web & mobile remote execution console (`/dashboard/trade-manager`, `/api/remote/*` ↔ `/api/ea/commands/*`) operating on a **Hybrid Architecture**: primary C# .NET MT5 Direct Socket Bridge microservice (TCP port 5055, 10–50ms latency) with secondary asynchronous `EaCommand` database polling fallback.
- Trading Style Assessment: 14-question psychology engine with 8 Archetypes across 6 skill dimensions, integrated into `/trading-style`, `/dashboard/settings/trading-style`, `/dashboard/settings/profile`, and Live Trading Card preview modal.
- Community Hub: Telegram signal showcase (`/community`) with 10 curated posts/tab, randomizer, and image lightbox.
- AI Gateway: Centralized provider routing (Google Gemini + OpenRouter), per-record AES-256 salt encryption for credentials, and stale request sweeping.
- Brand & UI System: Breek Premium Design System with solid Gold `#E5A50A`, transparent 3D Brain Logo, and responsive mobile-first layouts.
- TraderWaves-inspired product loop is active in code: Sync Health Center, Privacy Presets, Rulebook & Goals, Trade Plans, Plan vs Actual, Weekly Coach action loop, safe public profile/share behavior, first insight, measurable improvement experiments, and interactive User Guide (`/dashboard/guide` with walkthroughs + `Sync & Plans` tab). Legacy AI Chart Analysis dead code (`src/components/trading-systems/ai/*`, `src/actions/chart-analysis.ts`, `chart-analysis-prompt.ts`, `server-chart-capture.ts`) has been removed.
- Admin revenue & growth tooling: behaviour segmentation (`/admin/users/behavior`), streamlined **3-Tab CRM User Detail** (`/admin/users/[id]`: `Overview`, `Accounts & Plan`, `Coaching & Analytics`) with narrative summary, 1-click IB `CONFIRMED` attribution (and automatic Exness Partner API verification/approval for Exness Real accounts under Partner IB) that activates `licenseKey` + `ProEntitlement=ACTIVE` + `EALicense=APPROVED` for Live EA `.ex5` licenses (`GoldScalperNinja EA`, `GSN Shadow Matrix`, `GSN SNR System`) + GitHub backup sync, customer inquiries triage console (`/admin/messages`), per-broker commission rates (`/admin/trading-systems/brokers`), and the sync request console (`/admin/ib/sync-requests`).
- Membership tiers & IB model (enforced via `hasVerifiedPartnerPro()` in `src/lib/pro-access.ts` and `isVerifiedPro` in `src/components/pro/ProProvider.tsx`):
  - **Free Tier**: up to **3 connected MT5 accounts** total (including up to **3 active Demo accounts** auto-approved for EA testing across `createTradingAccount`, `addAndVerifyTradingAccount`, and `POST /api/trading-accounts`), free **Trade Manager EA** download (`product.isFree = true` on `SystemsList`, `/dashboard/trading-systems/[slug]`, and `/api/user/downloads/[productId]`), all 18 tools, core Dashboard/Journal/Analytics/Calendar/Strategies/Academy/Leaderboard/Replay, and AI Gateway Free quota (10 req/day).
  - **7-Day Pro Trial**: keeps the **same 3 connected MT5 account cap** (not unlimited); unlocks Pro Intelligence & AI tools (`EdgeLeakDetector`, `RuleViolationTracker` via `getAccountProAccess` on Days 1–7 and locked Day 8, `AiCoachCard` with 24h `localStorage` cache gated on `!proLoading && isPro`, `CognitiveBiasProfiler`, `AutoWeeklyPlan`) + AI Gateway Pro quota (50 req/day). Excludes Unlimited Live accounts, Live EA `.ex5` licenses, VIP Telegram, and Loyalty USDT; blocked if user has an `EXPIRED` or `REVOKED` entitlement.
  - **Verified Partner IB Pro (`isVerifiedPro = true`)**: removes the 3-account cap (**Unlimited Live accounts**; Demo remains capped at 3 active), unlocks Live EA `.ex5` licenses (`GoldScalperNinja EA`, `GSN Shadow Matrix`, `GSN SNR System`), VIP Telegram, Loyalty USDT rewards, and all Pro Intelligence & AI tools. Supported Partner Brokers: **Exness ($6/XAUUSD lot, Real IB auto-approved via Exness Partner API), Vantage ($17), VT Markets ($17), Ultima Markets ($17)**. Maintained with **$200+ REAL balance + 2.0 verified lots / 30 days** (after 30-day starter grace). Rebate only accrues on accounts marked `CONFIRMED` whose broker exists in the broker table. See [PRODUCT.md](PRODUCT.md#ib-business-model).

## New Developer Handoff

If a new developer needs to fix bugs or continue feature work, use this order:

1. Read [PROJECT_HANDOFF.md](PROJECT_HANDOFF.md) to understand the product thesis, feature priority, and current surface area.
2. Read [FEATURE_CATALOG.md](FEATURE_CATALOG.md) to decide whether a feature is core, supporting, retention, admin-only, legacy, or removable.
3. Read [PRODUCT.md](PRODUCT.md) to understand what features exist and what each feature is supposed to do.
4. Read [FEATURE_SPECS.md](FEATURE_SPECS.md) to understand the exact route behavior, query params, edge cases, and QA checklist.
5. Read [SYSTEM.md](SYSTEM.md) to find the route, component, API, database model, and service ownership for that feature.
6. Read [DESIGN.md](DESIGN.md) before changing user-facing UI.
7. Read [OPERATIONS.md](OPERATIONS.md) before touching env vars, deploy, storage, sync releases, or production services.
8. Read [EMAIL.md](EMAIL.md) before changing transactional email behavior.
9. For a shipped feature, update these docs immediately after code changes. Old implementation plans are not the source of truth once `PRODUCT.md`, `FEATURE_SPECS.md`, and `SYSTEM.md` are updated.

Most bug fixes should start from the feature inventory in [PRODUCT.md](PRODUCT.md), then jump to the route spec in [FEATURE_SPECS.md](FEATURE_SPECS.md), then use the code ownership map in [SYSTEM.md](SYSTEM.md).

## Common Commands

```bash
npm run dev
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

## Documentation Rules

- Keep docs short, factual, and current.
- Prefer one maintained source of truth over many small files.
- Move planning drafts outside `/docs` once the feature ships.
- Delete QA reports after all real bugs are fixed.
- Keep a QA report only while it contains active bugs/gaps. Delete it after all listed issues are fixed and verified.
- Link to code paths only when the behavior is implementation-specific.
- Keep route QA checklists inside [FEATURE_SPECS.md](FEATURE_SPECS.md). Do not keep completed QA reports in `/docs`.
