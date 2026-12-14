# Feature Specs

Last reviewed: 2026-12-14

This file is the developer handoff layer. Use it when fixing bugs or continuing feature work. For the complete Vietnamese Business Analyst / SRS specification across all 10 system modules, read [MASTER_BA_SPECIFICATION.md](MASTER_BA_SPECIFICATION.md). `PRODUCT.md` explains what exists at a high level; this file explains what each important URL/function must do.

## How To Use This File

For every bug or new task:

1. Find the route/function in this file.
2. Confirm the expected behavior and query params.
3. Jump to the listed code paths.
4. Check edge cases before changing code.
5. Run the route-specific QA checklist.

If a new route or feature is added, add a section here before the feature is considered complete.

Feature-density rule:

- Do not add a new dashboard/homepage block unless it owns the next best action for that page.
- Supporting features should live behind their dedicated route, modal, tab, or admin tool.
- Current user-facing sync copy should say **Trade Manager EA** or **Manual Journal**. Do not reintroduce retired sync client names (previously "TNT Connect") or VPS import into new UI copy unless explicitly re-approved.

## Spec Template

Every route spec should include:

- Purpose: why the route exists.
- Users: who uses it.
- Inputs: URL params, query params, form fields, buttons.
- Expected behavior: success, empty, loading, error, permission states.
- Data ownership: Prisma models/services/APIs.
- Code paths: page, components, actions, APIs.
- Edge cases: date, timezone, empty data, duplicate data, permission, mobile.
- QA checklist: exact things to test.

## Public Routes

### `/`

Purpose:

- Present TheNextTrade as a trading operating system.
- Drive users toward registration, Academy/articles/tools, brokers, and account sync.

Users:

- Anonymous visitors.
- Returning users who are not logged in.

Expected behavior:

- Hero must clearly explain the product.
- Trusted partners should show brokers, exchanges, and VPS hosting.
- Prop firm blocks and discovery flow are completely removed.
- Public analytics can track page view and high-level CTA clicks.

Code paths:

- `src/app/page.tsx`
- `src/components/home/*`
- `src/components/layout/PublicHeader.tsx`

QA checklist:

- Desktop and mobile layout.
- CTA routes.
- No broken partner links/images.
- No prop firm section or references.

### `/about`, `/edge`, `/legal/privacy-policy`, `/legal/terms-of-service`, `/legal/cookie-policy`

Purpose:

- Explain company/product, brand positioning, Edge concept, and legal compliance policies.

Expected behavior:

- Use the public premium background style with solid Gold accents.
- Pages must be readable in light/dark mode.
- Legal pages (`/legal/*`) must be publicly accessible without authentication.
- Navigation links between legal policies and public marketing surfaces must remain consistent.

Code paths:

- `src/app/about/page.tsx`
- `src/app/edge/page.tsx`
- `src/app/legal/*/page.tsx`

QA checklist:

- Page loads without auth.
- Header/footer navigation works.
- Background does not reduce text contrast.
- Legal documents render cleanly on mobile viewports.

### `/contact` — Public Contact & Support Inquiry Form

Purpose:

- Inbound lead capture and customer inquiry submission for public visitors and existing traders.
- Provide a resilient, spam-protected channel for user feedback, support requests, and partner inquiries.

Users:

- Anonymous public visitors and registered traders.

Inputs:

- Form fields: `name` (required, max 255 chars), `email` (required, valid email format), `subject` (optional/required, max 255 chars), `message` (required, min 10 chars).
- Hidden anti-bot honeypot fields: `website` and `phone_hp` (invisible to genuine users via CSS/DOM hiding).

Expected behavior:

- **Anti-Bot Honeypots**: If either `website` or `phone_hp` contains any input (bot autofill), the server action `submitContactForm` silently returns `{ success: true }` without inserting a row into `ContactMessage` or firing email dispatch. This starves spam bots of feedback without degrading genuine traffic.
- **In-Memory Rate Limiting**: Enforces a strict ceiling of **at most 3 submissions within a 5-minute rolling window** per IP address and email. Exceeding submissions are rejected with a 429 rate limit error message.
- **Data Persistence**: Valid submissions are inserted into the `ContactMessage` table (`contact_messages`) with initial status `"new"`.
- **Fallback Email Dispatch**: Asynchronously dispatches a notification email to the admin team via SMTP (`sendContactNotificationEmail`), logging delivery results to prevent unhandled promise rejections.

Code paths:

- `src/app/contact/page.tsx`
- `src/app/actions/contact.ts` (`submitContactForm`)
- `src/lib/services/email.service.ts`
- `prisma.contactMessage`

QA checklist:

- Valid submission inserts into `ContactMessage` with status `"new"` and displays success state.
- Filling hidden `website` or `phone_hp` honeypot fields returns success without saving to DB.
- Attempting a 4th submission within 5 minutes triggers rate limit error.
- Invalid email address triggers inline validation error.
- Mobile layout maintains 16px minimum font size for form inputs.

### `/get-started`

Purpose:

- Gold-accented start page for visitors and logged-in users.
- For anonymous visitors, explain the fastest path from signup to first trade review.
- For logged-in users, show a personalized launch checklist based on account, trade, and mission progress.

Users:

- Anonymous visitors who receive a direct start link.
- Logged-in users who need a simple "what should I do next?" page.

Expected behavior:

- Anonymous users see public copy, gold visual direction, signup/login CTAs, launch steps, and Trade Manager EA as the recommended desktop/MT5 sync path.
- Logged-in users see progress cards, next best action, and ordered setup steps.
- Correct key routes:
  - Signup: `/auth/signup`
  - Login: `/auth/login`
  - Profile: `/dashboard/settings/profile`
  - Add account: `/dashboard/accounts?action=add`
  - Sync setup: `/dashboard/accounts?setup=sync`
  - Reports: `/dashboard/reports`
  - Missions: `/dashboard/missions`
- The page is linked from the homepage hero support CTA, mobile navigation, and logged-in user menu as `Start Here` / `Getting Started`.
- It is also safe as a direct-entry route for campaigns, emails, onboarding links, or future CTAs.

Code paths:

- `src/app/get-started/page.tsx`
- `src/components/get-started/PublicGetStarted.tsx`
- `src/components/get-started/OnboardingChecklist.tsx`

QA checklist:

- Anonymous desktop/mobile page loads.
- Signup and login CTAs route correctly.
- Logged-in user with no account sees "Add account" as next step.
- Logged-in user with account but no trades sees sync setup as next step.
- Logged-in user with trade history sees report/mission progression.
- No XP wording; use Edge wording where rewards are mentioned.

### `/articles`, `/articles/[slug]`, `/articles/tags/[slug]`

Purpose:

- SEO content hub and article reader.

Expected behavior:

- Article list supports discovery.
- Article detail renders title, metadata, content, featured image, inline images, author info, related articles, comments, view count, helpful vote, social/share elements.
- Article pages need SEO metadata and structured data where available.
- Missing image paths should not crash the page.

Code paths:

- `src/app/articles`
- `src/components/features/*`
- `src/lib/articles/*`
- `src/app/api/articles/*`

Data/API:

- Article, tag/category, comment, vote, media/image data.
- `/api/articles/*`
- `/api/comments/*`

QA checklist:

- List page loads.
- Detail page loads with/without featured image.
- Helpful vote works once per user/session as designed.
- Comments validation works.
- Related articles render without layout shift.

### `/academy`, `/academy/lesson/[slug]`, `/academy/quiz/[id]`

Purpose:

- Public Academy discovery and lesson/quiz preview.

Expected behavior:

- Public users can view allowed public Academy content.
- Locked/private items should guide users to register/login.
- Lesson pages should show content cleanly and track helpful engagement where supported.

Code paths:

- `src/app/academy`
- `src/components/academy/*`
- `src/app/api/quizzes/*`
- `src/app/api/lessons/[id]/complete/route.ts`

QA checklist:

- Academy map/list loads.
- Public lesson renders.
- Locked lesson state is clear.
- Quiz submit handles invalid/valid answers.

### `/brokers`

Purpose:

- Show trusted trading service partners.

Expected behavior:

- Focus on brokers, exchanges, and VPS hosting.
- Prop firm tab/section is completely removed.
- Falling back: `/brokers?tab=propFirms` must safely fall back to the default `brokers` tab.

Code paths:

- `src/app/brokers/page.tsx`
- `src/app/brokers/BrokersClient.tsx`

QA checklist:

- No prop firm tab or card.
- Partner cards are aligned.
- External links are correct.
- Fallback from `?tab=propFirms` to CFD Brokers works with no console errors.

### `/trading-style`

Purpose:

- Public psychological & behavioral profiling assessment for traders.
- Educate visitors on their trading persona, strengths, weaknesses, and common mistakes.
- Convert anonymous visitors into registered users by offering to save and track their style.

Users:

- Anonymous visitors discovering their style via marketing/social links.
- Existing registered users taking or retaking the assessment from the public surface.

Expected behavior:

- Initial load always renders the welcome/start screen (`Know Your Style. Fix Your Leaks.`).
- Clicking `Start the assessment →` begins the 14-question interactive flow.
- Questions test 6 core dimensions: Risk Tolerance, Patience, Discipline, Adaptability, Strategy Precision, Emotional Control.
- State is held purely in React in-memory state; refreshing (F5) at any question cleanly resets back to the welcome screen.
- Final step displays: Archetype name (e.g. `The Disciplined Sniper`), archetype summary, What's going well, What's holding you back, Common mistakes, Where to focus, and 6 dimension score bars.
- Unauthenticated users see CTA to `Create Free Account to Save Results`.
- Authenticated users see `Save to Profile` button which persists results to `User.settings.tradingStyle` via server action.

Code paths:

- `src/app/trading-style/page.tsx`
- `src/components/trading-style/QuizFlow.tsx`
- `src/components/trading-style/QuizResult.tsx`
- `src/components/trading-style/ArchetypeCard.tsx`
- `src/components/trading-style/DimensionBars.tsx`
- `src/config/trading-style-data.ts`
- `src/lib/trading-style/scoring.ts`
- `src/actions/trading-style.ts`

QA checklist:

- Welcome screen renders first with solid Gold standard button.
- 14 questions advance smoothly on selection or Next click.
- Back button navigates to previous question without losing answer state.
- Refreshing browser resets to welcome screen without stale question state.
- Scoring server action validates and persists correctly for logged-in users.

### `/community`

Purpose:

- Showcase the active GoldScalperNinja Telegram community, market signals, and trading ecosystem.

Expected behavior:

- Tabbed category filter: `All Signals`, `Forex`, `Crypto`, `Indices`, `Commodities`.
- Each category features 10 curated signal & analysis posts with timestamps, symbol tags, sentiment, and charts.
- `Randomize / Refresh` button re-shuffles curated posts with smooth micro-interaction.
- Clicking signal chart image opens full-screen Media Lightbox with zoom and close controls.
- Primary CTA guides users to join official GoldScalperNinja Telegram and connect partner broker accounts.

Code paths:

- `src/app/community/page.tsx`
- `src/components/community/*`

QA checklist:

- Tab switching filters signals instantly.
- 10 distinct posts per category tab.
- Randomizer shuffles signals without breaking layout.
- Media Lightbox opens and closes smoothly on click and Escape key.

### `/trader/[username]` and `/share/[id]`

Purpose:

- Public shareable profile and Live Trading Card showcasing verified trader achievements and statistics.

Expected behavior:

- Renders 3D tilt interactive card (`PublicProfileCard`) with Gold gradient border.
- Respects all privacy presets configured by user in `/dashboard/settings/profile`.
- When `showTradingStyle` is enabled and user has completed assessment, displays verified Trading Style Archetype badge with `Award` icon.
- `Join TheNextTrade` CTA button is positioned below the card in natural flow, preventing overlap regardless of card content height.
- Dynamic OpenGraph (OG) image generation via `/api/og/trader/[username]`.

Code paths:

- `src/app/trader/[username]/page.tsx`
- `src/components/profile/PublicProfileCard.tsx`
- `src/lib/profile-queries.ts`
- `src/lib/profile/privacy-presets.ts`
- `src/app/api/og/trader/[username]/route.tsx`

QA checklist:

- Valid public profile loads with correct user details.
- Private profile shows safe 404 or restricted access state.
- Trading Style archetype badge displays only when privacy toggle is true.
- Join CTA button never covers card content.
- OG image generates correctly on Twitter/Facebook preview.

### `/tools/*`

Purpose:

- Provide all 18 public trading calculators, market utilities, and tool directory (`/tools` index + 17 dedicated subroutes).

Key routes:

- `/tools`
- `/tools/position-size-calculator`
- `/tools/risk-reward-calculator`
- `/tools/pip-value-calculator`
- `/tools/profit-loss-calculator`
- `/tools/margin-calculator`
- `/tools/leverage-calculator`
- `/tools/drawdown-calculator`
- `/tools/compounding-calculator`
- `/tools/risk-of-ruin-calculator`
- `/tools/fibonacci-calculator`
- `/tools/pivot-point-calculator`
- `/tools/currency-converter`
- `/tools/live-market-rates`
- `/tools/currency-heat-map`
- `/tools/correlation-matrix`
- `/tools/market-hours`
- `/tools/economic-calendar`

Expected behavior:

- Tools should work without login.
- Inputs validate impossible values.
- Results update predictably.
- Tool usage can be tracked through `/api/tools/views`.

Code paths:

- `src/app/tools/*`
- `src/components/calculator/*`
- `src/components/tools/*`
- `src/lib/calculators.ts`
- `src/app/api/tools/*`

QA checklist:

- Calculator happy path.
- Empty/invalid input.
- Mobile layout.
- API failure fallback for market data tools.

## Auth Routes

### `/auth/login`

Purpose:

- Let existing users sign in securely.

Expected behavior:

- Premium gold/light visual style.
- Safe validation errors.
- If the authenticated user has not completed or skipped `/onboarding`, successful login redirects to `/onboarding` instead of `/dashboard`.
- Password visibility toggle works.
- Forgot password link works.
- Auth/rate-limit/Turnstile behavior should not block local development if dev bypass is supported.

Code paths:

- `src/app/auth/login/page.tsx`
- auth actions/helpers
- `src/lib/security/auth-rate-limit.ts`
- `src/lib/turnstile.ts`

QA checklist:

- Valid login.
- Invalid credentials.
- Empty fields.
- Rate-limit state.
- Mobile layout.

### `/auth/signup`

Purpose:

- Create a new user with lower perceived form length and reliable 8-digit OTP verification.

Expected behavior:

- Step-based signup (Step 1: Identity & Country; Step 2: Password, Terms, Turnstile).
- Country auto-detects from IP where available.
- Country selector shows flag and country name.
- Country fallback must be clear and editable.
- Terms acceptance required.
- When `SUPABASE_SERVICE_ROLE_KEY` and `SMTP_HOST` are configured, `signup` in `src/app/auth/actions.ts` uses `supabaseAdmin.auth.admin.generateLink({ type: "signup" })` to generate the 8-digit OTP (`email_otp`) and delivers a branded verification email (`buildSignupOtpEmailHtml`) via `sendEmailWithDetails`, bypassing Supabase default SMTP limits and routing the user directly to `/auth/verify-email`.
- Welcome email sends only after email verification succeeds.

Code paths:

- `src/app/auth/signup/page.tsx`
- `src/app/auth/actions.ts`
- `src/app/auth/verify-email/page.tsx`
- `src/app/api/geo/country/route.ts`
- `src/lib/data/countries.ts`
- `src/lib/country-utils.ts`

QA checklist:

- Step navigation.
- Country detection in local/prod-like conditions.
- Manual country change.
- Terms validation.
- Email verification flow.

### `/auth/forgot-password`, `/auth/update-password`, `/auth/verify-email`, `/auth/callback`, `/auth/verify-2fa`

Purpose:

- Complete password reset, email verification, OAuth/callback, and security verification flows.

Expected behavior:

- Tokens/callback params are handled server-side.
- Invalid/expired states show a useful message.
- Successful password update redirects to the right next step.

Code paths:

- `src/app/auth/*`
- `src/app/auth/callback/route.ts`
- Supabase helpers under `src/lib/supabase/*`

QA checklist:

- Expired/invalid token state.
- Valid reset flow.
- Verified email flow.
- No raw token exposure in UI/logs.

### `/onboarding`

Purpose:

- Guide new users through 4-step onboarding: Identity → Trading Goal → Sync Path → Next Action.

Users:

- Newly verified users redirected from `/auth/signup`.

Expected behavior:

- Step 1 (Identity): Username (required), Avatar (optional), Bio (optional). Profile persisted to `Profile` model.
- Country prefill priority: `Profile.country` -> Supabase `user_metadata.country` captured at signup -> request geo header (`cf-ipcountry` / reverse-proxy geo headers) -> local dev fallback `VN` / production fallback `US`.
- Step 2 (Trading Goal): Select one goal. Stored in `User.settings.onboarding.tradingGoal`.
- Step 3 (Sync Path): Choose Trade Manager EA or Manual Journal. Stored in `User.settings.onboarding.preferredSyncMethod`.
- Step 4 (Next Action): Dynamic CTA based on sync choice + shows unlocked features.
- Skip button available on all steps. Stores `skippedAt` in `User.settings.onboarding`.
- Final redirects: Trade Manager EA -> `/dashboard/accounts?setup=sync&method=ea`, Manual -> `/dashboard`, Skip -> `/dashboard`.
- Downstream setup surfaces must respect `User.settings.onboarding.preferredSyncMethod`. If the user chose Trade Manager EA, Account Hub/Add Account setup instructions must show Trade Manager EA setup, not generic/legacy sync copy.
- Users who completed onboarding should not be forced through it again.
- Progress bar shows current step position.

Code paths:

- `src/app/onboarding/page.tsx`
- `src/app/onboarding/actions.ts`
- `src/lib/onboarding/onboarding.server.ts`
- `src/app/api/onboarding/route.ts`

Analytics events:

- `onboarding_started`, `onboarding_step_completed`, `onboarding_sync_method_selected`, `onboarding_completed`, `onboarding_skipped`.

QA checklist:

- Complete all 4 steps with Trade Manager EA selected.
- Complete all 4 steps with Manual selected.
- Skip at each step.
- Duplicate username.
- No avatar.
- Mobile viewport 390×844.

### First Session Onboarding Wizard

Purpose:

- Help a new user understand the next action on their first dashboard visit.
- Bridge `/onboarding`, Account Hub, Trade Sync Wizard, and Journal without rebuilding those flows.
- Get the user to first value: one connected trading account plus at least one synced or manually logged trade.

Users:

- Authenticated users who have not reached first value yet.
- Users who skipped `/onboarding`.
- Users who completed `/onboarding` but still have no account or no trade data.

Where it appears:

- `/dashboard` as an auto-open modal when `shouldAutoOpen` is true.
- `/dashboard` as a compact `Finish Setup` launcher after the modal is dismissed while setup is still incomplete.

Visual orientation:

- Both the modal and compact launcher show a setup progress trail.
- Full wizard label: `You are here`.
- Step path: `Account -> Sync Method -> First Data -> Dashboard Live`.
- Completed steps use a stronger completed/check state.
- Current step is visually highlighted.
- Future steps stay muted.
- The modal close button must remain visually separate from the progress trail.
- The modal should stay compact and must not become a full-width dashboard overlay.

State rules:

- State lives in `User.settings.onboarding.firstSession`.
- Sync preference is also mirrored to `User.settings.onboarding.preferredSyncMethod`.
- No new Prisma table or migration is required for V1.
- Dismiss uses `dismissedUntil` and should not keep popping up during the same day.
- Existing active users with trade history should not see the wizard or launcher.
- `firstDataReminderDismissedUntil` hides the 24h first-data reminder until the stored time expires.

Steps:

| Step | When | Primary CTA |
| --- | --- | --- |
| `CONNECT_ACCOUNT` | User has no trading account. | `/dashboard/accounts?action=add&source=first-session` |
| `CHOOSE_SYNC_METHOD` | User has account but no selected sync method. | Trade Manager EA or Manual choice |
| `BRING_FIRST_DATA` | User has account and sync method but no trades. | Sync setup or manual log |
| `REVIEW_DASHBOARD` | User has first trade data. | Open dashboard and complete |

Supported routing:

- Add account: `/dashboard/accounts?action=add&source=first-session`
- Trade Manager EA setup: `/dashboard/accounts?setup=sync&method=ea&source=first-session`
- Manual journal: `/dashboard/journal?action=log-trade&source=first-session`
- Force open for QA/support: `/dashboard?firstSession=1` or `/dashboard?onboarding=1`

24h first-data reminder:

- Shows on `/dashboard` only when:
  - user has at least one `TradingAccount`;
  - user has zero `JournalEntry` records;
  - selected/oldest account was created at least 24 hours ago;
  - `firstSession.completedAt` is not set;
  - `firstDataReminderDismissedUntil` is missing or expired.
- Does not show for no-account users because `Finish Setup` already covers that state.
- Does not show for users with at least one trade.
- Copy:
  - `Your account is connected, but no trade data yet.`
  - `Sync your first trades to unlock charts, Trade Score, and your first review.`
- Primary CTA follows `User.settings.onboarding.preferredSyncMethod`:
  - `EA_SYNC`: `Open Trade Manager EA Setup` -> `/dashboard/accounts?setup=sync&method=ea&source=first-data-reminder`
  - `MANUAL`: `Log First Trade` -> `/dashboard/journal?action=log-trade&source=first-data-reminder`
- Secondary action `Remind me tomorrow` calls `dismissFirstDataReminderAction()` and revalidates `/dashboard`.

No-trade filter rule:

- Until the user has at least one `JournalEntry`, dashboard-style filters must stay hidden because empty filters create confusion.
- Affected routes:
  - `/dashboard`
  - `/dashboard/journal`
  - `/dashboard/sessions`
  - `/dashboard/analytics`
  - `/dashboard/intelligence`
  - `/dashboard/psychology`
- After the first trade exists, filters return on the routes where they are useful.

Expected behavior:

- New no-account user sees the wizard on `/dashboard`.
- Modal should be compact, centered, and not full-width. Desktop target is about `560px` wide with max height constrained to the viewport.
- `Remind me later` closes the modal and leaves a compact launcher.
- Launcher reopens the wizard.
- `Add Account` routes to Account Hub and opens the Add Account flow.
- Trade Manager EA choice persists the selected method, closes the wizard, and routes to Account Hub sync setup.
- Manual choice persists `MANUAL` and routes to Journal manual trade logging.
- User with at least one trade does not get interrupted.
- Mobile modal remains readable and buttons must not overflow.
- Account/date filters are hidden while the user has zero trades and return after the first trade exists.

Code paths:

- `src/lib/onboarding/first-session.server.ts`
- `src/actions/first-session-onboarding.ts`
- `src/components/onboarding/FirstSessionWizard.tsx`
- `src/components/onboarding/FirstSessionLauncher.tsx`
- `src/components/onboarding/SetupProgressTrail.tsx`
- `src/components/onboarding/FirstDataReminderBanner.tsx`
- `src/lib/trading-data-state.ts`
- `src/app/dashboard/page.tsx`
- `src/app/dashboard/DashboardClient.tsx`
- `src/components/trading-accounts/AccountListClient.tsx`
- Journal client handling for `action=log-trade`

Analytics events:

- `first_session_progress_trail_viewed`
- `first_data_24h_reminder_viewed`
- `first_data_24h_reminder_clicked`
- `first_data_24h_reminder_dismissed`
- `account_card_sync_first_trades_clicked`

QA checklist:

- Fresh verified user with no account: wizard auto-opens at `CONNECT_ACCOUNT`.
- Fresh verified user with no account: dashboard account/date filters are hidden.
- Dismiss and refresh: wizard stays dismissed, launcher remains available.
- Force open `/dashboard?firstSession=1`: full wizard shows `You are here` and all four steps.
- Add Account CTA: routes to `/dashboard/accounts` and opens add account flow.
- Account but no sync method: wizard starts at `CHOOSE_SYNC_METHOD`.
- Trade Manager EA selected: preference saves as `EA_SYNC` and Account Hub sync wizard opens.
- Manual selected: preference saves as `MANUAL` and Journal opens.
- Account created less than 24h ago and no trades: no 24h reminder.
- Account created more than 24h ago and no trades: reminder appears.
- Reminder `Remind me tomorrow`: hides reminder after reload.
- Trade Manager EA reminder CTA opens EA setup.
- Manual reminder CTA opens Journal log-trade route.
- Active user with account and trade: no wizard, no launcher.
- `/dashboard?firstSession=1`: force opens only if first session is incomplete.

Last verified:

- 2026-05-31 with Playwright against `onboarding-clean-20260528091136@example.test`.
- `npm run type-check` passed.
- Screenshots saved under `test-results/new-user-activation-polish-doc-qa`.

## User Dashboard Routes

### `/dashboard`

Purpose:

- Show today/period trading performance for the selected account and date range.

Users:

- Authenticated traders.

Inputs:

- `accountId`: internal `TradingAccount.id`.
- `from`: `YYYY-MM-DD`.
- `to`: `YYYY-MM-DD`.

Expected behavior:

- If account/date are selected, all metrics and charts reflect those filters.
- If the user has zero `JournalEntry` records, hide the account selector and date range filter.
- If the user has zero `JournalEntry` records, show setup/empty-state guidance instead of empty charts.
- Once the user has at least one `JournalEntry`, restore the account selector and date range filter.
- First Session Wizard should auto-open only for users who have not reached first value.
- The compact `Finish Setup` launcher should show only while first-session setup is incomplete.
- Date parsing must not crash on invalid account timezones.
- Account timezone must be normalized before date range logic.
- Win rate counts true wins over closed trades. Break-even should not be counted as win or loss unless a specific metric says so.
- Win rate returns `null` when there are no decisive trades (no wins and no losses). Display as `--`, not `0%`.
- Profit factor uses `Infinity` when there is profit and no loss. Display as `∞`. Never display `999`.
- All KPI cards use `<MetricHelp>` component from `src/components/metrics/MetricHelp.tsx` with central definitions from `src/lib/metrics/metric-definitions.ts`.
- Desktop: tooltip on hover. Mobile: popover on tap. All must have `aria-label` and keyboard focus support.
- Empty periods should show useful empty states, not broken charts.

Code paths:

- `src/app/dashboard/page.tsx`
- `src/app/dashboard/DashboardClient.tsx`
- `src/components/dashboard/*`
- `src/lib/performance/timing.ts`
- `src/lib/utils.ts`

Data:

- `TradingAccount`
- `JournalEntry`

QA checklist:

- Fresh user with no account: no account/date filters.
- User with an account but zero trades: no account/date filters.
- User with at least one trade: account/date filters visible.
- No trades today.
- All winning trades.
- Break-even trades.
- Mixed win/loss trades.
- Invalid/missing account timezone.
- Date range from Trade Manager EA/deep-link setup context.
- Mobile layout.

### `/dashboard/accounts`

Purpose:

- Account hub for MT5 accounts, Pro eligibility, Trade Manager EA setup, Manual Journal fallback, and Free vs Pro explanation.

Inputs/actions:

- Add account.
- Refresh.
- Set up Trade Sync.
- Free vs Pro modal.
- Account dashboard.
- Sync.

Query param support:

- `?setup=sync`: opens TradeSyncWizard.
- `?setup=sync&method=ea`: opens wizard with Trade Manager EA pre-selected.
- `?action=add`: opens Add Account flow.
- `source=first-session`: keeps analytics/support context for first-session routing.
- After opening, query params are cleaned with `window.history.replaceState`.
- Request/unlock Pro where eligible.

Expected behavior:

- **Tier Separation & Account Quotas (`hasVerifiedPartnerPro()` in `src/lib/pro-access.ts`; `isVerifiedPro` in `src/components/pro/ProProvider.tsx`)**:
  - **Free Tier**: Capped at **3 connected MT5 accounts** total (including up to **3 active Demo accounts** auto-approved for EA testing), enforced in `createTradingAccount` (`src/actions/accounts.ts`), `addAndVerifyTradingAccount` (`src/actions/cloud-sync.ts`), and `POST /api/trading-accounts` (`src/app/api/trading-accounts/route.ts`, returning HTTP 403 for both the 3-account limit via `!hasVerifiedPartnerPro` and the 3 active Demo account cap). Includes free **Trade Manager EA** (`product.isFree = true`) download, all 18 tools, core Dashboard/Journal/Analytics/Calendar/Strategies/Academy/Leaderboard/Replay, and AI Gateway Free quota (**10 req/day**).
  - **7-Day Pro Trial**: Shares the **exact same 3 connected MT5 account cap** (NOT unlimited accounts) and up to 3 active Demo accounts. Unlocks **Pro Intelligence & AI tools** (`EdgeLeakDetector`, `RuleViolationTracker` via `getAccountProAccess` on Days 1-7 and locked on Day 8, `AiCoachCard` with 24h `localStorage` cache gated on `!proLoading && isPro`, Cognitive Bias Profiler, Weekly Coach Action Plan) plus AI Gateway Pro quota (**50 req/day**). Does **NOT** unlock Unlimited Live accounts, Live EA `.ex5` licenses (`GoldScalperNinja EA`, `GSN Shadow Matrix`, `GSN SNR System`), VIP Telegram, or Loyalty USDT.
  - **Verified Partner IB Pro (`isVerifiedPro = true`)**: Removes the 3-account cap (**Unlimited Live accounts**; Demo remains capped at 3 active), unlocks Live EA `.ex5` licenses (`GoldScalperNinja EA`, `GSN Shadow Matrix`, `GSN SNR System`), VIP Telegram, Loyalty USDT rewards, and all Pro Intelligence & AI tools. Maintained with **$200+ REAL balance + 2.0 verified lots / 30 days** (after 30-day starter grace).
- **Entitlement & Security Guards (`src/lib/pro-access.ts`)**:
  - `getAccountProAccess()` and `getUserProAccess()` block **both `REVOKED` and `EXPIRED`** entitlements from falling back to `TRIAL` during the first 7 days.
- **4 Partner Brokers & Exness Auto-Approval**:
  - Official Partner Brokers: **Exness, Vantage, VT Markets, Ultima Markets**.
  - **Exness Real accounts** under Partner IB auto-verify & auto-approve via the **Exness Partner API** (`tryAutoApproveExnessRealAccount`).
- **UI Consistency (`AccountListClient`, `VipStatusWidget`, `VipTabSummary`)**:
  - `AccountListClient` uses `isVerifiedPro` for `isFreeLimitReached` and `AccountQuotaStrip`, and its Free vs Pro modal lists **AI Weekly Coach** and **AI Cognitive Bias Profiler**.
  - `VipStatusWidget` displays `"Pro Intelligence & AI trial active"` during Trial and passes `isPro={false}` to `ProBenefitsModal`.
  - `VipTabSummary` only shows `"VIP Active"` when `isVerifiedPro`; Trial users see an amber `"7-Day Pro Trial Active"` notice explaining Trial covers Intelligence & AI while Live EA `.ex5` and VIP Telegram require Verified Partner IB.
- **Unified Main Account Resolution Architecture (`src/actions/main-account.ts`)**:
  - All dashboard routes (`/dashboard`, `/dashboard/journal`, `/dashboard/sessions`, `/dashboard/analytics`, `/dashboard/intelligence`, `/dashboard/accounts`) resolve the active trading account via `resolveDefaultAccountId(userId, cookieAccountId?)` using a deterministic **4-Tier Fallback Hierarchy**:
    1. **Priority 1 (`Profile.mainTradingAccountId`)**: The explicitly designated main account in the user's profile, checked against the user's active accounts to guarantee it has not been deleted or transferred.
    2. **Priority 2 (`isDefault: true`)**: Any trading account with the legacy `isDefault` flag set in `TradingAccount`.
    3. **Priority 3 (`last_account_id` cookie)**: The account ID stored in the client cookie (validated to ensure it exists in the user's active portfolio and does not equal `"all"`).
    4. **Priority 4 (Temporal Fallback)**: The user's most recently created account (`createdAt: desc`).
    *(If the user owns zero trading accounts, resolution returns `undefined`).*
  - **`setMainAccount(accountId: string | null)` Action**:
    - Runs inside an atomic transaction (`prisma.$transaction`) to update `Profile.mainTradingAccountId`, reset old default flags, and mark the new account `isDefault: true`.
    - Synchronizes client cookie: Sets `last_account_id` with `maxAge: 31536000` (1-year persistence), `sameSite: "lax"`, `path: "/"`. Passing `null` deletes the cookie.
    - Revalidates 6 key dashboard paths: `["/dashboard/accounts", "/dashboard", "/dashboard/journal", "/dashboard/analytics", "/dashboard/sessions", "/dashboard/intelligence"]`.
- **Existing Account Upgrade Workflow (`upgradeToPartnerPro`)**:
  - In addition to creating a brand new Partner Pro account, traders can upgrade any existing connected Free account to Partner Pro via `upgradeToPartnerPro(accountId)` (`src/actions/account-pro.ts:311`). This checks broker eligibility, prompts for IB verification credentials/screenshots, and submits an upgrade request without losing historical journal entries or trade telemetry.
- Account cards show broker, account number, balance, equity, account type, sync state, and access state.
- Footer should be compact: sync method row, then access/status plus actions.
- `PRO` implies EA access.
- Do not show duplicated negative states.
- Unsupported brokers/accounts should explain why no Pro request is available.
- JustMarkets is not in the official Partner Pro flow unless explicitly approved.
- For accounts with `totalTrades = 0`, the main account-card CTA is first-data oriented:
  - `EA_SYNC`: show `Sync first trades`, open `TradeSyncWizard` with Trade Manager EA selected.
  - `MANUAL`: show `Log first trade`, route to `/dashboard/journal?action=log-trade&accountId={account.id}&source=account-card`.
- For accounts with `totalTrades > 0`, keep normal `Dashboard` + `Sync` actions.
- `lastSync` can support sync-status copy, but first-data CTA should be based on `totalTrades > 0`.
- Event `account_card_sync_first_trades_clicked` should include `method`, `accountId`, and `source: "account-card"`.
- **Streamlined 3-Step `TradeSyncWizard` (`src/components/trading-accounts/TradeSyncWizard.tsx`)**:
  - **Step 1 (Sync API Key & Registered Accounts)**: View or generate the 64-character Sync API Key, 1-click Copy Key, list registered MT5 accounts (or add one inline), and download the EA file. Includes a mobile device warning (`useIsMobileSyncDevice`) with `Email Desktop Setup Link` and `Log Manually instead`.
  - **Step 2 (Step-by-Step MetaTrader 5 Setup)**: Detailed 4-sub-step guide inside MT5:
    1. Open Expert Advisors Options (`Ctrl + O` -> `Tools -> Options -> Expert Advisors`).
    2. Check `"Allow WebRequest for listed URL"` and paste the exact server URL (driven by `getSyncServerUrl()` reading `NEXT_PUBLIC_SYNC_SERVER_URL || NEXT_PUBLIC_APP_URL`) with a 1-click **Copy URL** button.
    3. Enable **Algo Trading** and attach **Trade Manager EA** to an active chart.
    4. Open the **SYNC** tab on the EA panel, paste the **Sync API Key**, and click **Connect**.
  - **Step 3 (Verify Connection)**: Automated status checks (`API key generated`, `MT5 account registered`, `Heartbeat detected`, `Trades synced`) via `/api/sync/status` plus `SyncTroubleshootingPanel`.
- In `AddAccountModal`, clicking **Skip for now** after creating a Free account cleanly closes the modal (`onClose()`) without forcing `TradeSyncWizard` open.

Code paths:

- `src/app/dashboard/accounts/page.tsx`
- `src/components/trading-accounts/AccountListClient.tsx`
- `src/components/trading-accounts/AccountCard.tsx`
- `src/components/trading-accounts/AddAccountModal.tsx`
- `src/components/trading-accounts/TradeSyncWizard.tsx`
- `src/lib/sync/sync-urls.ts`
- `src/actions/accounts.ts`
- `src/actions/main-account.ts` (`resolveDefaultAccountId`, `setMainAccount`, `getMainAccountId`)
- `src/actions/account-pro.ts` (`upgradeToPartnerPro`)
- `src/lib/pro-access.ts`
- `src/lib/pro-eligibility.ts`

APIs:

- `/api/trading-accounts`
- `/api/trading-accounts/[id]`
- `/api/trading-accounts/[id]/reveal-key`
- `/api/trading-accounts/[id]/regenerate-key`
- `/api/pro-status`

QA checklist:

- Free account.
- Pro account.
- Unsupported account.
- Trade Manager EA synced account.
- Zero-trade Trade Manager EA account: `Sync first trades` opens EA setup.
- Zero-trade Manual account: `Log first trade` routes to Journal and includes `accountId`.
- Account with trade data: no `Sync first trades`; normal `Dashboard` + `Sync` actions.
- Empty account list.
- Free vs Pro modal.
- Add account modal.
- Mobile layout.

### `/dashboard/funded-challenge` (Removed)

Purpose:
- Previously used for the Funded Challenge program.
- This feature/route has been **completely removed** from the dashboard and product.
- Accessing `/dashboard/funded-challenge` will now yield a **404 Not Found** page.
- References to `feature_funded_challenge` system setting have been deprecated and removed.

### `/dashboard/settings/sync-settings`

Purpose:

- Help users configure MT5 Trade Manager EA integration.

Expected behavior:

- Explains API key and connection state.

Code paths:

- `src/app/dashboard/settings/sync-settings/page.tsx`
- `src/app/dashboard/settings/sync-settings/SyncSettingsClient.tsx` (UI copy describes the current Trade Manager EA setup)
- `src/app/api/app/version/route.ts`
- `public/downloads/app-release.json`

QA checklist:

- `/api/app/version` returns current version.
- Download URL exists.
- Setup instructions match current Trade Manager EA UI.

### `/dashboard/journal`

Purpose:

- Show manual and synced trades for review, filtering, editing, tagging, mistake tracking, and trade detail inspection.

Example:

`/dashboard/journal?from=2026-05-24&to=2026-05-24&accountId=cmpcc8mcd000313w56b4pz72q`

Users:

- Authenticated traders.

Query params:

| Param | Type | Meaning |
| --- | --- | --- |
| `from` | `YYYY-MM-DD` | Start date filter. If missing and the user already has trade data, page redirects and injects today. |
| `to` | `YYYY-MM-DD` | End date filter. If missing and the user already has trade data, page redirects and injects today. |
| `accountId` | string | Internal `TradingAccount.id`; filters trades to one account. |
| `page` | number | Pagination page. Defaults to `1`. |
| `limit` | number | Server page size. Defaults to `20`. |
| `symbol` | string | Case-insensitive symbol contains filter. |
| `type` | `ALL`/`BUY`/`SELL` | Trade direction filter. |
| `status` | `ALL`/`OPEN`/`CLOSED`/`WIN`/`LOSS`/`BREAK_EVEN` | Filters either `status` or `result`. |
| `tag` | string/`ALL` | Filters `JournalEntry.tags`. |
| `strategy` | string | Case-insensitive exact strategy filter. |
| `sort` | string | Sort column. `date` and `openTime` map to `entryDate`; `closeTime` maps to `exitDate`. |
| `dir` | `asc`/`desc` | Sort direction. |
| `action` | `log-trade` | Opens the manual trade form when supported. Used by first-session onboarding. |
| `source` | string | Tracks the origin of deep links, such as `first-session`. |

Expected behavior:

- Page requires login.
- If the user has zero `JournalEntry` records, do not auto-inject `from/to`; show the empty journal state without account/date filters.
- If the user has at least one `JournalEntry` and `from` or `to` is missing, redirect to the same route with today injected.
- If the user has zero `JournalEntry` records, hide the `DashboardFilter` above the journal tabs.
- If the user has at least one `JournalEntry`, show account/date filters above the journal table.
- If `accountId` is present, first verify the account belongs to the user and read its timezone.
- Date filtering should use broker/account timezone when available.
- Date filter should include trades whose `entryDate` or `exitDate` falls inside the range.
- Manual and imported trades share the same table.
- Net P/L includes `pnl + swap + commission`.
- Result filter uses `JournalEntry.result` for `WIN`, `LOSS`, `BREAK_EVEN`.
- Status filter uses `JournalEntry.status` for `OPEN`, `CLOSED`.
- Break-even trades must display as break-even, not loss.
- Column visibility persists in `localStorage` key `journal_columns`.
- Empty state should suggest logging a trade or connecting sync.

Code paths:

- `src/app/dashboard/journal/page.tsx`
- `src/actions/journal.ts`
- `src/components/journal/JournalList.tsx`
- `src/components/journal/JournalTableFilters.tsx`
- `src/components/journal/JournalForm.tsx`
- `src/components/journal/TradeDetailSheet.tsx`
- `src/components/journal/cells/*`
- `src/lib/utils.ts` for date range helpers.

Data/API:

- `JournalEntry`
- `TradingAccount`
- `Strategy`/strategy strings
- `/api/journal`
- `/api/journal-entries`
- `/api/journal-entries/[id]`
- `/api/import/parse`
- `/api/import/execute`
- `/api/export/csv`

Edge cases:

- Invalid `accountId`: should not leak other users' data.
- Invalid date: should not crash.
- Account timezone missing/invalid: fallback safely.
- Trade has entry date but no exit date.
- Trade has null P/L.
- Sync import duplicates same ticket.
- `page` out of range.
- `limit` too high or invalid.
- Stored visible columns reference removed columns.

QA checklist:

- Open journal with no query params and confirm redirect injects today.
- Fresh user with zero trades: no redirect loop, no account/date filter, empty state CTA visible.
- User with at least one trade: account/date filter visible.
- Open with `from/to/accountId`.
- Filter by symbol, type, result, tag, strategy.
- Sort by open time, close time, P/L.
- Toggle columns and reload.
- Open trade detail sheet.
- Create manual trade.
- Edit trade.
- Delete trade.
- Verify imported TNT/EA trades render.
- Verify break-even trade.
- Verify empty state.
- Mobile horizontal table behavior.

### `/dashboard/sessions`

Purpose:

- Help users understand which market sessions and hours produce better or worse results.

Expected behavior:

- Page requires login.
- Shows `Trades` / `Sessions` tabs.
- If the user has zero `JournalEntry` records, hide account/date filters and show a session empty state.
- If the user has at least one `JournalEntry`, show account/date filters.
- Session data should follow `accountId`, `from`, and `to` query params when filters are present.
- Empty state should explain that session analysis depends on trade timestamps.

Code paths:

- `src/app/dashboard/sessions/page.tsx`
- `src/components/sessions/SessionDashboard.tsx`
- `src/components/sessions/*`
- `/api/analytics/sessions`
- `src/lib/trading-data-state.ts`

QA checklist:

- Fresh user with zero trades: no account/date filters.
- User with at least one trade: account/date filters visible.
- Session empty state.
- Session charts with trade data.
- Account/date filter changes update the data.

### `/dashboard/analytics`, `/dashboard/reports`, `/dashboard/reports/weekly`, `/dashboard/reports/monthly`

Purpose:

- Help traders understand performance trends and generate reports.

Expected behavior:

- Reports should use the selected period/account where applicable.
- Empty data should guide users to sync or log trades.
- Generated reports should not fail if the user has too few trades; show a clear limitation message.
- `/dashboard/analytics` hides its account filter until the user has at least one `JournalEntry`.
- `/dashboard/analytics` intentionally hides the date filter in the current product direction; it can still use date params internally when passed.
- `/dashboard/reports/weekly` should focus on the weekly coach/action plan and should not duplicate a separate `Weekly Focus` block.

Code paths:

- `src/app/dashboard/analytics/page.tsx`
- `src/app/dashboard/reports/*`
- `src/components/analytics/*`
- `src/components/reports/*`
- `src/lib/services/report-generator.service.ts`
- `src/lib/services/report-insights.service.ts`
- `src/actions/reports.ts`

QA checklist:

- No trades.
- No trades: analytics page has no account/date filter.
- Enough trades.
- Enough trades: analytics page restores account filter.
- Single account vs all accounts.
- Weekly/monthly report generation.
- Export/download if available.

### `/dashboard/mistakes`, `/dashboard/psychology`, `/dashboard/intelligence`

Purpose:

- Mistake tracking, psychology review, and premium intelligence.

Expected behavior:

- Mistake data should come from journal trade annotations.
- Psychology/intelligence pages should handle insufficient data.
- Pro-only blocks should explain what is locked and where to upgrade.
- **Pro Intelligence & AI Tools (Unlocked on 7-Day Trial Days 1-7 and Verified Partner IB Pro)**:
  - `EdgeLeakDetector` (`src/components/pro/EdgeLeakDetector.tsx`).
  - `RuleViolationTracker` (`src/actions/rule-violations.ts`) gates via `getAccountProAccess(user.id, account.id)` so 7-Day Trial works on Days 1-7 and locks on Day 8.
  - `AiCoachCard` (`src/components/analytics/AiCoachCard.tsx`) gates its 24h `localStorage` insight cache on `!proLoading && isPro` and clears cached insight when `!isPro` so expired Trial users cannot view stale cached insights.
  - AI Cognitive Bias Profiler (`BiasProfileWidget` / `src/actions/cognitive-bias.ts`) and Weekly Coach Action Plan.
  - Internal AI Gateway (`src/lib/ai-gateway/quota-service.ts`) enforces **10 req/day** for Free Tier and **50 req/day** for Trial/Pro.
- **Removed Feature — AI Chart Analysis**: AI Chart Analysis has been completely removed from the codebase (`src/components/trading-systems/ai/*`, `src/actions/chart-analysis.ts`, `src/lib/ai-gateway/chart-analysis-prompt.ts`, and `src/lib/ai-gateway/server-chart-capture.ts` deleted). Do not reference or document AI Chart Analysis as active.
- `/dashboard/psychology` hides its date filter until the user has at least one `JournalEntry`; once trade data exists, date filter returns.
- `/dashboard/intelligence` hides account/date filters until the user has at least one `JournalEntry`; once trade data exists, both filters return.
- Insufficient-data states should guide users toward logging/syncing trades, not show empty KPI shells.

Code paths:

- `src/app/dashboard/mistakes/page.tsx`
- `src/app/dashboard/psychology/page.tsx`
- `src/app/dashboard/intelligence/page.tsx`
- `src/components/analytics/*`
- `src/components/pro/*`
- `src/lib/mistakes.ts`

QA checklist:

- No annotated trades.
- Fresh user with zero trades: psychology has no date filter.
- Fresh user with zero trades: intelligence has no account/date filter.
- User with at least one trade: psychology date filter visible.
- User with at least one trade: intelligence account/date filters visible.
- Trades with mistakes.
- Free user.
- Pro user.

### `/dashboard/learning`, `/dashboard/loyalty`, `/dashboard/leaderboard`

Purpose:

- Give users clear daily/weekly actions (`Edge` missions & streaks), IB lot-based loyalty rewards, and opt-in trader discipline rankings.

Expected behavior:

- Daily check-in appears each new day if not claimed (`/api/streak/check-in`).
- Claimed daily check-in should not be claimable again until the next day.
- Mission cards should explain what to do, progress, reward, and CTA.
- Completed missions should show claimed/completed state.
- Edge copy should be used instead of generic XP in user-facing UI where practical.
- `/dashboard/loyalty` tracks IB traded lot progression across `LoyaltyTier` levels and lets eligible traders submit `LoyaltyClaim` requests.
- `/dashboard/leaderboard` ranks opted-in accounts (`TradingAccount.showOnLeaderboard = true`) by consistency and Edge discipline.

Code paths:

- `src/app/dashboard/learning/page.tsx`
- `src/app/dashboard/loyalty/page.tsx`
- `src/app/dashboard/leaderboard/page.tsx`
- `src/actions/edge-missions.ts`
- `src/lib/services/edge-missions.service.ts`
- `src/lib/gamification.ts`
- `src/lib/edge-awards.ts`

APIs:

- `/api/missions/claimable-count`
- `/api/streak`
- `/api/streak/check-in`

QA checklist:

- First visit.
- Daily check-in available & claimed.
- Mission progress from trade, Academy, report generation.
- Loyalty tier display & reward claim submission.
- Leaderboard opt-in toggle.
- Mobile card layout.

### `/dashboard/trade-manager` and `/dashboard/strategies`

Purpose:

- `/dashboard/trade-manager`: Remote Web/Mobile control console for live MT5 open positions managed by Trade Manager EA.
- `/dashboard/strategies`: Define trading playbooks/setups, tag trades, and compare per-strategy win rate and profit factor.

Expected behavior:

- `/dashboard/trade-manager` displays live open positions, floating P&L, account protection rules (`/api/remote/rules`), and remote execution actions (`Close All`, `Close Profitable`, `Close Losing`, `Move SL to Breakeven`, `Partial Close`) dispatched via `/api/remote/execute` -> `EaCommand` -> `/api/ea/commands/pending`.
- `/dashboard/strategies` allows full CRUD on `Strategy` records and computes live performance metrics (`/api/strategies/performance`).

Code paths:

- `src/app/dashboard/trade-manager/page.tsx`
- `src/app/api/remote/*`
- `src/app/api/ea/commands/*`
- `src/app/dashboard/strategies/page.tsx`
- `src/app/api/strategies/*`

### `/dashboard/academy`, `/dashboard/academy/lessons/[slug]`, `/dashboard/academy/quiz/[quizId]`, `/dashboard/academy/certificates`

Purpose:

- Authenticated learning path with progress, quizzes, and certificates.

Expected behavior:

- Lessons show progress state.
- Completing lessons can contribute to Edge missions.
- Quiz results should persist.
- Certificates should show earned state.

Code paths:

- `src/app/dashboard/academy/*`
- `src/components/dashboard/academy/*`
- `src/components/academy/*`
- `src/app/api/academy/*`
- `src/app/api/lessons/[id]/complete/route.ts`

QA checklist:

- Start lesson.
- Complete lesson.
- Take quiz.
- Failed quiz.
- Passed quiz.
- Certificate available/unavailable.

### `/dashboard/trading-systems` & `/dashboard/trading-systems/[slug]` — EA Ecosystem & Unified License Keys Hub

Purpose:

- User-facing download center and unified licensing management console for the GoldScalperNinja MT5 trading systems ecosystem.
- Enable traders to download **Trade Manager EA** (`product.isFree = true`) for free, manage Demo EA testing (up to 3 active Demo accounts auto-approved), bind Live MT4/MT5 accounts under Partner IB, copy credentials, and download production `.ex5` files and guides.

Users:

- Registered traders (Free tier, 7-Day Pro Trial, and Verified Partner IB Pro).

Expected behavior:

- **4 Production MT5 Systems & Tier Access**:
  1. **Trade Manager EA (`trade-manager`)** — `product.isFree = true`. Downloadable **free** for all tiers (Free, Trial, Verified Partner IB Pro) on both UI (`SystemsList.tsx`, `/dashboard/trading-systems/[slug]/page.tsx`) and API (`/api/user/downloads/[productId]/route.ts`).
  2. **GoldScalperNinja EA (`goldscalperninja`)** — Live EA `.ex5` license requires **Verified Partner IB Pro** (`isVerifiedPro = true`).
  3. **GSN Shadow Matrix (`shadow-matrix`)** — Live EA `.ex5` license requires **Verified Partner IB Pro** (`isVerifiedPro = true`).
  4. **GSN SNR System (`snr-system` / `gsn-snr-system`)** — Live EA `.ex5` license requires **Verified Partner IB Pro** (`isVerifiedPro = true`).
- **Interactive License Keys Panel (`LicenseAccountsPanel.tsx`) & VIP Tab Summary (`VipTabSummary.tsx`)**:
  - **Batch Account Selection & Submission (`submitMultipleAccountRequests`)**: Users can check multiple registered MT4/MT5 accounts from their portfolio and request licenses in a single batch operation rather than one-by-one.
  - **In-Place Numeric Login ID Editing (`updateTradingAccountLoginNumber`)**: If an account was registered with a missing, placeholder, or incorrect login number, users can edit the numeric MT4/MT5 account ID directly inside the table row without deleting and re-creating the account. Validates that the input is strictly numeric.
  - **Strict 1-to-1 Live Account Binding**: On live trading accounts (`isDemo: false`), license activation strictly validates that the terminal's `AccountNumber()` matches the exact registered account number in the database/GitHub whitelist. Demo accounts (up to 3 active per user) are auto-approved for EA testing.
  - **Masked Key Display & Clipboard Copy**: License keys are rendered with a mask toggle (`••••••••` vs plain text) and a 1-click clipboard copy button with transient toast/tooltip confirmation.
  - **3 Required MT5 WebRequest URLs**: To prevent MetaTrader runtime errors `4014` (ERR_WEBREQUEST_CANNOT_CONNECT) and `4060` (ERR_WEBREQUEST_URL_NOT_ALLOWED), the panel explicitly displays the 3 mandatory URLs that must be whitelisted in MT5 (`Tools -> Options -> Expert Advisors -> Allow WebRequest for listed URL`):
    1. `https://thenexttrade.app` (Primary API license verification & heartbeat)
    2. `https://api.github.com` (Secondary high-availability GitHub license backup check)
    3. `https://raw.githubusercontent.com` (Secondary raw content fallback verification)
- **Pro Gating & Access Control (`isVerifiedPro` / `hasVerifiedPartnerPro`)**:
  - **Free Tier & 7-Day Pro Trial**: Can download **Trade Manager EA** (`product.isFree = true`) and run EA tests on up to 3 active auto-approved Demo accounts. **7-Day Pro Trial does NOT unlock Live EA `.ex5` licenses** (`GoldScalperNinja EA`, `GSN Shadow Matrix`, `GSN SNR System`), VIP Telegram, or Loyalty USDT. `VipTabSummary` displays an amber `"7-Day Pro Trial Active"` notice during Trial explaining this boundary and only displays `"VIP Active"` when `isVerifiedPro = true`.
  - **Verified Partner IB Pro (`isVerifiedPro = true`)**: Linking a Live account under any of the **4 Partner Brokers** (**Exness, Vantage, VT Markets, Ultima Markets**) — with **Exness Real accounts auto-verified and auto-approved via the Exness Partner API** — unlocks Live EA `.ex5` licenses and downloads across all systems, VIP Telegram, and Loyalty USDT rewards (maintained with `$200+` REAL balance + `2.0` verified lots / 30 days after 30-day starter grace).

Code paths:

- `src/app/dashboard/trading-systems/page.tsx`
- `src/app/dashboard/trading-systems/[slug]/page.tsx`
- `src/components/dashboard/trading-systems/TradingSystemsClient.tsx`
- `src/components/dashboard/trading-systems/LicenseAccountsPanel.tsx`
- `src/components/dashboard/trading-systems/SystemsList.tsx`
- `src/components/dashboard/trading-systems/VipTabSummary.tsx`
- `src/components/dashboard/trading-systems/SystemDetailModal.tsx`
- `src/components/dashboard/trading-systems/detail/DashboardSystemDetailView.tsx`
- `src/app/dashboard/trading-systems/actions.ts` (`submitMultipleAccountRequests`, `updateTradingAccountLoginNumber`, `cancelLicenseRequest`)
- `src/app/api/ea/license/verify/route.ts`
- `src/lib/ea/exness-auto-approve.server.ts`
- `src/lib/ea/github-license-sync.server.ts`
- `src/app/api/user/downloads/[productId]/route.ts`

QA checklist:

- Free and 7-Day Trial users can download Trade Manager EA (`product.isFree = true`) on both UI (`SystemsList`, `/dashboard/trading-systems/[slug]`) and `/api/user/downloads/[productId]`.
- 7-Day Trial users see amber `"7-Day Pro Trial Active"` notice in `VipTabSummary` (NOT `"VIP Active"`), and Live EA `.ex5` downloads (`GoldScalperNinja EA`, `GSN Shadow Matrix`, `GSN SNR System`) remain locked until Verified Partner IB Pro.
- Verified Partner IB Pro (`isVerifiedPro = true`) unlocks Live EA `.ex5` downloads and VIP Telegram; Exness Real accounts under Partner IB auto-approve via Exness Partner API.
- Batch selecting multiple accounts and clicking "Request Licenses" creates pending requests in one action.
- In-place editing of MT4/MT5 login number updates database and persists on refresh.
- Copy button copies exact `TNT-XXXX-XXXX-XXXX` string to clipboard.
- Mask button toggles between hidden dots and visible characters.
- Panel displays 3 required WebRequest URLs with 1-click copy buttons.
- Binary `.ex5` and PDF documentation downloads initiate successfully.

### `/dashboard/settings/*`

Purpose:

- User profile, account, security, referrals, feedback, streak, and sync/trading-system settings.

Expected behavior:

- Profile updates should persist to `Profile`.
- Security settings should avoid exposing secrets.
- Feedback submits to admin-visible feedback.
- Sync settings should match the current Trade Manager EA setup path.

Key routes:

- `/dashboard/settings`
- `/dashboard/settings/profile`
- `/dashboard/settings/account`
- `/dashboard/settings/security`
- `/dashboard/settings/referrals`
- `/dashboard/settings/feedback`
- `/dashboard/settings/streak`
- `/dashboard/settings/sync-settings`

Code paths:

- `src/app/dashboard/settings/*`
- `src/app/api/profile/*`
- `src/app/api/feedback/route.ts`

QA checklist:

- Profile save.
- Account/security validation.
- Feedback submit.
- Referral display.
- Streak state.

### `/dashboard/guide` — Interactive In-Dashboard User Guide

Purpose:

- In-dashboard User Guide helping traders understand the platform workflow, configure MT5 sync, explore each dashboard screen, and compare Free, 7-Day Pro Trial, and Partner IB Pro plans.

Users:

- Authenticated traders (accessible from the header guide button and `?tab=` / `?module=` deep links).

Inputs & Query params:

- `tab`: `overview` (`How It Works`), `menus` (`Screens & Buttons`), `sync-plans` (`MT5 Sync & Plans`), `faq` (`FAQ & Support`).
- `module`: `GuideModuleId` deep link opening `Screens & Buttons` scrolled to the selected screen.

Expected behavior:

- Displays a live **Your Setup Checklist** (Set Username, Connect MT5, Sync First Trades, Add First Strategy) with plan status badge (`PRO Active`, `PRO Trial · Xd left`, or `Free Plan`) and a **Sample Data** toggle (25 sample trades).
- `How It Works` (`GuideOverviewTab`) provides interactive walkthroughs and step-by-step system flow replays (`GuideInteractiveReplay`, `GuideSystemFlowMap`).
- `Screens & Buttons` (`GuideMenusTab`) documents every dashboard section and interactive button.
- `MT5 Sync & Plans` (`GuideSyncPlansTab`) compares Cloud Sync vs Trade Manager EA setup and displays the accurate plan matrix: 3 connected MT5 accounts on Free & 7-Day Trial, Unlimited Live on Partner IB Pro, up to 3 active Demo auto-approved, Trade Manager EA free `.ex5` download, Pro Intelligence & AI on Trial + Partner IB Pro, and Live EA `.ex5` / VIP Telegram / Loyalty USDT on Partner IB Pro only.

Code paths:

- `src/app/dashboard/guide/page.tsx`
- `src/components/guide/GuidePageClient.tsx`
- `src/components/guide/GuideOverviewTab.tsx`
- `src/components/guide/GuideMenusTab.tsx`
- `src/components/guide/GuideSyncPlansTab.tsx`
- `src/components/guide/GuideFaqTab.tsx`
- `src/components/guide/GuideInteractiveReplay.tsx`
- `src/components/guide/HeaderGuideButton.tsx`
- `src/lib/guide/dashboard-guide-data.ts`
- `src/lib/guide/guide-progress.server.ts`

QA checklist:

- Checklist reflects real account/trade/strategy progress.
- Deep links `?tab=sync-plans` and `?module=dashboard` select the matching tab/module.
- Plan comparison table matches Free (3 accounts), 7-Day Trial (3 accounts + Pro Intelligence & AI), and Partner IB Pro (Unlimited Live + Live EA `.ex5` + VIP Telegram + Loyalty USDT).

## Admin Routes

### `/admin`

Purpose:

- Admin landing overview.

Expected behavior:

- Requires admin/editor role.
- Shows high-level admin navigation and stats.

Code paths:

- `src/app/admin/page.tsx`
- `src/app/api/admin/dashboard/stats/route.ts`

QA checklist:

- Admin access.
- Non-admin denied.
- Stats load.

### `/admin/reports`

Purpose:

- Admin system report center for user activation, lifecycle, quality, revenue, friction, content ROI, alerts, and actions.

Expected behavior:

- North star block should be compact and premium.
- Reports should show clear action paths, not just passive metrics.
- Empty/low-data periods should explain why data is small.
- "View Users" and action queue links should route correctly.
- Current implementation already has a partial funnel: `New Users -> Connected -> First Trade -> Weekly Review -> Pro Request -> Pro Active`.
- Treat that current funnel as incomplete for new-user activation because it skips verification, onboarding, sync-method choice, first insight, and mobile fallback states.
- Target activation funnel:
  - `Signed Up`: `User.createdAt` in selected period.
  - `Verified`: `User.emailVerified` exists.
  - `Onboarding Started`: `AnalyticsEvent.name = onboarding_started` or onboarding settings exist.
  - `Onboarding Completed`: `User.settings.onboarding.completedAt` exists.
  - `Onboarding Skipped`: `User.settings.onboarding.skippedAt` exists. This should be visible separately, not merged with completed users.
  - `Sync Method Selected`: `User.settings.onboarding.preferredSyncMethod` exists.
  - `Account Connected`: at least one `TradingAccount`.
  - `First Trade Data`: at least one `JournalEntry` or account `totalTrades > 0`.
  - `First Insight Viewed`: first-sync success/insight event or `firstSession.firstSyncCelebratedAt` exists.
  - `Weekly Review Generated`: at least one weekly `TradingReport`.
  - `Pro Requested`: at least one `VipRequest`.
  - `Pro Active`: active/grace `ProEntitlement`.
- Funnel should show drop-off percentage between adjacent stages and a recommended admin action for the biggest drop-off.
- Admin Activation Inbox should map stuck users to the same stage names as the funnel so the report and inbox tell one story.
- Admin should be able to filter stuck users by stage: no account, no sync method, account but no first trade, mobile sync fallback needed, no first insight, no weekly review.
- Mobile fallback state should be tracked when a user on a mobile viewport/device chooses Trade Manager EA sync but does not complete desktop/VPS setup.
- First Insight Moment should be tracked as its own activation step, not hidden inside dashboard page views.
- Stuck reminders should be visible in admin context: last reminder sent, next eligible reminder date, and whether the user dismissed the in-app reminder.
- Email reminders must be capped and respect user notification preferences.

Code paths:

- `src/app/admin/reports/page.tsx`
- `src/components/admin/reports/*`
- `src/lib/admin/reports/*`
- `src/actions/admin-activation.ts`
- `src/lib/coach/signal-engine.server.ts`
- `src/lib/coach/coach-notifications.server.ts`
- `src/lib/emails/welcome-sequence.ts`

Data:

- Users/profiles.
- Trading accounts and journal entries.
- Analytics events/pageviews.
- Pro/VIP/IB records.
- Articles/content data.
- User settings under `User.settings.onboarding`.
- Trader signals and notification metadata.
- Email/send-log data if lifecycle email logging is implemented.

QA checklist:

- Admin access only.
- Date range changes.
- North star panel.
- Activation funnel includes verified/onboarding/sync-method/first-insight stages.
- Onboarding skipped is visible separately from onboarding completed.
- Biggest drop-off has a recommended action.
- Activation inbox stage labels match the funnel stage names.
- Mobile sync fallback users can be identified.
- First Insight Viewed increases after a first-sync insight is shown.
- Reminder metadata appears for stuck users without creating duplicate sends.
- Lifecycle panel.
- User quality panel.
- Revenue opportunity panel.
- Friction panel.
- Content ROI.
- Alerts/action queue.

### `/admin/analytics`

Purpose:

- Admin traffic and acquisition analytics.

Expected behavior:

- Shows pageviews, visitor countries, registered user countries, referrers, devices, campaigns, content analytics, events, recent visitors.
- Visitor countries can be empty if there are only registered users but no pageview geo data.
- Registered countries should use `Profile.country`.

Code paths:

- `src/app/admin/analytics/page.tsx`
- `src/components/admin/analytics/*`
- `src/app/api/admin/analytics/*`
- `src/lib/analytics.ts`
- `src/lib/track.ts`

QA checklist:

- Pageview data.
- No pageview data.
- Registered country data.
- Campaign data.
- Event list.
- Recent visitors.

### `/admin/users` and `/admin/users/[id]`

Purpose:

- Manage users, inspect detail, support user issues, and perform admin actions.

Expected behavior:

- User list shows name, email, role, country flag/name, status/activity.
- Country list rows should show flag and country name on one row; do not repeat code as a second line.
- User detail layout should keep avatar/profile/actions visible and not clipped.
- Reset Password should remain on one line.
- Admin notes can be saved.
- Role edit and notification actions are visible and not hidden by layout overflow.

Code paths:

- `src/app/admin/users/page.tsx`
- `src/app/admin/users/[id]/page.tsx`
- `src/components/admin/users/*`
- `src/lib/country-utils.ts`
- `src/lib/data/countries.ts`

QA checklist:

- User list country display.
- User with unknown country.
- User detail desktop.
- User detail mobile.
- Edit role.
- Reset password.
- Notify.
- Admin notes save.

### `/admin/articles`, `/admin/articles/create`, `/admin/articles/[id]/edit`, `/admin/articles/ops`, `/admin/articles/shortcuts`

Purpose:

- CMS for articles plus operational SEO/image readiness.

Expected behavior:

- Article list supports search/filter/status.
- Edit form updates content, SEO fields, featured image, inline images, category/tag data.
- Ops page groups articles by missing featured image, missing inline images, SEO issues, published/draft.
- Needs SEO tab should expose a fix SEO action.
- Fix actions should be safe, reviewable, and not silently overwrite good data.

Code paths:

- `src/app/admin/articles/*`
- `src/components/admin/articles/*`
- `src/actions/article-ops.ts`
- `src/lib/articles/*`
- `src/app/api/articles/*`
- `src/app/api/media/*`

QA checklist:

- Create article.
- Edit article.
- Needs featured image.
- Needs inline images.
- Needs SEO.
- Fix SEO modal/action.
- Bulk image/SEO actions.
- Published/draft workflow.

### `/admin/academy/*`

Purpose:

- Manage Academy levels, modules, lessons, quizzes, questions, imports, and ordering.

Expected behavior:

- Admin can create/edit/reorder levels/modules/lessons.
- Quiz builder supports questions, import, reorder, settings.
- Lesson edit should not lose rich content.

Code paths:

- `src/app/admin/academy/*`
- `src/components/admin/academy/*`
- `src/app/api/academy/*`
- `src/app/api/quizzes/*`

QA checklist:

- Create level/module/lesson.
- Edit lesson.
- Reorder content.
- Create quiz.
- Import questions.
- Preview lesson.

### `/admin/trading-systems/*` — Trading Systems Administration & Telemetry

Purpose:

- Administrative control plane for the GoldScalperNinja EA ecosystem: manage algorithm products, software versions, binary file uploads (`.ex5`), pending license requests, broker eligibility rules, and live telemetry.
- Current product catalog covers the 4 production MT5 algorithmic systems:
  1. **Trade Manager EA (`trade-manager`)** — `product.isFree = true`
  2. **GoldScalperNinja EA (`goldscalperninja`)**
  3. **GSN Shadow Matrix (`shadow-matrix`)**
  4. **GSN SNR System (`snr-system` / `gsn-snr-system`)**

#### Product Detail & Telemetry Console: `/admin/trading-systems/[id]`

Each trading system detail page implements a specialized **2-Tab Operational Architecture** managed by `ProductDetailClient.tsx`:

1. **Tab 1: `Product Configuration` (`value="config"`)**:
   - Product metadata: Name, slug, EA product type, version string, release date, and full feature descriptions.
   - Binary Release Management: Secure `.ex5` executable file upload to Cloudflare R2 object storage.
   - Global Announcement: **`Announce Release`** modal triggering automated broadcast notifications to all eligible traders holding licenses.
2. **Tab 2: `Telemetry & Accounts` (`value="telemetry"`)**:
   - Renders `ProductUsersTable.tsx` to monitor all user accounts allocated this EA.
   - **Real-Time Telemetry Metrics**:
     - Live MT4/MT5 account login number, broker name, server, and platform.
     - Pulsing green heartbeat dot with relative time elapsed (`formatDistanceToNow`). Accounts with heartbeat within 24 hours are classified as active.
     - Real-time balance, equity, open trades count, and currency.
     - License approval status (`PENDING`, `APPROVED`, `SUSPENDED`, `REJECTED`) and IB confirmation status.
   - **EA Farm Capital Aggregation (`src/lib/admin/trading-systems/ea-farm-stats.server.ts`)**:
     - Computes independent capital layers:
       - **`confirmedFarmBalanceUSD`**: Sum of live equity on accounts with confirmed IB attribution actively running this specific EA.
       - **`userPoolBalanceUSD`**: Total combined capital pool of all traders possessing download or license access to the product.
       - **Active Fleet Heartbeat**: Real-time ratio of running terminals sending heartbeats within `< 24h`.

#### Domain Scoping & Boundaries:

- **EA Telemetry Is Live MT4/MT5 Only**: Telemetry ingestion is strictly limited to live/demo execution streams originating from `GSN_EA_Telemetry.mqh` attached to MetaTrader terminals. There is **no backtest telemetry ingestion pipeline, database schema, or admin dashboard**. Strategy Tester compatibility is purely static user documentation.
- **Behavioral Risk Panels Belong to Trader Intelligence**: Behavioral risk radars and bias profiling (`BehavioralRadarChart.tsx`, `BiasProfileWidget.tsx`, `IntelligenceDashboard.tsx`) do **not** belong to the EA Trading Systems admin portal. In TheNextTrade, these belong exclusively to the trader-facing Intelligence dashboard.

Code paths:

- `src/app/admin/trading-systems/page.tsx`
- `src/app/admin/trading-systems/actions.ts`
- `src/app/admin/trading-systems/products/page.tsx`
- `src/app/admin/trading-systems/[id]/page.tsx`
- `src/app/admin/trading-systems/[id]/ProductDetailClient.tsx`
- `src/app/admin/trading-systems/[id]/ProductForm.tsx`
- `src/app/admin/trading-systems/[id]/ProductUsersTable.tsx`
- `src/lib/admin/trading-systems/ea-farm-stats.server.ts`
- `src/lib/ea/telemetry.server.ts`

QA checklist:

- System list displays 3 core EAs with version tags and download counters.
- Editing product details persists changes and displays updated changelog.
- Uploading `.ex5` file successfully updates storage URL and release version.
- Switching between "Product Configuration" and "Telemetry & Accounts" tabs updates URL hash/state without full reload.
- `ProductUsersTable` accurately renders live account balance, equity, and pulsing heartbeat dot (<24h).
- EA Farm Capital displays separate `confirmedFarmBalanceUSD` and `userPoolBalanceUSD`.

### `/admin/ib`, `/admin/ib/pipeline`, `/admin/ib/traders`

Purpose:

- Manage IB/VIP funnel, pipeline, and high-value trader monitoring.

Expected behavior:

- Overview should explain what admin can do next.
- Trader list should not duplicate rows for the same account unless there are genuinely distinct account identities.
- Pipeline should show actionable VIP/Pro stages.

Code paths:

- `src/app/admin/ib/*`
- `src/actions/ib-lead.ts`
- `src/lib/services/ib-snapshot.service.ts`
- `src/lib/services/ib-import.service.ts`
- `src/app/api/admin/ib/import/route.ts`

QA checklist:

- Overview stats.
- Pipeline stages.
- Trader list de-duplication.
- Import/snapshot if enabled.

### `/admin/security`

Purpose:

- Inspect security logs and blocked IPs.

Expected behavior:

- Requires admin.
- Shows security events and blocked IP management.
- Blocking/unblocking should be explicit.

Code paths:

- `src/app/admin/security/page.tsx`
- `src/app/api/admin/security/*`
- `src/lib/security-logger.ts`

QA checklist:

- Security event list.
- Block IP.
- Unblock IP.
- Non-admin denied.

### `/admin/notifications`, `/admin/notifications/create`

Purpose:

- Manage user notifications/broadcasts.

Expected behavior:

- Admin can create notification.
- Scheduled/broadcast sending should avoid duplicates.
- User notifications appear in dashboard notification UI/API.

Code paths:

- `src/app/admin/notifications/*`
- `src/app/api/admin/notifications/route.ts`
- `src/app/api/user/notifications/route.ts`
- `src/lib/notification-routes.ts`

QA checklist:

- Create notification.
- User sees notification.
- Read/unread if supported.
- Scheduled send cron.

### `/admin/messages` — Admin Messages / Inquiries Console

Purpose:

- Centralized administrative triage, status lifecycle tracking, and resolution console for all inbound inquiries and contact messages submitted via `/contact`.
- Provide customer support staff with multi-field search, status filtering, internal notes collaboration, and direct email client reply dispatch.

Users:

- Admins and Superadmins (`requireAdminPageAccess()`).

Inputs & Filters:

- Tab selection: `All`, `New`, `Read`, `Replied`, `Archived` (with real-time counts from `MessagesStatsGrid.tsx`).
- Search query: free text filtering across `name`, `email`, `subject`, and `message` content.
- Actions per message: Click to open detail modal, change status dropdown (`new`, `read`, `replied`, `archived`), save internal staff notes, launch `mailto:` reply link, delete message.

Expected behavior:

- **4-Status Lifecycle**:
  - `new`: Initial state upon public submission. Indicated with an amber/gold indicator.
  - `read`: Message has been inspected. Clicking any `new` message row in the list opens `LetterDetailModal` and **automatically triggers the `markAsRead` server action**, converting its state from `new` to `read` in both DB and UI state without manual intervention.
  - `replied`: Marked after an administrator has contacted the user.
  - `archived`: Soft-closed inquiry retained for auditing and historical reference.
- **Client-Side Reply Mechanism**:
  - Clicking the **Reply** button in `LetterDetailModal` launches the administrator's default desktop or system email client via a formatted `mailto:` link (`mailto:${message.email}?subject=Re: ${encodeURIComponent(message.subject)}&body=...`).
  - The system intentionally does **not** perform in-app direct SMTP reply dispatching or conversational thread simulation, ensuring all customer correspondence originates authentically from administrative mailboxes.
- **Internal Staff Notes**:
  - Administrators can draft and persist internal triage notes (`notes` column in `ContactMessage`) via `updateMessageNotes`. Notes are strictly staff-facing and never exposed to the public user.
- **Hard Deletion**:
  - Confirmed spam or abusive submissions can be permanently removed from the database via `deleteMessage`.

Code paths:

- `src/app/admin/messages/page.tsx`
- `src/actions/admin/messages.ts` (`getMessages`, `markAsRead`, `updateMessageStatus`, `updateMessageNotes`, `deleteMessage`)
- `src/components/admin/messages/AdminMessagesClient.tsx`
- `src/components/admin/messages/LetterDetailModal.tsx`
- `src/components/admin/messages/MessagesStatsGrid.tsx`
- `prisma.contactMessage` (`contact_messages` table)

QA checklist:

- Admin messages page loads with status counter badges (`new`, `read`, `replied`, `archived`).
- Clicking a `new` message automatically updates its status to `read` in DB and badges decrement.
- Changing status dropdown to `replied` or `archived` persists on page refresh.
- Reply button correctly opens system mail client with prefilled recipient and subject.
- Saving internal notes retains text across modal reopens and page reloads.
- Search filters accurately across sender name, email, and message body.
- Hard delete removes message from database and updates list without full reload.

## Sync And API Feature Specs

### Trade Manager EA Sync APIs: `/api/ea/*`

Purpose:

- Let the Trade Manager EA / MT5 EA authenticate, heartbeat, receive commands, and upload trades/history.

Expected behavior:

- API key must map to the correct user/account.
- Heartbeat should update connection state.
- Command polling should not fail noisily when no pending commands exist.
- Trade upload must avoid duplicates and preserve broker/account identity.

Key routes:

- `/api/ea/config`
- `/api/ea/heartbeat`
- `/api/ea/trades`
- `/api/ea/history`
- `/api/ea/commands`
- `/api/ea/commands/pending`
- `/api/ea/commands/[id]`

Code paths:

- `src/app/api/ea/*`
- `src/lib/sync-auth.ts`
- `src/lib/ea/*`

QA checklist:

- Valid API key.
- Invalid API key.
- Heartbeat.
- No pending commands.
- Pending sync command.
- Duplicate trade import.

### Legacy Sync APIs: `/api/sync/*`

Purpose:

- Preserve backwards-compatible sync/import behavior for legacy clients. This is not the current promoted onboarding path.

Expected behavior:

- `/api/sync/connect` validates API key/account mapping if legacy clients still call it.
- `/api/sync/trades` imports trades idempotently.
- `/api/sync/heartbeat` keeps account online/offline state fresh for legacy sources.
- Broker timezone must be normalized before save.
- Invalid broker timezone must fallback to `Etc/UTC`.

Key routes:

- `/api/sync/connect`
- `/api/sync/config`
- `/api/sync/api-key`
- `/api/sync/heartbeat`
- `/api/sync/trades`

Code paths:

- `src/app/api/sync/*`
- `src/app/api/app/version/route.ts`
- `src/lib/utils.ts`
- `src/lib/sync-auth.ts`

QA checklist:

- Legacy connect/import.
- Legacy sync today.
- Legacy sync last week.
- Legacy sync custom range.
- Invalid timezone from MT5 bridge.
- Version update prompt/download only if the legacy client is still shipped.

### Analytics APIs

Purpose:

- Capture internal analytics and expose admin/user report data.

Key routes:

- `/api/analytics/collect`
- `/api/analytics/event`
- `/api/analytics/views`
- `/api/analytics/sessions`
- `/api/admin/analytics/*`

Expected behavior:

- Public pageview collection should be privacy-safe.
- Product events should avoid sensitive payloads.
- Admin analytics should aggregate without leaking secrets or raw private trading data.

Code paths:

- `src/lib/analytics.ts`
- `src/lib/track.ts`
- `src/components/analytics/GoogleAnalytics.tsx`
- `src/components/admin/analytics/*`

QA checklist:

- Page view collected.
- Event collected.
- GA4 disabled/enabled.
- Admin analytics panels.

### `/dashboard/rules`

Purpose:

- Trading Rulebook and behavior goals page.
- Lets traders turn repeated mistakes into explicit rules and process goals.

Users:

- Authenticated traders.

Expected behavior:

- Route is visible in desktop sidebar and mobile navigation.
- Displays user's trading rules grouped by category: `RISK`, `ENTRY`, `EXIT`, `PSYCHOLOGY`, `SESSION`, `MANAGEMENT`.
- Displays rule compliance statistics: followed, broken, skipped.
- Supports create, edit, activate/deactivate, and delete/archive rules.
- Displays active and completed trading/consistency goals with progress indicators.
- Goal cards should show target, current progress, timeframe, and status.
- Empty state should explain why rules matter and offer a clear create-rule CTA.
- Existing users with no rules should not be blocked from Journal or Dashboard.

Data ownership:

- `TradingRule`
- `TradeRuleCheck`
- `TraderGoal`
- `JournalEntry` rule compliance links

Code paths:

- `src/app/dashboard/rules/page.tsx`
- `src/components/rules/RulebookClient.tsx`
- `src/components/rules/TradingRuleCard.tsx`
- `src/components/rules/TradingRuleModal.tsx`
- `src/components/rules/GoalCard.tsx`
- `src/components/rules/GoalModal.tsx`
- `src/actions/rulebook.ts`
- `src/config/navigation.ts`

Edge cases:

- No rules.
- No goals.
- Broken/invalid rule category.
- Duplicate rule names.
- Mobile layout.
- Non-owner cannot mutate another user's rules.

QA checklist:

- `/dashboard/rules` appears in sidebar.
- Create rule.
- Edit rule.
- Toggle active/inactive state.
- Create goal.
- Update goal progress.
- Empty state works.
- Mobile page has no horizontal overflow.

### `/dashboard/accounts?health=sync`

Purpose:

- Sync Health Center.
- Helps users answer: "Is my sync healthy and what should I do next?"

Users:

- Authenticated traders with one or more trading accounts.

Inputs:

- `health=sync`: opens Sync Health Center from Account Hub.

Expected behavior:

- Visiting `/dashboard/accounts?health=sync` opens the Sync Health Center.
- Closing the center should not reopen it in a loop.
- Displays account-level health: healthy, warning/stale, critical/disconnected, no-data, or missing-data.
- Lists recent sync/import attempts and key timestamps.
- Shows one primary recovery action per problem state.
- Normalizes sync labels through `src/lib/sync/sync-source.ts`.
- Trade Manager EA, Manual, and unknown/legacy sources should display safely.
- Accounts with `totalTrades = 0` should guide the user to sync first trades instead of sending them to an empty dashboard.

Data ownership:

- `TradingAccount`
- `SyncHistory`
- `ImportHistory`
- `JournalEntry.syncSource`
- `TradingAccount.syncSource`

Code paths:

- `src/components/trading-accounts/AccountListClient.tsx`
- `src/components/trading-accounts/SyncHealthCenter.tsx`
- `src/components/trading-accounts/SyncHealthSummaryCard.tsx`
- `src/components/trading-accounts/SyncHealthAccountRow.tsx`
- `src/components/trading-accounts/SyncRecoveryAction.tsx`
- `src/lib/sync-health.ts`
- `src/lib/sync/sync-source.ts`
- `src/app/api/sync/health/route.ts`
- `scripts/audit-sync-source.ts`

Edge cases:

- User has no account.
- Account has heartbeat but no trades.
- Account has trades but stale heartbeat.
- Account has import errors.
- Legacy `syncSource = APP`.
- Invalid/unknown sync source with real sync data.
- Mobile drawer/modal layout.

QA checklist:

- Open `/dashboard/accounts?health=sync`.
- Close Sync Health Center and confirm it does not reopen.
- Healthy account state.
- Stale/disconnected account state.
- No-trade account state.
- Recovery action routes to the expected setup.
- Run `npx tsx scripts/audit-sync-source.ts`.

### `/dashboard/journal?tab=plans`

Purpose:

- Pre-trade planning lifecycle list and trade-matching view.
- Bridges planned behavior with actual execution.

Users:

- Authenticated traders.

Inputs:

- `tab=plans`: opens the plans tab.
- Trade plan form fields: account, symbol, direction, planned entry, stop loss, take profit, size, checklist, notes, status.
- Link-trade action: selected `JournalEntry.id`.

Expected behavior:

- Shows planned trades in a dedicated `Plans` tab.
- Supports create, edit, cancel, activate, and complete/review states.
- Allows matching one planned setup to one completed journal trade.
- `TradePlan.journalEntryId` stays one-to-one.
- Plan vs Actual compares planned and actual entry, SL, TP, lot size, symbol, direction, and notes.
- Linked plans should be visible from the trade detail surface.
- Empty state should explain when to create a plan.
- The feature should not block normal journal logging.

Data ownership:

- `TradePlan`
- `JournalEntry`
- `TradingAccount`

Code paths:

- `src/components/journal/PlanVsActualPanel.tsx`
- `src/components/journal/TradePlanModal.tsx`
- `src/components/journal/TradePlanCard.tsx`
- `src/components/journal/TradePlanList.tsx`
- `src/components/journal/TradeDetailSheet.tsx`
- `src/actions/trade-plans.ts`
- `src/app/api/trade-plans/route.ts`
- `src/app/api/trade-plans/[id]/route.ts`
- `src/app/api/trade-plans/[id]/link-trade/route.ts`
- `src/lib/trade-plans/*`

Edge cases:

- No trading account.
- No journal entries.
- Multiple trades on same symbol.
- Trade already linked to another plan.
- Plan deleted or account deleted.
- Invalid numeric values.
- Mobile plan modal.

QA checklist:

- Create a plan.
- Edit a plan.
- Move plan through planned/active/cancelled or completed states.
- Link a completed trade.
- Verify Plan vs Actual values.
- Verify already-linked trades cannot be linked twice.
- Mobile layout.

### `/dashboard/settings/profile` Privacy Presets

Purpose:

- Let users decide what their public profile, public share cards, and OG image may reveal.

Expected behavior:

- Privacy presets apply consistently to profile UI, public trader card, trade share card, and OG route.
- Users can preview the public-facing result before saving.
- Private values such as account number, broker account number, full monetary values, and sensitive identity fields must not leak when hidden.
- Existing public profile settings remain backward compatible.

Code paths:

- `src/app/dashboard/settings/profile/ProfileClient.tsx`
- `src/lib/profile/privacy-presets.ts`
- `src/lib/profile-queries.ts`
- `src/app/trader/[username]/page.tsx`
- `src/app/share/[id]/page.tsx`
- `src/app/api/og/trader/[username]/route.tsx`
- `src/components/journal/TradeShareCard.tsx`

QA checklist:

- Save each preset.
- Public trader page respects preset.
- Share card respects preset.
- OG route respects preset.
- Monetary values hidden when privacy requires it.
- Broker/account identifiers hidden when privacy requires it.

### `/trader/[username]`, `/share/[id]`, `/api/og/trader/[username]`

Purpose:

- Public trader sharing surfaces.
- Help users share progress without exposing private account details.

Expected behavior:

- Public trader card uses the gold/premium style.
- `/trader/[username]` only renders when the profile is public.
- `/share/[id]` respects trade-level privacy and profile preset.
- OG image route must use the same privacy rules as the visible page.
- If a profile or share is private/unavailable, show a safe not-found or private state.
- Top pairs should stay concise and avoid noisy overflow.

Data ownership:

- `Profile`
- `JournalEntry`
- aggregate profile stats
- privacy preset helpers

Code paths:

- `src/app/trader/[username]/page.tsx`
- `src/app/share/[id]/page.tsx`
- `src/app/api/og/trader/[username]/route.tsx`
- `src/components/profile/PublicProfileCard.tsx`
- `src/components/journal/TradeShareCard.tsx`
- `src/lib/profile/privacy-presets.ts`
- `src/lib/profile-queries.ts`

QA checklist:

- Public profile on.
- Public profile off.
- Conservative privacy preset.
- Open/public privacy preset.
- OG image route.
- Trade share with hidden monetary values.
- Mobile public card layout.

### Release Hardening Follow-up

Completed QA reports should be removed from `docs/`. Keep only active bug reports.

Recurring checks:

- Create/use a true fresh-user E2E fixture for onboarding regression instead of testing with an old data-rich QA account.
- Legacy sync source values must not leak into current UI copy. New UI should say Trade Manager EA or Manual Journal.
- Dashboard/homepage changes must preserve the one-next-action rule.
- Production hosting infrastructure is **VPS + Coolify** (`https://thenexttrade.app`), not Vercel.
- Deleted AI Chart Analysis files (`src/components/trading-systems/ai/*`, `src/actions/chart-analysis.ts`, `src/lib/ai-gateway/chart-analysis-prompt.ts`, `src/lib/ai-gateway/server-chart-capture.ts`) must not be reintroduced in route specs.

### Personalized Trading Improvement Loop & Growth Orchestrator

Purpose:

- Turn trader insights and coach recommendations into 1-click 10-trade measurable experiments.
- Track trade execution progress automatically from Trade Manager EA/API-synced trades or manual journal entries.
- Review results against baseline performance, evaluate outcomes (IMPROVED, NO_CHANGE, WORSE), and promote successful actions to Trading Rules (`TradingRule`).

Users:

- Authenticated traders on Dashboard, Reports, and Intelligence pages.

Inputs & UI Controls:

- "Try for Next 10 Trades" CTA button on Coach Plan modal and Insight cards.
- Active Experiment progress card (`ExperimentProgress.tsx`) and mobile bottom sheet (`MobileExperimentBottomSheet.tsx`).
- "Review Results" button upon reaching 10/10 trade count target.
- "Promote to Trading Rule" button when status is COMPLETED and outcome is IMPROVED.

Code paths:

- `src/lib/trader-growth/orchestrator.server.ts`
- `src/lib/trader-growth/maturity.server.ts`
- `src/lib/insights/first-insight.server.ts`
- `src/actions/improvement-experiments.ts`
- `src/lib/experiments/baseline.server.ts`
- `src/lib/experiments/evaluate.server.ts`
- `src/components/experiments/ExperimentProgress.tsx`
- `src/components/experiments/ExperimentResult.tsx`
- `src/components/experiments/MobileExperimentBottomSheet.tsx`

---

### Deep AI & Analytics Diagnostic Engine

Purpose:

- Provide deep behavioral and execution diagnostics including Disposition Effect (holding losses vs holding wins), Tilt & Revenge Trading Index, 24-Hour Intraday Heatmap, and Risk-Reward Optimizer.

Users:

- Traders on `/dashboard/analytics` and `/dashboard/intelligence`.

Inputs & Visualizations:

- `TradingPsychologyPanel`: Disposition Effect Ratio Bar, Tilt Index Score Gauge, and Optimal R:R Simulator Card.
- `IntradayHeatmapChart`: 24-Hour x 5-Day (Mon-Fri) matrix displaying Gold Zone (high win rate green) vs Danger Zone (loss heavy red).

Code paths:

- `src/lib/analytics/psychology-engine.server.ts`
- `src/components/analytics/TradingPsychologyPanel.tsx`
- `src/components/analytics/IntradayHeatmapChart.tsx`
- `src/app/dashboard/analytics/page.tsx`

---

### Mobile WebApp UX Optimization

Purpose:

- Guarantee seamless 1-hand touch interaction, eliminate mobile touch delay, prevent iOS Safari auto-zooming on form inputs, and enforce zero horizontal scrolling across viewports 375px - 430px.

Code paths:

- `src/app/globals.css` (`touch-action: manipulation`, 16px min input font-size)
- `src/components/experiments/MobileExperimentBottomSheet.tsx`
- `src/components/dashboard/MobileSidebar.tsx`

---

## Admin Routes & Operations Console

### `/admin/users/behavior`

Purpose:

- User Behavior Segmentation & Operations Console (Doc #2).
- Classify users into actionable segments to prioritize support and outreach:
  - Tab A: **Needs Attention** (Urgency score, Active signals e.g. TILT / REVENGE / DRAWDOWN / WIN_STREAK, Contact links via Telegram / Email, Impersonate action).
  - Tab B: **Value Radar** (High IB value traders, active real account telemetry, trading tempo, lot size trend, stayed-after-loss loyalty indicator, product adoption).

Users:

- Admins and Superadmins.

Inputs & Query params:

- Tab selection (`tab=attention` | `tab=value`).
- Filter params: `risk` (ALL | HIGH | MEDIUM | LOW), `urgency` (high | all), `product` (ALL | JOURNAL | COACH | PLAN | EXPERIMENT).
- Pagination (`page`, `pageSize`).

Expected behavior:

- Strictly gated behind `requireAdminPageAccess()` (`ADMIN` or `SUPERADMIN`).
- Urgency score computed dynamically from active Coach activation signals, risk severity, and inactivity window.
- Quick action links to user detail (`/admin/users/[id]`), one-click impersonation with audit log, and direct outreach.

Code paths:

- `src/app/admin/users/behavior/page.tsx`
- `src/app/admin/users/behavior/client.tsx`
- `src/app/admin/users/behavior/actions.ts`
- `src/lib/admin/behavior/classify.server.ts`
- `src/lib/admin/behavior/activity.server.ts`

---

### `/admin/users/[id]` — Streamlined 3-Tab CRM Console & Narrative Summary

Purpose:

- Full-spectrum trader inspection, IB attribution, EA licensing, and coaching console.
- Provide administrative visibility and 1-click Partner Pro / All-EA unlock in a clean 3-tab CRM layout.

Users:

- Admins.

Components & Tabs:

1. **User Narrative Summary (Hero)** (`UserNarrativeSummary.tsx`): On-the-fly behavioral synopsis (`classifyUser`), active risk chip badges, trading tempo, product adoption, and value indicator. Strict `persist: false` guarantee (zero DB writes on view).
2. **Left Identity Column**: Avatar, role, country, Real Capital Breakdown (Live vs Demo accounts), `QuickActions` (`Edit Role`, `Reset Password`, `Notify`), and auto-saving `AdminNotes`. (Note: 1-click **Impersonate Trader** is available in `/admin/users` row actions via `UserRowActions.tsx` and `/admin/users/behavior`).
3. **Tab 1 — `Overview` (`UserOverviewTab.tsx`)**:
   - High-level activity summary: Academy lessons and quizzes completed, EA downloads, comments, and daily activity streak.
   - **Active Trading Systems (EAs)** allocation cards: product version, account number, broker, pulsing status dot, relative heartbeat time, and live capital balance/equity.
   - Unified chronological timeline of trader milestones (accounts connected, downloads, academy completions).
   - Active user sessions (browser, IP address, device type, last active timestamp).
   - *(Note: Trading accounts list and EA licenses table are strictly mounted in Tab 2, not Tab 1).*
4. **Tab 2 — `Accounts & Plan` (`value="accounts"` in `UserDetailTabsWrapper.tsx`)**:
   - Groups three dedicated subcomponents into a unified account and plan management suite:
     - **`UserVipProTab.tsx` (VIP & Partner Pro Status)**: Review and approve/reject VIP requests, screenshot lightbox modal, grant manual Partner Pro, grant 7-day Grace Period, and revoke Pro access. Displays EA Product Access, EA Downloads, and EA Usage Event telemetry.
     - **`UserAccountsList.tsx` (Connected MT4/MT5 Trading Accounts)**: Broker, server, platform, live balance, equity, and per-account EA allocations. Features `AccountIbAttributionBadge` (`CONFIRMED`, `NOT_OURS`, `UNKNOWN`). Selecting **`CONFIRMED`** (`updateTradingAccountIbAttribution` in `src/app/admin/users/[id]/actions.ts`) automatically executes 4 unified actions:
       1. Issues/activates the account's unified `TradingAccount.licenseKey`,
       2. Upserts `ProEntitlement` to `ACTIVE` (`IB_VERIFIED`),
       3. Upserts `EALicense` to `APPROVED` (unlocking Live EA `.ex5` licenses for GoldScalperNinja EA, GSN Shadow Matrix, and GSN SNR System alongside Trade Manager EA),
       4. Triggers `syncLicensesToGitHubBackup()` to maintain high-availability license whitelisting on GitHub.
       *(Selecting `NOT_OURS` suspends matching `EALicense` records and revokes `IB_VERIFIED` `ProEntitlement`).*
     - **`UserLicensesList.tsx` (EA Licenses Table)**: Direct oversight of all licenses assigned to the user across brokers, account login numbers, approval status (`PENDING`, `APPROVED`, `REJECTED`, `SUSPENDED`), with 1-click approve/reject actions.
   *(Legacy URL parameter `tab=vip-broker` is automatically normalized to `accounts`).*
5. **Tab 3 — `Coaching & Analytics` (`UserCoachingAnalyticsTab.tsx`)**:
   - **Unified Summary Strip**: 4 top-level metrics (Rules & Compliance pass rate, Active Goals, Setups & Trade Plans, Reports & Notes).
   - **Rules & Goals**: Personal rulebook with severity chips (`CRITICAL`, `HIGH`, `MEDIUM`) and historical compliance check counts.
   - **Playbooks & Strategies**: Setup definitions, playbook tags, and color swatches.
   - **Trade Plans**: Setup names, planned vs. executed state, and compliance adherence.
   - **Reports & Daily Notes**: Weekly and monthly performance reports and daily trading journal reflections.
   *(Note: Full individual trade journal logs with granular tick telemetry were removed during consolidation; full journal inspection lives at `/dashboard/journal`).*
6. **Unmounted Legacy Components**:
   - The directory `src/app/admin/users/[id]/` retains `UserJournalTab.tsx`, `UserGrowthCoachTab.tsx`, and `UserIbPerformanceTab.tsx`. These files are unmounted and unused in current production routing, preserved only as historical reference.

Code paths:

- `src/app/admin/users/[id]/page.tsx`
- `src/app/admin/users/[id]/actions.ts`
- `src/app/admin/users/[id]/UserDetailTabsWrapper.tsx`
- `src/app/admin/users/[id]/UserOverviewTab.tsx`
- `src/app/admin/users/[id]/UserVipProTab.tsx`
- `src/app/admin/users/[id]/UserAccountsList.tsx`
- `src/app/admin/users/[id]/UserLicensesList.tsx`
- `src/app/admin/users/[id]/UserCoachingAnalyticsTab.tsx`
- `src/components/admin/users/UserNarrativeSummary.tsx`
- `src/components/admin/users/UserRowActions.tsx`
- `src/actions/admin-impersonate.ts`
- `src/lib/ea/github-license-sync.server.ts`

---

### `/admin/loyalty`, `/admin/competitions`

Purpose:

- `/admin/loyalty`: Manage IB volume `LoyaltyTier` configurations and review/approve user `LoyaltyClaim` requests.
- `/admin/competitions`: Create and manage trader `Competition` events and `CompetitionParticipant` standings.

Code paths:

- `src/app/admin/loyalty/page.tsx`
- `src/app/admin/competitions/page.tsx`

---

### `/admin/trading-systems/brokers` — Commission Rates & IB Revenue Pipeline

Purpose:

- Broker Commission Rates Configuration & IB Revenue Pipeline (Doc #3).
- Configure per-broker and per-symbol commission rates to compute accurate IB gross revenue and track Out-of-IB active traders.

Users:

- Admins and Superadmins.

Expected behavior:

- Tabbed management: Brokers list & **Commission Rates** tab.
- Add, edit, or delete `BrokerCommissionRate` records with audit logging.
- Wildcard `*` symbol support with default fallback.
- Dynamic IB gross revenue recalculation based on `CONFIRMED` IB accounts and eligible trade journals (excluding demo/paper/manual syncs).

Code paths:

- `src/app/admin/trading-systems/brokers/page.tsx`
- `src/app/admin/trading-systems/brokers/EABrokersTabsClient.tsx`
- `src/app/admin/trading-systems/brokers/CommissionRatesTab.tsx`
- `src/lib/admin/ib/eligible-volume.server.ts`
- `src/lib/services/ib-snapshot.service.ts`

---

### `/admin/ib/sync-requests` — MT5 Cloud Sync (`mt5-cloud-sync`) & Manual Support Tickets

Purpose:
- Operations telemetry for in-process **MT5 Cloud Sync** jobs (`mt5-cloud-sync/` Android APK emulation — zero Windows VPS required) and trader manual sync support requests.
- Handle fallback Manual Sync Support Tickets (`SupportSyncTicket`) requested by users or raised when automated Cloud Sync encounters broker/account issues.
- Enable Admins to securely reveal/copy encrypted MT5 credentials (`TradingAccountCredential`, AES-256-GCM `keyVersion = "v1"`) with mandatory `ADMIN_VIEW_CREDENTIAL` security audit logging.

Users:
- Admins and Superadmins.

Expected behavior:
- Two dedicated top-level tabs:
  1. `Support Tickets (Manual Sync)`: Search and filter tickets (All, Pending, Verified, Failed). Shows ticket details, masked MT5 password with secure click-to-reveal & copy (`SavedPasswordReveal` / `CredentialCopyChip`), "Mark Synced" (`VERIFIED`) and "Mark Failed" with admin explanation notes.
  2. `Cloud Sync Jobs`: Real-time telemetry table for `Mt5ImportJob` runs executed by `mt5-cloud-sync/CloudSyncService.js` (`metatrader5.apk` + Java UniDBG `mt5-native-runner.jar`), with range filter, search, retry, cancel, delete, inline credential bar, and diagnostics inspector modal (`SavedPasswordReveal` `field` variant).
- User visibility: Users can save/reveal/edit/copy their own MT5 password inside a unified input in `AccountSettingsModal` and `CloudSyncModal`, search live MT5 broker servers via `/api/mt5/brokers/search`, trigger Cloud Sync directly, or submit/track `SupportSyncTicket` requests at `/dashboard/accounts`.

Code paths:
- `mt5-cloud-sync/CloudSyncService.js`
- `mt5-cloud-sync/apk/*`
- `mt5-cloud-sync/bin/mt5-native-runner.jar`
- `src/actions/cloud-sync.ts`
- `src/app/api/mt5/brokers/search/route.ts`
- `src/app/admin/ib/sync-requests/page.tsx`
- `src/app/admin/ib/sync-requests/client.tsx`
- `src/app/admin/ib/sync-requests/SupportTicketsTab.tsx`
- `src/components/trading-accounts/SavedPasswordReveal.tsx`
- `src/components/trading-accounts/CredentialCopyChip.tsx`
- `src/components/trading-accounts/SupportSyncRequestModal.tsx`
- `src/components/trading-accounts/CloudSyncModal.tsx`
- `src/components/trading-accounts/AccountSettingsModal.tsx`
- `src/components/trading-accounts/AccountListClient.tsx`
- `src/actions/support-sync.ts`
- `src/actions/admin-sync-requests.ts`
- `src/lib/credentials/investor-password.server.ts`

---

## Documentation Maintenance Rule

When a route changes:

- Update this file in the same PR/task.
- Add new query params and edge cases.
- Add new code paths if ownership moved.
- If behavior changes in a way users see, update `PRODUCT.md`.
- If architecture/data ownership changes, update `SYSTEM.md`.
