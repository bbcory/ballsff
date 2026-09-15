# Split Commissioner Settings from Admin Settings, hide the formulas page

Two separate places, with a clean line between them.

## Commissioner Settings (per league)

Lives where the current commissioner screen already is. Anyone who is the commissioner of the
league they are currently in can use it, for that league only.

Keeps: dues, trade review, power rankings, weekly recap, history, news, rules, awards,
league settings, rosters editor, and the commissioner-only lineup/force-move tools.

Name reverts from "Admin Settings" back to **Commissioner Settings** in the header, the side
menu and the profile link.

## Admin (you only)

Lives on the existing site-admin screen. Visible only to you as platform owner — no league
commissioner ever sees it, even for their own league.

Holds: every league on the platform (already there), plus the site-wide pieces that were
wrongly sitting in the commissioner screen:

- Player ranking board
- Archive
- Check-ins
- Player rankings import
- The formulas / trade-logic page

Each of these gets an owner-only check on the page itself, not just a hidden link, so typing
the address does not get anyone in.

## Formulas page: hidden, with a publish switch

The "How the numbers work" page becomes owner-only by default. In Admin there is a single
switch: **Publish formulas to league members**. Off (the default) means only you can open it
and the menu entry does not exist for anyone else. On means every signed-in member can read it.

The page is also marked as provisional: after pass 4 rebuilds the projection engine, its
contents get rewritten to match the new math. Nothing there is treated as final.

## Technical notes

- `src/routes/_league/commish.tsx`: revert the "Admin Settings" wording; remove the check-ins
  tab, the player-board and archive buttons, and the player-rankings-import editor card from
  this screen entirely (they move to Admin). Keep the existing league-commissioner gate.
- `src/routes/_league/admin.tsx`: add a Tools section linking to `/rank-board`, `/archive`,
  check-ins and `/formulas`, plus the publish switch.
- Add owner-only guards inside `src/routes/_league/rank-board.tsx`,
  `src/routes/_league/archive.tsx` and the check-ins surface, matching the `isSiteAdmin`
  pattern already used in `admin.tsx`.
- `src/routes/_league/formulas.tsx`: gate on `isSiteAdmin || formulasPublished`; add a short
  "subject to change in the next engine pass" note at the top.
- New `site_settings` table (`key text primary key`, `value jsonb`, `updated_at`), with
  `SELECT` to `authenticated` and writes only through a server function that verifies the
  `admin` app role. Holds `formulas_published`.
- Server-side authorization on the site-wide mutations (ranking board writes, ranking import,
  archive writes, check-in deletes, publish toggle) so the UI guard is not the only barrier.
- `src/routes/_league/route.tsx`: Commissioner section for `/commish`; the `/formulas` entry
  shows only when published or when you are the owner; site-admin entries stay owner-only.

## Not in this change

Pass 4's projection engine, and any rewrite of the formula text itself.
