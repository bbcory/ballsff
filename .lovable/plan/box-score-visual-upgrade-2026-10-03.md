# Box Score Visual Upgrade

## Goal
Turn the current box score into a polished, broadcast-style stat sheet that is easier to scan and feels intentional, while preserving its compact mobile fit and the app’s dark appearance settings.

## Design direction
Use the selected **Elite broadcast dark** direction, adapted to BB Sports rather than copied literally:
- Keep the existing Bebas Neue and Barlow typography, dark surfaces, and user-selected accent/trim color.
- Treat the rest of BB Sports as the authority: reuse its established surface depths, border weight, compact radii, icon treatment, and spacing rhythm so this feels upgraded rather than transplanted from another app.
- Use crisp broadcast hierarchy, shallow layered surfaces, thin accent rails, stronger dividers, and restrained shadows.
- Avoid neon glow, large gradients, oversized cards, excessive pills, and decorative clutter.
- Keep number columns stable and aligned so every sport remains readable on a phone.

## Changes
1. **Refine the line-score block**
   - Replace the current crossed score placement: each team’s logo, name/record, and score will occupy one consistent side, so a score never appears beneath or above the opposing team’s logo.
   - Use a balanced left-team / game-status / right-team arrangement, with both scores aligned on the same horizontal score line and each score visually attached to its own team.
   - Give team logos, abbreviations, period scores, and totals stronger hierarchy.
   - Visually anchor the total column and winning score without duplicating the main game header.
   - Keep horizontal scrolling for sports with many periods or innings.

2. **Upgrade team and category navigation**
   - Make the team selector feel like a broadcast switcher with a clear active accent rail.
   - Turn each stat category header into a stronger divider with a compact category marker and the existing BB-ranked context.

3. **Redesign player stat rows**
   - Create a clear player identity lane with rank, larger headshot, name, and position/detail.
   - Group stats into aligned compact cells with better label/value contrast.
   - Give the leading player in each category a restrained featured treatment; all other rows remain dense and consistent.
   - Integrate the BB Score badge into the row hierarchy without covering names or stats.

4. **Polish totals and team comparison**
   - Separate team totals with a scorebook-style summary band.
   - Improve side-by-side comparison rows with stronger values, a centered label, and subtle visual indication of the category leader where values are comparable.

5. **Preserve sport-wide behavior**
   - Apply the same design system across NFL, college football, NBA, college basketball, MLB, NHL, soccer, and UFC.
   - Preserve existing sport-specific columns, team tabs, headshots, BB Score ordering, fallbacks, loading states, and live refresh behavior.

## Validation
- Check a completed football game at the app’s phone size and a wider desktop view.
- Confirm both teams’ scores remain paired with the correct team and logo at narrow and wide sizes.
- Check at least one high-column sport such as baseball or basketball for clipping and horizontal overflow.
- Confirm BB Score sorting/badges and all existing box-score data remain unchanged.
- Confirm reduced-motion behavior, clean loading/empty states, and a successful app build.

## Technical notes
- Keep this a presentation-only change centered on the shared box-score component and semantic design tokens.
- Reuse the existing data and ranking helpers; no database, feed, or scoring-formula changes.
