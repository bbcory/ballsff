# Security audit + app store readiness

## What the audit found

Five serious issues, all on the data side (anyone on the internet can read them today):

1. **Daily Five entries and picks are fully public** — including which account made each pick.
2. **Game predictions are fully public** — user accounts tied to their picks.
3. **Mock draft seat claim keys are public** — these are secret tokens; anyone reading them can take over another person's draft seat.
4. **Mock draft room host keys are public** — anyone can seize control of a mock draft room.
5. **Mock draft pick history is public** and can contain real display names.

Lower-priority warnings:

- The global chat room (messages with no league) is readable by any signed-in user.
- Leaked-password protection is switched off for sign-ups and password changes.
- Some database helper functions are callable by anyone; they get locked to the callers that actually need them.
- Two known issues in a framework sub-dependency (js-yaml). No fix is published for the version the framework pins, so this is a watch item, not a change.

## Fixes

**Lock down the data**
- Daily Five entries/picks and game predictions become signed-in only; leaderboards keep working for members.
- Seat claim keys and host keys are removed from public reading entirely — only the server can see them.
- Mock draft picks become signed-in only.
- Global chat is scoped so only intended members can read it.
- Turn on leaked-password protection and tighten helper-function access.

**Usernames: 4–12 characters, letters, numbers and spaces**
- Enforced at sign-up, in profile editing, and on the server so it can't be bypassed.
- Anyone whose current name doesn't fit is asked to pick a new one the next time they open the app; they can't continue until they do. The 30-day change cooldown is waived for this forced rename.
- Names stay unique (case- and spacing-insensitive), no leading/trailing spaces, no double spaces.

**Store safety requirements (Apple + Google)**
- **Report and block in chat**: long-press or tap a message to report it; block a user to hide their messages everywhere. Reports land in a commissioner/owner review list with the option to delete a message or remove a member. Apple requires this for any app with user chat.
- **Terms agreement at sign-up**: a required checkbox accepting the Terms and Privacy Policy, with links, recorded on the account.
- **In-app account deletion**: Settings → Delete account, with a typed confirmation and a clear list of what's removed. Deletion happens immediately in-app rather than by emailing support.
- **Rewritten privacy policy** covering what's collected (account, profile photo, team logo, chat, picks, device token for notifications), how it's used, third parties (hosting, sports data, notifications), children's use (13+), data retention, deletion, and a contact address. Terms updated to match, including a no-real-money/no-gambling statement, which is what usually gets fantasy apps rejected.

**Other store-readiness items**
- Account privacy controls in Settings: hide profile details (bio, location, favourite team) from non-league members, and a toggle to hide your picks from public leaderboards.
- Notification permission explained before the prompt, and every notification type switchable (already largely in place).
- A visible "Report a problem" and support contact route from Settings.

## Technical notes

- New migration: replaces the permissive `USING (true)` SELECT policies on `daily_pick_entries`, `daily_pick_selections`, `game_predictions`, `mock_room_picks`; splits `mock_rooms` / `mock_room_seats` reads into security-invoker views excluding `host_key` / `claim_key` with base-table SELECT denied; scopes the `chat_messages` global-room policy; adds `blocked_users` and `content_reports` tables with grants + RLS; adds `terms_accepted_at` and `username_locked` to profiles.
- Server functions keep using the admin client for seat/host key checks, so mock drafts continue to work after the columns go private.
- Username validation lives in one shared helper used by signup, profile update server function, and a DB check; a forced-rename gate renders inside the authenticated layout.
- Auth config: enable `password_hibp_enabled`.
- Account deletion runs server-side with the admin client: removes profile rows, memberships, chat authorship, device tokens, then the auth user.
- js-yaml advisories are transitive through `@tanstack/react-start`; no upgrade available yet, re-check after a framework release.
