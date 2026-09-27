# Production hardening pass (App Review safe)

Only the parts of the brief that apply to BB Sports. Skipped as not applicable or already done: native/Median changes, PWA, restyling, new tabs, Big Balls data changes, projection formula changes, demo-league seeding (none exists; any account lands on the chooser or its league already).

## 1. Faster first load
- Splash on the start screen dismisses as soon as sign-in is known, with a hard 3-second cap, then shows the chooser.
- Home screen: only the essentials load first (you, your league, your team, this week's matchup). Chat, news, pulse, rankings, trades and other lower panels wait until they scroll into view or their tab opens.
- Headshots: confirm every player photo loads lazily and falls back to initials on a dark circle when missing (the main avatar already does this; fix any spots that don't use it).
- No spinner stacked on top of the splash.
- Report before/after first-load requests.

## 2. Reviewer path
- "Where do you want to start?" and the walkthrough: both closable in one tap (walkthrough already has Skip; add a close X on both).
- Support, Privacy, Terms linked from Settings in Fantasy and Scores, and from the login screen.

## 3. Legal pages
- /privacy, /terms, /support load signed out on phone.
- Rewrite copy to cover the brief's points: what we collect and why, no selling, no cross-app ad tracking, delete account by emailing support, unofficial and not affiliated with NFL/NBA/MLB/NHL/soccer leagues, chat is user-generated and removable, no real-money gambling, abusive accounts can be suspended.
- Use the existing support email already in the app (cory.rines@outlook.com) on all three pages.

## 4. Honesty and copy
- Quick sweep for fake buttons or "coming soon" on core actions; remove or give honest copy.
- Check top/bottom safe areas on the main screens.
- Remove any "official"/"partner" wording; product name stays BB Sports.

## Technical notes
- `start.tsx`: 3s timeout fallback around `ready`.
- `_league/index.tsx`: move non-matchup queries behind the existing deferred-on-scroll wrapper.
- Legal routes: public, own head() metadata; `SUPPORT_EMAIL` from `app-config`.
- No migrations, no data changes.
