# Login, menu and "wrong team" fixes

## 1. The wrong team on the home screen

Confirmed cause: your account is set as the owner of **Baby back Gibbs** in the new league, but your real team is **Buck-ees**. When Big Balls was converted, teams were handed out by slot order instead of matched to the old ESPN teams, so the first slot got assigned to you.

Fix:
- Reassign Buck-ees to your account and clear the bad ownership on Baby back Gibbs.
- Match the other existing accounts (Ben to Team Ben, Diamond to Baby Got Dak) to their real teams the same way.
- Add them as members of Big Balls — right now you are the only member, so nobody else could see the league even after signing in.
- Everything that says "your team" (home matchup, Roster, Waivers, Trades, box scores) reads the same ownership, so all of them correct at once.

## 2. Getting the rest of the guys in (both routes)

- **Invite link**: Big Balls gets a share link. A new signup who opens it joins the league and picks their unclaimed team from a list.
- **You assign**: a Commissioner screen listing all 10 teams with an owner dropdown of league members, so you can attach, swap, or clear an owner at any time. Site admin can do this for any league.

## 3. Log in

- **Remember me** checkbox, on by default. Checked: you stay signed in after the app is killed. Unchecked: you are signed out the next time the app is launched fresh (switching apps or locking the phone does not sign you out).
- Remembered username is pre-filled; only the password is needed.
- Show/hide password toggle, proper phone keyboards, Enter submits, real error text ("Wrong username or password", "That username is taken") instead of a generic failure.
- Signed-in state is checked before the login screen paints, so reopening the app goes straight to the league instead of flashing the login form.
- Sign out clears cached league data so the next person signing in on that phone never sees your team.

Note: accounts here use a username, not an email address, so "email me a reset link" is not possible. Password resets stay a commissioner/admin action (a reset button on the member list) unless you want to start collecting real email addresses — say the word and I will add that separately.

## 4. The menu

- **Faster**: the League sheet opens instantly instead of waiting on league data; the heavy league-wide fetch that currently blocks every screen in the app is loaded in the background with cached results reused between screens. Menu destinations preload as you touch them, so tapping lands on a filled page instead of a spinner.
- **Trimmed**: remove the ESPN League page and the old Draft Picks board (both replaced by our own Standings/Scores and Draft Order). Regroup the rest into My Team / League / Draft / Commissioner, with the commissioner group only visible to commissioners.
- **Restyled**: matches the rest of the app — bigger tap targets, current page clearly marked, your league and team shown at the top of the sheet, sign out at the bottom.

## 5. Cleanup

- Delete the leftover "test" league so the switcher only shows Big Balls.

## Technical notes

- Data fix runs as a data update: set `teams_v2.owner_user_id` from the legacy `teams.espn_team_id` mapping, insert missing `league_members` rows, delete the `test` league and its league-scoped rows.
- Ownership assignment UI: new commissioner server functions (`assignTeamOwner`, `clearTeamOwner`) authorised via `is_league_commish` plus site admin, with a `league_transactions` entry for each change.
- Remember me: a persisted flag plus a per-launch marker; on boot, if the flag is off and the marker is absent, call `signOut()` before rendering. The generated Supabase client is untouched.
- Menu speed: `staleTime`/`gcTime` on `leagueQuery`, drop it from the `_league` loader's blocking path, render the shell immediately, and let the sheet mount without waiting on queries.
- Route files for `/espn` and `/picks` are removed along with their menu entries and any links pointing at them.
