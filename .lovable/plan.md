# BB Fantasy mobile layout and player experience

## Goal
Rework the phone app around the selected **Sleek sports feed** direction: a focused Cobalt Night interface with compact sports typography, clearer matchup hierarchy, richer ESPN player information, and simpler navigation.

## What will change

### App navigation and rebrand
- Replace user-facing “Balls League” branding with **BB Fantasy** across the app header, login/splash, page titles, legal copy, and social metadata.
- Use five persistent bottom destinations: **Home, Matchups, Chat, Players, League**.
- Move Profile to a compact top-right icon while preserving all current account controls.
- Keep every existing league destination inside the League menu.

### Matchups
- Lead with the signed-in member’s matchup in a prominent, compact score card.
- Place the weekly matchup list and week controls immediately after it.
- Retain the existing two-team lineup detail screen and live/original projection indicators.
- Move Strength of Schedule beneath matchup content and reduce its visual weight.
- Tighten spacing and simplify labels so the page scans cleanly on 360–430px screens.

### ESPN player center
- Promote Players into the permanent bottom navigation.
- Preserve ESPN ordering, position filters, player search, movement, roster status, injuries, projections, and free-agent highlighting.
- Add a tap-to-open quick view with availability/owner, positional rank, injury status, opponent, weekly projection, season fantasy points, and latest available fantasy news.
- Add a full player page with weekly fantasy results and relevant passing, rushing, receiving, kicking, or defense totals when ESPN supplies them.
- Treat player news as best-effort ESPN data and show a clean unavailable state rather than invented content.

### Team identity
- Add app-only team display names and profile images; do not attempt unsupported ESPN account writes.
- The first member to claim an unowned team becomes its app owner.
- Allow that owner and the commissioner to update its BB Fantasy name and image.
- Apply the custom identity consistently across matchups and other team displays, while ESPN remains the source for rosters, records, and scores.

## Visual direction
- Preserve the chosen **Cobalt Night** palette: deep navy surfaces, bright cobalt actions, pale text, and green availability/status accents.
- Use **Bebas Neue** for compact sports headlines and **Barlow** for readable interface text.
- Follow a focused feed structure with crisp score cards, restrained status badges, touch-friendly controls, and no horizontal scrolling.
- Keep notch/home-indicator safe areas and the existing native-app behavior.

## Technical details
- Extend the existing ESPN server mapper rather than replacing it; normalize richer player statistics/news with graceful fallbacks.
- Add a dedicated player-detail route and a reusable quick-view sheet.
- Add protected database fields/tables and private image storage for ownership and app-only team branding, with owner/commissioner authorization enforced on the server.
- Preserve account persistence, chat, commissioner controls, external-link behavior, and all existing league data.
- Verify login, navigation, matchup ordering, player search/detail, profile branding edits, image upload, commissioner access, and 360–430px overflow behavior.
