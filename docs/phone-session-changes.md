# Changes pushed from the phone session

A second Claude session (from Cory's phone) pushes to `main` while a terminal session may have local work in progress. **Terminal session: before you push, run `git pull --rebase`, read this file, and reconcile anything that overlaps your changes.** Newest first. This file is updated with every push from the phone session.

## 2027-01-01 — Nightly check: 01-01 changes not logged below

- About 209 commits since the last nightly entry (167 of them work, the rest joins into the next-11, next-12 still-live and next-13 videos-smart bundles). Some late Dec 31 work (auto cut under the cap, Sound and Vibration switches, being let go in about three careers in ten) is already in the entry below.
- Daily TikToks (admin, `32855bad`, `736261ca`, `5221f5b9`, `d439bfff`): the daily posts now pick what to make by the views and average seconds watched that Buffer reports for the channel's last 100 sent posts (new `bufferNumbers` in `buffer.server.ts`, read only, nothing new sent out; `post-agent-learn.ts` with its own tests). A video that fails its check gets a stand-in; a slot gives up after three videos it can't write. The two templates that failed to render are mended (power list emptied between cards, long names ran past the bracket boxes, `44c82b45`); the one failed "Post render" run on `2bcfe8d9` was before this, and the three runs since pass.
- Fantasy and the rest, for everyone: long names, club names, section titles and rows of figures show whole instead of being cut (the "Long text" commits); League asks before deleting or buying, and expansion's button no longer says just Cancel (`f9fe0fd1`); the next-11 mends (tags, owner goals, newcomer words, practice squads, basketball controls that scroll on a short screen) are joined for everybody.
- Games (new look): a two-minute drill beside Practice (374) and a last shot for Play Now basketball (387: 12 seconds, down by 1, three tries); drill end cards; fourth-down choices weighed by both coaches instead of a table, and a yard to go is mostly run; a kneel counts against the team's rushing yards; one rule for surnames on shirts and lists; benches react by how big the play was; a first game that waits for the player's thumb; coaching by hand in basketball (your sub, who guards their scorer). Franchises: fairer computer offers (two 1sts at most), trade deadline, lottery night and MVP cards. The Lot and Park: winners gather round the man who decided it at the end.
- Career (admin only): making a player is six screens, not eleven, and a half-made one opens in the new; the walk off after his last home game, through a lit tunnel; basketball's Hall asks more; a portal coach promises a real shot where there is room (378); the next career remembers the last one's number and big night.
- City (site admin / testers): BB Coins for today's three tasks (23 the code can notice), kept only on the phone and spent at Drip Shop and The Shoe Wall by the approved prices; try-on stays free; the words say it is never money or luck. SOLE DOCTOR on Hoops Street (soles and laces in your colours). His own jersey once drafted. Streets put up behind play, with a barrier and a worker where a street isn't standing yet; a start on Hoops Street or the Field goes as on the live City again (next-12).
- Review: no edits to `src/routeTree.gen.ts`, the Supabase client files, `.env` or `supabase/config.toml`; no new migrations or tables; no secrets in code; `node:fs` / `node:os` / `node:path` only in `scripts/` and tests; no auto sign-out; no new kinds of notifications; no betting or cash wording (a test checks the City's words have none); no players matched by name. New hex colors are inside the game and City drawing code (clothes, shoes, shop buttons drawn on the game canvas), the same as the game screens around them; no new hardcoded Tailwind colors. BB Coins stay on the phone and are not BB Points or Cards, so the legal pages weren't changed; worth a look before the City opens to everyone.
- CI on `d439bfff2` (latest main): types, build and all six test groups pass. The type check could not finish on this night's machine (it ran out of memory), so CI's result is used.

## 2026-12-31 — Nightly check: 12-31 changes not logged below

- About 294 commits (roughly 240 of them work, the rest joins into the next-10, next-11 and quick-34 bundles), almost all in Gameday's football and basketball games, Career, Franchises and the City.
- For everyone: failures are shown in plain words in one place (`src/lib/shown-error.ts`, `70c5f0e4e`, `7c65d48dd`, `dd29abc97`), never database text or codes, and a member is never told to ask Lovable or about a missing key; admin pages keep the real words. New Year (`2bc38b136`, `8cb460fcb`): nothing flips at midnight except each sport's own season; the finished racing season only comes back January to March. With no signal, a screen file that won't download no longer reloads the app (`9a062b724`).
- Games (new look): the start of a game is built from the tap on so it costs no loading time (switch `START_SCENE`, on; turned off once in next-10 for a 25 s hang, then fixed); kickoffs by hand against the computer are on (Deep, Squib, Onside); field goals by hand are a slope instead of an edge; kicks run back by hand (rule only, off); blocked kicks for new saves; halftime cards in both sports; a game cut off or half played before an update finishes as it was begun; one Sound and Vibration setting; touchdown dances and replays framed better; beat a Park team and get a piece in its colors (eight per sport). Basketball: a quarter's end is no longer treated as the game's end; SWITCH on defense; computer players play like the men they are.
- Franchises: new franchises in the new look get the new basketball overalls (`nba.v2.json`, behind "ratings"), fair football trades (a star's offer has a 1st or a starter, two 1sts at most), auto cut always leaves a team under the cap, a failed sim leaves the save unwritten.
- Career: being let go now happens in about three careers in ten (was 38 of 40); late years from about 34; winning the job in one season is on for new football careers; harder defense on; school offer tiles (seats, TV games, last record, drafted); the rival game in basketball; a six-screen way to make a player, off behind `bb-short-make`.
- City (site admin / testers): faster first picture and signposts, rain evenings off again (cost too much per frame), walk-out fixes, friends told why a friend left.
- Review: no edits to `src/routeTree.gen.ts`, the Supabase client files, `.env` or `supabase/config.toml`; no new migrations or tables; no secrets in code; `node:fs` only in scripts and tests; no auto sign-out; no new notifications; no betting wording ("odds" only as game chances); no players matched by name (only made-up high school team names compared). One new `border-white/15` in `two-choice.tsx`, the same style as the game screens around it.
- CI on `0ee98b562` (latest main): types, build and all six test groups pass. The tests and type check could not finish on this night's machine (it ran out of memory), so CI's result is used.

## 2026-12-30 — Nightly check: 12-30 changes not logged below

- About 437 commits (roughly 260 of them work, the rest joins into the next-8 and quick-2 bundles), almost all in Career, Gameday's football and basketball games, and the City.
- Fantasy, for everyone (`120cdcb5`): the Lab opens faster. Its usage facts come packed in two halves asked for at the same time (`getLabIntel` + new `getLabIntelExtra`, both signed-in only); Rankings no longer downloads the 4 MB signed-out snapshot just to learn the week; the player pool checks league membership and reads the settings side by side, and only reads the season pool when this week's copy has to be made. Waivers: a waiver time that has already passed is never shown, and the Players list refreshes itself when waivers clear. The new `["lab","intel-extra"]` facts are saved on the device like the other Lab boards.
- Career football: school offers are on (153): the colleges board marks offers in the school's color with words instead of numbers, says where he'd stand on each depth chart and warns before signing with a school where he'd sit; offer counts depend on stars, year, position and season; pulled offers stay pulled; skipping ahead in high school sims the games left. The 149 mends are on (Cory's yes): playoff draws after his last result, no tied simmed games, teammates who moved on aren't carried over, college teammates come back. Passing is harder at each level. Every kick since his last down is shown. Sixty more ride messages and 26 fillers so no season goes quiet.
- Career basketball: school rules (five fouls, four-minute high school overtime), real-looking school schedules, champions and injuries; simmed nights booked as shown.
- Games (new look): FIRE, JUKE, line buttons and takeovers get second lines and help; one help line on loading screens; round helmets were added then held back from next-8; sidelines and coaches react to big plays; near crowds drawn as people. The "arcade ear" change was undone (`cc44cb62`).
- City (site admin / testers, switches off): friends can be invited from the friends list (up to four) with a notification sent through `notify()` (new `src/lib/city/friends-invite.functions.ts`, signed-in, site admin only while the switch is off, blocked users skipped); pairs at the Cage and the Lot; rain evenings off until fixed, fog stays.
- Review: no edits to `src/routeTree.gen.ts`, the Supabase client files, `.env` or `supabase/config.toml`; no new migrations or tables; no secrets in code; `node:fs` only in scripts and tests; no auto sign-out; no betting wording (one barber joke, "looks like you lost a bet", in Career's story text); no players matched by name (only made-up high school team names compared). One `border-white/15` in `prefs.tsx` was already there before today.
- Type check passes on `e33659c8`. Tests: 7,232 pass, 25 fail in 12 files. The known ones: `same.test.ts` (8, fix on `nightly-fix/2026-12-25`) and `flow.test.ts` (1, now 3.27 vs its 3.2 limit). The other 16 only ran past their 5-second limit on this slow machine; all 65 tests in those 10 files pass when run with more time.

## 2026-12-29 — Nightly check: 12-29 changes not logged below

- About 284 commits (roughly 250 of them work, the rest joins), almost all in Gameday's franchises, Career, Park and the City.
- Fantasy and the rest of the app, for everyone: what somebody has typed but not sent stays on that device, in chat (per chat), Feedback and Log a game, until it is sent or they sign out (`14f7d4a5`). The long screens (league settings, power rankings, rank boards, trades, new league, mock draft) ask before leaving with unsaved work (`c61286bd`). The error screen shows properly after a crash instead of "No QueryClient set" (`faa5f5bb`). A game opened from its own link in Log a game keeps its own words (`72a6ab22`).
- Career admin (site admin only, `13bfbd87`, review fixes `44e5e69b`): a new Site Admin page, `/admin/builds`, to see anyone's career builds, give or take ratings, points, badges, gear and moves, and undo. Two new tables, `career_builds` and `career_admin_actions` (`drizzle/migrations/0303_career_admin.sql`, in the journal, RLS on, people read only their own rows, the server writes after its admin check). Lovable ran it (`0304`, `5f1fedd9`). Privacy and terms updated.
- Franchises (Rebuild): all four sports in the arcade "Poster" look with one shared set of color names, dark to start, Light cards in Appearance; best ratings stay gold in every accent. Hard contract and rules words get a quiet "?" with plainer words first (off in Settings). Free agents searchable by name in all four. Football: formations on the field, 4-3 / 3-4 / dime fronts and I-form and two-tight-end plays against the computer, "Ask before a Franchise or Transition tag", draft and offseason no longer recount the whole league. Basketball: free agency stops when someone signs your restricted free agent; a reload goes on where the game was.
- Walkthrough: a pointer that rings the real button and waits; a first week for each franchise sport and Career's five steps instead of the tab cards.
- Back swipe: lets go past about half the screen, presses the screen's own back arrow, asks before leaving something half made (builder, card listing, trade block).
- Career: big men in basketball (post up, back down, hook, spin, drop step, box out, screens, roll and pop); football's slow steps run in a worker so the page stays alive; games cut off by a reload go on where they were (written down every 40 seconds); a late step never writes over a career that moved on; football contract and offer fixes, ties shown as T.
- Park and City: TWO ON TWO's thinking corner is on (Cory: yes); new football sounds from Cory's recordings; the Shore's sea sound; City walking fixes for odd finger numbers and speech bubbles; no white cloud round heads on Apple chips (`398b29de`).
- Review: `src/routeTree.gen.ts` got 21 lines added by hand in `13bfbd87` for the new `/admin/builds` page (the same lines the route generator writes, and the type check passes, so low risk; next time let the build add them). `src/integrations/supabase/types.ts` was changed by Lovable's own bot, as it should be. No `.env` edits, no migrations in `supabase/migrations`, no secrets in code, no Node-only code in the app (`node:fs` only in tests), no auto sign-out, no new kinds of notifications, no betting wording, no players matched by name. One dark overlay in the walkthrough uses `bg-black/65`, the same as about 30 others already in the app.
- Type check passes on `398b29de`. Tests: 6,851 pass, 18 fail in 7 files. The known ones from before: `same.test.ts` (8, fix on `nightly-fix/2026-12-25`), `flow.test.ts` (1, now 3.27 vs its 3.2 limit). The other 9 (`run-on`, `cover-one`, `cover-qb`, `court`, career `practice`) ran past their 5-second limit on this slow machine; the new ones pass when run alone with more time.

## 2026-12-28 — Nightly check: 12-28 changes not logged below

- Already logged below: the TikTok glitch fixes (no black gaps or gray flashes, a check that stops a bad video, `fb3fedc3`) and the `.g-sweep` streak on game result cards.
- About 1,050 commits (roughly 760 of them work, the rest joins), almost all in Gameday's City, Park, the arcade games and Career.
- Fantasy, for everyone: fantasy screens (team week, scoreboard, matchup, My Team) send their database lookups together instead of one after another, and a new-week job makes each league's screens ahead of time while no game is on, so the first open on Tuesday doesn't wait 16 to 20 seconds (`e5f4be94`). Two database indexes added (`drizzle/migrations/0302_speed_indexes.sql`, in the journal; indexes only, no new tables).
- Speed switches are on for everyone by default (`af94c5ae`, Cory's call); any one can still be set back to admin-only or off in Site Admin without a new build.
- ESPN-linked league (`c363e03a`): the ten-minute sync now copies ESPN's scoring rules, playoff field, seeds, every matchup and past weeks' scores. Fixes position scoring: every catch had been paid the tight end's bonus, which also set the playoff seeds wrong. Optional "FG 60+" scoring rule added.
- "Try the new version" (`d0402ff5`): people on the Gameday tester list can now turn on the new look on their own device (off until they do), from Gameday, You, or league settings. With it on, a tester also gets Career, which was site-admin only until now. Taken off the list, it turns itself off.
- City (site admin and testers with the new version): a lot of building and art (streets, shops, people, faces, sun, shadows, night), rooms that give back graphics memory on the way out (about 45 MB less per visit), a skateboard behind a switch, story scenes shown in the town's speech bubbles.
- Career: many story and dialogue rewrites in both sports ("talks like people"), chapters 4 to 7 of the league story, the 60-to-95 builder, "Decide for me" / "Sign for me", a drawn opening before a new career.
- Park and friends' games: football and two-on-two with a friend survive a dropped line (the game that made it keeps the result), Play again in one tap; online basketball smoother on the far phone in friends' games only, ranked unchanged. The Lot by day and night, court lighting.
- Review: no edits to `.env`, `src/routeTree.gen.ts` or the protected Supabase client files. No migrations in `supabase/migrations`. No secrets in code, no Node-only code in the app (`node:fs` only in tests), no auto sign-out, no new kinds of notifications (the tester welcome still goes through `notify()`), no hardcoded colors in screens, no betting wording shown to users, no players matched by name.
- Type check passes (latest `main`). Tests on the code as of `e9c39228`: 6,552 pass, 20 fail in 10 files. 11 are the known ones from before: `same.test.ts` (8, fix on `nightly-fix/2026-12-25`), `flow.test.ts` (1, 3.27 vs its 3.2 limit), `cover-one.test.ts` and `run-on.test.ts`. The rest ran past their time limit on this slow machine and pass when run alone. The ~220 commits pushed later that night were type checked, and their fantasy and ESPN tests pass. The full test run was not repeated for them.

## 2026-12-27 — Nightly check: 12-27 changes not logged below

- About 640 commits (roughly 360 of them work, the rest joins), batches 20 to 41, almost all in Gameday's Park, the arcade games and Career. Same as before: Park and the arcade look open only for the site admin, Career is admin only, and many new modes sit behind their own switches.
- Fantasy: Trade HQ opens at once from saved player values, refreshed just after the reply, instead of rebuilding first (`0906d047`). Lineup editing is instant: a quick move panel, saves never wait (`47268120`). Saved fantasy screens now start their rebuild just after the answer goes out, not beside it, so the answer isn't slowed.
- Park football: TWO ON TWO grew a lot. You can be the quarterback (`845fce69`, switched on `9178b59f`), catch with a passer who reads who's open, or cover (on); harder pairs walk in with each touchdown in a row. Football with a friend and ONE ON ONE at the Cage against a friend are on for the arcade look (`95d7b4c5`, `3b8caf48`). Catching rules rewritten (in time and in reach is a catch; the corner wins only when clearly in front). A beat after a big play, a crowd that keeps its distance after a tackle, and a gear menu with sound, two volume sliders, camera and Leave (`0a31aa9e`). Several extras (celebration pick, this week's team, Cage TWO ON TWO, the passer's buttons) are behind switches that are off.
- Park and the City: the town screen is switched on behind the arcade look (`6d70075d`, `a72f1f2d`); park teams remember him; the Shore after dark; his own place at Number 14.
- Career (admin only): a ride to the game and his seat before it, story scenes with everyone drawn in 3D and in their own clothes, the end of a game is shown (winners celebrate, losers walk off) in both sports, basketball stops cleanly after his stretch, the pros' draft card names his school, a crash on opening a career fixed (`c05eb38c`).
- Sound: real recordings for both games from CC0 takes, a quiet background per place, "Game" and "Background" volume sliders, sounds stripped back to the ones everybody knows; iPhone sound comes back after a call or the app closing (`0e149281`).
- Safari memory fixes: games in a row reuse one drawing surface instead of piling up (`711e1829`, `616ac503`, `a34132c6`).
- Phone report for the site admin (3D screens and games with a friend), kept on that phone only and copied by hand; nothing is sent anywhere (`b57a022a`, `a4b7da68`).
- Set aside for Cory to decide: ranked football waiting up to a minute for a field still loading before the first down (`8f507ba5`).
- Review: no edits to `.env`, `src/routeTree.gen.ts` or the protected Supabase client files. No migrations, no new tables. No secrets in code, no Node-only code in the app (`node:fs` only in tests), no auto sign-out, no new notifications, no hardcoded colors in screens, no betting wording shown to users ("fish-bet" is an internal tag on a story line about buying fish). Name comparisons are only between made-up game players.
- Type check passes. Tests: 6,080 pass, 13 fail in 4 files, and all 13 failed the same way on the code from before today, so nothing new broke. `same.test.ts` (8) is the known one from 12-25 (fix on `nightly-fix/2026-12-25`); `flow.test.ts` (1) is a basketball "how often play stops" number just over its limit (3.27 vs 3.2); `run-on.test.ts` (3) and `cover-one.test.ts` (1) run past the 5-second test limit on a slow computer. GitHub's CI is manual-only since Dec 18 and wasn't run on today's code.

## 2026-12-26 — Nightly check: 12-26 changes not logged below

- Already logged further down: App Spotlight's 17 features and the promo videos' private account (`17865f5`, `632e74e`, `bfca5eb`; it earns no BB Points and its pack rolls are never saved), Post Agent's TikTok template rotation (`713b5d8`), rookie landing spots no longer comparing a rookie to himself.
- About 1,160 commits (the rest of the ~1,890 are joins), in 18 batches, almost all in Gameday's Park, the arcade games and Career. Same as before: Park opens only for the site admin with the arcade look on, and Career is admin only.
- Park football at the Lot: catch practice (jump, dive, a real ball), ONE ON ONE (receiver against corner; touchdowns, cheers, Today's man and the gold gloves at 22 points switched on), and TWO ON TWO with a real quarterback and two receivers (`a1a1d49c`); you pick which of four quarterbacks throws to you, and they throw in different ways (`7535da07`). TWO ON TWO with a friend on two phones sits behind its own switch, off (`7a2e72b0`, `e11bd113`).
- Park basketball: the Cage's ONE ON ONE (24 men, each with his own habits; first to 7, NEXT BASKET WINS), Cory's court rules for the shot bar (gold is in, a hand in the face shrinks it, a check after every score, `d5922bd7`), lobs off the glass, rebounds, blocks, loose balls; the Old Gym five on five; Park on phones with a notch and small phones.
- Arcade football and basketball: many new moves and tackles (jukes, spins, hurdles, stiff arms after the catch), better cameras, game sounds rounds 1 and 2 (arcade only), the closet with room for more clothes, faces and looks for the Lot's men.
- Career (admin only): one lesson a game in football, his own guys and a rival, basketball takeovers two or three times a game, the builder in plainer words.
- A GitHub check for the arcade work (`.github/workflows/arcade-check.yml`), and test pages/scripts/data under `scripts/` and `public/`.
- Review: no edits to `.env`, `src/routeTree.gen.ts` or the protected Supabase client files. No migrations, no new tables. No secrets in code, no Node-only code in the app (`node:fs` only in tests and one dev script), no auto sign-out, no new notifications, no betting wording. Name comparisons are only between made-up game players, not real ones. The promo account's sign-in only accepts GitHub's signed token for the Post render job, never the shared job token. One fixed `bg-white` knob on a switch in the Park closet (`751d2848`); the app's own switch uses `bg-background`.
- Tests, type check and build pass on GitHub for the latest commit (`c62b4498`).

## 2026-12-25 — Nightly check: 12-25 changes not logged below

- About 790 commits (roughly 470 of them work, the rest joins), almost all in Gameday and Career, all site admin only or behind switches that are off.
- Arcade look (`4a402373`): a new look for the games, turned on only by a switch in Site Admin (never a link). Arcade basketball: its own rules behind an option that is off (`2ed885b9`), a new arena, swipes and buttons, wind-ups you can read, takeovers, dunks/lay-ups/landings, flow play, person-against-person timing. Arcade football: rules as an option that is off, many new moves (runs, stances, tackles, catches, celebrations), gear, hair, tattoos, team-colored sidelines; a tap before the snap always snaps (`52fb0e1e`).
- Park (`554d6056` and on): three-on-three at one basket against eight computer teams, three courts (the Cage, the Shore, the Old Gym), a check at the top after every basket, street clothes, play with friends on up to six phones. Opens inside Gameday for the site admin with the arcade look on.
- Career (admin only): the open player builder in the app from New career (`cf1adbb8`), takeovers, a box score for every football game and every teammate's stats (`a474d08f`), more realistic college/pro football teams and depth charts (`4d4560a7`), basketball bench, minutes and whistles.
- Online basketball: a match picked up after the host's app was closed goes on past the next horn (`c8781ffa`).
- Fantasy (`f60550fd`): commissioner lineup edits work past the locks and save at once; My Team stops piling up preloads; three heavy background jobs lightened (the quiet history rewrite now runs after the reply).
- Test pages, scripts and data files for the games (`scripts/athlete`, `scripts/referee`, `public/rebuild-data`).
- Review: no edits to `.env`, `src/routeTree.gen.ts` or the protected Supabase client files. No migrations, no new tables. No secrets, no Node-only code in the app (`node:fs` only in tests and scripts), no auto sign-out, no name matching, no new notifications. One fixed `border-white` ring on the arcade football pad, matching the game screens. "They gamble" in a Park team's scouting line means taking chances on defense, not money.
- Type check passes. Tests: 9 failures in 2 files on main (also failing in CI on the branches). `same.test.ts` (8): its "arcade off" fingerprints never matched, even on the code from before the option existed, so the old basketball game is unchanged; the numbers were wrong. `open.test.ts` (1–2): builder tests time out; "Spend for me" takes up to about 0.7 s per tap on a fast computer, so it may feel slow on a phone. Test-only fix on branch `nightly-fix/2026-12-25`.

## 2026-12-24 — Nightly check: 12-24 changes not logged below

- Already logged below: the basketball New picture (test) (`089a7c1`).
- Cards 4 for the site admin (`61a5d0a`, `5f54f38`, `5f32e19`, merged in PR #2): sculpted, rendered cards, foil packs, boxes, a new opening stage and a proper burst; the tear's glow clears before the cards slide by. Site admin only; regular Player Cards unchanged.
- New players in the games (about 25 commits, `b2c1af2` … `d9b8836`): modelled bodies with body types, fingers and gear for football and basketball; football stances, snap, pocket, throws, handoffs, blocks, rush moves, catches/drops, tackles, get-ups, celebrations and kicks; basketball shooting forms, dribble moves, lay-up steps and real movement between plays; men walk back to the huddle after a play; graphics memory released with each man. Basketball online: a dribble move no longer sets a man on fire on the other phone (`5e49ba9`).
- Football look (`acdba22`): real field surfaces, soft shadows, glow and color finish, with an automatic step-down on slow phones.
- Career (admin only, `5d1008b`, `166a59b`, `5288dda`, `7d3ae72`, `f8f7515`, `4ef930e`, `d265364`): skill and body pies decide abilities, badge points and moves; height changes keep weight and reach in proportion; basketball shots scale with the level; football receivers run their own routes and the ball comes when called; the builder now starts at minimums and you spend the points, with a new attribute board.
- iPhone back swipe is blocked inside game screens (`f8f7515`, `lockEdges` in `sideways.tsx`), so a thumb at the left edge no longer leaves the game. Games only.
- Prospect boards refreshed by the scheduled job (`0836c43`).
- Review: no edits to `.env`, `src/routeTree.gen.ts` or the protected Supabase client files. No migrations, no new tables, no server or route changes. No secrets, no Node-only code in the app (`node:fs` only in tests and dev scripts), no auto sign-out, no name matching, no new notifications, no betting wording. One more fixed `bg-white text-black` button in the admin-only cards look lab, matching that screen.
- Tests (469 files, 4,006 tests) and the type check pass.

## 2026-12-23 — Nightly check: 12-23 changes not logged below

- Already logged below: basketball rounds 2–4, the new basketball players behind a switch and their second and third passes.
- Gameday is the section's name (`96062f9`): tabs Home, Rebuild, Career (site admin only), Play Now, You. Rebuild and Gameday menus share one tab bar, swipe home, and screens fit the phone (`2567751`).
- Career mode, admin only while it's built (about 60 commits, `ce1dd3a` … `adea6c4`): shared foundation and contract (`docs/career/`), football and basketball engines (builders for every position, badges, animation sets, play a game as one player, Full game and Moments), worlds set in the real 2026–27 season (high school, college, draft, pro career, aging and growth checked over thousands of simulated careers, Hall of Fame vote), about 380 story scenes, drills and combine mini-games, contracts, gear, eleven face sliders, and skill/body pies in place of the point-buy builder. Saves stay on the phone. BB Points for seven career "firsts" (`938f58d`, 15–100 points each, once per account and sport) — only the site admin is paid for now; when Career opens to everyone these can't be checked by the server, and the Terms/Privacy pages should be looked at then.
- Players rebuilt from scratch for football and basketball (`9ac7ff0`, `b7e4344`, `50280d8`): modelled athletes in real clothes, motion-captured movement, real dribbling and eight moves; handoff notes in `docs/players-overhaul.md` (`29b82b9`).
- Jump In football (`79cfa2b`, `a05d713`): free aim, throws go to the man you point at, catches you can see. Basketball stick follows the screen when the camera swings ends; defense no longer steers for you (`a066f5a`, `37e708b`).
- Rebuild basketball: a hard-capped computer team fills its 14th roster spot for opening night (`9740efb`).
- Post Agent (Lovable, `478ea41`): posts written 12 hours ahead, retries for missed posts, admin alert through `notify()` when a post isn't made in time, new daily app-spotlight video.
- Lovable recorded migrations 0296–0300 as applied (`af518cd`, migration 0301 is a note only, journal and snapshot added) and refreshed the generated database types — the generator's own output.
- Review: no edits to `.env`, `src/routeTree.gen.ts` or the protected Supabase client files (types.ts refresh was Lovable's). No new tables. No secrets, no Node-only code in the app (`node:fs` only in tests and dev scripts), no auto sign-out, no name matching, notifications use `notify()`. One fixed `border-white/15` in the Career football game overlay. A few fictional fan posts and teammate lines use the slang "bet" — not about money.
- Tests (461 files, 3,927 tests) and the type check pass.

## 2026-12-22 — Nightly check: 12-22 changes not logged below

- Already logged below: GOAT Ladder new-formula fixes and its site-admin switch (`fb8a4ab`, `6725fcb`), and the basketball gameplay pass (`8979197`).
- BB Points rebuilt (`d04d2af`, `8202b85`): 100 levels in 13 tiers, weekly quests, milestones, streak savers (hold up to 5) and a weekly board. Migration 0300 adds a `streak_savers` column and two server-only functions (no new table); quests and milestones can only pay once each. Privacy and Terms pages updated, dates bumped in `app-config.ts`.
- Gameday (`500cb74`, `0c0b2b8`, `b453dcb`, `6262767`, `3615eca`, `8fe639f`): play the games yourself, online and ranked with monthly seasons — matchmaking, matches, results, rank badges. New tables in migration 0299 (`gameday_matches`, `gameday_ranks`, `gameday_seasons`, `gameday_results`). Rebuild takes the Games spot in the main tabs and the daily games move to Levels, where the launch switch is on. One black-and-gold look for Rebuild and Gameday with real helmets, balls and pucks.
- NBA Gameday (`28ec4bb` … `1f969c3`, about 20 commits): practice court, five-on-five, defense you play, rebounds/fouls/free throws, a whole game, online rooms and ladder (migration 0298, `hoop_matches` / `hoop_ladder`), a 3D arena with skinned players, glossy floor, crowd and camera work, and a first balance pass.
- Jump In (football, about 30 commits from `52e8c49` to `edcb945`): a 3D field and full stadium, played sideways, timed catch ring, kicks and punts on the field, onside kicks by hand, hit stick and strip, route-break battles against man coverage, difficulty levels, suggested plays with reasons and real audibles, broadcast-style visuals, and Leave game now works.
- Rebuild NBA (`3a1afb7` … `13b8599`): the whole franchise mode — engine, season and playoffs, office screens, trades/free agency/draft, game nights, league votes, expansion, past eras, and leagues with friends (migration 0297, `rebuild_leagues`, seats, trades). Friends-league alerts go through `notify()`.
- Rebuild NHL (`61d5f94` … `e798f37`): starting league from real data, shift engine, cap, contracts, waivers, trades, draft and lottery, offer sheets, arbitration, people/coaches/owner/awards and every screen, plus tuning and wrapping fixes.
- Rebuild MLB (`c035f5b` … `515a848`): starting league from real data, plate-appearance engine, 162-game season and October, money/trade/free-agent rules, the winter and July draft, and all screens.
- Rebuild football (`e095336`, `bda2d8f`, `661347f`, `97164d6`, `1778452`, `6a8b7a1`, `ec5cecc`, `bc28f7b`): one answer for the league year (`phase.ts`), a shared visual system, team HQ home, team/roster/cap/trade screens, offseason steps and draft room, broadcast-style game screens, development traits. Rebuild became its own app area with a front page for four sports, each loading on its own.
- Live and Scores (`dabf200`, `272eb78`, `9cd6182`, `513b62b`): Top moments cards drop formation notes; the game flow reads every play's score (Pacers-Lakers had shown a fake 74-22 run); Scores opens on today's games with your fantasy players or favorite teams, also listed on My Day; one switch for favorite-team alerts (start, scores, close late, final) in every sport, through `notify()`.
- Review: migrations 0297–0300 are in `drizzle/migrations` with journal and snapshot entries; all 9 new tables have RLS, policies and grants. No edits to `.env`, the protected Supabase client files or `src/routeTree.gen.ts`. No secrets, no Node-only code in the app, no auto sign-out, players matched by ID, new notifications use `notify()`. About a dozen lines in the 3D game screens use fixed white/black (text over team colors and the game picture), matching the game screens already there. One Rebuild NBA story event is titled "Betting on himself" (a player in his contract year) — not about real money, but it is betting wording; worth renaming.
- Tests (432 files, 3,699 tests) and the type check pass.

## 2026-12-21 — Nightly check: 12-21 changes not logged below

- Live scores (`ada3600`, `430c320`, `5f8272c`, `a70e3b7`, `c7ae779`): a watched live slate refreshes about every 4 s (was 8); standings back in real standings order (ESPN stopped sorting groups); a live game never steps back to an older copy of the feed; canceled/postponed games say so instead of "Final 0-0"; losing side of a final is dimmer; the date strip shows the month where a new month starts; a game-page "run" needs at least two scores; BB Scores list shows the top 12 with Show all.
- League History 2.0 (`f27c248`, `218e621`, `a9c46fa`, `9635b2d`): new front page, season pages (bracket, standings, weeks, recap), manager timelines and a home tile; consolation games no longer count as title games; seeds read from the bracket itself for ESPN imports; the saved copy shows at once and rebuilds after.
- Fantasy screens speed (`8865057`, `6ed9fba`, `eb05b0f`, `cc78f16`, `d080d9b`, `cbd9e7d`): answer with the saved copy at once while a rebuild runs behind, re-ask every 3 s (was 1.2 s); a tapped refresh keeps spinning until newer numbers arrive on My Team and the matchup screen.
- Lineup alerts and auto-sub (`300524a`, `f7c0879`, `dc955ba`, `cac0f8a`, `770ac01`): reuse recent team copies; a second player ruled out later in the week gets its own alert; no "fix your lineup" push to teams with no playoff game, and no "bench" advice for a player whose game is already locked; basketball minutes alerts can no longer go out twice on weekend evenings. Alerts still go through `notify()`.
- Playoffs and game locks (`15c33e6`, `db79c4e`, `767f3bd`): once a playoff week's games start, its pairings stand; pickups and trades treat a game as started when the live feed says so; next week's NFL kickoff times refresh hourly (four Week 16 games still had a placeholder time).
- Christmas-week schedule (`93d8c9e`, `9210d7c`): the busy window and the matchup win chart now know Christmas, Thanksgiving, Black Friday and the late-season Saturday games.
- Background jobs (`2bf7c93`, `bb5410f`, `bfa29fa`, `51f4a61`, `622c2cc`): projection accuracy grades every finished week again (stuck since Week 7 by a 20,000-row reader limit), then only new weeks plus the newest three; defense grades built through the latest finished week; win chart sweep skips leagues already read; MLB rostered % paused Nov–Feb (ESPN's offseason file ran the worker out of memory).
- Rebuild / Jump In (`463dd51`, `caedfd2`, `3ff413c`, `5d08137`, `4b8cf5d`, `c715e5f`, `b150a39`, `d2a7f17`, `b85e406`, `0b23dc0`, `4448fd6`, `cd685be`, `a6927f7`): a site-admin-only launch switch (`rebuild-flag.*`, saved in `site_settings`, checked with `has_role`) and launch pop-up that never interrupts a game; a real final screen for online matches; first-play tips on phones; reduce-motion support; Week 18 sim buttons relabeled; record vs the computer on the matchup screen; a one-command data refresh script; launch line in What's New held back until the switch is on.
- Games (`19e32e2`, `afa83f7`, `eec5aff`, `376709c`): an "I'm stuck" button in Grid, Mystery Player and Career Path; the day streak only shows while alive; tile names fit; signing in from a game brings you back there.
- Sign-in return (`784464e`): every Sign in button and link brings you back to the screen you were on.
- Sound (`03bdbf7`): a phone refusing to start audio no longer throws; Games sounds wake up on iPhone.
- Prospect boards refreshed by the bot (`50a4cda`).
- Review: no migrations or new tables, no edits to `.env`, the protected Supabase client files or `src/routeTree.gen.ts`. No secrets, Node-only code (`node:fs`) only in tests, no auto sign-out or betting wording, players matched by ID. A few new Rebuild/Games screens use fixed colors (white text on team-color chips, a dark photo overlay, the yellow "First down" marker), matching the game screens already there; not app-wide colors.
- Tests (414 files, 3,460 tests) and the type check pass.

## 2026-12-20 — Nightly check: 12-20 changes not logged below

- Type check fix (`1a4a8a1`): the one-line type check failure from 12-19 (`projection.server.ts`) is fixed on `main`, so branch `nightly-fix/2026-12-19` is no longer needed.
- Post Agent timing (`700f63a`): posts are written 6 hours ahead (was 26) and handed to Buffer 2.5 hours ahead (was 20). Each player is checked by whether his game is over, on or still to come when the post goes out (`post-agent-timing.ts`, tested), so nothing says "this week" about a game already played. Monday recaps cover the weekend just played, Intel Report has a weekend version, and the informative formats don't repeat a player within a week. Players are checked for new injuries once more before a post leaves. Sunday's afternoon TikTok moved to 12:10 PM ET. The GitHub render job is scheduled every 20 minutes.
- Video sound (`ea0fbff`, `31ca0c0`): every video gets its own background beat (8 styles) and all videos finish at about the same loudness (-14 LUFS). A manual "Video sample" GitHub job (`5ddbaee`) renders one test video and reports its loudness; it posts nothing.
- Video readability (`89d0476`, `66fcd30`): text stays up long enough to read in Start/Sit, Blind Rank, the bracket and Game Day; small labels are bigger.
- Injury news (`8c3a750`): "airs it out against" no longer reads as Out, and a game status that names a game already played (a re-dated old story) is skipped.
- Review: no migrations or new tables, no edits to `.env`, the protected Supabase client files or `src/routeTree.gen.ts`. No secrets, no Node-only code in the app, and no hardcoded app colors, new notifications, auto sign-out or betting wording. Players matched by ID in the new code.
- Tests (406 files, 3,351 tests) and the type check pass.

## 2026-12-19 — Nightly check: 12-19 changes not logged below

- Injury news (`f11563b`, `8facfb0`): each player's status is read only from the part of a headline about him. Fixes Jahmyr Gibbs "back" read as Out, Quinn Ewers "to start" read as Out (it was Trevor Lawrence who was out), and the Panthers defense tagged from a Bengals story. Title Case headlines and name lists are handled, and names like "Deebo Samuel Sr." no longer split a sentence.
- Projections (`69bdd00`): the routes layer only moves a player the same way his route share moved (fewer routes never lifts him). Everything added on top of the market-based number can move a market-anchored player at most 10% either way (Tee Higgins had been projected over Ja'Marr Chase). Real injury handoffs still apply after.
- Birthday Picks (`f6222bd`): every day gets a real player; uses FLEX (RB, WR or TE) when one position can't fill the month. No more "Waiver wire" days.
- Review: no migrations or new tables, no edits to `.env`, the protected Supabase client files or `src/routeTree.gen.ts`. No secrets, no Node-only code in the app, no colors, notifications, auto sign-out or betting wording changed.
- Tests (403 files) pass. The type check FAILS on `69bdd00` (`src/lib/projection.server.ts` line 1393 reads `c.market` instead of `c["market"]`). Not a behavior bug; the one-line fix is on branch `nightly-fix/2026-12-19` (`e411206`).

## 2026-12-18 — Nightly check: 12-18 changes not logged below

- Matchup speed (`7e3509a`): a save that changes nothing but a timestamp no longer counts as a league change, so saved matchups aren't thrown away (migration 0296 replaces `bump_league_data_version`; no new table). Screens never wait more than 2 seconds on a rebuild, finished weeks are cached, lighter preloads. Playoff lineups get a loading state, and league home shows this round's bracket.
- Admin waiver claims page (`e19c985`): every pending claim and recent result across leagues, site admin only (`admin-claims.*`, checked with `has_role`). The trade builder locks to teams that are allowed to trade after the deadline.
- Post Agent (`580e87b`, `93108bf`, `ba6f8fb`, `1cb52ca`): Blind Rank and Random Week Bracket take position, season, week and episode from the data (a test fails any template that hard-codes them); Big Moment posts only for NFL, NBA, NHL and MLB; labels only use finished weeks, Stat Shock uses real hot streaks, Birthday Picks the true best/worst; two informative TikToks a day (Game Day Breakdown, Intel Report, Start/Sit, Waiver Wire) that re-check everyone named is still playing before posting.
- GitHub (`2e4e453`): CI, phone screens and the bundle report now run only when started by hand from the Actions tab, so free minutes go to post rendering. Tests no longer run on every push automatically (this nightly check still runs them). Earlier today some GitHub jobs didn't start because of a GitHub billing/spending-limit message; Post render runs since then have succeeded.
- Review: migration 0296 is in `drizzle/migrations` with journal and snapshot entries; no new tables. No edits to `.env`, the protected Supabase client files or `src/routeTree.gen.ts`. Players matched by ID. No secrets in code, no Node-only code in the app, semantic colors only, no new notifications, no auto sign-out or betting wording.
- Tests (403 files, 3,284 tests) and the type check pass.

## 2026-12-17 — Nightly check: 12-17 changes not logged below

- Post render sign-in (`9c9fe2e`): the GitHub render job no longer needs stored HQ secrets. It signs in with GitHub's own signed token, and the app (`github-oidc.ts`, `github-oidc.server.ts`) accepts it only from `post-render.yml` on `main` in this repo (checked by repo and owner ID, signature checked against GitHub's keys). The job token still works if it's ever added. Upload links now overwrite (`e259b6b`), so a post that was reset and rewritten can reuse its file name.
- Post Agent fantasy sense (`1421b07`, `ea2ded4`, `2681604`, `e9071c1`): posts only use healthy players who played in the last two weeks; breakouts, buy-lows and sell-highs must make sense by recent points; lists and trades need startable players; sit lists never name every-week starters; Stat by Stat's "same PPG" uses the printed numbers; rank wording says "on the season", not "this week"; the college round says "went to the same college" (`post-agent-sense.ts`, tested).
- Post Agent admin (`66bbcac`): each post on `/admin/posts` shows what the video format does and which players are in it before the video is made.
- Prospect boards refreshed by the bot (`b432929`).
- Review: no migrations or new tables, no edits to `.env`, the protected Supabase client files or `src/routeTree.gen.ts`. Players matched by ID. No secrets in code, no Node-only code in the app, semantic colors only, no notifications sent, no auto sign-out or betting wording.
- Tests (401 files, 3,251 tests) and the type check pass. GitHub CI passed on `e9071c1`; Post render runs since have succeeded.

## 2026-12-16 — Nightly check: 12-16 changes not logged below

- Post Agent (`9186f78`, `f708baf`, `b64c642`, `1283c71`, `32dab4e`, `aef58eb`, `ac90ca9`, `fc1fbd1`, `56f9903`, `092b289`, `ca47e62`, `3c0ebb5`, `f35f264`): replaces the approve-every-post content calendar. Plans 4 X images and 3 TikTok videos a day from the public Lab data, writes captions (Claude, or a no-AI backup writer when Claude can't), checks every number against the data, renders on a GitHub job every 3 hours and hands posts to Buffer at their time. Switch on `/admin/posts` (off by default). Media stays in the private `social-posts` bucket; Buffer gets a signed link. Captions never give away a video's ending. Big Moment X posts and Guess the Player / Perfect Season videos. The old calendar shows a banner pointing here. New table `post_queue` (migration 0294, applied by Lovable in 0295; RLS on, admin read only). Buffer key form added by Lovable (`e852be1`, key in Lovable Cloud secrets as `BUFFER_API_KEY`).
- TikTok templates (`174c4ec`, `22184d4`, `317b058`, `99db009`, `008c0fb`): ten new video templates (Birthday Picks, Stat Shock, Sim 10,000, Perfect Lineup, Stat by Stat, Points Replay, Would You Rather, Power 12, Go Nuclear, Odd One Out) in a weekly rotation, with backups when one can't be made that day. Perfect Season video slowed down and spoilers removed.
- Agent HQ (`660ba23`, `50382dc`, `83e2ae6`): easier to find agents (status dots, searchable People list, next/previous on agent cards), real traffic and a livelier 3D valley; GM's Assistant shows what he'd do about each GM flag and does the ones you tick.
- Player card (`46fb5e2`): site-admin-only status row (Auto / Playing / Q / D / Out) so a player can be set Out for the week from his card. Members never see it.
- Owner's name removed from public app copy (`aa984e7`): Ask page, settings, feedback notification, creator guide.
- Review: the one new table has RLS, policies and grants; migrations are in `drizzle/migrations` with journal and snapshot entries. `src/routeTree.gen.ts` and the Supabase `types.ts` were changed only by Lovable's own regeneration. No player matching by name, no secrets in code (Buffer key read from secrets), Node-only code only in the GitHub render script (`scripts/post-render/run.mjs`), no hardcoded colors in app screens (team colors only inside rendered images/videos), no auto sign-out. Post captions block betting words.
- Tests (399 files, 3,240 tests) and the type check pass. GitHub CI passed on the latest push (`f35f264`).

## 2026-12-15 — Nightly check: 12-15 changes not logged below

- Already logged below: Agent HQ step 1, steps 2 to 5, extras and working desks (`2910053` … `f486a7c`).
- Agent HQ sharing (`2b36509`): an Agent HQ button in the profile menu, and look-only sharing (only me / people I pick / everyone). Viewers get a stripped copy built on the server (`viewerHq`): no flag text, errors, evidence packs, numbers, links or buttons. Agents can also hand over ready-to-use work as Copy buttons with a link to the screen it is for (`383e933`, `f3cef9c`).
- Season reveal (`94103b9`, `d69e6bf`, `64b5cc7`): once per league, when the regular season is final, a Race to the 1.01 countdown and playoff field presentation, with the final-two reveal and your own spot; starts at midnight. Teams that are out get their Season Wrapped early. The button on the race screen plays it, with a loading state and error text.
- Race to the 1.01 (`2f25e27`, `9da9828`): waiver-level points count in the total right away and exact numbers hold through the week rollover; a site-admin switch for the didn't-play rule on every week (`race-rule.server.ts`); clearer team sheet with a running total, per-week math, photos and tap-a-score stats.
- Season Wrapped (`0b7f480`): league and season branding; the X goes back where you came from.
- Dynasty setting (`9fcf54a`): teams whose season is over can trade with each other after the trade deadline (off unless the league turns it on).
- My Team (`b2f6487`): finished weeks load instantly, never show the wrong team or week while loading, the season preloads, the week stays when flipping teams, bigger team arrows.
- Consolation (`4897155`, `9bed88e`, `395d27a`): a consolation title in every league, the consolation game on the home card, and a dynasty FAAB bonus setting for the consolation winner and runner-up. Consolation games are now real matchups on My Team, Scores and matchup screens, like playoff games.
- Dynasty ranks (`9449a67`): veterans with no games this season or last are ranked lower.
- Prospect boards refreshed by the bot (`805a296`).
- Review: no migrations or new tables (every table the new code reads already exists), no edits to `.env`, the protected Supabase client files or `src/routeTree.gen.ts`. Notifications (Welcome Agent, Playoff Planner, morning briefing) go through `notify()`. New hooks check the job token. No player matching by name, secrets in code, Node-only code in the app (only in build/CI scripts), hardcoded colors in app screens (the 3D HQ page is a separate framed page with its own colors), auto sign-out or betting wording.
- Tests (387 files, 3,129 tests) and the type check pass.

## 2026-12-15 (late night): Agent HQ working desks (agents that do jobs, not just watch)

Cory asked for agents that "actively do stuff" with a specific task in the app, plus a weekly rankings agent. Built: 15 new agents (34 in all) and new jobs for 4 existing ones. Nothing sends, posts, trades or calls a paid API on its own except where listed under "acts on its own" below. No new table, migration or scheduled job.

- How they run: `agent-desks.server.ts` `runDueDesk`, called from the 5-minute health check (`hooks/health-alerts.ts`) under the lease `agent-desks` (shown under the GM). At most one due desk per turn, so the work spreads out. Schedules (`deskDue`, tested): nightly desks once a day between 3 and 10 AM Eastern; weekly desks once after each Tuesday 7 AM Eastern (after the rollover touch-up); kickoff desks Sun 11 AM–1 PM and Thu/Mon 7–8 PM Eastern; Injury Desk posts every 30 minutes on game days (Thu/Sun/Mon), every 2 hours otherwise. A desk that never ran is due right away. A failed desk leaves a report saying why and waits for its next window. Rules are pure in `agent-desks.ts` (tested in `tests/agent-desks.test.ts`).
- Reports can now carry `packs` (ready-to-use work shown as Copy buttons) and links with search params (`HqLink.search`, checked by `hqLinkFor` against what the state handed out; `cleanLink` keeps report links in-app). Agent links may now point at any in-app screen, not only Site Admin.
- New agents and what each produces:
  - **Rankings Desk** (weekly): weekly, rest-of-season (redraft) and dynasty superflex/1QB boards, snapshot in `site_settings` `rankings_desk_snapshot`, risers/fallers vs last week, a ready post per board.
  - **Trade Broker** (weekly): for the admin's dynasty team, offers that fit both windows (sell past-prime players to contenders for picks and young players; never the young cornerstone, never a contender's top 3; value 0.95–1.25). Each offer opens Trades filled in (`/trades?league=…&tab=build&with=…&send=…&receive=…&gp=…`; `gp` = picks to ask for, new; `league` switches league).
  - **Pick Race Agent** (nightly): projected 1st-round pick, move this week, odds, who's around you (from `pickRace`).
  - **Rookie Scout** (nightly): next class risers/fallers (`prospectStock`) and the latest games of the top 60 (`prospectWeek`).
  - **Playoff Planner** (nightly, weeks 15–18): flags Playoff Leagues switched off, tracks which leagues started one; once the start window opens, notifies each league's commissioners once (`agent_playoff_reminders`). **Acts on its own: one reminder per league.**
  - **Manager Watch** (nightly): managers in leagues the admin commissions (not the ESPN-linked league) with no lineup save or move in 14 days, with a friendly check-in to copy. No takeover messages (Cory said no).
  - **Orphan Manager** (before kickoffs): `setBestLineups` for teams with no manager in every in-season football league; locked players never move; logged as a commissioner transaction. **Acts on its own.**
  - **Stream Producer** (weekly): a TikTok live run sheet from the Lab snapshot: closest start/sit calls (by player id), waiver risers, buy/sell targets.
  - **Post Desk** (nightly): marks content calendar posts whose time passed 6+ hours ago without going out as `skipped` (about 570 right now), and lists today's posts waiting for approval. **Acts on its own: the skip.**
  - **Ratings Asker**: an App Store rating prompt in the iPhone app only (`lib/rate-prompt.ts`, `components/rate-prompt-host.tsx` in `__root`): after a Gold Foil+ pull or a trivia win, never in the first 3 days, at most every 90 days and 3 times ever, never after Rate/Don't ask. Nightly it reads the App Store rating count (itunes lookup, id 6812089479) against the goal of 25. `noteRatingAskFn` counts asks (a time only, 3 a day per account).
  - **Welcome Agent** (nightly): last week's sign-ups, league joined, packs opened; a member a day in with no league gets one nudge (`league_announcements`, path `/start`; `agent_welcome`). **Acts on its own: one nudge per member.**
  - **Recap Writer** (weekly, free, no AI): each in-season football league the admin is in gets a recap from last week's scores and the standings.
  - **Projection Grader** (weekly): runs `runAccuracyComparison` and reports last week's miss for BB Sports, Sleeper and ESPN and weeks won vs Sleeper; flags two weeks in a row behind Sleeper.
  - **Depth Chart Keeper** (weekly): `teamDepthCharts`/`depthMovers` on the Lab snapshot; flags new RB1s and QB1s. Projections are not changed by it.
  - **Jump In Tester** (GitHub): `scripts/jump-balance/run.ts` plays 1,792 bot downs after each push to main (`ci.yml` last step) and posts to the new hook `/api/public/hooks/agent-report` (job token; only agent `balance`). Needs the `HQ_URL` and `HQ_JOB_TOKEN` secrets.
- Existing agents with new jobs: **Cache Warmer** warms fantasy copies (`refreshCopies`) and value boards before kickoffs; **Injury Desk** writes a ready X post for each 50%+ rostered player ruled out in the last 6 hours, with the next man up (`handcuffBoard`); **Feedback Desk** drafts a reply for each open support request (nothing is sent); **Patch Notes** writes a weekly What's New **draft** (`app_updates` status `draft`) from `RECENT_HIGHLIGHTS` lines no published note has, when the last note is 7+ days old (**acts on its own: a draft only, never published**). The content nudge no longer writes Patch Notes' report.
- 3D office: a Draft Room on the old Lunch Yard lot (Rankings Desk, Trade Broker, Pick Race Agent, Rookie Scout); the other new agents sit in open seats (Press Box, Film Room, Ticket Office, Commish Office, Locker Room, Trainer's Room). Coffee Corner stays a break spot.
- Tests: 387 files, 3,128 tests and the type check pass locally. Not tested against the live site: every desk's first real run happens on the health check after Publish. Checked against the live database (read only): the Lab snapshot is `pool.players` (641 players, nfl_players ids), news statuses are keyed by nfl_players id, league roles are `commissioner`/`member`.

## 2026-12-15 (night): Agent HQ extras (ESPN player compare, League Auditor, Card Economist, content nudges, launch size)

Cory asked for every extra left out of steps 2 to 5. Commits `bc9e950`, `af3218e`, `30b64f4`, `f1639b2`. No new table, migration, scheduled job or paid call.

- Stat Checker, player by player: when the nightly ESPN check finds team scores off, `scoring-check.server.ts` `scoringPlayers` reads ESPN's box score for up to 4 of those teams and compares each starter with BB's points for that week (`getTeamWeek`), matched by ESPN id through `espnPlayerMap` (never names). Pure `comparePlayers` / `playerDiffText` in `scoring-check.ts` (tested). Saved in `scoring_check.players`. The HQ flag lists the biggest player gaps, and Stat Checker (and Bug Detective) hand out an evidence pack with each gap and BB's itemised points (`scoringPlayerView` in `agent-hq.ts`; `HqPack.agent`).
- Two new agents, 19 in all: **League Auditor** (`audit`, Commish Office) and **Card Economist** (`economy`, Card Print Shop). Both report through `site_settings` `agent_report:<id>` from new steps in the nightly cleanup.
- `hq_league_audit` (`nightlyLeagueAudit` → pure `leagueAudit`): every in-season, season-long football league. Flags a finished regular-season game with a missing or zero team score (standings skip it or count 0), weeks before last week that were never marked final, a team booked twice or left out in a finished week, and a player on two rosters in one league. Weeks before the league's `first_week` are ignored.
- `hq_card_economy` (`nightlyCardEconomy` → pure `cardEconomy`, rules in `ECONOMY_RULES`): BB Points paid out in the last day against the median day of the two weeks before (flag at 3× and 5,000+), any one account earning 5,000+ in a day (amount and reasons only, never who), balances below zero, numbered cards pulled past their print run, and rarer-than-Refractor pulls at 4× the shown odds (only with 300+ cards in 30 days; gifts and boxes left out).
- `hq_content` (`nightlyContentNudge` → pure `contentNudge`, `CONTENT_RULES`): Patch Notes flags 21+ days without a published What's New note; Content Studio flags a calendar platform with nothing posted in 7+ days while posts are planned or past their time, and posts that failed in the last 30 days.
- Release Checker: reports for the same push now merge (`releaseReport`): the CI run sends `ci`, and `bundle-report.yml` now also runs on `main` and sends `startupBytes` (the entry and everything it statically imports; `scripts/bundle-report.mjs` writes it to `GITHUB_OUTPUT`). The hook accepts either. "Launch code grew" compares with the push before. Both steps skip quietly until the repo secrets `HQ_URL` and `HQ_JOB_TOKEN` exist.
- Agent text: Release Checker and Security no longer say "will"; Security's and the two new agents' "pending" line shows until their first nightly report.
- Tests: 385 files, 3,098 tests and the type check pass. 3D page checked in a headless browser with the two new desks seated and the ESPN pack on Stat Checker. NOT tested against the live site: the ESPN box-score read and `getTeamWeek` for a past week run for the first time in tonight's cleanup.
- What the live data says now (read Dec 15): "test league" has 8 finished games missing a score and old weeks never locked; X has had nothing posted since Nov 11 with 7 failures; nothing has gone out on TikTok from the calendar; the last What's New note is from Oct 30.

## 2026-12-15: Agent HQ, steps 2 to 5 (flags you can act on, nightly checks, safe fixes, release report, evidence packs)

Plan: Claude doc "BB Sports Agent HQ: making the agents real". Cory's decisions (Dec 15): safe automatic fixes only (re-run a stopped job once under its lease; clear and rebuild a league's saved copies when My Team and the Lab disagree; each at most once per problem, logged; anything else only flagged). Commits `6e8cb96`, `9363687`, `22ddb1e`, `81456e7`.

- The HQ is no longer read-only. Two things can be done from it, both only by the site admin's own tap: **Mark handled** (and Undo) on a flag, and **Run it now** on a failed or stopped job that the clock already runs at least every two hours. Server calls `ackAgentFlag` and `runAgentJob` (`agent-hq.functions.ts`, `requireSupabaseAuth` + `has_role` admin). Handled flags live in `site_settings` `agent_acks`; a hand run calls the job's own endpoint with the job token (read server-side from `job_config`, never sent to the phone), so the job's own lease still stops overlaps.
- The 3D page may now send five messages: `hq:ready`, `hq:back`, `hq:open`, `hq:ack`, `hq:run`. The frame checks each against the state it sent: `hqFlagFor` for a flag key, and a job is run only if one of that state's open flags names it (`tests/agent-hq-page.test.ts` fails on any other message).
- Rules added to `agent-hq.ts`: failed runs are flags (`job-failed:<job>:<last run>`); Error Watcher flags an error that started today and has 3+ hits, or an older one with 10+ hits in a day at 5× its own daily average over the week before (`errorWatch`); Bug Detective is connected as free evidence packs (top 5 errors: message, screen, counts, first and last seen, stack, device), copied to the clipboard from the card. No paid call. Old job rows not in `HQ_JOBS` and silent for 7 days are hidden. `totals.needs` = open flags (the "Need you" number).
- Nightly checks (steps in `cleanup.server.ts`, no new timer; rules in pure `agent-hq-checks.ts`, tested in `tests/agent-hq-checks.test.ts`; I/O in `agent-hq-checks.server.ts`): `hq_speed` (Speed Scout: yesterday's phone timings per fantasy screen, 21 days kept; flag when a screen's typical time is 1.3× and 300 ms above the median of its last 7 days, with 20+ timings and 3+ earlier days), `hq_security` (new admin or creator grants in the last day, callers with 50+ rate-limit hits; counts only, the key text is never stored or shown because it can hold an IP address), `hq_projection_fix` (below). Each writes one row: `site_settings` `agent_report:<agent>`.
- Safe automatic fixes, each logged to `site_settings` `agent_fixes` (newest 30) and shown in the HQ's activity:
  - `hq_projection_fix`: when `projection_check` shows 5+ differences, delete `fantasy_copies` for the leagues involved (up to 5; they rebuild on the next open), run the check again and log the result. Once per week's finding.
  - `rerunStoppedJobs`: after each 5-minute health check (`hooks/health-alerts.ts`, via `runInBackground`, awaited where the server can't work after the reply), a job the HQ rules call stopped is called once more the way the scheduler would. At most 2 jobs a run, once per job per 6 hours. Only jobs `runTarget` allows (scheduled at least every two hours, not marked `noRun`: `refresh-pff-nfl`, `projection-watch`, `lab-alerts` are never run this way). The weekly rollover is never re-run automatically.
  - Not automated on purpose: the ESPN season re-score (it rewrites a real league's scores). It stays a flag with a link to Scores vs ESPN.
- Morning briefing: `runErrorDigest` (8:13 AM ET) now sends `sendMorningBriefing` in place of the daily error push: "N things need you" with the first three flag titles, or yesterday's error count when nothing else is open; nothing to say = no push. Opens `/admin/hq`. Same category as before (`league_announcements`), site admins only.
- Release Checker: new hook `/api/public/hooks/release-report` (`requireJobToken`; body `{sha, ci, startupBytes?}` → `agent_report:release`). `.github/workflows/ci.yml` gets a last step that posts to it after a push to `main`, and skips quietly until the repository secrets `HQ_URL` and `HQ_JOB_TOKEN` exist. It sends the commit and the CI result only; launch size is accepted by the hook but CI does not send it yet.
- Run records: `job-guard.server.ts` `recorded(job, ttlMs, work)` wraps a whole job endpoint in the lease. Now recorded: `refresh-standings`, `win-history-tick`, `refresh-nba-fantasy` / `-players`, `refresh-mlb-` / `refresh-nhl-` / `refresh-ncaaf-` `fantasy` / `players` (from the sport and players query), and `rebuild-projections-daily` (only the scheduled run with no week in the body). Only `purge-job-logs` (plain SQL) still keeps no record. A second call while one is running now answers `{ok:true, skipped:"running"}`.
- No new table, migration, scheduled job or paid call. `src/routeTree.gen.ts` is not in these commits. No legal page change (nothing is sent anywhere new except the commit id and CI result from GitHub to the app's own hook) and no What's New line (admin-only).
- Launch code: start-up file unchanged at 592.8 KB (168.6 KB compressed) against main; shared stylesheet file unchanged (`styles-TrzCtojZ.css`). The HQ page chunk went 195.4 → 197.2 KB (loads only when the HQ is opened).
- Tests: 385 files, 3,086 tests and the type check pass on GitHub. Tested in a headless browser against the real frame component: taps reach the screen; forged run / handled requests from the frame and from outside it are ignored. NOT tested: anything against the live site. In particular the hand run and the automatic re-run call the app's own address from the server (`callHook`); nothing else in the app does that, so it is unproven on the live host. If it can't reach itself the tap says "couldn't reach the job", the try is logged, and nothing else is affected.
- Not built: league math audit, card economy check, content nudge, player-level ESPN compare, agents for the open desks, launch size in the release report.

## 2026-12-15: Agent HQ, step 1 of 5 (read-only wire-up)

Plan: Claude doc "BB Sports Agent HQ: making the agents real". Cory's decisions (Dec 15): site admin only; Speed Scout watches fantasy screens only; Bug Detective is a free evidence pack (no paid button); Recap Writer's seat goes to Injury Desk. Commits `2910053`, `3e3cd11`, `141adb9`.

- New screen `/admin/hq` (Site Admin → App health → Agent HQ; admin search "hq", "agents", "front office"): the app's background work as 17 agents in a live 3D front office. Full screen on its own layer (portal, z-45, like the mock room). Site admin only. Read-only: it runs no job, sends no push and calls no paid API.
- Rules: pure `src/lib/agent-hq.ts` (tested in `tests/agent-hq.test.ts`). `HQ_JOBS` seats every scheduled job in `docs/move/cron-jobs.sql` under an agent (a test fails if a job is missing or its schedule differs). `jobView` reads a `job_locks` row against the job's own schedule: ok / running / failed / late / no run yet / keeps no record. `buildHq` adds the nightly checks (`scoring_check`, `projection_check`), the switchover marker, the health check's own marks (`health_alerts_sent`), app errors, the Speed panel rows, open locked-out requests, new feedback and the last What's New note. Thresholds in `HQ_RULES`.
- Data: `getAgentHq` (`agent-hq.functions.ts`, `requireSupabaseAuth` + `has_role` admin) → `readAgentHq` (`agent-hq.server.ts`): six small reads, each null when it fails so the screen says what it could not read. The screen asks every 30 s while open and visible; Speed comes from the existing `speedReport` call every 5 min. No new table, migration or scheduled job.
- 3D view: `scripts/agent-hq/` holds the page's parts (`src/`), its builder (`build.mjs` → `built/page.html`, never hand-edited) and the three.js r128 build it was written for (`vendor/`, MIT). `components/admin/agent-hq-frame.tsx` shows the page in a frame (`srcDoc`), hands it the state and accepts only "back" and "open one of the links I gave you" (`hqLinkFor`, tested). The page makes no outside request and shows no sample activity in the app (`tests/agent-hq-page.test.ts`).
- Not connected yet, and labelled so in the view: Release Checker (step 4), Security (step 3), Bug Detective (step 5). 12 scheduled jobs keep no run record (their endpoints don't go through `runJob`); the HQ lists them as "keeps no run record yet", never as healthy.
- Launch code: the start-up file grew by 494 bytes (the new screen's line in the route list); the shared stylesheet is unchanged. About 230 KB compressed loads only when the HQ is opened.
- `src/routeTree.gen.ts` is not in these commits. No legal page change and no What's New line (admin-only).
- Tests (3,065) and the type check pass. Not tested: a real phone, the iPhone app, the live database.
- Noticed, not changed: Health → Background jobs shows a job green unless its result text contains "error" or "fail"; the HQ and the health pushes treat anything but "ok" as failed.

## 2026-12-14 — Nightly check: 12-14 changes not logged below

- Already logged below: the speed pass, phases 0–9 and follow-ups (`dcc53b1` … `679a503`).
- Race to the 1.01 (`3c02298`, `bed4ddb`, `2f41a54`): stays live until the last regular-season week is final; the playoff bracket can't be seeded early, and early seeds are redone from final standings (`playoff-timing.ts`); from Week 14, kick and punt returns no longer count as having played; the odds now count waiver-level points still due this week, and each row shows them.
- Dynasty HQ crash fix (`b716f19`): its preload read the league list in the wrong shape; the new preloads on Dynasty HQ, My Day, Waivers, Cards and Games now fail safe instead of crashing the screen.
- Move off Lovable (`767889e`, `28ad0b8`, `0db6781`, `5a0ec44`): GitHub jobs to build and deploy a test copy, and to set up and restore the new database in four passes with count checks (`.github/workflows/deploy-test.yml`, `move-db.yml`, `docs/move/`). Keys come only from GitHub secrets; the jobs refuse to touch the Lovable database. Nothing live is changed by these.
- Lovable bot: `def8614` tightened the preview sign-in helper (`previewAuthStorage.ts`: safer random IDs, only accepts replies from the editor window); `34e0e9f` regenerated `src/routeTree.gen.ts` for the Fantasy Stats and Admin Injuries screens.
- Review: no migrations or new tables, no edits to `.env` or the protected Supabase client files, `src/routeTree.gen.ts` changed only by the Lovable bot. No player matching by name, secrets in code, Node-only code, hardcoded colors, notifications outside `notify()`, auto sign-out or betting wording.
- Tests (3,015) and the type check pass.

## 2026-12-13 — Nightly check: 12-13 changes not logged below

- Race to the 1.01 (`aa85db76`, `0e473351`, `69c67373`, `d7c5fe67`, `05cec185`, `058e1e63`): from Week 14, one recorded stat counts as playing (never swapped for waiver level); best possible lineups scored with the league's own scoring from Week 14 (earlier weeks unchanged); "How it's decided" rewritten with waiver-level points per position, locked per week, only for positions the league starts.
- Player game sheet (`425a72cf`, `422da9a1`, `4baec606`): full stat box with targets, carries and per-touch numbers (`stat-line.ts`).
- Scores (`9c82da56`, `91aea4df`, `6c72239b`): one football play reader (`football-play.ts`) and tested play labels for every sport (`play-label.ts`); fantasy owners on live games come from this season's real leagues only (`live-owners.ts`, season helper kept on the server).
- Spoiler shield (`e5858ee8`, `075d5d81`, `e3112848`): hide a game's score, clock and plays on Scores, per device, clears after 18 hours; Top BB Scores filtered by team; swiping between games or days no longer fires the back-swipe.
- Injury desk (`53abc83d`, `d0ebb187`): site admin can set a player's injury status as the final word for the week (`/admin/injuries`, `injury-calls*.ts`, server checks admin).
- Projections proj-v2.8 → v2.12 (`ae4d6ba7`, `f0bb69d0`, `d0db9d46`, `66fbb984`, `c5d86cc0`, `bd499823`, `f9931f15`, `ed40f7fe`, `145779e9`): long-absent backs leave the backfield maths; the busiest back is the lead back; a ruled-out back's carries are always handed on, and not twice when the outside feed already moved them; backfield safety net and a watchdog after every rebuild (`projection-guard.ts`, admin alert via `notify()`); look-back screens use the saved number; drop alerts skip feed leagues.
- Quiet lineup edits admin placement and copy (`e92738fc`, `3a367c52`, `0d96b3cf`, `e9039202`): covered in the entry below.

## 2026-12-13: Quiet lineup edits (site admin switch)

- Admin page → "Quiet lineup edits" (`components/admin/quiet-lineup-switch.tsx`, `site_settings` key `quiet_lineup_edits`, fns in `site-settings.functions.ts`).
- Win-chance timeline: a quiet edit also rewrites that matchup's earlier `matchup_win_history` rows for the week (pure `win-history-rewrite.ts`, tested): players taken out leave the stored lineup, players put in join it with their current numbers, that side's projected/points shift, and the win chance is re-read on each reading's own curve, so 'What moved it' never says 'moved into X's lineup' and the line doesn't jump.
- When on and the saver is a site admin using the commissioner override, `saveTeamLineup` passes `quiet: true` to `saveLineup`, which skips the `commish_lineup` activity entry, the lineup change log (`lineup-log.server`) and the `edited_by` stamp. Football only; other commissioners are always logged.

## 2026-12-12 — Nightly check: 12-12 changes not logged below

- Compare (`7d51f605`, `ef56e48b`, `83dd47aa`): finds players typed without punctuation (`name-search.ts`), offers players from other sports, proper season selector; pros now show their college seasons on player pages and in Compare by the same athlete id under the college league (`college-link.ts`, no name matching); bigger player cards with a VS badge, verdict header and stat bars.
- Fantasy Stats (`10a99fb0`): start/sit accuracy, bench points, gut calls, luck, scoring, position groups and league leaders, in leagues and on the profile (`fantasy-stats.ts`, `.server.ts`, `.functions.ts`, `/fantasy-stats`). `43bb1e26` fixes the player link search type on member profiles.
- Projections (`f38801fe`, `031c6535`, `a8d54b51`, `30377b3a`, `774f4430`): "next man up" when a lead back is out (skips backs on IR, uses the team's one-back habit and depth chart, values inherited work at the job's rate, never below the ordinary bump); projection audit (one not-playing rule, new-starter caps lifted, factor checks on real evidence, learning once a week).
- Same number everywhere (`67dfaac1`, `426e4b3e`): player card and league projection map use the My Team projection, no silent swap to the feed; a "Why" section explains the number; a published model change rebuilds on its own. `dc9cd601`: site admin can rebuild from that section (server checks admin).
- Rebuild jobs (`d8b67e98`, `1ed32d6f`): last week's usage rows rebuilt at most every six hours; a failed rebuild after publish retries every ten minutes.
- Game-day traffic (`6de408da`): matchup warm-up only stays fast on fantasy screens; the 6-second fallback re-check slows to 20 s while the live push is proven working (`fantasy-push.ts`).
- Matchup and league menu (`e090ed8c`, `7f761c0c`, `d29d64ff`): record and place under each team on the header actually shown; your own matchup is always first in the pager; commissioner team list opens inside the menu.
- `bfcbe180`: notes that pushes through Lovable don't cost credits.

## 2026-12-12: Member profile overhaul (the page for other users)

- `src/routes/_league/people.$userId.tsx` is now a thin route; the page lives in `src/components/profile/member-profile.tsx`.
- Header: banner tinted by the member's trim color (`data-accent`, `.member-banner`), equipped frame (`FrameRing`), BB Level badge on the avatar, title chip, "Since", last seen, Follow / Message / Play, tappable Friends / Followers / Following counts that open a sheet (the inline list is gone).
- Stat strip (Level, Titles, Cards, Binder rank), "You vs. them" card (shared leagues + all-time head-to-head), tabs: Overview (mutual friends, My Guys with headshots → player page, favorite teams, Games record, Stubs), Fantasy (résumé: titles, runner-ups, all-time record; this season's Fantasy Stats; leagues with team logo + record, shared ones open the league), Collection (Binder rank/value/best card → read-only binder, card showcase, badges).
- Report now opens a reason sheet; Block asks to confirm; Back goes back in history; real loading skeleton.
- `src/lib/member-profile.ts` (pure, tested in `tests/member-profile.test.ts`): `headToHead`, `teamRecord`, `mergeHeadToHead`, `mutualIds`, `memberSince`, `lastSeenText`.
- `public-profile.functions.ts`: `getMemberOverview` (admin client after block check; level, user_showcase, binderRankings, teams/leagues, `loadRivalryData` games per league (max 6, shared first), league_seasons titles, mutual friends, `careerFantasyStats`), plus `getMyStatsVisibility` / `setMyStatsVisibility`. Privacy: leagues follow `leagues_visibility` except leagues the viewer shares; mutual friends follow `social_visibility`; fantasy stats follow the new `stats_visibility`.
- Migration `0293_profile_stats_visibility.sql` adds `profiles.stats_visibility` (default public). Before it's applied stats read as public and the Privacy row is hidden. `auth.tsx` select is unchanged on purpose.
- Privacy page: new "Fantasy stats" row (saves on change).

## 2026-12-11 — Nightly check: 12-11 changes not logged below

- Already logged at the bottom of this file: league median / points wildcard / IR rules (`db960a3`), contracts and salary cap (`1560c0b`), league-scoring values / median for other sports (`925b163`), Sleeper import / auto-sub / roster value chart (`3556e6f`), votes that change settings / public league page / practice copy / phone screens check (`bfafd0c`, `520060a`, `3243394`), league menu rework phases 1–2 and 3–5 (`188d5d5`, `ec076aa`, `cb26620`) and the matchup record / "what you need" fix (`2dba608`).
- Not logged elsewhere: Roster value chart follow-ups — `6093368` weeks before values were saved are estimated and drawn dashed; `723a171` the chart says why it can't draw instead of vanishing; `f2a72ff` it gets its own screen and a league menu entry under Teams; `0061d66` reads two days per week so one missed save never blanks a week. `811b037` / `efb72b7` practice copy type fix and the phone screens check retries before calling a screen blank. `79ca144` Dynasty HQ rework (team card, room tiles, pins fit without scrolling, Trade Calculator card overlap fixed).
- Cost cuts: `2952e1c` the prospects job reads college pages at most every three hours; no silent fallback to Lovable AI credits when the Claude key is missing (set `AI_GATEWAY_FALLBACK=on` to bring it back); Start/Sit written takes limited to 8 a day per person; the roster value chart reads fewer rows. `1423fc5` trade stories and Start/Sit takes now use the Anthropic key instead of Lovable AI credits (privacy page and its date updated).
- Projections and alerts: `3d55ee7` Doubtful counts as Out in daily sports and Lab alerts, same as football. `9e510ae` when a lead running back is out or doubtful, the backs behind him get his real workload instead of a capped bump (still limited by their recent usage, 20 carries / 6 targets, and can be switched off by the accuracy check).
- Lovable bot: `a9ed298` and `f72e6e5` regenerated `src/routeTree.gen.ts` for the new Roster Value screen.
- Review: no migrations and no new tables (every table the new code uses already exists). `src/routeTree.gen.ts` was changed only by the Lovable bot; no edits to `.env` or the protected Supabase client files. Sleeper import matches players by Sleeper ID (defenses by team code), never by name. The Anthropic key is read from secrets inside the server only. Auto-sub and league vote messages go through `notify()`. Privacy page covers public league pages, Sleeper import and the new Claude write-ups. No Node-only code, hardcoded colors, auto sign-out or betting wording.
- CI: every completed run passes tests and the type check; two runs (`f2a72ff`, `a9ed298`) were cancelled because a newer push replaced them. Latest `9e510ae` passes.

## 2026-12-10 — Nightly check: 12-10 changes

- Already logged at the bottom of this file: sign-up source tags (`d0151eb`), Approve the week (`41eab94`), Value this season and its second pass (`1dec93e`, `bb9e9f3`), the whole-roster sheet order (`6e67d7d`, `6691ace`) and the new dynasty taxi settings (`ab67194`).
- Not logged elsewhere: `21550f0` is the prospect-boards job's automatic college roster refresh (data file only, same format as before). Bot pushes don't start CI, so this one has no test run of its own.
- Review: no migrations, no new tables (the taxi move log and sign-up tags are saved in the existing `lab_cache` table), no edits to `src/routeTree.gen.ts`, `.env` or the protected Supabase client files. The sign-ups screen is site-admin only; the privacy page and its date were updated for the source tag, and deleting an account removes the tag. No player matching by name, secrets, Node-only code, hardcoded colors, notifications outside `notify()`, auto sign-out or betting wording.
- CI: all seven app commits pass tests and the type check.

## 2026-12-08 — Nightly check: 12-08 changes not logged below

- Already logged at the bottom of this file: Scouting hub phases 1–6 (`9e6d00a`, `24439a7`, `1279bd8`, `874a6e0`, `bc669ed`, `ef2a0ef`, `cdcaafe`), the team sheet sorted by points, the NFL mock job-holder / needs / injury changes (`9b8aa84`, `9969f17`) and the rookie draft checks + draft room intel (`b5e5bfa`).
- Not logged elsewhere: `ea2d41a` and `d048d18` small fixes inside the hub (a type error reading the saved hub side, a duplicate name in the league read); `e800d13` typing in the Trade HQ search box no longer breaks when the tab switches; `9b9341d` the tab shows "Scouting" right away when the app opens (remembered on the phone, then replaced by the server's answer).
- Past classes: `aa805cf` / `0c8f461` the comparison data now reaches back to the 2004 draft (older classes keep only players with stats or a pre-draft rank); `0b0f2f7` the rows are saved as one JSON string because 5,566 rows written plainly made the type check fail. `2de9dec` is the prospect-boards bot refreshing that data.
- Review: no migrations, no new tables, no edits to `src/routeTree.gen.ts`, `.env` or the protected Supabase client files. Rookie and prospect links use ESPN ids, not names. Fixed hex colors appear only in the share-image canvas (`haul-image.ts`), which CLAUDE.md requires. The new `scouting-hub` entry in the phone cache is scouting data, not live/draft/trades. No sign-outs, no new notifications, no betting wording.
- CI: red on `0c8f461` (type check choked on the bot's 5,566-row refresh) and fixed by `0b0f2f7` nine minutes later; the latest run passes tests and the type check.

## 2026-12-07 — Nightly check: 12-07 changes not logged below

- Already logged at the bottom of this file: the whole-roster team sheet (`38c49db`) and notifications opening the right screen and league (`5795282`).
- Not logged elsewhere: `c4dbb34` prospect written reads are no longer written by the automatic job at all (admin button only), the monthly cap drops from $30 to $10, and a player whose read failed isn't tried again for a week (the old job retried every 10 minutes and used up the AI credits). `dd76b51` Players list: a three-way switch above the list (All / Still to play / Started or final, with counts) so the played group can actually be reached. `de65d86` fixes three trade notification links (proposed, expiring, re-grade) that pointed at a league variable that didn't exist, which had failed the type check on `5795282`. `2feb7dd` is the GitHub job's automatic prospect board refresh. Lovable bot: `92581bd` widened its preview-host check in `previewAuthStorage.ts` (its own file; no app change).
- Review: no migrations, no new tables, no edits to `src/routeTree.gen.ts`, `.env` or the protected Supabase client files. Every changed notification still goes through `notify()`; the league marker (`?pl=`) only switches league when the person is a member. No secrets, Node-only code, hardcoded colors, auto sign-out or betting wording.
- CI: red on `5795282` (type check) and fixed by `de65d86` half an hour later; the latest run (`92581bd`) passes tests and the type check.
- Still to do: the notification change needs a real phone check — tap a notification with the app in the background, and again with it fully closed.

## 2026-12-06 — Nightly check: 12-06 changes not logged below

- None of today's changes were logged in this file (they are written up in `src/lib/AGENTS.md`). In order:
- `feb6d17` Injuries: IR is read from a headline only when no other capitalized name is in his part of it ("How is Bucky Irving affected by Kenny Gainwell heading to IR?" no longer puts Irving on IR). Wrong IR tags set by the older rule are undone automatically.
- `4bdad29` URGENT outage fix (about 6:05–6:40 AM ET, nothing loaded): the new "undo wrong IR" step and the step that sets tags read different text, so one player's IR flipped on and off every minute and each flip rebuilt the whole week's projections. Fixed so the undo runs only once on old tags; news-triggered rebuilds capped at one every 3 minutes; My Team preloads only the two neighbouring teams; past college charting removed from the automatic prospect job (admin button only).
- `6100f33` Projections: a "named the starter" news call now covers only the next game (Brock Purdy was stuck at a backup's 1.5 because last week's fill-in call still stood).
- `c7ba17d` Projections: a QB projected under 8 who has thrown 5+ passes in this week's game shows at least 14.5 (or the feed's number if higher) on My Team, matchups, scoreboard and the player card. Display only; nothing saved.
- `7c966f2` Second outage (about 3:54 PM ET, cause not known): prospect background work is skipped entirely, and news rebuilds are spaced 10 minutes apart, while NFL games are on (Sunday from noon, Monday and Thursday nights). New helper `busy-window.ts` with tests.
- Review: no migrations, no new tables, no edits to `src/routeTree.gen.ts`, `.env` or the protected Supabase client files. Injury tags still go only to the player the news item is linked to by ID; names are used only to read who a headline is about. No secrets, Node-only code, hardcoded colors, notifications outside `notify()`, auto sign-out or betting wording.
- Small gap (not urgent): the busy window does not count Monday 12–1 AM ET (a Sunday night game in overtime) or Saturday games late in the season, so background work would still run then.
- CI: all five commits pass tests and the type check.

## 2026-12-05 — Nightly check: 12-05 changes not logged below

- Already logged at the bottom of this file: My Team playoff weeks / taxi numbers by week / preloading other teams (`df47d5f`) and the wrong-IR-from-a-teammate's-news fix (`3711858`).
- Not logged elsewhere: `1e67927` follow-up to the IR fix — headlines worded "place/places/placing X on injured reserve" are read as IR again (the first fix had broken this and failed a test). Lovable bot: `7028582` applied the pending prospect reads tables with migration `0292_apply_pending_prospect_reports_research.sql` (journal entry and `0292_snapshot.json` added, `types.ts` refreshed).
- Review: `prospect_reports` and `prospect_research` have RLS on and are service-role only (no access for signed-in or signed-out users), like other server-only tables. Generated files were changed only by the Lovable bot; no edits to `src/routeTree.gen.ts` or `.env`. Injury headline reading still only tags the player the news item is linked to by ID; names are used only to read who a headline is about. No secrets, Node-only code, hardcoded colors, notifications outside `notify()`, auto sign-out or betting wording.
- CI: red on `3711858` (an injury-news test for "place X on injured reserve" wording) and fixed by `1e67927` five minutes later; the latest run passes tests and the type check.

## 2026-12-04 — Nightly check: 12-04 changes not logged below

- Already logged at the bottom of this file: Dynasty HQ saved copies (`8763535`), Rookie Research Center phases 1, 2 and 4 (`f22604f`, `f0e9bb9`, `2c34b35`), wider pool + written reads (`40e98d6` / `23856a7`), past classes and grade v2 (`d281a5b`), Prospects public / mock fixes / dynasty layer / grade test (`76365cc`, `c0aff11`, `af39d9a`, `35d15d5`), the commissioner lineup change log (`38a8578`) and the trade offer card (`f1506d4`).
- Not logged elsewhere: `b42917b` prospect reads start with a research pass over public coverage (tier label, verdict-first brief, sources) and add migration `0291_prospect_research.sql`; `a3cd85d` prospect reads still work before migrations 0290/0291 are applied (falls back to the shared cache table). `7400c7c` BB Prospect Grade v1 (our own board rank and position rank; board sorts by it), `df45954` board note matches the v2 weights. `6ed886b` board and Home refresh right after data changes, season stats grouped. `edcad4f` / `4f333f0` / `469b069` / `a38ccce` / `61ae46f` the GitHub board-fetch job (approved by Cory) and its past-class and roster tasks; `prospect-boards` commits are that job's automatic board refreshes. Type-only fixes: `3be4038`, `709522e`, `3b166c0`. Lovable bot: `35bfbe2` applied migrations 0288/0289 (added `0290_apply_pending_0288_0289.sql`, refreshed `types.ts` and `routeTree.gen.ts`), `85fa1ac` type fixes after that refresh, `e4bde7d` applied the later migrations.
- Review: new tables (`prospects`, `prospect_rank_history`, `prospect_pff`, `prospect_reports`, `prospect_research`) all have RLS on and are service-role only, like other server-only tables. Generated files were changed only by the Lovable bot. Migrations are in `drizzle/migrations` and in the journal, but two entries share number 290 (`0290_apply_pending_0288_0289` and `0290_prospect_reports`) and only one `0290_snapshot.json` exists — Lovable already applied both, same as the old duplicate 183, so no action needed; the next migration should be 0292. `linkPff` matches college charting to prospects by name, which is the documented, strict exception (no shared ID exists; ambiguous = no link). `node:fs` appears only in the GitHub job scripts, not server code. No secrets, hardcoded colors, notifications outside `notify()`, auto sign-out or betting wording.
- CI: every completed run passes; two earlier runs were cancelled because a newer push replaced them. Latest `f1506d4` passes tests and the type check.

## 2026-12-01 — Nightly check: 12-01 changes not logged below

- Already logged at the bottom of this file: Race to the 1.01 tap-a-team breakdown (`1c01157`), the 1,000-row cap fix and paging audit (`c5da413` / `089a8a7`), restored trade veto voting (`a5007f7`), the Fantasy home redesign (`e99e812`) and the reworked Matchup timeline (`abdcc68`).
- Not logged elsewhere: `03170f8` a trade held because a player already played now goes through when the new fantasy week starts (Tuesday 12 AM ET after Monday night is final) instead of Wednesday 6 AM; trades already stamped for Wednesday go through on the next 15-minute run. `a82c902` follow-up: if Monday night isn't marked final by Tuesday, the trade keeps getting checked every 15 minutes instead of waiting a whole extra week; the Offers tab wording matches. `9f8507d` the predictions leaderboard reads all finished picks (paged past the 1,000-row cap). `ad9eb56` gives the slow Jump In "turnovers are live" test 30 seconds (same fix as the `nightly-fix/2026-11-30` branch). `c825228` / `2d3a7e6` type-only fixes for the Race breakdown.
- Review: no migrations, no new tables, no edits to `src/routeTree.gen.ts`, `.env` or the protected Supabase client files. Paging changes keep the same queries (players still matched by ESPN id). Fantasy week timing uses the fantasy-week helper, not `nfl_state.week`. No secrets, Node-only code, hardcoded colors, notifications outside `notify()`, auto sign-out or betting wording.
- CI: red on `9f8507d` / `ad9eb56` (the trades commit had dropped `voteOnTrade`, failing the type check) and fixed by `a5007f7`; every run since, including the latest `abdcc68`, passes tests and the type check.

## 2026-11-30 — Nightly check: 11-30 changes not logged below

- `1e9810f` / `9e30790` League Snapshot: new /snapshot screen (League menu, Dynasty HQ, League Rosters) copies the whole league — rules, standings, Race to the 1.01, every roster with values/stats/projections, picks, latest draft, trades and adds/drops — as one block of text to paste into an AI chat. Shows real manager names; commissioner lineup rows are left out of the moves list. League members only.
- `330c3cb` Projections: players who aren't playing no longer get a 2.3-point floor from the learned correction (it fades out below 3 points); a player with no game all season needs a real outside number (3+) to be projected.
- `ebe8a93` Projections: a "no-Sleeper" shadow model now runs with every projection update and is graded beside the live model and Sleeper in admin. News now sets return weeks ("out until at least Week 14") and named starting QBs. A game's projections no longer change after kickoff; a promoted QB with no games this season is no longer zeroed.
- `daf03de` Projections: shadow model v2 built from the team down (team play budget, target/carry shares among available players, efficiency pulled toward league rate), with safeguards (refuse rebuilds on missing stats, cap far-above-history numbers, hold unexplained jumps, flag big gaps to Sleeper). Admin only; members see nothing new.
- `78bbbe9` Projections v2 (td-2): starters keep their own share instead of being pulled toward a position average (v2 had run about 1.4 points low); learned per-position correction from earlier weeks; admin by-position table and biggest misses.
- `920a009` Lab: new Depth Charts screen (/lab/depth-charts) — each NFL team's QB/RB/WR/TE order from the last three games' snaps, carries and targets, who moved, and where your players stand. Doesn't touch projections.
- `9f43a89` Players list: each row shows opponent and kickoff, live clock/score or final; players still to play list first, started/finished games below with points scored as the big number; this week's points read in chunks.
- Lovable: `5a60376` hardened its preview login storage (`previewAuthStorage.ts`) so blocked or full browser storage doesn't throw — no sign-out added. `87c23cd` regenerated `src/routeTree.gen.ts` for /snapshot and /lab/depth-charts.
- Review: no migrations, no new tables, no edits to `.env` or the protected Supabase client files. News calls are tied to player IDs (a name check is only a second confirmation). New server functions check league membership (snapshot) or site admin (shadow accuracy). No secrets, Node-only code, hardcoded colors, notifications outside `notify()`, auto sign-out or betting wording.
- CI: red on `1e9810f`, `9e30790`, `ebe8a93` and the latest `78bbbe9`, every time from the same Jump In test ("turnovers are live" in `src/lib/rebuild/play/play.test.ts`) running past the 5-second limit — not from today's code. Because tests stopped first, the type check did not run on `78bbbe9`. Proposed fix (test timeout 30s, test-only) on branch `nightly-fix/2026-11-30`; CI on that branch passes all tests and the type check, so today's code itself is fine.

## 2026-11-29 — Nightly check: 11-29 changes not logged below

- All of the 11-29 feature work (player card return dates + faster load + Final rows, whole roster redesign with taxi squad, BB look-ahead projections, no-role rule, news return timelines, admin-only alerts, taxi live lines, game-day inactives, box-score sorting) is logged in its own entries at the bottom of this file.
- Not logged elsewhere: `e26bc5d` keeps the daily-sports player card from showing the new "Expected back" box (football only for now). `1c086d2` makes the nightly reminders job report the look-ahead projection step in its run log, plus a note in `src/lib/AGENTS.md`. `016a10d` is a type-only fix in admin alerts.
- CI failed on `cd4ec78`, `9dafc0f` and `abb5158`; each was fixed by the next commit and the latest run (`b97f213`) is green.
- Review: no migrations, no edits to generated files; admin alerts check `has_role` admin and send through `notify()`; news status matching stays tied to player IDs. Nothing risky found.

## 2026-11-26 — Nightly check: 11-26 changes not logged below

- All of the 11-26 feature work (Jump In rebalance and defense-sim fix, pro standings and team page, faster lineup saves, taxi squad with Taxi Grades, every Race to the 1.01 round) is already logged below.
- Not logged elsewhere (made by Lovable, not a phone session): `8abd14c` applies the Jump In match settings change (0286) through 0287 — nothing left to Publish. `057fcad` bumps Lovable's build tool to 2.28.0. `b64974d` regenerates the route list for the new /pick-race screen. `32cc25a` fixes a type error in the Race to the 1.01 test that had made CI fail on the earlier Race commits; CI is green again.

## 2026-11-25 — Nightly check: 11-25 changes not logged below

- All of the 11-25 feature work (Rebuild phases 1–4, Assistant GM, play calling 2.0, ratings packs v5–v7, Jump In steps 1–7 and every control/defense round, Jump In online + reconnect + in-app invites + room fixes, designed start screen, beta testers; Trades ESPN-style processing, stuck-trade recovery, picks in grades, Received/Sent, taxi swap; room grades; Trade Alert picks and dynasty grading) is logged in its own entries at the bottom of this file.
- Not logged elsewhere: `df4330c` the Trades Offers tab shows a load error instead of an empty list when deals fail to load. `a423727` is a type-only fix on the Rebuild save page.
- Lovable: `5162708` / `7a66d94` regenerated `src/routeTree.gen.ts`; `7f34f85` removed a stray duplicate `0082_soccer_follow_identity` migration (already applied, never in the journal); `7a66d94` applied 0282 (Jump In online tables) with marker `0283_apply_pending_0282`; `cb33396` applied 0284 (beta role) with marker `0285_apply_pending_0284`, regenerated `src/integrations/supabase/types.ts`, and fixed a typecheck error and a slow test. So the "needs Publish in Lovable" notes on Jump In online and beta testers below are done. `ce2e870` / `a0afd9b` are typecheck-only fixes. Journal + snapshots in order through 0285.
- Review: new tables `jump_matches` (RLS; players read only their own matches) and `jump_ladder` (RLS; signed-in read), writes server-only, grants to service_role. The beta role lives in `user_roles`, and granting/removing it checks site admin (`has_role` admin). Game invites and the beta welcome go through `notify()` ("games"). `node:fs` only in the offline data build script, not app/server code. No name matching of players, secrets, auto sign-out or betting wording.
- Minor: the Jump In field overlays use a few faint `border-white/10`–`/15` lines (hud, play picker, practice, online match) instead of a semantic token. They sit on top of the drawn field, so they look the same in light and dark; cosmetic only.
- CI: several pushes during the day failed typecheck/tests, but each was fixed by a later push; the last push (`cb33396`) passed tests and typecheck.

## 2026-11-24 — Nightly check: 11-24 changes not logged below

- All of the 11-24 feature work (Commissioner Lineups speed, Players filters, commissioner Undo + unsigned players project 0, waiver mark for played players, Wednesday 6 AM waiver clear setting, compact matchup preview then for everyone + player card game log/schedule/drop picker, bundled roster moves "Make room", trade offer grade switches, private trade offers) is logged in its own entries at the bottom of this file.
- Not logged elsewhere: Lovable `78643a0` applied 0280 (`league_waiver_claims.moves`, waiver claims with bundled moves) with marker `0281_apply_pending_0280` and regenerated `src/integrations/supabase/types.ts`. Bundled waiver claims now work (the "Lovable needs to apply it" note below is done). Journal + snapshots in order through 0281.
- Review: no new tables (one new column). Trade display switches check site admin; commissioner Undo checks commissioner/co-commissioner or site admin; bundled moves check team ownership. Pickup alerts still go through `notifyLeaguePickup` in `notify.server.ts`. No name matching of players, secrets, Node-only code, hardcoded colors, auto sign-out or betting wording.
- Minor: private trade offers are stripped by the server function the Trades screen uses, but the old database rule ("members read league trade items", 0009) still lets any league member read trade items straight from the database. The app never does that, so it only matters to someone poking at the API; tightening that rule to the teams in the trade would close it.
- Minor: `placeWaiverClaim` passes `moves` through without a Zod check, but the server cleans it with `cleanClaimMoves` before use, so low risk.
- CI: every push on 11-24 passed tests and typecheck (latest `0cbe0d6`).

## 2026-11-23 — Nightly check: 11-23 changes not logged below

- All of the 11-23 feature work (What you need to win, Projection moves and its catch-up for a missed "before" copy, the new live feed look for every sport, halftime states, Rookie order safeguards + Lineup watch) is logged in its own entries at the bottom of this file.
- Not logged elsewhere: `469d12d` and `9bfb9e4` are typecheck-only fixes for the two commits before them.
- Lovable: `74e3acf` applied 0277 (Balls League week recompute) and 0278 (Projection moves) with marker `0279_apply_pending_0277_0278`, and regenerated `src/integrations/supabase/types.ts`. Journal + snapshots in order through 0279.
- Review: new tables `projection_move_snaps` / `projection_move_runs` (RLS on, server-only, grants to service_role) and a `projection_moves` switch on notification_preferences (off by default). The alert goes through `notifyProjectionMovesReady` inside `notify.server.ts`. Lineup watch checks commissioner. Device cache only added Projection moves (not live/draft/chat/waivers/trades/admin). No name matching of players, secrets, Node-only code, hardcoded colors, auto sign-out or betting wording.
- Minor: the new server functions `winNeedDetail`, `projectionMoves`, `getLineupWatch` (engine.functions.ts) check input by hand instead of Zod; all are behind sign-in, so low risk.
- CI: `f998fc1` and `692b4af` failed typecheck but were fixed by the next push each time; every later push passed tests and typecheck (latest `74e3acf`).

## 2026-11-22 — Nightly check: 11-22 changes not logged below

- All of the 11-22 feature work (game-day live pulls, League menu rebuild, Lab load, Deals tab + My Team week switch, live feed catch-up/banners/return TDs/targets, saved matchup copies, "Just in" card, matchup sides and swipe fix, live feed v2 preview rounds 1–3, live fantasy pulse, fantasy speed build, daily-sports scoring fix and the Balls League recompute) is logged in its own entries at the bottom of this file.
- Not logged elsewhere: `c7f2625` and `42ea8ac` are test-only (receiving line with targets, and the no-targets case keeps its old wording).
- Lovable: `0670e57` applied 0275 (marker `0276_apply_pending_0275`) and regenerated `src/integrations/supabase/types.ts`; `88ffb99` registered the `/lab/player/$id` page in `src/routeTree.gen.ts`. Journal + snapshots in order through 0277. 0277 (Balls League recompute) still needs Lovable to apply it.
- Review: new tables `league_data_versions`, `fantasy_copies`, `perf_samples` (RLS on, server-only, grants to service_role) and `fantasy_live_signals` (RLS, league members read their own league's row). The Speed panel checks site admin. No secrets, Node-only code, hardcoded colors, notifications outside `notify()`, auto sign-out or betting wording.
- Minor: `0e24dd2` (kick/punt return TDs) picks the returner's photo by matching the name in the play text against that play's own athletes. Display-only (photo), and the feed only gives a name there, so low risk.
- Minor: `reportTimings` / `speedReport` (perf.functions.ts) check input by hand instead of Zod; low risk.
- CI: every push on 11-22 passed tests and typecheck (latest `6dfbe80`).

## 2026-11-21 — Nightly check: 11-20 changes not logged below

- All of the 11-20 feature work (trade builder makeover, league rookie mock + pick slots and its fixes, games upgrade pushes 1–2, Trivia night, Stat Showdown, Scouting mock fixes, Dynasty 5-Year Outlook, Players search, injuries from news + Status upgrade, top bar, Big Baller screen/answers/league picking/broad questions, dynasty trade verdict) is logged in its own entries at the bottom of this file.
- Not logged elsewhere: `cb8283e` removed stale comments on the Trivia page registrations. `452818d`, `563867d`, `f97196a`, `ad48507` are type-only fixes.
- Lovable: `238a364` removed the route casts on the Trivia pages that broke the route generator, regenerated `src/routeTree.gen.ts` and added the no-cast rule to CLAUDE.md. `ef2a048` applied 0269–0271 (marker `0272_apply_pending_0269_0271`) and `1e80951` applied 0273 (marker `0274_apply_pending_0273`). Journal + snapshots in order; `src/integrations/supabase/types.ts` regenerated.
- Review: new tables `games_ladder` (RLS, signed-in read, grants) and `trivia_shows` / `trivia_entries` (RLS; shows are server-only so answers can't be read early; players read only their own entries). Injury alerts go through `notify()`. No secrets, Node-only code in the app (`node:fs` only in a test), hardcoded colors, auto sign-out or betting wording (trivia and ladder pay BB Points only, no entry cost).
- Flag: `374267f` "injuries from news" changes a player's injury status (and pushes his managers) when a news headline names him, and the headline is tied to the player by NAME (unique full name in the headline), which breaks the match-by-ID rule. Proposed fix on branch `nightly-fix/2026-11-20`: only ESPN news articles that ESPN itself tagged with that player's athlete id can change a status; Google News headlines still show as news but never set a status.
- CI: every push on 11-20 passed tests and typecheck (latest `c2aacab`).

## 2026-11-20 — Nightly check: 11-19 changes not logged below

- Most of the 11-19 work (daily-sport dynasty part 2, Draft Night + Draft Desk, Scouting, BB Mock Draft, Home card + My Team bench tiles, whole roster, dynasty rank badge, default team names, Commissioner Lineups, best lineups after a draft, Home and league Scores cleanup) is logged in its own entries at the bottom of this file.
- Not logged elsewhere: `a7323db` notification settings are easier to find (button in the inbox, an item in the League menu, a quick row on the profile). `f4d0796` any team in the league opens in the My Team layout: arrows + a team list to flip through every roster, `?team=` links from Standings and Rosters, view-only for other teams (taps open the player card, "Propose trade" button). `62c8f5c` commissioner edit mode can step through teams with Next / Save & next. `badc367` Draft Night reads the upcoming draft when ESPN has it, else the last one. `5d8f68e`, `2faa471`, `797adb3` are merges.
- Lovable: `e2925ae` fixed the route id casts on draft-night / draft-desk / scouting / mock-draft-monthly that broke the route generator, and regenerated `src/routeTree.gen.ts`. `66bdea9` applied 0263–0267 with marker `0268_0268_apply_pending_0263_0267`, and corrected 0266 to look up `profiles.user_id` (it had `profiles.id`, which would have left default team names unchanged). Journal + snapshots in order; `src/integrations/supabase/types.ts` regenerated.
- Review: no new tables (only new columns: taxi flag, prospect info, lineup edited_by/edited_at; contract/expansion player ids changed to text). The default-team-name functions are locked to the server. Commissioner lineup tools check commissioner; dynasty ranks, Draft Desk and Scouting "My team" check league membership; the view-only team screen can't edit. The dynasty weekly report goes through `notify()`. No name matching of players, secrets, Node-only code, hardcoded colors, auto sign-out or betting wording (draft pick chances are labeled a model, not odds).
- Minor: `getCommishLineups` (Commissioner Lineups) passes its input through without a Zod check; it's behind the commissioner check, so low risk.
- CI: every push on 11-19 passed tests and typecheck (latest `994d099`).

## 2026-11-19 — Nightly check: 11-18 changes not logged below

- All of today's feature work (power rankings rework, pickups rework + League wire, usernames on matchups/scoreboard/standings, Dynasty menu + home card + rebuilt write-ups, Team needs, backup-QB projection fix, daily-sport dynasty part 1 incl. rookie picks in trade grades) is logged in its own entries at the bottom of this file.
- Not logged elsewhere: Lovable applied the League pickups switch as `0262_0261_league_pickups_pref` (a second copy of 0261, safe to run twice); journal + snapshots in order; `src/integrations/supabase/types.ts` regenerated by Lovable. `999773b` and `1ec6f2e` are merges.
- Review: no new tables (only the `league_pickups` column on notification_preferences). League pickup alerts go through `notifyLeaguePickup` inside `notify.server.ts` (respects the switch, quiet hours and the burst cap, saves to Activity). Starting a daily rookie draft and setting a manual rookie order check commissioner; Dynasty HQ reads check league membership. No name matching of players, secrets, Node-only code, hardcoded colors, auto sign-out or betting wording.
- Minor: the three new daily-dynasty server functions in `dynasty.functions.ts` pass input through without a Zod check (they're behind sign-in + member/commissioner checks, so low risk); worth a Zod uuid check next time that file is touched.
- CI: every push today passed tests and typecheck (latest `55e6b56`).

## 2026-11-18 — Nightly check: 11-17 changes not logged below

- All of the 11-17 phone-session work (Spin Draft + multiplayer games, Playoff Leagues steps 1–4, dynasty draft audit, draft room speed + look, Chrome look + card close-up, superflex lineups, after-the-startup-draft fixes incl. IR that sticks, Dynasty HQ upgrade) is logged in its own entries at the bottom of this file.
- Not logged elsewhere: `768bad9` the 2-second league settings cache in `engine.server.ts` now keeps only finished answers, so one request never waits on another's database lookup (a shared in-progress lookup can hang on Cloudflare Workers). `8624a05` Start reads league settings fresh (clock / late clock / rounds saved a moment ago always count), plus more draft-night simulation checks (head start, late clock, forced autopick races, Finish draft, pick at the buzzer). `88099b4` launch admin wording ("everyone gets their own N-pack box"). `22882f7`, `0cad891`, `f23f882` are type-only fixes.
- Lovable applied the database changes: `0256_apply_pending_0253_0255` (marker for games rooms, playoff leagues, spin scores), `0258_0257_drafts_one_per_league` and `0260_0259_dynasty_value_history` (second copies, safe to run twice). Journal + snapshots in order; `src/integrations/supabase/types.ts` and `src/routeTree.gen.ts` regenerated by Lovable.
- Review: new tables `games_rooms` (RLS, players-read-their-rooms policy, grants), `nfl_playoff_field` (RLS, public read, grants), `games_spin_scores` (RLS on, no access except the server — written only by `submitSpinScore`) and `dynasty_value_history` (RLS, service-only policy). New alerts (playoff league start/results, dynasty weekly report) go through `notify()`. No name matching of players, secrets, Node-only code in the app (`node:fs` only in a test file), auto sign-out or betting wording.
- Minor: the new position colors on the draft board (`draft/grid.tsx`), Players screen photo rings (`_league/players.tsx`) and the Spin Draft team banner use `violet` / `sky` / `text-white` classes instead of tokens — same colors the draft chips (`POS_ACCENT`) already used; not a bug.
- CI: `e85d4dd` (Dynasty HQ upgrade) failed typecheck; fixed by the next push `f23f882`. Latest `7bb3fa3` passes tests and typecheck.

## 2026-11-17 — Nightly check: 11-16 changes not logged below

- All of the 11-16 phone-session work (Cards 3.0 Look Lab rounds, Card Room rounds 1–6, Cards 3.0 built for real + for everyone on the LED stage, launch pop-up + free launch box, opening stage cleanup, card screens overhaul, PPR + TE premium scoring fix, Card Pay + launch walkthrough + store packs) is logged in its own entries at the bottom of this file.
- Lovable applied the database changes as second copies with the comments stripped: `0246_0245_gift_box_juiced`, `0248_launch_boxes` (copy of 0247), `0251_big_balls_ppr_te_premium` (copy of 0249) and `0252_card_pay` (copy of 0250). Each is safe to run twice (if-not-exists / create-or-replace / on-conflict, and the Big Balls scoring update sets the same values). Journal + snapshots in order; `src/integrations/supabase/types.ts` regenerated by Lovable.
- Review: no new tables. New server functions check sign-in, and the admin switches (Card Pay settings, Cards 3.0 live, launch admin, ESPN season re-score) check site admin. `card_pay_award` / `card_buy` are service-role only, and Card Pay can't pay twice for the same card + game. Terms updated and date bumped for Card Pay. No name matching of players, secrets, Node-only code, auto sign-out or betting wording ("odds" is the shown pack odds; BB Points say "no cash value").
- Minor: `matchupOpponent` (engine.functions.ts, faster matchup opens) passes its input straight through instead of a Zod check, and puts the team id into a database filter string. It's limited to leagues you're in and only returns an opponent id, so low risk; worth a Zod check (uuid) next time that file is touched.
- Minor: new full-screen card stage / Card Room / launch overlays use `text-white` / `bg-black` / `bg-[#07080c]` instead of tokens — same pattern as the pack stage (always dark); not a bug.
- CI: `9118ef2` (card screens overhaul) failed; fixed by the next push `859c8aa`. Latest `5693e6d` passes tests and typecheck.

## 2026-11-15 — Nightly check: 11-14 changes not logged below

- All of the 11-14 phone-session work (commish member tools, draft lottery reveal, startup pick trading, league settings rebuild, dynasty/superflex mock drafts, mock drafts in the real draft room, draft board export, scheduled draft time + auto-start, two-speed clock, draft night fixes rounds 1–5, autopick, draft deep audit, hobby boxes, gift boxes + juiced switch) is logged in its own entries at the bottom of this file.
- Lovable applied the database changes: `0242_apply_pending_0240_0241` (marker for hobby boxes + draft realtime) and `0244_0243_gift_boxes` (a second copy of 0243; every line is "if not exists"/"drop if exists", so running it twice is harmless). Journal + snapshots in order; `src/integrations/supabase/types.ts` and `src/routeTree.gen.ts` regenerated by Lovable.
- Review: new table `pack_boxes` has RLS, a read-own policy and grants; `pack_box_buy` is service-role only. Draft alerts go through `notify()`. No name matching, secrets, Node-only code or auto sign-out.
- Issue: with the gift box "Show that it's juiced" switch off, the boosted odds still apply but aren't shown, while the Terms say a gift box's better odds are "shown on the gift". Proposed Terms wording fix on branch `nightly-fix/2026-11-15` (not merged).
- Minor: new full-screen overlays (box opening, gift pop-up, league rules sheet) use `bg-black` / `text-white` tints — same pattern as the pack stage; not a bug.
- CI: two pushes failed typecheck (`b2d8063`, `c0238e9`), each fixed by the next push (`0ea2d52`, `938db91`). Latest `d60bbfc` passes tests and typecheck.

## 2026-11-14 — Nightly check: 11-13 changes not logged below

- All of the 11-13 phone-session work (card trading, dynasty audit + startup pick trading, Team/Player packs, pack opening v3 + tuning + looks, packs as rewards, App Store Kit refresh, quieter mint/serial, finish-a-pack-later + gift packs + admin search) is logged in its own entries at the bottom of this file.
- Lovable applied each day's database changes with marker migrations: `0232_apply_pending_0231` (card trading), `0235_apply_pending_0233_0234` (startup pick owners, pack types), `0237_apply_pending_0236` (pack rewards), `0239_apply_pending_0238` (pack resume + gift packs). Journal + snapshots in order; `src/integrations/supabase/types.ts` regenerated by Lovable each time. The resume/gift features are now live (no longer waiting on the `resumeReady()` probe).
- Lovable (`05936f5`, `ee0bd1d`) bumped the build tool `@lovable.dev/vite-tanstack-config` 2.26.5 → 2.27.1 (package.json + bun.lock). No app code change.
- Review: new tables (`set_card_history`, `card_trades`, `card_trade_items`, `card_trade_listings`, `card_wishlist`, `startup_pick_owners`, `pack_reward_log`, `pack_gifts`) all have RLS, policies and grants. New notifications go through `notify()`. Minor: a few new decorative overlays on the pack stage (`pack-opening.tsx`, `live-pack.tsx`, `targeted-packs.tsx`) and the App Store Kit preview use `text-white` / `bg-black` tints instead of tokens — same pattern the pack stage already used; not a bug.
- CI: every push on 11-13 passed tests and typecheck (latest `3fd42b5`).

## 2026-11-13 — Nightly check: 11-12 changes not logged above

- Lovable (`f6317d4`, `0d73744`, `f9bfc8d`, `656e47f`, `2d784f6`, `a46d097`) — **chat/DM photo privacy**: migrations `0228_chat_photo_owner_check` (a chat or DM message can only carry a photo path in the sender's own `<user id>/` folder), `0229_chat_photo_owner_check_tidy` (drops the edit guards from 0228, since members can't edit messages) and `0230_chat_photo_upload_own_folder` (chat-images uploads must land in the uploader's own folder). Journal + snapshots added in order. Rule noted in `src/components/chat/AGENTS.md`. Every upload in the app (chat room, punishment proof) already uses `<user id>/…`, so nothing breaks. `src/integrations/supabase/types.ts` and `src/routeTree.gen.ts` were regenerated by Lovable (this replaces last night's hand-edits for `/lab/compare` and `/stream/out`).
- `faf1571` Power rankings v2: old power-score tests ported to the new model (tests only).
- `b455241` Trade list import: explicit types for the preview and import results (typecheck fix for `6ee2724`).
- CI: `533561e` and `6ee2724` failed on their own and were fixed by the next push each time (`faf1571`, `b455241`). Every later push passed tests and typecheck (latest `830a3da`).

## 2026-11-12 — Invite / share links use bbsports.app + join page fixes

- `src/lib/app-links.ts`: `SHARE_ORIGIN`, `shareLink`, `inviteLink`, `inviteCodeFrom` (tests in `app-links.test.ts`). Invite sheet and chat "share outside / copy link" now always build https://bbsports.app links instead of `window.location.origin` (which gave the Lovable/wrapper address).
- `/join`: code entry box when there's no code (the onboarding "Join with a code" tile used to land on "invite isn't valid"); already a member → opens the league straight away; signed-out Sign in keeps the invite as the return path.
- `/login`: phone-browser visitors from an invite see "Get BB Sports" + their invite code.
- `public/_headers`: JSON content type for `/.well-known/apple-app-site-association`. The file itself is NOT added yet — waiting on Cory's Apple Team ID + bundle ID, then Universal Links get turned on in Median App Studio (needs a new App Store build).

## 2026-11-11 — Power rankings v2 (model + write-ups)

- `src/lib/power-score.ts` rewritten (pure, tests in `power-score.test.ts`): `scheduleMetrics` now takes an options object and returns all-play, expected wins, luck, points against, opponents' average, opponents over their average, close-game record, next-3 and rest-of-season schedule. `powerScores(teams, gamesPlayed)` = rating / résumé / outlook / form with stage-based weights; returns z and parts per component. `cleanPowerStats`, `rankOf`, `ordinal`, `luckLabel` added.
- New `src/lib/power-notes.ts` (pure, `power-notes.test.ts`): `assignAngles` moved here (old `power-angles.test.ts` removed), plus `checkNote` / `checkAll` / `checkIntro` / `fallbackNote`.
- `src/lib/team-strength.ts`: new `lineupLosses` + `SIDELINED`, optional `losses` on TeamStrength. `team-strength.server.ts` loads the last 4 weeks of `lineups`/`lineup_slots` to know who each manager starts and sets `losses` per team.
- `src/lib/power-rankings-ai.server.ts` rewritten: `gather()` keeps its old fields (playoff-odds.server reads `inputs[].strength`, `facts.team`, `scoreOf`, `games`, `regularWeeks`, `fieldSize`) and adds rating/allPlay/projWinPct/sched per team. Writer can no longer move teams. Claude Sonnet first (ANTHROPIC_API_KEY, counted against the Big Baller monthly cap), Lovable gateway fallback.
- Migration `0227_power_ranking_stats` (journal + snapshot): `power_ranking_entries.stats jsonb`. Inserts retry without `stats` if the column isn't there yet.
- UI: `components/league/power-stats.tsx` under each note on `/rankings` and the home Power tab. `saveRankingWeek` keeps stats through commissioner edits.
- Could not run vitest/tsgo in the phone session (no node_modules); the three pure test files were run with `bun test` and pass. CI will typecheck.

## 2026-11-12 — Nightly check: 11-11 changes not logged above

- `4a4e12f` Make a post: `post-request.ts` now finds player names inside an ordinary sentence ("make me a post for kaleb johnson, corey kiner, and audric estime being the best waiver pickups" finds all three) by looking for the longest run of words that is a player; "should i start X or Y" reads as start/sit. Names still resolve to player ids from the pool. Tests in `tests/post-request.test.ts`.
- `e1f7927` Stat sheet: its color added to the player tile tones in `graphic-players.tsx` (one line).
- Note: `src/routeTree.gen.ts` was hand-edited twice (`accf2a5` for `/lab/compare`, `2c807c0` for `/stream/out`). CLAUDE.md says never edit it; CI passes and Lovable should regenerate it in its own format on the next build.
- CI: all of the day's pushes passed tests and typecheck (latest `2c807c0`).

## 2026-11-11 — Nightly check: 11-10 changes not logged above

- Lovable (gpt-engineer-app bot) restored the Lab D/ST + K streaming code in `src/lib/stream-plan.ts` (`playoffDefenseBoard`, `streamPlan`). The TikTok LIVE days change (`3a95d64`) had replaced those exports with the LIVE schedule, which broke the Lab screens until the restore (`bca5e3b` / `aa80750`). Lovable also added a note to `src/lib/AGENTS.md`: that file holds both features — never drop either set of exports.
- Lovable regenerated `src/routeTree.gen.ts` to add the new `/games/career` page and the `api/public/hooks/espn-sweep` hook (generator's own output; same routes as the code).
- Lovable widened `MoverWindow` in `src/lib/lab-boards.ts` to allow a 2-week window (typecheck fix).
- Lovable applied the database changes for 0221–0224 (ESPN sweep cron, calendar Scheduled status, TikTok 5-minute times, Big moments X only) with marker migration `0225_apply_pending_0221_to_0224` (journal + snapshot included).
- Note on ESPN roster sync (`espn-roster-sync.server.ts`, from the part R sweep): players are now matched by ESPN id first; the old name match is only a fallback when the id lookup misses.
- CI: four pushes on 11-10 went red mid-day (`7df2c50`, `a77ea61`, `711f6d2`, `2e3bb5f`); the latest push (`9d018e2`) passes tests and typecheck.

## 2026-11-10 (part Z): "Make a post" from a message + "Why these picks"

- New pure `components/creator/post-request.ts` (tests/post-request.test.ts): `topicFrom` (keyword → template, most specific first), `nameChunks` (splits on , and & vs or / and drops filler/topic words), `matchName` (full name → last name → first name → first-initial + last → contains → close spelling within 1–2 edits; a fantasy-relevant player beats an obscure namesake; otherwise returns up to 4 options — never guesses), `parseRequest`, and `selectionBrief` (per player: points for / context / against from waiverBoard reasons, openingFor, forecast support/against/risks, matchupLine/formLine/usageLine (now exported from post-brief.ts), recentJob snaps/shares, lock/borderline, rostered/started, market, injuries; runs the topic's own buildSlate over the full pool to say whether the model agrees and to take its call/why; START/SIT for start_sit pairs).
- `components/creator/make-post.tsx`: `MakePost` box (top of the builder: type, Enter or Make it; tap-to-choose for unclear names, topic chips if no topic word) and `SelectionCase` panel ("Why these picks": per player call, Model agrees / Your call, expandable points). graphic-builder `buildFromMessage` sets template, ids, week (last week for recaps), calls, whys, start/sit groups; toast flags picks the model wouldn't make. Nothing saves or posts by itself. No model/API calls.

## 2026-11-10 (part Y): Talk-over backgrounds (TikTok green screen) for every content type

- New `components/creator/talk-board-model.ts` (pure, tests/talk-board.test.ts) + `talk-board.tsx` (canvas painter `paintTalkBoard` 1080x1920 and `TalkBoardPanel`: page tabs, Save, Save all → camera roll in the app, zip on web).
- A board = overview page (every player/item: headshot, name, call pill, meta, big number, key fact) + one fact sheet per player (two-line name, headshot, big number + its context line, week-by-week bar chart from `cardTrend`, fact cells from `cardFacts` over the card's sections, the why/take). Info stays in the top 60% (overview, y ≤ 1150) / 66% (player sheet, y ≤ 1264), below the status zone, min type 26–28px on the 1080 canvas; bottom is left dark for the creator and TikTok's caption.
- Data is only what the post already has: `cardContext` headline + sections, `config.calls` / `whys` / the take, `playerPhotoSources`. Wired into graphic-builder (all 19 NFL topics, incl. game mode), trade-post (`tradeBoard`: verdict + value split, per-player projections) and app-post (`appBoard`: lists, scoreboards, big moments, features). No new fetches, no person's name, no betting numbers. Not part of the calendar approval/export flow.
- Rendered and checked in headless Chrome with sample data (fonts fell back there; real Bebas Neue / Barlow load in the app).

## 2026-11-10 (part X): Becoming a Baller — randomness and depth (same loop)

- Engine (`src/lib/games/career/career.ts`, pure, seeded): hidden `potential` + `scoutGrade` at the draft (`gradeOf`, `potentialMult`, `potentialShown`, reveal after 3 seasons); `train` takes `mode` "safe" | "push" (default safe for old saves) — `trainingPreview` for the screen; natural summer growth for players under peak (`summerGrowth`); injuries each season (`rollInjury`, durability skill lowers the risk; `share` scales the stat line via `scaleLine` and your team impact; lasting losses in `state.loss`); one offseason event (`makeEvent`/`resolveEvent`: legend camp, new coach, extension, holdout, mentor, endorsement, injury scare, trade rumors); trades (forced, rumors, `requestTrade` → `tradeOffers` → `tradeTo`); offers have `kind`/`pitch`/`incentive`/`countered` and a `counter` action (raise or pull; never zero offers); award races vs that season's real players (`candidates`, all-league slots per type; MVP winner named only from `pack.mvp`); `SeasonRecord.notes` (signature game, milestones, real career totals passed), `injury`, `share`. New actions: event, requestTrade, tradeTo, counter.
- `replayCareerCounted` stops at a step an old save can't apply; the screen trims the save to that point (old careers keep loading, results re-roll under the new engine).
- Screens (`career-game.tsx`): potential + injuries in the header, scout grade on draft night, season story on the season card, offseason news, event card, trade picker + Request a trade, Safe drills / Push it, offer type + bonus + Counter, potential/injuries/trades on the retired screen.
- Tests added in `career.test.ts` (run on plain Node here; CI runs them with Vitest). No migration.

## 2026-11-10 (part Y): Projections follow a new starting QB (trade, signing, starter back)

- New layer `applyQbSwitch` in `projection.server.ts` (runs in `rebuildProjections` after hand-offs/backup-QB; factor flag `qbSwitch`, contribution key `qbSwitch`, judged by `checkFactors` like `qb`; label "New starting QB" in the engine panel).
- Starter = the available QB Sleeper projects highest (≥ 8 pts) — the market decides, we don't guess. Fires when he isn't the QB who took the dropbacks in the team's latest game (`lastTeamStarters` in `qb-splits.server.ts`, from nfl_game_lines; skipped if those lines are 4+ weeks old). The exact injured-starter case `applyQbChange` handles is left to it.
- Each WR/TE/RB: receiving scaled by `qbSwitchMultiplier` (pure, `projection-context.ts`, tested): his own PPR-receiving rate with the new QB vs with the QB who's been throwing (QB splits), weight games/(games+4), the rest from the splits outlook; half the move when Sleeper's number is in; capped ±20%. Note on the projection says the basis.
- Real-data check (nflverse): Jefferson +14%, Addison +17%, Hockenson +20% (cap) for Cousins replacing Wentz.
- `sleeper.server.ts` player sync now also rebuilds projections when a player's team changes (was injury status only), so a trade shows up on the next sync.
- What's New line added.

## 2026-11-10 (part X): ESPN scoring sync can no longer wipe receiving scoring

- Symptom: QB splits showed Justin Jefferson at 0.4 pts/game with Cousins (really 21.9). Reproduced from the nflverse logs: the numbers match scoring with `rec`, `rec_yd` and `rec_td` all at 0 — the featured league's stored rules. The nightly ESPN scoring copy (added 11-09) writes every rule it can't find in ESPN's reply as 0.
- `espn-scoring.ts`: reads ESPN's per-position values (`pointsOverrides` by lineup slot) when an item has no main value; a whole group ESPN doesn't send (passing / rushing / receiving) is left as it is; core yardage/TD rules are never written as 0 (keep current, or the default if already wiped); a wiped receiving group also gets 1 per catch back. Each guard is reported in a new `kept` list.
- `syncEspnScoring` returns `kept`; Admin → Health "Match ESPN scoring" shows those lines in yellow. Tests in `espn-scoring.test.ts`.
- To repair the league now: Admin → Health → Match ESPN scoring (or wait for the nightly check).

## 2026-11-10 (part W fix): pages crashed on computers ("cannot add postgres_changes callbacks … after subscribe()")

- Cause: the new desktop rail mounted a second `ChatTabBadge`; both called `useUnreadChat`, which opened a Supabase channel with the same name — Supabase returns the already-subscribed channel and `.on()` throws, so every page hit the error screen on a computer. Phones/app were not affected (the rail's links only mount on desktop).
- Fix: rail no longer shows the unread badge (the top bar has it), and `chat-unread.ts` now gives every badge's channel a unique name (`…-${seq}`) so a second badge can never crash a page again.

## 2026-11-10 (part X): Waiver posts understand injury openings

- Cause: `waiverBoard` skipped every `fillIn` (backup starting because the lead is out short-term) and `hasJob` needed past touches — so the week's top adds (backups whose starter just got hurt) never made a waiver post.
- New `openingFor(p, roles, players)` (waiver-picks.ts, tested): RB/TE/QB = depth #2 behind a lead who is out/doubtful/questionable, or the new #1 with the old lead on IR; WR = #4 behind an injured top-three WR, or top-four with a 10+ ppg teammate on IR. An opening counts as the job (and as a role change); a questionable lead only opens it when market heat ≥ 0.4.
- Opened players are projected at INHERIT share (QB .85 / RB .7 / TE .6 / WR .5) of the lead's max(perWeek, ppg) (×0.8 when the lead is questionable), still subject to the floor / reach bars; +9 (out) / +10 (IR) / +4 (questionable) score; reason "next up with X out / doubtful / banged up" or "takes over with X on IR". Fill-ins now make waiver posts only through an opening; rest-of-season posts still exclude them.
- Limitation: needs the starter's status on the injury report (or a strong add wave for questionable). A starter hurt Sunday with no tag yet isn't detected from the report alone.

## 2026-11-10 (part W): Desktop layout for bbsports.app (phones and the app unchanged)

- **Gate:** new `desk:` variant in `src/styles.css` = `(min-width: 1024px) and (hover: hover) and (pointer: fine)` and not `html.median-native`. `src/lib/desktop.ts`: `DESKTOP_QUERY`, `useDesktop()` (matchMedia + watches the Median class), pure `railVisible(path, signedIn)` (tested in `desktop.test.ts`). Every desktop change is `desk:`-prefixed or behind `useDesktop()` — no plain `lg:`.
- **Shell:** `components/desktop-rail.tsx` — fixed left rail (brand, `WorldToggle vertical`, My Day / Matchups / Chats / BB Points). `__root.tsx` wraps the outlet in `RailFrame` (`desk:pl-60` when the rail shows). `AppTopBar` hides the section tab row and brand on desktop. League and Lab bottom tabs become a tab strip under the top bar (`desk:order-1`, main `desk:order-2`); Lab "Tools" opens as a right side panel on desktop.
- **Widths:** Live `desk:max-w-5xl` (`wide` prop → 6xl), Cards/Predict/Points/Shop/Picks 5xl, Lab 6xl, Status 4xl, Stubs 3xl, Games 2xl (`deskWide` → 5xl on Games home).
- **Screens:** Fantasy home two columns (split after the Breaking News group, so phone order is unchanged); scoreboard 2 rows across (premium list) / 4 boxes (grid); game page shows linescore + team stats + leaders in a sticky right panel beside the play feed (mounted only on desktop); trade calculator sides left / verdict right; packs store pack + buttons left, vault/guarantees/top pulls right; card locker 5 across, binder 6; Games dailies wrap into a grid, shelf 4 across; Lab workspaces 3 across; Start screen cards side by side. Pointer cursor, hover tints and thin scrollbars on desktop only.
- What's New line added. Rule added to root AGENTS.md. No migration, no data or behavior changes.

## 2026-11-10 — Nightly check: 11-09 changes not logged above

- Lovable (gpt-engineer-app bot) applied the database changes from parts A–H and R: `0218_apply_pending_0210_to_0217` (marker `SELECT 1`; runs 0210–0217 — season finale, brackets, growth, keepers, chat polls/stubs, Games) and `0220_apply_pending_0219` (runs 0219 chat mutes). It regenerated `src/integrations/supabase/types.ts` for the new tables and rewrote `src/routeTree.gen.ts` in the generator's own format (replacing the hand-added route entries; same routes).
- Lovable also widened the preview-host check in `src/integrations/supabase/previewAuthStorage.ts` (accepts `live--<id>` preview hosts). Its own file; no app change.
- Nightly review: CI green on the latest push (`a3e8ed0`); two short-lived typecheck failures (parts S and T) were fixed by the follow-up commits. New tables all have RLS + policies/grants (`games_grid_answers` is server-only by design). No secrets, Node-only imports in server code, auto sign-outs, betting wording or name-based player matching found.

## 2026-11-10 (part W): Smarter players on social graphics (real-play gates + other managers' adds)

- **Other sports (NBA/NHL/MLB/college) fantasy posts** — `fantasyRows` in `app-post-builders.ts` (pure, tested in tests/app-posts.test.ts) now requires every pick to `playsNow` (healthy, 5+ GP, played within STALE_DAYS (NBA 6 / NHL 7 / MLB 5 / college 10), 3+ games in 45 days, a game in the next 7 days, minutes ≥ MIN_USE (NBA 20 / NHL 12) and not down 30%+ vs before) and be `rosterWorthy` (our model's value above the 12-team waiver line, `trade` > 0, or Lab rank inside 80% of DEPTH). "Hottest" also needs a real jump (HOT_BUMP, NBA +4). "Pickups" are scored mostly on our numbers (trade value, last 5 vs season, rising minutes) plus ESPN's roster change this week (other managers adding) as a vote, never a pass; players being dropped (change ≤ −5) are out; the row shows "+N this week". Optional fields, so old callers still work.
- `LabDailyPlayer.lastPlayed` (lab-daily.ts / lab-daily.server.ts) added; `dailyPool` in content-calendar.server.ts now passes rank, recent, lastPlayed, change, next, use, trade; `buildAppSlot` passes `{ sport, today }`.
- **NFL waiver posts** — `waiverBoard` takes `opts.market` (`MarketSignal { adds, change }`): Sleeper trending adds (48 h) + ESPN week-over-week roster change, read once per fill by new `nflMarket()` (content-calendar.server.ts; keyed via LabPlayer.sleeperId / espnId; either source failing is skipped). `marketHeat` 0–1 adds up to +14 score and a "up N% in rostered leagues this week" / "one of the most-added players" reason; a heat ≥ 0.3 can stand in for a role change on a <3% rostered player. All existing bars (available, real job, startable) still apply — tested in tests/waiver-picks.test.ts. Plumbed through `SlateContext.market` (post-brief.ts), `pickSlate` (content-picks.ts), `buildSlot`.
- Posts already filled keep their players until someone taps New picks; posts filled from now on use the new rules. No migration.

## 2026-11-10 (part V): X auto-posting hardened + Approve all

- **Backup trigger:** `kickXPublisher` (content-calendar.server.ts) runs from `refresh-scores` every minute (background via `runInBackground`, inline after the scores pass when there's no background slot). One head count when nothing is due; otherwise `publishDue` under the same `social-publish` job lock. Approved X posts no longer depend on the `social-publish` cron alone.
- **Upload:** `x-post.ts` sends `media_type` with the JSON upload and falls back to multipart form data on 400/415/422. Failure messages now carry X's own detail (`xErrorDetail`), name upload vs post, and spell out credits / Read+Write permission / duplicate. New `checkXAccount` (GET /2/users/me, reads `x-access-level` → flags read-only tokens) + pure `readAccountCheck`. Tests: `tests/x-post-errors.test.ts`.
- **Retry:** `retryFailedX` puts last-week failed X posts back to approved (Missed ones move to now; ones without a saved graphic go back to ready) and runs publishDue. Server fns `checkXConnection`, `retryFailedXPosts` (admin).
- **Calendar UI:** the three conditional banners are replaced by one always-on admin `XStatus` panel (working / reason, keys, poster last run, last post on X, latest failure reason, Check X, Retry N).
- **Approve all (follow-up):** the button is "Approve today's X (n)": every X post for today (Eastern) in planned/ready/submitted that isn't over an hour past its time. Planned (unfilled) ones are filled first via refreshCalendarItem, then the run walks them; ones that still can't be filled are listed in the summary. TikTok stays in Review. The card shows whenever either list has posts.
- **Approve all:** the approval-queue card has Review and Approve all. Approve all (askConfirm) walks the queue in the editor with `auto`: waits until the post's facts have loaded and held still 1.5 s (gives up after 30 s), approves it as it stands (no clipboard/Photos for hand-posted TikTok), logs problems and moves on; summary toast at the end; Stop closes the run.
- No migration.

## 2026-11-09 (part U): Scoring banners + video review labels on play cards

- **Scoring banner:** pure `src/lib/score-banner.ts` (tested): `scoreBanner(sport, play)` → label + points for football (Touchdown / Field goal / Safety / 2-pt conversion; extra points stay plain), NHL (Goal / Power-play / Shorthanded / Empty-net; shootout goals none), soccer (Goal / Own goal / Penalty goal), MLB (Solo homer / N-run homer / Grand slam / Run(s) score). Basketball and UFC never get one. `touchdownHeadline` ("12-yd TD pass", "11-yd TD run", "42-yd interception return TD") replaces the card headline under a Touchdown banner (`resultHeadline` unchanged — its test still holds). `PlayRow` draws a solid `bg-primary` strip (icon, label, +points, team logo + code) above the card, a primary ring/rail and `bg-primary/10`; the latest card animates once (`.score-banner-live` in styles.css: pop + 2 light sweeps; off under reduced motion). Share badge uses the banner label.
- **Video reviews:** pure `src/lib/play-review.ts` (tested). `reviewTimeouts(plays)` marks a timeout as a review when it or a same-period neighbor carries replay wording ("Replay Official reviewed", "challenged", "upheld", "reversed", "ruling stands"), with the result. Computed once in `live.$gameId.tsx` over the full play list and passed as `PlayRow review` (string, memo-safe). Headline: "Play under review" / "Video review — call reversed" / "Video review — call stands", Tv icon, warning color. League-feed stoppages that say "Video review" are caught by `isReviewStoppage`. Real plays whose call was reviewed get a "Reviewed · reversed/stands" chip (`reviewedPlay`). TV timeouts after scores stay plain timeouts.
- **League feeds:** NBA `instantreplay` actions now read "Video review — call reversed (Lakers coach's challenge)" (playType "Video Review"); NHL stoppages with `video-review` / `chlg-*` reasons read "Video review" / "Video review (Bruins coach's challenge: goal interference)".
- No migration. New tests pass on plain Node; CI runs the repo's.

## 2026-11-09 (part T): NBA + NHL plays from the leagues' own feeds; ESPN fresh-copy test

- **NBA plays** now come from `cdn.nba.com` liveData play-by-play (measured elsewhere at ~4-12 s behind the whistle vs ~45 s for ESPN). `src/lib/nba-feed.ts` (pure, tested in `nba-feed.test.ts`) rewrites league actions into the general feed's wording ("X makes 25-foot three point pullup jump shot (Y assists)", "X blocks Y 's 3-foot driving layup", "X bad pass (Y steals)", "X enters the game for Y", free throws "1 of 2", etc.), structured shot fields (`shooting_play`, `shot_made`, `shot_distance`, `score_value`, `assist_name`, court `coord_x/y`) and `wallclock` (league `timeActual`). Blocks, steals and sub-outs are folded into their play; dead-ball team rebounds dropped. Sequence = league `actionNumber`, ordered by `orderNumber`.
- **NHL plays** now come from `api-web.nhle.com/v1/gamecenter/{id}/play-by-play`. `src/lib/nhl-feed.ts` (pure, tested in `nhl-feed.test.ts`) writes sentences with the keywords the hockey code reads (goal, saved by, power play / short handed / empty net from `situationCode`, wrist/slap/snap shot, hit, blocked, takeaway, penalty, shootout). Shot distance from coordinates to the attacked net; shootout goals are not scoring and don't move the score. Sequence = `eventId`, ordered by `sortOrder`.
- **Player IDs:** league IDs are bridged to ESPN athlete IDs by team side + jersey/sweater number from the ESPN summary box score (`espnRosterByJersey` in sports-scores.server.ts, 5-min cache, 1 min while anyone is unresolved) — never names. Ambiguous jerseys stay unresolved (name only, no ID). Guard `identityOk`: if under 60% of named players on a game's league plays resolve, that game stays on ESPN (logged). So headshots, stat lines, Moments, Play Score and fantasy marks keep working on ESPN IDs.
- **Wiring:** `hasFastPlays` = mlb, nba, nhl. `syncFastPlays` → new `syncLeaguePlays` (sports-scores.server.ts). One league read per game every 2 s (`feed-{sport}-pbp:` claim). The league feed only takes a game over from tip-off/puck drop: a game with >3 ESPN plays and no league plays stays on ESPN (play numbers differ and alerts/Moments are keyed by them). If a live game's league feed is silent 3+ min *and* failing, `leagueFeedStalled` hands it back to ESPN (league rows deleted) and it stays there that night. NBA box score cached 60 s per game (`fetchNbaFeed` in fast-live.server.ts); `fetchNhlFeed` added.
- **ESPN fresh-copy reads (test first):** `src/lib/espn-fresh.ts` (pure, tested) + `espn-fresh.server.ts`. Off by default (`site_settings espn_fresh_reads`). While off, live ESPN game syncs sample side by side (one sample per 15 s app-wide, in the background): normal vs `_=`-busted URL, summary or core plays, compared by play count, tallied in `site_settings espn_fresh_test`. Site Admin → "ESPN fresh-copy reads" panel (`components/admin/espn-fresh-switch.tsx`, server fns in site-settings.functions.ts) shows results, a verdict after 40 samples, Turn on/off and Reset. When on, `getJson` in sports-scores.server.ts adds `_=` to ESPN API hosts.
- **Check on the first live NBA game:** shot chart left/right orientation (league `xLegacy` mapped as `25 + x/10`; flip the sign in `courtSpot` if shots show mirrored).
- No migration. Tests/typecheck not run with the repo's tools (no installs here) — all three new test files pass on plain Node with the repo's strict compiler settings; CI covers both.

## 2026-11-10 (part V): 40+ / 50+ yard TD bonuses (ESPN score gap)

- Cory's ESPN league pays bonuses for 40+ and 50+ yard TDs; BB ignored them (ESPN ids 15/16, 35/36, 45/46 were in UNSUPPORTED_NAMES).
- New optional rules `pass_td_40/50`, `rush_td_40/50`, `rec_td_40/50` (league-settings.ts, also in EXTRA_SCORING_FIELDS so any league can set them). Scored in scoring.ts extraParts from Sleeper's stat keys `*_td_40p` / `*_td_50p` (official rows already carry them). They stack: a 55-yarder earns both.
- espn-scoring.ts maps the six ESPN items; live parser (fantasy-live.server.ts boxToFantasyStats) reads "N Yd pass from" / "N Yd Run" scoring plays and writes the same keys, names resolved inside the scoring team + role.
- Tests: espn-scoring.test.ts, tests/fantasy-live.test.ts.
- Did not touch espn-roster-sync (terminal session's ESPN sweep). Still open from the audit: name-based player matching in matchPlayer (should be ESPN id first), and floored "1 point per N yards" items.

## 2026-11-10 (part U): Becoming a Baller, the real core (replaces the key-game prototype)

- Cory: the key-game preview wasn't the idea. The game is Build-a-Baller turned into a career: pick attributes on the wheel, get drafted by a real team based on how good the player is, play seasons, pick a new team every few seasons, retire. "Revised core" section added at the top of the plan doc.
- Removed: `src/lib/games/career/key-game.ts`, its test, `components/games/career/key-game-proto.tsx`.
- New `src/lib/games/career/career.ts` (pure) + `career.test.ts` (7 tests over real packs, all five sports). builder.ts now exports overallFrom, seasonLine, leaderMark, IMPACT, AWARDS, AwardNames, nearest (no behavior change).
- New `components/games/career/career-game.tsx` at `/games/career?sport=&v=` (route rewritten): intro, new career (name, number, draft class), draft night reveal, hub, season card, offseason training, free agency offers, retirement page; Send to chat on draft, seasons and career. Saves are device-local (`bb-career:<sport>:<version>`, pending build in `bb-career-pending`).
- Build-a-Baller result now has a "Become a Baller" card (career sports only). Games home tile for career sports.
- Balance (200 NBA careers): 90+ builds go ~3rd, 80–84 ~17th, 70–74 ~42nd, ~1 in 3 sub-70 builds undrafted; loyal elite careers ~15 seasons, ~1 title, ~0.6 MVP; ring-chasing in free agency wins more.
- No BB Points from careers yet (needs server replay + ledger ref types); the build itself still pays as before.

## 2026-11-10 (part T): Becoming a Baller, key game prototype

- Plan: Claude doc "BB Sports — Baller Career Mode Master Plan". Cory's answers: prototype first; Today careers allowed; number + name + crest for launch; era-scaled contract dollars; open to everyone; keep the quick instant career in Build-a-Baller; 8 chapters; name "Becoming a Baller"; points table as proposed.
- New `src/lib/games/career/key-game.ts` (pure) + `key-game.test.ts` (8 tests, real NBA pack). Balance check over 600 games: random picks win ~35% with bad timing, ~52% average, ~70% perfect.
- New route `/games/career` (`src/routes/games.career.tsx`) and `components/games/career/key-game-proto.tsx`: setup (name, number, 5 style presets, random real matchup), 6 spots with a timing meter, final with box score, grade, moments list, Send to chat. Nothing saved or paid.
- NBA Games page: "Becoming a Baller · Preview" tile above the shelf. `.career-gold` accent in styles.css.
- Next (after Cory signs off on the feel): Phase 1 of the plan — creation, wheel with ceilings, draft, seasons, saves.

## 2026-11-09 (part S): Share anything to chats

- **Core:** `src/lib/chat-share.ts` (pure, tested in `tests/chat-share.test.ts`): `ShareAttachment` (`type: "share"`, 16 kinds), `sanitizeShare` (clamps text/lists, in-app paths only, https/site images, hex colors, uuid leagueId, safe live ids, card art size cap + required fields), previews, `canOpenShare`. `ChatAttachment` now includes shares; `asAttachment` sanitizes on read. Chat list previews and push bodies say "Shared a play: …".
- **Sending:** `src/lib/chat-share-send.ts` `sendShare(target, share, note, me)` → chat_messages / dm_messages (+ dm_threads bump, notifyChatSent). Friends without a DM get one via openDmThread.
- **Sheet:** `components/chat/share-sheet.tsx` — `openShare()`, `<ShareButton share={...} image={...}>`, `<ShareHost/>` mounted in `__root.tsx`. Card preview, recent chats as faces, search over league chats/DMs/groups/friends, multi-select, note, Send; with nothing picked: Share outside (item image or system share) and Copy link. Replaces `u=me` in paths with the sender's id.
- **In chat:** `components/chat/share-card.tsx` — one card layout driven by sides/rows/columns/stats/art; live games poll `sport_games` (20 s while live, stops at final); private-league items show "Snapshot · not in your leagues"; real card art for Cards/Moments inside an error boundary. In `chat-room.tsx`, tap opens the item, long-press opens reactions/reply; replies and the reply chip show the share title.
- **Entry points:** live play cards (`PlayRow` new `gameId`/`competition` props), game header (both designs), box score graphic sheet ("Send to a chat": top performers or one player's line), fantasy matchup (`scores.$week.$home`), My Team (`roster.tsx`), trade offers (`offers-tab.tsx`, note never shared), public trade calculator image dialog (`sharePath` prop; admin Trade Lab doesn't pass it), Set Card / Player Card / Moment sheets, pack summary (Send under each pulled card), player card sheet, every Games result (`ResultPanel`), bracket challenges, standings, power rankings, Stubs (seat/note never shared).
- **Celebrations:** `Celebration.share` adds a Send button (new card, level-up, Moment, BB Level, badge, league title).
- No migration. Tests/typecheck not run here (no installs) — pure tests run with plain Node; CI covers both.

## 2026-11-09 (part R): Chats rework (full-screen rooms, new list, mute)

- **Bug fixed:** conversations opened on the oldest message with the typing box cut off. Cause: under the premium design, PullToRefresh's inner div and PageTransition (`flex-1` in a non-flex parent) have no height, so `h-full` on the room resolved to its content height and `main` (overflow-hidden) clipped it. `/chat/*` now renders `<Outlet />` directly in a full-height container in `_league/route.tsx`, without those wrappers.
- **Full-screen rooms:** `/chat/*` hides AppTopBar, SportTabs and the bottom nav (`isChatRoom`). `/chat` and `/friends` hide SportTabs (`hideSportTabs`).
- **ChatRoomView rewritten** (`components/chat/chat-room.tsx`). New props: `variant` (league/dm/group), `title`, `subtitle`, `avatar`, `profileUserId`; the `header` prop is gone (both callers updated). Own header (back, avatar, name, Online / Active Xm ago, ⋯ menu: search, profile, mute, report, block). Runs from pure `src/lib/chat-layout.ts` (tested in `tests/chat-layout.test.ts`): names + one badge on the first message of a run (league/group only, none in DMs), times only after 15-min gaps, smaller day labels, tail corners, Seen line, typing dots, + tray for photo/GIF/player/poll/taunt, send button inside the input. App posts (team_name "League") render as announcement cards. Pins collapse into one bar that cycles. Read marker is refreshed while the room is open (throttled 4 s).
- **Read receipts / activity:** new `getThreadStatus` (`src/lib/chat-status.functions.ts`): checks `is_dm_participant`, reads other members' `chat_reads` server-side, `social_last_seen` for 1-on-1.
- **Mute:** migration **0219_chat_mutes** (owner-only RLS). `useChatMute` (`src/lib/chat-mute.ts`); `notify.server` `withoutMuted()` skips muted recipients for league chat and DMs (mentions still push). League chat pushes now open the room (`/chat/league/<id>`) instead of `/chat`.
- **Chats list** (`_league/chat.tsx`): one list — league rooms pinned on top, DMs/groups below, unread bold + dot (`useChatReads` in chat-unread.ts; `useLeagueRooms`/`useChatThreads` now return `lastUserId`), one search, People button, compose sheet (friends → `openDmThread`, New group). Inbox tab removed (the top-bar Inbox already shows trades, invites, requests, activity). `/friends` is now titled People with a back button.
- **Chat icon badge** now counts unread chats only (requests/follows stay on the Inbox icon) and only marks the league room read when that room is open, not when the Chats list is.
- Premium CSS: `.chat-bubble` drops the gold button glow.
- Not run here: tests/typecheck (no package installs in the phone session) — CI covers both.

## 2026-11-10 (part R): ESPN auto-sync sweep (trades graded, pickups/drops, lineups)

- New pure `espn-sweep.ts` (+ test): detectTrades / tradeKey / lineupKey. New `espn-sweep.server.ts` `sweepEspn()`: preview vs ESPN → record + grade trades (league_trades source espn, publishTradeNews with pre-trade rosters) → `writeRosterChanges` (extracted from applyEspnRosters) + one league_transactions line per team ("Team: Added X · Dropped Y (on ESPN)") → mirror lineups only for teams whose ESPN lineup changed since last sweep / roster changed / new week. First sweep aligns only (no trades).
- `previewEspnRosters` now matches by ESPN player id first (espnPlayerMap), name fallback.
- Hook `api/public/hooks/espn-sweep` (requireJobToken + runJob) and migration 0221 (cron :03/:13/…/:53). Admin: ESPN roster sync panel → "Auto-sync with ESPN" (on/off, Sync now, last sweep result) via getEspnSweepStatus / setEspnSweepOn / runEspnSweepNow.

## 2026-11-09 (part Q): X posts can't sit silently "approved"

- `publishDue` now looks back 7 days (was 6 h, limit 20): an approved X post past its window is marked Missed and pushed instead of silently staying "approved" forever when the poster didn't run in time.
- `getContentCalendar` (admin) returns `publisher` (job_locks social-publish last_run_at / last_result). If it hasn't run in 10 min and approved X posts are due, opening the calendar sends them (publishDue). Calendar shows a red "X auto-poster isn't running" or "last run failed: <reason>" banner.

## 2026-11-09 (part P): Featured league scoring follows ESPN; stale-build auto reload

- Cause of BB vs ESPN gaps (wk 10: Chase +1.0, Eagles D/ST +2.0): the featured league's scoring_json never had ESPN's extra rules (receiving-yard game bonus, D/ST yards-allowed brackets). Nothing copied ESPN scoring into it.
- `espn.server.ts`: `EspnLeague.scoringItems` (from mSettings scoringSettings). Pure `espn-scoring.ts` (+ test): `scoringFromEspn` maps ESPN stat ids → ScoringRules (missing = 0), TE premium from slot-6 override, exclusive 100-199/200+ bonuses turned into our stacking ones, per-N-yard items as per-yard rates, every D/ST TD type → def_td; returns changes + ESPN rules we can't score (40+/50+ yd TD bonuses, return yards).
- New optional `def_pa_22_27` (ScoringRules; scoring.ts exact + projected brackets): when set, 18-21 uses def_pa_18_27 and 22-27 uses it. Unset = unchanged for every other league.
- `espn-scoring.server.ts` `syncEspnScoring` (writes only on change); runs first in the nightly `runScoringCheck` (result saved as `scoring_check.scoringSync`) and from Admin → Health "Match ESPN scoring" (`syncEspnScoringRules`, site admin, featured league via new `featuredLeagueId()`).
- New `lib/stale-build.ts` (+ test): AppError reloads once (max once a minute) on "Importing a module script failed"/chunk errors, and launch-reset handles `vite:preloadError` — an app left open across a Publish no longer shows "This page didn't load" on the next lazy screen.

## 2026-11-09 (part O): Faster post approvals (review queue, deep links, morning digest)

- `components/creator/content-calendar.tsx`: `ContentCalendar` takes `openPost` / `startReview`. New approval queue (`needsApproval`: ready/submitted, today → +2 days, from its own query `["creator","calendar","queue",…]`), a "N posts need your approval · Review" banner, and `ReviewEditor` that walks the queue in `CalendarEditor` (position "2 of 7", Skip, "Approve & next"; closes with "All caught up"). `CalendarEditor` gains `me`, `position`, `skip()`, and for TikTok posts the admin posts himself (`handPost`: unassigned or assigned to him) approving also saves the graphic (saveImageToPhotos → share sheet → download) and copies the caption (copied before any await so iOS allows it).
- `routes/admin.creator.tsx`: reads `?tab=calendar&post=<id>` or `&review=1` once on mount (window.location, no validateSearch so existing Links stay untyped), opens the Calendar tab and strips the query. A linked post that needs approval opens straight in the editor with the rest of the queue behind it.
- Push paths now deep link: Ready for approval, Approved (to the creator), 20-min reminders, X missed/failed → `?tab=calendar&post=<id>`; Big moment → `?tab=calendar&review=1`.
- `content-calendar.server.ts` `morningDigest()` (in runContentPlan, so ~8:11 AM ET): one push with today's count waiting on approval, opens the queue; once a day via site_settings `content_digest`. No migration.

## 2026-11-09 (part N): Stuck "live" games swept (stale-scores alert)

- Cause: refresh-scores only reads each sport's default board (Premier League for soccer, FBS for CFB) for yesterday/today/tomorrow. Games in other soccer leagues, other CFB divisions, or older days were stored as "in" when someone opened them and never re-read, so they stayed live forever and fired "Live scores are stale" (35 of 35) every hour.
- New pure `src/lib/stale-live.ts` (+ `stale-live.test.ts`): `staleBoards` (one board per sport + competition + day, oldest first, capped) and `abandonedLive` (2+ days old).
- `sports-scores.server.ts` `sweepStaleLive()`: rows `status = 'in'` not updated in 5 min (field sports skipped) → re-read up to 6 of their boards via syncScoreboard (shared claims respected); games still "in" from 2+ days ago whose board answered are set to `post`.
- `refresh-scores` hook runs the sweep each minute (only if the pass took < 25 s) and returns `sweep` in its result. No migration.

## 2026-11-09 (part M): Big moment posts fit the Feed (4:5) size

- `src/styles.css` only (Big moment block): in Feed 4:5 and square, the hero card runs tighter (padding, chip and footer spacing; name 48px, stat 112px in 4:5). A one-player Big moment was over the 0.85 fit floor in 4:5 because the two-line post headline plus the 150px stat left too little room, so it showed "Too full to read on a phone" and refused to export. Story size unchanged.

## 2026-11-09 (part L): Games — every sport current (MLB through 2026, seasons in progress)

- MLB 2023-2026: `scripts/games-data/mlb-espn.ts` reads ESPN game logs from WalrusQuant/sportsleader-data (Parquet release assets; `scripts/games-data/parquet.ts` is a small zstd/gzip Parquet reader for build time only). Doubles, triples, SB/CS, HBP and SF are split game by game from the team's line (checked against Lahman 2022: AB/H/HR/IP/K/GS exact, 2B r=.89, 3B/SB/HBP ~.5-.6, season totals right). ESPN players are linked to Lahman ids on 2022 (same team + season + name), then by a name only one recent Lahman player has; everyone else gets `e<espnId>`. MLB pack now has ESPN headshots (`face`). 2023-25 MVP / Cy Young / ROY in `MLB_AWARDS_RECENT` (build.ts).
- Seasons in progress: `GamesPack.live` (set by `markLive()` in model.ts when the newest season's median team has played < 85% of a season). `PackIndex.fullSeasons` / `lastFull` / `live` and `isLiveTs()`. The live season counts in the knowledge games (current players, "now" = `lastFull - 1` on), but is excluded from Perfect Season deals (`eraSeasons`, `opponentPool`), Build-a-Player deal pools (`skillCache`), Higher or Lower / Stat Match / Blind Rank entries (`statEntries`), model fitting, replacement levels and `teamQ`.
- Packs: NFL 2026 (live), college football 2026 (live), NBA 2026-27 (live), NHL 2026-27 (live, NHL build keeps clubs with half the league's games), MLB through 2026. College hoops 2026-27 is held back until teams have a few games (`COLLEGE_HOOPS_LAST` in fetch.sh).
- NFL fit: weights under 0.1 are pinned at 0.1 and the rest refit (receiving EPA overlaps QB passing EPA; a free fit put WR at -0.006, which inverted WR ratings). The committed NFL model had been fitted before an earlier code change; this refit fixes that too.
- fetch.sh: NFL teams file, NFL_LAST 2026, MLB parquet files, skips college hoops files that are already slimmed.

## 2026-11-09 (part K): Posting schedule — Games posts, captions that follow the post

- `content-plan.ts`: new app kind `app_games` (app-post-kinds.ts, hashtags #sportstrivia #sportsgames). X: Friday 8:36 AM is a Games post instead of the morning scores; TikTok's lunch app rotation is now Sun cards, Mon Games, Tue cards, Wed scores, Thu feature, Fri Games, Sat tonight. Games posts keep the same priority as the morning scores in the five-a-day cap. `xPostText`/`tiktokCaption` take an optional closing question; `captionFromFacts` writes a caption from what a post shows.
- `lib/games-posts.ts` (pure): `gamesPostPlan(day, sports, slot)` and `buildGamesPost(index, game, day)` — Perfect Season challenge (with the best real team on record), today's actual Daily Grid clues, today's Mystery Player clues, a Higher or Lower matchup with the second number hidden. `content-calendar.server.ts` builds them with `serverPack`.
- Captions: `CalendarApi.facts` from GraphicBuilder, TradePostBuilder and AppPostBuilder; the calendar editor rewrites the caption when the post changes (players, headline, rows), keeps hand-typed captions and flags them if the post changes after, and has a "Match the post" button. Fixes captions that kept naming players who'd been swapped out.

## 2026-11-09 (part J): Games — MLB, NHL, college football, men's and women's college hoops

- Data (`scripts/games-data/fetch.sh`, `build.ts`): MLB from the Lahman Baseball Database 1901-2022 (CC BY-SA 3.0 SQLite release by jknecht; credit + same-license note on the Games screen and in Terms); NHL 2009-10 → 2025-26 from SportsDataverse skater/goalie box scores (results from box scores: goalie W decides the winner; the schedule files carry placeholder scores in some seasons), game rosters for names/positions/headshots (NHL CDN); college football 2004-2025 (ESPN box + game rosters, trimmed by `slim_cfb_rosters.py`; QB/RB/WR/TE plus each school's defense as one draftable unit rated on schedule-adjusted points allowed); men's college hoops 2004-05 → 2025-26 and women's 2013-14 → 2025-26 (ESPN box, trimmed by `slim_college_hoops.py`; Division I only, found from who plays whom; seasons without player box scores skipped).
- Models: `strength-hockey.ts` (per-60 skater profiles by F/D, goalie goals saved above average; drafted skaters play their real ice time, the rest is a typical supporting cast), `strength-baseball.ts` (linear-weight runs per PA, runs saved per out from half real runs and half FIP; 8 bats, 2 starters, a closer, the rest a typical staff), college football reuses the NFL model with box-score stand-ins for EPA and a DEF slot, college hoops borrow the NBA/WNBA player weights (no plus-minus in college feeds) and add schedule strength as a feature. College team strength is a schedule-adjusted rating (`PackTeamSeason.r`, `sos`). Hockey and baseball ridge fits are standardized. Held-out fit: NHL 0.18 goals, MLB 0.19 runs, CFB 2.9 pts, CBB 2.5 pts, WCBB 2.9 pts.
- Game content per sport lives in `knowledge-sports.ts` (career facts, Grid clues incl. MLB All-Star/HOF/Cy Young/Gold Glove/ROY honors, Heisman and Wooden winners, Mystery tiles, stat packs); `isUnit` keeps college defenses out of every guessing game. New Build-a-Player versions: Slugger, Ace, Skater, college QB/Back/Wideout, college Baller. 1v1 scores use the sport's scoring (NBA/WNBA/NFL unchanged). Surfaces: ice, diamond, college turf and hardwood. Sport pills scroll.
- Faster boards: `hasOption` stops at the first eligible player and positions are cached per row (MLB draft bot 750 ms → 20 ms).
- `pack.mvp` can hold a list (baseball's two leagues); `pack.honors`, `pack.face` (headshot pattern by ESPN id).

## 2026-11-09 (part I): Games — fixed ratings, playoffs after the season, today's players by default

- Basketball model (`lib/games/strength.ts`): features are now scoring (points above a replacement scorer on every possession used, turnovers included), threes, assists, boards, steals, blocks. Fouls and raw turnovers are gone (low counts rewarded passive role players). A drafted player brings his **real minutes per game** (capped 38 / 6th man 30), not per-36 stretched to starter minutes. Held-out fit improved (NBA 2.09 → 1.91 pts). OVR now comes from `playerQuality` (no availability discount) through a stricter curve (`ovrFromPercentile`: ~7% of a season at 90+). Packs refit: NBA rebuilt with 2025-26, WNBA refit (`scripts/games-data/refit.ts`, fitting moved to `scripts/games-data/model.ts`).
- Perfect Season (`season.ts`, `perfect.ts`, `perfect-season.tsx`, `verify.ts`): the playoffs play automatically after any season at or above the sport's `playoffLine` (NBA 43 wins, NFL 11, WNBA 22) against real playoff teams, round names per sport. `perfect` = unbeaten regular season; `flawless` = that plus a sweep of the playoffs (record shows 98-0 / 20-0). The playoff toggle is gone; run lines read "71-11 · Lost NBA Finals".
- Player pools: guessing games (`knowledge.ts` Scope, `run.tsx` useScope/ScopeSwitch) default to **today's players** (last two seasons) with an All-time switch; Mystery has Today's players / All-time / Legends; Dailies use today's players (old runs without a scope still count). Build-a-Player (`builder.ts` BuilderPool, `dealPool`) has Now (last five seasons) / Classic / All-time and only deals starter-level seasons (75+ OVR); skill percentiles still use every season. 1v1 duels keep the full wheel so running duels replay unchanged.
- Groundwork for MLB, NHL, college football and men's/women's college hoops (`sports.ts` families, `strength-hockey.ts`, `strength-baseball.ts`, `math.ts`); not listed in `GAME_SPORTS` until their packs ship.

## 2026-11-09 (part H): Games — its own section (82-0 / 17-0 / 44-0, Build-a-Player, 1v1, seven daily games)

Built on the `games` branch and merged once CI was green.

**Migration `0217_games.sql`** (journal + snapshot): `games_runs` (own rows; one Daily per game/sport/day), `games_progress` (streak, badges, perfect seasons, recent spins, sound), `games_grid_answers` + `games_grid_bump()` (service only, Daily Grid rarity), `games_duels` (players read), `notification_preferences.games`, and `predict_ledger_once_idx` re-created with the nine `games_*` ref types added (keeps every earlier type).

**Overlap:** `components/live/world-toggle.tsx` (Games tab + dot), `routes/start.tsx` (fifth section tag, Games, spans the last row), `components/app-top-bar.tsx` (`/games` in ROOTS), `components/warm-screens.tsx`, `lib/points.ts` + `lib/points.server.ts` (four Games daily challenges, only offered from 2026-11-11 so nobody's day changes mid-way), `lib/notify.server.ts` / `notify.functions.ts` / `routes/_league/settings.notifications.tsx` (`games` switch), `lib/cleanup.server.ts` (abandoned Unlimited runs, unjoined duels), `routes/terms.tsx` + `routes/privacy.tsx` + `lib/app-config.ts` (Games earn BB Points, leaderboards; terms date), `lib/whats-new.ts`, `styles.css` (Games arcade layer, all scoped to `.games-arcade`; `--games` token), `routeTree.gen.ts` (hand-added `/games`, `/games/`, `/games/board`, `/games/duel/`, `/games/duel/$id`, `/games/$sport/$game`).

- New: `lib/games/*` (pure, tested in `lib/games/games.test.ts`: pack format, fitted team-strength model, season sim, Perfect Season, Build-a-Player, 1v1, knowledge games, verification, rewards), `lib/games.server.ts`, `lib/games.functions.ts`, `lib/games-duel.functions.ts`, `components/games/*`, routes `games*.tsx`.
- Data: `public/games-data/{nba,nfl,wnba}.v1.json` built by `scripts/games-data/fetch.sh` + `build.ts` (run outside the app with bun). Rebuild after each season; bump `PACK_VERSION` if the shape changes.
## 2026-11-09 (part H): Start screen is fixed (no scroll); section info opens as an overlay

**Overlap:** `routes/start.tsx` — the screen no longer scrolls (`overflow-hidden`, column fills the height, "Ask me each time" pinned to the bottom); the Cards/Lab/Status/Stubs/Games dropdown info now opens as an overlay above the tags (tap outside to close) instead of pushing the page down; the "Go to Cards" / "Play today's games" buttons inside the info were removed (the tag itself opens the section); phones shorter than 740 pt hide the Fantasy/Live bullet lines so everything fits.

## 2026-11-09 (part G): Retention dashboard, launch-time polish, legal, ship notes

**Overlap:** `lib/admin-insights.server.ts` (`adminEngagement` adds `cohorts`, `active`, `firstDays`), `routes/_league/admin_.engagement.tsx` (daily actives, sign-up week cohorts, what stayers did first), `components/finale/finale-banner.tsx` + `components/brackets/brackets-promo.tsx` (pop-up queries wait 4–6 s after launch), `routes/privacy.tsx` (stub photos, invites, brackets, open leagues, polls), `routes/terms.tsx` (invites, free brackets), `lib/app-config.ts` (terms date → November 9, 2026), `lib/account.functions.ts` (account deletion removes stub photos, bracket entries, poll votes, finale views), `lib/whats-new.ts` (4 highlights), `src/lib/AGENTS.md`.

- New: `lib/retention.ts` (pure) + `tests/retention.test.ts`.
- CI note: the chat commit (`ee18f46`) failed the type check (broadcast payload index access); fixed in the next commit, CI green from there.

## 2026-11-09 (part F): Chat extras, stub photos, team-page record, college teams in onboarding, projection check, Big Baller prompt cap

**Migration `0216_chat_and_stubs.sql`** (journal + snapshot): `chat_messages.edited_at/pinned_at/pinned_by`, `dm_messages.edited_at`, `chat_poll_votes` (members read/vote; realtime), `attendance.photo_path`, private `stub-photos` bucket (own folder only).

**Overlap:** `lib/chat.ts` (poll attachment type; UPDATE events for edits/pins; typing via realtime broadcast; `edit`, `pin`, `search`; `usePollVotes`), `components/chat/chat-room.tsx` (pinned bar, search, typing line, edit/pin actions, poll builder + poll card, "edited"), `lib/stubs.functions.ts` (`setStubPhoto`), `routes/stubs.$id.tsx` (StubPhoto), `routes/live.team.$sport.$teamId.tsx` (InPersonRecord), `components/onboarding.tsx` (CFB, men's and women's college basketball team picks with school search), `lib/lineup.server.ts` (`rosterWithPoints` exported), `lib/cleanup.server.ts` (nightly `projection_check`), `routes/_league/admin_.health.tsx` ("My Team vs Lab projections"), `lib/baller.server.ts` (`capText` prompt-size guard: context 28k chars, question block 14k).

- New: `lib/chat-extras.functions.ts` (edit within 15 min, commissioner pins, max 3), `components/stubs/{stub-photo,in-person-record}.tsx`, `lib/projection-check.server.ts`.

## 2026-11-09 (part E): Keeper planner and keepers in the draft

**Migration `0215_keepers.sql`** (journal + snapshot): `league_keepers` (members read; writes via server fns).

**Overlap:** `lib/engine.server.ts` (`startDraft`: keeper leagues reset rosters to keepers and fill each keeper's cost-round pick via `applyKeepersToDraft`, then advance the clock), `lib/dynasty.ts` (`DynastyRules.keeperCost`), `lib/growth.functions.ts` (keeper planner fns), `components/league/home/offseason-card.tsx` (Keeper planner link), `routeTree.gen.ts` (`/keepers`).

- New: `lib/keepers.ts` (pure: cost by rule, advice by surplus rounds from the dynasty board, keeper pick slots) + `tests/keepers.test.ts`, `lib/keepers.server.ts`, `routes/_league/keepers.tsx`.
- CI note: the brackets commit (`7b27080`) failed the type check (a `/live` link without its search); fixed in the next commit.

## 2026-11-09 (part D): Invite rewards, open leagues, Mock the real draft, matchup share card

**Migration `0214_growth.sql`** (journal + snapshot): `referrals` (own rows), `leagues.open_listing` + `open_note`, `draft_prospects` (public read).

**Overlap:** `lib/account.functions.ts` (`registerAccount` takes `ref`, records the invite), `routes/login.tsx` (sends saved `bb-ref`), `components/time-zone-sync.tsx` (`InviteRefCapture` saves `?ref=`), `routes/__root.tsx`, `lib/points.server.ts` (daily check-in calls `maybeRewardReferral`: 500 BB Points each + a bonus pack for the inviter after the new person's 3rd check-in, max 10), `routes/_league/profile.tsx` + `routes/points.tsx` (Invite friends card), `routes/_league/leagues.tsx` ("Find an open league" link, commissioner `OpenListingToggle`), `routes/live.index.tsx` ("Mock the draft" tile for NFL/NBA/NHL/MLB), `routes/_league/admin_.brackets.tsx` (prospect boards: ESPN pull or paste), `routes/_league/scores.$week.$home.tsx` (share button → story card), `routeTree.gen.ts` (`/open-leagues`, `/real-mock`).

- New: `lib/growth.server.ts`, `lib/growth.functions.ts`, `lib/real-mock.ts` (pure: order from standings, CPU picks, grades, pasted boards) + `tests/real-mock.test.ts`, `lib/real-mock.server.ts`, `components/growth/invite-card.tsx`, routes `open-leagues.tsx`, `real-mock.tsx`.

## 2026-11-09 (part C): Bracket challenges, bowl pick'em, new notification switches, rivalry week alert

**Migration `0213_brackets.sql`** (journal + snapshot): `bracket_events` (public read unless draft), `bracket_entries` (own rows; all writes via server fns so the lock is enforced), `notification_preferences` gets `brackets`, `points`, `live_picks`, `rivalry`, `knockout` (default on).

**Overlap:** `lib/notify.server.ts` (5 new categories; `notifyRivalryWeek`), `lib/notify.functions.ts` (+ keys, saves without them before 0213), `routes/_league/settings.notifications.tsx` (new switches), `lib/knockout.server.ts` (announcements use `knockout`, were `waivers`), `lib/live-picks.server.ts` (streak milestone push, `live_picks`), `lib/war-room.functions.ts` (`getRivalries` now calls new `lib/rivalry-data.server.ts`), `lib/league-weekly.server.ts` (`rivalry week` step, NFL rollover), `lib/postseason.server.ts` + `postseason-types.ts` (games keep the feed `note`, used for bowl names), `lib/cleanup.server.ts` (nightly `refreshActiveEvents`: results, ranks, bowl pick'em creation, lock reminders), `routes/live.index.tsx` (BracketsStrip on a sport's Scores tab; "Bracket challenges" More tile), `routes/__root.tsx` (BracketPrompt), `components/admin/admin-shell.tsx` (Brackets admin tab), `routeTree.gen.ts` (hand-added `/brackets`, `/brackets/$slug` (file `brackets_.$slug`), `/admin/brackets`).

- New: `lib/brackets.ts` (pure engine: templates for NFL (reseeding), NBA, NHL, MLB, CFP (12 teams), March Madness men/women; picks, cleaning, scoring, ranking, results from the postseason feed) + `tests/brackets.test.ts`, `lib/brackets.server.ts`, `lib/brackets.functions.ts`, `components/brackets/{bracket-board,event-row,brackets-promo}.tsx`, routes `brackets.tsx`, `brackets_.$slug.tsx`, `_league/admin_.brackets.tsx`.

## 2026-11-09 (part B): Playoff mode

**Overlap:** `lib/playoffs.server.ts` (**bracket order fixed** to the standard 1v8/4v5/2v7/3v6 — before, the 1 and 2 seeds met in the semis and a 6-team bracket gave byes into a 1-vs-2 semifinal; **round names fixed** — `roundLabel` was off by one, so the final was saved as "Semifinal"; round-stakes and elimination alerts in `maintainPlayoffs`; `getPlayoffs` returns `consolationScores`), `lib/notify.server.ts` (`notifyPlayoffRound`, `notifyEliminated`), `lib/engine.functions.ts` (`leaguePlayoffs` only nudges the bracket every 15 min per league; the weekly job maintains it), `routes/_league/playoffs.tsx` (bracket view, projected bracket as a real bracket, consolation ladder), `routes/_league/index.tsx` (PlayoffModeHero), `routes/_league/scores.$week.$home.tsx` (PlayoffMatchBanner).

- New: `lib/playoff-mode.ts` (pure: `seedOrder`, `buildBracketView` with "Winner of #4/#5" slots, `playoffSituation`, `nextOpponentLabel`, `consolationView`) + `tests/playoff-mode.test.ts`, `components/league/playoff-mode.tsx`.

## 2026-11-09 (part A): Season Wrapped, Awards Night, automatic season finale

**Migration `0212_season_finale.sql`** (journal + snapshot): `league_seasons` (frozen standings, ceremony, league + team wraps per league season; members read) and `season_finale_views` (own rows).

**Overlap:** `lib/superlatives.ts` (new awards: Second-Half Surge, The Tinkerer, Ghost Starts; robust "didn't play" check), `lib/superlatives.server.ts` (new exported `buildSuperlativesInput`; season awards cover regular weeks only — playoff weeks no longer leak into season totals; weekly awards pay the latest finished week incl. playoffs; daily sports' season awards only pay once the full regular season is over — they used to pay after week 1), `lib/hoops.server.ts` (`hoopsLoreGames` returns `regularWeeks`; `getHoopsPlayoffs` uses the real week so daily-sport brackets finish and standings include the last regular week), `lib/lineup.server.ts` (`getStandings` ignores playoff games), `lib/league-weekly.server.ts` (superlatives for daily leagues too; NFL bracket maintained every week; `season finale` step), `lib/cleanup.server.ts` (nightly `sweepSeasonFinales`), `routes/_league/index.tsx` (SeasonFinaleCard), `routes/__root.tsx` (SeasonFinalePrompt), `routes/_league/superlatives.tsx` (trophy art, weekly reward label), `routes/_league/profile.tsx` (Wrapped button), `styles.css` (finale animations), `routeTree.gen.ts` (hand-added `/wrapped`, `/wrapped/$leagueId` (file `wrapped_.$leagueId`), `/awards-night/$leagueId`).

- New: `lib/season-finale.ts` (pure: playoff outcomes, finale awards, ceremony order), `lib/season-wrap.ts` (pure: per-team Wrapped + league story + manager types), `lib/season-finale.server.ts`, `lib/season-finale.functions.ts`, `lib/bb-year.server.ts` (Your year on BB Sports, Dec 1–Jan 31), `lib/finale-card.ts` (1080×1920 share images), `components/finale/{award-art,awards-night,wrapped-story,bb-year-story,finale-banner}.tsx`, routes `wrapped.tsx`, `wrapped_.$leagueId.tsx`, `awards-night.$leagueId.tsx`, `tests/season-finale.test.ts`.

## 2026-11-09: Ship notes for the audit build

**Overlap:** `lib/whats-new.ts` (3 new RECENT_HIGHLIGHTS: season stakes, sport guides, everyday fixes), `routes/privacy.tsx` (abuse limits by IP kept 2 days, time zone, locked-out form), `lib/app-config.ts` (privacyUpdated → November 9, 2026), `lib/cleanup.server.ts` (support_requests: closed after 30 days, all after 90), `src/lib/AGENTS.md` (season implications, sport guides, rate limits/word filter, notifications, nightly cleanup, injury ID matching).

- Follow-up fix: `lib/player-lines.server.ts` had a shadowed `out` variable from part 4 that broke the type check on `57b2e70`/`9b2f8ad`; renamed to `unavailable`. CI green again from the fix commit on.

## 2026-11-08 (night 7): Full app audit build — part 4 (app restart, ID matching, score check, feedback replies, locked-out help)

**Overlap:** `routes/__root.tsx` (CardsIntroGate replaces the eager CardsIntro), `components/cards/cards-intro.tsx` (`initiallyOpen`), `components/launch-reset.tsx` (soft restart through the router + refetch of active stale queries instead of a full reload; refresh on return after 60 s+ away), `lib/sports-teams.server.ts` (TeamInjury carries `athleteId`), `lib/player-lines.server.ts` (sidelined check by athlete ID first, name only for rows without an ID), `lib/daily-picks.server.ts` (name-only fallback removed), `lib/cleanup.server.ts` (nightly scoring check step), `lib/feedback.functions.ts` (replyToFeedback, notifyFeedbackResolved, submitLockedOut, listSupportRequests, closeSupportRequest, myFeedback), `routes/_league/admin_.feedback.tsx` (reply box, locked-out requests with temporary password, "resolved" sends the fixed notice), `routes/_league/admin_.health.tsx` ("Scores vs ESPN"), `routes/_league/admin.tsx` (overview "Needs you" strip: new feedback, locked out, score mismatches), `routes/support.tsx` (#locked-out form), `routes/login.tsx` (reset text links there), `routes/feedback.tsx` (My feedback with replies).

- New: `components/cards/cards-intro-gate.tsx`, `lib/scoring-check.ts` (+ test), `lib/scoring-check.server.ts` (saves `site_settings.scoring_check`, alerts the admin once per week on mismatches).
- No new migration (uses 0211's `support_requests` and feedback reply columns).

## 2026-11-09 — Nightly check: 11-08 changes not logged above

- `700eae2` Creator graphics fit a phone: at most 4 players on a 9:16 story and 3 on a 4:5 or square post (`capSlate` in `post-brief.ts` keeps Start and Sit bands); scoreboards, card pulls and other-sport lists show 4 rows; stat tiles never repeat the hero number; over-full posts are re-picked when the calendar opens.
- `c5171fd` Content calendar says why it didn't load (0201 / 0202 not applied yet, or the real error code); `ensurePlan` still works without 0202's columns; the "Why these times" and post side panels clear the notch and home bar.
- `2686d6e` (Lovable) Strict-type fixes in `store-kit.ts` `wrapLines` and `admin_.store.tsx` (guards a missing panel).
- CI failed on `a9ecaac`, `3ba173a`, `cd652b7` and `bd5bc59`; later commits (`e03ab71`, `ca05cf5`) fixed them and CI has passed on every commit since, including `c30ad1a`.
- Migrations `0210_lab_audit` and `0211_app_audit_fixes` have no "Applied pending migrations" commit yet — publish in Lovable so they run (`types.ts` will pick up the new tables then).

## 2026-11-08 (night 6): Full app audit build — part 3 (Creator X posts, Big Baller spend, Points)

**Overlap:** `lib/content-calendar.server.ts` (publishX claims approved/failed → posting before sending, `AlreadySending`, stuck "posting" > 15 min → failed with a check-X note, per-kind late window `lateWindowMs`, missed posts alert the admin), `lib/content-calendar.functions.ts` (xLength check; approve/publish-now handle AlreadySending; creator push on admin notes / send-back), `components/creator/content-calendar.tsx` (X-style count), `lib/x-post.ts` (`xLength` + test), `lib/baller.server.ts` (failed runs carry `ballerMicros`; empty answers throw a clear message), `lib/baller.functions.ts` (records spend of failed runs, still refunds the question), `lib/points.server.ts` (live watch timed on the server via `live_watch_starts`, one claim per 5 s; relaunch gift + challenges run together), `lib/points.functions.ts` (`startLiveWatch`), `lib/use-live-pulse.ts`, `lib/points.ts` (`msUntilEasternMidnight`, `resetCountdown`), `components/cards/packs-store.tsx` (next free pack countdown).

## 2026-11-08 (night 5): Full app audit build — part 2 (notifications)

**Overlap:** `lib/notify.server.ts` (quiet hours by saved zone name via `localHour`; `draft` bypasses quiet hours; push sent before the Activity row so failed pushes don't count toward the burst cap; delivery options by category), `lib/push.server.ts` (PushMessage gains ttlSeconds/group/collapseKey/timeSensitive → OneSignal ttl/thread_id/android_group/collapse_id/ios_interruption_level, badge Increase; FCM android ttl/collapse; one retry on 429/5xx), `lib/notify-burst.ts` (+ tests), `lib/notify.functions.ts` (time_zone saved; new `syncTimeZone`), `lib/live-alerts.server.ts` (rules from new pure `lib/game-alert-rules.ts` + tests: close-late per sport once per game, earned first downs, red zone per drive, basketball lead changes, overtime, baseball breaks after 5th/7th only, 15-min lookback), `lib/game-alert-events.ts` (options match what's sent; "Starting lineups" removed), `game-alerts.functions.ts` (max 12 choices), `components/inbox/*` (realtime refresh, 3-min polls, Activity filters + Show more), `components/chat/chat-tab-badge.tsx`, `components/account/social-inbox.tsx`, `routes/__root.tsx` (TimeZoneSync), `routes/_league/settings.notifications.tsx`.

- New: `components/time-zone-sync.tsx`, `lib/cleanup.server.ts` + hook `api/public/hooks/cleanup-nightly.ts` (routeTree hand-added; cron in 0211, 9:17 UTC). notification_log only loses `chat-push:%` keys (other keys are permanent once-markers).

## 2026-11-08 (night 4): Full app audit build — part 1 (security, chat, joining, sign-up)

**Migration `0211_app_audit_fixes.sql`** (journal + snapshot added): chat photo read/delete limited to people who can read the message; `chat_message_identity` trigger (name/team from profile + teams_v2, service role keeps labels); site_settings readable allowlist (`app_design`, `formulas_published`, `pff_public`, `predict_enabled`, `projection_accuracy_published`, `feedback_enabled`, `public_*`); `rate_limit_hits` + `rate_limit_take`; `league_removed_members`; `notification_preferences.time_zone`; `live_watch_starts`; `feedback_submissions.admin_reply/replied_at`; `support_requests`; word filter functions/triggers (`has_blocked_term`, `has_blocked_name`) on chat, profiles, teams_v2, leagues (names skip service role so ESPN renames never break).

**Overlap:** `lib/chat.ts`, `components/chat/chat-room.tsx`, `lib/notify.functions.ts` (notifyChatSent now takes `messageId`), `lib/engine.server.ts` (joinLeagueByCode, createLeague name check), `lib/engine.functions.ts` (removal recorded; listRemovedMembers / allowRemovedMember / resetInviteCode), `lib/account.functions.ts` (rate limit, name filter, checkUsername), `lib/profile.functions.ts`, `routes/login.tsx`, `routes/start.tsx`, `routes/_league/leagues.tsx`, `routes/_league/join.tsx`, `routes/_league/route.tsx` (more screens allowed without a league; invite prompt), `components/league/invite-sheet.tsx` (QR, exported sheet, NewLeagueInvitePrompt), `components/onboarding.tsx`, career-moments / ufc / client-errors functions (rate limits).

- New: `lib/word-filter.ts` (+ test), `lib/rate-limit.server.ts`, `components/league/pick-team-sheet.tsx`.

## 2026-11-08 (night 3): Sport guides ("How it works" on Scores)

**Overlap:** `routes/live.index.tsx` (Rules button next to Search + "How it works" More tile), `routes/live.$gameId.tsx` (pre-game "New to X?" link), `routeTree.gen.ts` (hand-added `/live/guide/$sport`, 11 entries mirroring `/live/stats/$sport`).

- New `lib/sport-guides/` — one file per sport (all 15 SportKeys), loaded on demand; `types.ts`, `index.ts` (loadSportGuide, boldRuns).
- New `components/live/guide-visuals.tsx`: SVG drawings in theme tokens + tap-through demos (downs, ball/strike count, tennis scoring, foul bonus, hockey and soccer offside).
- New route `live.guide.$sport.tsx` (loader-backed title, 30-second version, sections with "Think of" player callouts and "In BB Sports" notes, searchable glossary, "Reading our Live screens").
- `tests/sport-guides.test.ts`: every sport covered, valid visuals, no betting words, balanced bold markers.

## 2026-11-08 (night 2): Season implications + What-if machine

**Overlap:** `lib/playoff-odds.ts` (simulator now tallies every team's odds under each current-week result → `implications`; new `forced` picks + `gameKey`), `lib/playoff-odds.server.ts` (base inputs cached separately: `oddsBase`, new `getWhatIfOdds`, `remainingSchedule`), `components/league/scores-broadcast.tsx` (stakes chip + pinned "Playoff odds: win → / lose →" line), `routes/_league/scores.index.tsx`, `routes/_league/scores.$week.$home.tsx`, `routes/_league/playoffs.tsx`.

- New pure `lib/season-implications.ts` (gameMeaning, rootingGuide, headlineFor, stakesLabel, stakesChip) + `tests/season-implications.test.ts`.
- New `lib/season-implications.functions.ts` (Zod; member check): getRemainingSchedule, runWhatIf (+ query options).
- New `components/league/season-implications.tsx`: SeasonImplicationsCard (matchup page, after bench), RootingGuideCard (scoreboard), ImplicationsChip/GameImplicationsChip, MyStakesLine, WhatIfSheet, WhatIfButton (Playoffs page).
- Only the current fantasy week has implications; knockout and roto leagues show nothing.

## 2026-11-08 (night, later): Lab audit build — every item from the Lab audit

Built in one pass from the Lab audit. **Overlap risk for the terminal session:** `components/lab/{lab-context,lab-ui,workspace-header,lab-tools}`, most `routes/lab.*.tsx`, `lib/lab.ts`, `lib/lab.server.ts`, `lib/lab.functions.ts`, `routes/_league/trades.tsx` (new search params), `lib/notify.{server,functions}.ts`, `routeTree.gen.ts` (one new job route added by hand in the generator's format — keep the generator's output if it rewrites it).

**Needs Publish in Lovable** for migration **0210_lab_audit** (lab_teams provider check adds `mfl`; `lab_espn_credentials` service-role table; `notification_preferences.friend_polls` + `lab_alerts`; `lab_alert_log` service-role table; `lab-alerts` cron at :07/:27/:47). Until it applies: MFL saves fail the check constraint, private-ESPN saves error after the league is added, and the two new switches are skipped on save (handled).

**Broken / wrong**
- Never spin forever: `Loading` (lab-ui) shows `LoadError` with Try again (+ "Browse without a team") when the pool failed and nothing is cached; `standalone` for polls/saved; Home and Totals show errors too. Context exposes `poolError`, `intelError`, `leagueError`; a league that fails to load shows a banner above every screen. `useLabMaybe()` so `Loading` still works in the QB-splits panel inside league screens.
- `routes/lab.tsx`: waits for auth `ready` (auth caps its own wait) — no more 3-second sign-in-wall flash. Wall links to `/explore`.
- Rankings arrows: overall rank now from `rosRanks` (K/DEF out), the same list `lab_ros_snapshots` saves; "=" when unchanged; nothing for K/DEF.
- Home Trending: questions open `/lab/ask?q=`, players open the player sheet, trades as before.
- League playoff weeks: `LabLeague.playoffWeeks` from BB `schedule_json.playoff_weeks`, Sleeper (`playoff_week_start`/teams/round type), ESPN (`scheduleSettings`), MFL (`lastRegularSeasonWeek`). Pure helpers in `lab.ts` (`normalizePlayoffWeeks`, `sleeperPlayoffWeeks`, `espnPlayoffWeeks`, `playoffLabel`). `getLabPool` takes `playoffWeeks`; `buildPoolFresh` builds playoff cells for them (schedule loaded through week 18; cache key gets `:poNN-NN` only when not 15–17). `playoffDefenseBoard(players, weeks)`; `checkTrade` divides by the actual playoff-week count. Every "15–17" label in Playoffs, Trade, Kickers, D/ST, Rankings compare, Home, workspace header and tool blurb uses the pool's weeks.

**Annoyances**
- My leagues: remove asks first (`askConfirm`), shows errors, clears the active league if removed. Manual teams have Edit (`getManualTeam`, `saveManualTeam` with id). Private ESPN: SWID/espn_s2 fields (auto-open on the private error), stored in `lab_espn_credentials`, used on refresh (`espnCookie`, `labEspnCookie`). New MFL tab (`fetchMflLeague`: league + rosters export; ids via DynastyProcess `db_playerids.csv` → Sleeper/ESPN ids, cached 24 h in `lab_cache`; defenses via MFL players export → team code). Yahoo/NFL.com: note says they're unsupported (Yahoo needs OAuth app keys; NFL.com has no feed).
- Friend polls: `createLabPoll` returns the friend count; toasts say who got it (or that nobody follows back). New notification category `friend_polls` (was riding on `direct_messages`) and `lab_alerts`, in settings under "Lab".
- Search → Range opens `/lab/range?player=` (his position, highlighted, kept in the list).
- Other-sports Lab: Trade (`give`/`get`) and Start/Sit (`ss`) picks live in the URL; tab chips keep them. With a league picked, `getLabDailyData` adds `taken`, `mine` (fantasy_rosters + managedTeamIds) and `weekEnd` (league week from `hoops_leagues.season_start`). Start/Sit defaults to "Rest of week" (`weekScore` × `gamesLeftThisWeek`), with "Next game" as before; "Add from my roster". Trade sides pick from your roster / everyone else's. Pickups show the league's real free agents plus best streams for the rest of the week.

**Speed**
- `buildPool`: weekly-points refresh cached 45 s per pool per isolate; new `buildBasePool` (no weekly refresh) used by `buildIntel` and the alerts job.
- Client pool refresh: every 60 s only while a game is within kickoff−15 min … +4 h, else every 5 min.
- Lab context: memo deps narrowed (was rebuilding on every query render), `byId` memoized, `scoring`/`leagues` stable.
- Home: prediction engine runs once (`forecasts`) for preview, spotlight and the brief; dead `others` loop removed.

**UI**
- Home: removed the duplicate Fantasy Graphs banner and the third "Best add" card (drop folded into the checklist line); Ask / Friend polls / My leagues row under search.
- `GradeLegend` popover (value vs pickup vs trade grade) on Rankings, Rest of season, Waivers, Trade.
- `ScoringChips` + `PosChips` on Rankings (defaults to ALL) and Rest of season (dropdown gone).
- Tools sheet leads with Ask / Polls / My leagues tiles.

**Act in BB leagues** — `components/lab/league-actions.tsx` `ActInLeague` (BB leagues only; presets the active league): lineup → `/roster`, player → `/players?q=`, trade → `/trades?tab=build&with=&send=&receive=`. `trades.tsx` seeds the Build draft from those params. Used on Home, Start/Sit lineup check, Waivers verdict, Trade calculator (when the partner is known) and each Trade idea.

**Lab alerts** — `lib/lab-alerts.ts` (pure plan, tested) + `lab-alerts.server.ts` + `/api/public/hooks/lab-alerts` (job token + `runJob`). Sleeper/ESPN/MFL teams only: starters (saved lineup, else best lineup) ruled out (Out or IR/long-term, fresh `nfl_players.injury_status`) before a kickoff within 6 days → one message per league per week; Tuesday 9 AM–9 PM ET → top usage riser who's a free agent in that league. Deduped by `lab_alert_log`, pruned after 60 days.

Privacy page: Lab leagues / ESPN cookies / MFL + DynastyProcess lines. What's New line added. Tests: `tests/lab-alerts.test.ts`, `tests/lab-daily-week.test.ts` (new). Typecheck/full test run not possible here (no node_modules); Lab tests ran green under bun.
## 2026-11-08 (late night, after): Feed starts higher on the game page

- `routes/live.$gameId.tsx` Feed tab: "Your players in this game" is now one horizontally scrolling row ("Yours" + name chips, no title/footnote lines); the Live Pick button moved into the All / Scoring / Key plays row as a chip (the full-width button still shows on Game / team tabs). Saves ~90 px so 2–3 plays show on the first screen.
- `lib/lab.ts` checkTrade: `playoff?.length` guard. The Lab audit build (cd652b7) broke `tests/trade-engine.test.ts` because its test players have no `playoff` array.

## 2026-11-08 (late night): Live scores audit build — every item in "BB Sports Live Scores Audit — Nov 2026"

**Overlap risk for the terminal session:** `routes/__root.tsx`, `routes/_league/route.tsx`, `routes/lab.tsx` (ActiveLeagueProvider moved to the root), `routes/live.{index,$gameId,team.$sport.$teamId,player.$sport.$playerId,leaderboard,matchups,compare,settings.index,settings.notifications}.tsx`, `components/live/{play-row,score-box,player-jumps,world-toggle,standings-table,team-box-table,bb-score-info}.tsx`, `lib/{active-league.tsx,sports-scores.functions.ts,sports-scores.server.ts,sports-scores-queries.ts}`.

- ActiveLeagueProvider once at the root (auth-gated). Player sheet on Live screens now opens with a league for every sport.
- Feed: no merged plays (free throws are separate cards); stable cached rows so React.memo works; newest play refreshes box score/situation (box score poll 15 → 30 s, situation 10 → 20 s); content-visibility on older rows; Scoring / Key filter, period dividers, first 80 plays + Show earlier.
- Game page: optimistic Follow with toasts, sticky score bar (IntersectionObserver), Chat tab (GameSocial moved), Live Picks sheet button, final recap card, Add to calendar (.ics + Google) pre-game, preview leaders/probables with faces (GamePreview gains athleteId/headshot), "Your players in this game" strip.
- Fantasy overlay (new `live-fantasy.server.ts`, `live-fantasy.functions.ts`, `components/live/fantasy-mark.tsx`): by ESPN id on score cards, box scores, play rows, player page.
- Scores board: remembers last sport (new `lib/scores-sport.ts`), More sheet replaces the link row, live-elsewhere banner, day swipe, next-day chips on empty days, division chips; score cards bigger text, team-color edge, logo no longer steals the tap.
- New `components/live/chip-picker.tsx` replaces native selects in standings, matchups, compare.
- Team page: URL tab, server title, gradient header, Next game card, schedule by month scrolled to the next game, schedule links carry the game date. Player page: URL tab, server title, fantasy banner, stat tiles, next-game date.
- getScoreboard: stale-while-refresh via new `lib/background.server.ts` runInBackground (waitUntil; awaits when unavailable).
- BB Score explainer uses the v2 percentiles.
- Not built: win-probability sliver on score cards (slate has no win-prob data), Live Activities (still blocked on Median), close-game fantasy nudge alert (needs a new alert job).

## 2026-11-08 (night): Trade Build side cards

- `components/trade/offer-builder.tsx` `PackageSummary`/`PackageSide`: `ManagerLink` was rendered as extra cells in the 3-column grid (squashed names, swap icon took half the card). Each side is now a card (avatar + name + "Sends · n" + dashed empty slot) in a 2-column grid with a centered swap badge; empty verdict is smaller; the value bar only renders once graded. No raw values shown (Value Grade rule).

## 2026-11-08 (night): Fantasy audit build — every item in "BB Sports Fantasy Audit — Nov 2026"

Built from the fantasy audit doc in one pass. **Overlap risk for the terminal session:** `routes/_league/{route,index,roster,players,scores.index,scores.$week.$home,trades,waivers,leagues}.tsx`, `components/league/player-card-sheet.tsx`, `components/trade/offers-tab.tsx`, `lib/engine.functions.ts`, `lib/engine.server.ts`, `routeTree.gen.ts`.

**Bugs**
- `routes/_league/route.tsx`: `useRef` moved above the early splash returns (hook-order crash on auth ready). The League menu is now `LeagueMenuSheet`, rendered *inside* `ActiveLeagueProvider` — before, `useActiveLeague()` in the layout read the empty default context, so Knockout's Chopping Block and the commissioner links never appeared in the menu.
- Daily-sport player card: new `lib/player-detail-daily.server.ts` (`getDailyPlayerDetail`, same `PlayerDetail` shape + `sport` + `daily` extras: averages, position ranks, ESPN rostered %, last 12 games from `fantasy_player_games`, schedule from `hoops_game_times`, news by ESPN athlete id). `playerDetail` routes by `leagueSport`. `getPlayerDetail` (NFL) returns `sport: "nfl", daily: null`. The sheet passes the league's sport to Status/Scores/injury links, hides NFL-only bits (Vs teams, QB splits, follow alerts) elsewhere.
- My Team keeps unsaved moves through live refetches (merge by slot, `lastOriginal` ref keyed by team:week), asks before leaving with unsaved changes (`useBlocker` + `askConfirm`).
- Waivers: new `components/league/claim-sheet.tsx` (`ClaimForm`/`ClaimSheet`/`clearsLabel`): drop pick (required when full), bid only for FAAB with budget + quick amounts. Players `+` on a waiver player opens it; W badge; Waivers screen has Claim buttons; the player card uses `ClaimForm`. Pool rows carry `waiverUntil` (`waivers.server.waiverUntilMap`).
- Offers: Approve only on `in_review`, hidden when the commissioner is in the deal.
- Every `window.confirm` replaced by `askConfirm` (`components/confirm-host.tsx`, `<ConfirmHost/>` in `__root.tsx`).
- `/matchups/$week/$home` redirects to the same matchup.

**UX / UI**
- New `/standings` (`routes/_league/standings.tsx`, `lib/standings-form.ts` + test): record, PF/PA, streak, last-5 dots, playoff line, playoff odds or games back. **`routeTree.gen.ts` got the generator's 11 entries by hand** — keep the generator's output if it rewrites it. Linked from Scores, Home standings card, menu (Season), My Team no-team view.
- Scores: ‹ › week arrows, swipe between weeks, win % and starters-left dots on every card, Talk shortcut (`hash="talk"`), your team on top of the pinned card.
- Matchup: your team on the left (win bar/history from your side), starters playing/to-play strip, per-slot point gap, "Tap a score for the breakdown", Recharts win-history sheet lazy-loaded.
- Players: inline position chips, server search past the 800 cap, swipe right add/claim, left watch (`components/league/swipe-actions.tsx`, leaves the left edge to swipe-back).
- My Team: live progress bar on in-game rows, "points left on the bench" for finished weeks (`lib/bench-left.ts` + test), commissioner team picker is a submenu, news under your team matched by ids (`FeedRow.playerIds/athleteIds` in `news.server.ts`), "week over" is an info toast.
- Trade HQ: tab in the URL (Back works), "Build a trade" button, accept/reject/veto confirms with a summary, Counter (2-team, pre-fills Build), headshots + per-side Value Grade on offers, Message button on trade-block listings (`TradeHubData.teams[].ownerUserId`).
- Home: hero → trade offers → standings first; pack strip below; rankings cards fetch only when opened; latest announcement not repeated; BB Points earned show on the My Day card instead of a toast.
- Header: sport chips + league picker in one row. Switching sport keeps you on the same screen when it exists. Draft section folds after the draft; Safety & Privacy moved to League; Scores/My Team show a "draft first" screen before the draft.
- Leagues hub: rows open the league; Join/Create toggle (Join first for new people).
- Raw palette colors → theme tokens across league/trade/draft components.

**Speed**
- Pool capped at 800 server-side (`POOL_CAP`), NFL pool memoized 60 s per instance (`getPlayerPool` → `buildPlayerPool`, cleared by `forgetPlayerPool` after add/drop), O(n²) position lookup removed.
- `invalidateLineup` / `invalidateRosterMove` in `engine-queries.ts` replace blanket `["engine"]` refreshes on lineup saves, adds/drops, claims, planner and taxi moves.
- Warm list swaps redirect stubs for Standings, Waivers, Rosters.

**Alerts**
- `notifyWatchedDrop` (notify.server.ts, category `waivers`): watchers of a dropped player hear about it with the waiver clear time.
- Lineup reminders: catch short codes (O/D/SUS/PUP), name the slot and league, suggest the best bench swap, open `/roster`; NFL leagues only (daily sports have their own).

## 2026-11-08 (evening): Cut game-day database writes (freezes + sign-outs)

Lovable's database snapshot: the Small instance isn't maxed out; requests stall at ~8 s during games because the live jobs rewrite unchanged data (news saved 48k times, BB Scores 11k, plays 9k, scoreboard rows 8.6k).
- New `src/lib/write-diff.ts` (pure, `tests/write-diff.test.ts`) + `write-diff.server.ts` (`onlyChanged`, `rememberWritten`).
- `sports-scores.server.ts`: main + fast play writers send only new/corrected plays; `writeGames` skips unchanged pre/post games (90 s heartbeat on updated_at), live games always written.
- `live-scores.server.ts` NFL plays: only plays not already stored.
- `bb-score.server.ts`: only changed grades; `harvestSlate` no longer re-grades finals that already have final grades.
- `fantasy-live.server.ts`: the unchanged-stat check used `JSON.stringify` against jsonb (key order differs) so it rewrote every row every time — now `stableStringify`.
- `news.server.ts`: one read + one batched insert per run instead of one upsert per story; name index cached 6 h (was 10 min).
- Not run here: vitest/tsgo (no installs in this session). Pure helpers checked under Node.

## 2026-11-08 (late morning): Big Baller hidden until his API key is in

- One switch decides whether he's shown: `ballerShown()` in `baller.server.ts` = `site_settings.baller.enabled` AND `ANTHROPIC_API_KEY` set. Client reads it via `getBallerStatus` / `ballerStatusQuery` (no auth) and `useBallerOn()` (`src/components/baller/use-baller-on.ts`, false while loading).
- Gated: `BallerTopButton`, `AskBallerButton` (Lab start/sit, waivers, trade; league home panels), onboarding "Also waiting" tile (The Lab takes the slot when he's off), public welcome feature card, support FAQ entry, `/baller` (shows "isn't available right now"). `visibleHighlights()` in `whats-new.ts` (tested) drops his line from Discord announcements, the X content calendar feature posts and the What's New editor.
- `/admin/baller`: the switch moved to the top as "Show Big Baller in the app", saves on tap, and says when the missing API key is what's hiding him. Right now the key isn't set, so he's hidden for everyone.

## 2026-11-08 (late morning, after): Start screen rolled back to the Fantasy / Live chooser

- Cory didn't like the new smart home. `src/routes/start.tsx` is back to the pre-concept-3 version (two cards, Set default / Ask me each time). Deleted `src/components/start/{start-home,start-heroes,daily-opener,open-preference}.tsx`, the "Start screen launcher" CSS block in `styles.css`, the `OpenPreference` section in Settings, and the "New start screen" What's New highlight.
- Kept (unused for now, documented in AGENTS.md / CLAUDE.md): `src/lib/start-home.ts` + `tests/start-home.test.ts`, `src/lib/start-home.functions.ts`, the additive `issues/emptySlots/proTeams` on `getMyMatchup`, `getPackBadge` extras, `presetActiveLeague`, and the onboarding / public-welcome copy changes.
- If you had local work touching the start components, it no longer has a home — check before pushing.

## 2026-11-08 (midday): App Store Kit — screenshots + listing refresh

- **`src/lib/store-kit.ts`** (pure, tested in `tests/store-kit.test.ts`): `STORE_SIZES` (6.9" 1290×2796 required, 6.5" 1242×2688), `STORE_PANELS` (8 screenshots in upload order, Big Baller first), `panelLayout`, `fitCover`, `wrapLines`, `storeFileName`, and `STORE_LISTING` + `STORE_LIMITS` + `listingOverruns` (name, subtitle, promo, keywords, description, What's New — all within Apple's limits; a test blocks betting words).
- **`src/lib/store-kit-canvas.ts`** (browser only): `renderStorePanel` draws black + gold panel, brand kicker, headline, sub, gold-edged phone bezel with the raw screenshot cover-fit inside. Fixed colors (same rule as every canvas export).
- **`src/routes/_league/admin_.store.tsx`** → `/admin/store` "App Store Kit": size toggle, a card per screenshot (Open the screen, Add screenshot from Photos, live preview, Save → Photos via `shareImage`), Save all, and the listing text with Copy buttons and counts. Added to `ADMIN_GROUPS` (Content → App Store Kit). `src/routeTree.gen.ts` got the generator's 11 entries by hand — keep the generator's output if it rewrites it.
- **`docs/app-store-listing.md`**: the plan — screenshot table, how to build them from the phone, preview-video shot list, listing text, review-safety notes, App Store Connect checklist.
- Not run here: `vitest` / `tsgo` (no network for installs in this session) — please run both before relying on it.
## 2026-11-08 (evening, later): refresh-news every day

- Lovable reported the existing refresh-news cron (in the database only, not in repo migrations) runs on game days only, so 0206 skipped. `0208_refresh_news_all_week.sql` adds `refresh-news-all-week` every 2 minutes, every day; runJob's lease prevents overlap. Midweek practice designations and the 3-hourly Sleeper sync now happen all week.

## 2026-11-08 (evening): NFL injury status audit — wrong "Out" tags and missing ones

- **Bug 1 (wrong Out, e.g. Justin Jefferson):** `news.server.ts` matched ESPN's league-wide injury report to our players **by name only**; another team's "Justin Jefferson" (Out — Coach's Decision) tagged the Vikings WR Out (0 projection) and pushed "Team news". Now matched by ESPN id (read from the athlete's link/headshot URL — the report has no athlete id field; pure helpers in `injury-report.ts`, tested), falling back to a name only when it's unique on the same team. News items from the report attach only to that matched id.
- **Bug 2 (missing Out, e.g. Kyle Monangai):** `syncNflPlayers` decided "fresh" from the newest `updated_at`, which rank refreshes and injury writes keep bumping, so the Sleeper player sync (statuses, teams) effectively stopped running. Now uses its own marker (`site_settings` key `nfl_players_sync`), rebuilds projections when any status changed, and re-applies ESPN's current report on top (`reapplyInjuryReport`).
- Players who drop off ESPN's report are cleared back to healthy (only if we set the tag and nobody changed it), tracked in `site_settings` `espn_injury_report`.
- The refresh-news hook also runs the 3-hourly Sleeper sync. Migration `0206_refresh_news_cron.sql` schedules refresh-news every minute **only if** no cron already calls it (the poll used to run only when someone opened news).

## 2026-11-08 (midday): Outdated copy and settings brought up to date

- **Privacy** (`privacy.tsx`, date → Nov 8): what the app is now; collects Big Baller chats, Cards/Points/Live Picks, Stubs; **Anthropic** listed as a processor (only when you ask Big Baller; what's sent and not sent); big pulls can appear in Top Pulls / Discord / social with username unless "Hide my pulls"; private Locker/Binder; deletion now lists Baller chats, Stubs, cards and points (all ON DELETE CASCADE).
- **Terms** (`terms.tsx`, date → Nov 8): what the app is; BB Points now buy packs/cards (not cosmetic-only), Live Picks risk nothing; new "Player Cards and packs" and "Ask the Big Baller" sections.
- **/predict/how** rewritten for Points v2 from `EARN_GUIDE` / `DAILY_CAP` (no stake language). Note: Predict "plays" still have stakes behind `predict_enabled` — not changed.
- Onboarding step 3 adds "Also waiting for you" (Big Baller, Cards, BB Points, Stubs). Public welcome adds Big Baller and BB Points cards and updated copy. Support FAQ adds 6 questions.
- **Notifications:** new `cards` category (migration `0205_notify_cards.sql` adds the column, default on); card level-ups and new Moments use it instead of `game_alerts`. `saveNotifyPrefs` retries without `cards` until 0205 is applied. Waivers / player news hints relabelled.
- README, CLAUDE.md, manifest description, start screen meta description updated.

## 2026-11-08 (late morning): Start screen — every hero moment, Live sheet, answers in place, daily opener

- `src/lib/start-home.ts` (tested): `pickMoment` + `MOMENT_ORDER` (live → fix → trade → recap → waivers → newset → closecall → matchups → pack → quiet), `DISMISS_MS` (6 h unless the card's id changes; live can't be dismissed), `isRecapWindow` (Tue before noon ET), `isNewSet` (first 3 days), `fixCount`, `rankLiveGames` (your starters by league count → follows → close finishes), `upNextGames`. Fantasy badge = lineup problems + trades waiting.
- `lineup.server.ts` `getMyMatchup` sides now also return `issues` (starter out/doubtful/bye before kickoff), `emptySlots`, `proTeams` — additive, nothing else reads them yet.
- `start-home.functions.ts` `getStartLanes` adds `startExtras`: pending incoming trades (league_trades), Tuesday-morning recaps (getMyMatchup week-1), live games + up next from sport_games ranked for you (NFL codes via canonicalTeamCode, favorites from user_sport_prefs), `labWeek` (forecast_calls), `followToday`.
- `packs.functions.ts` `getPackBadge` also returns `today` and `set.startsOn` (additive).
- UI split: `components/start/start-home.tsx` (screen, ask bar, answer card via askBaller quick, Live "for you" sheet, launcher with Lab/Stubs dots), `start-heroes.tsx` (all hero cards + dismiss X), `daily-opener.tsx` (optional once-a-day slides, local setting, off by default). Settings → When the app opens adds the Daily opener switch. CSS: `.start-hero-hoops`, `.start-hero-cards`, `.start-holo`, `.start-opener-*`.

## 2026-11-08 (morning): New start screen (concept 3, Phase 1)

- **`src/routes/start.tsx`** now renders `StartHome` (`src/components/start/start-home.tsx`) for signed-in users. The old two-card Fantasy/Live chooser, "Set default" and "Ask me each time" are gone from this screen; splash, PublicWelcome, Onboarding and the no-scroll lock are unchanged.
- **`src/lib/start-home.ts`** (pure, tested in `tests/start-home.test.ts`): `sortLanes` (live → closest → finals), `laneRecord`, `isWaiverWindow` (Tue all day + Wed before claims, New York), `pickHero` (live → waivers → matchups → quiet), `startBadges`, `tokenSpot`, `processLabel`.
- **`src/lib/start-home.functions.ts`**: `getStartLanes` (up to 6 managed leagues, non-knockout, real before test; each via getMyMatchup / getHoopsMyMatchup + winChance — same numbers as league home) and `getStartPickup` (waiver night: bestPickups/faabRange like the waiver digest).
- Screen: ask bar (ballerHomeQuery suggestion → /baller?q=), hero (race lanes per league / waiver pickup / quiet), 6-tile launcher with badges (fantasy = live leagues, live = games on, status = your starters playing, cards = pack dot) and the **same chevron "what is this" dropdowns**, "Right now" chips. Press-and-hold Fantasy or Live sets the open default.
- `src/components/start/open-preference.tsx`: Settings → "When the app opens" (Home / Fantasy / Live), same `entry-preference.ts` keys.
- `active-league.tsx`: `presetActiveLeague(id, sport)` so tapping a lane opens that league.
- `styles.css`: "Start screen launcher" block (`.start-*`, token colors, reduced-motion off).

## 2026-11-08 (late night): Smarter post picks + editorial graphic layout

- **`src/components/creator/post-brief.ts`** (pure, tested): per-topic editorial rules for a 12-team redraft audience (locks never on decision posts; borderline bands; sits need a reason; waivers need availability; recaps rank the surprise). Returns calls, whys, groups and issues.
- `graphic-model.ts`: schema gains `calls`, `whys`, `groups`; layout `editorial` (new default). `graphic-players.tsx`: Editorial layout (call stamp, hero number, 3 tiles, why; group bands). CSS `.ed-*` block.
- `graphic-builder.tsx`: "Build the post" / "Different picks" use buildSlate (replaces Fill candidates); Quick create uses editorial.
- Calendar: `pickSlate` in content-picks.ts; `buildSlot` stores calls/whys/groups and sets `error` from slate issues; `getContentCalendar` fills due posts on open; `refreshCalendarItem` asks for different players when the post already has picks.

## 2026-11-08 (late): Card set rotation switch

- `src/lib/packs.ts`: `HOLD_END`, `QUEUE_START`, `ROTATION_DAYS`, `isHeld`, `isQueued`, `rotationPaused`, `pauseRotation`, `resumeRotation` (tests: `tests/card-rotation.test.ts`).
- `src/lib/packs.functions.ts`: `setCardRotation` (site admin) rewrites `card_sets` dates in a non-overlapping order. No migration needed.
- `set-studio.tsx`: Set rotation card with Pause / Turn on and a confirm step; queued and held sets labeled. `packs-store.tsx` hides the days-left line while held; `packs.server.ts` packState returns no "next set" while paused.

## 2026-11-08 (later): Calendar adds app posts, other sports and Big moments

- **Migration `0202_content_calendar_sports.sql`** (journal + snapshot): `content_calendar.sport` and `.lane` columns, cron `moment-watch` (every 10 minutes). Publish 0201 and 0202 together.
- **New**: `src/lib/app-post-kinds.ts`, `src/lib/app-posts.ts` (tests: `tests/app-posts.test.ts`), `src/components/creator/app-post.tsx` (list, scoreboard, feature and Big moment graphics, with the five looks), hook `moment-watch` (routeTree.gen.ts updated, 11 entries).
- **Plan** (`content-plan.ts`): `mixSlots` + `daySlots` add other-sport fantasy (in season only) and one app post per app per day; max five per app, NFL fantasy at least three a day in season, trade post every day on both apps kept. Hashtags and questions per sport/app kind.
- Big moment rules expanded (`src/lib/app-post-builders.ts`, split out of app-posts.ts so tests need no zod): per-sport context rules (basketball 5x5 / monster triple-double / 20-20 / defensive takeover / shooting clinic; football TD counts incl. 4 TDs on 110 yards, flawless air show, dual-threat, workhorse, 3 sacks, pick-six; hockey two-and-two, shutouts; baseball 2 HR + 5 RBI, four hits and a homer, perfect game, dominant start; soccer brace + assist, keeper clean sheets). `Moment` returns reason + the number to make huge; cap raised to six a day; candidate floor BB 60.
- **Server** (`content-calendar.server.ts`): `buildAppSlot` (daily Lab pools, sport_games finals/slate, topPulls, RECENT_HIGHLIGHTS), `watchMoments`. Calendar UI: Fantasy/App filter, sport and Big moment chips, editor routes app posts to AppPostBuilder, "The mix" in Why these times.

## 2026-11-08: Creator Studio content calendar, X auto-posting, new graphic looks

- **Migration `0201_content_calendar.sql`** (journal + snapshot added): table `content_calendar` (studio team reads via can_access_creator_studio; all writes through server fns with the service role), private storage bucket `social-posts`, cron `content-plan` (:11 and :41 every hour) and `social-publish` (every 2 min).
- **New hooks**: `content-plan`, `social-publish` (routeTree.gen.ts updated the generator's way, 11 entries each).
- **Pure + tested**: `src/lib/content-plan.ts` (weekly in-season and offseason plan per app with research-backed Eastern times, look rotation, captions/X text ≤280 with no links, Eastern→UTC), `src/lib/content-picks.ts` (context-aware player and trade selection), `src/lib/x-post.ts` (OAuth 1.0a signing checked against X's published example; v2 media upload + post). Tests: `tests/content-calendar.test.ts`, `tests/content-picks.test.ts`.
- **I/O**: `content-calendar.server.ts` (ensurePlan, prepareUpcoming, remindDue, publishX, publishDue), `content-calendar.functions.ts` (list, team, update, bulk assign, refresh picks, submit, approve, post now, mark posted). Admin-only plan/assign/approve; creators edit and submit assigned posts; creators never post to X.
- **UI**: new Calendar tab first in Creator Studio (`components/creator/content-calendar.tsx`): next-up card, week strip + day timeline, month grid, filters (app, My jobs), weekly status counts, bulk assign, post sheet (caption, notes, time, assignee, skip, new picks, post now, mark posted), full-screen editor that reuses GraphicBuilder / TradePostBuilder via `calendarApi`, and a "Why these times" research sheet.
- **Graphic looks**: `config.look` (metal, blitz, scoreboard, headline, carbon) on social graphics and trade posts (`tradePostSchema` gains optional look/format); Look picker in the builder's Layout & extras; CSS block "Graphic looks" in styles.css. Builder skips saving device defaults when opened from the calendar.
- Creator guide gets a Calendar page.

## 2026-11-08 — Big Baller: lookups across the whole sport, @ player tagging, full daily-sports support (phone session)

No new migration. `src/lib/baller-tools.server.ts` (new): runTool (search_players, player_report, league_team, standings, free_agents, trade_values), tagSearch, taggedReports, resolvePlayers. `baller.server.ts` callBaller is now a multi-turn tool loop (usage summed); buildContext adds daily extras (games left, streams, categories, season series, slot eligibility). `baller.ts`: DATA_TOOLS, MAX_STEPS, multi-position `fits`, daily context + suggestions, larger cost reserves (quick $0.04 / deep $0.45). `baller.functions.ts`: askBaller takes `tagged`, new searchBallerPlayers. `/baller` input has @ tagging (search dropdown + chips). `player-detail.server.ts` exports playerNews.

## 2026-11-08 — Ask the Big Baller (phone session)

**Migration `0203_big_baller`** (baller_chats, baller_messages, baller_usage — own-row select; baller_spend service-only; RPCs baller_take / baller_refund / baller_add_spend). **New secret: `ANTHROPIC_API_KEY`.** Until both exist, /baller shows "getting set up" / admin shows "not connected".

- Pure `src/lib/baller.ts` (+ `tests/baller.test.ts`): limits, cost math (Haiku 5.5 / Sonnet 5.5 prices), monthly cap with reserve, context text, `suggestQuestions` (close calls only), `checkAnswer` (real ids, legal swaps, no betting words), `greetingLine`, system prompt + answer tool.
- `src/lib/baller.server.ts`: `buildContext` (NFL: lineup.server getMyMatchup/getTeamWeek/getStandings + engine.server getPlayerPool free agents; daily sports: hoops.server), `callBaller` (Anthropic Messages API, prompt caching), `recordSpend` (admin alerts at $60/$80 via notify).
- `src/lib/baller.functions.ts`: getBallerHome, getBallerChat, askBaller, rateBallerMessage, runBallerAction (re-checks, then lineup.server saveLineup / hoops saveHoopsLineup), pinBallerChat, getBallerAdmin, saveBallerSettings.
- UI: `src/routes/baller.tsx`, `components/baller/orb.tsx` + `.bbo*` styles in `styles.css`, `components/baller/ask-button.tsx` (top bar orb in `app-top-bar.tsx`; Ask buttons on the home matchup card `engine-panels.tsx`, `lab.waivers.tsx`, `lab.trade.tsx`, `lab.start-sit.tsx`), admin `src/routes/_league/admin_.baller.tsx` + ADMIN_GROUPS entry.

## 2026-11-08 — Event-sport Stubs, My Day, My Week, rivalries, Live Picks, Discord auto-posts (phone session)

**Migrations `0199_live_picks`** (new `live_picks` table: own-row select for users, writes service-only; `predict_ledger_once_idx` rebuilt to include `live_pick` / `live_pick_streak`) and **`0200_discord_auto_posts`** (service-only `discord_posts` + `discord-auto` cron every minute). Both features do nothing until applied.

- **Stubs for races/tournaments/GPs:** `stubs.ts` isEventStub/stubTitle/eventWinner; `stubs.functions.ts` event branch via `event-sports.server.ts` `lookupEventDay` + `eventPodium`; `stubs.new.tsx` date-only flow with a series picker. Onboarding offers every sport (`mergeSportOrder` short-order fix). Remaining hardcoded colors moved to tokens.
- **My Day** (`/today`, `src/routes/_league/today.tsx`): `my-day.ts` (pure, tested) + `my-day.functions.ts` getMyDay (favorite teams' games, followed games, events with alerts). Home has a My Day entry card. `toGame` is now exported from `sports-scores.server.ts`.
- **My Week** (`/my-week`): `my-week.ts` (pure, tested: window, points buckets, packs, team results, lineup notes, headline) + `my-week.functions.ts` getMyWeek (10-min memo per user). Fantasy lines from `lineup.server` getMyMatchup/getTeamWeek/getStandings by team id; season-long leagues only. Share card is fixed-color canvas. Linked from My Day and the league Recap header.
- **Rivalries:** `rivalry-series.ts` adds `rivalryHeat`, `heatLabel`, `rivalryOfWeek` (tests in `tests/rivalry-heat.test.ts`). `getRivalries` returns `upcoming` (this week's pairs). Page has Rivalry of the Week (with TauntButton when you're in it), By team / Top in the league; `series-record.tsx` shows the score and exports `RivalryOfWeekStrip` (home, season-long leagues).
- **Live Picks** (free, separate from Predict, always on): pure `live-picks.ts` (windows, settlement incl. 60 s next-score grace, streaks; tested), `live-picks.server.ts` settleLivePicks (called at the end of `refresh-scores`), `live-picks.functions.ts`, `components/live/live-picks.tsx` on the game page, `/picks` record + rules page. Points through `awardOnce` (everyday cap applies).
- **Discord auto-posts:** pure `discord-auto.ts` (tested) + `discord-auto.server.ts` runDiscordAuto + hook `discord-auto`. Sunday Sweat late-game/OT/final alerts and Sunday recap, Tuesday waivers, Wednesday rankings, Thursday start/sit (from the public PPR Lab snapshot), big pulls (via topPulls, so Hide my pulls holds), and new What's New lines (first run records the current list without posting). Channels without a webhook secret are skipped. No Discord /ask.

## 2026-11-08 — Upgrade audit: category win odds, speed, accuracy for every sport, security, offseason, Lab tools, engine split (phone session)

Full write-up: `docs/upgrade-audit-2026-11-08.md`. **Migration `0198_daily_projection_log`** (new service-only table). Everything degrades quietly before it's applied.

- **Security (please read):** `notify.functions.ts` notifyChatSent now checks league membership / DM participation and takes the sender name from the profile (anyone could push fake chat alerts to any league before). `notify.server.ts` notifyDirectMessage requires the author in the thread. Six hooks (`backfill-grades`, `backfill-history`, `refresh-dvp`, `refresh-nba-projections`, `refresh-odds-weather`, `settle-predict`) now use new `guardPublicJob()` in `job-guard.server.ts` — add the `x-job-token` header to their schedules to lock them fully. Removed unused `verifyCommishPin` from `league.functions.ts`.
- **Category win odds:** new `src/lib/category-odds.ts` (+ tests). `hoops.server.ts` teamWeek returns `restTotals`; scoreboard sides carry `categoryWinPct`; `win-probability.ts` WinSide.categoryWinPct used by winChance.
- **Speed (`hoops.server.ts`):** `loadPool` 90 s cache (`loadPoolFresh` does the work), `weekShared()`/`loadWeekShared()` per-request memo (`bundle.memo`), `lineupFor(..., prefetched)`, `getHoopsScoreboard(leagueId, week, onlyTeam?)`, `getHoopsMyMatchup` computes one game.
- **Accuracy:** `logDailyProjections` (called from `refreshDailySport`) + `readDailyAccuracy` in `hoops.server.ts`; pure `src/lib/daily-accuracy.ts`; `getDailyAccuracy` in `projection-accuracy.functions.ts`; "Other sports" section on `/projection-accuracy`.
- **Offseason:** `readDailyWeeklyRankings` returns `noGames` + season-value fallback; `getHoopsTonight` returns `seasonStart` (Opening week countdown in `hoops-planner.tsx`); Lab offseason note.
- **Lab:** `lab-daily.ts` `scheduleStrength`, `depthRooms`; `lab.sport.$sport.tsx` Strength of schedule card (Schedule tab) and new Backups tab (NHL/MLB).
- **Engine split:** new `src/lib/daily-engine.ts` (weekOf, weekDays, rosterCap, expandSlots, teamForPick, autoLineup, Lineup, lineupLockMode, scaleLine, dayAdjusted, playValue, HoopsPlayer) + `tests/daily-engine.test.ts`; `hoops.server.ts` imports them and re-exports dayAdjusted/playValue/HoopsPlayer.

## 2026-11-08 — Daily sports, second pass: knockout, roto, weekly lock, projections, college Lab (phone session)

Audit section 6 in `docs/daily-sports-parity-audit.md`. **Migrations `0196_roto_scoring`** (scoring_format check allows 'roto') and **`0197_daily_projection_prior`** (fantasy_players.prior_avg jsonb, prior_gp int, avg_season int). Code works before they're applied (select("*"), update fallback).

- Weekly / day lock for daily sports (`hoops.server.ts`): `lineupLockMode` + `lockClock()` from `league_settings.lock_lineups_at` ("first_kickoff" = first game of the day — was saved but ignored before; new "weekly" = one lineup a week, saved on the week's first day, locked at the week's first game). `setWeeklyLineup` (week-total best lineup) behind `startActiveHoops`/`startActiveHoopsWeek`. `LeagueSettings.lockLineupsAt` gained "weekly"; settings form offers it for daily sports. Roster screen hides the week grid and streams in weekly leagues.
- Roto: `fantasy-sports.ts` `ScoringFormat` + "roto", `usesCategories`, `rotoTable` (tested). `hoops.server.ts` `rotoStandings`, `computeStandings` roto branch (cw = roto points), `getHoopsStandings` returns `format`, `categories`, per-team `roto`. Create flow (`leagues.tsx`, `engine.functions.ts`, `engine.server.ts`), settings form, standings panels (`engine-panels.tsx`, `scores-broadcast.tsx`), power rankings (`power-rankings-ai.server.ts` gatherDaily), playoff odds off for roto (`playoff-odds.server.ts`).
- Projection model: new pure `src/lib/daily-projection.ts` (+ `tests/daily-projection.test.ts`). `hoops.server.ts` `loadModelPool` (NHL/MLB), `opponentMap` (30-min cache) on the bundle as `opp`, applied in `dayValue`; `syncFeedAverages` writes prior/avg_season. Unplayed lineup games in `teamWeek` now use `dayValue` too.
- College Lab: `lab-daily.ts` `LabDailySport` + "ncaaf" (groups, scales), `lab-daily.server.ts` next game from `hoops_game_times`, `appRosteredShare`, college stat columns; `lab.functions.ts` validator; Lab page hides Schedule for college; Breakouts still skips college.
- Knockout for NBA/NHL/MLB: `knockout.server.ts` sport adapters (`seasonWeek`, `weekTotals`, daily `seasonPoints`, `releaseDailyRoster`, `runDailyKnockoutChops` called from `refreshDailySport`), `knockoutMeta` final week = `hoops_leagues.weeks` for daily. `hoops.server.ts` `getHoopsTeamTotals` (weekDone), eliminated-team guard in `saveHoopsLineup` / `hoopsAddDrop`. `engine.server.ts` keeps knockout for pro daily sports. Create screen offers Knockout for every sport but college.
- Multi-team trades: no change — they already worked for daily sports (audit corrected).

## 2026-11-07 — Fantasy hockey / baseball / college parity (phone session)

Audit + what shipped: `docs/daily-sports-parity-audit.md`. **Migration `0195_daily_starts_limit`** (journal + snapshot added): `hoops_leagues.max_starts_week integer` (nullable). Code reads it with `select("*")`, so it's safe before the migration runs.

- `src/lib/hoops.server.ts`: removed basketball-only gates — add logging to `league_transactions`, weekly add cap + healthy-on-IR block, IR-only-for-Out rule, bestLineup optimizer in `startActiveHoops`, best-lineup future days in `teamWeek` (now respects a manager's saved future day), streams, Today (`getHoopsTonight`, returns `sport`), week grid. New `dayValue()` is the single day-value source. `syncNbaSeasonSchedule` → `syncSeasonSchedule(sport)` (NBA/NHL/MLB; inserts only upcoming "pre" games; offseason retry throttled to 6 h). Injury-change alerts from `syncDailyPlayers` / college sync (`injuryChangesFor`). Starts limit in `teamWeek` (`starts` on `SharedSide`), category score on scoreboard sides (`categories`, via `categorySide`). Best ball for daily sports (`bundle.bestBall` from `league_settings.schedule_json.best_ball`). `saveHoopsLimits(…, maxStarts?)`.
- `src/lib/hoops-model.ts`: availability reads 7-Day IL / LTIR; `countsAsStart`, `startsOverCap`; `waiverLines(…, positions)`, `tradeValue(…, gamesPerWeek)`, `GAMES_PER_WEEK`.
- `src/lib/hoops-alerts.server.ts`: sport-aware `holders` / `sendInjuryAlerts(changes, sport)`; new `sendProbableAlerts("mlb" | "nhl")` (called from `refreshDailySport`).
- `src/lib/fantasy-sports.ts`: `CategoryDef.ratio` takes key sums/weights + `scale`, new `sum`, `digits`; `sumOf`, `formatCategory`. **Fixes MLB ERA/WHIP (always tied before).** New MLB/NHL categories. `sportNoun("ncaaf")` = "college football".
- `src/lib/daily-feeds.server.ts`: box scores now store `qs` (MLB), `gmin` (NHL goalies), `fow` (NHL skaters).
- `src/lib/lab-daily.ts` / `.server.ts`: `scheduleExtras(…, sport)` replaces `hoopsExtras`; `dvpGroup(pos, sport)`, `dvpGroups`, `regularOutFloor`, `usageJump`, `BUY_SELL_SCALE`; trade value for every Lab sport. `src/routes/lab.sport.$sport.tsx`: only Analytics stays basketball-only.
- `src/lib/trade-grade.server.ts`: waiver-line values and lineup impact for every daily sport (season value per team game outside basketball).
- `src/lib/win-history.server.ts`: nightly job includes college.
- UI: `roster.tsx` (week grid for NBA/NHL/MLB, streams for all, best ball banner), `index.tsx` (Today card for all daily), `league-settings.tsx` + `hoops-planner.tsx` (limits card for all; starts limit for MLB/NHL; sport wording), `scores.$week.$home.tsx` (category board, starts line), `settings-form.tsx` (best ball toggle for daily sports).
- Tests: `tests/fantasy-sports.test.ts`, `tests/hoops-model.test.ts`.

## 2026-11-08 — Live scores overhaul: soccer, UFC, F1, NASCAR, golf, tennis (phone session)

Plan/audit: the "Live Scores Audit" doc. **Migration `0194_live_scores_overhaul`** (event_snapshots table, sport_games.events/home_form/away_form, cron `refresh-events` every minute). Code works before the migration lands (soccer columns are dropped from writes; snapshot reads/writes fail soft). Pure tests pass under bun; CI typechecks.

- Plumbing: new `src/lib/event-snapshots.server.ts` (`durableEvent`, `liveEventCounts`, `staleFeeds`); `event-sports.server.ts` board/detail/standings/profile go through it; new hook `src/routes/api/public/hooks/refresh-events.ts`; `refresh-scores` and `resolveBestDate`/`syncScoreboard`/`syncMonth` skip NASCAR/F1/golf/tennis; `live.index.tsx` no longer runs the team scoreboard query for them and shows their live badges (`getLiveCounts` adds `liveEventCounts`). Health alerts flag stale live event feeds (`health-alerts.ts` `staleEventFeeds`, `refresh-events` in EXPECTED_JOBS).
- Soccer: `src/lib/soccer-events.ts` (+ `tests/soccer-events.test.ts`), `src/components/live/soccer-bits.tsx` (scorers, red cards, goal strip, form dots, pitch, match summary); `eventRows` packs events/form/stat line; `getBoxScore` builds player tables from rosters; `live-situation` sends `xi`; situation panel redesigned (bars, pitch); play-row soccer labels; `src/lib/soccer-day.server.ts` (All competitions view via `getScoreboard` competition "all", default on Scores; minute refresh for every league with live/near matches); `collectLiveSports` passes each soccer match's competition to `syncPlays` (bug fix).
- UFC: `src/lib/ufc-card.ts` (+ test) fightcenter segments; `getUfcCard` real segments, start times, broadcasts, title labels; card schedule + countdown in `ufc.tsx`; `syncUfcFightNotes` writes round-by-round core plays with fighter ids (result row sequence 9999); fight page tabs Fight + two fighter tabs (`UfcFighterTab`); `getUfcFighter`/`getUfcFight` durable.
- F1: race Int column, qualifying "Out in" (Q1/Q2/Q3), tyre swatches (`TyreCell`), richer ESPN fallback. NASCAR: Behind column, laps down, pit road, laps since stop, stage countdown/overtime, stage points in the live points projection, stage flags only once reached (pure helpers in `event-math.ts`, tested).
- Golf: `golfCutRule` (feed cut count, majors by name, no cut for small fields), `golfLeaderLine` in the status line, Rounds toggle in the board. Tennis: `tennisChampionLine`, board keeps finished events and adds calendar entries when the feed has them, order of play by court, honest "set scores only" note.
- Alerts: `src/lib/event-alerts.ts` (+ test) and `event-alerts.server.ts`; options for nascar/f1/golf/tennis in `game-alert-events.ts`; bell on the event page.
- Not done: soccer shot map and H2H, UFC career striking/grappling rates and judges' cards, NASCAR playoff cutline and headshots, golf strokes gained and extra tours, tennis bracket/H2H/match stats, Stubs and Moments for events (all need provider fields verified first, or a Stubs data change).

## 2026-11-08 — Nightly check: 11-07 changes not logged above

- `1ef7ee4` Tests updated for the new Defense pack price gap and weekly goal amounts. This fixed the test failure from `b6b0e9e` (BB Points 2.0); CI has passed on every commit since.
- `b6b0e9e` added `/points` to `routeTree.gen.ts` by hand; Lovable's `2946baa` regenerated the file (route order only), and `86f2738` restarted the backend and database. There is no "Applied pending migrations" commit for `0192_bb_points_v2` / `0193_bb_level_rewards` and `types.ts` was not regenerated — confirm in Lovable that both ran.

## 2026-11-07 — Live play feed: faster open, one-at-a-time reveal (phone session)

Plan: `docs/live-feed-speed-plan.md` (all five steps shipped). **No migrations.** Not typechecked locally (no package installs in this session) — CI runs `tsgo` + vitest; the pure tests (`tests/staged-plays.test.ts`, `tests/score-freshness.test.ts`) pass under bun.

- `src/lib/score-freshness.ts` `gameNeedsPull`: a live game with stored plays is answered from storage (was: wait on ESPN when the row was >6 s old). The page's heartbeat + realtime fill in. Test updated.
- `src/lib/live-realtime.ts`: one `invalidateQueries` when the game channel reports SUBSCRIBED, so plays that landed between first read and channel open don't wait for the 15 s poll.
- `src/components/live/play-row.tsx`: `PlayRow` is `memo(...)`. New `shell` state: when `unresolvedPlay` is true because the text is empty (`playTextPending`), the headline is a shimmer bar.
- `src/routes/live.$gameId.tsx`: `logoFor` / `statFor` are `useCallback`; per-row athletes, chips, tags and Moments are built once in `rowExtras` (Map by sequence) instead of per row per render. `plays` now comes from `useStagedPlays(allPlays, live, key)`; `latest` = `shownPlays[0]`. "Loading plays…" → `PlayFeedSkeleton` (premium; classic keeps the line).
- New `src/lib/staged-plays.ts` (pure): `planReveal` — 1 new play instant; 2–6 staged every 380 ms oldest first; 7+ → all but newest 3 instant, then those 3 staged; not live / hidden tab / first load → all at once; never merges. New `src/lib/use-staged-plays.ts` hook owns the timers, flushes on `visibilitychange`, resets per game.
- `src/components/live/scoreboard-skeleton.tsx`: `PlayFeedSkeleton` (3 play-shaped rows).
- `src/lib/live-feed-details.ts`: `unresolvedPlay` also true for textless latest live plays; new `playTextPending`.
- `src/lib/sports-scores.server.ts` `runPlaySync`: football (sequence-numbered) feeds keep a play with a type but no text while the header says the game is in progress, so its card frame shows at once; the text lands on the same row next pull. Index-ordered sports and finals still drop textless plays.
- `src/styles.css`: `livePushDown` on `li[data-latest] + li` (off under reduced motion).
- `src/lib/whats-new.ts`: highlight added.

## 2026-11-07 — BB Level rewards, much bigger

- Ladder rebuilt in `src/lib/points.ts`: ~55,000 points, 43 bonus packs, 26 Vault packs (free packs with a guaranteed best card: Holo → Cracked Ice → Gold Foil → Molten → Superfractor → Black 1/1 at L30), 1,200 Set Points, 25 level-only items incl. 4 taunts, free-pack perks +1/+2/+3 at 15/25/30, +1 bought at 20.
- Level progress now ignores level-reward points (`levelProgressPoints`, ledger `points_level`).
- Vault packs: `openVaultPack` in `packs.server.ts` (floor passed into rollPackFinishes; its own free slot), `openVaultPackFn` / `myVaultPacks` in `packs.functions.ts`, "Your Vault" panel in `packs-store.tsx`. Level taunts now show in `tauntState`.
- Migration `0193_bb_level_rewards`: points_progress.vault_packs + level_points_paid, `points_vault_opens` (RLS, service only), rpcs `points_vault`, `points_level_paid`, `points_add_set_points`, level taunt shop_items.

## 2026-11-07 — BB Points 2.0 + BB Level

- New `/points` screen (Today / Levels / Earn / History), new `src/lib/points.server.ts`, rewritten `src/lib/points.ts` (+ `points.test.ts`), `src/components/points/*`; top-bar pill now links to `/points` (PointsSheet removed) and runs the daily sync (`claimDaily`).
- Earning: daily streak 10→40 (+150 at 7, +600 every 30), 3 server-verified daily challenges (25 each, +50 all, +150 weekly for 5 days), live games 10 each (3/day, `useLiveWatchReward` in `use-live-pulse.ts`), fantasy 20/15/40/20 proj/75 win/150 playoff/50 top/1,000 title (4+ teams, max 3 leagues), Player Card 85+ games 15–30 (`cards.server.ts`), Stubs 25+15, superlatives 25/150. Cap 400 → 600.
- BB Level: 30 levels by lifetime earned, rewards: points, 20 bonus packs, 21 level-only cosmetics (frames/banners/titles/bubbles), +1 free pack/day at 15, +1 bought at 20, +2 free at 30. Packs limits read level perks + bonus packs in `packs.server.ts`.
- Prices: packs 250 / Defense 175, Player Cards 400, Moments 1,000/1,750/3,000; shop re-tiered by rarity. 1,000 relaunch gift for accounts made before Nov 8.
- Migration `0192_bb_points_v2` (journal + snapshot added): predict_award cap 600, `points_progress` table (RLS, service only), `points_bonus_packs` rpc, unique one-time index on predict_ledger, open Moment prices, shop re-tier, level items. `routeTree.gen.ts` gained `/points`.

## 2026-11-07 — Nightly check: early 11-07 changes not logged above

- `f3730c1` Packs rip with any swipe or a tap and never snap back; when free packs are unlimited, another free pack is offered.
- `c8f59d8` Cards expansion: new Stained Glass, Nebula, Molten and Black 1/1 finishes; six inserts (City Lights, Boom, Milestone, Rookie, Duo, Holiday) in any finish; per-card reveals; "Top pulls today" with a Hide my pulls option. Migration `0186_cards_expansion` (Lovable copy `0187_0186_cards_expansion`).
- `b988cb8` Site admin pack boosts per person: luck, best-card floor, inserts, free packs a day and how long the boost lasts (`admin-odds.tsx`). New table `card_odds_boosts` (RLS on, server-only) in `0188_card_odds_boosts` (copy `0189`).
- `a812f0c` / `17a90f8` BB Score 2.0: position-aware calibrated curves, targets, clutch, overtime, opponent strength; an upgrade job re-grades history and every copy (cards, Moments, Card XP, Pick 5, mini games). Migration `0190_bb_score_v2` adds `bb_version` / `pos_group` to `player_game_scores` (copy `0191`). The first commit failed the type check; the second fixed it.
- `e762b5f` Binder Value and Binder rankings; everyone's binder can be viewed read-only.
- `5abc0df` Cards: fixed a Players tab crash from an old saved device copy; screen-cache copies from older builds are dropped; card canvas/texture memory cut so long lists don't blank the screen.
- Lovable bot: applied the migrations above and regenerated `types.ts`.

## 2026-11-07 — Nightly check: late 11-06 changes not logged above

- `fd2806c` Phones show the "Active now · N" count in the top bar; Settings moves into the profile menu on phones. New tier names used in admin/intro; gem Player Card exports (`card-art.ts`).
- `de12656` Cards show full player names instead of box-score short names (looked up by athlete ID, saved once to `card_players`); Top players list; tier road on the card sheet.
- `266982e` Box scores premium redesign: line score with team tiles, Game leaders face-off, team stats bars in team colors, team tabs with summary chips (`box-score.tsx`, `team-box-table.tsx`, `game-insights.tsx`).
- `729e56d` / `0cefad2` Site admin pack limit switches on the Packs page: purchase limit on/off, free limit on/off, limits on the admin's own account on/off (off = unlimited; all default on). Set Cards show the game and stats bigger (`card-print.ts`).
- `5efad93` Packs pull from the whole season so far (not just the last two weeks); new "How rare is each?" rarity guide (`rarity-guide.tsx`).
- Lovable bot commits: type-only tweaks in `set-card-art.tsx`; regenerated `routeTree.gen.ts` and `types.ts`; applied migrations as `0181_apply_pending_database_migrations` (schema reload only), `0184_0183_creator_writer` and `0185_0183_cards_reset` (copies of the two `0183_*` files, which shared the number 183).

## 2026-11-06 — NFL Offense/Defense packs, numbers on every card, easier tear, compact start (phone session)

- `src/lib/packs.ts`: `PACK_KINDS` nba / nfl_off / nfl_def, `PACK_PRICES` (Defense 100 less), `positionInPack` (Offense QB/RB/WR/TE/K, Defense DEF; O-line never — no box-score stats), `multiplierStatsFor` per kind (new `pass_def`; TD multiplier = rush + rec TDs). Tests added.
- `src/lib/packs.server.ts`: `poolFor(kind)` filters positions; `packState.available/prices` per kind; `openPack(kind)` (kind stored in the pack's multiplier json — no schema change). `jerseysFor` now falls back to ESPN's athlete record (`athleteJersey` in sports-players.server.ts), caches, and backfills `set_prints.jersey`; Locker backfills `card_players.jersey`; buying stores the number. Shop lists carry `jersey`.
- `packs.functions.ts` `openPackFn` takes `{ kind, free }`.
- UI: pack store has NBA · NFL Offense · NFL Defense (price under each); wrappers say "NFL OFFENSE PACK" etc.; odds sheet explains sides. Tear opens after ~a quarter of the pack's height. `heroText` falls back to the last name (never initials). Start screen header compacted and the page scrolls.

## 2026-11-06 — Cards as its own area (phone session)

- `src/components/cards/cards-shell.tsx` (new): Cards' own frame (replaces LiveShell on `/cards`): live-set-colored backdrop with engraved rings, header with set name, stats row (Player Cards, Set Cards, free pack, BB Points), pill tabs Packs · Players · Locker · Binder · Moments. No pull-to-refresh.
- `src/routes/cards.tsx`: new `players` view (CardsShop with `inCards`), "Browse players" stays in Cards (was `/shop`, which lit Fantasy), richer Locker/Moments empty states. Walkthrough's free-card button → `/cards?view=players`.
- `src/components/cards/cards-shop.tsx`: `inCards` prop with a Players header.
- `src/components/app-top-bar.tsx`: `/cards` is a section root (home button no longer jumps to Fantasy).
- `src/routes/start.tsx`: Cards joins Lab/Status/Stubs as four equal tags (2×2), each with a dropdown; Cards' dropdown lists the details and an "Open today's free pack" button, plus a dot when the pack is waiting.
- `src/styles.css`: new semantic token `--cards` / `bg-cards`, `text-cards`, `border-cards`.

## 2026-11-06 — Cards up front; no pull-to-refresh on Scores (phone session)

- Card database still not applied: the server error was `Could not find the function public.card_buy(...)` — the 0177/0179/0180 migrations haven't run. They're applied on **Publish** in Lovable; Site Admin → Player Cards shows a health panel.
- Site Admin → Content → **Cards** (`/admin/cards`, new `src/routes/_league/admin_.cards.tsx`, route tree entries added by hand like honors): card health panel, explainer image, Set Studio. Removed from the Overview page.
- `src/components/live/world-toggle.tsx`: new **Cards** section tab (Fantasy · Scores · Cards · Lab · Status · Stubs) with a pulsing dot while today's free pack is unopened (`getPackBadge` in `packs.functions.ts`, `packBadgeQuery`).
- `src/components/cards/pack-ready-strip.tsx` (new): "Your free pack is ready" banner (auto-opens the pack) on Fantasy home, Scores home and the Shop's Player Cards section. Shop buttons now lead with "Open packs". Top-bar menu item renamed "My cards". `/cards` added to `MAIN_SCREENS`.
- `src/components/live/live-shell.tsx`: removed `PullToRefresh` from every LiveShell screen (Scores, game, player, team, compare, cards…) — it fought sideways swipes. Fantasy and Lab keep theirs.

## 2026-11-06 — Cards: database ensure, new walkthrough, new explainer (phone session)

- `drizzle/migrations/0180_cards_ensure.sql` (+ journal with a real current `when`, snapshot): repeats 0177 + 0179 (all idempotent). Root cause of "Cards are still being set up": 0166 was added to the journal with an older `when` than 0167/0168, which had already been applied, so the migrator skipped it. Tested on a fresh local Postgres and on top of an existing one.
- `src/lib/cards.functions.ts`: `explained()` — admins see the raw database message after the friendly one; `cardsHealth()` in `getCardAdminStats` checks every card table/column and function (reads, or calls rejected before any write); `getCardIntro` now versioned (`CARDS_INTRO_SINCE`, shows again for everyone) and returns the live set + free packs left.
- `src/components/cards/admin-cards-tools.tsx`: health panel. `src/lib/packs.functions.ts`: uses `explained()`.
- `src/components/cards/cards-intro.tsx`: rewritten (Packs are here → How it works → Four finishes → Today: open free pack / claim free Player Card). Local key `bb-cards-intro-seen-v2`. "Open my free pack" sets `AUTO_OPEN_KEY` and `packs-store.tsx` opens the free pack on arrival.
- `src/lib/card-art.ts`: `explainerImage()` rewritten for Cards 2.0.
- `AGENTS.md`: migration timestamp rule.

## 2026-11-06 — Cards 2.0: packs, sets, Set Cards, Multipliers (phone session)

Full plan: `docs/cards-2-plan.md`.

- `drizzle/migrations/0179_card_packs.sql` (+ journal/snapshot; renumbered after `0178_hoops_extras`): `card_sets` (seeded Founders + Sets 1–6 Genesis→Tide, two weeks each from Nov 6), `set_prints`, `user_set_cards`, `pack_opens`, `user_multipliers`; `card_settings` + `packs_since_foil/packs_since_gold/set_points`; `card_moments` + `pack_copies/pack_pulled`. SQL functions `set_print_lock`, `pack_commit`, `pack_craft`, `multiplier_apply`, `multiplier_remove` (service_role only). Existing claimed Moments copied into the Founders set. Verified on a local Postgres 16 with stubs (limits, BB Points, Gold run → Foil, Moment pack copies, dupes → Set Points, craft, multipliers, rerun-safe).
- `src/lib/packs.ts` (new, pure, `tests/packs.test.ts`): finishes + odds, pity, pools, pack picking, Multiplier stats/strength/bonus/slots, stamps, collection XP, set helpers.
- `src/lib/packs.server.ts` (new): pools from `player_game_scores` in the set window, crypto RNG roll, `openPack`, binder loaders, `collectionByAthlete`/`collectionXpFor`, crafting, `addClaimedMomentCard`, Multiplier bonuses for `awardCardXp`, pack audit. Jerseys: NBA `fantasy_players.jersey`, NFL `nfl_players.number` by ESPN id.
- `src/lib/packs.functions.ts` (new): `getLiveSet`, `getPackStore`, `openPackFn` (returns level-ups), `getBinder`, `getCraftOptions`, `craftSetCard`, `applyMultiplier`, `removeMultiplier`, `getSetStudio`, `saveCardSet` (admin, no overlapping live windows). `src/lib/packs-queries.ts` (new).
- `src/lib/cards.functions.ts`: Locker XP = live XP + collection XP (`LockerCard.liveXp/collection/multipliers/slots`; `editions` and `setCardEdition` removed); claimed Moments also become Set Cards; `DropRow.packCopies/packPulled`; `friendly` exported with pack error codes.
- `src/lib/cards.server.ts`: Multiplier bonus folded into the logged game's XP (boost `multiplier`), marked used after apply; level-up alerts use collection XP (momentBonusFor removed); Moments open 1 h after creation, `owners_until = opens_at`, owners notified "opens in 1 hour", `pack_copies: 5`.
- `src/lib/cards.ts`: `MOMENT_OWNER_HOURS = 0`, `MOMENT_OPEN_DELAY_HOURS`, `XpBoost` + `multiplier`, `dropPhase` "soon".
- `src/lib/card-art.ts`: Player Card is now one Signature design (guilloche rosette, engraved ring, tier glow/burst/prism/laurel); `drawSetCard`, `drawMultiplierCard`, `drawPackWrapper`, `drawCardBack`, stamps, paint helpers, `setCardImage`; explainer text updated. EDITION_ART now keyed by `SetDesign`.
- UI: `/cards` tabs Packs (default) · Locker · Binder · Moments. New `packs-store.tsx`, `pack-opening.tsx` (tear-to-open pack, rarity reveals, particles), `binder.tsx`, `set-card-art.tsx`, `set-studio.tsx` (mounted in Site Admin), `save-image-button.tsx`. `card-sheet.tsx` rebuilt (XP breakdown, Multipliers, his Set Cards, Make a card). `drop-card.tsx`/`live-drops-strip.tsx` show "opens in" and pack copies. `cards-intro.tsx` pages rewritten. Keyframes in `styles.css`.
- `AGENTS.md`, `src/lib/AGENTS.md`, `src/lib/whats-new.ts` updated.

## 2026-11-06 — Free card claim fix, readable toasts, card redesign (phone session)

- `drizzle/migrations/0177_cards_repair.sql` (+ journal/snapshot): re-runs the whole 0166 Player Cards setup (all idempotent) and `NOTIFY pgrst, 'reload schema'`. Claiming the free card failed with the generic "Couldn't buy this card" — the card tables/`card_buy` were most likely never created or not visible to the API (the generated `types.ts` has no card tables, and `settingsFor` hides read errors so "Free" still showed).
- `src/lib/cards.functions.ts` `friendly()`: unknown errors are logged server-side (`[cards]`), missing-schema errors get a "still being set up" message, others show `(ref CODE)`.
- Toasts: `Toaster theme="dark"` in `__root.tsx`; `styles.css` forces toast text to `--foreground` and makes the premium glass nearly solid (Sonner's light theme drew dark text on the dark glass).
- `src/lib/card-art.ts`: the stick-figure silhouette (`POSES`, `poseFor`, `drawStage`, `drawSilhouette`, `drawMotif`) is gone. Hero = extruded metal jersey number (`heroText`: number, else initials) via `drawNumeral`. `EDITION_ART` gives each season motif its own frame cut, full background, hero treatment and name plate: Genesis prizm burst, Meridian orbit medallion, Circuit neon grid, Monolith slab, Halo cathedral window, Tide ribbons. Team color via `vividColor`; colors rotate per six-season cycle. `CardArtSpec`, exports and sizes unchanged. Tests: `tests/card-art.test.ts`.
- `src/lib/whats-new.ts`: one highlight line. `AGENTS.md`: Player Cards art rule updated.

## 2026-11-06 — Basketball part 3: planner, limits, alerts, badges (phone session)

- `drizzle/migrations/0178_hoops_extras.sql` (+ journal/snapshot; 0177 was taken by cards): `hoops_leagues.max_adds_week`, `max_games_week`; `hoops_alert_log` (server-only dedupe); `refresh-hoops-intel` cron every 20 min; basketball badges `hb_win`, `hb_high`, `hb_streak3`, `hb_1500`, `hb_blowout`.
- `src/lib/hoops-model.ts`: `cappedGames`, `blowoutRisk`, `minutesShift`, `streamGain` (+ tests).
- `src/lib/hoops.server.ts`: `teamWeek` collects starter games then applies the weekly games cap; returns `gamesLeft`, `gamesCap`, `capped`, per-day `games`. `SharedSide.games` + `days`. `hoopsAddDrop`: weekly add cap, healthy-on-IR block, logs `league_transactions` kind `add`. `saveHoopsLineup`: IR only for Out. `startActiveHoops` (nba): optimal lineup via `bestLineup` around locked players. New: `syncNbaSeasonSchedule`, `getHoopsWeekGrid`, `setHoopsDayStart`, `getHoopsStreams`, `getHoopsTonight`, `saveHoopsLimits`. `refreshDailySport("nba")`: season schedule once/nightly, minutes alerts nightly.
- `src/lib/espn-hoops-intel.server.ts`: writes only changed/stale rows; injury changes → `hoops-alerts.server.ts` (new: injury alerts, late scratches, minutes alerts).
- `src/lib/hoops.functions.ts`: week grid, day start, streams, tonight, limits get/save.
- UI: `src/components/league/hoops-planner.tsx` (new: HoopsWeekGrid, HoopsStreams, HoopsTonight, HoopsLimitsCard). `roster.tsx`: Today's lineup / Week grid toggle, streams card, buttons renamed Optimize today / Optimize week. `index.tsx`: Tonight card (nba). `league-settings.tsx`: Weekly limits card (nba). `scores.$week.$home.tsx`: passes `swing` to win odds (basketball odds on this page were using football swings), games-left line, Week by day planner.
- Lab: `hoopsExtras` playoff window (league playoff weeks or the season's last 3 weeks) → `LabDaily.playoffs`, `LabDailyPlayer.playoffGames`; Schedule tab gets a Playoffs view.
- `src/lib/badges.server.ts`: basketball badges from `hoops_team_weeks` + `hoops_matchups`.

## 2026-11-06 — Basketball fantasy overhaul, part 2 (phone session)

- `src/lib/hoops-model.ts`: `waiverLines` (league-wide best lineup → best free player per position) and `tradeValue` (per-week value above the line + 15% depth credit, Out = half). Tests added.
- `src/lib/trade-grade.server.ts` `computeNbaTradeGrade`: the league's own scoring/slots (was default points), values from `tradeValue`, lineup impact = `rosterStrength(...).starters` before/after, roster-limit warning.
- Lab: `getLabDailyData` takes `leagueId` (member check) → `getLabDaily(sport, leagueId)` uses that league's scoring, slots and team count (cache per league); new `listMyDailyLeagues`. `LabDailyPlayer.trade`, `last10Delta`; `LabDaily.scoringFrom`; `buySellBoard` in `lab-daily.ts`. `lab.sport.$sport.tsx`: scoring picker chips, Trade tab on `readDeal` + trade values (NBA), new Buy / Sell tab.

## 2026-11-06 — Basketball fantasy overhaul, part 1 (phone session)

- `drizzle/migrations/0176_hoops_overhaul.sql` (+ journal/snapshot): `fantasy_players.intel` jsonb + `intel_at`; new `hoops_team_weeks` (league/team/week → points, totals; RLS members read); cron `refresh-hoops-intel` every 2 h at :37.
- `src/lib/espn-hoops-intel.server.ts` (new): ESPN fantasy basketball `kona_player_info` (x-fantasy-filter, 1200 players, season `currentSeason("nba")`) → true eligible positions (slots 0–4 → PG/SG/SF/PF/C), injury status, ownership/ADP, ESPN season projection per game, last 7/15/30 splits, player-rater ranks. `src/routes/api/public/hooks/refresh-hoops-intel.ts` (new; routeTree entries added by hand). `syncDailyPlayers("nba")` no longer overwrites positions/injury for players with intel < 3 days old and runs the intel sync after the roster sync.
- `src/lib/hoops-model.ts` (new, pure, tested in `tests/hoops-model.test.ts`): `projectLine`, `availabilityOf`/`todayFactor`/`seasonFactor`, `positionRanks`, `positionLabel`, `bestLineup`, `rosterStrength`/`strengthScores`, `HOOPS_WIN`.
- `src/lib/hoops.server.ts`: `loadPool("nba")` → `loadHoopsPool` (projectLine with ESPN prior; `value` = proj × season availability × evidence; `posRanks`, `availability`, `basis`, `market` on HoopsPlayer). `teamWeek`: future days use `bestLineup` over players with games (rest-of-week projection); returns `days[]` per-day totals. `getHoopsTeamWeek` player rows: `points` = today's points, `projected`/`liveProjected` = today's, `statLine` = week total. `sharedSide` sets `swing: HOOPS_WIN`; hub `winA` via `winChance` (`hoopsWinPct`). `finishedWeeks` caches closed weeks in `hoops_team_weeks` (standings, lore). `getHoopsTeamRanks("nba")` → `hoopsTeamRanks` (lineup-first, rooms G/F/C + "UTIL + bench", waiver line per position).
- `src/lib/win-probability.ts`: optional `WinSide.swing` {sdShare, sdFloor, systematic} overrides football defaults.
- `src/lib/nba-projections.server.ts`: season baseline from `projectLine` (ESPN prior + season); `posGroup` from true eligibility.
- `src/lib/engine.functions.ts` `teamRoster` (daily sports): uses `loadPool` (was `Number(season_avg)` → NaN).
- Lab: `lab-daily.ts` (+ `posRanks`, `market`, `basis`, `games7/14`, `schedule`, `dvp`, `outByTeam`, `dvpGroup`, `streamScore`), `lab-daily.server.ts` `hoopsExtras`, `lab.sport.$sport.tsx` new Schedule / Matchups / Opportunity tabs (NBA), position ranks + ESPN rank/ADP in Rankings, Pickups use ESPN ownership.

## 2026-11-06 — Superlatives: durable cache, ESPN timeout (phone session)

- `src/lib/superlatives.server.ts`: `getSuperlatives` now goes through `durableFeed` (`lab_cache` key `superlatives:v1:<leagueId>`, fresh 15 min, last copy served up to 7 days while it rebuilds); the old body is `buildSuperlatives`.
- `src/lib/trade-history.server.ts` `espnJson`: 10 s timeout (`AbortSignal.timeout`) so one hung ESPN request can't hang Superlatives / trade history.
- `src/lib/trade-history.functions.ts` `leagueSuperlatives`: `recordSuperlatives` runs without holding up the response.

## 2026-11-06 — Game screen: feed starts higher (phone session)

- `src/components/live/game-header.tsx` (premium header): Follow / Alerts / Share / Stubs moved from the row of four big buttons to small round icons in the top line (beside TV and viewers); team tiles 46 → 38 px, score 46 → 38 px, tighter padding. The alerts popover also holds the favorite-team toggles.
- `src/components/live/game-actions.tsx` (classic header menu): optional `teams` prop shows the favorite-team toggles there too.
- `src/routes/live.$gameId.tsx`: the standalone "Favorite" team row under the header is gone (it's in those menus); tab bar margin 3 → 2.
- `src/components/live/situation.tsx` `Shell`: collapsed = header line only (momentum run, bonus, timeouts / strength / formation still in it); tap to open the full card. The "Tap header for full situation" footer is gone. `forceOpen` keeps soccer's Lineups toggle working; Final summary shows the deciding moment in its header.
- Applies to every sport (all game pages share these). No data or behavior changes.

## 2026-11-06 — Lab depth stats: don't cache a copy without them (phone session)

- `src/lib/lab-usage-extra.server.ts` `readUsageExtra`: when another request holds the rebuild lease and the cached copy predates the depth stats, waits (polls every 3 s, up to 60 s) for that rebuild instead of returning the old copy.
- `src/lib/lab-intel.server.ts` `buildIntel`: an intel build with no `deepTgt` anywhere isn't kept in memory and triggers one background rebuild (`primeLab`, at most every 2 min per key).

## 2026-11-06 — Lab intel cache key bumped to context-v2 (phone session)

- `src/lib/lab-intel.server.ts`: intel cache key `context-v1` → `context-v2`, so the first Lab load after publishing builds fresh intel (with the new depth stats) instead of serving the old cached copy for up to 6 hours while it rebuilds.

## 2026-11-06 — Lab depth stats: deep targets, end-zone targets and more (phone session)

- `src/lib/lab-usage-extra.server.ts`: the play-by-play pass also stores (in `extra.adv`, per ESPN id, per week) `deepTgt`, `deepRec`, `deepYd` (20+ air yards, `DEEP_AIR`), `ezTgt` (air yards ≥ yardline_100), `uay` (air yards on incompletions), `tgt3d` (third-down targets) for receivers, and `deepAtt` + `scr` (scrambles) for QBs. Targets/attempts write 0s first so "none" is a recorded 0. `readUsageExtra` rebuilds once early if the cached copy has no `deepTgt` (so it shows up without waiting 12 h).
- `src/lib/trends-board.ts`: new trend keys (labels, per-position lists, boards, volume floors) incl. derived `deepRate`, `deepAttRate`, `hvt` (targets + carries inside 10).
- `src/lib/lab-boards.ts`: Leaders stats `deepTgt`, `deepRate` (ratio), `deepRec`, `deepYd`, `ezTgt`, `uay`, `tgt3d`, `hvt`, `deepAttRate` (ratio), `scr`; new group "Deep & scoring" (`src/routes/lab.leaders.tsx` GROUPS); combo presets "Deep threat", "TD upside". `ratioParts` takes optional intel/id.
- `src/lib/lab-graphs.ts`: graph metrics `deep`, `endZone`, `unrealized`, `hvt`, `deepThrows`, `scrambles`.
- Tests: `tests/depth-stats.test.ts`. What's New line; `src/lib/AGENTS.md` rule.

## 2026-11-06 — QB splits data loads faster (phone session)

- `drizzle/migrations/0175_qb_splits_faster.sql` (+ journal, `meta/0175_snapshot.json`): cron `refresh-qb-splits` now every 10 minutes.
- `src/lib/qb-splits.server.ts` `syncQbSplits`: current season first (when 20 h old), then every missing past season while under a 60 s budget (`RUN_BUDGET_MS`); runs with nothing to do return after two reads, no writes.

## 2026-11-06 — QB splits: player stats with each quarterback (phone session)

- `drizzle/migrations/0174_qb_splits.sql` (new, added to `meta/_journal.json` + `meta/0174_snapshot.json`): table `nfl_game_lines` (one row per QB/RB/WR/TE per game, `team_game` = `game_id|team`, ESPN + gsis ids, `stats` jsonb in our stat keys; RLS read for signed-in, writes service role) and cron `refresh-qb-splits` (hourly at :23; changed to every 10 min in 0175). **If the terminal session also added a 0174 migration, renumber one of them.**
- `src/lib/qb-splits.ts` (new, pure, tested in `tests/qb-splits.test.ts`): nflverse CSV parsing, `teamGames` (primary QB = most dropbacks; a game counts for him at 75%+, else "mixed"), `playerQbSplits` (per-QB summaries scored with league rules, usual QB weighted to the current team/season), `qbProfile` (a QB's starts: volume, efficiency, EPA/dropback, catch rate/yards/TD rate by position, WR1/WR2/TE1/RB1 averages, top targets per team-season), `qbOutlook` (player's line with the usual QB × shrunk ratios of the two QBs' offenses: pass volume, catch rate, yards per catch, TDs per target; rushing unchanged; scored with `scoreProjection`).
- `src/lib/qb-splits.server.ts` (new): `importGameLines(season)`, `syncQbSplits()` (one missing past season per run, current season when 20 h old, drops seasons outside the window; marker in `lab_cache` key `qb-splits:marker`), `getQbSplitsView(playerId, rules, customQb)`.
- `src/lib/qb-splits.functions.ts` (new): `getQbSplits` (scores with the app league's `scoring_json` when given, else Lab scoring) and `listQbOptions`.
- `src/routes/api/public/hooks/refresh-qb-splits.ts` (new, job token + lease; `?force=1` re-pulls the current season).
- UI: `src/components/qb-splits/qb-splits-panel.tsx` (new, shared). Player card (`player-card-sheet.tsx`) gets a "QB splits" tab for QB/RB/WR/TE ("Full schedule" tab label shortened to "Schedule" when it shows). New Lab tool `/lab/qb-splits` (`src/routes/lab.qb-splits.tsx`, in `lab-tools.ts` and the discovery workspace). `src/routeTree.gen.ts` got the generator's entries by hand — keep the generator's output if it rewrites it.
- What's New line, root `AGENTS.md` rule.
- Data: see the "loads faster" entry above (all seasons on the first 10-minute run).

## 2026-11-06 — Site Admin switch for PFF data (phone session)

- `src/lib/pff-access.server.ts` (new): `pffPublic()` reads `site_settings` key `pff_public` (`{ enabled }`, default on, 60 s memo).
- `src/lib/site-settings.functions.ts`: `setPffPublic` (site admin only). `src/lib/site-settings.ts`: `pffPublicQuery`.
- `src/lib/lab-intel.server.ts`: skips `readPffSeason` when off; intel cache key gets `:nopff`. `src/lib/projection.server.ts` (`gatherWeekInputs`): no PFF layers when off. Admin Trade Lab unchanged (always uses PFF).
- `src/components/admin/pff-switch.tsx` (new) in Site Admin → owner tools; flipping it saves, then calls `rebuildProjectionEngine` for this week.

## 2026-11-06 — Lab upgrades: TD luck, D/ST model, weather effects, handcuffs (phone session)

- `src/lib/team-context.ts` (new, tested in `tests/team-context.test.ts`): `TeamAgg`/`TeamContext` (per team offense/defense: plays, run/pass EPA, success, red-zone trips/TDs, sacks, INTs, fumbles lost, points, yards, defensive/return TDs), `ScoringAgg` (carries/targets, red-zone, goal-line, expected TDs from `XTD_RATES` by yard line, TDs), `tdLuck` with `TD_CARRYOVER` 0.385, `weatherImpact` with fitted `WEATHER_EFFECTS`.
- `src/lib/dst-streams.ts` (new, tested): component D/ST model (sacks, INTs, fumble recoveries, TDs, safeties, points and yards allowed) scored with league rules via `pointsAllowedPoints(..., true)` and `expectedDefenseYardsPoints`. Fitted on nflverse 2021–2026 wk 9.
- `src/lib/pbp-context.server.ts`: the weekly import also stores `teams` and `scoring` (new columns read: rusher/td player, td_team, touchdown, two_point_attempt, success, interception, fumble_lost, passing/rushing yards, home/away team, running scores). `backfillKickingContext` now also re-imports when `teams` is missing. `PbpContext` gains `teams`/`scoring`.
- `src/lib/lab-intel.server.ts`: `LabIntel.teams` and `LabIntel.scoring`. `src/lib/lab.server.ts`: `LabPool.rules` (full league scoring).
- `src/lib/lab-boards.ts`: `defenseStreams(..., rules?, counted?)` uses the D/ST model for every week when `intel.teams` exists (cell `model`, `expected`, `parts`, `venue`; official projection stays in `proj`); `defCellPoints`. `handcuffBoard(players, intel, weeksLeft)` uses fitted `HANDCUFF_MODEL` (1.39× own + 0.35 × gap, 11% miss rate) and ranks by `rosValue`; adds `expStarts`.
- Pages: new `/lab/td-luck` (`src/routes/lab.td-luck.tsx`, added to `lab-tools.ts` and the discovery workspace; `src/routeTree.gen.ts` got the generator's entries — keep the generator's output if it rewrites it). `/lab/defenses` shows the model with Proj and a tap-open box score. `/lab/weather` shows expected effect per position. `/lab/handcuffs` shows expected starts and rest-of-season points.
- Tested and NOT shipped: EPA allowed per play doesn't predict later points allowed better than points allowed itself (WR −0.05 vs 0.13, RB 0.13 vs 0.25 correlation), so Points allowed / Schedule are unchanged. Route participation is PFF data (licensed) — not shown publicly.

## 2026-11-06 — Kicker streams rebuilt (phone session)

- `src/lib/kicker-streams.ts` (new, tested in `tests/kicker-streams.test.ts`): expected kicker points per week from team total (line this week, drive-profile estimate later), dome/outdoors, Denver altitude, cold and wind (forecast this week, `STADIUM_CLIMATE` typical weather later), and a heavily shrunk kicker edge; converted to league kicking rules. Weights fitted on nflverse pbp 2021–2026 wk 9 (2,386 team-games, season-to-date inputs only) — see the file header for the replay results.
- `src/lib/pbp-context.server.ts`: the weekly import also stores `kicking` (per team offense/defense: drives, range drives = snap at opp 35 or closer, range TDs, range FG tries/stalls, long TDs/FGs, FG and XP made/tried). New `backfillKickingContext` re-imports once if the season's latest snapshot predates it; called from the `nfl-week-rollover` hook (leased, cheap check). `PbpContext.kicking` added in `projection-layers.ts`.
- `src/lib/lab-intel.server.ts`: `LabIntel.kicking` from the latest snapshot. `src/lib/lab.server.ts`: `LabPool.kick` (league kicking rules) added in `refreshWeeklyPoints`.
- `src/routes/lab.kickers.tsx`: rebuilt like Defense streams — This week / Next week / Next 3 / Next 5 / Playoffs, Available, week boxes with opponent, points and venue/weather, tap a kicker for the breakdown and his offense's range/TD/stall rates. Official projection shown as "Proj"; it is unchanged.
- What's New line added.

## 2026-11-06 — Backend stall safeguards (phone session)

Cory's app sat on the splash ~38 s, came up signed out, and sign-in said "Wrong username or password" while the backend wasn't answering. Fixed on the Lovable side by Cory; these changes stop a repeat from looking like that and make sure he hears about it.

- `src/lib/auth-errors.ts` (new, tested in `tests/auth-errors.test.ts`): `signInProblem`/`signInMessage` only say "wrong password" for `invalid_credentials`; timeouts, network failures and 5xx say the server can't be reached; 429 says too many attempts. `withTimeout` + `LAUNCH_LIMITS` (session 6 s × 2, profile 6 s, sign-in 15 s).
- `src/lib/auth.tsx`: session restore and profile/roles read are capped, so the splash can't hang on a stalled backend. A profile read that times out leaves the person signed in and retries in the background. A login that restores late still arrives through `onAuthStateChange` (unchanged). Sign-in uses the new messages.
- `/api/public/status` (new, `src/routes/api/public/status.ts` + `src/lib/health-check.ts`): GET, no token, times one `site_settings` read and the auth service health endpoint; 200 healthy, 503 down or slower than 4 s. Returns only up/down and timings. Meant for an outside uptime monitor (alerts still work when the backend can't send its own). `src/routeTree.gen.ts` got the same entries the generator writes — keep the generator's output if it rewrites it.

## 2026-11-06 — Nightly check: earlier 11-05 changes not logged above

Added by the nightly check so every change from 11-05 has an entry here.

- Status board (ac66743): only leagues with an ESPN injury feed get a tab; injury labels come from ESPN's side/type/detail fields; loose words in play text no longer count as injuries; board cached on the server; injury search; smaller headshots.
- Body map (8d99301): Front/Back/Side glide in one 3D scene; only the injured side lights up; hockey "Upper/Lower Body" lights that half; glow stops pulsing after 4 s to save battery.
- Scores, Stubs, BB Points (6fb6d81): finished and far-off slates load from storage; Stubs passport, On This Day and "Were you there?" link on game pages; BB Points pill in the top bar with weekly goals and a daily Scores check-in.
- Trades (e6a51f1): the old trade endpoint now only works for commissioners and the signed-in person proposing.
- Weekly turnover (dfe54b8, migration 0165): the NFL week switchover and 6 AM touch-up are scheduled in the database; NBA/NHL/MLB/college leagues roll over at 12 AM ET after their own week; health alert if the switchover is 3+ hours late.
- Player Cards and Moments, NFL + NBA (4ffb8c1, 06872e8, 801f2b6, 4178aeb, migration 0166): collect players with BB Points, cards level up from real BB Scores, 5-copy Moment Cards for big games; tap a Moment to open its box score (`?box=TEAM`); in-app confirm sheets; Admin/Creator moved into the profile menu; saved images go straight to Photos; position silhouettes on a team-color stage.
- Look (e0d5bb2, 3657a31, cc60ea9, caed4ad): new signed-out welcome page; new gold bezel logo and app icons; premium Scores, game page and box score layouts; premium pass across league home, matchup, My Team, trades, players, Lab, Start/Sit, Status, player page, shop and Stubs (Classic unchanged).
- Phone dialogs (308b8e3, 120edde): dialogs no longer slide off-screen on phones; the splash screen matches the native one.
## 2026-11-05 (late night): Automation — background jobs, graded Lab calls, error capture

- **Migration `0173_automation.sql`** (journal + snapshot added): tables `forecast_calls` (signed-in read) and `client_errors` (admin read), both server-written only with RLS/grants; function `record_client_error` (service role only, groups repeats, max 500 new kinds/day); cron jobs `value-board-warm` (every 2h), `projection-watch` (every 30 min, Tue night–Mon), `waiver-digest` (Tue ~7:41 PM ET + retry 8:41), `error-digest` (daily ~8:13 AM ET).
- **New hooks** in `src/routes/api/public/hooks/`: value-board-warm, projection-watch, waiver-digest, error-digest. `src/routeTree.gen.ts` updated with the same 11 entries per route the generator writes (as done for record-watch) — if your local generator rewrites it, keep its output.
- **`src/lib/automation.server.ts`** (all job logic): warmValueBoards, runProjectionWatch, runWaiverDigest, recordForecastCalls, callTrackRecord, winCalibration, recordClientError / recentClientErrors / runErrorDigest. Pure logic with tests: `win-calibration.ts`, `call-grades.ts`, `client-errors.ts`, `projection-watch.ts` (`tests/automation.test.ts`).
- `weekly-rankings` hook now also calls `recordForecastCalls()` (top 15 per call × pull depth, default PPR).
- `lab.server.ts`: `fetchAppLeague` split; new `appLeagueCore(leagueId)` loads a BB league with no viewer (used by the waiver digest). `lab-cache.server.ts`: `labCacheBuiltAt`, `primeLab`. `admin-trade-lab.server.ts`: `valueBoardKey`.
- UI: Forecast board shows the season hit rate for the selected call (`getCallTrackRecord` in lab.functions). Admin → Health gains App errors, Win-chance accuracy and Lab call track record (`getAdminModelHealth`).
- Error capture: `client-error-report.ts` installed from `__root.tsx` (`ErrorReporter`) and called from `AppError`; server fn `client-errors.functions.ts` (no auth, Zod-validated).
- Notifications all go through `notify()` / `notifyDigest()` with `once()` keys, so repeat runs never double-send.
- Also: removed the "keeps its own code on your phone" What's New claim, since the device cache is switched off.

## 2026-11-05 (night): App not loading, device cache switched off

- `public/sw.js`: `PASS_THROUGH = true`. The fetch handler never answers, so every request goes to the network as if no worker existed. Activate deletes every `bb-*` cache and disables navigation preload. Warm messages are ignored. Web push and notification clicks are unchanged.
- `src/lib/app-worker.ts`: `APP_CACHE_ENABLED = false`.
- Why: with a navigation over 2.5 s, the worker served the page saved from the previous Publish. That page's code doesn't match the live server, and the stale-app reload could land on the same saved copy again. Re-enable only with HTML that is never served from a previous build, or not cached at all.

## 2026-11-05 (evening) — Phone session: faster screen switching

Cory reported screens (Scores especially) holding the previous screen for about a second before switching. Causes and fixes:

- `src/routes/live.$gameId.tsx`: the loader awaited the full game read (plays, preview, sometimes an ESPN pull) before the screen could switch. It now seeds the game from any cached slate with `seedScoreGameFromSlate` (new in `src/lib/sports-scores-queries.ts`; header-only copy marked stale with `updatedAt: 0`) and fetches the rest behind it. Server render and games with no cached slate still await. The feed shows "Loading plays…" until the full read lands.
- `src/router.tsx`: `defaultPendingMs` 400 → 150 and `defaultPendingMinMs` 150 (library default 500 kept the loader up for half a second even after a screen was ready).
- `src/components/warm-screens.tsx` (new, mounted in `__root.tsx`): after the app settles, downloads the code for the main screens one at a time in idle time (code only, no data reads; skipped on save-data), so the first open of each screen doesn't wait on its code. Add new main screens to `MAIN_SCREENS` by route id.
- Loaders that start data reads when a tab is touched (same pattern as `roster.tsx`): `_league/scores.index.tsx` (seeds week + scoreboard from the device, starts week info, scoreboard, bundle and standings; `week` now starts from the cached week instead of waiting a render), `_league/trades.tsx` (trade hub + league trades), `_league/players.tsx` (bundle, watchlist, 5000 pool).
- Not changed: server freshness rules (`score-freshness.ts`), query keys, polling, anything data-related.

## 2026-11-05 (later) — Phone session: premium feel pass

- New shared pieces (all premium-only, classic untouched): `components/loading.tsx` (LoadingMark/LoadingBar/LoadingLine/Spinner/NavProgress), `page-transition.tsx` (wraps Outlet in _league, Lab, LiveShell, root), `pull-to-refresh.tsx`, `rolling-number.tsx`, `count-up.tsx`, `celebration.tsx` (`celebrate()` + `CelebrationHost` in root; used by `cards/card-celebrations.tsx` and `BadgeReveal`), `onboarding.tsx` (start screen, once per new account), `empty-state.tsx`, `live/scoreboard-skeleton.tsx`, `lib/haptics.ts`, `lib/app-badge.ts`.
- Use `LoadingLine` instead of a plain "Loading…" `<p>`; use `RollingNumber` for live scores and `CountUp` for big figures.
- `data-app-bar` / `data-app-nav` / `data-bb-sheet` / `data-bb-dialog` attributes drive the frosted bars and bottom-sheet styling in styles.css.

## 2026-11-05 — Phone session: premium redesign, Creator Studio v2, reconcile

**Rules for future terminal changes**

- Two looks: `html[data-design="premium"|"classic"]` (`src/lib/design.ts`, `components/design-mode.tsx`). Premium is the default; Site Admin sets the default and each person can pick their own in Appearance. Premium-only layout goes behind `useDesignMode() === "premium"` or the `[html[data-design=premium]_&]:` Tailwind variant. Classic must stay unchanged.
- Shared premium pieces: `SectionCard` renders gold small-caps titles in premium; small uppercase muted `h2/h3` labels turn gold via CSS. Use `panel` and these headings and new screens match automatically.
- Scores / game page premium components live in `components/live/premium-live.tsx` (FeaturedGame, PremiumGameRow, PremiumDayStrip, PremiumField, PremiumWinBar, TeamTile). `ScoreSchedule` has `variant="list"`.
- Creator graphics v2 styles are the "Creator graphics v2" block in `styles.css`; TikTok safe area is padding on `.social-safe.creator-story`. New layout `"list"` (Ranked list) and template `"tough"` (Sit 'em) in `graphic-model.ts`; `starterConfig()` powers Quick create.
- Logo files are in `public/brand/` via `src/lib/brand.ts` (gold bezel mark).

**Reconciled with the terminal work (this push)**

- Co-managers now count in BB Points fantasy rewards, taunt team names, Player Card lineup XP (`lineupStarters` in `cards.server.ts`) and Rivalries.
- Best ball: the home hero shows "My team" instead of "Set lineup"; My Team shows "Lineup sets itself" instead of Best lineup.

## 2026-11-05 — From the terminal session (10 features, migrations 0167–0172)

Rebased onto the phone session's main (through 0a5d4df). Phone migrations 0165/0166 kept their numbers; terminal migrations were renumbered to 0167–0172. Tests + tsgo pass on the combined tree.

**Rules for future phone changes**

- **"Is this your team?" goes through `src/lib/team-access.server.ts`** (`managesTeam`, `myTeamInLeague`, `managedTeamIds`), never `owner_user_id === userId`. Co-managers (`team_managers` table) can do everything an owner can. Team notifications use `teamOwner(...).userIds` (owner + co-managers).
- Best ball leagues (`schedule.best_ball`) reject `saveLineup`; `applyBestBall` reseats lineups from `getScoreboard`/`getTeamWeek`.
- Auction drafts are `drafts.type = "auction"`; `makePick`/`autopickFor` refuse them and `sweepExpiredPick` delegates to `auction.server.ts`.
- League lore loading moved to `src/lib/league-lore.server.ts` (`gather`, `all`).

**Features**

- Password recovery codes (`recovery.functions.ts`, migration 0167). Logins are usernames, so no email reset. A site-admin temporary password is on the member admin page.
- Record Watch (`record-watch*.ts`, job `record-watch` every 10 min during live NFL games, migration 0168).
- Co-managers (`co-managers.functions.ts`, migration 0169).
- Rule-change votes (`rule-vote*.ts`, migration 0170). Expired votes are settled in the league-weekly hook alongside `queueDailySportWeeks`.
- Auction drafts, football (`auction*.ts`, migration 0171).
- Best ball, football (settings JSON, `bestBallLineup` in `lineup-fill.ts`).
- Last Place punishment page `/punishment` (migration 0172).
- Trade re-grade check-ins (`regradeMilestone`/`regradeLine` in `trade-retro.ts`, sent from `writeTradeRetros`).
- Matchup storylines (`storylines*.ts`) on War Room and matchup screens.
- Off-season home card (`offseason.ts`, `components/league/home/offseason-card.tsx`).

## 2026-11-04 — Trade history re-grade fixes

- `src/lib/trade-retro.ts`:
    - Side totals (then/now in/out, letters, margins) use the shared `packageValue`, so three depth pieces neither team would start no longer outweigh a star.
    - An injured player's `rosNow` is his healthy rate × `RETURN_UNCERTAINTY` after `expectedMissedWeeks(injuryPhase(injury))`, never zero for the rest of the season.
    - A player hurt at the trade week is valued at his healthy rate minus 3 weeks for "then".
    - New helper `healthyRate`.
- Tests: retro cases added to `tests/trade-engine.test.ts`.

## 2026-11-04 — One trade engine for every calculator

Public league Trade Calculator / Trade Hub, the Lab Trade Calculator and the admin Trade Lab now share player values and package math. Cory chose model + market for value, so the Rankings board no longer reorders trade values.

**Files touched**

- `src/lib/trade-engine.ts` (new): `packageValue` is consolidation-aware (best piece full, extras weighted 0.55 + 0.4 × value ÷ deal's best). Also `readDeal` (one verdict scale: 5/10/18%, spot costs off the receiver's side), `dealVerdict` and `acceptChance` (admin).
- `src/lib/admin-trade-lab.server.ts`: `buildLabBoard(leagueId?)` works for any league, with Big Balls as the default. New `cachedValueBoard(leagueId)` (durable lab_cache, fresh 10 min / stale 6 h). Adds handcuff insurance (insuranceValue by healthy depth order) and the dynasty age multiplier. Picks use `dynasty.pickValue` on the 10,000 scale. Assets gain `model`, `market`, `production`, `insurance`, `playoffShare` and `ros` (added to the `LabAsset` type in `trade-lab.ts`).
- `src/lib/trade-grade.server.ts`: the NFL grade is rewritten to read board values. No more rankings-board reordering, market double count (anchor + 25% blend), separate legacy formula or addPickValue. The `legacy` column now carries model-only value. The NBA path uses `readDeal`.
- `src/lib/trade-block.server.ts`: Trade Hub NFL values come from the board. The package finder uses `packageValue`.
- `src/lib/lab.ts`, `src/lib/lab.server.ts`: `packageValue`, `tradeVerdict` and `checkTrade` delegate to the trade engine (the verdict denominator changed from total to bigger side). New `anchorPoolToMarket` (±25% around market, median-scaled) runs in `buildPool`.
- `src/lib/trade-lab.ts`: `dealLenses`, `findPackages` and `balanceOptions` use `packageValue`.
- `src/lib/fantasy-hq.ts`: `bestTradesFor` uses `packageValue`.
- `src/routes/_league/admin_.trade-lab.tsx`: `grade()` uses the shared engine plus roster-spot cost. New admin-only `AdminRead` panel: model-only vs market-only verdict, accept chance per team, forced-drop cost.
- `src/components/trade/offer-builder.tsx`: the client fallback total uses `packageValue`.
- Tests: `tests/trade-engine.test.ts` (new). `tests/creator-overhaul.test.ts` now asserts that creator posts use the shared `packageValue` (100 + 40 → 128.4, was 130).

## 2026-11-04 — Model audit fixes (commits 412639e, e77d92e)

Full reasoning is in the audit doc Cory has. CI (vitest + tsgo) passed.

**Files touched**

- `src/lib/projection-model.ts`: v2.4. Templates gain fumbles and first downs. Per-stat shrink (`priorStrengthFor`: volume 0.6×, TDs/INT/fumbles 2×). D/ST `pts_allow`/`yds_allow` come from the opponent's implied total (`GameContext.oppImplied`), with the market anchor still setting the total. `ALLOWED_KEYS` are never scaled by multipliers. A bye or Out leaves an empty stat line. New `dropPartialGames`.
- `src/lib/projection.server.ts`: passes `oppImplied`. Drops partial games from the model's history. The combined cap on opponent-driven layers (style, slot, pace, pressure, trench) is `OPPONENT_CAP = 0.12`, recorded as contribution `oppCap`. Season context is now called with the healthy base. `appProjections` uses `scoreProjection`.
- `src/lib/ros-context.ts`: `contextAdjustedWeekly(weekly, rate, games, healthyBase?)` is a ratio on the healthy base, bounded 0.8 to 1.25. The boom premium is no longer added to `rate`.
- `src/lib/scoring.ts`, `src/lib/defense-scoring.ts`: new `scoreProjection` / `ScoreOptions.expected`. Projected yardage bonuses and D/ST points/yards-allowed brackets are weighted by chance. Actual scoring is unchanged.
- `src/lib/projection-selection.ts`, `player-detail.server.ts`, `player-value.server.ts`, `weekly-rankings.server.ts`: score projected lines with `scoreProjection`.
- `src/lib/weekly-rankings.server.ts`: the matchup grade no longer multiplies the ranking value (badge only).
- `src/lib/win-probability.ts`: optional `WinSide.inPlayShare` and `footballShareLeft(period, clock)`. In-play variance scales with time left.
- `src/lib/lineup.server.ts`, `src/routes/_league/scores.$week.$home.tsx`, `src/lib/hoops.server.ts`: compute and pass `inPlayShare` (football only).
- `src/lib/projection-learning.server.ts`: grids include 0 for matchup/total. Fits on older weeks and accepts only if it wins on the newest unseen week by 0.05+. Players are selected by baseline projection, not result.
- `src/lib/projection-context.ts`: `FACTOR_TOLERANCE` changed from 0.05 to 0.01.
- `src/lib/dynasty-rank.ts`: the age curve is read relative to the current age.
- `src/lib/whats-new.ts`: one highlight line.
- Tests: `tests/model-audit-fixes.test.ts` (new), `tests/ros-context.test.ts` (cap test updated).

**Deliberately unchanged:** game script and live-script logic, weather, all play-by-play layers, power-score weights, playoff D/ST board order.

## 2026-11-05 — Speed: app worker, small images (phone session)

**Files touched**

- `public/sw.js` (new): one site worker. Cache-first for hashed `/assets/*`, Google fonts and `/brand`, `/media`; pages network-first with a 2.5 s fallback to the last copy, then `/offline.html`. Never caches data, server fns or `/api`. Carries the Firebase push handlers that were in `firebase-messaging-sw.js` (that file is left in place for old registrations). Messages: `warm` (cache listed asset URLs), `off`/`on` (kill switch).
- `src/lib/app-worker.ts` (new, tested): `appWorkerUrl(config)` (shared by push and start-up so neither replaces the other), `shouldRegisterAppWorker`, `loadedAssetUrls`, `APP_CACHE_ENABLED`.
- `src/lib/push.ts`: registers `appWorkerUrl(firebaseConfig)` instead of `/firebase-messaging-sw.js`; `firebaseConfig` exported.
- `src/components/app-worker.tsx` (new): registers after first paint/idle, warms loaded code files (tab code warm-up is WarmScreens from the other session), speed tracker + admin readout overlay.
- `src/components/admin/design-switch.tsx` + `_league/admin.tsx`: "Speed readout" toggle (device only).
- `src/lib/espn-image.ts`: team logos shrink too. `src/components/espn-img.tsx` (new): thumbnail first, original on error. Used in TeamTile, game header, score boxes, box-score rows, standings, play rows, player portraits, slow-day lists.
- `public/offline.html` (new, branded, for Median's offline page too), `public/_headers` (immutable `/assets`, `no-cache` `/sw.js`).
- `AGENTS.md`: replaced "Manifest-only; no offline shell cache" with the worker rule.

## 2026-11-05 — Scores showed the wrong sport; feed first (phone session)

- `src/lib/league-scope.ts`: the app-wide placeholder (router default `sameLeaguePlaceholder`) kept the previous query's data for public sport screens, so the NFL slate showed on the WCBB tab until WCBB loaded. Now it never keeps a sport-keyed key outside `engine`/`lab` (news paging excepted), and knows every `SPORT_KEYS` sport (was five). Tests in `tests/league-scope.test.ts`.
- `src/lib/sports-scores-queries.ts`: scoreboard/game-days/standings set `placeholderData: () => undefined` explicitly. First open of a slate requests the stored copy (`quick`) alongside the fresh read and shows it first.
- `src/lib/sports-scores.functions.ts`: `getScoreboard` takes `quick` (stored rows only, no ESPN wait when rows exist).
- `src/routes/live.index.tsx`: sport chips prefetch on pointer-down.
- `src/components/live/situation.tsx`: basketball shot chart and hockey rink only show when the situation card is expanded — the play feed stays first.

## 2026-11-06 — Post to Discord from Creator Studio (phone session)

Every Creator Stage graphic (social cards, comparisons, trade grades, game posts, rankings exports) gets a **Post to Discord** button beside Download PNG. Site admin only.

**Files touched**

- `src/lib/discord-post.ts` (new, tested): channel list and the secret for each (`DISCORD_WEBHOOK_ANALYST_PICKS`, `_ANNOUNCEMENTS`, `_START_SIT`, `_TRADE_TALK`, `_WAIVERS`, `_RANKINGS_TALK`, `_SHOW_YOUR_SQUAD`, `_SUNDAY_SWEAT`), webhook URL check (only real discord.com webhooks), message cleanup (defuses @everyone/@here, 2,000-char limit), PNG and size checks, 429 wait.
- `src/lib/discord.functions.ts` (new): `getDiscordChannels` (names of connected channels only) and `postGraphicToDiscord` (has_role admin check, PNG upload via webhook with `allowed_mentions` none, one retry on 429). Optional `DISCORD_GUILD_ID` secret adds an "Open" link to the success toast.
- `src/components/creator/discord-post.tsx` (new): button + dialog (channel, editable message, remembers last channel on the device).
- `src/components/creator/stage.tsx`: export split into `renderPng()` shared by Download and Discord, so both send the identical image. No change to how the image is drawn.
- `src/components/creator/AGENTS.md`: rule line.
- Tests: `tests/discord-post.test.ts` (new).

**Not done on purpose:** creators can't post to Discord (needs the admin-approval flow first; it's in the Creator Studio overhaul plan). No database changes.

## 2026-11-06 — Creator Studio overhaul, Phase 1 (phone session)

Cory's calls: no AI calls for summaries (keep the built-in writer, rebuilt in Phase 3), no betting numbers on graphics, no names on graphics (BB Sports only), merge Comparisons into Social cards, add 4:5, trim to 14 templates. Plan doc: "Creator Studio Overhaul Plan".

**Files touched**

- `src/components/creator/stage.tsx`: removed "CORY’S DESK" / "Cory’s pick" / "bbsports.app/ask"; header is BB Sports + bbsports.app for every graphic. Default footer is plain. iPhone/iPad-only warm-up renders (desktop/Android export draws once instead of three times).
- `src/components/creator/graphic-model.ts`: no Spread or Game total facts; "{team} implied" is now "{team} expected pts"; plays reason "expected to score"; "Booms (1.5× his avg)" reworded; points split titled "· PPR" (it is a PPR breakdown whatever the preset).
- `src/components/creator/outlook-model.ts`: "Team implied pts" → "Expected team pts", O/U line removed (tile key `w_vegas` kept so saved highlights still load).
- `src/components/creator/graphic-players.tsx`: FAAB reads "My bid … FAAB" (it comes from the creator's rating, not data).
- `src/components/creator/graphic-summary-history.ts`: history capped at 300 (`TAKE_HISTORY_LIMIT`).
- `src/components/creator/graphic-surface.tsx`: `MIN_CONTENT_SCALE` 0.85; past it, a "Too full" notice in the preview (not exported). `src/styles.css`: the fit area clips overflow.
- `src/components/creator/graphic-builder.tsx`: no 2-minute refetch while editing, Refresh data button; render-time setConfig moved into effects; Save updates the open post, Save as copy; plain kicker/footer text.
- `src/components/creator/content-studio.tsx`: passes the library row id to the builder.
- `src/lib/creator.functions.ts`: `saveCreatorContent` returns the new id; new `updateCreatorContent` (owner check server-side; admin can also update unowned rows).
- `src/components/creator/trade-post.tsx`: plain footer and value-split wording.
- Tests: `tests/creator-phase1.test.ts` (new).
## 2026-11-06 — Cards 2.1: gem Player Cards, foil Set Cards (phone session)

**Files touched**

- `drizzle/migrations/0182_card_finishes.sql` (+ journal/snapshot): finish check constraints widened to base/holo/refractor/ice/goldfoil/super/moment, old rows migrated (standard→base, foil→holo, gold→goldfoil, multipliers too). `pack_commit` now takes `_runs jsonb` (ice 250, goldfoil 50, super 10) instead of `_gold_run`, steps sold-out numbered finishes down one, pity ranks updated. `pack_craft` makes Base.
- `src/lib/packs.ts`: six finishes + odds, pools, PRINT_RUN, normalizeFinish / normalizeMultiplierFinish, multiplier finishes base/holo/goldfoil, set design labels (Golden Hour…Heat). `packs.server.ts` follows (soldOutNumbered, _runs).
- `src/lib/cards.ts`: TIER_LABEL now Bronze…Eclipse (keys unchanged).
- New: `card-materials.ts` (materials, foils, sky presets, flash spots, level-up timeline — tested), `skylines.ts` (vector skyline per city, every NBA/NFL team — tested), `card-gl.ts` (shared WebGL2 gem + foil shaders), `card-print.ts` (Set Card scene/masks/back, Player Card mask/overlay), `card-sound.ts`.
- New UI: `components/cards/live-card.tsx` (GPU live card, tilt/gyro/drag, flashes, sweeps, level-up), `card-motion.ts` (sound/motion prefs, gyro). `PlayerCardArt` and `SetCardArt` now render through LiveCard. `card-celebrations.tsx` celebrateLevelUp plays the reveal; `pack-opening.tsx` plays it after the summary and reveals scale by `FOILS[f].reveal`. Set Card sheet has a Flip button. Cards header has Sound / Motion / "Tilt with my phone". `card-showcase.tsx` rebuilt as a shelf; added to `/profile`.
- `card-art.ts`: drawSetCard = print + 2D foil impression (fallback + exports). `styles.css`: cardShockwave / cardWhiteout / cardStamp.
- Tests: `tests/card-materials.test.ts` (new), `tests/packs.test.ts` updated. 47 pass locally.

**Needs Publish in Lovable** for 0182 to apply.

## 2026-11-06 — Creator Studio overhaul, Phases 2 and 3 (phone session)

**Phase 3: take writer rebuilt (still no AI calls)**

- `src/components/creator/graphic-summary.ts`: rewritten. `summaryAngles` ranks story angles per topic from card facts (touchdown share, beat/missed baseline, season best/low, snaps, snap/touch change, usage gap, matchup rank, expected team points, slump, rank move, playoff grade…). `writeTake` = story line + verdict (topic call by rating + tone kicker + creator's own phrases) or a supporting fact from another angle; ≤2 sentences, ≤240 chars; `BANNED_PHRASES` (stock hedges/AI-sounding words) and per-creator never-use words; `avoid` steers players in one post to different angles. `draftSummary` keeps its signature (adds options). Runtime-self-contained (type-only imports) so it can be checked with node.
- `drizzle/migrations/0183_creator_writer.sql` (+ journal, snapshot stub): `creator_writer` (user_id PK → auth.users, tone, phrases[], banned[], takes[]), RLS own row + can_access_creator_studio.
- `src/lib/creator-writer.functions.ts` (new): `getCreatorWriter` (returns `available: false` if the table isn't there yet), `saveCreatorWriter`, `rememberCreatorTakes` (merge, last 300). Untyped client cast because the generated types don't have the table yet.
- `src/components/creator/writer-settings.tsx` (new): Writing style panel (tone, phrases, never-use words).

**Phase 2: faster create and share**

- 4:5 Feed size: `graphicConfigSchema.format` adds "portrait"; `stage.tsx` `GraphicFormat`, `FORMAT_HEIGHT`, `FORMAT_LABEL`; `graphic-surface.tsx`, `outlook-graphic.tsx`, `styles.css` (`.creator-portrait`, 750 px preview → 1350 export).
- `src/components/creator/topic-picker.tsx` (new): topic tiles grouped by category with each topic's question (`question` added to `GRAPHIC_TEMPLATES`), and "This week's posts" (Booms, Duds, Waiver adds, Risers) which fill 5 candidates in list layout and draft takes.
- `graphic-builder.tsx`: topic picker + writing style replace the category/template selects; Layout & extras collapsible; account-scoped device defaults; Save all slides (renders each carousel slide through the stage's `renderRef`; phone share sheet / camera roll / numbered downloads); cleaner Copy caption (no disclaimer paragraphs); remembers shared takes on the account.
- `stage.tsx`: `renderRef`, `onShared`; `discord-post.tsx`: `onPosted`.
- `creator.functions.ts`: `getCreatorLibrary` takes `{ search, limit }` (title search, up to 500). `content-studio.tsx`: search box + Load more. Callers pass `{ data: {} }`.
- `src/lib/creator-guide.ts`: Production / Saved work copy updated.
- Tests: `tests/graphic-summary.test.ts` rewritten for the new writer.

## 2026-11-06 (late) — Cards fixed + full card reset, foil packs, login resilience (phone session)

- `drizzle/migrations/0183_cards_reset.sql` (+ journal/snapshot): repeats 0182 (it never took on the live DB, so packs failed with "Cards are still being set up") and then **resets every card**: user_multipliers, user_set_cards, pack_opens, set_prints, user_moments, card_xp_log, user_cards, card_settings deleted; card_moments claimed/pack_pulled = 0; card_players.minted = 0. BB Points untouched (owner refunds by hand). Verified on local Postgres 16: runs on a pre-0182 DB and after 0182; new pack_commit numbers Superfractor serials, maps legacy names.
- `CARDS_INTRO_SINCE` → 2026-11-07T03:00Z, intro local key v3, level-up watch key v2: everyone gets the intro + free card + free pack again.
- Admin Cards health checks the new pack_commit signature and that no old finish names remain.
- `live-card.tsx`: drop-shadow moved off the preserve-3d layer (it flattened the card and could show the back mirrored over the front).
- Packs: `card-print.ts` drawPackPrint/packMasks/packClipPath (set sky + arch + skyline montage, stamped set name, contents plate, printed crimp bands, tear notch); `card-gl.ts` foil finish 7 = plastic wrapper (creases, curved body, ridged crimps, gloss); `components/cards/live-pack.tsx` (usePackFrames, LivePack). Store packs and the rip use it; the rip draws one live frame into both torn halves.
- Auth: `session-keeper.ts` (stay signed in through outages, sign-out that works offline), StaleAppReload waits for login renewal before reloading, sign-in retries when unreachable.

## 2026-11-10 — Posting sessions + TikTok pack (phone session)

- `src/lib/posting-sessions.ts` (pure, tested in `tests/posting-sessions.test.ts`): the admin's fixed posting sessions (Mon–Fri 7:30 AM, Sat 2:30 AM, Sun 6:45 PM ET), each covering posts until the next session; pack folder names and the SCHEDULE.txt sheet. `src/lib/zip.ts`: stored-zip writer (no new package).
- `drizzle/migrations/0222_calendar_scheduled.sql` (+ journal/snapshot): content_calendar status may be `scheduled`, and `posting` is now allowed too — 0201's check never allowed `posting`, so publishX's claim could fail and look like "already sending".
- Server: `publishDue` also runs `settleScheduled` (scheduled → posted at post time) and `sessionPush` (one push per session via `once`, re-picks unapproved recap posts in the window first). `remindDue` no longer pings the admin before each of his own TikToks (assigned creators still get theirs). The 8 AM `morningDigest` call is removed from `runContentPlan` (the session push covers X approvals). New `markCalendarScheduled` server fn.
- UI: `content-calendar.tsx` Session card (Start session / Include next session) runs the existing auto-approve walk in pack mode: TikToks render every slide (`CalendarApi.renderSlides`, implemented in graphic-builder; others fall back to `render`), get approved, and are zipped; then `PackSheet` (copy captions, tick off, Mark scheduled). `?session=1` deep link in `admin.creator.tsx`.

## 2026-11-10 (later) — TikTok LIVE days (phone session)

- `src/lib/stream-plan.ts` (pure): weekly streams in football season (Sun 11:00 start/sit, Wed 17:00 trades, Thu 17:30 start/sit ET) and the teaser text. New AppKind `app_live` (app-post-kinds, APP_TAGS/ASK in content-plan); `mixSlots` adds the teaser TikTok and `daySlots` keeps it ahead of other extras.
- `content-calendar.server.ts`: `buildAppSlot` builds the teaser (feature post); `streamReminder` push 15 min before (needs the teaser approved/scheduled/posted), from `publishDue`; `replanUntouched` in `ensurePlan` re-lays already-planned days nobody has worked when the plan changes (previously plan changes never reached days already in the table).
- `admin.creator.tsx`: `?tab=queue` deep link opens the stream question desk.

## 2026-11-10 (later) — TikTok times on 5-minute marks (phone session)

- `content-plan.ts` `snapTime`/`handScheduled`: planDay puts TikTok (any non-X) times on the nearest 5-minute mark; moment TikToks round up; `updateCalendarItem` snaps edited TikTok times; time input step 300 for TikTok. Stream teasers 10:15 / 16:15 / 16:45.
- `drizzle/migrations/0223_tiktok_five_minute_times.sql` (+ journal/snapshot): moves upcoming planned/ready/submitted/approved TikTok rows to the nearest mark.

## 2026-11-10 (later) — Big moments X only (phone session)

- `watchMoments` creates only the X post (no TikTok); push text updated. `0224_moments_x_only.sql` (+ journal/snapshot) skips pending TikTok app_moment rows. Calendar "The mix" copy updated.
- Posting session: a TikTok that's too full for the story size drops its last player (down to 2) and re-renders, up to twice; the caption follows (CalendarApi.trim in graphic-builder).

## 2026-11-10 (later) — Fit-by-layout, new waiver model, X send fallback (phone session)

- Too-full posts no longer drop players: `CreatorStage` takes `prepare` + `fitRef`; `graphic-builder` `fitLayout` steps hero → editorial → stack → list before every export (Download, Save all slides, calendar). `CalendarApi.trim` removed.
- `src/lib/waiver-picks.ts` (pure, `tests/waiver-picks.test.ts`): waiver posts need under 45% rostered, a real recent job (RB 10+ touches/40% carries or lead on IR; WR 5.5+ targets/17% share; TE 5+ targets/15% share; QB starter), and a projection within reach of a 12-team starter; ranked by gap to starter line, share jump (usageMovers, 2 games), lead on IR, hot stretch, breakout score, market interest; under 3% rostered needs a role change. One per team, max 1 QB/TE, 2 RB/WR. `post-brief` waiver/waiver_tiers use it (was: under 50% rostered sorted by VOR).
- `publishX`: if the "posting" claim hits 23514 (0222 not applied), claims with status submitted + error "Sending to X…" instead of failing silently; stuck ones flagged after 15 min; claim errors now surface.

## 2026-11-10 (later) — Player stat sheet post + talking points (phone session)

- New post type `stat_sheet` ("Player stat sheet", one player, stack layout). `src/components/creator/stat-sheet.ts` (pure, `tests/stat-sheet.test.ts`): `statSheet` builds the graphic from free stats only (WR/TE target share, targets, air yards share, snaps, deep/end-zone targets, yards; RB carry share, touches, targets, snaps, red-zone/goal-line, scrimmage yards; QB attempts, rushes, CPOE, TDs, deep attempts; all: PPR a game + this week), season → last 3, hero = recent target/carry share (QB: PPR a game), touches-by-week chart.
- `talkingPoints` (shown in the builder's new Talking points panel, never drawn): free stats ranked vs position peers, plus PFF lines from `intel.extra.adv.pff_*` (routes, route rate, TPRR, YPRR, slot, aDOT, grades, YCO, MTF, elusive, QB BTT/TWP/accuracy/TTT/pressure) and PPR points per route run, labeled "PFF · say it, don't post it".
- Wired: graphic-model (template, rating scale, cardContext), graphic-builder (1 player, stack layout on pick and from Make a post, TalkingPointsPanel), post-request (topic words "stat sheet", "target share", "routes", "advanced stats"), content-picks (slot size 1).

## 2026-11-11 — Lab: full-screen screenshot mode + Compare (phone session)

- Audit: 31 Lab routes. Data pages using `ToolPage` (boom-bust, breakouts, byes, defenses, handcuffs, kickers, leaders, over-under, points-allowed, qb-splits, range, risers, ros, sos, sport/$sport, td-luck, totals, trade-targets, trends, weather) all get the button through `ToolPage`. Rankings, Waivers, Playoffs and Start/Sit now wrap their content in `ShareFrame` (replacing `PageTitle`). Left alone: Graphs (already has full-screen chart), Trade (canvas trade card), Ask, Leagues, Search, Polls, Lab home (not data views).
- `src/components/lab/share-frame.tsx`: full-screen overlay on the same React tree (filters kept), stamp "BB Sports Lab · Week N · scoring/league · date" (`src/lib/share-stamp.ts`), "BB SPORTS · bbsports.app/<path>" footer, Esc/✕ to close. CSS in `styles.css`: `.share-mode .share-hide` hidden, sticky rows static. `share-hide` added to PlayerPicker trigger, TeamToggle, Lab AskBallerButtons, Trends compare search, QB-splits compare link.
- New `/lab/compare` (`src/routes/lab.compare.tsx`, `src/lib/lab-compare.ts`, `tests/lab-compare.test.ts`): up to 4 players in the URL (`ids`, `mode=qb`, `window=3|5`, `qbs`). Stats: every free stat at least one player has (PPR, projection, targets, target/air share, WOPR, catches, yards, aDOT, YAC, carries, carry share, touches, QB attempts/CPOE, snaps, xFP, TDs, red-zone looks, games), best per row in green. QB splits: QBs from each player's splits (most shared first, default top 2–3), a points-a-game headline table then a stat × QB card per player. Registered in `lab-tools.ts` (Key group, standalone), linked from QB splits ("Compare him with teammates by QB").
- `src/routeTree.gen.ts`: hand-added `/lab/compare` (Lovable will regenerate in its own format).
- whats-new line added.

## 2026-11-11 (later) — "Make a post" box up front (phone session)

- Cory couldn't find the box: it only lived inside Content studio → Social cards, and the studio opens on Model picks. New `MakePostBox` (make-post.tsx) now sits on the Creator home (`center-overview.tsx`, `onMake`) and at the top of every Content studio tab except Social cards (which has the full box). Typing there opens Social cards with the request (`admin.creator.tsx` `sendRequest` → `ContentStudio initialRequest` → `GraphicBuilder request` → `MakePost initialText`, run once the player pool loads). Changing tabs by hand clears the request (`go`).

## 2026-11-11 (later) — Graphic designs v3: ten new social layouts (phone session)

- New `src/components/creator/graphic-designs.tsx` (ten designs + `designRows` + builder `DesignPicker`) and pure `graphic-design-model.ts` (`designPlayer`, `tapeRows`, `tierRows`, `climbOf`, `formChange`, `posterNumber`, `designFits`, `DESIGN_KEYS`), tests `tests/graphic-designs.test.ts`. Styles: "Graphic designs v3" block at the end of `styles.css` (gd-*).
- Designs: Final (box score vs projection + season line), Tale of the tape (2 players, mirrored bars), Tiers, The climb (weekly line), Cover (magazine), Receipt, Ticker (market rows, ▲▼ = last-3 PPG vs season), Heat map (schedule grid + grade), Poster (one huge number; uses the jump when the headline is a rank), Card (trading card).
- `graphic-model.ts` layout enum gains the ten keys (saved configs stay valid); `graphic-players.tsx` renders a design when `designFits`, else editorial; `graphic-builder.tsx` shows the Designs picker under the layout buttons and accepts the keys in saved defaults. Fit ladder unchanged (a too-full design steps to hero → editorial → …).

## 2026-11-11 (later) — Live desk rebuilt as a streamer console (phone session)

- Creator → **Live desk** (tab `queue`) now renders `src/components/stream/stream-console.tsx` (lazy). The old `StreamDesk` in `admin.creator.tsx` only serves Review history.
- Console: Go live / End (timer; `setStreamLive` in `creator.functions.ts` → site_settings `public_stream_live`), stream title, session stats (waiting, answered, avg wait, per hour), Phone 9:16 / Desktop 16:9 output, TikTok overlay zones toggle, pop-out window, pair-another-device QR, hotkeys sheet, full-screen console. Program monitor (exact on-air frame) + scene switcher: Nothing (BB wall / green screen / black / clear overlay), Starting, BRB, Ending, Question, Player, Compare, Board (waivers, risers, buy, sell, QB/RB/WR/TE rankings), Scores (NFL/CFB/NBA/NHL/CBB/MLB/Soccer). Overlay toggles: Ask QR, Next up, Recent-calls ticker, BB model on screen. Queue with repeats folded (`groupQueue`), call controls (← → / grades, Space reveal, Enter save for everyone who asked, X skip), take text, private "For you" panel (model evidence + talking points incl. PFF labeled). Data drawer: Players (search, stat sheet, talking points, on air, add to compare), Boards, Scores, Calls (return to queue), Notes. "On air here" = full-screen output on this device with a faint quick-controls handle.
- On-air output: `src/components/stream/on-air.tsx` (fixed 1080×1920 / 1920×1080 canvas, scaled), new route `src/routes/stream.out.tsx` (`/stream/out?k=`; hand-added to `routeTree.gen.ts`), sync in `stream-sync.ts` (Supabase realtime broadcast on `bb-stream-<key>` + BroadcastChannel, hello/heartbeat). Scenes built in `scene-builders.ts` from the public preset snapshot only.
- `reviewCreatorQuestion` takes `alsoIds` (repeats answered together).
- Viewers: `drizzle/migrations/0226_stream_viewer_status.sql` (+ journal/snapshot): `stream_ticket_status(uuid)` (place in line / call + take) and `stream_recent_calls()` (last 8 h). `/ask` shows Live now, Your questions (ticket ids saved on the device), Recent calls (`src/components/stream/viewer-status.tsx`). Until 0226 is applied those parts hide.
- Guide copy updated (`creator-guide.ts`), tab renamed "Live desk".

## 2026-11-11 (later) — ESPN trade check, roster syncs record trades, trade stats (phone session)

- Why trades went missing: the manual ESPN roster sync (`applyEspnRosters`) rewrote rosters without looking for trades, so traded players just appeared on their new teams. Now the sweep's trade recording is `recordEspnTrades` in `espn-sweep.server.ts`, called by both the 10-minute sweep and the manual sync before rosters change.
- Lore bug: History read only `league_trades.status = "accepted"`, but finished trades are `"executed"` — current-season trades never reached History/GOAT Ladder. Fixed (reads both; `points.functions.ts` trade count too). Native trade players use ESPN ids so imported rosters score them; a roster-rebuilt duplicate of the same deal is dropped. Lore cache key bumped to `lore:v8`.
- New Trade check on admin ESPN League Sync (`src/components/admin/trade-check.tsx`; `src/lib/espn-trade-audit.ts` pure + `espn-trade-audit.server.ts`; server fns `auditEspnTradeHistory`, `addHistoryTrade`, `removeHistoryTrade`, `searchHistoryTradePlayers` in `league-history.functions.ts`). Per season: ESPN activity log + transaction log + weekly rosters vs the app; Missing → Add (or Add all); add by hand; remove hand/ESPN-added duplicates. Current season writes `league_trades` (source espn/manual), earlier seasons `league_history_trades`.
- History → Trades: all-time stats panel (`tradeStats` in `league-lore.ts`): trades per season, most traded players, best players traded for, trade standings (got/gave/net started points), favorite partners, most lopsided trades. Tests: `tests/espn-trade-audit.test.ts`.

## 2026-11-12 — History → Trades: year/manager filters, trade detail, more stats (phone session)

- `tradeStats` (league-lore.ts, tested) now returns: summary (trades, players moved, managers, busiest week), most traded players with every move, best players traded for, steals / busts (points per start before vs after, 2+ starts each side), trade standings with won–lost–even, net and each team's best/worst trade, partners with their trade ids, most lopsided deals, trades by week and by position, and `assets` (every player in every trade with after/before numbers). `league-lore.functions.ts` also returns `tradeStatsBySeason` (per season, without assets). Lore cache `lore:v9`.
- `src/components/history/lore.tsx` Trades tab: year chips (All-time or a season — stats and list follow), manager picker, sort (Newest / Most lopsided / Biggest), stat tiles, tappable rows everywhere; new bottom-sheet trade detail: each side's verdict, each player's started points/starts and points-per-start for his new team vs before for his old team, "traded again" link, and other trades between the same two managers.

## 2026-11-12 (later) — All 2026 trades from the screen recordings, chain-aware grading, clearer trade screens (phone session)

- **Trade list import** (admin → ESPN League Sync → "Import a trade list"; `src/components/admin/trade-list-import.tsx`). The 24 trades from Cory's two ESPN Recent Activity recordings are saved in `src/lib/trade-list-2026.ts` — "Trade Processed" entries only (ESPN shows each trade twice; "Trade Accepted" is the same deal). Pure parsing/matching in `src/lib/trade-import.ts` (tested, `tests/trade-import.test.ts`): Eastern-time dates with daylight saving, oldest first, team match ignoring emoji, player match by name then NFL team then position (unsure or tied matches must be picked by the admin before importing). I/O in `trade-import.server.ts`; server fns `previewTradeListFn` / `importTradeListFn` in `league-history.functions.ts`. Import writes `league_trades` (source "manual", real date, effective week, `external_key list:…`) oldest first, skips deals the app already has, can replace partial trades the roster sync recorded (espn/manual only, admin can untick), and never touches rosters. **To do on the phone:** open admin → ESPN League Sync, tap "Check the list", fix any red player picks, tap Import.
- **Every imported trade is graded:** How trades aged grades them automatically (day of → now). Each also gets a Grades-archive card (`publishTradeNews` with `quiet` + `at`: dated when it happened, no league news post; the card says it was graded with values from the day it was added).
- **Grading fixes (`trade-retro.ts`, `trade-history.server.ts`):**
  - Chain credit (`chainRetros`, tested in `tests/trade-chain.test.ts`): a player a team received and traded away again counts what he scored for them plus his share (by value) of what they got for him — recursive, newest trade first. Before, an immediate flip counted the player's later points for someone else.
  - League scoring: `loadFacts` scores each week from the stat line with the league's own rules (`leagueRules`), preset column only as fallback.
  - League waiver level: `leagueReplacement` uses the Trade Lab's `replacementLevels` on this league's size/lineup/scoring (last three weeks of projections), kept within 0.5–1.6× of the old fixed 10-team PPR numbers.
  - Players a team no longer has (`currentRosters`) stop earning rest-of-season value ("Off the roster" reason). Past weekly rosters are not used: `getTeamWeek` rewrites a viewed past week's lineup to the current roster, and app trades clear the player from every lineup, so saved past lineups can't say who had whom (worth fixing separately).
- **History → Trades (lore):** `tradeStats` grades each deal with the same chain credit (`value`, `flip` on assets); won–lost and lopsided deals use it, while got/gave/net still count each point once. Trades carry `at` so same-week deals order correctly. Trade detail explains value and shows "Flipped in week N for …". Lore cache `lore:v10`.
- **Trade HQ → History:** one row of tabs (How trades aged / Trade-day grades / Draft what-if) instead of three nested levels; trade records are a vertical list instead of a sideways scroller; letters labelled "day of" and "now"; "Flipped" renamed "Winner changed" (it meant the leader changed, not a player flip); plain explanation of how grades work.
- Fix (same night): History → Trades showed "0.0 pts of value" for every 2026 trade, so the sorts did nothing. Lore only had weekly points from imported ESPN box scores (past seasons). Now `tradeHoldRows` (league-lore.ts, tested) builds current-season weekly rows for traded players from the trades themselves (giver from week 1 to the first trade, then each receiver until the next trade) with real league-scored weekly points (`loadFacts` + `leagueRules`), used only for trade grading (`raw.tradeRows`), never lineup awards. Lore cache `lore:v11`.

## 2026-11-12 (later) — Pre-draft My Team screen (phone session)

- `src/components/league/my-team/pre-draft-team.tsx` (new): while a league is in `setup` or `drafting`, My Team (`/roster`) now shows this screen instead of the "Draft first" card. Team card in the same style as the regular My Team with the pencil / "Edit team" button opening the shared `TeamEditDialog` (name, abbreviation, slogan, logo, co-managers); status / draft slot / queued count; Draft room + Draft order buttons; "Your picks" (real `draft_picks_v2` rows when the draft exists, otherwise worked out from `draft_slot` + snake/linear + rounds; none for auction); the draft queue with the same `QueueList` drag-to-reorder and remove, plus "Top available" (+ to add). Reads the same `["draft-room", leagueId]` query as the room and saves through `saveDraftQueue` / hoops `queue` action, so the queue is shared with the room.
- `src/routes/_league/route.tsx` `PreDraftGate`: `/roster` renders `PreDraftTeam`; `/scores` keeps the old card (text trimmed to the scores line).
- Not typechecked in the phone session (no packages installed here) — CI typecheck runs on push.

## 2026-11-12 (night) — Usernames next to team names before the draft (phone session)

- `listTeamOwners` (engine.server.ts) now also returns `ownerUsername` (profiles.username).
- `src/components/league/home/draft-hub.tsx`: the commissioner's pre-draft "Teams" list reads `teamOwnersQuery` (commissioners only) and shows `@username` (plus display name if different) under each team name, or "No manager yet — needs someone to join" for open teams.
- `src/routes/_league/leagues.tsx` "Teams in …" list: `@username · display name · slogan`, "Open team" for unclaimed teams.

## 2026-11-12 (night) — Binder crash fix: still cards draw only near the screen (phone session)

- Report: opening the binder closed the app every time (large binder after pack limits were turned off for the owner).
- Cause: the binder mounted a `LiveCard` for every Set Card at once — each one paints a full 1000×1400 print + masks and keeps its own canvas — so a few hundred cards ran the phone out of memory.
- Fix (`src/components/cards/live-card.tsx`): `LiveCard` is now a thin gate around `LiveCardInner`. Cards with `interactive={false}` (binder/grid thumbnails) render a same-size placeholder until they are within 900px of the viewport (`useNear`, IntersectionObserver) and go back to the placeholder when far away. Interactive cards and `reveal` cards are unchanged. On unmount every card shrinks its canvases to 1×1 so iOS frees the memory right away.

## 2026-11-13 — Card trading (phone session, big one)

Decisions (Cory): Set Cards (all finishes, inserts, pack Moments) and claimed Moments are tradeable; Player Cards, Multipliers and BB Points are not. Duplicates kept as spares with Recycle. A Moment adds to a Player Card only after it's locked onto it (permanent, then untradeable). Trading open to everyone; every safeguard is a site-admin switch, all off. Phases 1–3 + the open trade board built together.

- Migration `drizzle/migrations/0231_card_trading.sql` (journal + 0231 snapshot added): drops the user_set_cards (user_id, print_id) unique; adds locked_at, locked_card_id, on_block, origin_user_id, trades; tables set_card_history, card_trades, card_trade_items, card_trade_listings, card_wishlist (RLS on, read-own policies, writes via service role); functions card_trade_accept / card_trade_reverse / card_recycle / card_moment_lock / card_trade_release / card_finish_key; pack_commit now always inserts (duplicate flag, set_points 0, returns card_id); pack_craft no longer relies on ON CONFLICT.
- `src/lib/card-trade.ts` (+ test): settings/normalize, copies (keeper/spares/distinct), fairness, safeguards (offerProblem), matches, tierImpact, status labels, SQL error text.
- `src/lib/card-trades.server.ts` + `card-trades.functions.ts` + `card-trades-queries.ts`: trade center data, create/accept/decline/cancel/counter, block, wishlist, listings, recycle, lock, builder data, partner search, admin log/reverse/settings.
- `packs.server.ts`: tradingReady() probe; SetCardView gets locked/onBlock/trades/originUserId/copies; loadSetCards reads new columns; collection XP (collectionByAthlete, collectionXpFor) counts each print once and Moments only when locked; binderRankings counts each print once; topPulls skips traded copies; claimed Moment insert no longer uses onConflict.
- UI: new Trades tab (`components/cards/trades/*`: trade-center, trade-builder, trade-detail, card-picker, trade-admin, trade-ui); builder/detail hosts mounted in CardsShell; binder shows one tile per card with ×N, Block and lock marks, card sheet has Lock in / Trade it / Trade block / copies + Recycle, and Offer a trade / Wishlist on other people's binders. Trade controls (admin) button is in the Trade Center header.
- Copy: pack opening "Spare copy" lines, packs-store and intro text, terms + privacy (dates bumped to Nov 13), What's New line.
## 2026-11-13 — Dynasty audit: rankings, startup/rookie drafts, taxi, offseason rollover, lineup history (phone session)

Audit of every dynasty system before the first league that runs fully on BB. Bugs found and fixed:

- **Rankings** (`dynasty-rank.ts`, `dynasty-rank.server.ts`, `/dynasty-rankings`): model side was raw points per game (middling QBs graded like WR2s, no injury history). Now points above the league's waiver-level starter × age curve × durability (games played over the last three seasons from `nfl_game_lines`; only seasons where he was a regular count). Durability also trims the market half. Board shows market rank, model rank, games played and reasons on tap; with a dynasty league active it uses that league's scoring/lineup/size (same as its draft room). Site admin can move one player ±40% (`site_settings.dynasty_adjust`, `setDynastyAdjust`). Draft board cache `draft-board-v4`.
- **Startup draft** (`draft-rules.ts`, `engine.server.ts`, `auction.server.ts`, draft setup): position caps were fixed at QB4/RB8/WR8/TE3/K2/DEF2 = 27 players, so a draft deeper than 27 rounds ran out of legal picks and the clock stalled; caps now scale with rounds. K/DEF were forced even in leagues with no K/DEF spot; now only when the league starts one. Rounds up to 40. Slow clocks (1–24 h) added; clocks ≥ 1 h only run 8 AM–11 PM Eastern (`pickDeadline`). Clock ring shows hours/minutes.
- **Rookie drafts**: caps applied to the existing roster (a team with 8 WRs couldn't draft one) and autopick could stall on a forced K/DEF — rookie drafts now have no caps or required positions. Starting one deleted the startup draft (lost from History/draft recap) — it is archived to `league_history_drafts` first. Finishing one no longer flips the league to in-season. Class ranked by dynasty market value, then feed order; refuses to start before the class is in the player pool.
- **Pick years**: picks were labelled with the league's own year (the 2027 rookie draft's picks showed as "2026"). Now labelled by class (`nextDraftClass`), existing leagues relabel once in `ensurePickAssets`. Trade Lab pick discount follows the nearest draft.
- **Trade grades**: executed-trade grade cards ignored picks (star-for-picks read as a giveaway) — picks now passed to `publishTradeNews`.
- **Taxi squad**: was a label only — stashed players still used a roster spot and could be started; rows went stale after trades/drops. Now excluded from lineups and the roster limit, cleared on drop/trade/move, promote needs an open spot, can't stash a starter who already played this week.
- **Rookies on waivers**: nothing stopped managers adding the incoming class before the rookie draft. `assertNotLockedRookie` blocks first-year players from the end of the season until the draft is over.
- **Offseason / year two** (`dynasty-season.server.ts`, `dynasty.server.ts` `advanceOffseason`, Dynasty HQ): schedule, weekly scores and lineups have no season column, and "Next" only bumped the year — year two would have started on top of year one, and pressing Next again in preseason bumped the year again. Now a one-way flow with a confirmation that says what each step does: Start the offseason (finale frozen, rookie-order basis saved, season archived to `league_history_*` so History/box scores/GOAT/rivalries keep it, live tables cleared, year + 1, waiver order + FAAB reset, new pick year) → trades & roster moves → set order (reverse / lottery / consolation = most playoff-week points / commissioner list, new manual-order UI) → rookie draft → preseason → Start the season (every team at or under the limit, new schedule). Test leagues get "Rehearse the offseason". **Not yet run against live data — rehearse on a test league before February.**
- **Lineup history** (`lineup.server.ts`, all sports of the football engine incl. Big Balls): viewing a past week re-seated it from today's roster, and every drop/trade blanked the player from all weeks — including a starter who had already played that week (his points vanished from the team's score until the week was finalized). Past weeks are now never rewritten; `releaseFromLineups` keeps a departed player's spot this week if he started and played; `rosterWithPoints({ seated: true })` returns such players so scoreboards and matchups still count them.
- **Contracts** (off by default): any league member could save/release a contract on any team — now own team or commissioner.
- Keeper leagues were put in "rookie draft" mode after their first draft (`rookieMode`); now dynasty only.
- Tests: `tests/dynasty-audit.test.ts` (22).

Known gaps (not built): keeper leagues don't have a year-two rollover yet (same live-table problem); a startup held before the NFL draft has no path to a same-year rookie draft; devy/contracts/salary cap are basic; trade grade cards list players but not the picks in the deal; basketball/hockey/baseball dynasty use their own engine and weren't part of this audit.

## 2026-11-13 (later) — Dynasty: startup pick trading + the "worth adding" list (phone session)

- **Startup pick trading** (`src/lib/startup-picks.ts` pure + tests, `startup-picks.server.ts`, migration **0233_startup_pick_owners** — must be applied before startup picks can be traded; until then the trade screen says so). Dynasty football leagues only, from league creation until the startup draft is done. Picks show in the trade builder as "Startup 1.04 (via ABC)". Rule Cory asked for: until the startup draft is done, every team in a trade must get back as many players + startup picks as it sends (so nobody drafts/holds too many); rookie picks don't count. Checked when the offer is made and again when it goes through. Pre-draft trades are stored in `startup_pick_owners` and applied when the commissioner starts the draft; mid-draft trades move the board row (and the clock if the pick is up). Trade grades value a startup pick as the board's Nth-best available player. Pre-draft My Team shows traded picks. Notifications/trade lists name the pick.
- **Trade deadline**: no longer blocks trades before/during the startup draft or during a dynasty offseason. (A league that starts after its deadline week still closes trades once the season is under way — set the deadline in league settings.)
- **Projected rookie pick slots**: unslotted picks in the next rookie draft are valued from the original team's place in the standings (leans more on the standings as the season goes; offseason uses the saved final order). Picks tab shows "proj. 1.03".
- **Buy/sell plan** per team (Dynasty HQ → Teams): rebuilding/retooling teams get their past-prime starters to sell; contending/competing teams get those same players on rebuilding teams as targets (`windowPlans`, `SELL_AGE`: QB 32, RB 26, WR 28, TE 29). Other teams show "Likely selling".
- **Rookie scouting board** (Rookies tab, `rookieScouting`): class rank by dynasty market value, rank within position, NFL team, age, projected points per game, market value bar, who has him / Available, position filter. The class only fills in after the NFL draft; refreshing a later class than the feed's season saves nothing (it used to relabel this year's rookies as next year's).
- **Taxi stash deadline** setting (`taxiDeadlineWeek`, 0 = none): after that week no new stashes in season; promoting always allowed.
- **Open teams**: Dynasty HQ lists managerless teams with value rank, firsts, window and age, plus a "Copy recruiting post" with the invite link.
- Not built: devy players (needs a college player pool tied to NFL ids) and a full salary cap/contract system — both are their own projects.

## 2026-11-13 (night) — Team and Player packs + binder search/sort/by player (phone session)

Decisions (Cory): Regular 5 bought a day (+ free), Team 3 a day per sport (NFL Off/Def share), Player 2 a day; Player packs don't need his Player Card (switch for later); same odds as Regular; Team/Player skip the guarantees; Player packs keep Black 1/1 but no Moments; free/Vault/bonus packs Regular only; prices Team 350/350/275, Player 500.

- Migration `0234_pack_types.sql` (+ journal/snapshot): pack_opens.pack_type/target, card_odds_boosts.pack_types, pack_commit2.
- `src/lib/pack-types.ts` (+ test): settings shape/defaults/normalize, limits, targets, luck, boost coverage.
- `packs.server.ts`: packSettings/savePackSettings (packLimits/savePackLimits now map onto them), limitsFor uses settings, opensToday, packTypesReady, poolFor target, openPack type/target (cfg checks, moments/black/inserts/pity, boost coverage, pack_commit2), packState returns `types`, `player`, `total`; packTeams, playerPackInfo; boosts carry packTypes.
- `packs.functions.ts`: openPackFn type/target, getPackTeams, getPlayerPackInfo, getPackSettings, savePackSettingsFn, saveOddsBoost packTypes. Error texts in cards.functions.
- UI: type tabs on the Packs page (`targeted-packs.tsx` Team/Player pickers + banner pack art), `pack-settings-admin.tsx` (full settings), boost "Works on" chips; odds sheet + terms text.
- Binder: search box, sort (By set / Most of a player / Rarest / Newest / Best games) and a "By player" view (cards held, XP waiting, his Player Card tier or a buy row via exported CollectRow).

## 2026-11-13 (early morning) — Pack rip no longer hangs (phone session)

- `pack-opening.tsx` SealedPack: the tear used to stop at 85% while the server was still sending cards, and jumped when it finished. Now the pull follows the finger, and past halfway (or on release/tap/"Open it") `completeTear` runs the line to the bottom in one eased motion regardless of the server. If the cards aren't back yet the opened pack pulses with "Getting your cards…" and flies apart the moment they arrive.

## 2026-11-13 (morning) — Pack opening v3 + packs as rewards (phone session)

- `pack-opening.tsx`: SealedPack rewritten (finger-following jagged tear via clip-path polygons, foil shard canvas `useShards`, light along the tear, cards rising out of the wrapper, light rays for Gold Foil+ packs, tear/tick/boom sounds when card sound is on). Reveal order is Multiplier first then cards worst → best; last card Holo+ gets the slow roll (ROLL_STOPS/ROLL_HOLD); shock ring + screen shake + room color follows the card; finish name slams in; XP bar (`XpGain`) fills toward the next tier. Summary: hero card, dealt-in rest, `PackImpact` rows.
- `card-sound.ts` rip(); `styles.css` new keyframes (screenShake, shockRing, peelEdge, dealIn, riseIn, labelSlam, heroGlow, sheenDrift).
- `card-trades.server/functions`: wantersFor / getCardWanters. `packs.server.ts` opened cards use card_id.
- Reward packs: migration `0236_pack_rewards.sql` (+ journal/snapshot), `pack-rewards.ts` (+ test), `pack-rewards.server.ts`; hooks in points.server (streak), points.functions (fantasy win), live-picks.server, games.server; "Earn free packs" card on the Packs page; terms line; What's New.

## 2026-11-13 (morning, later) — Pack opening tuned from Cory's screen recording (phone session)

Seen in the recording: ~2 s sitting on "Getting your cards…" after every rip; the light in the tear read as a smoky white column and stayed on screen after the pack opened; the risen card faded out and a different-size stack popped in lower down; insert build-ups (Milestone, Rookie) showed an empty dark slab instead of the card back; a Base insert came before plain Base cards; "+0 Card XP" in the summary.
- Server: openPack reads day/sets/settings/readiness in one Promise.all; openAndScore reads the "before" XP in parallel and openPack awaits it (`hold`) only right before the commit.
- SealedPack: thin white core + soft halo instead of the fat blurred line (removed the moment it opens); halves open as a V (no sideways slide); a breathing fan of light and rising motes while waiting; the risen card keeps creeping up, then grows to the reveal card's size and position (no fade) and the reveal starts at 600 ms.
- Reveal: card order = finish, then insert, then BB Score; stack behind is plain CSS (fewer canvases); the card back has a CSS backing and is repainted when a build-up starts; card sits above the build-up layer.
- Summary: "XP banked" instead of "+0 Card XP".

## 2026-11-13 (morning) — Pack looks better: gloss, stage, arc flips, Multiplier reveal (phone session)

- `live-pack.tsx`: `PackGloss` (CSS light over the pack canvas, clipped to the pack: holographic band + hot spot sliding against tilt, far-side falloff, crimp ridges that flash, creases, rim light, a glint sweep every ~5 s; one rAF writes --tx/--ty) and `PackStage` (set-color glow behind, floor shadow that breathes with the float). LivePack now wraps canvas + gloss in one tilting div. SealedPack puts a gloss inside each torn half and the stage behind.
- Reveal: every flip arcs up and turns (cardFlipArc), lands with a settle bounce (cardSettle) and an edge flash; each new card deals in from the stack; Base cards get a white sweep. Multiplier: energy ring in its finish colors spins around it, caption counts ×1.00 → strength.
- `styles.css`: packGlint, packShadow, cardFlipArc, cardSettle, cardDeal, ringSpin, edgeFlash, multCount.

## 2026-11-13 — App Store Kit refresh (phone session)

- `store-kit.ts`: sizes now 6.9", 6.3", 6.5" and iPad 13" (2064 × 2752, `device: "tablet"`, bezel-free layout); 9 panels led by fantasy / live / packs (Big Baller removed while he's switched off); new listing text; `STORE_CREATIVE` (search 3840 × 2560, header 3840 × 1646 with Apple's safe areas), `CREATIVE_COPY`, `searchPhones`, `creativeFileName`.
- `store-kit-canvas.ts`: `renderCreative` (search = three words + three phones inside the safe area; header = one idea over one dimmed screen; JPEG, no alpha).
- `/admin/store`: creative asset cards with a safe-area overlay, the preview-video shot list, iPad size.
- `tests/store-kit.test.ts`, `docs/app-store-listing.md` updated.

## 2026-11-13 (evening) — Quieter mint and serial on the cards (phone session)

- `card-print.ts` `drawPlayerOverlay`: mint number in the top-right is a smaller hallmark (`Nº 27`, no zero padding, 18px, softer white; Mint 1 keeps the soft gold tint and a smaller "1" seal); owner line smaller/softer. MINT removed from the bottom stat row (it was shown twice), so the row is BEST · XP · SET CARDS, centered.
- `card-print.ts` `drawSetPrint` and `card-print-types.ts` `topPlate`: Set Card serial (e.g. `012 / 50`) is 14px and softer; serial 1 keeps the gold tint.
- Pack odds checked the same evening: no change to odds or pack code since the expansion; the dry streak was luck (he pulled one right after).

## 2026-11-13 (night) — Finish a pack later, admin gift packs, admin settings search (phone session)

- Migration `0238_pack_resume_and_gifts.sql` (journal + snapshot added): `pack_opens.reveal / revealed_at / gift_id`, table `pack_gifts`, function `pack_commit_gift`, and `pack_commit2` replaced with the same body plus `gift_id IS NULL` on its three limit counts. Needs "apply pending database migrations"; until then the code skips resume/gifts (`resumeReady()` probe) and packs open as before.
- Packs: closing the opening early no longer loses track of the pack. `openAndScore` saves the result to `reveal`; `markPackRevealed` runs when the summary shows (or Skip). The Packs page shows **Finish opening** with the same cards (`myUnfinishedPacks`). Toast on close says it's saved.
- Gift packs: admin **Gift** button in the Packs admin row (`gift-packs-admin.tsx`) — people (multi), count, Regular/Team/Player, sport or "they pick", guaranteed finish (Holo+ … Moment, Black 1/1), "every card" switch, note, recent gifts with take-back. Recipients get a notification and a **Gift packs from BB Sports** section on Packs (`myGiftPacks`, `openGiftPackFn`). Server: `pack-gifts.server.ts`, `openPack(opts.gift)`; gifts never count toward limits, skip boosts/guarantees.
- Admin search: `admin-search.ts` (fuzzy: typos, synonyms, prefixes), `admin-search-index.ts` (~80 entries), `components/admin/admin-search.tsx` at the top of every admin page and in the shield menu; `admin-intent.ts` + `AdminFindHost` (in `__root`) open the right section/sheet/tab and outline the setting. Intent handlers added in `admin.tsx` (sections), `packs-store.tsx` (pack-settings / pack-boosts / pack-gifts), `trade-admin.tsx` (trade-controls), `admin.creator.tsx` (creator-tab:*).
- Terms: gift packs and "closing early never changes a pack" lines. What's New highlight added.
- Tests: `tests/admin-search.test.ts`, `tests/pack-gifts.test.ts` (run here with a vitest stand-in since packages can't be installed in this session; CI runs the real suite + typecheck).

## 2026-11-13 — Commish member tools (phone session)

- `engine.server.ts` `addMemberToTeam(leagueId, userId, teamId?)`: clears a removal, makes the membership active and visible (hidden=false), then assigns the picked team or the first open team (setTeamOwner). Used by site-admin Add to league (`adminAddUserToLeague` now places them on a team; toast names it) and new commish `addBackRemovedMember` (only people this league removed).
- `leagues.tsx` Teams panel: `NeedsTeam` callout lists members with no team with a one-tap Put on team; Removed list gets Add back (team picker) next to Let rejoin; remove confirm text fixed (removed people can't rejoin with the code).
- Draft order lottery reveal, draft setup order list and Draft order page show each team's manager under the team name (getLatestReveal fills ownerName from current owners; lists use teamOwnersQuery).
- Lottery reveal auto-plays once (per device) for every league the user is in, not just the active one, with the league name in the header when they're in more than one; `saveReveal` now also pushes everyone but the commish (`notifyDraftOrderDrawn`, draft_reminders, opens /draft-order).
- Lottery reveal card redesigned: the sealed envelope sinks away and the card sits fully on top (gold-edged, pick badge, larger logo, team name, Manager label + name, odds/jump chips); recent picks list moved under the card with managers so it can't cover it.
- Draft order writes fixed: teams_v2 has a unique (league_id, draft_slot) index, so the lottery and manual reorder (one update per team) collided and silently kept the old order. New `writeDraftOrder` (engine.server) clears the league's slots then writes, with errors surfaced; used by runDraftOrderLottery and setDraftOrderFn. `applyLatestReveal` + a 'Use lottery order' button in the lottery card when the order doesn't match the last draw.

## 2026-11-14 — Startup pick trading for every league (phone session)

- `startup-picks.server.ts` `startupWindow` now opens for every league (any format) until its first draft completes; daily sports read `hoops_leagues` (predraft / drafting startup) and `listStartupPicks` builds daily picks from `draft_order` while drafting. `trade-block.server.ts` lists startup picks for daily sports too. `tradeWindow` exempts any league before/during its first draft from the deadline (dynasty offseason rule unchanged).
- `daily-engine.ts` `pickOwnerFor` (tested) + `hoops.server.ts` `startupOwnersFor`: every basketball/hockey/baseball/CFB on-clock spot (advanceDraft autopick, makeHoopsPick, hub view, draft room, simulate) honors traded startup picks; rookie drafts unaffected.
- New `startup-picks.functions.ts` (`getPickSwap`, `pickSwapQuery`) and `components/draft/pick-swap.tsx` (`PickSwapButton` + sheet: choose team, tap picks, n-for-n only, sends via proposeLeagueTrade). Shown on pre-draft My Team (above Your picks, which now reflects traded picks in every sport) and on the draft setup screen. What's New line added.

## 2026-11-14 — League settings rebuild + rookie draft order (phone session)

- Pick clock: new `components/league/clock-picker.tsx` (`ClockPicker` presets 30s/1m/2m/5m/10m/1h/8h + Custom with sec/min/hr, commits on blur/Enter; `RoundsStepper` −/+ with free typing committed on blur). Replaces the number boxes that snapped back while typing in the league Draft hub (`draft-hub.tsx`, `|| 90` / `|| 15`) and the draft setup screen (`draft/setup.tsx`). Both now start from the league's saved draft settings. Server clock cap raised from 10 min to 24 h.
- Draft rounds floor: `minDraftRounds(slots)` (starters + bench; IR/IL/taxi don't count). Sanitizers raise rounds to it, settings bump rounds when roster spots are added, hub/setup steppers can't go below it, and `startDraft` blocks a football startup under it with a plain message.
- Rookie draft order: new `rookie-order.ts` (pure, 7 tests) + `rookie-order.server.ts`. New modes `max_pf` and `points` (full lineup rule), toilet bowl now = consolation bracket winner gets the 1.01; playoff teams always after non-playoff teams by playoff finish, champion last; only weeks after a mid-season startup draft count. Bases saved at rollover (`lottery_json`), live fallback in `setRookieOrder`. Lottery kept.
- League type fix: `normalizeSettings` now reads `leagues.league_format` before `dynasty_json.format`, so a dynasty league whose JSON still said redraft shows the Dynasty & taxi section.
- Settings form design: gold-accented section cards with icons, sticky jump bar (League, Roster, Scoring, Draft, Dynasty & taxi, Season & playoffs, Waivers, Trades), roster summary chips, Segmented toggles, helper text on rows; Kicking / Defense scoring hidden when the lineup has no K / DEF. Taxi eligibility simplified to Rookies / 1st & 2nd year; note that taxi players can't start and don't use roster spots.

## 2026-11-14 — Dynasty mock draft (phone session)

- New `/dynasty-mock` (league Draft menu as "Dynasty Mock", plus links on Dynasty Ranks, the offseason card, the dynasty start guide and the Solo Mock page).
- Board = live football dynasty rankings (`nflDynastyBoard`): pick one of your football leagues to use its scoring, lineup, team count and draft rounds (your seat defaults to your team's draft slot), or Custom (8–14 teams, 1QB/superflex, bench size). `freshDynastyValues` refreshes FantasyCalc trade values if the nightly pull is over a day old; the setup shows when they were updated. Rows now carry `rookie` (years_exp 0).
- Pure `dynasty-mock.ts` (6 tests): snake order, lineup-based needs (superflex counts as a QB spot), AI styles win now / balanced / youth, K/DEF only late and only if started, best lineup, relative grades (A+ to D).
- Draft room: on-the-clock bar, board with search/position/Rookies filters, My team lineup, pick log with Value/Reach tags, Auto toggle, speed Normal/Fast/Instant. Results: your grade and place, lineup, every team graded with its style. Runs in the browser; nothing stored.

## 2026-11-14 — Superflex-aware draft boards (phone session)

- One check: `isSuperflexSlots` (league-settings.ts) — SUPERFLEX/OP spot or 2+ QB spots. Replaced six separate checks (draft-rules caps, draft-ranking.server, rankings.functions, dynasty-mock, dynasty.server `usesSuperflex` which missed 2QB leagues).
- `nflDynastyBoard` now derives superflex from the league's lineup whenever settings are passed. Fixes the keeper planner, which asked for the board without the flag and got 1QB trade values in superflex leagues.
- Redraft superflex math: `draftReplacementIndex` counted a superflex spot as a full QB AND a third of a flex for each of RB/WR/TE (two starters for one spot). Now 0.9 QB + 0.1 split across RB/WR/TE. Tests updated/added (QB vs WR ordering flips between 1QB and superflex).
- Board refresh: the draft board is cached under the full settings, so switching superflex on/off re-ranks it on the next load (no manual refresh). League settings now asks for confirmation before flipping superflex while a draft is live or paused.
- Draft room (football): gets the league's real starting lineup (SF spots included) for the Team tab instead of the fixed 1QB lineup, and the Players list shows what the board is built for: "Redraft board · superflex · your scoring", "Dynasty board · superflex values" or "Rookie board · …".

## 2026-11-14 — League rules image + settings scroll fix (phone session)

- League settings slid sideways on phones: a `<fieldset>` defaults to `min-width: min-content`, so wide rows (5-option toggles) pushed the page wider than the screen. Added `min-w-0` to the fieldset and sections, rows now drop the control under the label when there isn't room, the section jump chips wrap instead of scrolling sideways (no longer sticky), and the page clips horizontal overflow (`overflow-x-clip`, which keeps vertical scrolling normal).
- New "League rules image" card at the top of League settings (football leagues, every member can open it). Full-screen viewer of phone-sized pages (1080×1920) that snap one per screen, each fitted between the top and bottom bars so nothing is cut off; Save this page / Save all.
- Content (pure `league-rules-sheet.ts`, 6 tests): league name, "12-Team Superflex Dynasty"-style title, scoring line (Full PPR · TE Premium +0.5 · season), badges (format, 1QB/Superflex/2QB, scoring, TE premium, 6-pt pass TD, best ball, No K/DST), plain-language summary of how the format works, tiles (teams, starters, roster spots, playoff teams), starting lineup chips with bench/IR/taxi/total, season & playoffs (byes, tiebreaker, lineup lock, rivalry week), scoring cards (per-yard written as "1 pt / 25 yds", every non-zero bonus, kicking/DST only when started, yards-allowed only when used), draft (type, rounds, clock, order, status/date), dynasty (rookie rounds/clock/order, lottery odds, tradable years, taxi spots/eligibility/deadline/lock, contracts), keeper or knockout rules, waivers (type/FAAB, period, claim time, weekly run, pickup limit), trades (review, deadline, offseason), and every team with its manager (commish marked).
- Drawing (`league-rules-card.ts`): measured layout flows sections across pages, fills gaps with a later section, splits only sections taller than a page; fixed colors. Checked in headless Chrome with a 12-team superflex dynasty (4 pages) and a 10-team redraft with K/DST (4 pages).

## 2026-11-14 — Mock drafts in the real draft room, saved on the device (phone session)

- Solo Mock (/mock-draft) and Dynasty Mock (/dynasty-mock) share a new setup screen (`components/draft/mock-setup.tsx`): Your mocks (resume or delete, saved on this phone), Type Redraft/Dynasty, board source (any football league or Custom: teams, 1QB/superflex, PPR/Half/Std, TE premium, K/DST on/off, bench), rounds (never below starters + bench), your pick (defaults to your league draft slot), pick clock (No clock / Timed with presets), AI speed. The old ESPN-era solo mock page and `dynasty-mock.functions.ts` are gone.
- The mock opens full screen at /mock-room?id= (no app bars, like /draft) in `components/draft/mock-room.tsx`, built from the real room's components: header with back, Round · Pick, ClockRing on your pick, queue drawer, on-the-clock bar with Auto, Board/Players/Team tabs with swipe, DraftGrid, PlayerList cards (with board label), TeamTab with live grades, the same confirm card. Adds a Results tab (grade, best value / biggest reach, lineup, every team graded with its style) and an options sheet (speed, start over, delete).
- Saving: `mock-store.ts` writes the whole session (board snapshot included) to localStorage after every pick/queue change; up to 6 kept, finished ones trimmed first. Swiping back or closing the app keeps it; opening it again (or returning to the app) restarts your clock so you're never auto-picked for being away. Clock expiry / Auto use your queue first.
- Engine: pure `mock-session.ts` (7 tests: AI to my pick, queue on expiry, full 12×19 draft with snake order and real-room pick rows, JSON round-trip, clock restart, duplicate pick ignored, league team names/lineup labels).
- Board: `getMockRoomBoard` — your league + matching type = literally the draft room board (`getEnrichedBoard`); other type or Custom = `getCustomMockBoard`, ranked the same way as the real board with the same card fields. Dynasty refreshes stale trade values first.

## 2026-11-14 — Fix: mock room opened to a blank screen (phone session)

- Cause: starting a mock from the setup page while scrolled down left the league shell's `<main>` at that scroll position; in full-screen draft mode `<main>` is `overflow-hidden`, so the room sat above the visible area and only the fixed gold "you're up" outline showed. The real draft room had the same bug when opened from a scrolled screen.
- Fixes: `_league/route.tsx` resets `<main>` scrollTop to 0 whenever a draft surface (/draft, /mock-room) opens; the mock room now renders through a portal on its own fixed full-screen layer (z-45, dialogs/drawers/confirm stay above at z-50), so nothing on the page beneath can hide it; the my-turn outline is drawn inside that layer.
- Also: coming back to the app after 15+ minutes no longer sends you to the start screen from a mock (LaunchReset skip list), saved mocks drop the recent-form arrays from their board snapshot and keep the newest 4, since the screen cache shares the same phone storage.

## 2026-11-14 — Fix: draft and mock rooms went blank on your pick (phone session)

- Cause (from Cory's screen recording): the "you're on the clock" edge is a full-screen div with `animate-pulse`. Premium mode restyles every `.animate-pulse` into a loading shimmer with an opaque `surface-2` background and a gold sheen, so on your pick that div became a solid shimmering panel over the whole room (gold edge + moving sheen, nothing else). The real draft room (`room.tsx`) had the same overlay.
- Fix: new `.bb-pulse` utility in styles.css (opacity-only `bbAttention` keyframes, off with reduced motion, not touched by premium). Swapped in for every non-placeholder pulse in the draft screens — on-the-clock edge and "You're up" (draft room + mock room), urgent ClockRing, the lit row on Draft Recap, the live Radio icons in the expansion draft panel — plus the same bug outside drafts: the pack-opening glow and charge ring (covered the card in premium) and the diamond profile frame.

## 2026-11-14 — Draft/mock room: tab swipes much less sensitive (phone session)

- Before: any 60 px sideways movement switched tabs, even during a mostly vertical scroll, so scrolling Players kept flipping to Board.
- Now (`lib/tab-swipe.ts`, 3 tests; used by `room.tsx` and `mock-room.tsx`): a swipe must be quick (≤650 ms), long (≥110 px or ~a third of the screen), and flat (≤45 px vertical, at least 3× more sideways than up/down). Scrolling more than 45 px up/down cancels it on the spot. Swipes starting at the screen edges (iOS back gesture), inside the sideways-scrolling board grid or chip rows, or on the search box never switch tabs. Tapping the tabs works as before.
- Also: the Players list in the draft room and mock room now stays mounted when you switch to Board or Team (hidden, not rebuilt), so coming back keeps your scroll spot, search and position filter instead of jumping to the top.

## 2026-11-14 — Draft board export (phone session)

- New download button in the draft room header (football, snake drafts) opens "Export draft board": pick Top 100/200/300/400 (defaults to cover every pick in the draft), then Share CSV file (share sheet; falls back to a download), Copy as text (numbered list for pasting into a chat; clipboard with a hidden-textarea fallback for web views) or Download.
- Board = `getEnrichedBoard(leagueId, limit, true)` — the same league-scored order the draft room, autopick and mocks use (draft-ranking.server.ts), rostered players included. Server fn `exportDraftBoard` (src/lib/board-export.functions.ts) checks league membership and refuses daily-sport leagues. CSV/text building is pure in src/lib/board-export.ts (tested in board-export.test.ts): rank, player, pos, pos rank, NFL team, age, bye, tier, dynasty value (dynasty boards only), proj pts/game, injury, drafted by (from the room's picks).
- What's New line added.
## 2026-11-14 — Mid-season dynasty startup safeguards (phone session)

For Cory's dynasty startup drafting Sunday of Week 11 (Thursday game already played).
- Schedule: a startup draft that finishes mid-season now starts the league that week. `ScheduleRules.first_week` (+ pure `regularWeeks`, `firstWeekAfterStartup`); draft completion saves `first_week = currentWeek()` and deletes regular-season matchups before it; `generateSchedule` builds only first_week..regular_season_weeks. Before this, matchups for weeks 1–10 were created and `getStandings` counted each as a 0-0 tie (every team would have opened 0-0-10).
- Thursday players / kickoff rule: `fillStartersAfterDraft` (the automatic lineup fill when a draft ends) used to treat every player as available, so a Thursday-night player could be dropped into a starting spot with his points already in. Now a player only starts if he was drafted before his game kicked off (`draft_picks_v2.picked_at` vs the game's kickoff) or his game hasn't started; everyone else is locked on the bench for that week. Players drafted Sunday morning still start even if the draft runs past 1 PM. Manual moves after kickoff were already blocked.
- Settings → Season: new First week row (football). Rules image shows "Weeks 11–14" with a note. Rookie draft order already counts only weeks from the startup draft's week.
- Tests: `tests/first-week.test.ts` (3).

## 2026-11-14 — Scheduled draft time: notifications, reminders, auto-start, in-app pop-up (phone session)

- Commissioner sets the draft date/time (their time zone) on the Draft screen (new Draft time card: set / change / remove, "Start automatically" switch for football) or in Settings → Draft. Members see the time and a live countdown on the Draft screen.
- Saving a new, moved or removed time notifies every member immediately (push + Activity, `draft_reminders` category), times written in ET. Reminders 24 h, 1 h and 10 min before from the every-minute draft-clock job (`draft-schedule.server.ts`). Optional automatic start at the time with the saved rounds/clock (claimed once, so overlapping runs can't double-start); if it fails, commissioners get a notification with the reason.
- In-app pop-up (league shell): "Draft day is set" with time, countdown, Mock draft / Set my queue — once per time per device, and again if the time moves; "Draft starting soon" in the last 15 minutes and "Your draft is live" with Open draft room. Stays out of the draft room, mock room, login and start screens.
- Fixed: every draft notification (on the clock, up next, draft live, new reminders) opened /live-draft — the multiplayer mock lobby — instead of the league draft room (/draft).
- Fixed: the Cards intro, season finale banner and brackets promo could pop up over the mock room (added /mock-room to their quiet lists).
- League rules image shows the start time while the draft hasn't started.
- Pure rules in `draft-schedule.ts`, 5 tests.
- Dynasty guide (Rules / Dynasty HQ / first visit): rookie-order page now covers max potential points, total points (full lineup rule) and the toilet-bowl winner taking the 1.01, plus playoff teams after non-playoff teams (champion last) and mid-season startups counting from the startup week. Test: tests/dynasty-guide.test.ts.

## Hobby boxes + pack visual upgrade (Nov 14, 2026)
- New: buy a 10-pack or 20-pack box for BB Points at a discount (defaults: 10 for 1,000 / 20 for 1,800 NBA and Offense; Defense 700 / 1,250), each with one guaranteed hit (10-box Glass+, 20-box Gold Foil+). Admin sets prices, hit, sizes on/off and boxes a day in Pack settings → Boxes.
- Box packs don't use daily pack limits and don't count toward guarantees. Half-opened boxes wait under "Your boxes".
- Box art: full printed hobby box (front, back with odds and barcode, sides, lid with tear strip and factory-sealed sticker, packs inside), shown in real 3D.
- Box opening: swipe to tear the cellophane (shards fly), tap or swipe up to open the lid (light pours out, gold dust), packs rise out and fan into a shelf, open them one by one with the normal pack rip, box summary of best pulls at the end.
- Pack look: pillow shading, crinkled film that catches light, side folds, pinch wrinkles at the seals. Opening: the film stretches as you pull, a silver foil lining shows along the torn edge, the halves drop away with weight.
- Migration 0240 (pack_boxes table, pack_box_buy function, pack_gifts.box_id). Terms updated (box section), terms date Nov 14.

## Two-speed draft clock (Nov 14, 2026)
- League settings → Draft: "Different clock for later rounds" switch. When on, pick the round it switches at and the later clock (e.g. 44s for rounds 1–10, 30s from round 11). Shows the plan as a line ("Rounds 1–10: 44s · Rounds 11–17: 30s").
- The draft starts each pick with that round's clock, including after a pause. The room's clock ring uses it, and the header shows "30s from Rd 11" until then. The draft setup screen and League rules sheet show the plan.
- Startup/redraft drafts only (football and basketball). Rookie drafts and auctions keep one clock. No database change needed.

## Custom pick clock fix (Nov 14, 2026)
- The Custom clock box only saved when you tapped out of it, so tapping Save or Start straight from the box kept the old time, and the box could show an old number after settings loaded (and put it back when you left the box). Now every number you type updates the clock right away, the box always shows the saved time, and switching sec/min/hr doesn't close the keyboard. Same box everywhere: League settings (pick clock, later-rounds clock, rookie clock), draft setup, draft hub, mock setup.

## Draft night fix: everyone lands in the right draft room (Nov 14, 2026)
- Problem: draft alerts and the in-app draft pop-up opened "/draft", which shows the league you last looked at. Anyone whose app was on another league landed in that league's draft room, and anyone sitting in a mock never saw the pop-up (it hid on the mock screens). The waiting room also only checked for a start every 20 seconds.
- Now: every draft alert opens that league's room (/draft?league=…), and opening it switches you to that league. When a league's draft time comes, or its draft goes live, the app shows "It's draft time — <league>" for 2 seconds and takes you into that league's room from any screen (mocks, Cards, Scores, other leagues). Once per draft time and once more when it actually starts. If you leave a live draft, a "Draft is live — Join" bar stays at the top.
- The waiting room checks every 4 seconds around the draft time, so it switches to the live draft right after it starts.

## Cancel a draft + start alerts (Nov 14, 2026)
- Commissioners can cancel an unfinished startup/redraft draft from the draft room (red X next to pause, or "Cancel draft" if the draft is stuck with nobody on the clock). It erases the picks, takes drafted players off rosters and puts the league back to before the draft. Settings, draft time and traded startup picks stay. Not for rookie drafts or basketball yet.
- Starting a draft by hand now sends "<league> draft is live" to everyone and "You're on the clock" to the first team. Before, only a resumed or auto-started draft sent those.
- Draft alerts are now tied to the specific draft, so a cancelled and restarted draft sends them all again.

## Draft night fixes, round 2 (Nov 14, 2026)
- "Loading draft…" forever: the draft room waited for everything at once (player board, team grades, queue, your teams). If any one piece failed, the whole room never loaded. Now only the draft itself is required. If the room still can't load, it says so, shows the reason, and has Try again and Home buttons instead of spinning. Links open the right league straight away instead of waiting for your league list.
- Auto-start didn't start: the automatic start was skipped whenever the league had an older finished draft (a test draft, for example). That old draft also blocked the reminders. Now only a draft that's running, or that finished after starting near the new time, counts. Also, every member's app now asks the server to start the draft when the time comes (it only does if "Start automatically" is on, and only once), so it doesn't depend on the server's once-a-minute job alone.

## Draft night fixes, round 3 (Nov 14, 2026)
- Picks stuck and the board empty mid-draft, taken players still showing: every few seconds the room reloaded everything, including the heavy player values and team grades, and those reloads were failing once picks started. The room kept showing old data. Now the frequent refresh only loads the draft itself (picks, clock, teams, queue). The player list loads on its own about every 90 seconds, team grades only while the Team tab is open, and drafted players disappear from the list as soon as the pick comes in.
- Live updates: the room listens for picks and clock changes in your league and refreshes right away for everyone (migration 0241 turns this on). Coming back to the app refreshes at once instead of showing old picks.
- If the room can't refresh, a yellow bar says so ("Picks may be out of date — tap to retry") instead of quietly showing old picks.
- Bookmark (add to queue) shows right away with a "Added to your queue" note. Before, it waited for the slow full reload, so it looked like nothing happened. If saving fails it's undone and you see why.
- The setup screen shows "Starts automatically · in 12m" when auto-start is on, or that the draft time passed.

## Draft night fixes, round 4 (Nov 14, 2026)
- Nobody can draft for another team anymore, commissioners included. The server refuses it ("You can only draft for your own team"), and the Draft button says "Not your pick" when it isn't. Commissioners can still force an autopick for the team on the clock (lightning button, now with a confirm).
- Your turn is obvious: a full-width gold "YOUR PICK" bar. When it isn't your turn: "On the clock: <team>" and "You pick in N picks" / "You're up next".
- The Reset button (labeled, red) is in the draft room for commissioners: during a draft, if it's stuck, and after it's finished. It erases the picks, takes drafted players off rosters and goes back to the draft setup. Not for rookie drafts or basketball.

## Draft night fixes, round 5 (Nov 14, 2026)
- Empty player list ("No players match") and slow picks: building the player list (every player's values and dynasty ranks) was redone about every minute and was too slow for the server during the draft. Autopick uses the same list. Now it's built once and kept for the whole draft (the ranking cache no longer resets when the draft time or clock changes), each request just drops rostered players, and if building ever fails a plain ranked list from the database shows instead of nothing.
- Who's in the room: a row of every team under the clock bar, green dot = that manager has the draft open, faded = not, and a gold ring on the team picking. "In room 7/12". The on-the-clock line shows the owner's name and whether they're in.
- People sitting in the draft room on an old version now get the new version when they come back to the app (the draft room used to be skipped). Mocks still never reload.

## Faster, smarter autopick (Nov 14, 2026)
- Faster: the clock used to sit at 0 for up to 15 seconds (the room only checked every 15 s, the server every minute). Now every open room asks for the autopick the moment the clock hits 0, and again every 2 seconds until it lands. Only one autopick is ever made.
- Smarter: still your queue first. Otherwise the best player available, with a small nudge toward starting spots you haven't filled (about 1.5 spots on the board per open starter, never a big reach). Superflex counts as a QB spot. Kickers and defenses wait for the last 2 picks, and a position you've already stocked drops back. Rookie drafts stay pure best-available.

## Draft deep audit (Nov 14, 2026, after the draft was moved to next week)
What made the draft get stuck, slow, or show different things on different screens, and what changed:
1. Room never finished refreshing (the big one). Every trigger (a pick, the clock check, a live message, coming back to the app, from every phone) cancelled the refresh already on its way and started over. In a busy stretch the room never finished one, so it showed old picks while the home card (a different refresh) was right. Now a refresh in progress is never cancelled, a refresh that hangs gives up after 10 seconds and retries, and picks and clock changes go on screen straight from the live message without waiting for any refresh.
2. Autopick could jam the draft for good. To claim an expired clock, the server cleared it. If that autopick then died halfway, the draft was left live with no clock, so nothing could ever autopick again (stuck at 0). Now the claim is a 20-second hold. If the autopick dies, the hold runs out and the next check picks. Drafts already stuck like that are picked up again automatically.
3. Every pick waited on notifications. After saving a pick, the server sent the "on the clock" / "up next" alerts (including the push service) before answering, so "Drafting…" hung. Alerts now go out after the answer.
4. Each pick made about ten database trips one after another before saving. Those checks now run at the same time.
5. Every phone in the app (not just the draft room) re-downloaded the full player board every 3 seconds through the draft pop-up. That's now a light status check. Only the home draft card loads the board, every 10 seconds.
6. The ranked player list was rebuilt or re-read from the database for every autopick. It's now kept in server memory too.
7. My Team and the draft room shared one cache, so opening one could wipe the other's data (the queue showed "Drafted" with no name). They're separate now.
8. When time ran out, the clock showed a fresh countdown while the autopick was being made. It now shows AUTO. The countdown also corrects for phones whose clock is a few seconds off.

## Gift boxes for a league (Nov 15, 2026)
- Cards → Packs → admin row → **Gift box**: pick a league, the box size (1–30 packs), an odds boost (1×–10×: every finish above Base that many times likelier on every card) with a live table of the odds per card and the chance the box has each finish, an optional guaranteed hit (one random pack's best card at least that finish), and a note. Optionally include yourself. Send gives everyone in the league the same box.
- Each person gets a push alert and, next time they're in the app (not in a draft room), a pop-up: "You've received a gift from Cory", the 3D box, your note, what's inside, then **Open now** or **Later**. Open now: pick NBA, NFL Offense or NFL Defense (all packs open in that sport), then the normal box opening. Later leaves it under Packs → Your boxes ("Gift box from Cory").
- Regular packs only. Gift boxes don't use daily limits, never count toward the daily box limit or the guarantees, and still show in Your boxes even if buying boxes is switched off.
- Migration 0243 (gift box columns on pack_boxes, luck on pack_gifts). Terms updated (gift boxes can have better odds), date Nov 15.

## Gift box "juiced" switch (Nov 15, 2026)
- The Gift box screen has a "Show that it's juiced" switch (on by default). On: the box gets a neon JUICED starburst sticker (front and lid, with "3× ODDS"), the back lists the boosted odds, and the pop-up, box opening and Your boxes show a glowing JUICED tag. Off: the box looks like a normal box and the better odds still apply as a surprise. Migration 0245 (pack_boxes.juiced).

## Notifications redesign (Nov 15, 2026)
- New: when a notification comes in while you're in the app, a banner slides down from the top. It shows a colored category icon, the label (Trade, Draft, Matchup, Gift, Chat, News…), the title and a two-line body, with a thin timer line. Tap to open it (marks it read), swipe up or tap ✕ to dismiss, or it goes away after 6 seconds. Several at once show "+2 more" and play one after another. It's skipped if you're already on the screen it points to. Before, nothing showed in the app except the badge number.
- Activity list (inbox): each row has the same category icon and colored label with the time ("Trade · 4m"). Unread rows are tinted with a dot on the icon, and read rows fade back.
- Small pop-up messages ("Added to your queue", errors): rounder, frosted, with a tinted round icon (green check, red !, gold info) to match.
- "Draft is live" bar: same banner style, with a red live dot and a Join button.
- Shared styling in lib/notification-style.ts (tested) and components/notifications/notif-icon.tsx.

## Push notifications look (Nov 15, 2026)
- The old logo on phone notifications comes from the app icon in the installed app build (iOS always uses the app icon; nothing in a push can change it). Fix: upload the new icon (public/brand/icon-1024.png) in Median App Studio → App icon, plus the Android notification icon under Native Plugins → OneSignal, rebuild, and ship the update. Some iPhones keep the old icon on notifications until they restart (known iOS cache issue).
- Code: every push now carries a small subtitle line on iPhone matching the in-app label (Trade, Draft, Matchup, Gift…). On Android it shows the new BB logo as the large icon with the gold accent color.

## Player page: recent performances + clear season stats (Nov 15, 2026)
- Under the player's profile (the card itself is unchanged), Overview now ends with **Recent performances**: a BB Score bar chart of every game this season (oldest to newest, scrolls sideways past 10 games, dashed season-average line, gold for 82+, green for 70+), then one card per game, newest first. Each card has the headshot with team badge, the three numbers that mattered in big type, the BB Score with its tier ("Huge night"), and when / vs or @ / opponent logo / W or L and the score. Tap a game for the box score. The headline numbers depend on position (RB yards/TD/catches, QB pass yards/TD/INT, WR/TE receiving, K FG/XP/long, defense tackles/sacks/INT, NBA pts/reb/ast, MLB hitters and pitchers, NHL skaters and goalies, soccer).
- Season stats are labeled: a gold "2026 SEASON" tag above the four big numbers, and the table has a "2026" row plus a "Career" row when available. Before, ESPN's header said "Career stats" over this season's numbers.
- Logic in lib/recent-games.ts (tested); season label from currentSeasonLabel in sports-players.server.ts.

## Live football field: clearer position + red zone (Nov 15, 2026)
- Bug fixed: the ball could be drawn at the wrong end. "SF ball at DAL 16" showed next to the 49ers' end zone because ESPN's raw field number isn't always measured from the same end. The ball is now placed from the printed spot ("DAL 16"), with fallbacks. The line to gain also goes the right way when the home team has the ball (it always went right before), and red zone is worked out from yards to the end zone (ESPN's own flag was often missing, like in your screenshot).
- The field now has yard numbers (10 20 30 40 50 40 30 20 10) and a stronger midfield line, a tag above the ball with the spot ("DAL 16 · 16 to go" inside the 30), and a double arrow on the ball pointing at the end zone the offense is attacking.
- Red zone: a red "Red zone" tag before the down and distance, a red glowing edge around the field, the last 20 yards before that end zone softly pulsing red, and the ball and spot tag turn red.
- Logic in lib/football-field.ts (tested).

## Play cards: each player's game line, Real style (Nov 15, 2026)
- Every play card now shows the game line of each player in the play, right under their name, the way fans read it: "C. Lamb · 61 yd, 5 rec", then "D. Prescott · 209 yd, 16/30" and "M. Mustapha · 2 tkl" on quieter lines below. The player the play is about leads in bigger type.
- By table: passing yd, comp/att, td, int; rushing yd, car, td; receiving yd, rec, td; defense tkl, sacks, int, pd, tfl; kicking fg, xp, pts; punting punts, avg; returns ret, yd, td. Basketball shows what the play touched (a shot: "23 pts, 8/15 fg"; a rebound: "4 reb"), plus the assister's line. MLB hitters "2-4, hr, 3 rbi", pitchers "6.0 ip, 8 k, 1 er". NHL skaters "1 g, 1 a, 4 sog", goalies "28 sv, 2 ga". Soccer goals/assists/shots, keepers saves/goals against. Zeros are left out.
- Football cards used to show only the names with no numbers. The separate "Today" box on the right is gone when the line sits under the name.
- Logic: realLine / realify in lib/live-stat-lines.ts (tested). The old "5 REC · 61 YDS" style stays for the places that still use it.


## History: drafted rosters by team + smoother chip rows (Nov 15, 2026)
- League History → Drafts opens on "Rosters by team". Pick the season, then a team from the chips (in draft order, with each team's draft slot). The team card shows its draft slot, number of players, a count by position, and, once the season has been played, started points from its picks, its best pick and its biggest miss. Below that is every pick in order: round, overall pick number, player, position, Steal or Bust tags, and points. "Full board" still shows the old steals, busts and full board.
- The Drafts tab no longer waits for finished games, so a startup draft shows up before week 1.
- Sticky sideways sliding fixed app-wide: pull-to-refresh took sideways swipes that drifted down a little as a pull and blocked the row. It now decides once per touch, only treats a clear downward drag as a pull, and ignores touches that start inside a sideways-scrolling row (or anything marked data-no-pull). The edge back-swipe used to listen to every finger move on every screen in a blocking way. It now listens only when a touch starts at the left edge. The History tab chips and year chips also got overscroll containment.

## History drafts: this season + player drop-downs (Nov 15, 2026)
- This season's draft now shows in History → Drafts. It used to appear only if the draft was held in the app. A league linked to ESPN drafted on ESPN, so 2026 was missing. History now takes this season's board from the saved ESPN draft results, or straight from ESPN, and matches teams by ESPN team id and players by ESPN id. A draft also shows before any game is final.
- Bigger player rows: round/pick block, headshot ringed in the position color, larger name, position plus where he went at that spot (e.g. RB3 = third RB taken), a status tag (Kept, Traded → team, Dropped), and points per game on the right.
- Tap a player to open: points per game with the drafting team, points per game since traded (or after being dropped) with the change, his finish at his position against where he was drafted (RB3 drafted → RB12 finish), best week, starts, and a path timeline: drafted → traded (and what came back) → dropped → picked up → who had him at season's end, and how many later seasons the drafting team kept him.
- This season's points come from the league's own weekly scoring (the same numbers trade grades use). Older seasons use the imported ESPN weekly rosters. Logic: lib/draft-journey.ts (tested). The team card now also shows how many of a team's picks it still has.

## History drafts: kept / dropped / traded fixes (Nov 15, 2026)
- Bug: for the season in progress, "who has him" was guessed from points. A player with no points for 2+ weeks (injured, like Jeanty) read as Dropped. A player really dropped read as Kept, because drops weren't known at all (Worthy, Lloyd). A trade newer than the last finished week left him on the old team (JSN) and said "Ended the season with" the old team.
- Now, for the current season: ESPN's own weekly rosters (ESPN-linked league) say who had each drafted player every week, so drop weeks, pickups and trades are exact. Today's app rosters (roster_spots) are the final word on where he is now, plus the pickup week when known. Leagues not on ESPN use trades plus today's rosters. Weeks ESPN returns empty, or teams it can't match, are skipped rather than read as drops.
- Wording: the season in progress says "Still on / Now on (team)" or "Now a free agent", never "Ended the season". Tests cover the injured player, the real drop, a fresh trade and an ESPN drop-then-pickup.

## Cards 3.0 Look Lab, admin-only test (Nov 16, 2026)
- New: a "Look Lab" button for the site admin in Cards → Packs, under the pack limits row. It opens a full-screen test bench with one sample Set Card (Ja'Marr Chase, the live set's design) and a switch between "3.0 test" and "Live now", plus six finishes: Base, Chrome (Holo), Prism (Refractor), Etch (Cracked Ice), Gold (Gold Foil), Apex (Superfractor).
- The test look is a fourth shader in lib/card-gl.ts (FOIL_LAB, drawFoilLab). It reuses the real print and masks. Differences from the live foil shader: no haze over the print, colored inks are see-through over a metal stock, reflections slide across the card as it tilts, rainbow only shows inside the light band, number/frame/seals are stamped metal, and the card gets a stacked edge with a white, black or gold core (components/cards/look-lab.tsx).
- Nothing members see uses it. The program is compiled on first use, apart from the three live programs, so a phone that can't build it just shows a message in the lab. No data is read or written. No odds, names or finishes changed in the app.
- Plan doc for the full overhaul is a Claude doc ("BB Sports Cards 3.0 — Look & Feel Overhaul Plan"); nothing else from it is built yet.

## Look Lab round 2: finish rework + the four art finishes (Nov 16, 2026)
- Cory's read of round 1: every test finish beat the live one, but Chrome and Prism looked the same and dull, Etch was dull, Gold needed to be more gold.
- Chrome is now cold steel with a horizon line and a wide light band, no color. Prism is chrome cut into small facets that each throw a slice of rainbow. Etch is ridged foil that flips between team color and silver as you tilt. Gold re-strikes the whole print in gold (bronze shadows to pale gold), with fine engraving, flecks and black lacquer where the black ink was. Apex uses the same gold with the spiral cut and color in the light.
- The light band is now always somewhere on the card (it was easy to miss before, which is why Chrome and Prism matched).
- Stained Glass, Nebula, Molten and Black 1/1 are in the lab. Their scenes are the live ones (XFOIL_LAB is built from the live shader text); the test adds the stamped metal frame and name, the travelling light, the cut edge and removes the haze. drawExpansionLab draws them.
- Still test-only. No member screen uses any of it.

## Look Lab round 3: Etch, the art finishes, Black 1/1 rebuilt (Nov 16, 2026)
- Cory's read of round 2: Gold and Etch looked the same; Nebula, Molten and Stained Glass didn't look improved; he wants Black 1/1 rebuilt as the most desirable card in the app.
- Etch is now black chrome cut with fine lines: near black until the light finds them, team color one way, steel the other. It no longer reads as gold on an orange team.
- Stained Glass throws its colors onto the stone below the window (beams swing with tilt) with dust in the light. Nebula has aurora ribbons, a shooting star every 5 s and a glowing number. Molten has heat rolling out through the cracks, embers over the whole card and a hot iron frame. These are added in XFOIL_LAB over the live scenes.
- Black 1/1 is rebuilt from scratch as uFin 6 in FOIL_LAB (not the live mode 11): black lacquer with gold dust at three depths, the skyline in gold leaf with its reflection, gold-filled fractures, a jewel-cut number, a border of set diamonds, a slow light sweep, and a gilded edge in the lab card body.
- Seals keep their printed detail under the stamped metal (they were blank discs in rounds 1 and 2).
- The lab has a Sample switch (Chase, Allen, SGA) to judge finishes in orange, blue and light blue team colors.
- Decided for the build: opening backdrop is the break table in a card shop; the whole Cards section gets reworked in the same build.

## Look Lab: test opening at the Break Table (Nov 16, 2026)
- Look Lab has a "Test the opening" button. It runs the new opening with a made-up pack: no pack is spent, nothing is rolled on the server, nothing is added to a collection. A "Best card" row forces the top card (Etch, Stained Glass, Nebula, Gold, Molten, Apex, Black 1/1) or uses the real odds.
- The sequence: the pack drops onto a mat under a lamp in a blurred card shop; pull across the top to rip it (it finishes itself past about 40%, springs back before that); the cards slide out as a face-down stack tipped back so the edges show (white core, black core, gold edge) with a line telling you what the edges mean; tap to turn the top card; numbered cards lift face down first while the lamp dims, turn in stops, then a stamp presses the serial plate onto the card; Apex and Black 1/1 take the room fully dark and spin; each card slides to the edge of the mat; the pull ends with the best card up top and the rest fanned below.
- Code: components/cards/break-table.ts is a plain class (no React) so every beat can be stepped and screenshotted offline; components/cards/opening-lab.tsx mounts it. The pack itself is still the live wrapper art. Boxes, the store shelf and the Cards section are not rebuilt yet.
- Checked offline: every beat rendered through the real card code (drop, tear, stack, Base/Prism/Gold/Black reveals, stamp, spread). Not checked: feel, timing, sound and haptics on a phone.

## Cards 3.0 preview: new pack, test box, new Cards section (Nov 16, 2026)
- New pack look (card-gl.ts FOIL_LAB uFin 7, drawPackLab): a pillow-shaped foil pouch with crimped silver seals, creased film and the travelling light. Used by the test opening and the test box only; the store and the real opening still use the live wrapper.
- Test box (Look Lab → Test a box): a made-up 10-pack box on the Break Table. Drag across to slice the wrap, tap to lift the lid, tap a file to lift its front pack, open it with the test opening, then "Back to the box". A tracker shows packs left and hits. One random pack carries the box hit (Stained Glass). Nothing is bought or saved. Code: components/cards/box-table.ts (plain class) + box-lab.tsx.
- The Multiplier is in the test pack. It comes out first, has a clear acrylic edge in the stack, and the edge hint names it.
- New Cards section, preview only: Look Lab has a switch "New Cards section (only you)". With it on, the site admin (on that device) gets five fixed bottom tabs (Home, Packs, Collection, Moments, Trades). Collection holds Player Cards, Set Cards, Add a player and Rankings as sub-tabs. Sound/Motion/Hide pulls moved into a settings sheet; How it works is a header button. Home is new: free pack, live Moment drop, Showcase (or best three cards), trades waiting, rankings. Cards opens on Home in the preview unless a link asked for a screen. Every other screen is the same component as before.
- Members see no change: CardsShell falls through to the current frame unless isSiteAdmin and the device switch are both on. The switch lives in localStorage (lib/cards3.ts); no data or settings table.
- Checked offline: the pack look, every box beat (sealed, slice, lid, tray, a part-empty tray, a pack lifting) and the opening with a Multiplier. Not checked: the new Cards section screens (no way to run the app here; tests and type check pass), and feel on a phone.
- Still to do from the plan: store shelf, the binder as 9-pocket pages, Moments wall, cases/slabs, inserts, the set redesigns, and moving any of this from preview to members.

## Launch pop-up + free launch box (Nov 16, 2026)
- New: a launch pop-up system. Cards 3.0 is the first launch. Site admin controls in Cards → Packs → "Launch" (next to Look Lab): box size (default 5, 0 = no box), Preview, Live for everyone, and a count of boxes claimed. Admin search finds it ("launch", "announcement", "free box").
- The pop-up: full screen, four showcase screens (a live Black 1/1 in the new look, three new finishes, the new foil pack, the five Cards tabs) then the gift screen with "Claim my free box". After claiming: "Open it now" runs the box opening right there (pick NBA or NFL first). Shows the first time each person opens Cards while live; "Close/Not now" hides it on that device. A claim banner stays in Packs (and Cards Home in the 3.0 preview) until claimed.
- The box: a pack_boxes row tagged launch = 'cards3', price 0, from "BB Sports", no sport until opened, regular odds, no guaranteed hit. Migration 0247 adds pack_boxes.launch with a unique (user_id, launch) index, so nobody can claim twice even with two taps.
- Also fixed in 0247: buying a box counted every box made that day (gift boxes included) toward the daily box limit. pack_box_buy now counts only bought boxes (price > 0), matching what the store screen already showed.
- It's off by default. It advertises the Cards 3.0 look, which members don't have yet; turn it on together with the 3.0 release.
- Checked offline: the showcase art at phone size. Not checked: the pop-up screens themselves in the app (no packages here; tests and type check run in CI).

## Cards 3.0 Look Lab, round 2: sets, Break Room, opening, sounds, binder/shelf/cases/inserts/Moments (Nov 16, 2026)
Everything here is still Look Lab only (site admin). Members see no change.
- Six set designs that each look like a different product (lib/card-print3.ts): Genesis (white border, team panel, pinstripes, block number), Meridian (art deco: cream stock, navy, gold sunburst, tall gold number), Circuit (neon traces, HUD brackets, a glowing outline number), Monolith (marble with the number carved in), Halo (charcoal, one gold ring, thin gold number), Tide (cream paper, halftone, two inks off-register, waves). Each set also has its own card back (box score, a line about the game, set block, hologram sticker), pack wrapper and box faces. Cards print the 3.0 finish names (Chrome, Prism, Etch, Gold, Apex…), inserts too (card-print-types withFinishNames, lab only). Black 1/1 keeps the old layout its shader is built on.
- Finishes (card-gl.ts FOIL_LAB): Prism is now a refractor — circular grooves round the number throw two rainbow arms that sweep as the card tilts (no squares). Etch is engraved per set (pinstripes, deco rings, circuit traces, contour lines, a guilloche rose, waves) with antialiased V-grooves: team foil on the lit wall, dark mirror on the other. Apex gets a turning spiral that splits light into color, god rays from the number, twinkling stars and a ring of light every few seconds.
- The Break Room (components/cards/cave-room.ts): a man cave rendered once in 3D on the GPU — walnut table with a felt mat (set-color stitching), a lit trophy case (gold and silver trophies, basketball, football, baseball), two framed jerseys under picture lights, a neon BB SPORTS sign, wainscoting, hobby boxes on the table, lens focus on the mat. Falls back to the old 2D shelves without WebGL2. Used by the pack and box tests.
- The opening (break-table.ts, rebuilt): pack drops onto the mat and comes up into your hands; the tear follows your finger with a jagged white torn edge and the flap peeling back (past halfway it finishes itself); the stack slides up out of the pack showing its edges; the empty wrapper is dropped on the mat still torn open. Each card lifts face down showing its set's real back; big cards get a tell first (table-fx.ts): light bleeding from under the card in its color plus a scene — silver sparks (Chrome), spectrum fan (Prism), team-color lasers (Etch), shards and beams (Stained Glass), warp (Nebula), cracks and embers (Molten), gold dust (Gold), rainbow vortex and shock rings (Apex), heartbeats and gold veins in the dark (Black 1/1). Then one smooth flip in an arc with light moving across the card, a burst, the serial stamp for numbered cards, and the pull laid out on the mat.
- Text selection fix: the opening and box screens block long-press/double-tap selection and the callout (guardTouches), and the Look Lab sheet is unselectable.
- Sounds (lib/card-sound3.ts, same Sound switch): foil crackle, pack landing on felt, tearing that follows the finger, the strip zipping free, cards sliding, a flip snap, a tap on felt, the stamp, a riser before big cards, heartbeats for Black 1/1, and short stingers with a little reverb by tier.
- The box (box-table.ts): new box art per set, the cut follows your finger and the film falls open in two halves, the lid (now with a rim) is set down on the table behind the box, new pack art in the tray, a cardboard divider, the Break Room behind it.
- New Look Lab tabs (look-extras.ts + look-extras-view.tsx): Cases (top loader, magnetic one-touch with gasket, BB slab with a grade label), Inserts (die-cut outlines per type), Binder (nine-pocket pages with sleeves, rings, missing-card outlines; swipe or arrows to turn a page; tap a card to see it in a top loader), Shelf (pegboard of hanging packs and shelves of boxes for all six sets — tap to open a pack or break a box of that set), Moments wall (framed Moments under picture lights with brass plaques). A Set row switches every tab between the six designs.
- Checked offline: all six fronts/backs/packs/boxes, every finish on the new prints, the room, each opening beat (drop, tear, stack out, wrapper aside, reveal, Gold/Apex/Black tells, flip, stamp), the box beats, and every new tab. Not checked: feel, timing, sound and haptics on a phone, and the React screens themselves (CI type check only).

## Card Room, step 1 (Cards 3.0 preview) + Multiplier back (Nov 16, 2026)
- New: the Card Room. With the "New Cards section" preview on, Cards Home is a 3D room you stand in (components/cards/room/*). Swipe to look around; tap anything (or its floating label) and the camera walks you to it; a panel says what's there and opens the real screen. Stations: the break table with today's pack on the mat (Packs; glows while the free pack is ready), the trophy case with your best Player Cards on stands (Collection), the pack shelf with every set's boxes and packs (Packs store), the Moment wall with the latest drops framed, live ones tagged (Moments), the TV showing the top five binders (Rankings), the desk with an open nine-pocket binder (Set Cards), and a mailbox whose flag goes up when a trade is waiting (Trades). Labels light up in the set color for a ready free pack, a live Moment drop and waiting trades.
- Built with three.js (already in the app): every object is modelled in code and every surface painted in code (walnut, oak floor, felt, plaster, rug, leather, balls). Lamp light with soft shadows, lit case, picture lights, neon with a light bloom. It draws only while something moves and at most 30 frames a second when idle, pauses when the app is hidden, and gives the GPU back when you leave. three.js downloads only when the room is shown.
- Fallbacks: a "List view" button switches back to the old home (remembered on the device); devices without WebGL2 or any crash go to the list automatically. Reduce Motion cuts instead of walking.
- Also in Look Lab → Room with made-up data, so it can be tried without the preview switch.
- First draft limits: the binder page on the desk and the other sets on the shelf use sample cards and the lab's set names (the real binder and set list aren't read yet). The room rebuilds each time you come back to Home.
- Fixed: the test pack's Multiplier showed the first player's card back. It now has its own back (×1.25, what it does).
- Checked offline: every station view, the walk between them and the home view facing each wall. Not checked: speed and feel on a phone.

## Card Room round 2: a front-facing set, your teams on the walls, more to look at (Nov 16, 2026)
- The room is now a set you look into from the doorway (no more full 360 turn): swipe a little left and right to see the side walls. Nothing sits behind you any more, so the mailbox and the rest are always in view.
- Personal: the two framed jerseys, the pennants over the shelf, the posters over the desk and the fridge magnets use your favorite teams' colors (from Sports preferences), and the jerseys carry your name. Favorite teams are typed freely there, so lib/team-identity.ts (tested) matches codes, nicknames and city names for NFL and NBA ("CIN", "Bengals", "Cincinnati Bengals"). No team set → BB Sports colors, and the posters read "Your team goes here — tap to pick", which opens Sports preferences.
- More info in the room: a letter board ("Today": free pack, Moment drop, trades waiting, streak, binder rank), an LED scoreboard over the TV (level, points, binder rank), your row highlighted on the TV rankings, and a brass plaque on the trophy case ("Cory's collection · binder value · cards").
- More decoration: string lights along the back wall, a MOMENTS sign, pennants, a ball bin with footballs and basketballs, a floor lamp, a plant, a stool at the table, cards fanned out and top loaders on the mat, the mailbox moved onto the desk with its flag, a coffee mug and team bags on the desk, console speakers, a mini fridge with stickers and two cans, crown molding.
- New stations: Today board (opens How cards work) and Your teams (opens Sports preferences).
- Checked offline: home view at both ends of the turn, every station, with and without favorite teams. Not checked: speed on a phone.

## Card Room round 3: the whole room on one screen, packs open on the table (Nov 16, 2026)
- No more turning. The room is shown like a dollhouse with the ceiling off, from above the open front: the whole room fits on the screen at once (the camera backs off until the back wall, the table and the floor are all in frame on any phone size). Tap anything and the camera moves in on it and its panel opens; tap empty space, swipe, or the back arrow and it pulls back out. Every station also has a slightly bigger invisible tap area around it, so a near miss still counts. Labels sit under their objects instead of on top of them and nudge apart when they'd overlap.
- In Cards Home the room now sits between the header and the tab bar instead of underneath them, so nothing is hidden behind the app bars.
- Trophy case rebuilt calmer: green velvet back, glass doors with walnut frames and brass pulls, a crown on top, drawer lines and pulls on the base, soft warm strips instead of bright white LED bars, less light inside, less shiny gold. Less glow overall.
- Packs and boxes open right on the table: the table panel has "Test the 3.0 opening here" (the shelf has "Test a 3.0 box here"). The camera comes down over the mat, the mat props make way, the room's lights go down so only the lamp on the mat stays, and the opening plays over the room (no separate room behind it). During a big card's tell the room goes darker still and a colored light pours onto the mat in the card's finish color.
- Still Look Lab / preview only; the real pack screens are unchanged.

## Card Room round 4: inside the room, one desk, the lights go out for the pack (Nov 16, 2026)
- From Cory's second recording: the overview looked like it was floating over the roof, the opening sat in the wrong place, and the opening didn't feel any better.
- You're inside the room now. It has a dark beamed ceiling with a light set into it over the table, and the walls run on behind you, so the edges of the screen are always room, never black space. The view is from high up at the back of the room, which is the only way the pack shelf (left) and the desk (right) still fit on a tall phone screen.
- Binder and trades are one stop now, the Desk. One label ("Desk · 2 trades" when offers are waiting), and its panel has two buttons: Open your binder and Trades.
- Opening a pack: the camera sits behind the table the way you'd sit at it. The mat fills the bottom of the screen and the dark trophy case stands behind. The pack is held up over the mat and the cards stack and spread on it.
- The lights go out in stages so you can watch it happen: string lights and screens first, then the wall lights, then the BB SPORTS neon stutters and dies. Only the light over the mat stays. Before, the room barely got darker because the room's built-in reflection lighting and the TV glow were never turned down; both are now.
- Big cards: during the tell the room goes fully dark and a strong light in the card's finish color pours onto the mat. When a good card lands, a flash of its color runs through the whole room (neon, string lights, wall lights), then fades back to dark.
- The test controls in the room are one compact row at the top (best-card chips, Skip, X) on a dark fade, instead of a big title block floating over the room.

## Card Room round 5: sitting in the chair, a real man cave, the laptop (Nov 16, 2026)
- First person: you're sitting in the chair at the break table. The table and mat fill the bottom of the screen in front of you; the room is ahead. On a tall phone the side walls can't fit from a chair, so the pack shelf and the desk moved into the two back corners, angled to face you, and everything else lives on the back wall.
- Bigger room (wider, taller ceiling) with arena-style rafter banners across the top of the back wall: your team, your level and points, the current set, a retired-number banner with your name, your binder rank, your second team. They sway a little.
- The desk (back right corner): the open binder, a desk lamp, a laptop, the trades mailbox, a bobblehead in your team's colors (its head bobs, harder when you come over), a championship ring in an open ring box, a glass with ice on a leather coaster, a notepad and pen, the desk chair.
- The laptop shows BB Sports open on your closest fantasy matchup (league, week, both scores, win chance bar, your top scorer) — or live scores if you're in no league. Tap it and the camera goes to the laptop; its panel opens your matchup (switches to that league and opens Matchups) or Live scores. The desk panel also has Trades and My fantasy team buttons.
- The break table: the free pack and fanned cards on the mat, plus a sealed box, a sorting tray full of cards with dividers, top loaders, a pack of penny sleeves, a graded card in a slab on a little stand, a card in a one-touch, a can on a coaster, a game controller, a bowl of chips.
- Around the room: a helmet in your team's colors and a foam finger on top of the pack shelf, pennants above it, the TV now wall-mounted with a soundbar under it and the scoreboard above, posters over the desk, a ball bin and a plant under the jerseys, string lights under the banners.
- Removed to keep it simple: the Today letterboard station, the mini fridge and floor lamp (they were on the side walls, which you can't see from the chair).

## Card Room round 6: the pack opens in 3D on the table (Nov 16, 2026)
- From Cory's recording: the opening was still flat and boring, the cards didn't pop, the room wasn't really used.
- The pack opening is no longer a flat layer drawn over the room. The pack and the cards are now real 3D objects in the room, lit by the room's lights, casting shadows, with real thickness, glossy faces, and the room's glow catching the shiny parts. New file: room/room-opening.ts.
- What happens: the lights go down, the pack falls out of the dark into the light on the mat, bounces and kicks up dust, then rises into your hands, shimmering as it sways. Drag across the top: the strip peels back with foil sparks flying from the tear, rips off and spins away, and light pours out of the pack (tinted by the best card inside — a gold glow means something good). The cards slide up out of the pack, the empty pack drops onto the table, and the stack settles in front of you with its edges showing (white / black / gold / clear).
- Each tap turns the next card. Plain cards flip with a little sparkle. Good cards get a tell first: the room goes fully black, the card's edges glow, it shakes harder and harder and rises, sparks get pulled in toward it, the camera leans in; then it spins round two and a half times and lands with light rays behind it, a burst of colored sparks, a shockwave ring, a flash of its color through the whole room and a camera shake. Drag to tilt the card in the light — the foil moves as it turns. Tap again and it's tossed down onto the mat in a row.
- At the end the camera rises to look down at your pull laid out on the mat, with Open another / Done.
- Cleanup: the Look Lab note pill now disappears after two seconds, the lab panels use the same short lines as Cards Home, and the room fades in (with a soft "Card Room" while it loads) instead of popping in half-drawn. The box test in the room is still the older flat version.

## Cards 3.0 built for real (Nov 16, 2026)
- Cory: "go ahead and build it all … fully adapted and working with the site … load faster … cards a little more realistic … the load time and boxes".
- Real packs open in the 3D room. Every pack opening in the app (free pack, bought packs, team/player packs, Vault packs, gift packs, finishing a pack you closed early, packs inside boxes) now plays on the Card Room's table in 3D when Cards 3.0 is on: the room goes dark, your pack drops into the light, you tear it, read the edges, and each card turns with its tell. When the last card is down, the usual pack summary (best card, what it did for you, spares, Open another / My binder / Done) slides over the dimmed room. Same server calls and same saving as before, so nothing about what you get changes. New: room/pack-opening-3d.tsx.
- From Cards Home, "Rip today's pack" on the table opens the free pack straight away on that same table (it opens Packs with the free pack started).
- Boxes in 3D: the box sits on the table shrink-wrapped; swipe to split the wrap, tap to swing the lid back with light pouring out, and the packs rise out of the box into rows in front of you. Tap any pack (or "Open next pack"): it opens in 3D on the table, then you're back at the box. Gift boxes and the launch box work the same way. New: room/room-box.ts, room/box-stage-3d.tsx.
- Load time: the room is now built once and kept. It's built in small pieces across frames (no frozen screen), it starts building in the background as soon as you're on any Cards screen, and when you leave and come back (or open a pack from the store) it's the same room, ready instantly. Slower phones get fewer pixels and less smoothing so it stays smooth. It's thrown away 5 minutes after you stop using it to give the memory back. New: room/room-cache.ts.
- Cards look more real everywhere in the app (with Cards 3.0 on): Set Cards print and shine with the 3.0 designs and finishes; when you tilt a card you see its real edge in its card stock (white, black or gold) instead of a dark slab; a clear-coat glare slides across the face as it turns; the shadow under it is two layers (a tight contact shadow plus a soft one).
- Launch switch: Look Lab now has "Cards 3.0 for everyone" (site setting, off). Until Cory flips it, only his device preview sees any of this. Flipping it asks first, then every member gets the new Cards section, the Card Room, the 3D openings and the 3.0 card look at once.
- Cleanup in real screens: Cards Home no longer has the "Test the 3.0 opening" buttons (those stay in the Look Lab only).

## Cards 3.0 for everyone, on the LED stage (Nov 16, 2026, evening)
- Cory tried the room openings and decided to pivot: drop the room as the home, put the effort into the Cards 3.0 screens and the 3D opening, and "push the full update … give them every part of it now".
- Fixed: the Multiplier showed another card's back — the stack was built in reverse, so the card on top was really the last (best) card, which also gave away the hit. The first card out is the top of the stack now. Fixed the pale square behind cards (the glow textures now fade out well inside their square).
- New opening stage: no room. A black lacquer table in the dark with the mat in a pool of light, a ring of LED strip around the mat and a wall of LED bars behind. The LEDs are off when the opening starts and switch on segment by segment from the front as the pack drops; during a big card's tell they turn the card's colour and breathe faster and faster; when it lands they flash and chase; the glossy table reflects all of it. Cards are held much closer — a revealed card fills about three quarters of the screen width on any phone shape. Every real pack and box (store, free pack, Vault, gift and launch boxes) opens on it. Look Lab's "Open a pack" and "Break a box" run the same stage with test packs.
- Cards Home is the normal screen again (free pack, Moments, trades, your cards, rankings). "Rip today's pack" opens the free pack right away. The Card Room is a Look Lab switch, "Card Room (testing, only you)", off by default.
- Cards 3.0 is on for every member: the new section, the 3.0 card designs and finishes with real edges and shine, the 3D openings. Added a What's New line. To pull it back, set EVERYONE = false in cards/use-cards3.ts.

## Opening stage cleanup (Nov 16, 2026, night)
- Cory: the effect around the card "is really ugly … makes the opening look really cheap"; the pack takes too long to show up; the background should look higher quality, less pixely, more real.
- Gone: every glow plane behind the card and out of the pack (halo, light rays, shockwave ring). On iPhone those were drawn from canvas gradients, which Safari dithers with coloured noise — blown up by the glow, that was the speckled haze. Big cards now get real light instead: a coloured back light that rims the card, a light under it on the table, a short burst of colour that lights the card's face as it lands, the card's own edges glowing, and the LED stage reacting. The open pack lights up from inside with a real light. Sparks are smaller and drawn from a smooth texture. The face's glossy coat no longer throws a white glare blob.
- Faster: the pack starts falling the moment the screen opens (before the server has even opened it); the cards join when they arrive. Shorter fall, shorter rise: the pack is in your hands in about 1.4 s instead of about 2.3 s.
- Sharper, more real: renders at up to 2× pixels, full-resolution glow, a 2× sharper mat; the table is dark walnut under a lacquer coat with a front edge; the LED bars hang on a wall of dark wood slats that they light up; LED glows use the smooth textures too.

## Card screens overhaul, round 1 (Nov 16, 2026, night)
- Cory: overhaul every card screen, more user friendly and much better looking. Answers: too cluttered + looks plain/cheap; style = dark + LED stage; Packs = one big pack to rip; admin tools behind one Admin button.
- New shared look (cards/stage-ui.tsx): LedPanel (dark glossy panel with a lit LED edge in the set colour and an optional pool of light), Eyebrow, Segments (pill segmented control that glows in the set colour), Pedestal (a lit pedestal with a light pool and an LED line under a hero pack or card), StageRow (icon / title / one line / right side). Every card screen's panels now use the same glossy panel style.
- Packs: one big panel for the live set — set name and days left, Regular/Team/Player pills, NBA/NFL Offense/NFL Defense pills with prices, a big floating pack on a lit pedestal, a glowing "Open today's free pack" button, the paid button under it and one line of limits. Then Vault, Boxes, one small row for Guarantee + Set Points, two text links (How rare / Odds), a one-line "Earn free packs", top pulls and the next set. Gone: the separate set banner, the two info boxes, the big earn-packs card.
- Admin: Look Lab, Launch, the three limit switches and Settings/Boosts/Gift/Gift box all live behind one small "Admin" button (a sheet). Admin search still opens the sheets directly.
- Home: the free pack big on a lit pedestal with one glowing button; then one panel of rows (live Moments, trades waiting, rankings); then your Showcase.
- Collection: the Locker header in the new panel, round filter pills, bigger card captions; Moments: the long explainer folds into "How Moment drops work"; tab bar: LED strip along the top, the active tab lit in the set colour.

## Scoring fix (PPR + TE premium) and faster matchup opens (Nov 16, 2026)
- Bug: Big Balls was scoring every catch at 1.25. It's PPR (1 per catch) with a TE premium (+0.25 per TE catch). The nightly copy of ESPN's scoring took ESPN's main reception value, but with position-based scoring that value can be the TE number while WR/RB/QB get their own per-position value (or ESPN lists the stat twice). Now the per-position value for the slot that plays the stat wins, duplicates are merged, and the TE premium = TE value − regular value. Tests cover all three ways ESPN can send it.
- Migration 0249 sets Big Balls to rec 1 / rec_te_bonus 0.25 right away.
- Admin → Health → "Fix season scores to match ESPN": copies ESPN's scoring, compares every finished week with ESPN, re-scores the weeks that differ from the saved lineups and stats (unlocks final weeks, re-scores, locks again), checks again and lists any team still off, week by week. The nightly check runs this on its own whenever a scoring rule changes. Older seasons came from ESPN's own imported scores, so they were already right.
- Matchup screen speed: the opponent's side used to wait for the whole-league scoreboard (every team's roster scored) before it even started loading. A tiny opponent lookup now loads both sides at once. The league scoreboard is now saved for everyone: a copy under 15 s old (live week; 5 min for other weeks) is served instantly; an older copy shows at once while a fresh one builds in the background, and the page asks again 2.5 s later.

## Player Cards matter now + launch walkthrough + store packs (Nov 16, 2026, late)
- Cory: give Player Cards a purpose (cards earn BB Points like Real, bigger rarity = higher multiplier; no fixed 5-card lineup), make them visible (own tab + Home hero), upgrade the look and sounds, launch pop-up with a click-through of the changes + a second free Player Card ending on open-your-box / pick-your-players, a quicker way out of the opening + "Open next" with the price, and the store packs/boxes looked outdated.
- Card Pay: about BB/3 per NFL game and BB/12 per NBA game, × Bronze 1x / Silver 1.25x / Gold 1.5x / Emerald 2x / Sapphire 2.5x / Amethyst 3x / Diamond 4x / Eclipse 5x; big-game bonus added first; nothing under BB 30; 1,000 a day cap; admin can switch off/scale/cap. Paid as games are logged, alert at 7 AM ET. Perks: Emerald+ luckier Player packs (1.15x → 2x), Diamond/Eclipse ring + title.
- Players tab (hero card, last night's earnings, tier progress, grid with multipliers and last-game pay), Home leads with your Player Cards, Binder holds Set Cards/Moments/Rankings.
- Launch pop-up: Cards 3.0 → Your cards pay now → Bronze 1x to Eclipse 5x → Rip it on the stage → Five tabs (tap through) → gifts (box + free Player Cards). Going live unlocks the second free card for everyone, for good.
- Opening: bigger X, fixed Done + Open next · Free / price on the summary.
- Store pack/box art now the same 3.0 prints as the 3D opening; clear film.
- Migration 0250_card_pay (0249 was taken by the PPR/TE premium change).

## Spin Draft + Multiplayer Games (Nov 17, 2026)
- Spin Draft (/games/spin, NFL): 7 rounds (QB, 2 RB, 2 WR, TE, FLEX). Each round spins a random finished team-season (1999–2025); you see the roster (QB/RB/WR/TE, alphabetical, never sorted by stats) and pick one player for an open spot. 2 re-spins per drafter, plus a free one when nothing on the spin fits. Scoring = that player's real PPR season total with that team (injury years count). The reveal goes round by round with games played and the best player still available at that spot. Solo saves on the phone with a personal best.
- Multiplayer (/games/play, rooms at /games/room/<id>, table games_rooms, migration 0253, realtime): Spin Draft 1v1 or rooms up to 8 (snake order, everyone shares the round's spin, a re-spin changes only your own, a player-season taken is gone for everyone). Races: Mystery Player, Higher or Lower and Grid, same seed for everyone; the server scores each finish (verify.ts) and ranks by score, then time; a race closes after 20 minutes. Quick match (1v1), invite friends/league mates, room code + invite link, host can start a room of 3+ early, rooms start automatically when full. Anyone can pick for a drafter who has been on the clock 90 s+. Rematch makes one new room for the same people. Winners earn the same BB Points as Build-a-Player 1v1, inside the same 3-a-day cap. 1v1 record (W-L, streak, head to head; includes Build-a-Player duels) on the Multiplayer screen and on your profile.
- Engine: lib/games/spin.ts (pure, tested), lib/games/rooms.ts (race results + records, tested). Games screens reuse the existing Mystery/Higher/Grid boards through RaceContext in components/games/run.tsx.

## Playoff Leagues, step 1 (Nov 17, 2026, after midnight)
- Cory: keep fantasy alive through the NFL playoffs — a new draft from the 14 playoff teams and a head-to-head bracket. Plan approved (Claude doc "BB Sports — Playoff Leagues Plan"); BB Points yes (75 a bracket win, 500/250/150 for 1st/2nd/3rd, 150 Most points); 4–10 teams.
- Step 1 (nothing visible yet): bracket and playoff rules with tests, database update 0254 (parent league link + NFL playoff field), the live scoreboard and Sleeper stats can read the postseason as weeks 19–22, and the 15-minute job keeps the playoff field and schedule synced from Week 17.
- Step 2: "Start your Playoff League" card on a regular league's home once its season is over (commissioner), "I'm in" for everyone else (alert sent when it starts), seeding from the regular-season standings and reverse draft order when the draft starts, a draft board of only the 14 playoff teams ranked by expected games (each player shows his seed, ~games and "Wild Card bye"), the draft refuses anyone not on a live playoff team, and a "Playoffs" type in mock drafts. Hidden from members behind a switch on the card (site admin sees it now).
- Step 3: the bracket on the Playoff League's home (every round with seeds and scores, byes, the third-place game, this week's consolation games, the Most points race, the champion), the league moves to the next round each Tuesday on its own, week pickers say Wild Card / Divisional / Conference / Super Bowl, "OUT" on players whose NFL team lost, free agents and waiver claims only from teams still alive, no trades, BB Points paid once at the end with alerts, and Playoff Leagues are kept out of the regular-season weekly jobs and weekly fantasy rewards.
## Spin Draft rework from Cory's video (Nov 17, 2026)
- Draft screen fits one phone screen: compact team banner, your 7 spots as a strip (last names), position tabs (QB/RB/WR/TE with counts; a dot marks positions you still need; opens on the first position you need) and a two-column player grid. Players stay hidden (grey tiles) until the team shuffle lands. Every new spin scrolls back to the top.
- X in the draft header: "Quit this draft?" (askConfirm), erases only that draft.
- Intro screen with Start a draft (no more Play again being the only way in). A finished draft never comes back: leaving it, or reopening after the reveal, starts at the intro.
- Reveal: one round at a time on a single card with running totals and progress dots (Next / Skip), then the summary: letter grade (your total ÷ the best team your spins allowed: A+ ≥97% … F), your team in roster order with a check on best-possible picks, the best possible team (expandable), and in rooms the standings with each player's grade. Rooms skip the reveal after you've watched it once on that phone.
- "Best teams drafted" board (week / all time, one row per person, tap to see the team): games_spin_scores (0255), filled by submitSpinScore, which replays the seed + picks on the server. Your weekly rank shows after a draft.
- Step 4 (test run): replayed last season's real playoffs (every real game, score and kickoff time, Jan 10 – Feb 8, 2026) through leagues of 4 to 10 teams, hour by hour: draft, byes, OUT, rounds moving each Tuesday (holding past midnight for a late Monday game), bracket, consolation, third place, Most points and BB Points. All passed. Fixes from the review: the regular playoff tools (commissioner "rebuild bracket", auto-maintain) can no longer touch a Playoff League; the Playoffs page and the matchup screen show the Playoff League bracket; two-week rounds show the running total on the matchup screen; team codes matched the same way everywhere (e.g. WSH/WAS); "Week 19" now reads "Wild Card" everywhere.

## Dynasty draft audit + full test drafts (Nov 17, 2026)
Before Cory's startup draft. Ran complete 12-team, 19-round superflex dynasty drafts (no K/DEF, 10 bench / 3 taxi / 2 IR, traded startup picks) through the real draft engine on a simulated database, including every phone racing the same pick, 5–10% of saves failing, two starts at once, pause, cancel and restart.
- Fixed: the league could end up with two drafts at once (Start tapped again, or a manual start landing on the automatic one). Then the room couldn't find "the" draft, showed the setup screen again and picks failed. Now one draft per league is enforced (database update 0257 also removes any extra copy, keeping the running one), and Start refuses while a draft is running ("cancel it first").
- Fixed: if the step after saving a pick dropped (spotty connection), the draft froze for good on that pick: every pick and autopick got "That pick was just made". Now the next pick attempt or clock check moves the draft on, and the clock move is retried.
- Fixed: a pick saved without its roster spot could let the same player be drafted again; the draft's own picks are now checked too, and the roster save is retried.
- Fixed: kickers and defenses could be drafted (and autopicked in the last two rounds) in leagues that start neither. They're gone from the board and refused with a clear reason.
- Pause/Resume can no longer reopen a finished draft.
- Test: tests/dynasty-draft-sim.bun.ts (14 runs), run with `bun test ./tests/dynasty-draft-sim.bun.ts`.

## Draft room speed + look (Nov 17, 2026 evening, after Cory's test drafts)
- Autopick was ~5 s after the clock ran out: about 20 database trips one after another. Now the lookups run together and settings are read once per pick (simulated 2.4 s → 1.2 s on the server); the room also asks 0.15 s after zero instead of 0.3 s.
- Players slow to load at the start while pick 1's clock ran: the player lists are now built in the background when the draft starts and 10 minutes before a scheduled draft, and pick 1 gets a 10-second head start (the clock shows full until it begins).
- Player cards: the Draft button is always in the same spot (fixed right column). K/DEF filters hidden in leagues without them.
- Board redesigned: teams across the top with full names, rounds down the side, picks colored by position, empty picks just show their number, your column highlighted, traded picks show their owner. Empty picks no longer show a blank photo, a dash and "?".
- Header: "30s from Rd 9" became its own line ("Clock drops to 30s in Rd 9").
- Draft board no longer rubber-bands when dragged past its edges (overscroll-none).
- Reopening the app on your pick: the room used to wait on the refresh the phone froze when the app went to the background (~10 s of old board). Now it drops that refresh, loads fresh at once, reconnects live updates, and shows "Catching up on picks…" meanwhile.
- Draft board "Whole board" view (default): all 12 teams and every round on one screen as small position-colored squares with last names; tap a square for the pick's details; switch to "Details" for the big cells. The choice is remembered on the phone.

## Chrome look + card close-up (Nov 17, 2026 night)
- Chrome looked like Base. The finish is rebuilt as a real mirror: reflections you can see even when the card is still, a polished silver frame, a solid chrome number with a dark cut around it; the team color still tints the steel. Checked in a headless render next to Base.
- In the opening a Chrome card now lands with a light sweep across its face, two glass tings, silver sparks and a quick silver flash (still a quick reveal, no build-up).
- Pack summary: tap any card (or the Multiplier) to see it full screen: drag to tilt, flip to the back, send it.
- Finish names now match what's printed on the cards everywhere: Chrome (was Holo), Prism (Refractor), Etch (Cracked Ice), Gold (Gold Foil), Apex (Superfractor).
- Removed the blurred glow behind the top card on the summary.
- Draft room: swiping the player list no longer scrolls the whole screen (page behind the room is locked); the Details board moves one direction per swipe (sideways or up/down, never both).
- Superflex lineups (after the dynasty startup draft): the lineup rule only knew the regular FLEX, so nobody could be placed at superflex (and the auto-fill after the draft left it empty). One shared rule now: superflex takes QB/RB/WR/TE, used by the roster screen, the server, Best lineup and lineup alerts.

## After the dynasty startup draft (Nov 17, 2026 night)
- Kickers and defenses no longer show on the Players screen in leagues that don't start them, and adding/claiming one is refused with a reason.
- Players screen faster (the NFL feed refresh no longer holds the list; lookups run in parallel) and cleaner (position-colored photo rings, one fixed right column with projection and a round Add button, Rising pickups only when there are some, chips only for positions the league uses).
- Power rankings know when a league started: a mid-season startup's first week is treated like week 1 (rank on rosters and projections, never mention past results); later weeks only count games played in this league.
- Draft history "Pts for team" only counts weeks since the league started (0 right after a mid-season startup draft), not the player's whole season.
- IR now sticks: a player put on IR stays on IR in every following week until moved (new weeks copy IR from the last lineup; weeks already created are updated when you move someone on or off IR).

- Dynasty HQ upgrade (Nov 17, 2026): new Rankings tab (Now = this season's best lineup per week; Future = lineup and depth value one and two seasons out on position age curves plus picks), each team's window with a plain reason, tap a team for its age & value profile (value by year, value by age band, young core, aging players). "This week in your dynasty" card above the tabs and a Tuesday notification (Weekly recap category) with value risers/fallers, sell-window players and taxi players worth promoting. Rookie pick values now follow the league's own rookie order rule (e.g. reverse max potential points) on games since the league started, firming up as the season goes; the Rookies tab shows the projected order with owners, values and Early/Mid/Late. Trades in dynasty leagues get a "Dynasty read" (now vs later gain and share of dynasty value per side). New table dynasty_value_history (migration 0259) saves values daily for the trends.
- Power rankings rework (Nov 17, 2026): the "expected 110.8 a week" number was a rescaled index (league average forced to 100 before any games); it's now real points. Order = this season only: the whole roster's best lineup each remaining week (bench covers byes and injuries) plus a little bench upside, with record and form taking over as games are played; schedule only counts through the projected finish and much less than before. Write-ups now get roster material (best and weakest position rooms, bench stashes, recent adds and trades, this week's matchup projections, bye crunches, dynasty long-term rank as colour) and schedule talk is limited to two notes per article.
- Pickups rework (Nov 17, 2026): adding/dropping is much faster (the server checks run side by side instead of ~20 in a row, alerts send after the reply, and the screen no longer waits for every list to reload). Full roster → your roster pops up to pick who to drop (or Cancel), from Players, the player card and weekly rankings. New League wire at the top of Players (latest pickups; tap for the full list with Pickups / Drops / Everything). Every add, drop and waiver claim in a league pops up in the app for the other members; a push is optional (Notifications → Players → League pickups (push), off by default; migration 0261 adds the switch).

## Usernames on matchups, scoreboard and standings (Nov 17, 2026)
- Each team's manager now shows as @username (display name if they have no username) under the team name: matchup header (taps through to their profile), scoreboard cards and standings rows (plain text there, since the whole row is already a link). One shared hook, useLeagueManagers in components/account/manager-link.tsx, reads every manager's profile in the league once; ManagerTag renders it (link={false} inside rows that are links).
- Dynasty front and center (Nov 18, 2026): dynasty leagues get a Dynasty section at the top of the league menu (HQ, Rookie Picks, Rookie Class, My Squad, Dynasty Ranks) and a Dynasty HQ card on the league home page. Dynasty rankings write-ups rebuilt: window tags now follow the Now/Future ranks (no more "aging core" on a 12th-now/1st-later team), and each team gets two sentences from its own story (players named, rooms, age, depth, picks only when they differ), never the same story more than twice or the same opening twice.
- Team needs (Nov 18, 2026): Trades → Market → Team needs. Pick a position, weakest teams first (or strongest), each team's rank there plus its other position ranks in small colored text, your own ranks up top, and a fit line when your strength matches their need. Tap a team to open its shop.

## Projections: backups who recently started (Nov 18, 2026)
- Bug (Cory: Shedeur Sanders projected 9 while Deshaun Watson is the starter): our own line for a player is built from his recent games, so a QB who filled in for a few weeks looked like a starter. The market number (Sleeper) knows he's the backup again, but the blend kept ~40% of our number (anchor weight plus a 0.4 floor on the scale), so a backup kept 8–10 points. Now when the market is under 30% of our number (ROLE_GONE_RATIO in projection-model.ts) the market number stands on its own and the note says "Role change: projected as a backup". Normal disagreements still blend as before. Tests in tests/model-audit-fixes.test.ts.

## Daily-sport dynasty audit + parity, part 1 (Nov 18, 2026)
Audit findings (basketball, hockey, baseball and college dynasty leagues all run on the daily engine):
- Dynasty HQ ran football code: a basketball league saw football pick assets (a different table from the picks its trades and rookie draft really use), the NFL rookie class, football taxi/contracts and football values.
- Nothing in the app could start a daily rookie draft (the server function existed, no button).
- Daily rookie picks ignored the league's dynasty settings (always 2 rounds × 3 years) and always used worst-record order.
- A rookie draft wiped the season's schedule with nothing saved to History, and History already missed the final regular week and every playoff round.
- After a summer rookie draft the next season started the following Monday (no games for the whole fantasy season).
- No rookie lock between the end of the season and the rookie draft.
- Daily trade grades counted rookie picks as zero.
- Power-ranking notes pulled the football dynasty outlook for daily leagues.

Fixed in this pass:
- Daily Dynasty HQ (lib/hoops-dynasty.ts pure + tested, lib/hoops-dynasty.server.ts): stage card, rookie order under the league's rule (reverse standings, points, lottery seeded by league + class, commissioner order; max PF / toilet bowl fall back to points with a note), Teams (windows + buy/sell plans on the sport's dynasty board, sell ages per sport), Picks (value = the rookie expected at that slot, projected slots mid-season), Rookies (projected order + rookie class with who has each player), Rankings link opens dynasty rankings on the league's sport. Home card for daily dynasty leagues. My Squad hidden for daily (taxi/contracts not built yet).
- Commissioner starts the rookie draft from HQ after the playoffs (test leagues can rehearse). The season is archived to History first (archiveDailySeason: games incl. playoffs, franchises, that season's draft, trades), and the next season starts at the sport's real opening week (nextSeasonStart).
- Rookie picks follow Dynasty settings (rounds only when the league saved them; old leagues keep 2), pick years.
- Rookie lock: first-year players can't be added between the end of the playoffs and the rookie draft.
- Daily trade grades count rookie picks (dailyPickValues, same numbers as HQ).
- History for daily leagues now includes the last regular week and the playoffs.
Part 2 (Nov 19, 2026) — all four built:
- Taxi squads + contracts (0263: fantasy_rosters.taxi, player_contracts.player_id → text). setDailyTaxi follows the league's taxi rules (on/off, size, max years by experience, in-season lock, deadline week, not while in today's lineup; stashing clears his upcoming lineup spots; promoting checks the roster cap). Taxi players don't count toward the roster cap, can't be started, and lose the taxi flag when traded. My Squad tab is back for daily leagues (stash / sign sections).
- Dynasty rankings + weekly report: dailyDynastyRankings (Now = points per week, then lineup value; Future = dailyTeamOutlook over the sport's age curve + picks), dailyDynastyReport (aging core, taxi players worth promoting), sendDailyDynastyReports in the daily weekly rollover. getDynastyRankings / getDynastyReport route daily leagues to these; dynastyRankingsIfDynasty feeds power-ranking dynasty notes for daily leagues too. Rankings is the first tab in daily HQ (report card + Now/Future table + links).
- Dynasty mock drafts for basketball/hockey/baseball: Sport row in /dynasty-mock (dynasty mode). getDailyMockBoard = the sport's dynasty board, the league's lineup when you pick one of your leagues. The mock engine takes an optional slot→positions map and age bands (dynasty-mock.ts Eligibility/MockAges; multi-position players count for every slot they list). Tests in tests/dynasty-mock.test.ts.
- Expansion for daily sports (0264: expansion_protections.player_ids → text[], expansion_picks.player_id → text). expansion.server routes every read/write through a store (football tables vs daily tables). Daily expansion only after the season + playoffs and before the rookie draft; the season is archived first; new teams get picks (ensureHoopsPicks) and enter the daily rookie order by the chosen entry rule; the rookie draft can't start while an expansion is open; next season's schedule (built when the rookie draft finishes) includes them.

## Draft Night + Draft Desk (Nov 19, 2026)
- New screen /draft-night (public): the real NFL / NBA / NHL / MLB / WNBA draft from ESPN's draft feed. Stage with the pick on the clock (team, record, needs) and the three most likely players with a % each; "The pick is in" reveal when a pick lands; tabs Board (by round, tap a pick for the fantasy read), Fantasy (class in rookie-draft order, 1QB/superflex), Available, Teams.
- New screen /draft-desk (dynasty leagues, signed in): same feed through one league. Your rookie picks with the players in range, the on-the-clock pick with the chance it's a fantasy position, Rookie board (projected rookie slot + which team in the league holds it), My roster (players on rosters helped or hurt by a pick), Every pick.
- Both have their own look (color scopes .dn-night / .dn-war in styles.css) and do not follow the app theme.
- Rules are pure and tested: src/lib/pro-draft.ts (parseDraftFeed, buildPool, projectPicks, landingRead, rookieScore/rookieBoard, draft windows), tests/pro-draft.test.ts. Server: pro-draft.server.ts (lab_cache key prodraft:v1:<sport>; fresh 6 s live, 45 s in draft week, 30 min+ otherwise). No migration.
- Prompts only in draft weeks (pro-draft.ts WINDOWS): banner on Scores, card on dynasty league homes, one slide-in per draft per day when it goes live. All year: "Draft Night" tile in the Scores More sheet and "Draft Desk" in the Dynasty menu.
- Not checked against a live draft or on a phone yet; the feed shape for an in-progress draft is taken from ESPN's finished and scheduled drafts.

## Scouting (Nov 19, 2026)
- New screen /scouting (Mock, Board and Class tabs public; My team for dynasty leagues), in the Draft Desk look. Linked from the Dynasty menu, the Draft Desk and Draft Night.
- Monthly BB mock (pure scouting.ts buildMock, tested in tests/scouting.test.ts): order = today's standings worst first; each team takes the best player left, leaning toward what its roster lacks by dynasty value rank (football; other sports are best player available). No random numbers. NFL 3 rounds, NBA 2, NHL 1, MLB 1. One edition per sport per month in lab_cache (bbmock:v1:<sport>:<YYYY-MM>), built on first view or by the nightly job, never changed after. Shows movers vs last month and the fantasy read (same landingRead as Draft Night) on every pick.
- Class rating (rateClass): compares with the last four classes, on scouting grades when both sides have them, else (football) on fantasy draft capital: how early the top twelve QB/RB/WR/TE go, this class from the mock vs past classes from the real draft. No rating is shown when neither is available.
- My team (tankRead, rosterNeeds): verdict + 0–100 "how much a worse finish helps" from the class tier, now/future rank and whether the team still holds its own first; rookie picks with the players in range; thin positions; own players touched by mock picks.
- Prospect details: migration 0265 adds draft_prospects.info (college athlete id, scouting grade, size, photo), filled by the same board import. College season/career lines load from the college player page when the athlete id is known. PFF college data is not used: its rows have no id that links to draft prospects, and players are never matched by name.
- Nightly cleanup gets a last step "scouting": refresh one sport's imported board a night when it's over six days old (never an admin-pasted board), then make sure this month's editions exist.
- Not run against real data yet: the import's extra fields are read defensively and may come back empty for some sports.

## BB Mock Draft for everyone (Nov 19, 2026)
- New public screen /mock-draft-monthly (Draft Night look): the same monthly edition as Scouting, shown for every fan. Tabs Mock (value tag per pick: Steal / Value / Fair / Reach against the board), Teams (a grade and one-line summary for each team's haul), Board, Class. Linked from the Scores More sheet ("BB Mock Draft") and Draft Night.
- /scouting stays the dynasty view (fantasy reads first, My team tab). Both routes render components/draft-night/scouting-screen.tsx with mode "public" or "dynasty".
- Mock now also uses the draft feed's listed team needs (every position) when the feed has them for the class, and a team doesn't draft the same need twice. Pure additions in scouting.ts: pickValue, teamHauls (tested).

## Home card, My Team bench, slot labels (Nov 19, 2026)
- Home matchup card: columns are minmax(0,1fr) and long team names wrap to two lines, so the opponent's score and projection stay on the card.
- My Team: Bench and IR are CompactGroup (components/league/my-team/lineup-row.tsx): closed = two-across tiles (position, name, team, injury tag, points or projection; still tappable to move), "Details" opens the full rows. Remembered per device (bb-myteam-bench-open / bb-myteam-ir-open). Starters keep the full rows.
- Slot tags use short labels (SF, OP, W/R, W/T) on My Team and the matchup screen; "SUPERFLEX" spilled out of the tag.

## My Team: whole roster on one screen (Nov 19, 2026)
- "Whole roster" button on the Starters header opens FullRoster (my-team/lineup-row.tsx): a full-screen layer over the top bar, sport tabs and bottom nav. Starters are slim rows, bench and IR are tiles two across; rows stretch or tighten to fill the phone (flex-grow weights + grid-auto-rows minmax), and only a very deep roster scrolls. Players stay tappable (the move sheet opens above it, layer is z-45) and Save shows in its header when the lineup changed.

## Dynasty rank badge (Nov 19, 2026)
- DynastyRankChip (components/dynasty/dynasty-rank-chip.tsx): crown + dynasty rank, dynasty leagues only. On My Team rows and the whole-roster view (crown + number) and at the top of the player card ("DR 12 · WR4"). Data: getLeagueDynastyRanks (dynasty.functions) = the same board as the league's Dynasty Ranks page, one cached read per league (leagueDynastyRanksQuery, 30 min).
- Default team names (Nov 19, 2026): migration 0266. Claimed teams still named "Team 7" etc. become "Cory's Team" (the manager's display name, else username); names anyone typed stay as they are. From now on a team gets its manager's name the moment it's claimed or assigned, and a default-named team that changes hands takes the new manager's name.
- Commissioner lineups (Nov 19, 2026): Commissioner → Lineups (first tab). One button sets the best lineup for every team nobody has set this week (locked players and IR stay put; it doesn't count as the manager setting it), and every team has Best lineup + Edit lineup (opens that team's My Team in commissioner edit mode). Shows who set each lineup, projected vs best and starters who are out or on bye. Needs migration 0267 for the "who set it" part.
- Smarter lineups after a draft (Nov 19, 2026): when a draft finishes, every team now gets its best possible lineup for that week (best players start, superflex gets the second QB, out/bye players sit, players drafted after their game started stay on the bench). It used to drop players in roughly draft order and only fill empty spots. Leagues already drafted can use Commissioner → Lineups → Set best lineup.

## Home and league Scores cleanup (Nov 19, 2026, from Cory's screen recording)
- Home order: the matchup card is first. My Day sits under it; the Playoff League promo moved below the standings.
- Home standings: top three plus the teams around you (with a "···" where rows are skipped), "All N teams" opens the rest in place, "Full standings" still links out. Leagues of 7 or fewer and roto leagues show everyone.
- League pulse no longer repeats "starters still to play" (the matchup card says it). "Player rankings" header lost its helper text so the title isn't cut to "PL…". My team bar's link says "Set lineup".
- Win chance bar: "Win chance" stays on one line; team labels share the remaining width.
- League Scores: team names instead of abbreviations in the standings list, win bar and margin notes ("6", "WRU", "K9" were unreadable). Leaders lists are hidden until someone has scored, and your matchup labels them "Your leaders" / "Their leaders" side by side.

## Trade builder makeover, player game sheet, player card (Nov 20, 2026)
- Trade builder (components/trade/offer-builder.tsx TradeWorkspace): DealStrip on top (what each side gives, removable chips), a two-button switch so the phone shows one roster at a time, RosterSelector with no inner scroll box (the page scrolls), a Players / Draft picks switch, first 10 by value then "Show all", and players are added only with the round + button (a swipe over a row can't change the deal). A sticky bar at the bottom shows the counts and the one-line grade and opens the review sheet: verdict, send box (note + Send offer), deal read, takeaways, how the grade works.
- Player game sheet (components/league/player-game-panel.tsx): both taps on a lineup row (points and the score chip) open the same fuller view: score/clock box that links to the live game feed (/live/<ESPN event id>), points / on-pace / pre-game projection, over-under line, league scoring breakdown, full stat line, matchup grade. PlayerRow and PlayerDetail.live carry gameId (nfl_games.external_id via TeamGameState).
- Player card: the score line under the name opens the live game feed. New LeagueLens block: dynasty leagues get Age, Experience, average, last 3 and the age note from SELL_AGE; other leagues get average, last 3, ADP, games. Both add how he was drafted. PPR rank hides past 400.
- Remaining schedule bug: a week with no projection in the feed was shown as BYE (Anthony Richardson showed four byes). Byes now come only from the stored schedule (nfl_games); a week with neither a projection nor a known game is left out.

## League rookie mock + projected pick slots (Nov 20, 2026)
- Scouting (dynasty) has a first tab "Rookie mock": every next-class pick in the league in order, who holds it (yours highlighted, traded picks marked), and the rookie this month's mock puts there with his landing grade; tap a pick for the reasons. Also a "Rookie Mock" entry in the Dynasty menu (/scouting?league=…&tab=rookie-mock). Data: scouting.server leagueRookieMock (draftLeagueContext picks + this month's edition in the league's 1QB/superflex order).
- PickSlotChip (components/dynasty/pick-slot-chip.tsx): small "~1.04" on next-class picks in the trade builder (pick tiles and the deal strip); "~" means projected from standings, no "~" once the league's order is set. Tap for a sheet with who goes there, the order rule, the original team's record and a link to the whole rookie mock. Later classes have no slot and show nothing.

## Rookie mock fixes (Nov 20, 2026, after Cory's review)
- Root cause of the bad order: the board import read the feed's "rank" attribute, which is the rank at the player's POSITION, so every position's No. 1 sat on top of the board. It now reads the overall rank (real-mock.server overallRank, tested). Boards are re-imported before a mock is built (source marker "espn-v2"; pasted boards untouched) and mock editions moved to bbmock:v2 so nothing built from the old boards is shown.
- Rookie order (pro-draft rookieScore): before the draft the board rank leads (70% board, 30% mocked slot), a back/receiver/tight end ranked top five in the class gets a lift so he goes ahead of quarterbacks even in superflex, superflex QB weight is 1.05 (was 1.2), and a mocked landing spot moves the score less than a real one. In the mock itself, need can no longer push a top-three non-QB down.
- Pick notes (scouting.ts rookieMockNotes, tested): board rank and position rank, the gap to the next player at his position, where the mock lands him with the landing line, why the pick sits where it does (record, traded from), and who is next if he's gone. No two picks open the same way.
- Rounds past the end of the mock are filled from the board in order instead of "No player attached".

## Rookie mock: light roster need (Nov 20, 2026)
- The league rookie mock is now drafted pick by pick (scouting.ts simulateRookieDraft, tested). Talent decides; a team's thin positions (rosterNeeds, football) add 10% only among the best few players left that are within 12% of the top one. The clear best player always goes (1.01 is never a need pick). When need tips a pick, the note says who was passed and why.

## Games upgrade, push 1: Versus, ladder, card-table look (Nov 20, 2026)
Plan: Claude doc "BB Sports — Games Upgrade Plan". This push covers build steps 1, 2 and 4.
- Look: `.games-arcade` in styles.css is now a card table (dark felt, gold accent `--ga` for every game, each game keeps its own second colour `--gb`). New classes: g-felt, g-label, g-btn-xl, g-round-btn, g-table-card, g-versus-card, g-tier, g-medal, g-vs (match intro), g-result-win/loss.
- Versus (/games/play): one screen for every 1v1 (Mystery, Higher or Lower, Grid, Build-a-Player, Spin Draft). Ladder card, invites, "Your matches" (rooms and duels together, what needs you first), game cards, Play now, Challenge, Get a code, one code box (room codes, then duel codes). /games/duel redirects there.
- Play now always starts (races): join a waiting lobby, else play a posted run (ghost match, labelled), else wait 20 s and start alone; the finished run stays open 24 h for the next Play now or anyone with the link ("beat my score"). All in games_rooms.config (solo / ghost / joinedAt / ranked), no schema change.
- Ladder (0269 games_ladder; pure games/ladder.ts tested; games-ladder.server.ts): rating per player, tiers Bronze to Eclipse, Eastern-month seasons with a halfway pull-back and a once-only tier payout (5 matches needed). Play now matches are ranked from Level 3 (was Level 10); ghost matches count at half weight; friend challenges and code games are friendly.
- Pay: a 1v1 win pays 20 (was 15) for the first 5 a day (was 3), at most 2 a day against the same person.
- Not built yet: best-of-3 short rounds and live opponent progress, the other dailies as 1v1, new games, quests, Knockout Night, the daily trivia show.

## Trivia night (Nov 20, 2026)
Plan: "Daily trivia show" section of the Claude doc "BB Sports — Games Upgrade Plan".
- A live show every night at 8:00 PM Eastern (/games/trivia): 10 multiple-choice questions, 10 seconds each, out on the first miss. Finishers split a fixed 10,000 BB Points pool and also get 1,000 for the ten right answers; anyone knocked out keeps 100 a question. Free, outside the 600-a-day cap.
- The show runs off the clock (trivia-show.ts phaseAt), so nothing has to advance it. Phones poll getTriviaState; a question's text goes out when its round starts and its answer only after the 10 seconds.
- Questions: written by Claude (Sonnet), re-checked by a second pass (Haiku), under the Big Baller monthly cap. Tonight's set is drafted from 6 AM, tomorrow's from 9 PM (refresh-reminders job). The admin gets a notice and checks them at Admin → App health → Trivia (/admin/trivia): edit, swap in a spare, approve, rewrite. An unapproved set still runs (Cory's call).
- After a show the admin can throw out a wrong question; everyone it knocked out is paid as a finisher.
- The 7:50 PM lobby push and payouts run from the every-minute draft-clock job (quick reads only).
- Needs migration 0270 (trivia_shows, trivia_entries) and the ANTHROPIC_API_KEY secret. Without the key no set is written and the screen says "No show tonight" unless questions are typed in by hand.
- Terms updated (trivia and ladder payouts), dated November 20, 2026.

## Games upgrade, push 2: live head-to-head (Nov 20, 2026)
- Live 1v1 races are now a best-of-three of short rounds (90 seconds; Chain 2 minutes, Grid 3). One room per round, linked by rematch_id; the next board is dealt by the server and both phones move to it after the round result. Tied rounds are replayed, five rounds at most. Points and the ladder are settled once, when the series ends. A run played alone or against a posted run is still one round.
- Career Path, Chain, Stat Match and Blind Rank can now be played 1v1 (they join Mystery Player, Higher or Lower and Grid).
- During a round you see the other player's move count and when they finish (a realtime broadcast between the two phones; nothing about what they played is sent).
- Rematches are friendly (not ranked).

## Stat Showdown (Nov 20, 2026)
- New 1v1 game on Versus, every sport. Each player is dealt five real player-season cards. The caller lays one face down and names a stat; the other player sees only the stat and answers with a card; the higher number takes the round and both cards are spent. First to three rounds, five at most, each stat once a match. Callers alternate.
- Can be played live or a move at a time (push on your move; after 12 hours either player can play the waiting move). Play now pairs you with the next player and is ranked from Level 3.
- Needs migration 0271 (lets games_rooms hold kind "showdown"). Until it runs, starting a Showdown shows an error; nothing else is affected.

## Scouting mock came up empty (Nov 20, 2026)
- Cory's screenshots: Scouting → Mock said "No mock yet" and the league Rookie Mock had no players, for the 2027 NFL class. ESPN's board is fine (50 prospects, Jeremiah Smith overall No. 1, checked by hand). The server log wasn't visible from here, so the exact failure isn't confirmed.
- Hardened the path: the board save now writes over the old rows and trims the tail (it used to delete the whole board first, so a failed or doubled save left it empty); each prospect read is retried once; the optional extras in the build (past classes, team rosters, listed needs) are time-boxed and can no longer stop a mock; a missing `needs` list on a cached draft payload is tolerated.
- When there is still no mock, the reason is recorded (scouting.server mockWhyNot) and shown under the message to the site admin only.

## Dynasty 5-Year Outlook (Nov 20, 2026)
- Dynasty HQ → Outlook tab (football dynasty leagues; also League menu → Dynasty → 5-Year Outlook). For any team: projected league rank this season and the next five, with a best-case/worst-case band, peak year, top-third seasons and lasting weak points.
- Tap a season for the detail: tier, strength vs league average, each position room's league rank, what changed from the year before (who falls off, who climbs, picks arriving), a "What to do" call, and the projected lineup.
- "Who carries you, and when": a grid of the team's top assets with their projected value each season.
- How it's worked out: every player's dynasty value moves along his position's age curve; picks become players the year their class arrives and take the weakest non-QB starting spot they beat; the best lineup is rebuilt every season for all teams and ranked. Best case = young players and picks hit; worst case = veterans fall faster and picks miss.
- Limits said on the screen: no trades, injuries or undrafted future rookies; seasons three and later are labelled a rough guide. Year one's rank is by roster value, so it can differ a little from the Rankings tab's Now rank (that one uses this season's projected points).

## Rookie draft screens: app theme, more per-pick detail (Nov 20, 2026)
- Cory: "get rid of that ugly green color change filter on the rookie draft thing". Scouting (dynasty) and Draft Desk no longer use the felt/brass colour scope (.dn-war); they use DraftScene scene="app", which is the app's normal theme. The public BB Mock Draft and Draft Night keep their midnight scene.
- Rookie Mock rows now show the player's photo, position rank and school, where the month's mock sends him in the real draft, and a "Fills a need" tag. Opened, a pick shows board rank, position rank, NFL mock pick, size, the landing-spot read, that fantasy team's thin positions, the original team's record, and the pick notes.

## Scouting mock still empty: resumable import + admin "Build the mock now" (Nov 20, 2026)
- Still couldn't see the server error, so this push makes the failure visible and the import harder to break. ESPN's 2027 list was re-checked by hand: 50 prospects, readable.
- Board import (real-mock.server importFromEspn) now reads prospects six at a time and saves what it has read in lab_cache (`prospect-import:v1:<sport>:<year>`); a run that gets refused or cut short is continued by the next one. The board is saved once 90% of the listed prospects are in.
- buildEdition imports the board itself when the saved board has fewer than 20 players (it used to rely on a twice-a-day attempt).
- The reason a mock didn't build is saved (lab_cache `bbmock:why:<sport>`), so any server instance can show it. Site admin sees it in an "Admin only" box on both the Mock tab and the Rookie Mock tab, with a "Build the mock now" button that runs the build and prints what happened.

## Players: search any player and see who has him (Nov 20, 2026)
- Cory: a league mate spent a minute hunting through rosters to find who has a player; the search only covered available players unless you changed a filter first.
- Typing two or more letters in the Players search now searches every player, rostered or not, whatever the filter says. Each result shows a tag: the fantasy team that has him ("On your team" for yours), "Free agent" or "On waivers". Rostered players get a button that opens that team's roster. The box has a clear button.

## Scouting mock: cause found, board order shipped with the app (Nov 20, 2026)
- The admin box read: "the prospect list didn't load". The server can't read the provider's 2027 NFL prospect list (the same address loads from outside), so the saved board, still in the old position-rank order, could never be re-imported and no mock was built.
- Fix: src/lib/prospect-seed.ts holds the provider's overall board order for the 2027 NFL class as 50 prospect ids (the list comes back in overall order; checked by hand at ranks 1-7, 9-16, 30, 40, 50). When the import fails, buildEdition re-orders the saved board from that list (real-mock.server reorderFromSeed: ids only, names/schools/details untouched) and builds the mock.
- Still open: why the server is refused on that feed, and whether other screens that read the same service (UFC, college leaders, postseason, event sports) are affected. The board won't refresh on its own until the server can read the feed again; the seeded order has to be updated by hand until then.

## Rookie mock: player grades and landing reads (Nov 20, 2026)
- Cory: "why is Jeremiah Smith a C". The badge on each pick was the LANDING-SPOT grade, shown with no label, so it read as a grade of the player. Each pick now shows a prospect grade (A+ to D): the player as a rookie-draft asset from board rank, projected slot and position, against the best in the class. The landing grade is still there but always labelled "Landing A/B/C/D" (in the opened pick, on the Mock tab and on My team).
- Cory: the read said Detroit "has no reliable back". Cause: the read of every team's current players asked for 3,000 rows and the database returns at most 1,000, so whole position groups were missing. teamRosters now reads only players with a dynasty value, by id, in pages of 300. A team with no players read gets "No read yet" instead of a made-up depth chart, and a mock is not written at all unless at least 80% of teams' players loaded.
- Editions move to bbmock:v3 so this month's mock is rebuilt with correct reads (the v2 copy was written with the cut-off rosters).

## Mock: team needs and receivers landing in full rooms (Nov 20, 2026)
- Cory: the mock had Green Bay taking a receiver in round 1, and the rookie order still treated that receiver as a first-round rookie pick. Two causes. (1) The saved mock was built while team rosters were being cut off at 1,000 rows, so most teams looked empty. (2) The need math was too soft: a full room only cut interest by a quarter, and receivers were counted only if ranked top 40, so four WR30–55 types read as "needs a receiver".
- teamNeeds now scores the receiver ROOM (top-60 receivers, weighted by rank). A full room cuts interest to 0.35. Top quarterbacks, backs and tight ends cut harder too (0.15 / 0.4 / 0.35).
- landingRead for receivers: three top-36 receivers or four top-60 receivers is "Deep room", grade D, names the players ahead, and a good quarterback no longer lifts it.
- rookieScore: a mocked landing now moves the score at 80% strength (was 40%), and C/D landings cost more (0.88 / 0.72). A receiver mocked into a full room falls about a round in rookie order.
- Editions move to bbmock:v4 so this month's mock is rebuilt.

## Mock: team needs rebuilt around what teams just drafted (Nov 20, 2026)
- Cory: the mock gave Las Vegas a first-round quarterback a year after it took one first overall. Cause: needs only looked at dynasty value rank, and a rookie quarterback ranks low after one season, so the team read as "no quarterback".
- recentPicks (scouting.server) reads the last two finished drafts from the draft feed and keeps each team's round 1–2 picks (lab_cache recentpicks:v1). teamNeeds takes them: a round-1 quarterback last year cuts quarterback interest to almost nothing (two years ago: very low); other positions fade by round and by year. This covers every position family (line, edge, corner, safety too) via posGroup, where before only QB/RB/WR/TE had any need logic.
- Age now counts: a top quarterback aged 36+ leaves the door open for a successor; a lead back aged 29+ reads a tier weaker. teamRosters carries age.
- The pick's reason names the earlier pick when that is why a player was passed ("Passes on X: Y went in round 1 last year").
- A football mock is not written unless the last two drafts loaded (editions are permanent). Editions move to bbmock:v5.
- Injuries faster and clearer (Nov 20, 2026): a clear headline ("ruled out", "placed on IR", "listed doubtful", "will play") about one player now sets his status within about a minute instead of waiting for ESPN's official report (which then takes over once it's newer). Managers get an immediate push when a player on their team is ruled out, put on IR, doubtful or suspended (questionable only if he's starting; a good-news push when he's cleared), saying whether he's in their lineup and which league, tapping straight to that lineup or his injury details. Tags are clearer: OUT/IR solid red, Doubtful orange, Questionable yellow. The Status page shows the same news statuses and refreshes every 90 seconds. News is checked every minute all week (migration 0273).
- Status upgrade (Nov 20, 2026): every injury now gets "The read" (a plain 2–3 sentence summary: what it is, how long, what to expect), an Expected timeline (team date first, then our own past cases, then typical sports-medicine ranges by severity, always saying which), a progress bar from the day he got hurt to the return window, and "In plain words" for the doctor terms in the report. League home shows "Your injury report" for your rostered players.

## Top bar fits with the Big Baller orb on (Nov 20, 2026)
- Cory: turning Big Baller on added the orb to the top bar and pushed his picture off the right edge on a phone. When the orb is showing (useBallerOn), the bar tightens on phones only: 32px buttons (36px before), smaller gaps, slightly smaller "BB Sports", the points chip drops the streak (still on the BB Points screen), and the online count hides under 390px wide. Nothing changes on tablets/computers or when Big Baller is off.
- Points chip: balances of a million or more now read "10M" / "1.2M" (it was showing "10019k").

## Big Baller screen: keyboard no longer breaks the layout (Nov 20, 2026)
- Cory's screenshot: with the keyboard open on iPhone the header slid up under the status bar and a blank band sat between the ask box and the keyboard. Cause: the screen was sized 100dvh, which does not shrink for the iPhone keyboard; the browser slides the page up instead.
- New `useKeyboardFrame` (src/lib/keyboard-frame.ts) reports the visible area. The Big Baller shell is now position: fixed and sized to it, so it fills exactly the space above the keyboard; the page scroll is reset if iOS moves it; the ask box drops its home-bar padding while the keyboard is up; the thread jumps to the newest message when the keyboard opens.
- NOT yet checked on a real phone by Claude. Use the same hook for any other full-screen screen with a text box pinned to the bottom.

## Big Baller: the admin page says why a question failed (Nov 20, 2026)
- Cory got "Big Baller couldn't answer that. Try again." right after adding the key, with no way to tell why (the reason was only in server logs). Every failed model call now saves its status and the service's own reason (never the key or the question) to lab_cache `baller:lastfailure`; /admin/baller shows it for a day with a plain "what to do" line (explainFailure in baller.ts: no credits, bad key, rate limit, model not found, service busy).

## Big Baller screen: new look (Nov 20, 2026)
- Cory asked for a higher-end Big Baller and for the keyboard glitch to be gone for good. Look: one dark stage lit by a soft gold glow from the top (.baller-stage), a glass header with a gold hairline and gold-lettered name, a larger orb with rays on the opening screen, suggested questions as "Try asking" cards, and ONE ask bar (.baller-field): the text field on top, Quick/Deep (with how many are left today) and the tag/send buttons underneath, in a single rounded panel that glows gold when focused.
- Answers: gold kicker with a rule, confidence as a three-bar meter (was a green pill), numbered reasons in gold (were bullets), each player's projection gets a small bar against the best one, rounder buttons. User messages are neutral grey bubbles (were tinted with the league color), so gold stays the only accent on the screen.
- Keyboard: the ask field text is 16px. Under 16px an iPhone zooms the page when the field is focused, which was part of the glitch. With the keyboard up on the opening screen the orb and greeting shrink and only two suggestions show, so everything fits above the keys. This sits on top of the useKeyboardFrame pinning from earlier today.
- NOT viewed on a phone by Claude.

## Big Baller: answers were vanishing after the model replied (Nov 20, 2026)
- Cory's recording: ask, "Thinking…" for a few seconds, then straight back to the opening screen with no answer and no error. The model HAD answered (and been paid for). Cause: the question row and the answer row were saved in one insert with different columns; the database client fills columns missing from one row with empty values instead of the defaults, and tokens_in / tokens_out / cost_micros are required, so the whole save was refused. The code ignored the save error and returned an empty list.
- Fix: both rows carry the same columns. If saving ever fails again the answer is still shown (not kept in past chats) and the reason goes to the admin page's "Last question failed" box. The screen also shows an error and gives the question back if a reply ever arrives with no answer in it.
- First real answers only became possible once credits were added, which is why this was never seen before.

## Big Baller works out the league himself (Nov 20, 2026)
- Cory didn't want to switch leagues before asking. Big Baller now picks the league from the question (pickLeague in baller.ts, run in askBaller when `auto` is on, which is the default): the league or team named, a player who is on your team in that league, the format word (dynasty / knockout / redraft), then the sport. With nothing to go on it stays on the league you came from or last asked about.
- The big league dropdown is now a small chip that reads "Any league: I'll work out which one you mean"; choosing a league there locks him to it ("Only ..."). Each answer says which team it is for ("For Touchin Jeantyals · Big Balls") when you have more than one league. A question about a different league starts a new chat, since earlier answers were about another team.
- Limits: the player signal only knows football rosters; other sports rely on the league/team name, format and sport words. Player names are used ONLY to choose the league; players are still matched by id.

## Big Baller: smarter on broad questions, and clearer when he fails (Nov 20, 2026)
- Cory wants to ask something broad ("trade or hold Justin Jefferson in dynasty?") and get a specific read with timing. What he can now see:
  * player_report lists the last four games one by one (targets and share of the team's targets, catches, yards, carries, air yards, snap share, points), so "heavy usage, quiet box score" is visible. Before he only had three-week averages.
  * New lookup dynasty_outlook: dynasty trade value and position rank, age, value 7 and 30 days ago (dynasty_value_history), where the age curve puts the value in 1–3 seasons (valueAt), plus the asker's own team (contending or rebuilding, rank now and later, first-round picks).
  * The league's format (dynasty / keeper / redraft / knockout) is in his context; it wasn't before, so he couldn't tell a dynasty league from a redraft one.
  * The instructions now spell out how to answer broad buy/sell/hold questions: usage against production, last game then last few, value direction, age, the asker's team, and a timing call with what would change it. Only numbers from the reports.
- dynastyValueMap read was cut off at 1,000 players (same database cap as the mock rosters); it now reads in pages. This affected every dynasty screen, not just Big Baller.
- Failures: a timed-out call was being reported as the vague "couldn't answer that" (the cut-off error isn't a normal Error on this server). It now says it took too long. Timeouts and internal errors are saved for the admin page, and the site admin sees the reason inside the error message itself.
- Dynasty trade verdict fix (Nov 20, 2026): the main trade verdict, Value Grades and trade calculator in dynasty leagues now price players on long-term dynasty value (superflex-aware), the same scale as draft picks. Before, players were priced on this-season value while picks were priced long-term, so picks looked far too valuable (two 1sts showed 77% vs Jordan Love).

## The Lab, rebuilt (Nov 21, 2026)
Cory: "the data is decent but the layout is kinda ugly and it's hard to find specific data… the whole thing needs a visual rework… Big Baller could be housed there." His picks: Big Baller as the Lab's front door, tools organized by decision, a full player page, and the "pro data desk" look.
- Look: components/lab/desk.tsx (DeskHead, Desk, DeskTable, Spark, Delta, Stat/StatStrip, PosTag, RangeBar, Num) + `.desk-*` in styles.css. Flat background, hairline panels, mono uppercase labels, tabular right-aligned numbers; --lab marks selected/leading, green/red only good/bad. The teal glow and lifted cards are gone. Shared parts (PageTitle, Card, Verdict, BigStat, Chip, Empty, ShareFrame title) were restyled, so all 26 tools pick up the look without per-tool edits.
- Organization: lab-workspaces.ts now has six sections by decision: This week (start-sit, rankings, range, boom-bust), Pickups (waivers, risers, handcuffs, defenses, kickers, over-under), Trades (trade, trade-targets, td-luck, qb-splits), Long term (ros, breakouts, playoffs, sos, byes), Matchups (totals, points-allowed, weather), Stats (leaders, trends, graphs, compare). No tool sits outside a section. Tool URLs unchanged.
- Frame: bottom tabs Home · Week · Pickups · Trades · Find. A section's tab stays lit on every tool in it. The old "Tools" sheet is gone: Find (/lab/search) lists every tool by section when empty, plus My leagues and Friend polls. The section header on tool screens is a scrolling switch of that section's tools plus two live facts.
- Home (/lab): Big Baller ask bar (sends with /baller?q=…&go=1; hidden when he's switched off), a Find field, Your week (best lineup, lineup gain, top pickup, to-dos), then one desk table per section: projection moves, pickups by usage jump, buy/sell calls, rest-of-season movers, team totals, target leaders with sparklines; and "Most looked at". Rows open the player page.
- Player page (/lab/player/$id): header with value grade, actions (Ask Big Baller, Trade, Compare, the pop-up Card), this week (projection, range bar, season average, projection notes), usage trend sparks (share, snaps, points), full game log (targets with share, catches-yards, carries with share, rush yards, snaps, red-zone touches, points, vs projection), consistency, touchdown luck, next five games with matchup ranks, rest-of-season value, dynasty value with 7/30-day moves, 60-day sparkline and the age curve for 1–3 years, headlines, and links into the deeper tools. New server fn getLabPlayerLong (dynasty_values, dynasty_value_history, playerNews). In the Lab, any football player tap goes here (PlayerSheetProvider `route`); useOpenPlayerCard still opens the pop-up card.
- Big Baller: /baller takes go=1 to send q on arrival. "Ask the Lab" redirects to him while he's on (it still answers when he's off). Find's questions go to him too.
- NOT viewed on a phone by Claude.

## Lab load speed (Nov 21, 2026)
- Cory: "it is back to taking forever to load". Main cause: every pool request ran refreshWeeklyPoints (app projections for three weeks, paging all projection rows, and a season of past stats) unless the same short-lived server copy had done it in the last 45 s, and the app runs on many short-lived copies, so most Lab opens paid for the whole rebuild before anything showed.
- buildPool now saves that refresh in lab_cache (`weekly:<pool key>`): under 45 s old it's served as-is, up to 30 min old it's served instantly while a new one builds. Past weeks' stats (`weekly-history`) stay fresh 10 min and usable for 7 days (they only change with stat corrections); before, they expired after a minute and were re-paged.
- durable() (lab-cache.server) reads the cache row and the PFF source time in parallel (they were back to back on every check).
- Lab home runs the prediction engine when the phone is idle after the first paint (the buy/sell table fills in a moment later). The section header's facts are memoized (they were recomputed on every render of every tool).

## Next week's QB projections (Nov 21, 2026)
- Cory, looking at next week on My Team: Anthony Richardson (named the Colts' starter Nov 20 after Daniel Jones was released) at 4.9, and Shedeur Sanders at 9.7 though Deshaun Watson is Cleveland's named starter.
- Cause: next week had no model projections (only the current week is rebuilt) and Sleeper hasn't posted next week yet, so My Team used the rough recent-form fallback: Sanders' one big start carried him; Richardson's one mop-up appearance plus the baseline gave 4.9. Next week's Sleeper numbers were also pulled once and never refreshed.
- Fixes:
  * pickQbStarter (lib/qb-starter.ts, tested): each team's starting QB = the market (a healthy QB Sleeper projects ≥ 8), else ESPN's depth chart (qbDepthOrder in projection.server, saved 3 h as `qb-depth:v1`; skips players no longer on the team or unlikely to play), else season projection. Used in gatherWeekInputs for QB depth ranks; the named starter gets full playing time even if he hasn't played lately.
  * newStarterPrior: a starter with no weekly number, or one priced as a backup, starts from the larger of his own number and 85% of a typical starter's, and never anchors to the market.
  * Scheduled projection rebuilds (and the admin Rebuild button) now also build next week. refresh-reminders now also re-pulls next week's Sleeper numbers every run.
  * selectWeeklyProjection takes appKnown: a model row of ~0 (a backup QB) is kept instead of swapping in recent form. Lab and My Team both pass it, so they still match.
- Sources of truth lag: ESPN's Colts depth chart still listed Jones first on Nov 21; he's skipped because he's no longer on the team in our player table. If the player sync hasn't caught a release yet, the depth chart can still be wrong for a day.

## Smarter back and section switching (Nov 21, 2026)
Cory: back "just takes you to the immediate last page", and he wants to flip between sections (Trades in Fantasy ↔ stats in Scores) without losing his screen. Built all of the plan he approved.
- lib/nav-history.ts rewritten (tests in nav-history.test.ts). `sectionOf(path)` sorts every screen into fantasy / scores / cards / games / lab / status / stubs / predict, or none for global screens (Big Baller, Points, Shop, profile, chat, settings…).
- Back (smartBack: edge swipe, AppTopBar backTo, BackButton, existing callers) goes up inside the section: skips other sections' screens, repeats of the same kind of page, and tab/filter changes. Trail empty → section home. From a section home or a global screen → the previous different screen of any kind.
- Section memory: every visited screen is remembered (URL incl. tab/filter + its scroll key). The section bar (WorldToggle), the league bottom tabs and the Lab tabs use useSpotJump (components/spot-link.tsx): coming from elsewhere re-opens your last screen there; tapping the one you're in goes to its home; tapping it again on its home scrolls to the top. Scroll comes back because the new history entry reuses the old scroll key (router.tsx getScrollRestorationKey → scrollKeyOf). Memory is kept in sessionStorage and cleared after 4 hours away. Draft rooms (/draft, /mock-room, /live-draft) are never remembered.
- Swipe-back closes an open sheet/pop-up first (sends Escape to an open dialog).
- Back arrows that were fixed links now follow the same rules (AppTopBar backTo, real-mock, open-leagues, brackets, wrapped, Lab player page).
- Trades: an unsent offer is saved per league on the device (`bb-trade-draft:<league>`), cleared on send/reset.
- Known limits: choices held only in a screen's memory (not in the URL) reset when you come back; the phone/browser's own back button still walks raw history; NOT tried on a phone by Claude.

## Game-day audit: live fantasy scoring (Nov 22, 2026, first league with live games)
What was checked: the live jobs, how screens pull and re-check, refresh and loading visuals.
- How it works: game state (nfl_games: kickoff, clock, final) is written by the refresh-live job (about once a minute around games; its schedule lives in Lovable, not in this repo). Fantasy points come from ESPN box scores pulled ON DEMAND when a live screen is opened or re-checks (syncLiveFantasyStats, capped wait), so points don't wait for the job.
- Found and fixed:
  1. Single point of failure: a game only counted as live while the job had refreshed its row in the last 2 minutes. If the job stalled, every fantasy screen stopped pulling points and dropped to 2-minute re-checks. Now, around game time (nflWindowActive), a screen opening pulls game state itself when it is over 20 s old (ensureWeekData, 1.8 s capped wait). Kickoffs and clocks no longer depend on the job.
  2. My Team / matchup sides read points BESIDE the live pull, so the request waited for the pull and still returned the numbers from before it. Points are now read after it.
  3. Timing: live re-check 10 s → 6 s; server live memo 10 s → 5 s; minimum gap between box-score pulls 8 s → 5 s; shared league scoreboard copy 15 s → 5 s while games are on. New `gameWindow` flag: 30 min before a kickoff and between games screens re-check every 20 s (was 2 min), so a kickoff shows without a manual refresh.
  4. Refresh icons (My Team status strip, matchup screen) spun on every automatic re-check, i.e. almost nonstop when live. They now spin only for a tap (useManualSpin, min 600 ms). The strip shows a green dot while live.
  5. Pull-to-refresh spinner: at least 0.5 s, at most 7 s (one slow background list used to hold it open).
- Not changed / can't see from here: the job schedules themselves (pg_cron in Lovable), ESPN's own delay (their box scores trail the broadcast by roughly 10–30 s). Admin → App health → Health lists each job's last run.

## League menu, settings and Commissioner audit (Nov 22, 2026)
Cory asked for the League area to be in a good order, with nothing redundant, grouped where it makes sense, and working for every future league.
- League menu is now built by pure lib/league-menu.ts (tests/league-menu.test.ts) from the active league's sport, format, draft status and your role. Icons stay in route.tsx (MENU_ICON).
  * Order: Season → Teams → Players & trades → Dynasty (dynasty leagues) → League life → Rules & settings → Draft (folded once drafted; first and open before the draft) → Your account.
  * Removed repeats: "Trades" (it's a bottom tab); five separate links to tabs of Dynasty HQ (now one link, tabs listed in its hint); "Rookie Mock" and "Scouting" (same screen, one link).
  * Only what applies shows: Dynasty HQ / Dynasty Ranks / Dynasty Mock no longer appear in redraft leagues (they sat under Draft for everyone); War Room only in football leagues; Draft Recap only after the draft; Knockout drops Schedule, Playoffs and Rivalries.
  * Waivers moved next to Trade Calc and Watchlist. Leagues / Notifications / Safety are their own "Your account" group. "Settings" is now "League Settings".
- Commissioner: ten loose tabs grouped as This week (Lineups, Trade review) · Posts (Power rankings, Weekly recap, News) · League (Dues, Rules, Awards, History, Settings & editors). The editors tab now links League settings, Draft setup, Schedule, Rosters and Last place (it only had two links, one duplicating the Power rankings tab). Dues colors use tokens.
- League settings form: order was already sound (League, Roster, Scoring, Draft, format sections, Season, Waivers, Trades); the three loose scoring blocks are labelled "Scoring · Kicking / Defense / Bonuses".
- Future leagues: nothing in the menu, settings or Commissioner is tied to a specific league. Hard-wired to the original league (all site-admin tools, not member screens): ESPN football history import (espn-history.server historySource), ESPN roster sync, the admin Trade Lab, scoring/projection checks. A second football league linked to ESPN would need those generalized.

## Lab load, second pass (Nov 22, 2026)
- Cory, the next morning: the Lab opens but its data takes very long ("eventually it does"). Yesterday's fix only helped inside a 30-minute window, and two things defeated it: (1) the after-the-reply rebuild was a bare promise, which the worker drops once the reply is sent, so saved copies were rarely renewed; (2) once a copy passed its limit (30 min for weekly points, 6 h for the base pool and stats boards) the next visitor waited for the full build. First open of the day paid for all of them back to back.
- Now: durable() hands the rebuild to runInBackground (waitUntil) so it finishes after the reply. Base pool, weekly points and stats boards serve any saved copy up to 3 days old instantly (keys change each week, so it is always this week's). buildPool marks such a pool `refreshing`, and the Lab re-asks every 8 s until the new copy is in. Only the first open after the Tuesday rollover (no copy yet) waits for a build.
- Not measured by Claude: no way to time the live server from here.

## Deals tab order, and My Team week switching (Nov 22, 2026)
- Deals tab (components/trade/offers-tab.tsx) is grouped by lib/trade-groups.ts (tests/trade-groups.test.ts): Needs your answer (oldest first) → Needs your ruling (commissioner, or voting leagues, never your own deal) → Waiting on them → In review → Around the league → Completed → Declined & cancelled (folded). Before: one "Open deals" list with only "needs me" floated, and one "Recently settled" list mixing completed with rejected/cancelled.
- My Team next/previous week took ~30 s. On that path rosterWithPoints awaited ensureDvp (a two-season defense rebuild whenever it was due) and getGradeTable, which builds matchup grades from scratch for a week nobody has opened (next week). Now ensureDvp runs after the reply, and getGradeTableFast returns saved grades, or the newest saved earlier week while the build runs after the reply (grades describe defenses through the last finished week, so they are the same numbers). My Team also preloads the week either side once the current one is in.
- Not timed by Claude on the live server.

## Live feed: catch-up on return, extra point fix, banner levels (Nov 22, 2026, during the 1 PM games)
Cory, with two screenshots: opening a game back up replays plays one by one (he wants that only while watching); a touchdown card read "EXTRA POINT — NO GOOD" when the kick was good; touchdowns hid the yards of the play; field goals looked the same as touchdowns; interceptions needed more weight; longer touchdowns should pop more.
- Catch-up (lib/staged-plays.ts CatchUp + use-staged-plays.ts, tests/staged-plays.test.ts): one at a time is now only for someone watching. Opening a game, coming back to the tab/app, or the feed going 30 s+ without a confirmed check (phone asleep; uses the query's dataUpdatedAt, passed in as `syncedAt`) starts a catch-up: every missed play shows at once, with no arrival animation, until fresh data has landed and the feed has been quiet for 4 s (each late play extends 2.5 s, cap 15 s; 20 s cap if no data ever comes). Before, a reopened game primed on the cached copy and then staged the refetch, and the server's late pull pushed missed plays through realtime one at a time, each with the full arrival animation.
- useStagedPlays now returns `{ plays, quietThrough }`. PlayRow has a new `arrive` prop (defaults to `latest`): the arrival flash, banner drop-in, badge/headline pops and the push-down of the card below run only when `arrive` is true. The push-down rule in styles.css is keyed on `li[data-arriving]` (was `li[data-latest]`). The newest card on a fresh open no longer animates.
- Extra point (lib/special-teams.ts, tests/special-teams.test.ts): the NFL feed puts the try in the touchdown's own text ("... pass short left ... TOUCHDOWN. J.Bates extra point is GOOD"). specialTeamsPlay classified the whole play as an "Extra point" card, and its miss check matched the word "short" in "pass short left", hence "no good" on short passes only. Now the try is split off first (tryStart): a touchdown stays a touchdown card (a kick/punt return TD stays the return), kick results are read by kickOutcome with "short" checked last, and the play type ("Field Goal Good/Missed") counts. New `touchdownTry()` gives the try's result; the touchdown card shows it as a detail ("Extra point: Good", "2-pt try: No good").
- Because touchdowns are no longer drawn as extra-point cards, the headline is back to "9-yd TD pass" / "2-yd TD run". That was why the yards were missing.
- Banners (lib/score-banner.ts + test): ScoreBanner gained `tone`, `size`, `yards`. Football: touchdown = full gold banner with a yards plate, size 2 at 20+ yds or any return, size 3 at 40+ yds (taller, bigger type, glow on arrival); field goal and 2-pt conversion = slim outlined strip ("minor"); safety unchanged. New `turnoverBanner()`: red "Interception" / "Fumble lost" banner naming who got the ball. Only plays the feed still counts as a turnover (is_turnover or an interception play type; never "No Play"); a return touchdown keeps the touchdown banner. Other sports' banners are unchanged (all "major").
- Not changed: live fantasy points speed (Cory also said players' scores update slowly) and the My Team week switch in his 10:02 AM recording (week label changed at once, the rows ~16 s later). Both were reworked earlier today (entries above); whether those were published before he recorded is unknown.
- Checks: the special-teams, score-banner, staged-plays and live-feed-details tests pass under bun's runner (no network here to install the project's packages, so the full suite and typecheck did not run locally; CI runs them on push). NOT seen on a phone or against a live game by Claude.
- Follow-up, same day (Cory: "kickoff return TDs are weird", screenshot of BAL's 86-yd return shown as "51-YD EXTRA POINT — GOOD", kicker R.Fitzgerald, banner team CAR): a kick or punt returned for a touchdown is now the returner's card. Headline "86-yd kickoff return TD" (any touchdown banner uses touchdownHeadline), returner's name (and photo when the play's athletes include him) in place of the kicker, 86 on the yards plate. specialTeamsPlay reads "D.Walker for 86 yards, TOUCHDOWN" as the return (returner + yards; no landing spot on a return TD). The banner's team is the team whose score rose: live.$gameId.tsx passes `scoredBy` from the score change against the next-older card; without it, a kick/punt return TD uses the opponent of the feed's team (the feed tags these with the kicking team). Interception and fumble return TDs also get the right team whenever `scoredBy` is known.

## Fantasy matchups: saved copies stay instant, finished games shown as finished (Nov 22, 2026, during the 1 PM games)
Cory: someone else's matchup opened looking like Thursday's game was still live for a second.
- First attempt (c6d666e) was wrong and is undone: it dropped saved copies the games had moved past (device screen cache, last-seen matchup, My Team snapshot), which put "Loading your matchup…" and other loading states where screens used to paint instantly. Cory: he only wanted that one matchup screen not to show the old picture, and only by showing a more up-to-date one, never a loading screen. persist-cache.ts, my-team-cache.ts and `lastMatchup` are back to exactly what they were.
- What it does now: lib/stale-copy.ts `settleFinishedGames(data)` (pure, tests/stale-copy.test.ts). A saved matchup copy is always shown at once; any player row in it still marked in-game whose kickoff was over 4.5 hours ago is shown as finished (status final, no red-zone/possession marks, live projection = his points), and the copy's `live` flag turns off when no game in it can still be going. Numbers stay as saved until the fresh read lands. Rows without a kickoff time are left alone. Applied only in matchup-cache `seedQuery` (the matchup and league scoreboard screens), to the device copy and to a copy still in memory.
- Kept from the first attempt: on a matchup, the matchups either side in the pager are prefetched on open and every 12 s while games are live and the screen is visible (routes/_league/scores.$week.$home.tsx).
- Rule going forward: never trade an instant saved screen for a loading state on fantasy screens.
- Checks: stale-copy and persist-cache tests pass under bun's runner; full suite + typecheck run in CI on push. NOT seen on a phone by Claude.
- Follow-up (Cory: swiping between matchups is still slow and sometimes holds the previous matchup for a second): components/live/game-pager.tsx. After a swipe the page slides out, the route changes, and an effect slides the new page in. That effect only ran when the pager was given `activeGameId` (the live game screen). The fantasy matchup pager passes none, so the new matchup sat off-screen until the 0.9 s failsafe pulled it back: about a second of nothing on every swipe. The effect now keys on the game id or, without one, the page's position (`#index`). The live game screen is unchanged.

## Live football: "Just in" card when the header is ahead of the play-by-play (Nov 22, 2026)
Cory (screenshot NO @ CHI, Q2 0:39): the header showed "1st & 10 at NO 35" while the newest card was still the 2nd-and-10 incompletion at 0:47 — the down and spot move before the play shows up.
- Why: the header's down/spot come from ESPN's game situation (scoreboard row via realtime), which ESPN updates before that play reaches its play-by-play list (docs/live-feed-speed-plan.md: ESPN's plays trail by 30–45 s). The football situation (getLiveSituation → footballSituation) already carries `lastPlay`, ESPN's text of that play, but the feed never showed it, and the situation was only re-read when a new play landed or every 20 s.
- Now: pure lib/catch-up-play.ts `missingLastPlay(lastPlay, plays)` (tests/catch-up-play.test.ts) returns the situation's last-play text when none of the newest 8 cards describe it (compares the play sentence without its "(0:47) (Shotgun)" notes, first 40 letters/digits; never player names). live.$gameId.tsx shows it above the list as a "Just in · Full play card coming" box (feed view "All", live football only). It disappears the moment the real card lands. When the header's down text changes (realtime), the situation is re-read within 1.5 s so the text is current.
- Nothing is stored or scored from it; the play cards, staging, Moments and fantasy are untouched.
- Not seen against a live game by Claude; if ESPN's lastPlay wording ever differs from the play-by-play sentence, the box would stay up until the situation's lastPlay moves on (next play).

## Matchup sides: your team no longer starts on the right and flips (Nov 22, 2026)
Cory: opening a matchup sometimes puts his players on the right, then swaps them.
- Why: the matchup screen (routes/_league/scores.$week.$home.tsx) puts your team on the left only once it knows your team id, from leagueBundleQuery. Until the bundle loaded, myTeamId was null, so the screen fell back to away-left; when you were the home team you started on the right, then flipped.
- Now: my-team-cache.ts `savedMyTeamId(leagueId)` reads your team id from the device copies already kept (My Team snapshot, only ever saved for your own team; else the home-matchup copy's myTeamId). The matchup screen and the league scoreboard (scores.index.tsx, pinned "your matchup" card) use it until the bundle arrives; once the bundle is in, it decides as before.
- Not seen on a phone by Claude.
- Follow-up (Cory: passing plays should show targets): lib/live-stat-lines.ts `realLine` receiving line now includes targets from the box score's TGTS/TGT column: "61 yd, 5 rec, 7 tgt, 1 td"; a target with no catch reads "0 yd, 1 tgt" (was just "0 yd"). Test in tests/live-stat-lines.test.ts. Shows on the receiver's line on passing-play cards (and anywhere else the play-card stat line is used).

## New live feed — admin preview (Nov 22, 2026)
Cory wants the game feed clean and to the point like Real, about four plays per screen, field position kept, small dots for his and his opponent's players with a drop-down showing which team has the player in each of his leagues. He asked to see it first: it is SITE ADMIN ONLY behind a "Try new feed" switch on the game screen's filter row (football only, saved per device in localStorage `bb-feed-v2-preview`). Members see no change.
- components/live/feed-v2.tsx FeedCard: logo, "Q3 6:07 · 3rd & 3 · BUF 20", bold one-line result, player + game line. Score only on scoring plays; gold left rule + label for touchdowns, red for turnovers. Quiet plays (timeouts, quarter ends, no player) are one thin line. Tap opens: the full play text, his game line, every team that has him in your leagues (your team / opponent this week / others) with a Roster link.
- Dots: gold = on one of your teams, red = on this week's opponent in any of your leagues. New server read myLeagueOwners (live-fantasy.server) + getMyLeagueOwners (football leagues only; matched by ESPN id).
- With the preview on, the field/situation card above the feed, the "Yours" row, the injury ribbon and the Live Pick pill are hidden. Field position stays in the header's slim field strip (MicroFootballField).
- Not in the preview yet: fantasy points per play per league; a compact header; other sports. To ship: drop the switch and make v2 the default.
## Live fantasy pulse: points kept fresh by anyone on the app; fantasy screens stop waiting on ESPN (Nov 22, 2026, evening)
Cory: going from Scores to his matchup "loads sooooo slow"; asked whether one person on the app (any screen) could keep fantasy points updating for everyone without hurting speed.
- Why it was slow: every fantasy read goes through ensureWeekData (lineup.server.ts), which during games waited up to 1.8 s on a game-state pull (when the stored state was over 20 s old) and then up to 2.5 s on a live box-score pull, before building the screen. Up to ~4.3 s per open, on top of the build.
- New: components/fantasy-pulse.tsx (mounted once in __root) — while signed in and the app is visible, pings `pulseFantasy` (fantasy-pulse.functions.ts) every 8 s while NFL games are on or about to start, every 5 min otherwise; stops while hidden, pings at once on return. fantasy-pulse.server.ts: the game window answer is memoized 30 s per instance; the first ping in each 6 s window wins the shared claim `fantasy-live:nfl:<season>:<week>` (claim_live_refresh; per-instance memo keeps repeat pings off the database) and runs syncGames + syncLiveFantasyStats after the reply (runInBackground). One pull per 6 s for the whole app regardless of how many people are on.
- ensureWeekData now never waits on the box-score pull, and waits on game state only when it is over LIVE_STALE_MS (2 min) old (nobody on the app and the scheduled job stalled, so live games would read as not started). Opening a fantasy screen also kicks the same shared pull (kickFantasyLive) without waiting. The screen's 6 s re-check picks up the pulled numbers.
- Trade-off: if nobody at all has the app open, the first open can show numbers up to ~1 min old (the scheduled refresh-live job), corrected within one re-check.
- NFL only; daily sports (syncNbaLive) unchanged. AGENTS.md line added. Not timed on the live server or a phone by Claude.

## New live feed preview, round 2 (Nov 22, 2026 evening)
Cory: liked the simpler cards but wanted the CURRENT cards made smaller rather than a new design, and the top display removed (it wasn't removed in round 1). Changes, still site-admin only behind "Try new feed":
- Header: GameHeader `compact` → PremiumHeader shows one score row (28px, was 38px) plus the thin field strip (DetailStrip: mini field with ball and line to gain, down & distance, spot, drive, win %). The big field and the win-probability bar are gone in the preview.
- Cards: PlayRow `compact` keeps the same parts (meta row, face, headline, players, banners) with tighter sizes: 32px face, 15px headline, slim score/takeaway banners, no "latest" enlargement. Folded away: tags, context lines, chips, milestone strip, play score badge, summary line, the Today column, the "Yours" badge. They're in the drop-down (full play text, his line today, every team that has him in your leagues).
- Dots on the lead player's name (OwnerDot): gold yours, red this week's opponent. Round 1's separate FeedCard was removed; feed-v2.tsx now holds OwnerDot, OwnersList and the switch helpers.
## Fantasy speed build: shared copies, prebuild, live signal, stopwatch (Nov 22, 2026, night)
Plan: Claude doc "BB Sports — Fantasy Speed Plan". Cory's decisions: all six phases in one build; show an older copy instantly; prebuild every league opened within the last day (leave the rest); include the daily sports.
- **Needs a Publish in Lovable**: migration `0275_fantasy_speed.sql` (journal + 0275 snapshot added). Until it's applied every read builds directly as before (copy lookups fail quietly → direct build; stopwatch writes are no-ops; the Speed panel says it's waiting).
- 0275: `league_data_versions` (+ trigger `bump_league_data_version` on lineup_slots, lineups, roster_spots, teams_v2, schedule_matchups, league_settings, daily_lineups, fantasy_rosters, hoops_matchups, hoops_leagues; updates only when the row really changed), `fantasy_copies` (service role; gin on player_ids), `fantasy_live_signals` (members can read; in supabase_realtime), `perf_samples` (service role).
- Phase 1 — shared copies: pure rules `fantasy-copy.ts` (+ tests/fantasy-copy.test.ts), `fantasy-copy.server.ts` `sharedCopy`/`rebuildCopy`, builders `fantasy-copy-builders.server.ts` (teamWeekCopy, matchupCopy, boardCopy, specFromRow; football + daily). Wired into `teamWeek`, `myTeamOpen` (its team week), `myMatchup` (keyed by the caller's team; football keys "this week" by number), `weekScoreboard` (replaces the old `board:v1` lab_cache copy; its snapshot/win-history writes now run after the reply). Split by team: `getTeamMatchup` (lineup.server) and `getHoopsTeamMatchup` + `hoopsMyTeamId` (hoops.server); getMyMatchup / getHoopsMyMatchup are thin wrappers. `espn-rescore.server.ts` also deletes the league's fantasy_copies. Reads use `assertMemberFast` (a yes cached 60 s per server); writes keep assertMember. Screens re-ask in 2.5 s when `refreshing` (copyPoll in engine-queries.ts).
- Phase 2 — prebuild: `fantasy-prebuild.server.ts` `refreshCopies` (pure picker `fantasy-prebuild.ts` + tests/fantasy-prebuild.test.ts). Football: `syncLiveFantasyStats` now returns `changed` player ids; the pulse rebuilds copies whose player_ids overlap them, plus a sweep every 30 s of copies built during games or over a minute ago; the once-a-minute refresh-live job also rebuilds the copies its own pull touched (`afterScheduledPull`). Daily sports: the pulse now covers sports with games on (hoops_game_times), `syncDailyLive` every 8 s per sport and a sweep every 20 s. Scope = copies read in the last 24 h, week in progress only; copies not read in 7 days are pruned. Background budget ~25 s per pulse.
- Phase 3 — live signal: every stored copy touches `fantasy_live_signals` (≤1/s per league per server); `useFantasyLiveSignal` (live-realtime.ts, mounted as FantasyLiveSignal in _league/route.tsx) invalidates teamweek / my-matchup / scoreboard for the active league, folded to one refresh per 1.5 s.
- Phase 4 — shorter build: lineup.server caches league slots + scoring 30 s and earlier weeks' stat lines 10 min per server (`priorStatRows`; a failed lookup still just loses the backup projection).
- Phase 5 — phone: FantasyPulse also keeps the active league's home matchup and both team weeks loaded while games are on (and once at app open).
- Phase 0 — stopwatch: `perf.server.ts` (server samples from sharedCopy: hit/stale 1 in 5 with weight, misses always), `perf-client.ts` + `components/tap-timer.tsx` (phone tap → fresh numbers on matchup, My Team, league scores, home), `perf.functions.ts` (reportTimings, speedReport admin-only), pure `perf-summary.ts` (+ tests/perf-summary.test.ts), Speed panel at the top of Site Admin → Health.
- Known trade-offs: a commissioner's scoring/slot edit can take up to ~30 s per server to show in rebuilt copies; best-ball leagues re-seat during games, which bumps the version, so their copies rebuild more often (slower than other leagues, never wrong).
- Checks: new pure tests pass under bun's runner; full suite + typecheck run in CI on push. Not timed on the live server or a phone by Claude — the Speed panel is how we'll know.

## New live feed preview, round 3 (Nov 22, 2026 night)
Cory (screenshot): lose the header box, let the header sit cleanly with a divider line; smaller icon row; more room for plays. Preview only:
- PremiumHeader `compact`: no panel box, just a bottom divider line; team logos 30px (was 38), names 14px; extras icons lose their ring and shrink (28px tap, 15px icon); the thin field strip sits under a hairline.
- Compact PlayRow: share + expand buttons move to the card's top-right corner instead of taking their own line; down & distance chip shrinks to the meta row's size; the Spot/Gain/Result strip on the latest play only shows inside the drop-down.
## Basketball (daily sports) scoring: past days count as they were (Nov 22, 2026, night)
Cory: in his ESPN-linked basketball league (Balls League) the app shows his week about 10 lower and his opponent's about 10 higher than ESPN.
- Checked first: the league's scoring_json (0121 import) is ESPN's standard points scoring, and season_start 2026-10-19 (a Monday) gives Monday–Sunday weeks like ESPN. Neither is the cause. The ESPN link (espn-hoops-sync.server.ts) never copies ESPN's scoring rules, so a later custom change on ESPN would not carry over — not changed here.
- Causes found in hoops.server.ts `teamWeek` / `lineupFor` / `loadWeekShared` (for days already played):
  1. A day's saved (ESPN) lineup was filtered to the CURRENT roster, so a starter dropped or traded later that week vanished from earlier days with his points.
  2. Empty starting spots were then auto-filled on past days with the best bench player who had a game that day, and his points counted. ESPN never does that, and football only fills before kickoff.
  3. Stat lines were only loaded for players on a roster now, and only counted for the current roster.
- Fix: pure `savedDayRows` (daily-engine.ts, tests/daily-saved-lineup.test.ts). A past day with its own saved lineup counts exactly as saved. No pickups are added to it, and past days never auto-fill. Today only fills an empty spot with a bench player whose game hasn't started (`canStillPlay`). Week lines also load for players in this week's lineups who are on no roster now, and count for the team that started them. Other callers of lineupFor are unchanged (no opts).
- Applies to all daily-sport leagues (basketball, hockey, baseball, college). Closed weeks already saved in `hoops_team_weeks` keep their old totals (standings read them) — not recomputed; asked Cory.
- Not checked against his live ESPN numbers (no access from here).
- Follow-up: Cory said yes to recomputing finished weeks. Migration `0277_recompute_balls_league_weeks.sql` deletes Balls League's `hoops_team_weeks` rows (and its `fantasy_copies`). `finishedWeeks` rebuilds and re-saves them with the fixed rule the next time standings/playoffs/history are read. Needs Lovable to apply 0277 (journal + snapshot added).
## What you need to win (football matchups, Nov 23, 2026)
Cory's idea: show what a team needs to win, e.g. down 130–95 with Ja'Marr Chase left → "You need 35.1 from Chase", expandable to a realistic stat line. His answers: show once games start; count the opponent's unplayed players at their projection; show whoever's behind; football first.
- Pure `src/lib/win-need.ts` (tests/win-need.test.ts):
  - `winNeed`: trailing side = lower projected finish; need = their projected finish − our points, plus 0.1, so it's a win, not a tie; split by each remaining player's remaining projection. Hidden before any game starts, when the week is over, or when the trailing side has nobody left.
  - `needLines`: 2–3 whole-game lines that reach his target, built from his own season games (league-wide defaults with fewer than 3 games), scored with the league's own scoring, never below what he already has. Ranked by a volume spread plus a touchdown count that grows with volume. QB/RB/WR/TE only; K and D/ST show just the target.
- `win-need.server.ts` + `winNeedDetail` server fn (engine.functions): the remaining players' earlier games this season (player_stats, weeks < current, regular season) + league scoring. Loaded only when the strip is opened (10-minute memo), so the matchup copy didn't grow.
- UI `components/league/win-need-strip.tsx` sits under the win chance on `scores.$week.$home.tsx` (football, not Playoff Leagues). It's one line collapsed. Expanded, it shows the target, projected vs needed, and per player: needed vs projected, how often he's hit that total this season and the lines.
- Not checked on a live Sunday from here; typecheck runs in CI (no local tsgo without network).
## Projection moves (Nov 23, 2026)
Cory: when the week turns over, show how each of your players' projections moved, with a tap-to-open "why" (no bland or repeated summaries), headshots, lots of players on one screen. He'd take Monday 12 AM over Tuesday even if Monday night players come later; ESPN updates around Wednesday and explains nothing. His answers: compare against the projection before this week's games; summaries built from data; whole roster; in-app alert plus opt-in push.
- Migration `0278_projection_moves.sql`: `projection_move_snaps` (per player, per week, stage before/after: app stats, feed stats, contributions, injury, team, opponent) and `projection_move_runs` (before/after/final/notified times, pending teams), service role only; `notification_preferences.projection_moves` (default off = push off). Journal + snapshot added. Needs Lovable to apply.
- When it runs:
  - refresh-reminders (every 15 minutes) calls `projectionMovesTick`. Until the week's first kickoff it keeps a "before" copy of next week, re-copying only when next week's projections or injury tags changed.
  - From Monday 12 AM ET, once every game before Monday is final, it rebuilds this week's usage and next week's projections, saves "after", marks Monday night teams pending, and sends the alert.
  - The Tuesday rollover re-copies "after" with Monday night included.
- Per team: `readProjectionMoves` scores both copies with the league's scoring and projection source through `selectWeeklyProjection`, so it matches My Team. The "why" comes from pure `moveSummary`:
  - his week (points, stat line, targets, carries, snap share, "most since Week N"), injury tag changes, a teammate's lost work (names him), QB change, matchup, outside projections and forecast;
  - no repeated openings across a roster, and no betting words.
- UI: `ProjectionMovesHomeCard` on league home (top four movers, net) while next week hasn't kicked off. Tapping it opens `ProjectionMovesSheet` (`/?moves=1`): a net total, "Show reasons" for all, and compact headshot rows with next week's number and a green/red move chip. Tap a row for "Week 14: 14.2 → 17.4" plus the reasons. Built as a sheet instead of a new page so CI's type check doesn't wait on Lovable's route tree.
- Settings → Notifications → Players: "Projection moves (push)". The in-app entry always goes out; quiet hours still apply to the push.
- First real update: the "before" copy has to exist, so the first one is Monday Nov 30 (Week 14 projections), provided 0278 is applied before Thanksgiving kickoff.
- Not run against live data from here.

## Projection moves: catch-up for a missed "before" copy (Nov 23, 2026 evening)
Cory wanted it for this week (Week 12 games → Week 13 projections), but it shipped after Week 12 kicked off, so no "before" copy existed.
- `projectWeekRows(season, week, asOf)`: projects `week` from games before `asOf` only (stats, grades, pbp/PFF, context rates, recent-play counts), schedule/odds/weather/outside number still `week`'s, and returns rows without saving. `gatherWeekInputs` takes the same `asOf`.
- `rebuildBeforeCopy(season, target)` in projection-moves.server.ts: saves that as the "before" copy, with injury tags as of the previous week's first kickoff from `injury_stints` (ESPN ids; players with no history keep today's tag). The outside feed number is today's in both copies (we never stored the old one), so moves come from our projection. Run marked `before_source = rebuilt:asOf<N>`.
- `projectionMovesTick` catch-up, one step per 15-minute run: games underway and next week has no "before" → rebuild it; after the Tuesday turnover with this week's moves missing a "before" or never finished → rebuild, then finish (the alert goes out then). Normal Monday 12 AM / Tuesday flow unchanged.
- Needs 0278 applied (Publish). Published before midnight tonight → Monday update runs tonight, Monday night players added at the Tuesday rollover. Published later → it all runs on the first 15-minute runs after the turnover.

## New live feed: on for everyone, every sport (Nov 23, 2026 night)
Cory: move forward with the new look, for every sport, keeping each sport's own details.
- `live.$gameId.tsx`: `v2 = true` (preview switch removed; readFeedV2/writeFeedV2 kept but unused). Live Pick button stays in the filter row. "Yours" row and injury ribbon stay off (dots and the card's injury strip cover them).
- Header (premium): boxless compact header for every sport; `DetailStrip rich` under it: football field/down/drive/win %; baseball count, outs, bases plus pitcher and batter; basketball run, fouls, bonus, timeouts, clutch; hockey strength, empty net, first penalty; soccer possession, shots, corners, cards.
- Non-football situation panel (at-bat & pitches, on the floor, goalies & penalties, lineups) now sits in a one-line drawer above the feed (`situationLabel`), closed by default.
- Compact cards in every sport: non-football lead line shows the stat line inline with the dot; one slim line of sport detail (context like and-one / power play, blocked by, and for baseball or the latest play the first two facts such as velocity and count).
- Dots + drop-down for every fantasy sport: `myLeagueOwners(userId, sport)`: football via roster_spots/schedule_matchups; daily sports via fantasy_rosters (ESPN ids) and hoops_matchups at each league's current week (`getHoopsWeekInfo`). `getMyLeagueOwners({ sport })`.
- RECENT_HIGHLIGHTS line added.

## Halftime states on the live game page (Nov 23, 2026 night)
Cory (screenshot of CIN–WSH stuck on "Q2 0:00"): needs a distinct, clean way to show it's halftime, that halftime is about to end, and that halftime is over.
- Pure rules `src/lib/halftime.ts` (tested in `tests/halftime.test.ts`): `isAtHalftime` (status "Halftime"/"HT", or end of Q2 / end of the 1st half at 0:00; soccer only by status; NFL, CFB, NBA, WNBA, CBB, WCBB, soccer), `halftimePhase` → halftime (countdown + progress, `ending` in the last 3 min or past the expected break) / resumed (first 3 min after the first second-half play, or first 3 plays when the feed has no play times) / null. Break lengths: NFL 13, CFB 20, basketball and soccer 15. The break's start = the last first-half play's `wallclock`, else when this device first saw it (localStorage `bb-halftime-seen:<game>`), else no countdown.
- `components/live/halftime-status.tsx`: `useHalftimePhase` (ticks every 15 s only near the half), `HalftimeBadge` (replaces "Q2 0:00" under the score: gold "Halftime", amber pulsing "Q3 soon" / "2nd half soon"), `HalftimeStrip` (replaces the field/drive strip: "Halftime · CIN leads 10–7 · 3rd quarter in ~8 min", progress bar, win %; after the restart a one-line "Third quarter underway" above the normal strip), `HalftimeFeedCard` (top of the All feed during the break: score at the half + countdown). Uses `.bb-pulse`, never `animate-pulse` (premium turns that into a shimmer).
- `game-header.tsx`: new `halftime` prop (premium + classic). `live.$gameId.tsx`: computes the phase from the full play list; the divider between halves reads "Halftime · CIN 10–7 WSH" in a gold band instead of "End of Q2".
- No migration. Typecheck couldn't run here (no packages installed in this workspace); the halftime tests pass under `bun test`.

## Rookie order anti-tank safeguards + Lineup watch (Nov 23, 2026 night)
Cory: a league member started Brock Bowers knowing he was out, with no other TE. Max potential points ignored the lineup but still scored the empty TE spot as 0; "points" mode missed starters out for the rest of the season (the before/after rule needs a later game).
- `rookie-order.ts`: `seasonTotals` takes `replacement` (waiver level per position) and `teamPlayed`. `bestWithReplacement` builds the best lineup from players who played and fills any spot nobody could fill with the waiver level for that spot (best eligible position). `sat()` uses the schedule when known: team played + no stat line = sat. New `TeamTotals.flags` (sat / bye / empty / no_player) + `lineupFlagText`. Option hints updated. Tests added in tests/rookie-order.test.ts.
- `rookie-order.server.ts`: `computeRookieBases` passes `leagueReplacement(league, season, last week)` and nfl_games team-weeks; returns `flags` + `flagNames`. New `lineupWatch(leagueId)`.
- `engine.functions.ts` `getLineupWatch` (commissioner or site admin, football). UI: "Lineup watch" section at the bottom of Commissioner → Lineups: teams with flags, tap for week-by-week lines.
- Applies to the live projected order now and to the order saved when the offseason starts. No migration. Typecheck not run here (no packages installed); bun tests pass.

## Commissioner → Lineups speed (Nov 24, 2026)
Cory: the Lineups tab never loads or takes forever (rest of commish settings fine). Cause: the board runs My Team's full load for every team (4 at a time, each one also asking for the week's live data), and Lineup watch rebuilt the whole season on every visit.
- `lineupBoard` now goes through `durableLabMeta` (`commish-lineups:v1:<league>:<week>`): fresh 30 s, older copy (≤20 min) served instantly while it rebuilds, `rebuilding` flag → the panel re-asks every 5 s until the new copy lands. `buildLineupBoard` pulls the week's live data once, then loads teams 6 at a time. `refreshLineupBoard` (primeLab) runs after the commissioner sets best lineups. `ensureWeekData` exported from lineup.server.
- `lineupWatch` cached per league + week (`lineupwatch:v1:…`, fresh 6 h, served up to 8 days while rebuilding), since it only changes when a week finishes.

## Players page: more filters (Nov 24, 2026)
Cory: more to filter by, like team. Added to the Player filters sheet (players.tsx, all client-side over the one pool):
- NFL team (or Team in other sports) and "On fantasy team" (My team or any league team; picking one switches Roster status to Rostered; disabled while Available).
- Waivers: Any / Free agents now / On waivers (uses `waiverUntil`; hidden when Rostered).
- Experience (football: `yearsExp` now on the pool from nfl_players.years_exp; daily sports send null so the row hides): Rookies / 3rd year or less / Veterans.
- Projected at least: Any / 5+ / 10+ / 15+; "Playing this week only" (projection above 0, so byes and players ruled out drop).
- Sorts: Points this week, Team, Name (A–Z). Reset clears all; the filter count includes the new ones.

## Waivers question, commissioner Undo, unsigned players project 0 (Nov 24, 2026)
- Cory added Konata Mumpfield (LAR) for Shedeur Sanders (CLE) with no claim at 1:40 AM Tue and thought waivers were broken. Not a bug: both teams were on bye in the week just played (ESPN: ATL, CLE, GB, LAR, NE, SEA), and the game lock only holds players whose team played (until Tue 6 AM ET); players never dropped who didn't play stay free agents (same as Sleeper). Justice Hill (BAL played) was locked until 6 AM.
- Commissioner Undo (`undoAddDrop` in transactions.server.ts, `commishUndoMove`): on the league home "League wire", commissioners see Undo on adds/drops from the last 14 days (football). Removes the added player (free agent, no waiver entry), puts the dropped player back on the same team (deletes his waiver entry), re-seats lineups, deletes the wire row (so the weekly add limit gets it back) and logs a "Commissioner undid…" note. Refuses if the added player left the team or the dropped one was picked up.
- Unsigned players project 0: `isUnsigned(team)` in projection-selection.ts; `selectWeeklyProjection({ team })` returns 0 for no team / "FA". Passed from lineup.server (My Team, matchups), lab.server, projection-moves; the players page zeroes them too. Relies on the player feed clearing his NFL team when he's cut.

## Waiver mark for players whose team already played (Nov 24, 2026)
Cory: only Justice Hill showed the W; adding Hill asked for a bid, everyone else asked who to drop (and the add would have failed server-side for any player whose team played). Cause: the pickup list and player card only knew about `league_waiver_assets` rows (dropped players); the game lock (team played since last Tue 6 AM → waivers until next Tue 6 AM) was only checked when the add ran.
- `nflGameLocks()` in waivers.server.ts: teams whose game kicked off since the last Tuesday 6 AM, and the clear time. `getPlayerPool` uses it so those free agents get `waiverUntil` (W mark, Claim instead of Add, bid sheet), unless the league has no waivers.
- Player card (player-detail.server.ts): falls back to `gameLockedUntil` for free agents, and "on waivers" now wins over "game started" so the card offers a claim.
- Bye-week players still show as free agents (their team didn't play).

## Waivers: played players clear Wednesday 6 AM by default, Tuesday as a setting (Nov 24, 2026)
Cory agreed Tuesday 6 AM was too early (≈6 overnight hours after Monday night). `WaiverRules.clear_day: "tue" | "wed"` (default "wed"; old saved leagues read as "wed" unless set to "tue"). `gameLockClearAt(now, day)`; `gameLockedUntil(sport, player, leagueId)`, `nflGameLocks(now, day)`, add check, player card and players list all use the league's day. Settings → Waivers: "Played players clear" picker (Wednesday / Tuesday 6:00 AM ET) replaces the fixed "Game-day lock" text; rules sheet shows it (the unused lock_weekday line removed). The daily settle step re-checks saved locks against the league's current day, so rows saved under the old Tuesday rule (or before a commissioner changes the day) wait and get moved to the new time. Tests updated.

## Compact matchup screen: admin preview (Nov 24, 2026)
Cory: wants the whole starting lineup on the first screen like ESPN, without losing detail; preview first. Site admin only, behind "Try compact layout" at the top of a matchup (`bb-matchup-compact-preview` in localStorage). In scores.$week.$home.tsx:
- One header panel replaces the swipe bar, Scoreboard/actions box, win chance box, score card and the "to play / Starters" strip: arrows + "Scoreboard · 2 of 6" + refresh/share/send on one line (GamePager `hideBar`; swiping still works), team names with both scores in the middle (26px), a line per side with manager tag, "N playing", projection and players left (daily-sport cap/starts/cats lines kept), and a thin win chance bar that opens the timeline. WinNeedStrip stays under it.
- The "Coin flip. Projected to finish +0.2." sentence now shows inside the timeline (`WinHistorySheet note`), for both layouts.
- Starters: no title bar, rows 40px (were 48), photo 24px; every field kept (name, game/live line, score, projection, matchup chip, slot, gap). Bench keeps its title.
- Old layout untouched for everyone else.

## Compact matchup for everyone; player card: speed, game log, schedule, drop picker (Nov 24, 2026 night)
- Compact matchup layout is now the layout for everyone in every sport (`compact = true` in scores.$week.$home.tsx; admin switch removed; the old header branch is still in the file, unused).
- Fantasy player card speed (player-detail.server.ts): the loader waited on things one after another. Now ensureDvp runs in the background, grades use `getGradeTableFast`, the schedule/slate, news, waiver lock and league settings start with the first batch, the ESPN headlines feed is shared in the cache (`nfl-news-feed:v1`, 5 min) and the per-player Sleeper outlook is cached (`player-outlook:v1:<season>:<id>`, 30 min fresh, a day stale).
- Game log (`fantasy-game-log.tsx`, `FantasyGameLog`): same look as live-scores "Recent performances" but on fantasy points in league scoring and data that comes with the card (no second load): Avg / Last 3 / Best / Games tiles, bar chart with the average line, and one row per game with opponent, W/L and score, stat line, points chip and +/- vs average; football rows link to the box score. `log` rows now carry statLine, opponent, result, score, gameId (from nfl_games). Daily sports use the same component.
- Schedule (`FantasySchedule`): Best matchup / Toughest tiles, rows with day and kickoff time (OutlookWeek.kickoff), matchup label, projection with a bar, grade chip, "Next" marker.
- Drop picker (`DropPicker` in claim-sheet.tsx): in-place list with photos, position, team, injury tag and rank instead of the native select.

## Bundled roster moves: Make room (Nov 24, 2026)
Cory: wanted to drop Milroe (taxi), put Starks on IR and add a waiver rookie in one move instead of moving players up and down first. Football only.
- `src/lib/roster-bundle.ts` (pure, tests/roster-bundle.test.ts): `planBundle` checks the roster as it ends up (IR spots, taxi size/experience/deadline/season lock, roster limit, a bench seat for the new player). Same function runs on the phone and the server.
- `src/lib/roster-bundle.server.ts`: `rosterMoveOptions`, `checkRosterBundle`, `runRosterBundle` (add first → IR → taxi → drops last; add taken back if IR/taxi fails; one transaction row with `detail.bundle`). Plain add + one drop still goes through `addDropPlayer`.
- `transactions.server.ts`: add checks moved into exported `assertCanAdd` (no behavior change); `undoAddDrop` refuses bundled rows. `lineup.server.ts`: `carryIrForward` exported.
- `waivers.server.ts`: claims can carry `moves` (new column, migration `0280_waiver_claim_moves` — Lovable needs to apply it; until then bundled claims are refused with a message, plain claims unchanged). Processing runs the bundle; claims list shows a `movesNote` (waivers.tsx, roster.tsx).
- `engine.functions.ts`: `getRosterMoveOptions`, `runRosterMoves`; `placeWaiverClaim` takes `moves`.
- UI: `components/league/roster-moves.tsx`; add-player-flow's full-roster sheet is now "Make room" for football (Drop / IR / Taxi per player, Roster / Taxi squad for the new player, live counts and the reason when it can't run). In leagues with an open taxi squad, adding a taxi-eligible player opens it too. ClaimForm uses the same editor for football; the new `DropPicker` stays as the fallback (daily sports / while the roster loads fails).
## Trade offer grades switch (Nov 24, 2026)
Cory: showing the value on trade offers makes the Trade Calculator pointless, so he wants to turn it off. Admin → App features → "Trade offers" has two switches that save on tap and apply to everyone:
- Value Grade on each side: the combined grade and ▲ on offer cards.
- Grades when an offer is shared: player and side grades on the chat trade card.
Stored in site_settings `public_trade_offer_display`, which every member can already read, so no migration. Both start on (same as before) until he flips them. Admin search finds it under "trade grade" and "calculator".
- Follow-up: with both switches off, Cory still saw the % split and "Lopsided" before sending. Those come from the offer builder's review sheet, so I added a third switch, "Grade while building an offer". Off hides the verdict, % split, value bar, write-up, "Packages that balance it" and the roster grades while making or countering an offer, and the grade isn't even requested. The 2–4 team builder's verdicts and grades follow it too. The Trade Calculator always grades (`alwaysGrade`).
## Private trade offers (Nov 24, 2026)
Cory: the Trades screen showed everyone's offers. Now a pending, declined or cancelled offer between other teams shows only "Team A sent Team B an offer", plus status and date. The server removes the players, picks and note before sending, so nothing is in the phone's data either. Once both sides accept (in review, completed, vetoed), the league sees the full deal as before, since it may vote on it. Commissioners see the same as everyone else. Still open: the database tables are readable by league members, so a technical person querying them directly could still see contents. Tightening that is a migration plus a check of what else reads them.
## Rebuild (football franchise sim) — Phase 1, admin only (Nov 24, 2026)
Cory: a Madden-franchise-level rebuild mode with no gameplay; planned in the Claude doc "BB Sports — Rebuild Mode Master Plan (football franchise sim)" (decisions answered). Phase 1 = ratings, rosters, lineup/depth chart, the game engine and a full season. Site admins only (profile menu → Rebuild · testing); everyone else sees a "coming" screen.
- Engine (pure, `src/lib/rebuild/*`, tests in `rebuild.test.ts`): `types`, `positions` (13 positions, attributes, overall weights, archetypes), `ratings` (rank → overall curve, attributes built to add up to the overall, potential/dev), `depth` (depth charts, game-day lineups with out-of-position fallbacks), `sim` (snap-by-snap engine; all tuning in `TUNE`), `season` (save shape, week sim, standings + tiebreakers, 7-seed playoffs through the Super Bowl, leaders, team overall), `realism` (sims seasons and checks league averages against real NFL bands), `store` (IndexedDB saves, 3 slots, device only).
- Data: `public/rebuild-data/nfl.v1.json` (≈1.1 MB, 2,511 players on 53-man rosters, practice squads and IR; the real 2026 schedule with real scores through Week 11; real season stats so far) built by `scripts/rebuild-data/fetch.sh` + `build.ts` from nflverse. No PFF, nothing from Madden. Real contracts aren't in it (the free contract data stopped updating in 2022) — Phase 2 needs a contract source.
- Realism (30 simulated seasons): points 23.0/team (real 22.5), completion 65.5% (65.0), 6.7 yds/att (6.9), sacks 7.1% (6.8), INT 2.2% (2.2), 4.4 yds/carry (4.4), FG 83% (85), 3rd down 41% (39), home wins 52% (54); champions spread over 17 teams.
- Screens: `routes/rebuild.tsx`, `rebuild.index.tsx` (saves, start choice, team select, admin Realism check), `rebuild.$slot.tsx` (Hub / Team / League tabs, player card and box score as `?player=` / `?game=`), `components/rebuild/*`. Nav: new `rebuild` section in `nav-history.ts`. Top bar: admin-only Rebuild row in the profile menu.
- Lovable: the three new route files need to be registered in `src/routeTree.gen.ts` (CI typecheck will complain about the `/rebuild` paths until then). No migrations, no server functions, no new secrets or data leaving the device.

## Trades: status and rosters update right away (Nov 24, 2026 late)
Cory: after the other team accepts it takes forever to show for approval; after approving it takes forever to show done; done trades didn't stay in Completed; rosters must update the moment it's approved.
- `leagueTradesQuery`: polls every 4 s while any deal is pending or in review (30 s otherwise), staleTime 3 s, refetch on focus (it had no polling, so another team's accept only showed after 15 s+ and a refocus).
- Offers tab: the server's answer is written onto the deal at once (`setStatusNow`), the button frees before the reload, and the deal list reloads first. When a trade executes, `invalidateRosterMove` refreshes lineups, rosters, pool, player cards and the log.
- `useRosterRefreshOnTrade` (Trades tab + league home strip): when a deal turns executed in the polled list (other side accepted, commissioner approved, review ended), rosters and lineups refresh then.
- Completed / closed groups sort by `resolvedAt` (was offer date, so a long-negotiated trade could land below 8 newer ones and drop off).
- Server: trade alerts go out after the reply (`runInBackground`); list loads items and parties in parallel; the pickup board cache is cleared when a trade executes (respond and timed settle).

## Trades processed ESPN-style (Nov 25, 2026)
Cory: a trade he approved never processed and wasn't anywhere in Trades. Likely cause: `executeTrade` claims the trade as "executing" first; any error later (trade news grading, lineup seating, timeout) left it "executing" forever. That status fell in the folded "Declined & cancelled" group and couldn't be approved again. Also, commissioner-review trades never processed without an approve click (settle skipped them).
- executeTrade: claim stamps `review_until` = start time; trade news, lineup release/taxi/seating can't fail the trade; status goes to executed right after the players and picks move.
- `recoverTrade` (in settleDueTrades): "executing" for 3+ minutes → executed if every player already moved, back to accepted (due now) if none did, finishes the rest if partly moved.
- ESPN-style flow: accepted trades sit as "Accepted" and go through on their own when the review time ends ("commissioner" review = approved by default, commissioner can veto). `tradeProcessAt`: if any player in the trade already played this week (nflGameLocks), it waits until the league's waiver clear (Wed 6 AM default). Rechecked at settle time too.
- Commissioner "Process now" (was Approve): executes at once, or if a player already played, sets the go-through time to the clear and says so. Shown to a commissioner in the deal too (server still refuses if another commissioner exists).
- `settleAllDueTrades` runs in the 15-minute job so trades go through even if nobody opens Trades.
- UI: "In review" → "Accepted", "Processing" status, "Goes through Wed 6:00 AM" on cards, toasts say when it goes through; settings option "Approved by default (commissioner can veto)", "Hours before it goes through" + explainer; rules sheet wording.
## Rebuild — Phase 2: front office, admin only (Nov 25, 2026)
Cory: "go ahead" on Phase 2; contracts = "App-made, real for stars". Everything still runs on the phone (no server, no migration, no data leaving the device).
- Data pack is now `public/rebuild-data/nfl.v2.json` (v1 removed). It adds contracts for every player, 368 real free agents (recent NFL players on no roster), the 2026 cap ($301.2M) and each team's carried-over room. Real deals for 313 stars come from `scripts/rebuild-data/contracts-otc.txt` (OverTheCap, QB/RB/WR/TE/EDGE/IDL/OT/CB, matched offline by name + team; no misses). Everyone else gets the rookie wage scale (by draft slot) or an app-made veteran deal from a market curve; each team's app-made deals are scaled (35–125%) so payroll lands near the cap, the rest shows as carried-over room. No team starts over the cap.
- `contracts.ts`: cap hit, dead money on cuts (salary already paid this season stays; bonus accelerates), June 1 split (offseason only), restructures (only unpaid salary mid-season), trades/claims (old team keeps bonus and salary already paid; new team pays the weeks left), rookie scale, minimums, market prices, cap growth 6–9% a year.
- `office.ts`: cap sheet, five-year outlook, Cap Doctor (restructures, cuts that save money, overpaid players, expiring deals, dead money), 53-man / practice squad 17 / IR (4 games, 8 returns), waivers (worst record claims first, players under 4 seasons — everyone after the deadline), one-year prorated signings, promote/demote, injuries (seeded by game, ~1 a team per game, durability hidden per player, worse with age; real IR players stay out), AI roster upkeep (IR, activations, fills from practice squad/free agency; never a cut that costs cap).
- `trade.ts`: one value scale for players and picks (position, age curve, potential for young players, contract surplus, injuries, needs), team mode (contend / middle / rebuild), five GM styles, diminishing returns on packages, difficulty margin, hard rules (deadline, cap, 53, no trading a player back). "What would it take?", trade finder ("Find offers they'd take"), shop a player, AI-to-AI deals (1–4 a season). Deadline Week 9; a save started later gets through its first two weeks.
- Engine: weak QB ratings squeezed below 76 and a bit more game-to-game variance — win spread 3.58 → 3.30 (NFL ≈ 3.1); realism bands still green.
- Screens: new Office tab (Cap / Trades / Free agents / Moves) in `components/rebuild/office-tab.tsx`; trade in progress lives in the `?deal=` search param (`deal.ts`). Player card: contract table, injury line, Release (shows savings/cost and dead money), Restructure, IR, practice squad, Trade for him / Shop him, Sign. Roster rows show cap hit and injuries; Hub has a Front office card.
- Saves: version 2; Phase 1 saves upgrade automatically when opened.
- Tests: `src/lib/rebuild/office.test.ts` (22 tests) + the Phase 1 file — 38 pass. Checked 20 simulated seasons: every AI team ends under the cap with 46–53 players.

## Position room grades: no flex spillover, dynasty value in dynasty leagues (Nov 25, 2026)
Problem: room grades summed whoever the optimal lineup started, so a superflex team with no QBs started 5 WRs and got "Best WR room" (70.9 pts, grade 91) over Chase + Jefferson (4 WRs, 67.1, grade 88).
- team-strength.ts: `roomSlots` / `roomPointsFor`: each room is graded on its dedicated starter slots plus at most ONE flex-level player (if the position can play any FLEX/WRRB/SUPERFLEX slot; a TE's flex piece still counts 15%), from the team's own players, per week. RB/WR depth = the next two players at the position after those (lineup or bench), over replacement, 0.6/0.3.
- Dynasty/keeper leagues: `roomDynastyValue` (graded starters ×1, flex piece ×0.8 (TE 0.3), one depth piece ×0.4) from `dynasty_values` (sf_value when the league starts two QBs). `rankStrength` blends z-scores 40% room points / 60% dynasty value (`DYNASTY_ROOM_WEIGHTS`) when every team has values; redraft unchanged apart from the spillover fix.
- team-strength.server.ts loads values via `dynastyValueMap` when `isDynastyFormat(settings.format)`. rankings.functions.ts already reads `grades[group]`, so the Rankings page and "Best X room" text pick it up.
- Tests: spillover case, dedicated+1 count, young-elite vs aging room in dynasty, redraft path.
- Recovery fix: old stuck trades kept their accept-time review_until (in the future), so the 3-minute rule skipped them. Now any "executing" trade whose stamp is missing, 3+ min old, or in the future is recovered; the 15-minute job also looks for every executing trade.
## Rebuild — Phase 3: the offseason, year after year (Nov 25, 2026)
Cory: "go ahead" on Phase 3. First full loop: play a season, run the offseason, start the next season, repeat. Still site-admin only, everything on the phone.
- New data pack `public/rebuild-data/nfl.v3.json` (v2 removed): adds the real 2027 draft class (300 prospects from a public big board: name, position, school, size, rank — `scripts/rebuild-data/prospects-2027.txt`) and 22 known 2028 names (`prospects-2028.txt`). Ratings are ours and hidden; generated players fill every other class.
- Offseason flow on the Hub (`components/rebuild/offseason.tsx`): season recap → retirements → progression reveal → re-sign window (talks with an interest meter and patience, franchise/transition tags, RFA/ERFA tenders, fifth-year options, extensions, "top free agents if nobody re-signs") → combine → free agency (8 rounds + 2 slower weeks, AI bidding, leading offer and your chances, offer sheets on tendered players, recap) → draft → undrafted free agents (up to 12) → cut-down day (auto-cut, straight to practice squad) → new season with a schedule built the NFL way.
- New Draft tab (`components/rebuild/draft-tab.tsx`): scouting board (ranges, combine, flags, scouting points earned weekly, your own board), draft room (on the clock, sim to my pick, auto-pick from your board, trade-down offers, grades and reactions), results and all 32 class grades. Prospect card shows only what your scouts know.
- Player card: rating history by year. Saves can start at the offseason (the rest of the season is simmed first).
- Engine: `progress.ts`, `prospects.ts`, `market.ts`, `draft.ts`, `schedule.ts`, `offseason.ts`. Prices and rookie deals grow with the cap. A league-wide anchor keeps the rating scale steady.
- Checked over ten simulated years: about 130 players at 90+ and 325 at 85+ every year, starters ~84, scoring ~24 points a game, every team at 53 and under the cap, a different champion most years. Ten years take about 30 seconds on a laptop; each offseason step is under a quarter second.
- Tests: `src/lib/rebuild/offseason.test.ts` (9) — 47 Rebuild tests pass.

## Rebuild — Phase 4: the franchise, admin only (Nov 25, 2026)
Cory: "do that but hold off on the public launch, i haven't looked at it yet". Built Phase 4; Rebuild stays site-admin only and there is no launch pop-up.
- Data pack `public/rebuild-data/nfl.v4.json` (v3 removed): team playbooks graded from each team's real 2025–26 stats, the real 2026 coaching staffs (`scripts/rebuild-data/coaches.txt`), and every current player's real regular-season career totals (nflverse, 2004 on).
- Coaches: head coach + coordinators per team with grades and strengths (develops young players, QB teacher, disciplined, motivator, teaches the playbook, play caller). Coaching carousel after every season; former players join the pool. Hire/fire, change scheme, and customize the playbook in the offseason (Team → Staff).
- Schemes and playbooks: 12 offensive and 10 defensive schemes with player fit (+3 to −2); playbooks grow under the same coordinator and reset partly with a new one. Both change what happens on the field (small, centered on average).
- Play calling: Key Moments (12–18 big snaps) or Full Game from the Hub; offense calls (inside/outside run, quick, medium, deep, play action, screen, QB keeper, coordinator's pick), defense (base, blitz, cover deep, stack the box, spy) and 4th downs. Leaving hands the game to your coordinators; calls already made stand, so a game can't be replayed. Watch any of your games with the field, drives, win probability and three speeds.
- Owner: a goal each season, job security, firing (on by default, switch on the owner card, never in your first season); fired → pick from three worse teams, same save.
- Players as people: 2–3 traits, Trust, promises, holdouts (pay / talk / wait / shop) and trade requests (shop / talk / say no).
- News feed + ticker, weekly and season awards with live races, All-Pro, record book starting from the real NFL records (Garrett 23 sacks, Little 68-yard FG…), team history, Rings of Honor, Hall of Fame.
- Sim fixes found on the way: season stats are now regular season only (playoffs kept separately), sack credit spreads like the NFL's (top sack totals ~16–20 instead of 20–30).
- Checked over ten simulated years: every team keeps a full staff and 53 under the cap, playbooks stay in range, the Hall of Fame takes a few players a year. Tests: `src/lib/rebuild/franchise.test.ts` (25) — 72 Rebuild tests pass.

## Rebuild — Assistant GM (Nov 25, 2026)
Cory: "have it be like the main stuff like madden like scouting signings things like that". Still site-admin only.
- New Hub card "Assistant GM" with three presets (I do everything / Busywork only / Everything but trades) or nine switches: injuries and roster spots, depth chart, scouting and the draft board, re-signing, free agency, draft picks, undrafted rookies, cut-down day, open coaching jobs.
- It runs the same logic as the league's AI teams, for your team only, and writes every move to "What your assistant did". It never trades, never makes a cut that costs cap space, never fires a coach, never makes promises; holdouts and trade requests always come to you. You can still make any move yourself.
- "Sim to my next decision": plays weeks (or offseason steps) until something needs you — a job you kept, a holdout or trade request, an injured starter, the trade deadline, the playoffs, the season ending.
- Before each season it gets you under the cap (restructures, then releases that save money) and sets the 53 and practice squad.
- Tests: `src/lib/rebuild/assistant.test.ts` (6) — 78 Rebuild tests pass.

## Rebuild — play calling 2.0, game plan, mini field (Nov 25, 2026)
Cory: wants more control of how the team runs ("feed Justin Jefferson like a show pig"), easier and deeper play calling, more fun game days — but still fast and easy to pick up. Still site-admin only.
- Game plan (Team → Game plan): up to three featured players (the first is the focus; target share jumps to 30%+), run/pass balance, deep shots, running back split, designed QB runs, tempo, 4th downs, red-zone focus, and on defense shadow their best receiver, blitz more/less, spy the QB. Coordinators follow it in every game, sims too. Feeding one player too hard gets him doubled by good defensive coordinators; featured "Wants the ball" players gain Trust, starved ones lose it.
- Offense calls: pick a formation (Shotgun, Under center, Pistol, Empty, Heavy), then one of six named plays (Inside Zone, Slant-Flat, Mesh, Four Verticals, PA Boot, Toss, Zone Read, QB Sneak…). Each card shows who gets the ball, risk, typical gain and your playbook grade. The OC's pick sits on top with a one-line reason; "Throw to" lets you pick the receiver; you see the defense's pre-snap look (sometimes a disguise) and today's tendencies. Late in halves: hurry-up, run the clock, timeout after the play, spike, kneel.
- Defense calls: coverage (Man / Zone / Deep) + pressure (4-man / Blitz / Spy / Box), optional double-team of their hottest receiver, the DC's pick with a reason; the call holds for the drive.
- The AI now calls defenses every snap (situation, scheme, blitz grade), so calls and tendencies matter both ways.
- Mini field: each play is drawn from above (players, routes, the ball in the air, the tackle) in calling and in Watch, at the chosen speed.
- After a called game: a play-calling grade (yards a call, % on schedule, best call).
- Tests: `src/lib/rebuild/gameplan.test.ts` (7) — 85 Rebuild tests pass. Ten-year autopilot still stable.

## Rebuild — Jump In, step 1 of 7: throw the ball yourself (Nov 25, 2026)
Cory approved the playable-football plan ("have it just say jump in", BB Points yes, Jet Sweep and screens that work, test each step inside the Rebuild test area before the next). Still site-admin only; nothing public.
- New card at the top of the Rebuild Hub: "Jump In · Practice". It opens a full-screen practice field. Nothing there counts or changes the save.
- Your real offense against a real defense (this week's opponent; tap the defense's name to change teams). Five pass plays: Slants, Mesh, Four Verticals, Curl-Flat, Smash. Defense: surprise me, Man, Zone (3 deep), Deep zone (4 deep), Blitz.
- One thumb: tap the field to snap; tap a receiver to throw (quick tap = bullet, hold = touch, hold longer = lob; drag while holding to lead him); drag on open grass to move the quarterback; "Throw it away" button (or a quick flick down); after the catch hold left or right of the runner to steer.
- Rings under receivers: green solid = open, yellow dashed = contested, red dotted = covered. The screen edges go red as the rush closes in.
- Ratings decide what's possible: arm power (speed and range), accuracy by depth, the line vs their rush (how long you get), route running vs coverage (separation), awareness (how good the rings are), hands, ball skills, tackling vs elusiveness.
- Field is 40 yards wide (real is 53) so every receiver is on screen and big enough to tap; downfield yards are real.
- Player figures are placeholders (final art, animation and stadium are step 4).
- Tests: `src/lib/rebuild/play/play.test.ts` (6): same seed = same play, 11 on 11 for every play and look, an average-thumb bot lands at ~61% completions / ~5% sacks / ~3% interceptions, and better QBs, lines and coverage each measurably change results.
- Next: step 2 = running, blocking, jukes, Jet Sweep and screens with blockers out front.

## Rebuild — ratings lean on this season (Nov 25, 2026)
Cory: "joe burrow is an 87 which is way too low he's been the best qb this season or at least top 3". He was right: in the 2026 data Burrow is 2nd in efficiency and leads in yards and touchdowns.
- Why it happened: (1) ten games of 2026 counted less than seventeen games of 2025, so last year still drove ratings; (2) the games he missed hurt in 2025 counted against his "playing time" score.
- Fix (all positions, new league file v5): this season now counts as a full season at 1.5× last year, and a full-time starter this season gets full playing-time credit whatever he missed before.
- Burrow 87 → 94 (3rd among QBs behind Goff 96 and Allen 95). Purdy 86 → 92, Prescott 88 → 91; Nix and Maye 91 → 87, Mahomes 94 → 91. About 400 of 2,883 players moved 4+ points.
- Only new franchises get the new ratings; saves already started keep theirs.
- Realism check, all Rebuild tests and a six-year autopilot run still pass.

## Rebuild — ratings count track record (Nov 25, 2026)
Cory: "the ratings needs to consider more than just last 2 season stats cause goff is not the 2nd best qb", wants roughly Allen 97, Burrow 96, Mahomes 96, Lamar 94, Herbert ~83, and bad play should still lower a rating.
- Quarterbacks are now ordered by 45% recent play (this season counts most) and 55% track record (best five seasons of the last nine, older seasons fade).
- A quarterback's season is scored on four things instead of one: value per play, total value per game, accuracy over expected, and what he adds running.
- Other positions: a player's best three seasons of the last eight set a floor under his rating (can lift, never lower).
- New league file v6. Top QBs: Mahomes 96, Purdy 96, Allen 95, Jackson 93, Burrow 93, Maye 92, Prescott 91, Hurts 90, Daniels 90, Goff 89 … Herbert 83.
- Not matched: Burrow lands 93 (the two injury seasons thin his track record) and Purdy grades at the top on his numbers. No ratings are set by hand.
- Only new franchises get the new ratings.

## Rebuild — Jump In, step 2 of 7: running, blocking, jukes, Jet Sweep, screens (Nov 25, 2026)
Cory tested step 1: passing "felt fine", rings readable, one thumb fine, speed fine; doesn't like the look and finds it a bit boring (art, animation and stadium are step 4); hold-to-lob "wasn't there". Still site-admin only.
- Practice now has three groups: Pass (5), Run (Inside Zone, Toss Sweep, Jet Sweep), Screen (RB Screen, Bubble Screen).
- Runs: tap to snap, the handoff or pitch is automatic, then you have the ball. Hold left/right of the runner to steer; flick sideways (or the Juke buttons) to juke; flick up (or Truck) to lower the shoulder. Leave it alone and he follows the play.
- Blocking is real: linemen lock on and hold as long as their run blocking beats the defender's block shedding; receivers, the tight end and the back find someone to block; blocked defenders can only arm-tackle. Blocks also happen downfield after a catch.
- Jet Sweep: Chase-type receiver in motion at the snap, takes it at full speed around the right end behind the slot, tight end and outside receiver.
- Screens that work: on RB Screen three linemen let the rush through and get out in front; the rushers have to turn and chase. Bubble Screen is a quick throw behind two blockers (good against zone and off coverage, poor against press man, like the real thing).
- Breaking a tackle costs the runner a few steps, so the pursuit can catch up.
- Hold-to-lob: the field now blocks the iPhone long-press menu/text selection that can steal a held finger, and the hint says to keep your finger on the receiver.
- Scripted test player: Inside Zone 5.3 a carry, Toss 6.2, Jet Sweep 4.2, RB Screen 5.3 a play, Bubble 4.4. Rough; final balance is step 7.
- Tests: `src/lib/rebuild/play/play.test.ts` now 10.
- Next: step 3 = a full offensive drive in a real game (play cards, downs, clock, kicking, save after every play, results into the box score).

## Rebuild — Jump In: new controls + step 3, a real game (Nov 25, 2026)
Cory after testing step 2: wants Retro Bowl-style throwing (pull back from the QB, release; usually a lob, tap to switch to a bullet; pull = distance and accuracy), running felt slow and steering/juke "kinda useless", a man-beater over the top was "free eats", the pocket was slow and weak (better/faster QBs should move better), screen linemen should get out and move like real life, players need more detail. "fix that and do next step". Ratings are fine as they are. Still site-admin only.
- Throwing: finger down anywhere on the field, pull back, let go. A line shows the flight and a circle shows where it lands; the circle tightens as you hold the aim. Longer pull = farther, up to the quarterback's arm. Lob by default; the Lob/Bullet button (or a second finger on the field while aiming) switches. A quick tap on a receiver still throws to him.
- Stick (bottom left): moves the quarterback in the pocket, and steers whoever has the ball. Faster, more aware quarterbacks move quicker. Cross the line and the quarterback is a runner.
- Running: full 360° steering with the stick or by dragging on the field, sharper cuts for agile players, a juke now makes nearby defenders bite and lose a step, a little speed lost coming out of it. Juke and Truck buttons stay.
- Defense: man coverage runs with deep routes and contests deep balls harder; the pursuit takes better angles; blitzes get home sooner.
- RB Screen: the three linemen leave one after another and set up a wall, widest man first.
- Players redrawn: jersey shape with shoulder stripes and a number on the back, arms that pump, block, throw and reach, legs and cleats, helmet with shine, stripe and facemask.
- Step 3: "Jump In" button on the Hub's game card starts your real game. You play every offensive snap (pick Pass / Run / Screen and a play, see what the defense is showing, snap). 4th down: Go for it / Field goal / Punt. Your coordinator runs the defense. The other team's drives come back as one line each. "Sim this play" and "Sim the rest of this drive" hand snaps to the coordinator. Every down is saved before the next one, so a game can't be replayed; leaving hands the rest to the coordinators. Score, clock, downs, stats, box score and Watch are the normal ones.
- Not in yet: shorter quarters for played games (it's a full-length game, about 70 offensive snaps; use the Sim buttons), kicking by hand, playing defense (step 5), BB Points (step 7).
- Eleven games played by the scripted test player: 27 points a game, 65% completions, 7.8 yards a throw, 5.1 a carry, 2 sacks, 1.5 interceptions.
- Tests: play.test.ts 12, game.test.ts 3.

## Rebuild — Jump In: getting ready for online head-to-head (Nov 25, 2026)
Cory, before testing step 3: "i want to make it online multiplayer capable so make defense fair and fun to be on. i'm telling you this now so you can make things comply with that before so you don't tangle stuff". His answers: live with both phones at once (one offense, one defense, then swap); real NFL teams; on defense you call the coverage, control one defender and can switch; friends by invite plus ranked Play now.
- Plan is now 8 steps (plan doc section 10): 4 art, 5 defense you play, 6 stars/effects/sound, 7 online head-to-head, 8 balance/tutorial/game length/BB Points.
- Built now: every action in a down is recorded as a list of inputs (step number, side, action). The same list on the same seed replays the same down exactly; tested for all ten plays against all four defenses. This is what lets a down be sent to another phone or checked on a server.
- Rules written into src/lib/AGENTS.md so later steps follow them: both sides are players, each side sees only its own information, ratings cap both sides, online games never touch a Rebuild save.
- Nothing changes on screen from this.

## Rebuild — Jump In: deep balls, motion, hot routes, dive and slide (Nov 25, 2026)
Cory after testing the new controls: likes the pull-back throw; deep shots dropped "80% of the time" even wide open; throwing on the run sometimes went backwards; Jet Sweep should start the receiver out wide; wants motion and hot routes to open the game up; add a dive, and a slide for quarterbacks. Stick size is fine. Still site-admin only.
- Deep balls: the quarterback now puts the ball on a receiver who'll be near where you aimed (the receiver lights up while you aim), deep throws spray less, a ball with air under it can be run down from farther away, and the catch itself is much less likely to be dropped deep.
- No more backwards throws: pulling up the screen calls the throw off instead.
- Jet Sweep: the receiver lines up out wide, comes in motion, and the ball is snapped as he arrives.
- Motion on any pass or screen (and runs where it makes sense): Slot across, Back out wide, Tight end across, Receiver in tight. Tap to snap, he motions, then the ball is snapped. His defender follows him in man coverage and nobody moves in zone, so motion tells you the coverage.
- Hot routes: before the snap, tap one of your backs or receivers and pick Go, Slant, Out, In, Curl, Drag, Flat or Block. The line on the field changes right away.
- Dive (button, or flick down): the runner lays out for the last couple of yards and is down there. A scrambling quarterback slides instead: down where he is, no hit.
- Tests: play.test.ts 15, game.test.ts 3.

## Rebuild — Jump In, step 4 of 8: the look (Nov 25, 2026)
Cory: "the player models and stuff need a bit of a detail upgrade", then "go ahead and continue". Also reported an interception 20 yards past the back of the end zone.
- Fixed: nothing is played outside the field. Players stop at the back line, the quarterback's aim stays in bounds, and a ball that lands past the back of the end zone or over a sideline is simply incomplete.
- Field: mowed stripes with grass grain, end zones painted in team colors with the team name, a midfield logo, yard numbers with arrows, pylons, goalposts, benches on both sidelines, a down marker and a first-down marker on the sideline, stands with fans past each end line, stadium-light shading at the edges.
- Players: turn smoothly instead of snapping, a marker shows who you're controlling (quarterback, then whoever has the ball), the offense celebrates a touchdown.
- Effects: turf kicked up on jukes, dives and tackles, sparks on a truck or a broken tackle, a flash on a catch, confetti on a touchdown, a trail and a real spiral on the ball, a short slow-motion beat on deep catches, touchdowns and interceptions, a pop on the result banner.
- No sound or haptics yet (step 6). Players are still drawn from above; this is detail and motion, not a new art style.
- Tests: play.test.ts 16, game.test.ts 3.

## Rebuild — Jump In: pull-to-throw fixed (Nov 25, 2026)
Cory: "so you just entirely removed the pull to throw?" It was a bug in the previous update: the check meant to block backwards throws had its direction flipped and cancelled every normal pull.
- Pull back and let go throws again, exactly as before.
- Dragging forward (up the field) is never a throw: the quarterback runs the way your finger is going, and stops when you let go.
- The direction rule now lives in one tested function (`slingshot` in play/sim.ts) so it can't flip again.

## Rebuild — Jump In: throws in every direction but backwards; nothing cut off before the snap (Nov 25, 2026)
Cory: pull-to-throw "still doesn't work, now you have to pull from the receivers but it controls at the qb", and across the feature "stuff getting cut off… not having to scroll a little bit to see a part of one sentence".
- Cause of the throwing problem: the no-backwards rule also blocked sideways throws, so pulling to hit a screen or a swing pass moved the quarterback instead. Now only a throw that points clearly backwards is refused. Sideways and slightly-behind throws work. The quarterback only runs on a drag that goes clearly up the field; anything in between does nothing.
- A test now checks that every receiver on every pass and screen play can be thrown to with the slingshot.
- Pre-snap panel rebuilt so nothing is cut off and nothing scrolls sideways: Pass / Run / Screen across the top, plays in a grid, the play's note in full, hot routes in a grid, and Motion and Defense (practice) or Sim play / Sim drive (game) as buttons that fit one row. Headers shortened so they never end in "…".
- Checked on a small phone size (375×667): no cut-off text on the practice or game screens.
- Not done yet: the same pass over the rest of Rebuild's screens.

## Rebuild — Jump In: throw glitches, bigger playbook, new HUD and call sheet, ratings that show (Nov 25, 2026)
Cory sent a screen recording: the aim line "sometimes spazzes and flips" and "it sometimes just throws for me"; the HUD, call sheet, score bug and down marker are "really ugly"; wants "a lot more plays" split into deep/medium/short passes, inside/outside runs and so on; motion is slow and leaves the player useless; agile backs and receivers should steer and juke better; ratings don't feel like they matter on either side of the ball.
- Aim line: it now shows exactly where you're aiming and never jumps to a receiver. A pull that points a little too far back is held at the limit instead of vanishing and reappearing.
- Accidental throws: three causes removed. A quick tap near a receiver no longer throws (only a real pull does). A touch the phone cancels no longer counts as a release. Nothing is thrown while you're dragging the quarterback forward.
- Playbook: 25 plays in six sections. Short (Slants, Mesh, Stick, Drive), Medium (Curl-Flat, Smash, Dagger, Flood, Y-Cross), Deep (Verticals, Mills, Max Shot, Post-Wheel), Screen (RB, Bubble, Tunnel, TE), Inside run (Inside Zone, Dive, Power, Draw), Outside run (Toss Sweep, Stretch, Counter, Jet Sweep).
- Call sheet: section tabs across the top, each play a card with a chalkboard drawing of it, the picked play's note in full, hot routes as a grid, Motion and the Sim buttons in one row.
- Score bug: team blocks in team colors with the score, quarter and clock in the middle, a down-and-distance pill, the yard line, timeouts as bars.
- Controls: bigger stick, a large round Lob/Bullet button, round Juke buttons with Truck above and Dive below.
- Motion: full speed, new shorter motions (Slot in tight, Slot across, Back wide, TE across, WR in tight), and a second tap snaps the ball while he's still moving so he runs his route or blocks with a head start.
- Ratings: faster players pull away more; agile carriers cut harder, juke farther and can juke again sooner; elusive ones make defenders miss more; jump-ball receivers (and taller ones) win more contested catches; better corners trail closer and break on the ball faster; better linemen hold blocks longer; better pursuit runs plays down faster. Each of these is now a test.
- Scripted player over eleven games: about 33 points, 65% completions, 8.1 yards a throw, 5.0 a carry, 2.4 sacks, 1.4 interceptions.
- Tests: play.test.ts 19, game.test.ts 3.

## Rebuild — Jump In: full-screen field with a floating HUD (Nov 25, 2026)
Cory: "the game feels a lot better but i don't like how it takes up only like 70% of the screen, the gameplay should be like 90% at least and the other stuff should feel more like a hud", still detailed.
- The field now fills the whole screen. Nothing sits above or below it any more.
- Score bug floats at the top: a slim see-through bar (teams, score, quarter, clock), with small chips under it for down and distance, the yard line and timeouts.
- Controls float at the bottom corners: the stick on the left, round buttons on the right. Touches go through to the field everywhere else, so a pull can start anywhere.
- Call sheet floats over the bottom and has two sizes. Open: sections, play cards, Ready. Picking a play (or Ready) shrinks it to one slim row: the play (tap to change), Motion, and the Sim buttons. The camera slides so your formation is never hidden behind it.
- Tapping a player for a hot route shows just the route buttons.

## Rebuild — Jump In: Tap to throw setting (Nov 25, 2026)
Cory: wants tap to throw for some cases (screens especially) and a setting to toggle it.
- Gear button in the score bug (practice and games) opens Controls → Tap to throw: Off, Screens (default), Always.
- Screens: a quick, clean tap on a receiver who is at or behind the line throws to him; everything else is a pull. Always: tap any receiver. Pulls work in every mode.
- A tap only counts if the finger barely moved, lifted within a third of a second, and landed on a receiver, so it can't fire from a sloppy pull.
- The choice is remembered on the device.

## Rebuild — Jump In step 5: defense you play (Nov 25, 2026)
Cory: "continue onto next phase now"; defense has to be fair and fun because online head-to-head comes later.
- In a Jump In game you now play the key defensive downs: every third down, anything inside your 20, and the last two minutes of a half in a one-score game. Other defensive downs are still a one-line summary. Fourth downs are never played on defense.
- Call sheet on defense: Man, Zone, Deep zone, Blitz, each with one line on what it gives up. Sim this play / Sim this drive are still there.
- You control one defender. You start as the free safety; tap any linebacker, corner or safety before the snap to take him instead. Down linemen can't be picked.
- Ready, and their offense snaps it a beat later. Their play depends on the down and distance (short yardage leans run, third and long leans pass).
- Controls: stick (or drag on the field) moves your man. SWITCH jumps to the defender nearest the ball. BALL swats at a pass that's arriving (more breakups and picks). TACKLE is a dive tackle with longer reach; miss and he's on the ground for half a second.
- Fair to the offense: you don't see their routes or the open/covered rings. You see your job: a dashed line to your man, or a dashed ring for your zone.
- Blitzing yourself is not a free sack: a lineman or a back picks you up, and how long he holds you depends on his blocking against your rusher's ratings.
- Your team keeps its colors on defense; their offense wears white.
- Practice has a "You play: Offense / Defense" button so defense can be tried without a game.
- Still admin-only. Balance numbers are in src/lib/AGENTS.md.

## Rebuild — Jump In step 6: stars, effects, sound, vibration (Nov 25, 2026)
Cory: "do phase 6 and then group the questions for 5 and 6 together".
- Every player rated 90 or better (not kickers) has one signature ability, picked from his own ratings. Quarterbacks: Cannon, Dime or Escape artist. Backs: Ankle breaker or Bulldozer. Receivers: Burner, Jump ball, After the catch or Route artist. Tight ends: Jump ball or After the catch. Linemen: Anchor. Pass rushers: Game wrecker. Linebackers: Enforcer. Corners: Lockdown. Safeties: Ball hawk.
- Each ability is a small edge in one spot. It works the same for the computer and for both teams, so the other team's stars hurt you too.
- On the field: stars have a gold ring at their feet and a gold "★ Name" tag. When an ability shows up in a play, "★ BURNER" (or whichever) pops over the player with gold sparks and a chime.
- Gear button → Controls now also has Sound On/Off, Vibration On/Off, and "Stars on the field": tap a name to see what his ability does.
- Sound (made in code, no audio files): snap, throw, catch, juke, hits, whistle, crowd cheer for your big plays, groan for the bad ones, a quiet crowd under the play. Follows the phone's silent switch.
- Vibration: light on snap/throw/juke, stronger on catches and hits, a pattern on scores, sacks and picks. Works in the app and on Android browsers; iPhone Safari doesn't allow it.
- Not checked by ear: the sounds were built and run without errors in the preview, but the preview has no speakers.

## Rebuild — Jump In: defense rework and three-play call sheet (Nov 25, 2026)
Cory: defense is "kinda really bad", hard to know what's going on, "just out there chasing the offense around", controls "not user friendly and don't do much"; the play call sheet didn't come back and he was stuck on one play all game; wants only 3 play options that rotate.
- Offense call sheet in a game: three plays every down, always on screen. Usually a run, a quick throw and a deep or medium throw; third and long is all passes; nothing deep at the goal line. The last two plays you called can't come up again, and the plays from the last sheet sit out a down when possible. Motion and hot routes still work. Practice still has the whole playbook.
- That also fixes being stuck on one play: there's no sheet to open or close in a game any more.
- Defense view is turned around: you look from behind your defense and the offense comes down the screen at you.
- Let go of the stick and your defender does his job on his own. You only take over when you move him, so you can't hurt your team by watching.
- One big button that changes with the moment: SWAT when the ball is in the air (timing matters: tap right as it lands), HIT to dive-tackle the ball carrier (it whiffs if he jukes or lowers his shoulder at that moment), SHED when a blocker has you.
- The game moves you to the play: on a throw, catch or handoff you're switched to the defender nearest the ball. SWITCH still does it by hand.
- What you see: a blue ring and pointer on you; a blue line to your man or a ring for your zone; a big gold ring where a pass will land; a red ring on the ball carrier. A one-line hint sits above the button.
- Call sheet on defense says who you are and your job ("Battle, S · deep zone"). Tap it to change player; your choice carries to the next down.
- Fixed: the between-snaps line said "End of half" for a drive that was still going.

## Rebuild — Jump In defense round 3 + team pick screen (Nov 25, 2026)
Cory: can't control the edges and rarely got to blitz; getting fried; defense doesn't feel important; it has to compete with the offense and have a skill gap for online. Cut-off screen: the one to confirm your team.
- You can now be any defender, including the linemen. "You are · tap to change" goes safety → edge → linebackers → other edge → corners. Tapping a player on the field works too.
- Rushing the passer yourself: the blocker holds you; tap SHED in rhythm (about three taps a second) to get free sooner. Mashing faster does nothing extra. Better pass rushers get free sooner, better linemen hold longer.
- Defense is tougher across the board (for the computer too): bot games dropped from about 31 points a game to about 26, completions 64% → 59%. Man coverage was the leak and is tighter.
- "Your play" shows on the result when your defender made the tackle, sack, breakup or pick.
- Team confirm sheet: rebuilt to fit one phone screen; players in two columns; the "Take the job" button never scrolls away.

## Rebuild — Jump In: pick returns, fumbles, camera, auto-switch off (Nov 25, 2026)
Cory: "i should be able to return picks", "add a chance for fumbles", "the camera should move as you run… you throw a 90 yard td you don't even see the end zone", "i don't like the auto switch".
- Interceptions are live: you're put on the man who picked it and run it back with the stick. The offense chases you down. It can go all the way (pick six). When you throw one, the computer runs it back on you.
- Fumbles: any tackle can knock it out, rarely. A HIT that lands makes it much more likely, and so does a runner who lowers his shoulder. A dive sack can strip the quarterback. The defense gets it half the time. Careful ball carriers fumble less.
- Camera follows the ball all the way into the end zone, both directions.
- Auto-switch is off. It's a setting under the gear button if you want it back; SWITCH still works by hand.

## Rebuild — Jump In step 7: online head-to-head, first playable (Nov 25, 2026)
Cory: "go ahead and do 7". His earlier answers: live, both phones at once; real NFL teams; friends by invite plus ranked Play now.
- Where: Rebuild hub → the "Online" button next to Practice, or /rebuild/online.
- Invite a friend: pick a team, get a 5-letter code and a share link. They open it, pick a team, and the match starts on both phones. Invited games don't count on the ladder.
- Play now · ranked: matches you with whoever else is waiting. Counts on the ladder (starts at 1000 points).
- While Rebuild is admin-only: only Cory can make a room or use Play now. A friend can join with his code without being an admin, and gets into that one match only.
- The match: three drives each, taking turns. Touchdown 7, field goal 3, safety 2. Tied after that: overtime drives from the other 35, up to three rounds, then a draw. No clock.
- Each down: 20 seconds to choose. Offense picks one of three plays (and motion); defense picks a coverage and a player. Fourth down adds Punt and Kick. Then the offense taps to snap.
- One phone (whoever made the room) runs the play and sends the field to the other about nine times a second.
- Database: new tables jump_matches and jump_ladder (migration 0282). Privacy page got one new sentence under Games.
- Tested here: the rules, the phone-to-phone messages, and a whole match between two phone-size browser pages on one computer. NOT tested here: the real server functions, the database migration, and two real phones over the internet.

## Rebuild — Jump In online: smoothness, reconnect, fairness (Nov 25, 2026)
Cory: "fix all the stuff you mentioned… i need it ready and smooth and responsive and good".
- The phone that joins no longer feels a beat late: your own player moves the instant you touch the stick, and the other 21 keep moving between updates. Tested with a 150 ms delay each way.
- Dropping out doesn't lose the match: close the app, reload, or lose signal on either phone and it picks up at the last finished down. Opening Online again takes you back into the match.
- If the other player is gone for 40 seconds you can take the win.
- The defense's phone is never told the offense's play.
- The joining phone keeps its own count of the score. If it ever differs from what the host says, the match isn't rated.
- Still not possible here: a test on two real phones, and full protection from someone running a modified app as the host (that needs the server to run the plays).

## Rebuild — Jump In online: entry without a save, clear "not set up" message (Nov 25, 2026)
Cory: "when i try to start the match it says couldn't make the room try again" and "i have to create a rebuild to even get to the online, online should be its own thing".
- Cause of the error: migration 0282 (tables jump_matches and jump_ladder) had not been applied yet; `types.ts` has no jump tables. **Needs Publish in Lovable.**
- Until it's applied, the Online screen now says so in a box at the top and the two start buttons are greyed out. After that, if making a room ever fails, the admin sees the real reason.
- Online has its own card at the top of the Rebuild front page ("Jump In online"), above the franchise saves. No save needed. The button on a save's hub is still there too.

## Rebuild — designed start screen (Nov 25, 2026)
Cory: online "is still hidden… it should just be on the main screen… we need a fully designed starting screen that lets you set up all your stuff and prepare it".
- /rebuild is now a start screen with four parts, top to bottom:
  1. Your setup: your team (tap to pick from all 32, best first), who you play on defense (Safety / Edge / Linebacker / Corner), and a gear button for controls (tap to throw, sound, vibration, auto-switch).
  2. Play online: ladder points and record, Play now · ranked, Invite a friend, and a link to join with a code and see the ladder. If you have a match or room going it shows "Back to your match".
  3. Practice field: opens with your team straight away. No franchise save needed.
  4. Franchise: the save slots, same as before.
- The setup is used everywhere: online starts with your team without asking again, and you start each defensive down as the player type you chose (still changeable every down).
- If you haven't picked a team yet, tapping Play now, Invite or Practice asks for one first and then carries on.


## Trades: picks in grades, sent time, Received/Sent; taxi swap (Nov 25, 2026)
- After-the-fact grades (History): `RetroTradeInput.picks` / `RetroSide.picksIn|picksOut`; picks valued with the dynasty pick curve as of trade day, converted by `pickPoints` (1.01 ≈ 100 pts above waiver, mid 1st ≈ 72, mid 2nd ≈ 38) and counted in then/now package values (chain credit too). trade-history.server.ts loads pick_id/pick_key items (dynasty_pick_assets / hoops_draft_picks / startup). History card lists picks in "gets" and as rows in the breakdown. Test added.
- Deals cards: side Value Grades count picks (`pickValue` on each trade item from the league value board, pick curve fallback). Each card shows "Sent by X · Tue, Nov 24 at 9:42 PM (3h ago)" and when it completed/closed. Received / Sent / All switch at the top of Deals with open counts; empty text per view.
- Taxi swap: `swapTaxi` (setTaxi `replacing`) promotes a taxi player and stashes a rostered one in one move (works with a full roster and full squad; stash rules still apply). `swapTaxiSpot` server fn (daily sports: promote then stash). My Team taxi card: Swap button per taxi player → pick who goes down → "Swap them".

## Trade Alert stories: picks shown and graded long-term in dynasty (Nov 25, 2026)
Cory: the home Trade Alert (Likely for Eli Stowers + a 1st) showed only players and graded Chasin Flowers C on -10.7 pts/wk; the 1st was the best asset.
- Picks were already in the value side of the grade, but never in the story payload or card, and `letterFor` weighted this season's lineup 35%, so giving a player for a pick always looked bad.
- `letterFor(…, dynastyShare)`: dynasty leagues use the long-term read (`grade.dynasty`, picks included) 50%, this season's value 30%, lineup 20%. Redraft unchanged (65/35).
- Story sides carry `receivesPicks` (label + board value, `pickDetails`) and `dynastyLabel` ("Builds for later"…). Summary lists picks. Card shows pick rows with Value Grade and the dynasty label.
- `regradeTradeNews` reads the trade's own items (players + picks, `tradeAssets`) instead of the stored payload. Stories carry `version: 2`; `listTradeNews` re-grades a league's older stories once in the background, so existing alerts update on the next home load.
- Re-grade now runs inline in listTradeNews for stale rows on screen (the background version could silently not run), then reads again; a failed re-grade is marked with regradeError so it isn't retried every load.

## Rebuild — Jump In defense round 4, speed, defense ratings (Nov 25, 2026 evening)
Cory: defense feels 50/50, swatting is hard with the controls, interceptions seem random, there's a delay on the snap, defense after the catch needs to be decent, speed doesn't seem to matter (Tee Higgins burns like Ja'Marr), and Seattle and Minnesota's defenses are rated too low.
- Ball in the air: two buttons. SWAT (safe) and PICK (gamble). One tap and your defender runs to the ball himself; you don't have to steer. How it goes depends on how fast you reacted and where you were standing: beat the receiver to the spot and a swat is nearly always incomplete; a pick usually works if you're there first, and if you're not, you're on the ground and he catches it.
- Before the snap you can drag on the field to walk your defender anywhere on your side: creep the safety down, shade a receiver, show blitz. Tap a defender to take him.
- No wait after Ready on defense: the ball is snapped right away.
- Your teammates take proper angles to the ball carrier after a catch. Short catches turning into long runs dropped a lot.
- Speed counts for more: a 95 pulls about a yard a second away from an average corner; a 90 barely does. Tee Higgins is rated 90 speed and has the Jump ball ability, so he still wins contested deep balls.
- Ratings pack v7: defenders now get credit for how their defense actually played (points allowed, mostly this season). Seattle, Minnesota and Jacksonville are now the top three defenses; the spread between best and worst defense went from 10 points to 17. New saves, practice and online use it; a franchise save you already started keeps its old ratings.

## Rebuild — Jump In online: in-app invites (Nov 25, 2026)
Cory: "i need to be able to send a pop up invite in app to someone cause it's hidden rn so they can't join on their own".
- After "Invite a friend" the waiting room lists your friends (people you follow who follow you back) and league mates, each with an Invite button.
- Invite sends the app's own pop-up (and a push if they have Games alerts on): "Football challenge · Cory wants to play you head to head. Tap to join." It also sits in their inbox.
- Tapping it opens the game directly: they pick a team if they never have, and the match starts on both phones. They don't need to find Rebuild or be an admin.
- The code and share link still work for anyone not on the list.

## Rebuild — Jump In online: invited game got closed before the friend could join (Nov 25, 2026)
Cory: his screen said "That game is over" and the friend's said "the game already started".
- Cause: the Online screen made a second room on its own (it acted on an old copy of the lobby when it was reopened with the "invite" action still in the address). Making a room closed the first one, which was the one the friend's invite pointed at. An answer about the old room then replaced the new one on Cory's screen.
- Fixes: making a room when you already have one waiting now gives you the same room back (same code); the start-screen action is removed from the address once it has run and only runs on fresh lobby data; a status check for an old room can't replace the room you're in; and an invite to a closed room now puts the friend into the host's newer waiting room if there is one.
- Messages are clearer: "That room was closed" (host), "That room was closed. Ask them to invite you again." or "Someone else already joined that game." (friend).

## Rebuild — beta testers (Nov 25, 2026)
Cory: "i wanna add a way to give people access to the beta/current version of rebuild".
- New role `beta` (migration 0284, **needs Publish in Lovable**). Only the site admin can give or remove it. It carries no admin powers.
- Rebuild start screen → "Beta testers" (only Cory sees it): search any account by name or username, Give access or Remove, and a list of who's in now.
- A tester gets the app's pop-up ("You're in the Rebuild beta", opens Rebuild), sees "Rebuild · beta" in their profile menu, and can use everything in it: practice, franchise saves, and hosting online games (Play now, Invite a friend).
- Testers don't see the admin-only Realism check or the Beta testers list.
- Everyone else still sees "Rebuild is coming".

## Rebuild — Jump In step 8: kicks by hand, match settings, BB Points, how to play (Nov 25, 2026 night)
Cory: three drives is fine "but make it editable with a decent bit of settings and maybe even some fun settings", then "now go ahead" on the last phase.
- Kicking by hand: field goals and punts are two taps on a meter (stop the needle in the middle, stop the bar past the line). Longer kicks need more power and a straighter needle; better kickers get more room. In franchise games and online. If you don't tap in time the kicker does it himself.
- Online game settings (friendly games only; ranked stays standard). Whoever made the room changes them in the waiting room: drives each (1–6), where drives start (own 25, midfield, red zone), style (normal, shootout, defense wins), fourth down (punts and kicks, or no kicking), turbo speed, overtime or draws, and time to pick a play (10–45 s). The other player sees "House rules: …" when the match starts. **Needs Publish in Lovable** (migration 0286 adds the settings column).
- BB Points: 10 for finishing an online match, 10 more for winning, first three matches a day, only when both phones agree on the score. Franchise and practice games pay nothing.
- How to play: six short cards (throwing, running, calling plays, defense set-up, defense during the play, kicks and stars). Shows once the first time someone opens the start screen; "How to play" row on the start screen after that.
- Balance: measured, not changed. Bot games: 29 points for the played team, 18 for the computer's; 57% completions; 4.8 yards a carry.


## Nov 25 — Jump In: pass rush chases a quarterback who leaves the pocket
- `play/sim.ts`: rushers come free within a beat once the QB leaves the pocket (`bailed`), and free rushers take an intercept angle. Pocket play unchanged. Rollout sack rate when holding 3.5 s went from 15% to 44% league-wide (3% to 27% behind the Bengals line). Bot game numbers unchanged (29.4 ppg, 3.1 sacks).

## Pro standings: division / conference / league, past seasons; team page spots and seasons (Nov 26, 2026)
- `standings-views.ts` (+ test): `standingsView` (division = feed order; conference/league sorted by win % then wins; NHL by points; soccer by points), `teamSpots`, `ordinal`, `seasonLabel` ("2025-26" for winter sports), `seasonOptions` (now + 9 back), `conferenceWord` ("League" for MLB).
- `listStandings(sport, competition, season?)` now returns ONE season (it mixed every stored season before) plus `season`; past seasons are fetched once from ESPN (`standings?level=3&season=YYYY`) and kept. `getStandings`/`standingsQuery` take `season`.
- Scores → Standings: Division / Conference / League switch (sports with divisions), Season picker; rows link to that season's team page.
- Team page: "2nd in AFC North · 5th in AFC" under the record (computed from standings), and a Division / Conference / League spot row on Overview. Season picker (`?season=`): past seasons load that season's schedule (`teams/{id}/schedule?season=`), with record, home/away, streak and points worked out from it (`seasonRecordFrom`); only Overview and Schedule tabs then (roster/stats/news are current).
- Team page header: name no longer truncates (wraps up to 2 lines, smaller when long); Follow and favorite buttons moved under the record so the name gets the full width.

## Nov 26 — Jump In: offense rebalance, 7 new plays, tackleable returns, tap-anywhere defense, offense-only / defense-only
- `play/sim.ts`: inside runs get a push (median 1–2 → 3–4 yards), blitzing linebacker no longer stuffs every run, safeties hold depth; short throws catch easier, deep shots a little harder, fewer interceptions; man defenders no longer walk up into deep routes; interception returns are tackleable (pick-six 25% → about 8% of picks); bot throws quick plays on time. `TILT` −0.4 → −0.25.
- `play/design.ts`, `play/ai.ts`: 32 plays (7 new), four cards a down instead of three.
- `gameday/play-field.tsx`: on defense the right half of the field is the action button (tap, or swipe up for a pick), a left-side tap switches.
- `live.ts`, `gameday/prefs.tsx`, `hub-extra.tsx`: Both / Offense / Defense switch for franchise Jump In games (`jumpoff`, `jumpdef` modes).
- Tests: 127 pass. No database change, nothing to Publish.

## Nov 26 — Jump In: simming on defense could hand you the other team's offense
- `gameday/game.tsx`: after a simmed defensive down the result card showed over their un-snapped play and the field treated you as the offense, so a tap snapped it with you controlling their quarterback. The field's side now comes from the play on it (`sim.userDef`), the field is locked while a result card is up, and "Sim this drive" stops at a turnover instead of also simming one of your own snaps.

## Nov 26 — Fantasy: lineup saves are faster and can't silently fail or snap back
- `lineup.server.ts` `saveLineup`: checks in parallel; one all-or-nothing write of only the changed spots (was one database round trip per roster spot, with errors ignored); a failed write now says so.
- `hoops.server.ts` `saveHoopsLineup`: lookups in parallel; a failed write restores the day's previous lineup and reports the failure.
- `fantasy-copy.server.ts` `rebuildCopy`: a read after a save no longer receives a copy whose build started before the save.
- `routes/_league/roster.tsx`: saves a snapshot (moves made while saving stay unsaved instead of being dropped); the saved lineup holds on screen until the server's copy matches.
- `engine.functions.ts` `saveTeamLineup`: membership and sport lookups in parallel.
- Not run against the live database from this session; no database change, nothing to Publish.

## Nov 26 — Fantasy: taxi squad on My Team with Taxi Grades, direct swaps, other teams' squads
- New `lib/taxi-grade.ts` (+ test): Taxi Grade = Upside 55% / Runway 25% / Free to hold 20%, with a verdict (keep stashed, promote, last taxi year, cut candidate).
- `dynasty.server.ts` `taxiBoard`, `dynasty.functions.ts` `getTaxiBoard`, `dynasty-queries.ts` `taxiBoardQuery`.
- `components/league/my-team/taxi-squad.tsx` rewritten: section under the bench, Taxi button in the action row, graded sheet. `move-sheet.tsx`: Send to taxi squad / Swap with a taxi player from any lineup player. `routes/_league/roster.tsx` wiring; works on other teams (view only).
- `whats-new.ts` line added. No database change, nothing to Publish. Not run against the live database from this session.

## Nov 26 — Dynasty: Race to the 1.01 tracker (live)
- New `lib/pick-race.ts` (+ test) and `components/dynasty/pick-race.tsx`; `dynasty.server.ts` `pickRace`, `dynasty.functions.ts` `getPickRace`, `dynasty-queries.ts` `pickRaceQuery`; `rookie-order.server.ts` `computeRookieBases` returns season totals.
- Shown on Dynasty HQ → Rookies (every team) and compact on league home. Counts the week in progress from live scores; refreshes every 30 s while games are on.
- `whats-new.ts` line added. No database change, nothing to Publish. Not run against the live database from this session.

## Nov 26 — Race to the 1.01: opens in place from league home
- `components/dynasty/pick-race.tsx`: "Full race, every team" on the home card opens the full race in a sheet on the same screen (it used to send you to Dynasty HQ → Rookies and wait for that whole screen). The full card shows "Adding up the season…" while loading and a Try again line on failure instead of a blank spot.
- `dynasty.server.ts` `pickRace`: if the live read fails, the race still shows through the last finished week.

## Nov 26 — Race to the 1.01: easier to find
- New screen `routes/_league/pick-race.tsx` (/pick-race); League menu → Dynasty → "Race to the 1.01" (`league-menu.ts`, icon in `_league/route.tsx`); link row at the top of Standings; home card moved to right under the matchup hero and shows a one-line bar while loading or on error instead of nothing.

## Nov 26 — Race to the 1.01 would not load: lighter server read
- `superlatives.server.ts` `buildSuperlativesInput(leagueId, { lean })`: the rookie order and the race skip trade history, the draft what-if, pickups/drops and draft results. `rookie-order.server.ts` uses it (also speeds up Dynasty HQ's projected order and the commissioner Lineup watch).
- `lineup.server.ts` `getScoreboard`: each team total now carries `best` (best possible lineup so far).
- `dynasty.server.ts` `pickRace`: the live week is one read of the scoreboard's saved copy instead of pricing every roster in the same request. Cache key bumped to v2.

## Nov 26 — Race to the 1.01: no more waiting on "Adding up the season"
- `dynasty.server.ts` `pickRace`: the exact season numbers build after the reply and are saved; until they exist the screen gets a quick version from the standings (`raceQuick`, `building: true`) and re-asks every 6 s. `rookie-order.server.ts`: waiver-level points (three weeks of every player's projections) are cached a day.

## Nov 26 — Race to the 1.01: chance at the first pick
- `pick-race.ts` `simulatePickRace` (+ tests): 3,000 play-outs of the rest of the regular season using players left this week, the remaining schedule and each roster's current projection. `dynasty.server.ts` `pickRace` runs it; `lineup.server.ts` `getScoreboard` totals carry `bestLive` / `bestPre`.
- `components/dynasty/pick-race.tsx`: each row shows the chance at the 1.01, players left this week, and for playoff-spot teams the chance to miss the playoffs.

## GOAT Ladder new formula: site-admin preview (Nov 26, 2026 night)
Cory asked for the audit fixes as a preview on the Big Balls league before anything changes. `goat-ladder-v2.ts` (pure, tested in goat-ladder-v2.test.ts) next to the unchanged `goat-ladder.ts`:
- `seasonResult`: winners'-bracket tracing (losers knocked out, consolation/3rd-place ignored, best-seeded pair when the last week has more than one live game; an unfinished app season needs a single game left). Only finished seasons count for longevity, Sacko, playoff trips, regular-season #1.
- Hardware scaled by difficulty (teams ÷ playoff spots ÷ 2, 0.75–1.5); title-game win not also a playoff win. Winning = win % with half the all-play luck removed (17) + margin (8). Scoring vs each season's average (12) + top-5% weeks (3). IQ only from parts with data, scaled to 25 (no fake neutral; app-season trades graded via tradeRows). Longevity 1/finished season + 1.5/good season. Short careers shrink toward the league average. Tiers by place (top 10% Pantheon …). Prime = best 3 straight finished seasons.
- `goatCompare` → per-manager rank/score change and plain-words reasons. `getLore` returns `goatPreview` (lore cache key v13). History → GOAT Ladder shows a Current / New formula switch to the site admin only (`goat-preview.tsx`: what's different, movers with arrows, "was X (#N)", why it changed, record vs whole league, best 3 seasons, full new breakdown).
- Not in this pass: multi-season dynasty trade/draft value (audit L) and following owners instead of franchises (M).

## Fewer false health pushes (Nov 27, 2026)
Cory kept getting "Event feed stopped updating: TENNIS" every hour or two overnight and "Live scores are stale: 2 of 8".
- Tennis: the tour feed went empty after the season's last tournament; an empty answer never replaces the stored board, so the old tournament stayed "live" forever and the job polled its details every minute. Pure `event-feed-health.ts` (tested in tests/event-feed-health.test.ts): `settleBoard` marks an event finished 36 h past its end date (applied to built and stored boards in getEventBoard); `staleFeeds` only counts a detail whose event is still live on its board (`isRealStall`) and marks the rest finished.
- Stale games: `sweepStaleLive` now asks each leftover live game's own summary (today/yesterday, up to 8) when its board didn't refresh it (`gameRowById`).
- Alerts: live-data issues must last 12 minutes before a push (`SETTLE_MS`, first sighting in health_alerts_sent `seen:<key>`, cleared when the issue goes away); the push names the games / feeds. Job failures still push right away.

## Nov 27 — Jump In: go-route exploit closed, receivers get open on their breaks, catch animations
- `play/sim.ts`: man defenders run with deep routes and a once-a-play release decides whether the receiver gets behind them; route breaks shake the defender; receivers work to open space after the route ends; deep zone runs with the deepest man; deep balls into a defender on top or a bracket are picked or broken up; hands in traffic count less deep; the bot checks down instead of forcing deep throws. Catch styles (dive, jump, one hand, toes in, traffic, stride) are reported and drawn in `gameday/draw.ts`.
- Blind go lob to WR1 (Dallas): 56% / 30 yards an attempt → 27% / 13. Bot games: 25.9 ppg, 70% completions. 127 tests pass. Nothing to Publish.

## Player card return date, faster card, "Final" rows, instant lineup totals (Nov 29, 2026)
- Player card: `injuryReturn` in getPlayerDetail (status board row + own open injury_stints start → injuryOutlook; the week = his team's first game on/after the return date). With no timeline and the player on IR, the NFL four-game IR minimum gives the first week he's allowed back (games counted from his first day on the report). Shown as an "Expected back" box under the badges (`ReturnLine`).
- Card speed: membership/sport, week/player reads start together; the Sleeper week outlook (2.5 s), app projection (2 s), news (1.5 s) and the return read (1.5 s) are capped (`capped`: past the cap the card answers with a fallback and the work finishes in the background, filling the shared caches for the next open).
- Played already: `isDone` / `FinalTag` in live-player-meta. Rows whose game is over get a gray background, a gray edge and a solid "✓ Final" pill where the projection was (My Team rows, full roster, bench tiles, matchup cells).
- Lineup edits: My Team's projected total, the "+/−" change and the win odds move as soon as you make a move (`projShift` = draft starters' live projection − server copy's), not after save + reload.

## Player card showed the last player first; Depth card read as a limit (Nov 29, 2026)
- `playerDetailQuery` overrides the app-wide same-league placeholder: a card only keeps its own player's data while refreshing, never the previously opened player's.
- My Team → Depth: "1/1" was healthy players / players at that position on the roster (taxi and IR aside), which Cory read as a 1-TE roster limit. Now "1 of 1" with "healthy / on your roster · not a limit". There is no per-position roster limit in the app outside drafts.

## Whole roster screen redesign + taxi squad (Nov 29, 2026)
Cory: "ugly… keep all the roster visible… doesn't include taxi". `FullRoster` (my-team/lineup-row.tsx): each group has a labelled header with a colored dot and filled/total count; starters sit in one rounded panel; bench and IR players are small cards two across (`FullTile`: photo, position color bar and label, team, injury tag, points or projection with a Final / Live / Proj label; open spots are dashed "Open bench spot" cards; IR cards are red-edged). New Taxi squad group (gold-edged cards with the Taxi Grade letter; tapping opens the taxi sheet) via the `taxi` prop fed from `taxiBoard` in roster.tsx. Still stretches to fill the phone; scrolls only on very deep rosters. The main My Team bench tiles (`BenchTile`) are unchanged.
- Player card Schedule tab (Nov 29, 2026): this week's row uses the card's league projection (same as My Team); later weeks are the Sleeper week feed scored with league rules, labelled as an early outside projection.

## BB look-ahead projections; whole roster on one screen; Taxi Grade scale fix (Nov 29, 2026)
- Look-ahead: pure `projection-ahead.ts` (tested in tests/projection-ahead.test.ts) + `projection-ahead.server.ts`. Every night after midnight ET (on Mondays once the Monday 12 AM projection-moves update has run), the reminders job builds one week per run of the weeks after next (up to 6, never past Week 18) with the full model (`projectAheadRows` → rebuildCore with `ahead`: same usage/target-share/role/matchup layers, data through this week, that week's opponent). Today's injury tag fades with distance (`futureStatus`: Q/D healthy; Out → Q the week after, then healthy; IR out until four games missed, counted from the open injury_stints start, then Q, then healthy). Stored per week in lab_cache `proj-ahead:v1:<season>:<week>` (keys `p<playerId>`), never in player_projections_app. Player card Schedule: this week = league projection, next week = saved app run, later = look-ahead, all league-scored; a week not built yet falls back to the outside feed and is marked "Est.".
- Whole roster: tighter rows, IR and taxi share one two-column block ("IR · Taxi squad") so a 9/11/3/4 roster fits one phone screen for screenshots.
- Taxi Grade: values now go through `toTradePoints` (same 0–10,000 scale as rookie picks, which the grade compares against); raw market values sat lower and pulled every stash's Upside down.
- No-role rule (Nov 29, 2026): rebuildCore zeroes a non-K/DEF player with no games logged all season (seasonGames) once dataWeek ≥ 4, unless Sleeper's weekly projection (anchorPoints) has him above 0.5 (contribution 'noRole'). Cory: Brandon Aiyuk projected after a mid-season signing.
- Return dates from news (Nov 29, 2026; pure injury-timeline.ts, tested in tests/injury-timeline.test.ts): when ESPN's report has no return date, the player card reads the newest news item (45 days) that states one (a week range, 'at least N weeks', months, a named week, season-ending, practice window opened) and quotes it; 'placed on IR' items date the IR stint when injury_stints has none, so the four-game IR minimum can be shown. Order: team date → reported timeline → typical range for the injury → IR minimum.

## Admin-only alerts (Nov 29, 2026)
Notifications → "Admin only" (site admin only; server fns re-check has_role admin): Someone opens the app (back after 2+ h away, batched per minute, once per person per 2 h, admins skipped), New sign-ups, New leagues (test leagues skipped), New feedback (on by default), Daily summary (9 AM ET: yesterday's active people, sign-ups, leagues), App health (on by default; health-alerts.server now sends only to admins who keep it on). Pure rules admin-alerts.ts (tested in tests/admin-alerts.test.ts), I/O admin-alerts.server.ts (prefs in site_settings admin_alerts keyed by user id, state in admin_alerts_state), checked every minute from refresh-news (adminAlertsTick, reads only rows created since the last run, max 10 min back). Delivered through notify(…, "league_announcements"), so that category and quiet hours apply.
- Taxi board (Nov 29, 2026): each player carries `live` (this week's points, stat line, game label from rosterWithPoints); My Team's taxi section and the taxi sheet show the game line + stat line and points (refreshing every 30 s while one is playing). Start bar now uses this week's league projections (pre-game) and ignores starters projected ≤ 1 (out / bye), which had made every rookie read "He'd start for you now".
- taxiBoardQuery keeps placeholder data only for the same team (Nov 29, 2026: Cory saw his own taxi squad on a rival's My Team while it loaded).
- Game-day inactives (Nov 29, 2026, Cory: Bowers and Denzel Boston ruled inactive but still Questionable): injury-news.ts `statusForPlayer` reads one player's status from an item naming several (clause by clause: "McConkey active, Bowers inactive"; "Meyers and Bowers were inactive") and from the summary when the headline has no status ("Brock Bowers: Missing first game of career" / "Bowers (knee) is inactive…"). New Out wording: inactive, will/won't have, will sit, sitting out, missing N games, out Sunday night; "X active" clears. applyNewsStatuses now handles items with up to 12 players. A second Google News query (INACTIVES_FEED) catches inactive-list posts every minute.
- Box scores (Nov 29, 2026, Cory): box-score-order.ts boxScoreSortColumns — football categories sort by their main stat (yards, then TDs; tackles; INTs; kicking points; punts), basketball by minutes then points, baseball/hockey/soccer keep the feed order (batting order, lines, lineups); BB Score only breaks ties.

## Race to the 1.01: tap a team for its best possible lineups (Nov 30, 2026)
rookie-order.ts `bestLineupDetail` (spot by spot: player or waiver fill; bestWithReplacement now wraps it) and seasonTotals records `weeks` (per finished week: actual, best, picks, starters). computeRookieBases returns `weeks` + `players` (names), saved in the race build (key now pickrace:v4, so the first read after Publish rebuilds). dynasty.server `pickRaceTeam` (server fn getPickRaceTeam, any member) = saved weeks + this week so far from the team's saved lineup (IR/taxi excluded). Race rows open `TeamBreakdownSheet`: season max / scored / left on bench, then each week's best lineup with slot, player, started or bench (bench points in gold), waiver-level fills explained; link to the roster.

## 1,000-row cap was cutting off weekly stats (Dec 1, 2026)
Cory's Race breakdown showed waiver-level fills and 0s for players who played. Cause: trade-history.server `loadFacts` read player_stats / player_projections for 150 players at a time with `.limit(10000)`, but Supabase returns at most 1,000 rows, so most weeks were missing. Now paged in a fixed order (player, week, source). Affects everything on loadFacts: Race to the 1.01 / rookie order max points, trade grades, superlatives, lore trade values. team-strength.server's stats read had the same cap; now uses the new `paged-read.ts pageAll`. Race build key → pickrace:v5 (rebuilds once). The breakdown's "so far" week is hidden until one of the team's games has started. Known: ~50 other reads use .limit(5000+) and may need the same check.
- Dec 1, 2026 audit: every read that asked for 2,000+ rows (89 of them in 47 files: badges, Big Baller cost totals, admin insights/activity, injury history, knockout, lab daily, live fantasy, cards/packs/binders, card trades, brackets, predictions, projections, waivers job, write-diff, college refresh…) now goes through `pagedQuery(query, max)` (paged-read.ts): same result as `.limit(max)` but in 1,000-row pages, since Supabase never returns more than 1,000 rows per request.
- Restored transactions.server voteOnTrade (league veto votes), dropped by commit 03170f8 while engine.functions still calls it; it was failing the type check.

## Fantasy home redesign (Dec 1, 2026)
Cory approved a mockup (Design canvas "BB Sports Fantasy Home: new layout"): less scrolling, less clutter. `routes/_league/index.tsx` FootballDashboard is now: matchup hero (premium EngineHero tightened: 40px scores, compact WinBar, no glow) → cards that need you (trade offers, injuries, finale, etc., only when present) → `HomeTiles` (2-across `HomeTile`s: PlayoffRaceTile, PickRaceTile, ProjectionMovesTile, PackReadyTile; each hides when it has nothing) → `HomeTabs` Standings / Activity / News / More (choice remembered on the device, `bb-home-tab`). Standings = EngineStandings + rivalry strip; Activity = ActivityFeed + trade archive; News = trade alert, week awards, recap, breaking news, league news, announcements; More = My Day, Playoff League card, dynasty card, League Pulse, composite, player rankings, projection accuracy. Removed from home: EngineMyTeam (bottom nav has My Team), the full PickRace/ProjectionMoves/PackReady cards (tiles open them). The desk two-column split is gone (one centered column). New: components/league/home/home-tile.tsx. This look (borderless bg-card tiles, segmented tabs) is the template for the rest of Fantasy.
- Matchup timeline (win-history-sheet.tsx) reworked Dec 1, 2026: chart zooms to the real swing (min 40–60%), you drag on the chart (cursor is an overlay, the memoized chart never redraws while dragging), 'What moved it' shows the last real move at or before the cursor (fixed height), Biggest swings tiles jump to a move, Earlier/Later move buttons, one summary line.

## Dec 2, 2026 — Mock drafts go weekly, with risers and reasons
- Editions: one per sport per week (new every Tuesday, Eastern), keyed by `weekKey`; monthly editions stay in the history list. `src/lib/scouting.ts`, `src/lib/scouting.server.ts`, `src/lib/scouting.functions.ts`.
- Each edition stores what changed against the one before: summary, risers/fallers with reasons, who entered/left, rookie-order movers (`compareEditions`). Dynasty read (`rookieDigest`) and league breakdown (`leagueMockDigest`, `changes`).
- Screen: `src/components/draft-night/scouting-screen.tsx` (What changed, For your rookie draft, Movers, Your league this week, admin "Rebuild this week's mock").
- Nightly: board refresh picks the stalest board over four days old; `real-mock.server.ts` keeps import progress four days.
- Tests: `tests/scouting.test.ts` "weekly editions".

## Dec 3, 2026 — Trade deadline countdown
- `src/lib/trade-deadline.ts` (+ `tests/trade-deadline.test.ts`): states, time-left label, reminder marks.
- `src/lib/transactions.server.ts`: `tradeWindow` returns `closesAt`; daily-sport leagues use their own week; `tradeDeadlineReminders` (called from `refresh-reminders`).
- `src/lib/engine.functions.ts` `leagueTradeDeadline`, `src/lib/engine-queries.ts` `tradeDeadlineQuery`.
- `src/components/league/trade-deadline.tsx`: home tile + Trades banner (`routes/_league/index.tsx`, `routes/_league/trades.tsx`).

## Dec 3, 2026 — Trade offers expire on their own
- Setting `trades.offer_hours` (default 48): `src/lib/league-settings.ts`, `src/lib/engine.server.ts`, `src/components/league/settings-form.tsx` ("Offers expire after"), rules image row.
- `src/lib/transactions.server.ts`: offers stamped with their closing time, `expireStaleOffers`, late accepts refused; `src/lib/notify.server.ts` `notifyTradeExpired`.
- `src/components/trade/offers-tab.tsx`: "Expires in …" on open offers, Expired label.
- `src/lib/trade-deadline.ts`: `OFFER_HOURS`, `offerExpiry`, `backfillExpiry` (tested).

## Dec 3, 2026 — Rookie pick values by class
- `src/lib/pick-values.ts` (+ `tests/pick-values.test.ts`): market pick prices per class, class shape from the weekly mock, non-linear curve.
- `src/lib/dynasty.server.ts`: `refreshDynastyValues` saves market pick prices; `pickCurves`; `listPickAssets` prices from the curves; overview returns `pickNotes`.
- `src/lib/scouting.server.ts` `latestStoredEdition`; `src/routes/_league/dynasty.tsx` Picks tab note; value board cache key v3.

## Dec 3, 2026 — Sent trade stayed in the builder
- `src/routes/_league/trades.tsx`, `src/components/trade/offer-builder.tsx`: draft changes build on the newest draft; cleared after sending and on Reset; saved drafts expire after 12 hours.

## Dec 3, 2026 — Commissioner "set best lineups" speed
- `src/lib/lineup-commish.server.ts`: run on the server after the reply (`startBestLineups`), reuse loaded teams, four teams at a time, no board rebuild in the run; board returns `job`.
- `src/lib/engine.functions.ts` `commishSetBestLineups` returns the run ticket; `src/components/league/commish-lineups.tsx` follows it.

## Dec 3, 2026 — Dynasty HQ loads from saved copies
- `src/lib/league-copy.ts` (+ `tests/league-copy.test.ts`), `src/lib/league-copy.server.ts`: version-tied saved copies.
- `src/lib/dynasty.server.ts` (overview split), `src/lib/dynasty.functions.ts` (rankings, forecast, report, rookies through copies), `src/lib/team-strength.server.ts` `leagueStrength`.
- Phone: `src/lib/dynasty-queries.ts` (5 min, re-ask while refreshing), `src/lib/persist-cache.ts` (Dynasty HQ kept on the device), `src/lib/engine-queries.ts` (roster moves refresh Dynasty HQ).
- Migration `0288_dynasty_data_version.sql`.

## Dec 4, 2026 — Rookie Research Center, phase 1 (storage)
- Plan: Claude doc "BB Sports — Rookie Research Center Plan".
- `src/lib/prospects.ts` (+ `tests/prospects.test.ts`), `src/lib/prospects.server.ts`, `src/lib/prospects.functions.ts`.
- Hook `src/routes/api/public/hooks/refresh-prospects.ts`; migration `0289_prospects.sql` (tables + two schedules, college charting included).
- `src/lib/pff.server.ts`: college linemen/defenders stored per player.
- Admin: `src/routes/_league/admin_.prospects.tsx` (Admin → App health → Prospect data).

## Dec 4, 2026 — Prospects phase 2 + board fetch job
- `.github/workflows/prospect-board.yml`, `scripts/prospect-board/fetch.mjs`, `src/lib/prospect-data/*`; `real-mock.server.ts` `importFromFile`.
- `src/routes/prospects.tsx`, `src/components/prospects/prospects-screen.tsx`; reads in `prospects.server.ts` / `prospects.functions.ts`; view rules in `prospects.ts`.

## Dec 4, 2026 — Prospects: wider pool + written reads
- Pool: `scripts/prospect-board/rosters.mjs`, `src/lib/prospect-data/cfb-rosters.ts`, `prospects.server.ts` `widenPool` / `reloadCollegeCharting`.
- Reads: `src/lib/prospect-profile.ts` (+ test), `src/lib/prospect-report.server.ts`, migration `0290_prospect_reports.sql`; shown on the prospect page ("The read", "Against the class") and as a line on each board row.

## Dec 4, 2026 — Prospects: past classes, players like him, grade v2
- `scripts/prospect-board/past-classes.mjs` + `task: past` in `.github/workflows/prospect-board.yml`; data in `src/lib/prospect-data/past-classes.ts` (2,023 picks, 2019–2026).
- `src/lib/prospect-comps.ts` (+ `tests/prospect-comps.test.ts`); `prospects.server.ts` `pastPlayers` / `compsFor` / `pastClass`; `prospects.functions.ts` `getPastClass`.
- `src/lib/prospect-grade.ts` v2 weights (tested against 2019–2023 drafts).
- Screen: "Players like him" on the prospect page, new Past tab.

## Dec 4, 2026 — Prospects phase 4: compare, stock, watchlist + alerts, My board
- `src/lib/prospect-tools.ts` (+ `tests/prospect-tools.test.ts`), `src/lib/prospect-tools.server.ts`; functions in `prospects.functions.ts`; daily alert step in `prospects.server.ts` `prospectsTick`.
- Screens: `src/components/prospects/prospect-tools.tsx`, `prospect-bits.tsx`; tabs and buttons in `prospects-screen.tsx`; `vs` + new tabs in `src/routes/prospects.tsx`.
- No migration: lists live in `lab_cache` rows `prospect-user:<id>`.

## Dec 4, 2026 — Prospects public (NFL), mock fixes, dynasty layer, past-charting test
- Public: `prospects.functions.ts` (public reads, `prospectsSignedIn`, live switch), `prospects.server.ts` (`prospectsLive` default on, `prospectDetailCopy`), screens, `launch-reset.tsx`, `nav-history.ts`, `live.index.tsx` tile, link on the mock screen, `whats-new.ts`.
- Mock: `scouting-screen.tsx` (app theme), `scouting.ts` `teamHauls` order, `pro-draft.ts` receiver wording.
- Reads: `prospect-report.server.ts` (reasons, research from memory), `prospect-profile.ts` (`cleanResearch` fromMemory, verdict-first `quickRead`).
- Dynasty: `scouting.ts` / `scouting.server.ts` rookie id, `prospects.ts` `espnId`, `prospect-tools.ts` `leagueFit` / `myLeaguePicks`, `prospect-tools.tsx` `LeagueCard` / `LeagueHome`.
- Grade test: `pff.server.ts` `fetchCollegeWeek`, `prospect-backtest.ts` (+ test), `prospect-backtest.server.ts`, admin page section.

## Dec 4, 2026 — Lineup change log (commissioner)
- `src/lib/lineup-log.ts` (+ `tests/lineup-log.test.ts`), `src/lib/lineup-log.server.ts`; logging in `lineup.server.ts` `saveLineup` and the empty-starter fill; sources passed from `lineup-commish.server.ts`, `espn-roster-sync.server.ts`, `baller.functions.ts`; `engine.functions.ts` `getLineupLog`.
- Screen: "Lineup changes" in `src/components/league/commish-lineups.tsx`. No migration.

## Dec 4, 2026 — Trade offer card: gets and sends per team
- `src/components/trade/offers-tab.tsx` `TradeCard`: one block per team, yours first, "get" and "send" columns, wrapped names, waiting-on line for 3/4-team deals.

## Dec 5, 2026 — My Team: playoff weeks, taxi projections by week, faster team switching
- `src/lib/lineup.server.ts` (`leagueLastWeek`, `getTeamMatchup` clamp, `taxiWeek` in `getTeamWeek`), `src/lib/engine.functions.ts` (week info through the playoffs).
- `src/components/league/my-team/taxi-squad.tsx` (`weekLive`), `src/routes/_league/roster.tsx` (taxi week numbers, background preload of other teams).

## Dec 5, 2026 — Wrong IR tag from a teammate's news
- `src/lib/injury-news.ts` (`statusForPlayer` IR rule, `namesSomeoneElse`; tests in `tests/injury-news.test.ts`), `src/lib/news.server.ts` (`applyOfficialStatuses` clears stale headline-set tags).

## Dec 7, 2026 — Whole roster screen reworked as a position team sheet with picks
- `src/components/league/my-team/lineup-row.tsx` (`FullRoster` view switch, `TeamSheet`, `SheetLine`, `PickLines`, `FullPick`), `src/routes/_league/roster.tsx` (`fullPicks` from the dynasty overview).


## Dec 7, 2026 — Notifications open what they're about
- Cause: the phone app only opens a notification's screen when the notification carries a field named `targetUrl`. We were sending the link under a different name, so every tap just opened the app.
- push.server.ts now sends `targetUrl` (full bbsports.app address) built from each notification's existing link.
- League notifications (trades, record watch, playoffs, recap, rivalries, rule votes, scores, announcements, trophy room, draft order, roster moves) now also carry their league; the app switches to that league when the link opens (launch-reset.tsx LinkLeague, notification-style.ts splitPath for taps inside the app).
- The "away 15 minutes, back to the start screen" reset no longer runs after a fresh page load.
- Tests: inLeague (busy-window.test.ts), splitPath (notification-style.test.ts).
- Needs a device check: tap a notification with the app in the background, and again with the app fully closed.

## Dec 8, 2026 — Scouting hub, Phase 1 (tab swap, switch, gold menu)
- Football dynasty leagues: the Trades tab reads Scouting from the week after the trade deadline (or after the regular season if there is no deadline) until the rookie draft is finished. Rule: src/lib/scouting-hub.ts (tests/scouting-hub.test.ts).
- New home screen: src/components/scouting/hub-home.tsx. Your rookie picks as gold chips, then six rows (My Picks, Rookie Board, Mock Draft, This Week, My Board, Class History). Rows open the existing Prospects screens and the league rookie mock for now.
- Scouting / Trades switch at the top of the tab when trading is open; trade links and notifications always open the Trades side; offer count shown on the switch and as a line on the hub.
- Not built yet: league-fit rankings, My Picks cards, Teams, the new league mock, This Week games, draft queue loading, class grades (Phases 2 to 7 of the plan doc).

## Dec 8, 2026 — Whole roster sheet sorted by points
- Each position on the team sheet now lists players by points scored (once their game has started) or projection, highest first. Taxi players stay last; the gold bar still marks starters.

## Dec 8, 2026 — Scouting hub, Phase 2 (Rookie Board)
- New screen from the hub's Rookie Board row: the class ranked three ways (This league, My team, Overall), gold tier lines, position filter, and a "why" list when a rank is tapped. Math: src/lib/rookie-fit.ts (tests/rookie-fit.test.ts).
- A prospect's page now shows his three ranks for your dynasty league.
- Not back-tested against past classes yet (the plan calls for it before trusting the league adjustments).

## Dec 8, 2026 — Scouting hub, Phase 3 (My Picks, Teams)
- My Picks: one card per rookie pick you hold with the mock's player there, your three best targets who should still be available, where the pick ranks in value among the draft's picks, and a Shop button (when trading is open) that starts a trade offer with the pick in it. Traded-away picks listed below.
- Teams: every team in draft order with its picks and short positions; tap a team for a read of each position (Short / Set / Deep, count, age) and who the mock gives it.
- Gold menu: My Picks and Rookie Board rows open the hub's own screens, a Teams row was added, and pick chips show "via" correctly.

## Dec 8, 2026 — Scouting hub: everything on its own screens, more detail
- Every row and player link in the hub now opens inside the hub (Mock Draft, This Week, My Board, Class History and the player page), with the hub's own top bar. No more jumps to the older screens with the sport tabs.
- Hub home: your four position rooms (Short / Set / Deep), the league's rules line, a "Top of your board" strip of eight players with photos, and the week's movers under the menu.
- Rookie Board rows show class year, size and mock team; the "why" drawer adds his one-line read and four season stats.
- My Picks: photo, school, NFL mock slot, landing note and grade for the mocked player; photos and a reason line on each target.

## Dec 8, 2026 — Scouting hub, Phase 4 (league mock)
- Mock Draft screen: Run it (Quick run, You pick) and Projected (the written mock that existed). Results by round with Value / Reach tags, your haul graded, Again / You pick / Share (text).
- 200 mock runs on the phone feed "still there" percents: My Picks targets and mocked player, and "usually goes between 1.02 and 1.04" plus your chances at each pick on a player's page.
- Math: src/lib/rookie-mock-sim.ts (tests/rookie-mock-sim.test.ts).

## Dec 8, 2026 — Scouting hub review fixes and Phase 5 (This Week)
- NFL mock: a team with a top tight end no longer spends an early pick on one (the Browns / Jamari Johnson case). Shows from the next weekly mock.
- Rookie Board: star and add-to-my-board buttons on every row.
- My Picks: each pick shows its 1 to 99 Value Grade.
- Mock Draft: Share sends an image of your haul (saves the image, then falls back to text, where the phone can't share files).
- This Week: coming college games with the prospects in them (time, TV, bowl name), each prospect's last game line, a Starred filter, then board movement.

## Dec 8, 2026 — Scouting hub, Phase 6 (My Board)
- My Board is now the hub's own screen: start from My team or This league, drag to reorder, tap a player for New tier / Note / Don't draft / His page / Remove, star from the same drawer, add a player by search.
- Load into draft queue: puts your board into your rookie draft queue in your order, skipping don't-draft players. It only finds players once rookies are in the player pool (after the NFL draft); until then it tells you there's nothing to load.
- Not built: the after-the-NFL-draft landing-spot re-rank and risers/fallers (needs April's results).

## Dec 8, 2026 — NFL mock: outside needs check, depth chart roles, injuries
- This week's saved mock rebuilds once after a rules change instead of waiting for Tuesday.
- The draft feed's list of each team's open needs now lowers positions it leaves off.
- The mock reads who actually holds each job (the depth chart idea: recent share of the work) and each player's health. An injured star keeps his job; a healthy name who isn't playing counts for less; a plain starter carrying the work fills the spot.

## Dec 8, 2026 — Rookie draft checks, draft room intel, back-test, menu
- Rookie draft: won't start with a pick that has no slot; only this class's rookies can be picked; a pick traded during the draft goes to its new owner on the clock; the class builds after the NFL draft even if the feed's season label lags, and leaves out last year's rookies.
- Draft room: each rookie shows college, class year, size, BB grade, board rank and a one-line read, in the list and on the confirm sheet.
- Back-test of the rookie value curve against 2019-2023 classes: holds through round three, slightly low on day three; left as is (it also prices picks in trades).
- League menu's Scouting entry opens the hub in football dynasty leagues.

## Dec 9, 2026 — Gibbs "Out" fix, Race for the 1.01 card
- Injury tags: a headline about leaving a game no longer marks a player Out for the next one, and the official report overrules a headline-set tag after 18 hours (IR excepted).
- Matchup screen: when the two teams playing each other are first and second in the race for the first rookie pick, a "Race for the 1.01" card shows both season totals, the gap, what this week has added, who is on pace to hold the pick at week's end, and the waiver-level points still to be added for spots nobody can fill.

## Dec 10, 2026 — Growth: see where sign-ups come from
- Links into the app can carry a tag, e.g. bbsports.app/prospects?src=reddit. The tag is kept with the account at sign-up.
- Admin → People: "New sign-ups by week" for the last 8 weeks, split by tag, invite, or unknown.
- Privacy page updated (new "How you found us" line, date bumped).

## Dec 10, 2026 — Approve the week
- Creator Studio, content calendar: a second button, "Approve the week", fills in, draws and approves every X post for the next 7 days in one go. Each then posts by itself at its own time. Posts about one day's games (last night, tonight, live, top pulls) are only done for today.

## Dec 10, 2026 — Player card: Value this season
- A new card on every NFL skill player's card: value now (1 to 99), change since week 1 and over the last four weeks, season high and low, a line chart you can tap week by week, and an "Every week" table.
- Dynasty | Redraft switch (Dynasty first in a dynasty league). Dynasty has a 1 QB / Superflex switch. Redraft shows his position rank and that week's points.

## Dec 10, 2026 — Value this season, second pass (Cory's review)
- Faster: finished weeks only, built once a week, saved per position, kept on the phone; a placeholder shows while it loads.
- New scale: 55 = last startable player at the position, with a tier word and position rank beside the number.
- Dynasty line now covers the whole season (weeks before Nov 17 are dashed estimates) and moves up to 8 points for how he is playing.
- Controls: full-width Dynasty | Redraft switch, 1 QB / Superflex under it, drag across the chart or use arrows to read a week, "What the number means" and "Every week" buttons.

## Dec 10, 2026 — Whole-roster sheet sorted by season average
- Each position now lists players by points per game this season (league scoring), not this week's score or projection. The average shows on each row. PlayerRow gained optional seasonAvg (lineup.server.ts, from the earlier weeks already loaded).
- Later the same day (Cory: "this layout is good, just change the order"): rows look as before (no average text, old footer). Order inside a position is starters, bench, IR, taxi, each by season average.

## Dec 10, 2026 — More dynasty taxi settings
- League settings > Dynasty & taxi: "Taxi moves during the season" is now Open / Limited / Locked. Limited gives each team a set number of moves (1 to 20); a swap is one move; the offseason is free.
- New switch "No going back to taxi": a player a team moves up can't go back on that team's taxi.
- Taxi eligibility adds "First 3 yrs".
- The taxi screen shows moves left, turns Promote off at zero, and says why a player can't go back. Rules page, dynasty guide and the AI league snapshot list the new rules.

## Dec 11, 2026 — League median, points wildcard, IR rules
- Season & playoffs: "League median game" switch and "Points wildcard" (last 1 or 2 playoff spots by points). Standings show combined records, "vs median" records and a WC badge; playoff odds, the bracket, the 1.01 race and the rookie order all follow. Matchup screen shows a live "League median" card.
- Roster: "Who can go on IR" (IR only / Out or worse / Doubtful or worse / Any injury tag) and "Healthy players must leave IR" (blocks adds and claims until fixed). My Team warns when a player on IR no longer qualifies.

## Dec 11, 2026 — Contracts & salary cap
- League settings > Dynasty & taxi > Contracts & salary cap: switch, cap, minimum salary, longest contract, rookie deal length (3 default), dead money %, re-sign premium, franchise tag.
- Dynasty > Cap tab: your cap room bar, every contract, expiring players with Re-sign (pick seasons, price shown vs the last deal) / Tag / Let go, the league cap table (tap a team for its books), commissioner salary edits, and "How contracts work".
- Hard cap on adds, claims (when placed and when they run), trades, re-signs and tags. Claim sheet says the bid becomes a 1-season salary.

## Dec 11, 2026 — Batch: league-scoring values, Sleeper import, auto-sub, team value chart
- Value this season: redraft line now uses the league's own scoring (custom scoring is scored from raw stats) and QB24 as the bar in superflex.
- Basketball/hockey/baseball points leagues get the league median game and points wildcard.
- League creator: "Move a league from Sleeper".
- Season & playoffs: "Allow auto-sub"; My Team: Auto-sub switch.
- Dynasty > Teams: Roster value by week chart.

## Dec 11, 2026 — Batch: votes that change settings, public league page
- Rules > League votes: "Change a setting if it passes" picker; a passed vote changes the setting by itself.
- Leagues > commissioner tools: "Public standings page" switch with a copyable link (bbsports.app/l/<league id>).
- Leagues > commissioner tools: "Practice copy" (football dynasty/keeper).
- GitHub: "Phone screens" check with pictures of the signed-out screens after every push.

## Dec 11, 2026 — League menu rework, phases 1-2
- League menu: search box, Your pins (gold tiles, Reorder), a star on every row, shorter rows, Your account starts closed.
- Home: a row of your pinned screens under the matchup card, ending in "All".
- Roster value chart: tap a team for its breakdown.

## Dec 11, 2026 — League menu rework, phases 3-5 (first pass) + matchup fixes
- League menu: "This week" live tiles. Home: Standings, Waivers and Cap tiles. Shortcut chips on Players, Scores and My Team.
- Matchup: team records under names; "what you need" waits until 40% of starters have kicked off.

## Dec 14, 2026 — Speed & native-feel pass
Full log: docs/speed-pass-log.md. Plan for a later move off Median: docs/capacitor-migration-plan.md.
- Launch: the code a phone must load before anything shows is less than half what it was (927 KB to 423 KB gzipped); League Home needs half as much on top.
- Site Admin > search "speed": four switches, each Off / Admin only / Everyone, all starting Admin only. Keep saved screens after a Publish · Open from the saved sign-in · Start pop-ups and watchers after the first screen · Keep app code on the phone (app worker).
- Speed readout (Site Admin switch, as before): now shows cold start or reload, each step of the launch, code on phone, the biggest wait and the middle of the last 10 launches. Tap it for the list.
- Fonts come from the app itself; nothing is fetched from Google before the first paint.
- Player card, win-history chart, admin menu, share sheet and card pop-ups load when first opened (the player card is fetched in the background right after the screen is up).
- Taps: no double-tap wait, no text selection when holding a button, a light tap on bottom tabs in the app, a success tap when a trade offer is sent.
- App worker reworked so it can never show a page from an older Publish; still does not run in the iPhone app.

## Dec 14, 2026 — Speed follow-up (whole app + live)
- Speed readout: times every screen (until its content shows), back, tabs, sheets and saves. Tap it: launches → slowest 20 → recent. New "live:" line during games (how far behind plays, scores and fantasy points are).
- Three more switches (Site Admin, search "speed"), all starting Admin only: load the other tabs' data ahead of time · saves show at once (lineup, add player, chat) · faster live updates during games.
- Lineup save: re-sends by itself if the signal dropped; the server finishes it in fewer steps.
- Waivers, Dynasty HQ, Cards, Games and My Day start loading on touch. Watchlist star flips at once.
- Images load as they come into view.

## GOAT Ladder new formula: three fixes, still a site-admin preview (Dec 22, 2026)
Checked on Big Balls and Big Balls Dynasty; Cory approved all three. `goat-ladder-v2.ts` only, the live ladder is untouched:
- Manager IQ: a missing draft / lineup / trade grade earns this league's average for that part (half credit when nobody has one), with the fixed 10 / 8 / 7 split. Before, no data = 0 of 25 and a single trade was scaled up to all 25.
- Rings (15) and finals losses (6) are flat; only playoff trips scale with how many teams make it.
- Pantheon, Immortal and Dynasty need a title; without one the ceiling is Playoff Threat.
- Lore cache key not bumped (same shape, and the old copy keeps History opening at once): a saved copy shows the old preview once, then rebuilds behind it.
- Plan: switch the league over after this season's title games.

## GOAT Ladder: switch to make the new formula public (Dec 22, 2026)
`goat-formula.functions.ts`: site_settings `goat_formula_v2` ({ live }), site admin only to set, any signed-in member can read, off by default. The card with the button is at the top of History → GOAT Ladder (site admin only). On = every league sees goat-ladder-v2 in the normal ladder (sorts, full screen, how it's scored, career links); the admin keeps "Compare to old". `goatPreview.v` (GOAT2_VERSION) marks which rules built a saved copy: a copy from before the last rule change is never shown as the live ladder, the old one stays up until the rebuild lands. Raise GOAT2_VERSION whenever the v2 scoring changes. No launch note was added to What's New (that posts to Discord).

## Basketball gameplay pass (Dec 22, 2026 night; Cory: "sticky… switching is really bad… defense clunky… shot meter hard to see… dribble move doesn't do much… free throw does a layup")
- **Free throw bug:** `sim.move()` had no branch for a free throw, so it fell into the lay-up code and glided to the rim. A free throw now pins his feet. A person who doesn't touch SHOOT for 8 seconds at the line has it go up for him (`ftIdle`).
- **Feel:** ACCEL 60 / BRAKE 88, extra for the steered player (`THUMB`); the stick reaches full speed at 58% of its travel and its base follows the thumb (practice.tsx `STICK_FULL`). Brushing a teammate costs 30% of your speed (it was 85%, same as running into the other team). `BODY` 2.2 ft and the on-ball gap never under 2.6 ft so bodies stop overlapping.
- **Switching:** `IN.swap` = man on the ball first, then next nearest to the ball. `IN.take` (new, also over the wire) = take a named defender; the screen sends it on a tap. After a pass a defender who isn't steering follows the ball (`follow`).
- **Defense:** CONTEST with no shot up sets `Ent.hands` (hands up: bothers the look, quicker jump, slower feet) and only leaves the floor when a shot is going up. A steered on-ball defender gets part of the computer's pull to the guard spot. Blind STEAL: low odds, long stun, 17% foul; timed STEAL unchanged in spirit.
- **Shot meter:** `.nbp-meter` in styles.css, driven from the frame loop in practice.tsx off `shot.t / ideal / pw / gw`. Windows are wider (shot.ts `SHOT`), jumper 38 steps.
- **Dribble moves:** `MOVES` (hesi, cross, burst, back) picked from the stick against the rim direction, `Ent.mk` + `Ent.burst`; player3d.ts poses each one and has a lower ball-handler stance with the off arm in front.
- **Smoothness:** court3d steps the picture down when frames run under about 45 a second (was 30) and remembers the level on the phone for two weeks (`bb-hoop-quality`).
- Snap flag byte in net.ts now carries hands / in-a-move / move kind: both phones need the same build.
- Not verified on a real phone or two real phones online.

## Basketball round 2 (Dec 23, 2026; Cory: "smooth 3/10, I want a 7/10": meter hard to read, switching, who you are, rebounds reset at half court, passing, handle makes no difference, ratings don't matter, animations, player looks, arena)
- **Shot meter** (`.nbp-meter`, practice.tsx): 24×132, gold band always at 76% of the bar, `data-in` = good / best / late colours the bar AND the SHOOT button (`.nbp-shoot`), a light buzz on entering gold. The closing ring on the floor is off (court3d) so there is one cue.
- **You**: `.nbp-you` gold chip with a pointer, gold floor ring (`markMat`), a gold burst when the controlled player changes (`wasMe`).
- **After a make** `inbound()` puts the ball under the far basket (y = len − 9) with teammates still coming up; defenders don't go past y 33 (41 on the ball) unless pressing (`ai.defend`). Dead-ball pause 80 steps. Rebounds and steals were already live.
- **Camera**: in the backcourt it looks 15 ft ahead of the ball, and the basket behind the ball handler is hidden while the camera is behind it (`hoops[]`).
- **Passing**: `sim.passTarget(e)` is the one rule for who PASS goes to (stick inside a wide cone, else best look minus pick-off risk); court3d rings him. Pass speed 42 + (pas − 70) × 0.4 ft/s.
- **Ratings**: `topSpeed` slope 0.11 and handle keeps 72–96% of it with the ball; move distance, burst and cooldown scale with handle; a person with a handle under 64 can lose it on a move; defenders slide by `pdf`; shot.ts `judge` scales the timing bonus by the shooter's rating (`touch`) and windows are 1.2 + (r − 50)/14. PASS / MOVE / STEAL buttons print the rating.
- **Bodies** (player3d.ts): head 0.95 scale (was 1.17), shoulders 0.133 H, slimmer waist, shorts end above the knee, shoes 1.03. Rebound pose (two hands to the ball, then chin it) via `grab`.
- **Sound** (`hoopSfx` in rebuild/gameday/sound.ts): dribble on the rig's real bounce (`Rig.bounces` → `court.takeBounces()`), swish, net, rim, squeak, slam, horn, swell, ooh.
- **House lights**: crowd material and per-row dim are darker so the floor stands out.
- Still open: deeper animation work (lay-up/dunk variety, contact, celebrations), crowd figures, arena dressing. Not felt on a real phone.

## Basketball round 3 (Dec 23, 2026, Cory: "do all that stuff" = animations, player look, arena)
- Bodies no longer share a spot in the air (`bodies()` keeps a smaller room for airborne players; the shooter is never the one moved).
- Hands about 20% smaller, eyes smaller (player3d.ts).
- Arena (arena3d.ts): the board over center court shows the live score, quarter and clock (`Arena.setScore`, called from court3d every frame, repaints only on change) with a ribbon ring under it; eight banners in the rafters at each end; the haze over the floor brightens and takes the home color as the crowd gets loud.
- Sound: `hoopSfx.organ` (home team bringing it up, about one trip in five) and `hoopSfx.chant` (DE-FENSE, visitors' trips).
- Looked at frame by frame and left alone: the jump shot (dip, set point, release, follow-through reads right). Not reworked: lay-up/dunk variety, defensive slides, celebrations, crowd figures.

## Basketball round 4 (Dec 23, 2026, Cory: "the only way to really score is by iso… passing and ball movement needs to be better so you can actually get open… dunks more frequent… more arcade")
- **Cause:** with no play called, teammates stood on their spots ("Spread"), so nobody ever got open. Scripted thumbs: going one on one scored 1.36 a trip, moving the ball 1.21. Now about 1.40 and 1.53.
- **Off the ball** (ai.ts `offenseSpots`): about every second somebody may cut (`Ent.cut`, `sim.startCut`), a wing and corner trade places, and a passer often cuts after he throws it (`throwBall`). `iso` keeps everyone still. A cutter's man reacts late (`Ent.late`, shorter for high IQ / on-ball defense), and quick passes in a row (`sim.swing`) make each receiver's man later.
- **Help defense:** a drive inside 15 ft always draws a helper, which is what leaves the kick-out open.
- **Passing pays:** passes are faster, a person's passes are 30% less likely to be picked, a set catch-and-shoot has a 30% wider gold window and up to +7 points of chance after three quick passes (people only; the computer keeps the old 1.2).
- **Alley-oops:** `sim.canLob` (moving at the rim, a step on his man, nobody home, legs to dunk) turns PASS into a lob (`Ball.lob`); he goes up to meet it and dunks by himself.
- **Dunks:** `dunkReach(a, ht)` in shot.ts replaces "82 inches or a freak within 4.6 ft": take-off distance 0 to 7.8 ft from athleticism, height and finishing. Contested dunks answer to the rim protector (defTerm × 2.2) and can be blocked.
- **On fire:** three makes in a row by one player until he misses: +4 points of chance, wider window, 6% quicker, fire on him and the ball (`Ent.hot`, `hot` event).
- **Steal mashing:** each blind reach within 2.5 s of the last has half, a third… of the odds and leaves him off balance longer.
- Speeds up about 7%, higher dunks, bigger camera hit and floor shockwave, callouts (ALLEY-OOP, POSTERIZED, ON FIRE, BROKE HIS ANKLES). Green rings mark open teammates (court3d `openRings`).
- Online: the player flag number now also carries on-fire (512) and cutting (1024). Both phones need the same build.
- Computer vs computer: about 115 a team per 48 minutes, dunks about 14% of shots (7 in a 12-minute game).

## Basketball: new players behind a switch (Dec 23, 2026)
- **Settings → Players: Classic / New (test)**, saved on the phone (`bb-hoop-players`, mocap.ts), default Classic. It changes looks only: the sim, results and online play are the same, and two phones can differ. Swaps mid-game (`court3d.sync` keys on `realReady()`); the body file (184 KB) downloads only when New is picked.
- **Movement** (`mocap.ts`, `mocap-data.ts`): CMU recordings for walk, jog, run, dribble, backpedal, slide, stances, jump shot and crossover, driven by real stride length. 9 in 10 players shoot right-handed (Classic players are all left-handed). Dunks, lay-ups, blocks and rebounds are still the hand-made poses on the new bodies.
- **Bodies** (`body-data.ts`): MakeHuman CC0 mesh; the jersey's arm and neck holes are cut out of the texture (`alphaTest`). About 7,600 triangles a player; the whole scene went from 562k to 694k triangles, draw calls about the same.
- How both files are made, sources and terms: `scripts/rebuild-nba/mocap/README.md`.
- **Pause fixed for everyone:** in basketball the pause button left the game with no menu, and Leave game did nothing after a back swipe. `usePause` only works inside `GameScreen`, so the button is its own component (`PauseButton`).
- **Save this game** in the pause menu: a small JSON file (`play/tape.ts`); `playTape(text)` plays it back step for step. It stops matching when the sim's rules change, and says so.
- **Home teams whose color is white** (Brooklyn, San Antonio) wear their dark color at home; both teams were in white.
- Tried and put back: fewer long twos and slower close-outs for the computer. Scoring fell from 114 to 100 a team. Measured today: computer teams take 29% of shots from mid-range, and almost no threes with 4+ feet of room.
- Not verified: a real phone's frame rate, two phones online, real headshots on the new heads (made-up test photos were used).

### New players, second pass (Dec 23, 2026, Cory: "that jumper looks terrible, the animations overall need work")
- **Jump shot** is no longer the recording: `SHOT_KEYS` / `shotAt()` in player3d.ts, a table of coached form (dip, lift, set, release, snap, held follow-through) keyed to the sim's own lift and release, so the ball and both hands always agree. The recorded `jumper` clip is unused.
- **Hands:** forearms turn the palm over (`palmR/L`) and wrists bend toward the palm (`bendR/L`). Before, wrists only nodded sideways and no palm ever faced the rim, floor or ball. Any pose that still sets `wristR/L` is converted.
- **Lay-up:** the knee on the shooting side drives (it was the wrong one), ball up on the fingertips, off arm guards. **Dunk:** cocked behind the ear, slammed, one- or two-handed, then his weight hangs off the rim (`sag`). Defenders chop their feet and work their hands while they wait.
- All of it only on New (test); Classic is unchanged.

### New players, third pass: they look like themselves (Dec 23, 2026)
- Headbands, sleeves and tights were handed out at random by player id. They now come from each player's line in `play/looks-data.ts` (574 players). See `docs/player-appearance.md`, which is also the handoff for My Career.
- `gameday/hair.ts` builds hair (16 styles), 3D beards, headbands and goggles to fit the head: one extra mesh a player.
- Builds come from real height and weight (`buildOf`), shaped part by part in `shaped()`; new face paint (`paintFace`).
- Only on New (test). Classic unchanged.

### Basketball: the New picture (Dec 24, 2026)
- `gameday/picture.ts` holds it all: a small glow pass and a color finish (`Picture`), the arena's own reflections (`arenaEnv`), and wood worked out in the floor's shader (`WOOD_HEAD`: boards, grain, gaps, worn varnish), and `Flames` (fire and sparks round a hot player's feet, one draw each). The switch itself is `gameday/look.ts`, so the settings screen never loads 3D code.
- Picked in the game's settings, "Picture: Classic / New (test)" (`bb-hoop-look`). Default is Classic and nothing about Classic changed. Read when the court is built, so it starts with the next game. The practice gym always uses Classic.
- New only: LED boards, ribbon, scoreboard, lamps, shot clock, fire and bursts are brighter than white so they glow; shaped seats, stitched padding with round edges, an aluminium board frame, a lacquered rim, a pebbled ball.
- Slow phones: `stepDown` at quality 2 drops the glow and color and puts ordinary brightness back (`Arena3D.plain`). New remembers its own quality (`bb-hoop-quality-new`), so testing it never lowers Classic.
- Color rule: the finish must not move skin tones. Checked against Classic on the same frame.

### Post Agent: how the fun TikToks are chosen (Dec 26, 2026)
- On Dec 25 the Random Week Bracket went out three times (slots 11, 12, 13), twice as the same bracket. One was planned; Blind Rank and Fleece or Fair couldn't be made and both fell through a fixed list of four backups that never looked at what had gone out.
- `src/lib/post-agent-rotation.ts` replaces the weekday list and the backups. Every pick comes from all 15 fun templates: those that suit the day, longest wait first. Never twice in a day; three days apart, then two, then one if nothing else can be made; otherwise the slot is left empty.
- A planned template is skipped at writing time if a video already made is too close to it. Informative backups go longest wait first.
- Bracket: position (RB, WR, QB, TE) and weeks change every episode. Blind Rank: position changes every episode and moves on when a position has no fresh players. Fleece or Fair tries six starting points instead of one.

### App Spotlight: 17 features (Dec 26, 2026)
- The daily app promo went from 4 features on a weekly loop to 17: Build a Baller, Trade Calculator, Career Path, Body Map, Higher or Lower, Compare, Perfect Season, BB Score, Mystery Player, Mock Draft, Spin Draft, Injury Report, Stat Match, Game Page, Blind Ladder, Prospect Board, Stat Leaders.
- One a day through `SPOT_ORDER` (app-spotlight.ts), so nothing repeats for 17 days, and then in its next sport. Backdrop, colors and ending change on their own cycles.
- Recorded live and signed out in `scripts/post-render/capture.mjs`. Test one: `node scripts/post-render/capture.mjs <feature> <sport> <dir>` (DEBUG=1 saves a picture of a failure).
- `post-agent-spare.ts`: after two failed recordings the post switches to a spare feature instead of being lost.
- Left out: Start/Sit (the explanation reads badly on video), rookie landing spots (compares a rookie to himself, see /draft-night Fantasy), NBA mock draft (none published yet), football Career Path (obscure names), anything that needs an account (leagues, cards, Stubs, most of the Lab).

### Rookie landing spots, and an account for the promo videos (Dec 26, 2026)
- Draft Night read a rookie as sitting behind himself: after the draft he is on the team's roster too. `beforePick` (pro-draft.ts) takes out him and anyone drafted after him, matched by ESPN id. The stored copy's key went to `prodraft:v2`.
- `showcase.ts` / `showcase.server.ts`: the account App Spotlight will record signed-in screens with. No password anyone knows; the Post render workflow on main gets a short session by proving itself with GitHub's signed token (`{ action: "showcase" }`). Fixed id. Earns no BB Points; its packs are real rolls that are never saved; it has the demo account's limits.
- Its league is the site admin's dynasty league copied with made-up team names (`makePracticeLeague(..., { showcase })`), marked is_test_league, copied again when it's ten hours old.
- `scripts/post-render/look.json` + the `look` job: change the id to photograph those screens onto the `showcase-look` branch. Public repo: no screens with real members on them.
- Never record a signed-in screen that shows other members (leaderboards, trades, chat, open rooms).

### App Spotlight: which features (Dec 26, 2026)
- Rotation cut to the 12 that people play along with or argue about, 14 days a round; Perfect Season and Blind Ladder go twice. On the bench (`SPOT_BENCH`): Prospect Board, Injury Report, Mock Draft, Stat Leaders, Game Page. Why, with numbers, is in the comment on `SPOT_ORDER`. Small sample (32 videos, none over 900 views): check again after two weeks.

### Glitchy TikToks (Dec 28, 2026)
- All five Dec 27 videos had it: between cards the screen went black for 1 to 6 frames, and Go Nuclear laid a white flash over a near-black screen (it came out gray). Now a card change is one clean cut (`swap_script` in lib/frame.py, `deck_script` in lib/info.py) and a hit lights up a gold glow behind the content.
- Never fade one card out before the next is on screen, and never cross-fade two cards (the text doubles). Things that come in at the start of a scene slide or scale; they don't start invisible.
- Perfect Season: the invite no longer lands on the roster, empty rows line up, names fit. Would You Rather: the note sits under the card. Go Nuclear: no ceiling shown when it's under the projection. App Spotlight films the season being played, and takes every picture with animations finished.
- `render.sh` now stops a bad video: `lib/layoutcheck.py` (words covered or cut off) before the render, `lib/videocheck.py` (black gaps, flashes, an empty first second) after it. The post then shows the reason as its error and isn't posted.
- App: `.g-sweep` left a gray streak on every game result card (the animation snapped back to its start); Perfect Season's score box jumped whenever a win streak started or ended.
