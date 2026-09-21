# Roadmap

- [x] Fix team profile pages failing on the published site (sports feed fallback)
- [x] Add player profile screens in Scores, matching team profiles
- [x] Follow/notification toggles for individual players and teams in Scores
- [x] Notification test: native Firebase registration + test button
- [x] Wire Median's native Firebase token into phone delivery
- [x] Support both injected and package-based Median Firebase bridge replies
- [x] Prevent native notification registration from hanging indefinitely
- [x] Keep in-app pop-ups below the native status bar/notch
- [x] Add bell, settings and account links to the Scores side header
- [x] Prevent first-time native push registration from colliding with background token refresh
- [x] Keep bell and settings screens inside the Scores side

- [x] Security audit + app store readiness (locked down public tables, chat scoped to league members, leaked-password protection, 4-12 character usernames with forced rename, signup terms agreement, report/block in chat, Safety & Privacy screen, store-ready Privacy/Terms)
- [x] Rework live box scores into compact player stat rows with tap-to-switch teams
- [x] Swipe left/right between that day's games on the live game screen (Real-style)
- [x] Add game-by-game history for personal game picks

- [x] Keep chat messages and composer inside the visible native screen above the keyboard and bottom navigation
- [x] Rebuild profiles with separate avatar/team logo, optional banner, app-wide accent/density, sports identity, prediction record, trophies, and compact highlights
- [x] Add one-way follows where mutual follows become friends, with public/friends/private social visibility
- [x] Add favorite team selection for every supported sport, Scores sport order, and apply customization app-wide
- [x] Match fantasy and Scores top-right shortcuts: activity, notifications, profile, settings
- [x] Remove the open Join Big Balls prompt and let site admin add registered users to Big Balls
- [x] Fix fantasy matchup team-logo loading and display
- [x] Add compact mini-game and prediction stats in Scores with an upgrade-friendly structure

- [ ] Build the shared multi-sport/fantasy Live Activity data and update pipeline (no ordinary score-change notifications)
- [ ] Prepare the Median/iOS native handoff for one persistent, live-updating lock-screen banner
