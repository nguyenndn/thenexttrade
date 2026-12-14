# System

Last reviewed: 2026-12-14

TheNextTrade is a trader operating system: Trade Manager EA/manual/cloud trade capture, remote EA execution control, journal, analytics, Academy, Edge missions, Partner Pro/VIP operations, AI Gateway, trading-system access, and admin reporting in one Next.js app. For the complete Vietnamese Business Analyst / SRS specification across all 10 modules, read [MASTER_BA_SPECIFICATION.md](MASTER_BA_SPECIFICATION.md). For route-level behavior specs, use [FEATURE_SPECS.md](FEATURE_SPECS.md).

## Stack

| Layer | Current choice |
| --- | --- |
| App | Next.js App Router, React, TypeScript |
| UI | Tailwind CSS, Radix primitives, Lucide icons |
| Database | PostgreSQL via Prisma |
| Auth | Supabase Auth plus app-owned profile/session/security data |
| MT5 Cloud Sync | Cross-platform `mt5-cloud-sync/` (Node.js + Java OpenJDK 17+ UniDBG emulating `metatrader5.apk`) |
| Storage | Cloudflare R2 through `src/lib/storage/object-storage.ts` |
| Email | SMTP through `src/lib/services/email.service.ts` |
| Analytics | Internal Postgres analytics plus optional GA4 |
| Deploy | Linux Cloud Server / VPS + Coolify (`https://thenexttrade.app`) behind Cloudflare — no Windows VPS, not Vercel |

## Data Flow

```mermaid
flowchart TD
  Visitor[Visitor] --> App[Next.js App Router]
  Trader[Trader] --> App
  Admin[Admin / Editor] --> App
  App --> Supabase[Supabase Auth]
  App --> Prisma[Prisma Client]
  Prisma --> Postgres[(PostgreSQL)]
  App --> R2[Cloudflare R2]
  App --> SMTP[SMTP provider]
  App --> InternalAI[Internal AI Gateway]
  InternalAI --> OpenRouter[OpenRouter / provider gateway]
  App -->|Primary Remote Command: TCP Socket 10-50ms| Bridge[.NET MT5 Direct Socket Bridge Port 5055]
  Bridge <-->|Direct Socket| EA[Trade Manager EA / MT5 EA]
  App -->|Fallback Remote Command: create EaCommand| Prisma
  EA -->|poll /api/ea/commands/pending| EaApi[/api/ea/*/]
  EA -->|heartbeat & trade sync| EaApi
  LegacySync[Legacy sync clients] --> SyncApi[/api/sync/*/]
  EaApi --> Prisma
  SyncApi --> Prisma
  App -->|in-process CloudSyncService| ApkSync["mt5-cloud-sync (MT5 Android APK + UniDBG Java)"]
  ApkSync <-->|MT5 Mobile Protocol| BrokerSrv[MT5 Broker Server]
  ApkSync -->|upsert deals & Mt5ImportJob| Prisma
  ApkSync -->|sync failure fallback| Ticket[SupportSyncTicket]
  Ticket --> Admin
```

## Core Data Areas

Source of truth: `prisma/schema.prisma`.

- Auth and user profile: `User`, `Profile`, `UserSession`, `AuditLog`, `SecurityLog`, `BlockedIP`.
- Trading: `TradingAccount`, `JournalEntry`, `SyncHistory`, `TradePlan`, `TradingRule`, `TradeRuleCheck`, `TraderGoal`, broker/account sync metadata.
- Growth & Improvement Loop: `TraderInsightSnapshot` (`trader_insight_snapshots`), `ImprovementExperiment` (`improvement_experiments`), `CoachActionPlan`, `CoachActionPlanItem`.
- Product access: Pro/VIP entitlement, trading-system licenses/downloads.
- Academy: levels, modules, lessons, quizzes, progress, certificates.
- Gamification: Edge points, missions, achievements, daily check-in.
- Analytics: `PageView`, `AnalyticsEvent`, country/referrer/device/campaign data.
- Content: articles, images, SEO fields, comments, votes, content ops metadata.
- User activation state: first-session wizard, selected sync path, reminder dismissal, first sync celebration. Stored under `User.settings.onboarding.firstSession`.

## Route Groups

Source of truth: `src/app`.

- Public: `/`, `/get-started`, `/about`, `/contact`, `/edge`, `/faq`, `/legal/*`, `/articles`, `/academy`, `/brokers`, `/tools/*`, `/trading-style`, `/community`, `/trading-systems`, `/trader/[username]`, `/share/[id]`, `/certificate/*`.
- Auth: `/auth/login`, `/auth/signup`, `/auth/verify-email`, `/auth/verify-2fa`, `/auth/forgot-password`, `/auth/update-password`, `/onboarding`.
- User dashboard: `/dashboard`, `/dashboard/accounts`, `/dashboard/journal`, `/dashboard/sessions`, `/dashboard/analytics`, `/dashboard/intelligence`, `/dashboard/reports/*`, `/dashboard/rules`, `/dashboard/strategies`, `/dashboard/trade-manager`, `/dashboard/trading-systems`, `/dashboard/learning`, `/dashboard/loyalty`, `/dashboard/leaderboard`, `/dashboard/guide`, `/dashboard/academy/*`, `/dashboard/settings/*`.
- Admin: `/admin`, `/admin/reports`, `/admin/analytics`, `/admin/release-health`, `/admin/users`, `/admin/users/behavior`, `/admin/users/[id]`, `/admin/ib/*`, `/admin/trading-systems/*`, `/admin/articles/*`, `/admin/academy/*`, `/admin/competitions`, `/admin/loyalty`, `/admin/notifications/*`, `/admin/messages`, `/admin/feedback`, `/admin/ai/*`, `/admin/email-lab`, `/admin/security`, `/admin/settings`.
- APIs: `/api/sync/*`, `/api/ea/*`, `/api/remote/*`, `/api/mt5/brokers/search`, `/api/v1/ai/*`, `/api/analytics/*`, `/api/admin/*`, `/api/articles/*`, `/api/academy/*`, `/api/cron/*`, `/api/trade-plans/*`, `/api/trading-accounts/*` (plus legacy `/api/worker/jobs/*`).

Navigation source of truth: `src/config/navigation.ts`.

## Code Ownership Map

Use this table when assigning bugs or feature work.

| Area | Main routes | Main code paths | Data/services |
| --- | --- | --- | --- |
| Public pages | `/`, `/about`, `/contact`, `/edge`, `/legal/*` | `src/app/(public)`, public page files under `src/app` | SEO helpers, analytics tracking |
| Articles/CMS | `/articles`, `/admin/articles`, `/admin/articles/ops` | `src/app/articles`, `src/app/admin/articles`, article components | Article models, image storage, SEO checks |
| Auth & OTP Verification | `/auth/login`, `/auth/signup`, `/auth/verify-email`, `/auth/verify-2fa` | `src/app/auth`, `src/app/auth/actions.ts`, middleware/proxy | Supabase Auth (`generateLink` 8-digit OTP + SMTP fallback), `User`, `Profile`, sessions, security logs |
| Dashboard shell | `/dashboard/*` | `src/app/dashboard/layout.client.tsx`, `src/components/dashboard`, `src/components/pro/ProProvider.tsx`, `src/components/dashboard/VipStatusWidget.tsx`, `src/config/navigation.ts` | Auth session, profile, navigation, `isVerifiedPro` client context, `VipStatusWidget` (`"Pro Intelligence & AI trial active"` during Trial; passes `isPro={false}` to `ProBenefitsModal`) |
| Main dashboard | `/dashboard` | `src/app/dashboard/page.tsx`, `src/app/dashboard/DashboardClient.tsx` | dashboard stats, chart queries, performance helpers, first-session activation state |
| Account hub & Main Account | `/dashboard/accounts` | `src/components/trading-accounts/AccountListClient.tsx`, `AddAccountModal.tsx`, `TradeSyncWizard.tsx`, `src/actions/accounts.ts`, `src/actions/cloud-sync.ts`, `src/app/api/trading-accounts/route.ts`, `src/actions/main-account.ts`, `src/lib/sync/sync-urls.ts` | `TradingAccount`, `hasVerifiedPartnerPro()` / `isVerifiedPro`, 4-tier default account hierarchy (`resolveDefaultAccountId`), 1-yr cookie persistence, 3-account cap shared by Free & 7-Day Trial (max 3 active Demo cap via `isDemoTradingAccount`), Free vs Pro modal (`AI Weekly Coach`, `AI Cognitive Bias Profiler`) |
| User Guide | `/dashboard/guide` | `src/app/dashboard/guide/page.tsx`, `src/components/guide/*` | Interactive in-dashboard User Guide (guided setup walkthroughs, menu explorer, FAQ, and Sync & Plans comparison tab) |
| Sync Health Center | `/dashboard/accounts?health=sync` | `src/components/trading-accounts/SyncHealthCenter.tsx`, `SyncHealthSummaryCard.tsx`, `SyncHealthAccountRow.tsx`, `SyncRecoveryAction.tsx` | `TradingAccount`, `SyncHistory`, `ImportHistory`, `src/lib/sync-health.ts` |
| Trade Manager EA sync | account setup, EA APIs | `src/app/api/ea/*`, `src/app/api/sync/*`, trading-system download/config surfaces | API key auth, commands, account heartbeat, first-data sync |
| Trade Manager Remote Control (Hybrid) | `/dashboard/trade-manager`, `/api/remote/*`, `/api/ea/commands/*` | `src/app/dashboard/trade-manager/*`, `src/app/api/remote/*`, `src/app/api/ea/commands/*` | Hybrid execution: Primary .NET MT5 Socket Bridge microservice (Port 5055, 10-50ms TCP) + Secondary `EaCommand` polling fallback |
| MT5 Cloud Sync (Android APK Engine) | `/dashboard/accounts`, `/admin/ib/sync-requests`, `/api/mt5/brokers/search` | `mt5-cloud-sync/*`, `src/actions/cloud-sync.ts`, `src/actions/admin-sync-requests.ts`, `src/app/api/mt5/brokers/search/route.ts`, `src/lib/credentials/investor-password.server.ts` | Cross-platform `CloudSyncService` (`metatrader5.apk` + Java UniDBG `mt5-native-runner.jar`), `Mt5ImportJob`, `SupportSyncTicket`, `TradingAccountCredential` (AES-256-GCM `v1`) |
| Legacy sync compatibility | old sync APIs/app artifacts | `src/app/api/sync`, `src/app/api/app/version` | backwards-compatible import handling only; do not promote in new UI |
| Journal & Strategies | `/dashboard/journal`, `/dashboard/strategies`, `/api/cron/journal-autopilot` | journal pages/components/actions, `src/app/dashboard/strategies/*`, `src/lib/journal/autopilot.server.ts` | `JournalEntry`, `Strategy`, `TradingDayNote`, imports, manual trades, AI gateway journal autopilot |
| Trade plans | `/dashboard/journal?tab=plans` | `src/components/journal/TradePlanList.tsx`, `TradePlanCard.tsx`, `TradePlanModal.tsx`, `PlanVsActualPanel.tsx`, `src/actions/trade-plans.ts` | `TradePlan`, `JournalEntry`, account/symbol matching |
| Rulebook and goals | `/dashboard/rules`, `/dashboard/intelligence` | `src/app/dashboard/rules/page.tsx`, `src/components/rules/*`, `src/actions/rulebook.ts`, `src/actions/rule-violations.ts` | `TradingRule`, `TradeRuleCheck`, `TraderGoal`, Rule Violation Tracker (`getAccountProAccess(user.id, account.id)` enables Trial Days 1–7 and locks Day 8) |
| Trading Style Assessment | `/trading-style`, `/dashboard/settings/trading-style`, `/dashboard/settings/profile` | `src/app/trading-style`, `src/components/trading-style/*`, `src/lib/trading-style/*`, `src/actions/trading-style.ts` | `User.settings.tradingStyle`, 8 Archetypes, 6 Dimensions, scoring engine |
| Privacy and public sharing | `/dashboard/settings/profile`, `/trader/[username]`, `/share/[id]`, `/api/og/trader/[username]` | `src/lib/profile/privacy-presets.ts`, profile settings, public profile/share/OG routes | `Profile`, public stats queries, privacy flags, verified archetype badge |
| Reports/analytics | `/dashboard/analytics`, `/dashboard/reports`, `/admin/reports`, `/admin/analytics` | dashboard/admin report pages, `src/lib/analytics.ts`, `src/lib/track.ts` | `PageView`, `AnalyticsEvent`, trade/account/user aggregates |
| Edge missions, Loyalty & Leaderboard | `/dashboard/learning`, `/dashboard/loyalty`, `/dashboard/leaderboard`, `/admin/loyalty`, `/admin/competitions` | learning/loyalty/leaderboard pages, `src/actions/edge-missions.ts`, `src/lib/gamification.ts` | `EdgeEvent`, `UserMissionProgress`, `LoyaltyTier`, `LoyaltyClaim`, `Competition` |
| Academy | `/academy`, `/dashboard/academy`, `/admin/academy`, `/certificate/[id]`, `/certificate/master/[userId]` | academy routes/components/actions, `src/lib/certificates/certificate-share.server.ts`, `src/components/academy/CertificateShareModal.tsx`, `CertificateShareScale.tsx` | levels, modules, lessons, quizzes, progress, certificates, public share-cards |
| Certificate OG images | `/api/og/certificate/[id]`, `/api/og/certificate/master/[userId]` | `src/app/api/og/certificate/[id]/route.tsx`, `src/app/api/og/certificate/master/[userId]/route.tsx` | `next/og` dynamic preview cards for certificate share links |
| Trading systems & Unified Licensing | `/trading-systems`, `/dashboard/trading-systems`, `/admin/trading-systems` | trading system public, user, and admin pages, `src/components/dashboard/trading-systems/SystemsList.tsx`, `src/app/dashboard/trading-systems/[slug]/page.tsx`, `src/components/dashboard/trading-systems/VipTabSummary.tsx`, `src/app/api/user/downloads/[productId]/route.ts`, `src/lib/ea/github-license-sync.server.ts`, `src/lib/ea/exness-partner-api.server.ts`, `src/lib/ea/exness-auto-approve.server.ts` | `EAProduct`, `EALicense`, `ProEntitlement`, `LicenseGitHubSyncJob`; Trade Manager EA (`product.isFree = true`) downloadable free on UI & API; Live EAs & VIP Telegram across 4 Partner Brokers (**Exness**, **Vantage**, **VT Markets**, **Ultima Markets**) with Exness Partner API auto-verification/auto-approval |
| Community / GoldScalperNinja | `/community` | `src/app/community/page.tsx`, `src/components/community/*`, `src/config/telegram.ts` | Telegram/community funnel, broker setup guidance |
| AI Gateway | `/admin/ai`, `/dashboard/intelligence` | `src/actions/admin/ai-gateway.ts`, `src/actions/ai-coach.ts`, `src/components/analytics/AiCoachCard.tsx`, `src/lib/ai-gateway/*`, `src/components/admin/ai/*` | providers, models, routing, request logs, audit; `AiCoachCard` gates 24h `localStorage` cache hydration on `!proLoading && isPro` (clearing insight when `!isPro`) |
| Economic calendar | `/tools/economic-calendar` | `src/app/tools/economic-calendar`, `src/lib/services/economic-calendar.ts` | configured calendar provider data |
| Email Lab | `/admin/email-lab` | `src/app/admin/email-lab`, `src/lib/services/email.service.ts`, `src/lib/emails/*` | SMTP/Mailtrap template testing |
| Admin users & 3-Tab CRM | `/admin/users`, `/admin/users/[id]`, `/admin/users/behavior` | `src/app/admin/users/[id]/page.tsx`, `UserDetailTabsWrapper.tsx`, `UserOverviewTab.tsx`, `UserVipProTab.tsx`, `UserAccountsList.tsx`, `UserLicensesList.tsx`, `UserCoachingAnalyticsTab.tsx`, `src/actions/admin-impersonate.ts` | 3-Tab CRM (`Overview`, `Accounts & Plan` [value="accounts"] bundling VIP/Pro + Accounts + Licenses, `Coaching & Analytics`), 1-click IB `CONFIRMED` unlock, Impersonate Trader |
| Admin Inquiries & Messages | `/admin/messages` | `src/app/admin/messages/page.tsx`, `src/actions/admin/messages.ts`, `src/components/admin/messages/*` | `ContactMessage`, 4 statuses (`new`, `read`, `replied`, `archived`), auto-read transition, client-side `mailto:` reply, staff triage notes |
| Security | `/admin/security` | security admin pages/APIs | `AuditLog`, `SecurityLog`, `BlockedIP` |
| Email | no single route | `src/lib/services/email.service.ts`, email actions | SMTP provider, templates, send logs later |
| Storage | media and generated files | `src/lib/storage/object-storage.ts` | R2/local storage adapter |

## New-User Activation

The first-session activation flow is the current source of truth for new users after signup/verification.

Primary code paths:

- `src/lib/onboarding/first-session.server.ts`: computes activation step, next action, reminder visibility, and preferred sync path.
- `src/actions/first-session-onboarding.ts`: saves sync preference, dismisses reminders, completes wizard, and celebrates first sync.
- `src/components/onboarding/FirstSessionWizard.tsx`: compact setup modal.
- `src/components/onboarding/FirstSessionLauncher.tsx`: dashboard setup launcher.
- `src/components/onboarding/FirstDataReminderBanner.tsx`: 24h no-first-data reminder.
- `src/components/onboarding/SetupProgressTrail.tsx`: visual trail for `Account -> Sync -> Data -> Live`.
- `src/lib/trading-data-state.ts`: central helper for `accountCount`, `tradeCount`, `hasTradeData`, and zero-trade UI decisions.

Stored state under `User.settings.onboarding.firstSession`:

| Field | Meaning |
| --- | --- |
| `selectedSyncMethod` | User's chosen setup path. Current user-facing values are `ea` for Trade Manager EA and `manual` for Manual Journal. Legacy `tnt` may exist only for historical data. |
| `dismissedUntil` | Temporarily hides the full first-session wizard. |
| `firstDataReminderDismissedUntil` | Temporarily hides the 24h "sync/log first trade" reminder. |
| `completedAt` | Marks first-session setup as completed. |
| `firstSyncCelebratedAt` | Prevents the first-sync success message from repeating. |
| `selectedAccountId` | Account chosen during setup, when available. |

Zero-trade rule:

- If the user has no `JournalEntry`, dashboard filters that depend on account/date context should stay hidden.
- This applies to `/dashboard`, `/dashboard/journal`, `/dashboard/sessions`, `/dashboard/analytics`, `/dashboard/intelligence`, and `/dashboard/psychology`.
- Once the user has at least one `JournalEntry`, the relevant filters return on each route.
- Account Hub cards with `totalTrades = 0` use first-data CTAs instead of generic sync actions: Trade Manager EA accounts show `Sync first trades`; manual users should be guided to log the first trade.

## Common Bug Entry Points

| Symptom | First places to inspect |
| --- | --- |
| Dashboard crashes on date range | dashboard loader, `src/lib/utils.ts`, account timezone values |
| Wrong win rate/trade score | dashboard stats query/calculation, `JournalEntry` filtering, break-even handling |
| Legacy sync import issue | `/api/sync/*`, sync log, timezone normalization, legacy source mapping |
| Trade Manager EA shows connected but API errors | `/api/ea/*`, EA API key, account mapping, command polling |
| Country shows unknown/wrong | auth/register country detection, `Profile.country`, admin user components |
| Duplicate account/trader rows | account uniqueness query, IB/trader aggregation, `TradingAccount` identity fields |
| Article SEO/image issue | `/admin/articles/ops`, article SEO checker, storage path resolver |
| Email not sent | `src/lib/services/email.service.ts`, SMTP env, relevant action/API |
| Auth form validation issue | auth page/action, Turnstile bypass rules, rate-limit adapter |
| Admin route unauthorized | role check, `Profile.role`, middleware/server auth helper |
| New user sees duplicate/irrelevant dashboard CTAs | `getFirstSessionState()`, `FirstSessionLauncher`, `FirstDataReminderBanner`, `getUserTradingDataState()` |
| New user sees account/date filters before first trade | route server page, `GreetingHeader.hideFilters`, `JournalList.hasTradeData`, `getUserTradingDataState()` |
| Fresh-user onboarding E2E is unreliable | `tests/e2e/traderwaves-fresh-user-regression.spec.ts`, dedicated test fixture, `User.settings.onboarding`, trading-account/journal cleanup |
| Legacy sync source values remain | `scripts/audit-sync-source.ts`, `src/lib/sync/sync-source.ts`, `TradingAccount.syncSource`, `JournalEntry.syncSource` |
| Rules menu missing from sidebar/mobile nav | `src/config/navigation.ts`, `/dashboard/rules` route protection |
| Trade plan matching or Plan vs Actual is wrong | `src/actions/trade-plans.ts`, `/api/trade-plans/*`, `TradePlan.journalEntryId`, `PlanVsActualPanel.tsx` |
| Public share leaks private values | `src/lib/profile/privacy-presets.ts`, `/trader/[username]`, `/share/[id]`, `/api/og/trader/[username]` |

## Release Hardening Watchlist

Completed QA report files should be deleted after verification. Keep only active bug reports in `docs/`.

Current recurring release checks:

- Fresh-user onboarding must be tested with a true fresh-user fixture, not an old user that already has accounts/trades.
- Legacy sync source values should not leak into current UI copy. New UI should say Trade Manager EA or Manual Journal.
- Dashboard and homepage should expose one next action per context, not every feature at once.

## API Rules

- User APIs must resolve the authenticated user server-side.
- Admin APIs must require `Profile.role` of `ADMIN` or `EDITOR`.
- Sync APIs must authenticate with account/user API keys.
- Legacy `/api/worker/*` endpoints remain gated behind a shared secret for backwards compatibility only; active MT5 Cloud Sync runs in-process via `src/actions/cloud-sync.ts` and `mt5-cloud-sync/`.
- Analytics APIs must avoid storing sensitive personal or broker data.
- File/media APIs should go through the object storage abstraction, not hard-coded local paths.
- Read paths must not write. A `get*` server action or a page render must never mutate the database — writes triggered on page load fire on every visit and are invisible to the caller.

## Trade Sync

The current user-facing sync paths are:

- **Trade Manager EA**: `/api/ea/*` (real-time desktop/VPS MQL5 telemetry and remote position control).
- **MT5 Cloud Sync (`mt5-cloud-sync/`)**: Cross-platform, no-PC automated history sync executed directly inside the Next.js Node.js server process (`src/actions/cloud-sync.ts` -> `mt5-cloud-sync/CloudSyncService.js`). Instead of running a separate Windows VPS or `terminal64.exe` GUI worker, `mt5-cloud-sync` emulates the official **MetaTrader 5 Android App (`metatrader5.apk`)** using Node.js protocol handlers (`mt5-cloud-sync/apk/*`) paired with a headless **Java UniDBG ARM64 runner (`mt5-cloud-sync/bin/mt5-native-runner.jar`)**:
  - Live broker & server catalog search runs via `/api/mt5/brokers/search` and caches server endpoints in `mt5-cloud-sync/servers.cache.json`.
  - `triggerCloudSync` creates an `Mt5ImportJob`, decrypts the account's saved Investor/Master password, authenticates via the MT5 mobile protocol (`step1Login`), downloads binary trade containers under `mt5-cloud-sync/bases/<Server>/trades/<login>/`, normalizes cent accounts/lots, deduplicates deals by ticket, and upserts `JournalEntry` (`syncSource = "CLOUD_WORKER"` for schema compatibility), `SyncHistory`, and `TradingAccount`.
- **Manual Journal**: `/dashboard/journal` for manual trade logging.

**Manual Sync Support Ticket (`SupportSyncTicket`) is the concierge fallback.** Users can request manual sync assistance from `/dashboard/accounts` (or when an automated sync fails), managed by Admins at `/admin/ib/sync-requests`. Credentials are encrypted at rest with **AES-256-GCM (`keyVersion = "v1"`)** in `TradingAccountCredential` via `saveCloudSyncCredentials()` (`src/lib/credentials/investor-password.server.ts` also maintains read fallback for legacy `"plain"` rows). Both the account owner (in Account Settings / Cloud Sync modals) and authorized Admins can reveal/copy the saved password; every Admin reveal writes an immutable `ADMIN_VIEW_CREDENTIAL` entry to `SecurityLog`.

Legacy `/api/sync/*` code may remain for backwards compatibility, but it should not appear as a primary setup path in new product surfaces.

Timezone rule: broker timezones must be validated before writing to the database. Invalid values fall back to `Etc/UTC` so dashboard date ranges cannot crash.

## Hybrid Remote Execution Architecture

The platform implements a resilient, dual-layer remote position execution architecture for Trade Manager Mobile Remote (`/dashboard/trade-manager`, `/api/remote/*`, `/api/ea/commands/*`):

1. **Primary Execution Path: C# .NET MT5 Direct Socket Bridge Microservice**
   - Configured via environment variable `MT5_BRIDGE_URL` (default listening on TCP port `5055`).
   - Maintains persistent, bidirectional TCP socket connections directly with active MetaTrader 5 terminal instances.
   - Achieves sub-second execution speeds (**10–50ms latency**), allowing traders to execute critical risk controls in real time:
     - `SL_TO_BE`: Instantly move Stop-Loss to entry break-even plus commission offset.
     - `PARTIAL_CLOSE`: Close a specified percentage (e.g. 50%) or lot fraction of open volume.
     - `CLOSE_POSITION`: Close a specific MT5 ticket immediately at market.
     - `CLOSE_ALL`: Emergency kill-switch closing all open positions across the account.
     - `TRAIL_STOP`: Dynamically adjust trailing stop distances based on ATR or pips.

2. **Secondary / Fallback Path: Asynchronous Command Polling (`EaCommand`)**
   - If the .NET Socket Bridge is unreachable, unconfigured, or offline, the Next.js API automatically routes execution through the PostgreSQL database via the `EaCommand` table (`ea_commands`).
   - The remote action inserts an `EaCommand` record with `status: "PENDING"` and a payload containing action type, ticket number, volume, and target prices.
   - The Trade Manager EA attached to the trader's desktop/VPS terminal polls `GET /api/ea/commands/pending?accountNumber=...` on each timer tick / heartbeat cycle (authenticated via 64-character Sync API Key).
   - Once executed terminal-side, the EA posts completion telemetry back to `POST /api/ea/commands/[id]` updating status to `"EXECUTED"` (with actual fill price and slippage) or `"FAILED"` (with MT5 error code).
   - This hybrid design guarantees zero loss of command intent while delivering real-time responsiveness whenever the socket bridge is online.

## Analytics

Internal analytics is the product/admin source of truth:

- Page views are captured from middleware/proxy and stored in `PageView`.
- Product actions use `trackEvent()` and are stored in `AnalyticsEvent`.
- Registered user country comes from `Profile.country`.
- Admin reports aggregate users, profiles, accounts, trades, events, pageviews, Pro/VIP state, and IB activity.
- New-user activation reporting should combine `User.emailVerified`, `User.settings.onboarding`, `TradingAccount`, `JournalEntry`, `TradingReport`, `VipRequest`, `ProEntitlement`, `TraderSignal`, `Notification`, and safe `AnalyticsEvent` events.
- First-value tracking should not depend only on page views. It should use durable product state such as first account, first trade data, first insight celebration, and weekly report generation.

GA4 is optional. Only sanitized client events should be sent when analytics env vars are enabled.

## AI Gateway

The app intentionally uses two gateway layers:

1. **Internal AI Gateway**: application-owned layer for model selection, routing rules, request logging, audit logs, admin visibility, quotas, and fallback behavior.
2. **OpenRouter/provider gateway**: external billing/provider layer that lets the app call multiple models without managing separate provider accounts for every model.

Required flow:

`dashboard/intelligence -> server action/API -> internal AI Gateway -> provider adapter -> OpenRouter/model`

Rules:

- User-facing AI features must not call OpenRouter directly.
- Admin request activity must be created inside the internal gateway before/after provider calls.
- `/admin/ai` should be able to show provider configuration, model catalog, routing policy, request explorer, and audit log.
- If OpenRouter shows traffic but `/admin/ai` does not, inspect whether a user-facing action bypassed `src/lib/ai-gateway/*` or `src/actions/admin/ai-gateway.ts` logging.

## Security

- Route protection lives in middleware and server-side auth helpers.
- Turnstile/rate limit should protect auth forms in production.
- Development-only bypasses must stay development-only.
- Security/admin events should be logged to `AuditLog`, `SecurityLog`, and `BlockedIP`.
- Never send email, full name, Telegram, MT5 account number, broker account number, raw P/L details, Supabase user ID, or secrets to GA4.

## Tier & Entitlement Architecture

Server and client layers explicitly separate 7-Day Free Trial software access from Verified Partner IB VIP access:

- **Server & client gates**: `hasVerifiedPartnerPro()` in `src/lib/pro-access.ts` (server) and `isVerifiedPro` in `src/components/pro/ProProvider.tsx` (client) return `true` only for verified Partner IB / Admin Pro access (`status` `ACTIVE` or `GRACE`, excluding `TRIAL`).
- **3-account cap on Free & 7-Day Trial**: Both the Free Tier and 7-Day Pro Trial share the **3 connected MT5 account cap**, enforced in `src/actions/accounts.ts`, `src/actions/cloud-sync.ts`, `POST /api/trading-accounts`, and `src/components/trading-accounts/AccountListClient.tsx`. Unlimited Live accounts require Verified Partner IB Pro (`isVerifiedPro = true`).
- **3 active Demo account cap**: Regardless of tier, `POST /api/trading-accounts` (as well as `src/actions/accounts.ts` and `src/actions/cloud-sync.ts`) enforces a max **3 active Demo account cap** via `isDemoTradingAccount()` (returning HTTP `403` on the REST API).
- **Revoked & expired trial guard**: Both `getAccountProAccess()` and `getUserProAccess()` in `src/lib/pro-access.ts` block `REVOKED` and `EXPIRED` entitlements from falling back to `TRIAL` during the first 7 days after signup.
- **Account-scoped Trial gating & AI cache guard**:
  - `src/actions/rule-violations.ts` calls `getAccountProAccess(user.id, account.id)` so Rule Violation Tracker works on Trial Days 1–7 and locks on Day 8.
  - `src/components/analytics/AiCoachCard.tsx` gates 24-hour `localStorage` cache hydration on `!proLoading && isPro`, clearing the cached insight state whenever `!isPro`.
- **Free Trade Manager EA**: `Trade Manager EA` (`product.isFree = true`) is downloadable free on the UI (`SystemsList.tsx`, `/dashboard/trading-systems/[slug]/page.tsx`) and API (`/api/user/downloads/[productId]`), while Live EA `.ex5` downloads and VIP Telegram require Verified Partner IB Pro.
- **UI consistency**:
  - `VipTabSummary` (`src/components/dashboard/trading-systems/VipTabSummary.tsx`) gates `"VIP Active"` on `isVerifiedPro` and shows an amber `"7-Day Pro Trial Active"` notice for Trial users.
  - `VipStatusWidget` (`src/components/dashboard/VipStatusWidget.tsx`) displays `"Pro Intelligence & AI trial active"` during Trial and passes `isPro={false}` to `ProBenefitsModal`.
  - `AccountListClient` (`src/components/trading-accounts/AccountListClient.tsx`) Free vs Pro modal lists `AI Weekly Coach` and `AI Cognitive Bias Profiler`.
- **Partner Brokers & Exness auto-approval**: Eligible Partner Brokers (`VIP_ELIGIBLE_BROKERS`) are **Exness**, **Vantage**, **VT Markets**, and **Ultima Markets**. Real Exness accounts under our Partner IB are auto-verified and auto-approved via `src/lib/ea/exness-partner-api.server.ts` and `src/lib/ea/exness-auto-approve.server.ts` (configured via env vars `EXN_API_BASE_URL`, `EXN_API_FALLBACK_URL`, `EXN_API_KEY`, `EXN_PRIVATE_KEY`).
- **Removed dead code**: Legacy AI Chart Analysis modules (`src/components/trading-systems/ai/*`, `src/actions/chart-analysis.ts`, `src/lib/ai-gateway/chart-analysis-prompt.ts`, `src/lib/ai-gateway/server-chart-capture.ts`) have been removed from the codebase.
