# Product

<!-- impeccable:product-schema 1 -->

Last reviewed: 2026-12-14

This file describes the current product behavior at a practical level. For the complete Vietnamese Business Analyst / SRS specification across all 10 system modules, read [MASTER_BA_SPECIFICATION.md](MASTER_BA_SPECIFICATION.md). For detailed URL/query-param behavior and QA checklists, use [FEATURE_SPECS.md](FEATURE_SPECS.md).

For the scope decision behind each feature group, use [FEATURE_CATALOG.md](FEATURE_CATALOG.md). That file is the guardrail for deciding whether a feature should be central, supporting, retention-only, admin-only, legacy, or removed.

## Platform

web

Next.js App Router web app hosted on **VPS + Coolify (`https://thenexttrade.app`)** (not Vercel), responsive down to mobile web. MT5 integration runs through Expert Advisors on the trader's desktop/VPS or cross-platform **MT5 Cloud Sync** (`mt5-cloud-sync/` Android client emulation on the web server), without requiring a native mobile app or a Windows worker server.

## Users

Retail traders worldwide (Southeast Asia plus international), working mostly on MetaTrader 5 and heavily weighted toward gold (XAUUSD). The audience spans:

- **New traders** who need structured education (Academy) and discipline before they blow an account.
- **Experienced traders and scalpers** who want a journal and behavioral analysis of their real MT5 history.
- **Prop-firm traders** preparing for or running challenges. They are an audience, not a product line: prop-firm features and partner blocks stay out of scope (see Current Product Decisions).
- **Automation users** who want to run the GoldScalperNinja ecosystem EAs (`Trade Manager EA`, `GoldScalperNinja EA`, `GSN Shadow Matrix`, `GSN SNR System`).

Their job: turn a raw trade history into an honest picture of what they are doing wrong, and get one next action that protects capital.

## Product Purpose

TheNextTrade connects to a trader's MT5 account (Trade Manager EA sync or Manual Journal), reviews what actually happened, and converts it into one next action through rules, weekly coaching, and experiments. Success is a trader who reaches first data, keeps syncing, and trades more consistently over time.

## Positioning

- **$0 to traders.** Revenue comes from IB rebates paid by partner brokers per traded lot, not subscriptions. Partner Pro and EA access are unlocked by trading through an IB-verified account, not by paying.
- **Built on real MT5 execution data.** Live trade sync from Trade Manager EA and MT5 Cloud Sync, not screenshots or self-reported numbers.
- **One next action, not a dashboard wall.** The loop is `Connect/log trades -> Understand what happened -> Take one next action -> Improve`.
- **Owned EA ecosystem.** `Trade Manager EA` (`product.isFree = true`) is free for all users; one IB-verified live trading account unlocks Live EA `.ex5` licenses (`GoldScalperNinja EA`, `GSN Shadow Matrix`, `GSN SNR System`).

## Membership Tiers & Access Quotas

The platform operates on a 100% free-to-trader model powered by broker IB rebates, with strict tier separation enforced in `src/lib/pro-access.ts` (`hasVerifiedPartnerPro()`) and `src/components/pro/ProProvider.tsx` (`isVerifiedPro`):

- **Free Tier**:
  - Up to **3 connected MT5 accounts** total (enforced across `createTradingAccount`, `addAndVerifyTradingAccount`, and `POST /api/trading-accounts`), including up to **3 active Demo accounts** auto-approved for EA testing.
  - **Trade Manager EA** (`product.isFree = true`) is free to download on the UI (`SystemsList`, `/dashboard/trading-systems/[slug]`) and API (`/api/user/downloads/[productId]`).
  - Includes all 18 trading tools, core Dashboard, Journal, Analytics, Calendar, Strategies, Academy, Leaderboard, Replay, and **AI Gateway Free quota (10 req/day)**.
  - Live EA `.ex5` licenses and Pro Intelligence & AI tools are locked (Demo EA testing remains supported within the 3-Demo cap).
- **7-Day Pro Trial**: Every newly registered user automatically starts with a **7-Day Pro Trial** (`TRIAL_DURATION_DAYS = 7` from `User.createdAt` in `src/lib/pro-access.ts`), unless blocked by a `REVOKED` or `EXPIRED` entitlement (`getAccountProAccess()` and `getUserProAccess()` block both from falling back to `TRIAL` within the first 7 days):
  - Keeps the **same 3 connected MT5 account cap** (including up to 3 active Demo accounts auto-approved for EA testing) — **not** unlimited accounts.
  - Unlocks **Pro Intelligence & AI tools** (`EdgeLeakDetector`, `RuleViolationTracker` via `getAccountProAccess(user.id, account.id)` on Days 1–7 and locked Day 8, `AiCoachCard` with 24h `localStorage` cache gated on `!proLoading && isPro` and cleared when `!isPro`, `CognitiveBiasProfiler`, and `AutoWeeklyPlan`) plus **AI Gateway Pro quota (50 req/day)**.
  - **Does NOT unlock** Unlimited Live accounts, Live EA `.ex5` licenses (`GoldScalperNinja EA`, `GSN Shadow Matrix`, `GSN SNR System`), VIP Telegram, or Loyalty USDT rewards.
  - UI consistency: `VipTabSummary` displays an amber `"7-Day Pro Trial Active"` notice (only `"VIP Active"` when `isVerifiedPro`); `VipStatusWidget` displays `"Pro Intelligence & AI trial active"` and passes `isPro={false}` to `ProBenefitsModal`.
- **Verified Partner IB Pro (`isVerifiedPro = true`)**: Unlocked when a trader connects a live account with one of the 4 Partner Brokers (**Exness, Vantage, VT Markets, Ultima Markets**) under our official IB code (Exness Real accounts under Partner IB auto-verify & auto-approve via Exness Partner API; other partner brokers via admin IB confirmation or manual grant):
  - Removes the 3-account cap (**Unlimited Live accounts**; Demo accounts remain capped at **3 active**).
  - Unlocks **Live EA `.ex5` licenses** (`GoldScalperNinja EA`, `GSN Shadow Matrix`, `GSN SNR System`, plus free `Trade Manager EA`), **VIP Telegram**, **Loyalty USDT rewards**, and all Pro Intelligence & AI tools + AI Gateway Pro quota (50 req/day).
  - **Two-Layer Retention Policy**: Maintained with **$200+ REAL balance** (with 7-day funding grace) and **2.0 verified lots / 30 days** on live partner accounts (after the **30-day starter grace** period `ONBOARDING_GRACE_DAYS = 30`), with up to 14 trading days of inactivity before privileges are paused.

## Operating Context

- Traders work in MT5 on desktop/VPS or on mobile. Mobile-only traders can sync real MT5 trade history via **MT5 Cloud Sync** (`mt5-cloud-sync/`, emulating the MT5 Android client via Investor/Master password), while live EA execution runs on desktop or VPS.
- Accounts live at 4 partner brokers (**Exness, Vantage, VT Markets, Ultima Markets**). Broker choice decides IB eligibility and Partner Pro access; Exness Real accounts under Partner IB auto-verify & auto-approve via Exness Partner API.
- Community and support happen largely through Telegram.
- Admins run IB attribution, VIP/Partner Pro approval, EA license issuance, and sync support from `/admin`.

## Capabilities and Constraints

See Feature Inventory below for the full map. Durable constraints:

- UI copy is English only, even though much of the community is Southeast Asian.
- Current sync paths are **Trade Manager EA**, **MT5 Cloud Sync** (`mt5-cloud-sync` Android client emulation), and **Manual Journal** (plus `SupportSyncTicket` concierge fallback).
- No backtest or performance-simulator claims for EAs unless validated.
- Prop-firm product direction is off unless re-approved.

## Brand Commitments

- **TheNextTrade** is the platform identity in global navigation and headers. The old name "Breek" never appears in user-facing copy.
- **GoldScalperNinja** is the community and MT5-system ecosystem name, used on `/community`, trading-system pages, and EA copy. Do not mix both brands in one heading without explaining the relationship.
- Voice: plain, honest, domain-real trading language ("protect your capital", "hard stop-loss", "risk math"). Banned: generic AI marketing phrasing such as "unlock your potential", "elevate your trading journey", "game-changing". Full list in `.agents/rules/GEMINI.md`.

## Evidence on Hand

- **Testimonials:** `src/components/home/ReviewsSection.tsx` holds six reviews rewritten/summarized from real Telegram community feedback. They are paraphrased, not verbatim quotes; do not add names, photos, star ratings, or new reviews that were not given.
- **No platform-wide usage counts.** Total entries/accounts are skewed (one account holds 30,000+ entries), so user/trade counts must not be shown as social proof. See the note in `src/components/home/HomeTrustMetrics.tsx`.
- **Partner broker rebates** are real and documented in IB Business Model below.
- **Product facts** (lesson counts, calculators, guides) are stated as constants where they appear, not computed from usage.
- Absent: verified performance results, press coverage, named customer case studies. Do not fabricate them.

## Product Principles

1. **Capital preservation first.** Every surface should help a trader avoid avoidable losses before it helps them chase gains.
2. **One next action per context.** Promote the single most useful step; never the whole feature catalog.
3. **Honest numbers only.** No inflated counts, no overclaimed EA performance, no confusing raw metrics without explanation.
4. **Real execution data over self-report.** Prefer what MT5 execution data proves.
5. **Free to the trader, transparent about why.** The IB model is the reason access is free; say so plainly.

## Accessibility & Inclusion

- Icon-only controls carry `aria-label`.
- Metric tooltips work on hover (desktop) and tap (mobile) without layout shift.
- Mobile web: 16px minimum input font size, touch-friendly bottom sheets, zero horizontal scroll.
- Many users read English as a second language: keep copy short and literal, avoid idioms.

## Feature Inventory

This is the product map a new developer should read before fixing bugs or adding features.

### Product Scope Decision

The recent feature expansion is useful, but only if the UI keeps one clear user journey:

`Start -> Connect/log trades -> Understand what happened -> Take one next action -> Improve`

The features are not all equal:

- **Core user loop**: Journal, Trade Manager EA sync, Dashboard, Analytics, Reports, Rules, Academy, and Weekly Coach.
- **Conversion/supporting loop**: Homepage, Community, Trading Systems, Brokers, Tools, Public Trader Card, Free vs Pro, Partner Pro.
- **Retention loop**: Edge Missions, daily check-in, experiments, reminders, first insight, and weekly action plans.
- **Admin/ops loop**: Admin reports, AI Gateway, Email Lab, IB/VIP, user detail, content ops, and trading-system licensing.

Product rule: do not show every feature at once. Dashboard and homepage should always promote the next most useful action, not the full feature catalog.

Detailed keep/hide/remove decisions live in [FEATURE_CATALOG.md](FEATURE_CATALOG.md). If a new feature does not strengthen activation, trade review quality, retention, trust, or admin support, it should not be promoted in primary navigation.

### Are The Recent Features Necessary?

Short answer: yes for the core improvement loop, but not all of them should be visible with equal weight.

The product becomes confusing when acquisition pages, community, brokers, tools, EAs, gamification, admin reporting, and AI all compete for the same attention. The fix is not to remove every supporting feature. The fix is to put each feature in the correct layer.

| Decision | Feature group | Product rule |
| --- | --- | --- |
| Must stay central | Trade Manager EA/Manual Journal, Dashboard, Journal, Analytics, Reports, Rules, Academy, onboarding | These create the core user value: turn trade history into one next action. |
| Keep as conversion/support | Homepage, Community, Trading Systems, Brokers, Tools, Public Trader Card, Free vs Pro | Useful for acquisition and trust, but should not clutter the logged-in dashboard. |
| Keep as retention | Edge Missions, daily check-in, leaderboard, weekly experiments | Good after first value. Do not show them as the main task before a user has trade data. |
| Keep as admin only | Admin Reports, AI Gateway, Email Lab, IB/VIP pipeline, content ops, security | Required for operation and support, but should not leak into user-facing complexity. |
| Hide or remove | Prop firm direction, EA backtest/performance simulator claims, duplicate dashboard alerts, legacy sync-client onboarding (previously "TNT Connect") | These create confusion or overclaim the product. |

### Surface-Area Rules

- Anonymous homepage: one primary action, a small number of supporting paths, and proof before dense feature blocks.
- New user dashboard: show setup and first-data actions only. Hide filters and advanced reports until trade data exists.
- Active trader dashboard: show trading state, current alerts, and one next action. Do not show onboarding banners.
- Admin: show action queues, user/support context, and operational status. Avoid decorative metrics without a next action.
- Community and Trading Systems: use GoldScalperNinja language, but keep the global platform brand as TheNextTrade.

| Feature | User/Admin value | Current state | Primary routes |
| --- | --- | --- | --- |
| Public marketing site | Explain product, trust, and conversion paths without overwhelming visitors | Active | `/`, `/about`, `/contact`, `/edge`, `/faq` |
| Legal pages | Compliance and trust | Active | `/legal/privacy-policy`, `/legal/terms-of-service`, `/legal/cookie-policy` |
| Articles | SEO traffic and education | Active with admin ops | `/articles`, `/admin/articles`, `/admin/articles/ops` |
| Article SEO ops | Find/fix missing SEO and images | Active | `/admin/articles/ops` |
| Academy | Lessons, quizzes, trader education | Active | `/academy`, `/dashboard/academy`, `/admin/academy` |
| Auth/register/login | Account creation and secure access | Active | `/auth/login`, `/auth/signup` |
| First Session Wizard | Helps a new user know exactly what to do after first login | Active, with fresh-user fixture hardening still open | `/dashboard`, `/dashboard/accounts`, `/dashboard/journal` |
| User country reporting | Show registered user geography | Active | `/admin/users`, `/admin/analytics` |
| Main dashboard | Trading performance overview | Active | `/dashboard` |
| Account hub | Manage MT5 accounts (3-account cap on Free & Trial; Unlimited Live for Verified Partner IB; max 3 active Demo) | Active (`AccountListClient` gated on `isVerifiedPro`) | `/dashboard/accounts` |
| Free vs Pro comparison | Explain access limits clearly (includes `AI Weekly Coach` and `AI Cognitive Bias Profiler`) | Active modal | `/dashboard/accounts` |
| Partner Pro request | Upgrade eligible accounts (`Exness`, `Vantage`, `VT Markets`, `Ultima Markets`; Exness Real auto-approves via Exness Partner API) | Active with eligibility rules | `/dashboard/accounts` |
| User Guide | Interactive walkthroughs + `Sync & Plans` tab covering Free, Trial, and Partner IB Pro | Active | `/dashboard/guide` |
| Trade Manager EA Sync | MT5 chart/VPS sync and execution helper | Active, current recommended sync path | `/dashboard/accounts`, `/api/ea/*` |
| Trade Manager Remote Control | Web/mobile remote position control, SL-to-breakeven, partial close, Telegram alerts | Active | `/dashboard/trade-manager`, `/api/remote/*`, `/api/ea/commands/*` |
| Manual Journal | No-install fallback for users who are not ready to connect MT5 | Active | `/dashboard/journal` |
| Trading journal | Manual/imported trade review | Active | `/dashboard/journal` |
| Strategies & Playbooks | Define setups, tag trades, and compare strategy win rate / profit factor | Active | `/dashboard/strategies` |
| Performance analytics | User trading insights | Active | `/dashboard/analytics`, `/dashboard/reports` |
| Mistake & pattern tracking | Rule compliance and mistake review inside Analytics & Journal | Active | `/dashboard/analytics`, `/dashboard/journal` |
| Intelligence/Pro analytics | `EdgeLeakDetector`, `RuleViolationTracker` (via `getAccountProAccess`), `AiCoachCard` (24h cache gated on `!proLoading && isPro`), `CognitiveBiasProfiler`, `AutoWeeklyPlan` | Active/Pro-gated (Days 1–7 Trial + Partner Pro) | `/dashboard/intelligence` |
| Edge missions & daily check-in | Retention, streak, and habit loop | Active | `/dashboard/learning`, `/dashboard/settings/streak` |
| Leaderboard & Loyalty | Trader discipline leaderboard and Partner IB Loyalty USDT rewards | Active | `/dashboard/leaderboard`, `/dashboard/loyalty`, `/admin/loyalty`, `/admin/competitions` |
| Trading systems/downloads | Free `Trade Manager EA` (`product.isFree = true` in `SystemsList` & `/api/user/downloads/[productId]`); Partner IB `.ex5` licenses for `GoldScalperNinja EA`, `GSN Shadow Matrix`, and `GSN SNR System` (legacy AI Chart Analysis dead code removed) | Active | `/trading-systems`, `/dashboard/trading-systems`, `/dashboard/trading-systems/[slug]`, `/admin/trading-systems` |
| MT5 Cloud Sync | Cross-platform MT5 Android client emulation (`mt5-cloud-sync/`) for no-PC automated trade history sync & broker server search | Active | `/dashboard/accounts`, `/admin/ib/sync-requests`, `/api/mt5/brokers/search` |
| Admin reports | System health and business reporting | Active | `/admin/reports` |
| Admin analytics | Traffic, country, campaign, event analysis | Active | `/admin/analytics` |
| Admin users/detail | User support and management | Active | `/admin/users` |
| Admin IB/VIP | VIP pipeline and trader monitoring | Active | `/admin/ib` |
| Admin AI Gateway | Configure providers/models, route AI requests, and monitor gateway activity | Active | `/admin/ai`, `/admin/ai/providers`, `/admin/ai/models`, `/admin/ai/requests`, `/admin/ai/audit` |
| Email Lab | Test every transactional email against Mailtrap/SMTP before production | Active | `/admin/email-lab` |
| Security admin | Security logs and blocked IPs | Active | `/admin/security` |
| GA4 | External web analytics | Optional | Config-driven |
| Email notifications | Transactional and product lifecycle email | Partially active, see [EMAIL.md](EMAIL.md) | Service-driven |
| Sync Health Center | Visualizes sync logs, issues, and recovery actions | Active | `/dashboard/accounts?health=sync` |
| Privacy Presets | Segmented profile visibility presets & live preview | Active | `/dashboard/settings/profile` |
| Trading Style Assessment | 14-question psychology engine, 8 archetypes, in-dashboard test/retake, profile share | Active | `/trading-style`, `/dashboard/settings/trading-style`, `/dashboard/settings/profile` |
| Rulebook & Goals | CRUD for rules/goals and compliance tracking | Active | `/dashboard/rules` |
| Pre-trade Planning | Plan setups, checklists, and match actual trades | Active | `/dashboard/journal?tab=plans` |
| Plan vs Actual | Compare a planned setup to the executed trade | Active | `/dashboard/journal?tab=plans`, trade detail |
| Safe public sharing | Public trader card (3D tilt), trading archetype badge, OG image | Active | `/trader/[username]`, `/share/[id]`, `/api/og/trader/[username]` |
| Weekly Coach action loop | Turns trade data, rules, leaks, and reports into next actions | Active | `/dashboard`, `/dashboard/reports/weekly` |
| Personalized Improvement Loop | 1-click 10-trade experiment, auto progress sync, result review, and rule promotion | Active | `/dashboard`, `/dashboard/reports`, `/dashboard/rules` |
| Deep AI & Analytics | Disposition Effect, Tilt Index, 24-Hour Intraday Heatmap, and R:R Optimizer | Active | `/dashboard/analytics`, `/dashboard/intelligence` |
| Mobile WebApp UX Optimization | Touch-friendly bottom sheet, 16px min font-size fix, zero horizontal scroll | Active | Site-wide mobile viewport |
| Admin Activation & Funnel | Real-time 9-stage conversion funnel, 7-14 day retention window, stage drilldowns | Active | `/admin/reports` |
| Community & Signals | 10 curated posts/tab (Forex, Crypto, Indices, Commodities), Randomizer, Lightbox | Active | `/community`, `/admin/ib/pipeline` |
| Economic Calendar | Public market-events tool | Active | `/tools/economic-calendar` |

## Current Product Decisions

- Keep `/docs` compact, but detailed enough for developer handoff.
- Keep Prop firm functionality out of the current public/product direction unless re-approved.
- Use Edge as the user-facing progress language. Keep internal `xp` naming only for compatibility until refactored.
- Prioritize user-facing clarity over admin-only polish when tradeoffs are needed.
- Current user-facing sync paths are **Trade Manager EA** and **Manual Journal**. Legacy sync-client/API code (previously "TNT Connect") may remain for compatibility, but should not be promoted in new UI unless the product direction changes again.
- For metrics, never show technically correct but confusing values without explanation.
- TraderWaves-inspired features should strengthen TheNextTrade's core loop, not copy competitor features blindly.
- Completed QA reports should be deleted after verification. New feature work should be judged by whether it improves activation, trade review quality, retention, or admin support.

## TraderWaves-Level Improvement Loop

The current product target is:

`Connect or log trades -> Check sync health -> Define rules/goals -> Plan trades -> Link actual trades -> Review rule compliance -> Receive weekly coach action -> Share safely if desired`

The loop is implemented through these user surfaces:

| Loop step | Primary route | Product behavior |
| --- | --- | --- |
| Connect/log trades | `/dashboard/accounts`, `/dashboard/journal` | User brings MT5 trades through Trade Manager EA sync or Manual Journal. |
| Check sync health | `/dashboard/accounts?health=sync` | User sees account health, stale/disconnected states, sync attempts, and recovery actions. |
| Define rules/goals | `/dashboard/rules` | User creates personal rules and behavior goals, then tracks compliance. |
| Plan trades | `/dashboard/journal?tab=plans` | User creates a trade plan before execution. |
| Link actual trade | `/dashboard/journal?tab=plans`, trade detail | User links the executed trade back to the plan. |
| Review plan vs actual | trade detail / plan panel | User compares planned entry/SL/TP/size/notes with actual execution. |
| Weekly coach action | `/dashboard/reports/weekly`, `/dashboard` | Weekly Coach converts leaks and strengths into one next action. |
| Share safely | `/trader/[username]`, `/share/[id]`, `/api/og/trader/[username]` | Privacy presets decide which values appear publicly. |

Feature status:

- The core loop is feature-complete for internal/staging use.
- The main release risk is feature density, not missing screens. Keep the UI focused on one next action per context.
- Legacy sync labels/data may still exist in old code paths. New copy and flows should use Trade Manager EA or Manual Journal.

## Public Product

- Homepage explains TheNextTrade and trusted partners.
- Public pages include About, Contact, Edge, legal pages, articles, Academy, brokers, and trading tools.
- Articles support SEO fields, featured images, inline images, comments, helpful votes, and admin content ops.
- Brokers should focus on brokers, exchanges, and VPS hosting. Prop firm blocks were intentionally removed from the public partner direction.

## Auth And Onboarding

- Auth uses Supabase Auth with custom login/register UI.
- Registration is step-based, premium/gold styled, and auto-detects country where possible.
- New verified users go to `/onboarding`. Later logins also return incomplete users to `/onboarding` until they complete or skip it.
- `/onboarding` country uses this priority: saved profile country, signup metadata country, request geo headers, then environment fallback.
- Country display should show flag plus country name, without repeating the country code in list rows.
- Welcome email should be sent only after successful email verification.
- Auth security should include rate limiting, Turnstile in production, safe errors, and audit logging.

### First-User Activation Path

The ideal new-user flow is:

`Sign up → Verify email → /onboarding (4 steps) → Connect account → Sync first trade → Review dashboard`

Onboarding is a 4-step wizard:

1. **Identity**: Username (required), Avatar (optional), Bio (optional).
2. **Trading Goal**: Track trades, Find mistakes, Build discipline, Prepare for Pro.
3. **Sync Path**: Trade Manager EA (recommended desktop/MT5 path) or Manual Journal.
4. **Next Action**: Dynamic CTA based on sync choice, shows unlocked features.

Onboarding stores progress in `User.settings.onboarding` (JSON field, no migration needed). `preferredSyncMethod` is the source of truth for downstream setup copy, so Account Hub must keep showing the user's chosen Trade Manager EA / Manual path. Users who complete or skip onboarding are not forced through it again.

Dashboard activation continues from onboarding through the **First Session Wizard**.

First Session Wizard behavior:

- Lives on `/dashboard` as a modal, with a compact `Finish Setup` launcher after dismiss.
- Shows a compact "You are here" setup trail so users understand the path: `Account -> Sync Method -> First Data -> Dashboard Live`.
- Does not replace `/onboarding`. It does not ask for username, avatar, country, or bio again.
- Uses existing product surfaces instead of rebuilding them:
  - Add account: `/dashboard/accounts?action=add&source=first-session`
  - Trade Manager EA setup: `/dashboard/accounts?setup=sync&method=ea&source=first-session`
  - Manual journal: `/dashboard/journal?action=log-trade&source=first-session`
- Supports two current user-facing paths: Trade Manager EA and Manual Journal.
- Stores state in `User.settings.onboarding.firstSession`.
- Also writes `User.settings.onboarding.preferredSyncMethod` when the user chooses Trade Manager EA or Manual, so the dashboard activation checklist stays consistent.
- Auto-opens only for users who have not reached first value yet.
- First value means the user has at least one trading account and at least one synced or manually logged trade.
- Existing active users with trade history are not interrupted.
- If the user has no trade data, dashboard account/date filters are hidden because there is nothing meaningful to filter yet.
- The same no-trade filter rule applies to `/dashboard/journal`, `/dashboard/sessions`, `/dashboard/analytics`, `/dashboard/intelligence`, and `/dashboard/psychology`.
- If a user has at least one account but no trades after 24 hours, `/dashboard` shows a small first-data reminder instead of a modal.
- The first-data reminder CTA follows `preferredSyncMethod`:
  - Trade Manager EA: opens `/dashboard/accounts?setup=sync&method=ea&source=first-data-reminder`
  - Manual Journal: opens `/dashboard/journal?action=log-trade&source=first-data-reminder`
- `Remind me tomorrow` stores `firstDataReminderDismissedUntil` in `User.settings.onboarding.firstSession`.

Dashboard activation checklist and coach nudges continue after the wizard. CTAs are personalized based on `preferredSyncMethod`.

Approved next optimizations for new users:

- **Activation funnel reporting**: `/admin/reports` already has a partial funnel, but it must be expanded from a Pro-oriented funnel into a first-value funnel. Track `Signed Up -> Verified -> Onboarding Started -> Onboarding Completed/Skipped -> Sync Method Selected -> Account Connected -> First Trade Data -> First Insight Viewed -> Weekly Review Generated -> Pro Requested -> Pro Active`.
- **Light stuck-user reminders**: use in-app reminders first, then at most one 24h and one 72h lifecycle email if the user has not connected an account or has connected an account but still has zero trade data.
- **First Insight Moment**: after the first synced or manually logged trade, show a one-time success moment that tells the user what changed and gives one next action, such as `View my first insight`.
- **Mobile fallback**: if the user is on mobile and picks Trade Manager EA sync, explain that MT5 sync requires desktop/VPS, offer `Send setup link to desktop`, and keep `Log manually for now` as a clear fallback.

## Account Hub

Route: `/dashboard/accounts`.

User goals:

- Add/connect MT5 accounts.
- Understand whether an account is Free or Pro.
- Set up Trade Manager EA sync or start Manual Journal.
- View account dashboard.
- Request Partner Pro only when the broker/account is eligible.

UX rules:

- Free vs Pro comparison lives in a modal opened by a clear button.
- `PRO` implies EA access. Do not show separate `EA` and `PRO` chips together.
- Do not show duplicate negative states such as `Not Supported` and `Not eligible` for the same account.
- Keep account-card footer actions aligned and easy to scan.
- Accounts with `totalTrades = 0` prioritize first-data CTA:
  - Trade Manager EA users see `Sync first trades`, opening the selected sync setup.
  - Manual users see `Log first trade`, routing to Journal with `source=account-card`.
  - `Dashboard` remains secondary because opening an empty dashboard is less useful for a new user.
- Accounts with `totalTrades > 0` return to the normal `Dashboard` + `Sync` action layout.

## Trade Sync

Current user-facing sync methods:

- **Trade Manager EA**: MT5 Expert Advisor/utility path for users on desktop or VPS. This is the recommended real-time sync and remote execution-support path.
- **MT5 Cloud Sync (`mt5-cloud-sync/`)**: Cross-platform automated history sync for mobile/no-PC users. Emulates the official MT5 Android app (`metatrader5.apk` + Java UniDBG) directly on the Linux/Node.js server using AES-256-GCM encrypted Investor/Master credentials — no Windows VPS worker required.
- **Manual Journal**: Users can start without sync and log trades manually (with **Support-Sync Tickets** available as concierge fallback).

Legacy compatibility:

- Old sync-client code (previously "TNT Connect") and old `/api/sync/*` references may remain in code/history for backwards compatibility, but they are not the current recommended setup path.
- If legacy sync data is displayed, label it safely as a legacy import/source rather than promoting it as a new onboarding option.

The Sync Wizard (`TradeSyncWizard`) is a streamlined **3-step flow**:

1. **Step 1 — Sync API Key & Registered Accounts**: View/generate the 64-character Sync API Key, copy with 1 click, inspect registered MT5 accounts, and download the EA file.
2. **Step 2 — Step-by-Step MetaTrader 5 Setup**: Guided 4-action setup inside MT5 (`Tools -> Options -> Expert Advisors`, whitelist WebRequest URL with 1-click Copy button, enable Algo Trading & attach Trade Manager EA, paste Sync API Key in the SYNC tab).
3. **Step 3 — Verify Connection**: Automated checks for `API key generated`, `MT5 account registered`, `Heartbeat detected`, and `Trades synced` via `/api/sync/status`, plus inline troubleshooting.

- Server URL for EA WebRequest configuration comes from `getSyncServerUrl()` in `src/lib/sync/sync-urls.ts`, driven by environment variables (`NEXT_PUBLIC_SYNC_SERVER_URL || NEXT_PUBLIC_APP_URL`).
- Verify step checks: API key generated, accounts exist, heartbeat detected, first trade synced.
- `/api/sync/status` provides a clean summary of sync state.

User-facing sync should explain:

- Which account is connected.
- Which method last synced the account.
- Last sync time and sync result.
- What to do when sync fails (troubleshooting blocks per method).

## Journal And Dashboard Metrics

- Manual and imported trades live in the journal.
- Dashboard shows balance/equity, period P/L, win rate, trade score, quick stats, charts, and symbol distribution.
- Win rate should calculate only true profitable wins over closed trades. Break-even trades should not be counted as wins.
- Win rate returns `null` when there are no decisive trades. Display as `--`, never `0%`.
- Profit factor uses `Infinity` when there are no losses. Display as `∞`. Never display `999`.
- All KPI cards use the centralized `MetricHelp` component with definitions from `src/lib/metrics/metric-definitions.ts`.
- Desktop: tooltip on hover. Mobile: popover on tap. All have `aria-label` for accessibility.
- Risk warnings must distinguish missing imported SL data from actual risky behavior.

## Edge System

Edge is the product language for progress and trader discipline. The database may still use `xp` internally for compatibility, but user-facing copy should prefer Edge.

Route: `/dashboard/learning` and `/dashboard/settings/streak`.

User goals:

- Know what to do today.
- Claim daily check-in once per day.
- See progress toward useful missions.
- Understand why a mission matters.

Daily check-in should appear every new day if unclaimed.

## Analytics And Reports

User-facing:

- `/dashboard/analytics`, `/dashboard/reports`, `/dashboard/sessions`, and `/dashboard/intelligence` help traders understand performance and behavior.
- Analytics-style pages should not show account/date filters until the user has at least one `JournalEntry`.
- Once the user has trade data, filters return where relevant:
  - `/dashboard/journal`: account + date filter
  - `/dashboard/sessions`: account + date filter
  - `/dashboard/analytics`: account filter only
  - `/dashboard/intelligence`: account + date filter

Admin-facing:

- `/admin/reports` shows north star, lifecycle, quality, revenue, friction, content ROI, alerts, and action queue.
- `/admin/reports` currently covers activation partially. The next target is to make it the canonical admin view for where new users get stuck before first value.
- `/admin/analytics` shows traffic, countries, registered user countries, referrers, devices, campaigns, and events.
- `/admin/users` shows country, activity, user detail, accounts, sessions, notes, and admin actions (including 1-click **Impersonate Trader** from row actions).
- `/admin/users/behavior` is the segmentation console: **Needs Attention** (urgency, risk signals, one-click impersonation) and **Value Radar** (high-IB-value traders, trading tempo, product adoption).
- `/admin/users/[id]` is structured into a high-density left identity column + **3 right-hand tabs** (`Overview`, `Accounts & Plan` [value="accounts"] bundling VIP/Pro status, connected trading accounts with 1-click IB attribution, and EA license oversight, and `Coaching & Analytics`) and opens with a **narrative summary** — a template-generated behavioural synopsis at the top of the page (behaviour status, trading cadence, risk and value indicators). It is computed from existing trade data, never written by AI, and performs zero database writes on view.
- `/admin/trading-systems/[id]` is the dual-tab EA product detail console: **Product Configuration** (binary upload, versioning, release announcements) and **Telemetry & Accounts** (live MT4/MT5 accounts, pulsing heartbeat status, and EA Farm Capital data aggregating `confirmedFarmBalanceUSD` vs `userPoolBalanceUSD`).
- `/admin/trading-systems/brokers` owns per-broker, per-symbol **commission rates** (with a wildcard `*` fallback). These rates drive estimated IB gross revenue.
- `/admin/messages` is the customer inquiry triage console: 4-status lifecycle (`new`, `read`, `replied`, `archived`), auto-read on click, client-side `mailto:` reply link, internal triage notes, and multi-field search.
- `/admin/ib/sync-requests` covers in-process **MT5 Cloud Sync jobs** (`mt5-cloud-sync/` Android client emulation), **Manual Sync Support Tickets**, and audited MT5 credential reveal/copy (`ADMIN_VIEW_CREDENTIAL`).

## IB Business Model

The platform charges traders **$0**. Revenue comes entirely from **IB rebates paid per traded lot** by the partner brokers. This means every revenue number in the admin is an *estimate of rebate owed*, not money collected from users.

Partner brokers (VIP-eligible) and current rebate on gold:

| Broker | Rebate per lot (XAUUSD) |
| --- | --- |
| Exness | $6 (auto-verifies & auto-approves Real IB accounts via Exness Partner API) |
| Vantage | $17 |
| VT Markets | $17 |
| Ultima Markets | $17 |

Rates live in `BrokerCommissionRate` (per broker + symbol, with a `*` wildcard fallback of `0`). Edit them at `/admin/trading-systems/brokers`.

**IB attribution is the gate that decides whether an account earns rebate and unlocks Verified Partner IB Pro + Live EA `.ex5` licenses.** Every trading account carries an `ibAttribution` value:

- `CONFIRMED` — verified as belonging to this IB (automatically via Exness Partner API for Exness Real accounts, or manually in `/admin/users/[id]` via `updateTradingAccountIbAttribution`). Counts toward revenue and eligible volume, and automatically:
  1. Issues/activates the account's unified `TradingAccount.licenseKey`,
  2. Upserts `ProEntitlement` to `ACTIVE` (`IB_VERIFIED`),
  3. Upserts `EALicense` to `APPROVED` (unlocking Live EA `.ex5` licenses: `GoldScalperNinja EA`, `GSN Shadow Matrix`, `GSN SNR System`, alongside free `Trade Manager EA`), and
  4. Syncs the updated license list to the GitHub backup repository (`syncLicensesToGitHubBackup`).
- `NOT_OURS` — verified as *not* this IB. Never counts toward revenue, suspends matching `EALicense` records, and removes `IB_VERIFIED` `ProEntitlement`.
- `UNKNOWN` — the default, meaning nobody has verified it yet. Never counts.

Revenue stays **$0** unless *both* conditions hold: the account is `CONFIRMED` **and** its broker matches a row in the broker table. A `CONFIRMED` account on a broker the platform does not have a record for still returns $0 — the two gates are independent, and forgetting the second one is an easy mistake when debugging a missing revenue figure.

## Academy

- Academy supports levels, modules, lessons, quizzes, progress, certificates, comments, and helpful votes.
- Admin can manage Academy content.
- Study activity can feed Edge missions.

## Admin Operations

Admin modules:

- Users and user detail (with narrative summary, 3-tab CRM [Overview, Accounts & Plan, Coaching & Analytics], and per-account IB attribution).
- User behaviour segmentation and value radar (`/admin/users/behavior`).
- Customer inquiries and contact message triage (`/admin/messages`: 4 statuses, auto-read, client-side mailto: reply, internal notes).
- Reports and analytics (`/admin/reports`, `/admin/analytics`).
- Articles and article ops, including SEO/image fixes.
- Academy management (`/admin/academy`).
- IB/VIP pipeline, trader monitor, and the sync request console (`/admin/ib/*`).
- EA products, accounts, brokers (including commission rates), settings, and live EA fleet stats (`/admin/trading-systems/*`).
- Security logs and blocked IPs (`/admin/security`).

Admin screens should be action-oriented: each report should make the next action obvious.
