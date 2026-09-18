# Profiles, social identity, navigation, and mobile chat

## Outcome

Make chat reliable in the native app, turn profiles into a polished identity and fantasy résumé, unify the top-right controls across Fantasy and Scores, remove open Big Balls enrollment, and repair fantasy matchup logos.

## Build plan

### 1. Keep chat fully visible
- Replace the fixed height subtraction with a layout that inherits the real remaining app height.
- Keep only the message list scrollable; pin the reply/attachment/composer area above the bottom navigation and native safe area.
- React to the mobile visual viewport so the composer moves above the on-screen keyboard without jumping or hiding the newest message.
- Verify league chat, direct messages, group messages, image/GIF replies, and long multiline drafts at 360–430px.

### 2. Rebuild profile identity
- Keep the account photo and each fantasy team logo fully separate.
- Add an optional profile banner with custom upload plus a small curated set of polished stadium/team-neutral artwork.
- Add a profile accent preset and compact/comfortable display density; apply the chosen accent and density throughout signed-in app screens, while using the accent more prominently on that person’s profile.
- Keep username, display name, bio, location, password, account deletion, and team editing, but reorganize them into clear Profile, Sports, Showcase, Privacy, and Account sections.
- Add one primary favorite team for every supported sport, plus preferred sport order and 3–4 “My Guys” players.

### 3. Add useful fantasy showcase content
- Put a compact 4–5 stat header at the top: current-season record, championships, playoff appearances, best week, and highest score.
- Give championships strong visual weight; keep weekly awards and playoff appearances secondary and restrained.
- Add a collapsed Career section for deeper totals.
- Generate at most two meaningful highlights from recorded matchup history, such as best week and biggest comeback.
- Show league memberships and a short recent-moves strip only when visibility allows; do not add a full activity feed.

### 4. Make profiles social and viewable
- Add public member profile pages opened from chat, standings, league rosters, friends, followers, and following.
- Replace request-style friendship semantics with directed follows: one-way means follower/following; reciprocal follows automatically appear as friends.
- Preserve existing relationships by converting accepted friendships into two follows and pending requests into one follow from the requester.
- Show mutual managers and counts with compact, paged lists rather than long inline rows.
- Add one visibility choice for social lists: Public, Friends, or Private. Apply the same visibility model to league memberships, profile details, and activity status where appropriate.
- Keep direct messaging tied to mutual friendship unless the member explicitly allows anyone to message them.

### 5. Unify app-wide top-right controls
- Use the same order on Fantasy and Scores: activity status, notifications, profile picture, settings.
- Use the real account photo in both headers and preserve the league switcher where league context is needed.
- Keep Scores links inside Scores settings/notifications where those pages already exist; profile remains the same identity everywhere.

### 6. Tighten league access and admin membership
- Remove the open “Join Big Balls” card completely; joining requires a code or site-admin action.
- Add an owner-only registered-user search to Site Admin, with an explicit “Add to Big Balls” action and duplicate/member checks.
- Do not create accounts or expose this control to league commissioners or ordinary members.

### 7. Add compact Scores game stats
- Add a small personal stats summary for mini-games and predictions in Scores: entries, correct picks, accuracy, streak/best result, and recent outcomes where the data supports them.
- Keep this as a reusable summary module with stable data contracts so the planned scored mini-games revamp can replace scoring details without rebuilding the screen.
- Keep it secondary to live scores and avoid another large dashboard block.

### 8. Repair fantasy matchup identity
- Show both fantasy team logos in the matchup header using the team-logo storage path, with initials as the immediate fallback.
- Separate initial loading from live refresh so a stalled team request cannot leave the matchup showing a permanent loading state.
- Keep malformed or expired image links from producing a spinner or broken image.

## Data and privacy

- Add profile fields for banner, accent, density, favorite teams, preferred sports, featured players, and visibility settings.
- Add a private profile-banner storage bucket with owner-only writes and signed reads.
- Add directed user follows with row-level access rules; migrate current friend relationships safely.
- Add server-side profile/showcase reads that enforce visibility before returning social lists, leagues, or private details.
- Add an owner-only server action for adding an existing registered user to Big Balls.
- Keep account activity details owner-only and retain the existing 90-day deletion rule.

## Verification

- Test chat with the keyboard open/closed and safe areas at 360, 402, and 430px.
- Test own and other-person profiles under Public, Friends, and Private settings.
- Test one-way follow, follow-back becoming friends, unfollow, messaging permissions, and migrated relationships.
- Test avatar versus team logo edits across chat, headers, roster pages, and matchups.
- Test both headers for identical control order and destinations.
- Verify mini-game and prediction stats against recorded picks, empty states, and signed-out behavior.
- Confirm Big Balls has no open-join prompt and only the site owner can add registered users.
- Run focused type checks, security checks for new data rules, and browser checks on mobile and desktop.
