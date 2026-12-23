# BB Sports — Context for Claude

Read this first, then read `AGENTS.md` files (root, `src/lib/`, `src/components/*/`) before editing. Those hold the binding architecture rules.

## 1. Product
BB Sports (bbsports.app / ballsff.com) — native-feeling sports app (web + Median.co native wrapper):
- **Live scores** (`/live`): sub-second scoreboards, box scores, play cards, win probability, BB Score, live fantasy projections. NFL, NBA, CFB, soccer, MLB, NHL, UFC, F1/NASCAR/golf/tennis.
- **Fantasy leagues**: redraft, dynasty, keeper, Knockout (guillotine, NFL only), daily sports, college (FBS). Draft rooms, waivers/FAAB, 2–4 team trades, custom scoring (incl. TE premium), ESPN history import, power rankings, GOAT Ladder, lore.
- **The Lab** (`/lab`): prediction engine (Breakout / Buy Low / Sell High), Start/Sit, streams (D/ST, K, playoff schedules), graphs, Trade Calculator. Grouped into workspaces (`lab-workspaces.ts`).
- **Creator Center** (`/admin/creator`): private creator ranking boards, admin approval, weighted consensus, research explorer, client-side canvas graphics.
- **Stubs**: games-attended log with badges (games, races, tournaments).
- **Start** (`/start`): the two-card Fantasy / Live chooser with Set default / Ask me each time (`entry-preference.ts`). The Nov 2026 "smart hero + launcher" screen was tried and pulled; its data layer (`start-home.ts` pure, `start-home.functions.ts`) is kept for a future concept but no screen renders it.
- **Ask the Big Baller** (`/baller`): Claude-powered fantasy helper over the app's own data (`baller.ts`, `baller.server.ts`, `baller-tools.server.ts`); daily limits + monthly spend cap.
- **Player Cards** (`/cards`): Cards 2.x — packs with shown odds, Moments, sets, rotation switch (`cards.ts`, `packs.ts`, `card-gl.ts`).
- **BB Points v2** (`/points`): 100 levels in 13 tiers, challenges, streak savers, earn guide (`points.ts`), weekly quests and milestones (`points-goals.ts`), weekly board; Live Picks are free calls (`live-picks.ts`). Predict "plays" with stakes sit behind the `predict_enabled` switch.
- **Gameday** (`/rebuild`, behind the launch switch `rebuild-flag.ts`): the section's name since Dec 23, 2026; the address and the code folders still say rebuild. Tabs Home, Rebuild, Career, Play Now, You (`components/rebuild/app/hub.tsx`). **Rebuild** = franchises in four sports, saves on the phone. **Play Now** = play one game yourself: computer, online, ranked with monthly seasons, friend (`src/lib/gameday/`, `src/components/gameday/`). **Career** = one player from high school to the Hall of Fame, admin only while it's built (`docs/career/`). Where Gameday is open it has the Games spot in the main tabs and the daily games live in `/points?tab=games`.
- **My Day / My Week**, Rivalries, Discord auto-posts, and the Creator Studio content calendar with X auto-posting.

Owner/site admin: Cory Rines. Only he has admin; creators never get admin powers. Anything posted app-wide by creators needs admin approval.

## 2. Stack
- TanStack Start v1 + TanStack Router + React 19, Vite 8, TanStack Query v5 (Nitro build is a beta version).
- Tailwind v4 via `src/styles.css` (semantic tokens only — never hardcode colors like `text-white`, `bg-[#...]`).
- shadcn/Radix UI, lucide icons, Recharts, three.js (body map), dnd-kit.
- Backend: Lovable Cloud (Supabase Postgres, auth, storage, realtime). Server runs on **Cloudflare Workers (workerd), not Node** — no `fs`, `child_process`, Node-only libs.
- Routing is TanStack file routes in `src/routes`. Never add react-router-dom. Never edit `src/routeTree.gen.ts`.
- `createFileRoute("/path")` must be a plain string — NEVER `createFileRoute("/path" as never)` or any cast. A cast breaks the route generator and the whole preview stops updating. New route files register themselves on the next build; type errors about an unknown path go away then.

## 3. Code layout & conventions
- `src/lib/*.ts` pure math (tested with `*.test.ts`, Vitest).
- `src/lib/*.server.ts` server-only I/O.
- `src/lib/*.functions.ts` `createServerFn` wrappers (Zod-validated) — the only client→server bridge.
- `src/routes/api/public/*` cron/webhooks; verify caller (`requireJobToken` + `runJob`, leases).
- Auth'd server fns use `requireSupabaseAuth` middleware; admin client (`client.server.ts`) only inside handlers after role checks (`has_role`, `can_access_creator_studio`).
- Loaders: `queryClient.ensureQueryData` + `useSuspenseQuery`.
- Never edit auto-generated: `src/integrations/supabase/{client,client.server,auth-middleware,auth-attacher,types}.ts`, `.env`, `supabase/config.toml`.
- Migrations: `drizzle/migrations/` (Lovable applies these; add each new file to `meta/_journal.json` with a matching `meta/NNNN_snapshot.json`). `supabase/migrations/` is legacy — don't add to it. Every public table: RLS on + policies + grants. Roles live in `user_roles`, never in profile metadata.

## 4. Key modules
- Live projections: `live-projection.ts` (2-min drill, comeback, clock-kill, OT, possession/red zone), `live-injuries.ts` (injury from play text, by athlete ID).
- NFL projections: `projection-selection.ts`, `projection-context.ts`, `projection-layers.ts`; factors auto-disabled if `checkFactors` shows they hurt accuracy.
- Prediction engine: `prediction-engine.ts`, context `prediction-context.ts` (teammate returns, QB changes by archetype — never a blanket backup-QB downgrade). Starter-value floors for sells; pull-depth bands.
- Knockout: `knockout.ts` (pure), `knockout.server.ts`; result written to `knockout_results` before roster release; Tuesday rollover cuts idempotently.
- Trades: `trade-lab.ts`, `trade-multi.ts`, `trade-scale.ts` (public 1–99 Value Grade only), canvas export `trade-card` renderer.
- League lore / GOAT Ladder: `league-lore.ts`, `goat-ladder.ts`; ESPN history (football + basketball) via stable team IDs.
- Power rankings / team strength: `team-strength.ts`, `playoff-odds.ts`.
- Notifications: always `notify()` / `notifyDigest()` in `notify.server.ts`. Categories = columns on notification_preferences (Player Cards alerts use `cards`).
- Device cache: `persist-cache.ts` allowlist (never live/draft/chat/waivers/trades/admin).

## 5. Gotchas
- NFL fantasy week = `currentWeek()` (Tue 12 AM ET, held until MNF final). Never `nfl_state.week`.
- Weekly jobs run Tuesday 12 AM ET after MNF (rankings, forecasts, power rankings, knockout cuts).
- Match players by IDs (ESPN id / feed id / athlete id), **never names**.
- Projections must match across Lab, My Team and matchups for the same league/week; preserve each league's custom scoring.
- `public_lab_snapshots` trigger rejects backwards-week updates.
- Canvas exports: fixed colors + CORS-safe image cache, or exports go black / lose photos.
- Never auto-sign-out; only explicit Sign out.
- No "add to home screen" UI. Only exception: `get-app-banner.tsx` for signed-out mobile web visitors.
- No cash/betting/casino language. Ranking edits are site-admin only.
- Legal pages (`privacy.tsx`, `terms.tsx`) must be updated (and the dates in `app-config.ts` bumped) when a feature sends data somewhere new or changes what BB Points/Cards can do.
- Matchup screens: all starters fit on one phone screen; bench scrolls below.
- Every sport reuses football's screens/flows via adapters.
- Public `/lab` must never import admin HQ models.
- Never expose chat/DM contents in admin insights.
- ESPN cookies (SWID / espn_s2) live only in `league_espn_credentials` (service-role only).

## 6. Secrets
Stored in Lovable Cloud secrets, never in code or logs. Browser config only via `import.meta.env.VITE_*`; `process.env` read inside server handlers only.

## 7. Commands
- Tests: `bunx vitest run` (or `bun run test`); CI runs tests + typecheck on every push
- Typecheck: `tsgo` (or `bun run typecheck`)
- Packages: `bun add` / `bun remove`

## 8. Working style with Cory
- Give full, detailed summaries and plans (don't shorten).
- Plain language; he's not a developer.
- Keep copy direct — no corny/filler wording.
- New notable features: add a line to `RECENT_HIGHLIGHTS` in `src/lib/whats-new.ts`.
