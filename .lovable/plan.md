# Finish the badge rework

## Build
- Audit every place badges appear and use one shared badge presentation.
- Give badges a clear source shape: fantasy shield, predictions hexagon, live scores circle.
- Make earned badges more prominent while keeping locked/progress states compact.
- Show useful details such as rarity, tier, source, description, and progress where available.
- Apply the same visual language to profiles, showcases, league screens, chat, scores, and predictions.
- Verify mobile layout and current build health.

## Technical details
- Preserve existing badge earning logic and stored data.
- Derive source from existing catalog metadata where possible, with safe fallbacks for older badges.
- Reuse semantic design tokens and shared components rather than duplicating badge markup.
