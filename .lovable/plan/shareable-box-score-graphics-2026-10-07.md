# Shareable box score graphics

## Goal
Add polished square graphics that can be opened from the Box Score tab, saved as PNGs, or shared directly to another app. Support both a full-game recap and an individual-player stat card while keeping one recognizable BB Sports visual system across every sport.

## Experience
- Add a compact share icon beside the Box Score controls and an image action on each player row.
- Open a bottom sheet with **Game** and **Player** choices, a true preview of the square image, and **Share** / **Save image** actions.
- Keep the graphic at a consistent 1080×1080 size using the existing broadcast-charcoal look, team colors as restrained accents, BB Sports branding, large readable scores, and no interactive screen controls inside the image.
- Match the app’s established Bebas Neue/Barlow typography, compact broadcast labels, layered charcoal surfaces, thin accent rails, restrained shadows, and squared card geometry so the result unmistakably belongs to BB Sports.
- Use a balanced modular grid with generous safe margins, deliberate gaps, and strict text limits; detail stays rich, but sections never collide, overlap, or read as cluttered.
- Generate the image from the currently loaded game and box-score data so opening and sharing stays fast and does not create permanent stored copies.

## Graphic content
### Shared structure
- Matchup identity, team/fighter marks, final or live score, game status, date, competition, and concise BB Sports footer.
- Clear information hierarchy with enough spacing for long team and player names.
- Prioritize the score or player identity first, then group secondary stats into clearly separated bands instead of filling every open area.
- Live graphics receive a visible “LIVE” state and timestamp so a changing score is not mistaken for a final.

### Game graphic
- **Football:** score by quarter plus passing, rushing, and receiving leaders.
- **Basketball:** score by quarter/half plus points, rebounds, and assists leaders.
- **Baseball:** inning line score with runs/hits/errors when available, plus top hitter and pitcher.
- **Hockey:** period scoring plus goals/assists/saves leaders.
- **Soccer:** score, scorers/key performers, and a few compact team stats such as possession and shots when available.
- **UFC:** winner, method/result, round/status, weight class/event context, and compact fight detail available from the fight feed.
- When a feed omits a field, collapse that area rather than showing empty labels or invented data.

### Player graphic
- Player headshot, name, team, position/detail, game result, and BB Score when supported.
- Show a complete but compact sport-specific game line, not a single headline stat. Basketball includes points, rebounds, assists, steals, blocks, turnovers, and shooting figures/percentages when recorded; zero or unavailable categories are omitted. Football combines every relevant category the player contributed to (for example passing plus rushing, or rushing plus receiving) while specialists retain their kicking, return, or defensive line. Baseball separates hitting and pitching, hockey includes scoring and goalie detail, soccer includes the available attacking/discipline line, and UFC uses the available fight result/stat detail.
- Merge the selected player’s rows across box-score categories by stable athlete ID, preserving the feed’s values rather than recomputing statistics.
- For UFC, use a fighter result card instead of a team-sport stat row; omit unsupported round statistics.

## Sharing and saving
- Render the selected design to a PNG in the browser with cross-origin-safe handling for logos and headshots and graceful initials/logo fallbacks.
- Use the phone’s native share sheet when file sharing is supported, including iOS and compatible Android WebViews.
- Always provide a direct PNG download fallback for browsers or wrappers that cannot share files.
- Treat special Median/Apple setup as an optional fallback only if device testing shows the native share sheet cannot accept the generated file; the first version should not require an App Store capability or permanent cloud storage.
- Show clear generating, success, cancellation, and failure states without blocking the live box score.

## Technical details
- Build a shared, sport-aware graphic data adapter so the visual renderer does not duplicate feed rules.
- Create one reusable square graphic renderer with game and player variants.
- Create a dedicated preview at the exact square composition so users see spacing, cropping, and every included stat before saving.
- Pass the already-loaded game metadata into Box Score and reuse its existing box-score query/cache.
- Keep all generation client-side and lazy-load any rendering dependency so normal game and box-score performance is unchanged.
- Mark the preview sheet as excluded from game-swipe navigation.
- Add focused tests for multi-category player-line merging, sport-specific field selection, zero/empty-stat omission, missing-data fallbacks, live/final labeling, and filename generation.
- Verify game and player graphics for each sport family, dense multi-stat lines, long names, missing images, iOS-sized and Android-sized viewports, native sharing where available, and download fallback; visually inspect exported PNGs for crowding, clipping, overlap, contrast, and edge safety.
