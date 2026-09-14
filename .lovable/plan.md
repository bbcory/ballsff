# App Store readiness pass for BB Fantasy

Get the app ready to ship inside the Median.co native wrapper and pass App Store review. No PWA, no service worker, no redesign, no changes to draft, waivers, trades or scoring.

## 1. One place for your details

A single settings file holds the name and contact info used everywhere:

- App name: BB Fantasy
- Operator: Cory Rines (individual, no company)
- Support email: cory.rines@outlook.com
- Website: ballsff.com
- Governing law: State of Tennessee, United States

Change it in one spot and every legal/support page updates.

## 2. Rewritten Privacy Policy (/privacy)

The current one is out of date — it still says data comes from ESPN and doesn't cover what the app does now. The new one covers, in plain English:

- Who runs the app and what it is: a private fantasy football platform (leagues, rosters, lineups, waivers, trades, matchups, chat)
- Clear statement: not affiliated with the NFL, NFLPA, ESPN, Yahoo or Sleeper
- What is collected: username and encrypted password (no email required to sign up), display name, team name, rosters/lineups/claims/trades/commissioner actions, chat messages and uploaded photos, basic device and error logs
- What is not collected: no payment cards, no advertising analytics, no location, no contacts
- How it is used, who processes it (our cloud/database host, plus Sleeper for public NFL player data only)
- Retention, your rights, a short international/GDPR-style note, children under 13, security wording
- How to delete: in-app Delete account, plus the email fallback
- "Last updated" date

## 3. Rewritten Terms of Use (/terms)

Adds everything review expects: agreement with Cory Rines, 13+ eligibility, non-affiliation with pro leagues, game-of-skill/not-gambling and no real-money play, account rules, your chat/team content and the license to display it, banned content and removal/ban rights, commissioner authority inside a league, no uptime promise, sports stats may lag or be wrong and lineup decisions are your own, intellectual property, termination, warranty disclaimer, liability limit, short indemnity, Tennessee governing law, contact, last-updated date.

## 4. Rebuilt Support page (/support)

Two-sentence description, support email with a 1–2 business day response note, and a real FAQ: joining a league, add/drop/waivers/trades, iPhone login issues, stale scores, not affiliated with the NFL/ESPN, commissioner help, and how to file a bug (device, OS version, what you tapped). A clearly visible Delete account section with the exact in-app path and a pre-filled email fallback.

New route `/support/delete-account` jumps straight to that section.

## 5. Delete account that actually works

Apple requires this. New section on Profile: Delete account → type DELETE to confirm → done immediately.

What happens: login and profile are removed, any team they owned is released so the commissioner can reassign it, their league memberships are removed, and their chat messages show "Deleted user" instead of their name. Leagues, history and scores are untouched. If they are the only commissioner of a league, they are warned to hand it over first.

## 6. Phone/WebView checks

Verify and fix only what is broken: viewport locked against pinch-zoom, notch and home-indicator padding on the header and bottom nav, bottom nav never covering content, 44px tap targets, no sideways scroll at 360/402/430px, login still restored after the app is force-quit, internal links staying in-app while YouTube/X/ESPN/NFL/mailto/tel open in the system browser, and friendly error text instead of raw server errors.

## 7. Store-facing odds and ends

Page titles like "Privacy Policy | BB Fantasy", Privacy/Terms/Support links in the footer of the login screen and inside Profile, logged-out pages load without crashing, no NFL/ESPN logos or "official" claims anywhere.

## Technical notes

- New `src/lib/app-config.ts` exporting APP_NAME, LEGAL_NAME, SUPPORT_EMAIL, WEBSITE_URL, JURISDICTION, and route path constants; `privacy.tsx`, `terms.tsx`, `support.tsx`, login footer and Profile all import from it.
- `LegalShell` in `src/routes/privacy.tsx` stays the shared layout; add anchor-target support so `/support#delete-account` scrolls.
- New route `src/routes/support.delete-account.tsx` redirecting to `/support#delete-account`.
- New `deleteMyAccount` server fn in `src/lib/account.functions.ts`, `.middleware([requireSupabaseAuth])`, using `supabaseAdmin` imported inside the handler: null out `teams_v2.owner_user_id`, delete `league_members` rows, anonymize `chat_messages` author display (keep message rows), delete `profiles` row, then `auth.admin.deleteUser(context.userId)`; client signs out and routes to `/login`.
- Profile gains a destructive confirm dialog gated on typing DELETE.
- Existing demo prefill on `/login?demo=1` stays as-is (already seeds a review account server-side).
- Verification: build + typecheck, then Playwright at 360/402/430px on `/privacy`, `/terms`, `/support`, `/login` logged out, and an authenticated pass on Profile for the delete dialog.
