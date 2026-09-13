# Multi-League Platform: Isolation, League Creation, and Site-Owner Admin

## What this fixes

Two confirmed problems in the current code:

1. **Every new signed-in user automatically gets their own "Big Balls" and "Test League"** (`ensureUserLeagues` in `src/lib/engine.server.ts`). This breaks league isolation.
2. **Anyone who knows the PIN can grant themselves the global commissioner role** (`claimCommish` in `src/lib/account.functions.ts`). That role currently unlocks commissioner tools everywhere.

## Locked decisions (from your answers)

- No auto-leagues. New users get nothing until they create or join a league.
- You stay commissioner of your existing league. Members, teams, rosters, chat carry over untouched.
- You get full admin access to every league on the site, starting read-only with an explicit edit mode you toggle on when you want to change something. This lives behind commissioner settings.
- Security gets tightened so nobody can accidentally (or deliberately) end up with commissioner privileges.

## The work

### 1. Remove auto-league creation
- Delete the auto-create behavior from `ensureUserLeagues`; it becomes a plain "list my leagues" read.
- New signed-in users with no leagues land on a simple **Create or Join** screen instead of being dropped into a fake league.
- Your existing Big Balls league, Test League, members, teams, rosters, chat, and history stay exactly as they are — nothing is deleted or reset.

### 2. Create / join leagues for any signed-in user
- **Create a league**: name, team count (8–14), and the locked defaults (snake draft, full PPR, QB/RB/RB/WR/WR/TE/FLEX/DST/K + 6 bench + 1 IR, rolling waivers). Creator automatically becomes that league's commissioner.
- **Join a league**: enter the league's invite code, claim an unclaimed team. Invite code is visible to the league's commissioner in settings.
- League switcher (already built) becomes the hub: your leagues list, plus create/join buttons.
- Every operational table is already scoped by `league_id`; this pass verifies each screen only ever reads the active league.

### 3. Two separate kinds of power (the security core)
- **League commissioner** — comes only from `league_members.role = 'commissioner'` for that specific league, checked server-side on every privileged action. Being commissioner of one league means nothing in another.
- **Site admin (you)** — a new `admin` role in the roles table, granted only to your account directly in the database. No PIN, no self-serve path, no UI that can grant it.
- **Remove the PIN self-grant** (`claimCommish`) entirely. The old PIN unlock becomes just a convenience "show/hide commish tools on this device" toggle — it never grants any role.

### 4. Site Admin area (behind commissioner settings)
- New **Site Admin** section, visible only to your account: list of every league on the platform with member count, team count, draft status, and last activity.
- Opens **read-only** by default: you can view any league's teams, rosters, draft, and settings.
- An explicit **"Enter edit mode"** switch (per session, clearly labeled when active) enables making changes in a league you don't own. Switching it off returns you to read-only. Every admin write is verified server-side against the `admin` role — the UI toggle alone grants nothing.

### 5. Security hardening pass
- Every privileged server function verifies the caller's role from the database at call time (the engine mostly does this already via `assertMember`; the account/member tools get the same treatment).
- RLS audit on all league-scoped tables so members can only see their own leagues; run the database security linter and resolve findings.
- Server-side checks use the existing `has_role` / `is_league_commish` security-definer functions — no client-side or localStorage role checks.

## What you'll see when it's done

- Sign in as a brand-new account → Create or Join screen, no leagues.
- Create a league → you're its commissioner; invite code to share.
- Your account → commissioner of Big Balls as today, plus a Site Admin area listing all leagues (read-only until you flip edit mode).
- The commissioner PIN no longer grants power to anyone.

## Technical details

- Migration: add `admin` to the `app_role` enum; grant it to your user id; tighten RLS policies flagged by the linter.
- `engine.server.ts`: replace `ensureUserLeagues` with `listUserLeagues` only; add `createLeague`, `joinLeagueByCode`, `listAllLeaguesAdmin`, `adminUpdateLeague` (edit-mode writes).
- `account.functions.ts`: delete `claimCommish`; member/password tools require per-league commissioner or site admin.
- `auth.tsx`: expose `isSiteAdmin` alongside the existing role state.
- New routes: `/leagues` (create/join hub), `/admin` (site admin). Existing screens unchanged apart from reading role from the league bundle.
- All admin writes go through server functions that re-check `has_role(userId, 'admin')` before touching the service-role client.

## QA checklist after implementation

- New account: no leagues auto-created; can create one and becomes its commissioner; can join via invite code.
- Your account: Big Balls intact, still commissioner; Site Admin lists leagues read-only; edit mode works and turns off.
- A second test user's league: invisible to other members; you can see it in Site Admin.
- Old PIN: no longer grants commissioner anything.
- Draft room, players, chat, matchups all still work inside Big Balls.
