# App Store listing — November 2026 refresh

Source of truth for the text is `src/lib/store-kit.ts` (`STORE_LISTING`); the admin page **Site admin → Content → App Store Kit** (`/admin/store`) shows it with Copy buttons and character counts, and builds the screenshots. This doc is the plan and the checklist.

## What changed and why

The old listing predates Ask the Big Baller, the new start screen, My Day / My Week / Live Picks, BB Points 2.0 / BB Level, the live-scores rebuild for the event sports and the Cards expansion. The first three screenshots and the first two lines of the description are what people see in search, so they now lead with the Big Baller and the start screen.

## Screenshots (in upload order)

Apple requires the 6.9" set (1290 × 2796). The 6.5" set (1242 × 2688) is optional; the kit builds both from the same raw screenshots. The first three show in search results.

| # | Headline | Screen to capture | What should be on it |
|---|----------|-------------------|----------------------|
| 1 | Ask the Big Baller | `/baller` | A finished answer to a real start/sit or trade question with the reasons showing. Deep mode looks fuller. |
| 2 | Every league, one screen | `/start` | Game day: lanes moving, a hero card showing (starter out / trade waiting / last week's result). |
| 3 | Live scores that keep up | `/live` → a live game | Drive tracker / play cards with win chance visible, mid-game. |
| 4 | The Lab | `/lab/trade` | A finished two-sided trade with the Value Grade. Alternative: Breakouts with its hit rate. |
| 5 | Collect real games | `/cards` | Binder or one card up close in a rare finish, tilted so the material catches the light. |
| 6 | Your day, your week | `/today` | Matchups with win odds, BB Level and today's challenges. |
| 7 | Set it and win | `/roster` | Roster or matchup with all starters on one screen and projections. |
| 8 | Level up | `/points` | Level ladder plus today's streak and challenges. |

How to build them (all from the phone):
1. Open each screen in the app, get it looking right, take a normal screenshot.
2. Open `/admin/store`, tap **Add screenshot** on that card, pick it from Photos.
3. Tap **Save** (or **Save all**). Each finished image is saved to Photos at the exact size.
4. App Store Connect → the version → iPhone 6.9" Display → drag them in, in this order. Delete the old set.

Rules of thumb for the raw shots: use your real account (not a test league), make sure no one else's name or chat is on screen, avoid any screen with a player photo problem, and take them on a game day so the numbers are live rather than zeros.

## App preview video (optional, 15–30 s)

Record on the phone (Settings → Control Center → Screen Recording), portrait, 1290 × 2796 after export. One cut per beat, no voiceover needed:
1. Start screen — lanes moving (3 s)
2. Tap the gold orb, type a start/sit question, answer lands with reasons (7 s)
3. Live game page — a play card arriving, win chance moving (5 s)
4. Open a pack — 3D rip, a rare finish reveal (6 s)
5. Trade Calculator — drop two players in, Value Grade (4 s)
6. End on the start screen with the logo (2 s)

Apple trims to 30 s and shows the first frame as the poster; make that frame the start screen.

## Listing text

**Name** (21/30): BB Sports and Fantasy

**Subtitle** (28/30): Fantasy, live scores & cards

**Promotional text** (152/170): New: Ask the Big Baller, a fantasy helper who knows your roster, your scoring and this week's matchup. Plus a new start screen, Live Picks and BB Level.

Promotional text can be changed any time without a new build. Swap it whenever something big ships (next candidates: BB Score v2, set rotation back on).

**Keywords** (≤100): football,basketball,nfl,nba,live scores,trade calculator,start sit,waivers,dynasty,draft,cards

No spaces after commas; "sports" and "fantasy" are left out because the name already indexes them.

**Description**: see `STORE_LISTING.description` (about 3,000 of 4,000 characters). Section order: Big Baller → start screen → live scores → fantasy leagues → the Lab → cards → My Day / My Week / Live Picks → BB Points & BB Level → also in the app → Discord.

**What's New** (release notes): see `STORE_LISTING.whatsNew`. Trim to the version's actual changes when submitting a build that ships fewer of them.

## Review-safety notes

- No betting language anywhere (a test guards the listing text). Live Picks are described as free calls for BB Points, and the description says "No real money, ever."
- Cards use no player photos, so no screenshot shows a likeness problem. Social graphics (which keep ESPN headshots) are not in the screenshot set.
- Don't show the Creator Studio or any admin page in screenshots; Apple reviewers can't reach them.

## Still to do by hand in App Store Connect

- Upload the 8 screenshots (6.9", and 6.5" if you want them).
- Paste subtitle, promotional text, keywords, description and What's New.
- Age rating: no change (no gambling, no real money).
- Category: keep Sports as primary; Entertainment is a reasonable secondary now that cards are a big part of the app.
- After a new Median build: version number, What's New, submit.
