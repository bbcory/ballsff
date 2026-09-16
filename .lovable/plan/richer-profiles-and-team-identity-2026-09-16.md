# Richer profiles and team identity

Two things get reworked: a full personal profile screen with a site-wide picture, and per-team branding (logo + name) that every member can edit for their own team.

## 1. Personal profile (`/profile`)

Rebuilt as a real profile screen instead of a short form:

- **Profile picture** — tap the avatar to pick a photo from the phone, crop-free square upload, instant preview, and a "Remove photo" option. Falls back to initials in the team color when none is set. This picture shows site-wide: chat messages, league member lists, rosters/standings owner rows, and the header.
- **Identity** — display name, username (shown, with a one-per-30-days change allowed and a taken-name check), short bio (160 chars), favorite NFL team, location, and a "member since" line.
- **Your season** — small read-only strip: active league, team, record, prediction record, badges earned (reuses existing cards).
- **Security** — dedicated block: change password requires the current password, a new password with a strength meter, a show/hide eye toggle on every field, and confirm-new-password. Clear success/error messages. Also lists active sign-in device info we already store for push, with sign-out.
- **Privacy/danger zone** — keeps existing notification link, support/privacy/terms links, and the delete-account flow exactly as-is.

## 2. Team profile (per league)

- Every member can edit **their own** team: logo image, team name, 4-letter abbreviation, and a short team slogan/motto. Commissioners can edit any team in their league.
- Edit entry points: a "Edit team" button on **My Team/roster** header and on the team card in **Leagues**.
- The team logo replaces the generic placeholder everywhere teams appear: matchups, standings, scoreboard, trades, draft board, chat team tags, power rankings.
- Uploading a new logo replaces the old file; a "Remove logo" option restores the default badge.

## Technical notes

- Migration: add `avatar_path`, `bio`, `favorite_nfl_team`, `location`, `username_changed_at` to `profiles`; add `slogan` to `teams_v2` (`logo_url` already exists but is unused). Keep existing RLS; add an owner-scoped UPDATE policy on `teams_v2` so a member can edit only their own team, plus the existing commissioner path.
- Storage: new public `avatars` bucket and public `team-logos` bucket (read for all, write scoped to the owning user's folder). Public buckets avoid the signed-URL round trip the legacy `team-images` bucket needs, so images render instantly in lists. Legacy `team_branding` rows stay untouched for Big Balls' existing ESPN-era logos; `teams_v2.logo_url` takes precedence when set.
- Images are downscaled client-side to max 512px and re-encoded as JPEG/PNG before upload (~100KB), so lists stay fast.
- New `src/lib/profile.functions.ts`: `updateMyProfile`, `changeMyPassword` (verifies current password by re-signing in before `updateUser`), `updateMyTeam` (owner-or-commissioner check).
- New shared `<UserAvatar>` and `<TeamLogo>` components with initials fallback, used to replace ad-hoc placeholders.
- Profile data joins into the existing auth context so the avatar is available app-wide without extra fetches.

## Out of scope

No email/phone fields (accounts are username-based), no public profile pages for other users beyond what team/league screens already show, and no changes to notification settings or account deletion.
