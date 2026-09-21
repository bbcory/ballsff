# Tighten wasted space across the app

I walked the app at iPhone size (393 x 852) signed in as the test account and captured every main screen: home chooser, Scores, My Team, Players, Trades, Live, Predict, Bank, Leagues, Waivers, Profile, Settings. (I can only save the screenshots to a shareable place in build mode — plan mode blocks file writes outside this plan. The findings below name exactly what each shot shows.)

## What I found

**1. The top of every fantasy page eats ~185px before any content**
Two stacked bars: a centered Fantasy / Scores / Predict pill row, then a second row with the shield + the word "FANTASY", the league picker, an online pill, a bell, an avatar and a gear. On a phone the avatar is clipped off the right edge (visible on Scores, Players, Profile, Leagues). That is roughly a quarter of the screen spent on chrome, repeated on every page.

**2. Duplicate identity**
"FANTASY" appears as a pill in row one and again as the big word in row two. The shield logo adds a third.

**3. The eyebrow + giant title + paragraph block**
Trades, Players, Waivers, Profile, Settings each open with a small blue label ("TRADE CENTER", "NFL PLAYER BOARD", "TRANSACTIONS", "ACCOUNT", "YOU"), then a huge title repeating the same word, then an explainer paragraph. On Waivers and Players this pushes the first real control ~300px down.

**4. Live/Scores stacks four control rows**
Sport chips, then Scores/Standings, then Stats/BB Leaders, then a predictions/mini-games strip, then a floating calendar + refresh pair on their own line — before the first game card.

**5. Predict stacks three rows**
World pill row, title + tagline, section chips, then sport chips.

**6. Big empty gaps under short pages**
Scores, Trades, Waivers and My Team end with 600–900px of empty background. Cards are also spaced with large gaps and heavy internal padding (My Team's team card + panel header + stat tiles fill the screen with four numbers).

**7. My Team header row wastes a line**
"Scores updated unknown" and a full-width REFRESH button take a whole row — the same thing we just shrank to an icon on the matchup screen.

**8. Two pages rendered completely blank**
Rankings and History showed nothing at all at phone size. Worth checking whether that is empty data or a real bug.

## What I'll change

- Merge the two header rows into one compact bar: shield + world switcher + league picker on the left, notifications/profile/settings on the right; drop the redundant "FANTASY" wordmark and shrink icon buttons so nothing clips off-screen. Target ~110px instead of ~185px.
- Standardize page headers: one line with the title and, where useful, a short subtitle. Drop the eyebrow labels and move long explainer paragraphs behind a small "What's this?" toggle or into the existing help pages.
- Live: put the Scores/Standings/Stats/BB Leaders choices in one row, and move the calendar + refresh icons onto that row instead of their own line.
- Predict: fold the title/tagline into the section chip row.
- Tighten shared spacing tokens: smaller gaps between cards, less padding inside panels and stat tiles, tighter top padding under the header.
- My Team: replace the "Scores updated / REFRESH" row with the small refresh icon on the panel header, matching the matchup screen.
- Give short pages a compact empty state so the page ends cleanly instead of trailing off.
- Investigate the blank Rankings and History pages and fix or report what's wrong.

## Technical notes

- Header lives in `src/routes/_league/route.tsx` (and the sibling shells `src/components/live/live-shell.tsx`, `src/components/predict/predict-shell.tsx`), which also set `--league-header-height`; those custom properties get updated with the new height so safe areas and scroll regions stay correct.
- `WorldToggle` (`src/components/live/world-toggle.tsx`) gets an inline/compact variant so it can sit in the single bar.
- Page heading changes are presentational only; no data or server logic is touched.
- Verified after the change by re-shooting the same routes at 393 x 852 and comparing.
