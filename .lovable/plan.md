# Compact starter and current-honor marks

Add small, sport-aware identity marks to box scores and player/fighter profiles without making rows taller or visually noisy.

## Starter mark
- Replace the text `ST` in box-score player details with one small outlined circle beside the position.
- Use the sport's starting-unit number inside the circle: **5** basketball, **11** football and soccer, **9** baseball, and **6** hockey. The accessible label and hover description will say “Starter,” so the number is never the only explanation.
- Keep the mark at the same visual weight as the current position text. It will not create a new line or change row height.
- UFC will not receive a starter mark.

## Current-honor marks
- Add one shared compact honor-mark component used in:
  - player names in box-score rows;
  - player profile headers;
  - UFC fighter profile and fight-card identity rows.
- Cap the visible marks at **two per player**. If more apply, show the highest-priority two and expose the full names in an accessible description/tooltip.
- Use restrained, recognizable symbols rather than text pills:
  - crown: current UFC divisional champion;
  - trophy/star: reigning MVP or equivalent top-player award;
  - shield: reigning defensive-player award;
  - star: current-season All-Star selection;
  - medal: current/reigning all-league team selection, such as All-NBA or All-Pro.
- Reuse the app's existing surfaces, borders, trim color, sizing, and icon style. No new bright palette, gradients, oversized badges, or extra card height.

## Accuracy rules
- A mark appears only when a trustworthy source identifies the athlete by stable ID, award, sport, and applicable season.
- “Current” means the active holder: the current UFC champion, a current-season selection after it is announced, or the reigning recipient from the latest completed award cycle until the next recipient is announced.
- UFC champion status will reuse the current UFC rankings data already powering fighter profiles.
- For other sports, add a shared sport-aware honors lookup and cache. Only awards with reliable season-aware data will be enabled; missing or ambiguous data renders no mark rather than guessing from news, career history, or name matching.
- Do not use BB fantasy weekly awards or league championships as real-world player honors.

## Data and presentation flow
- Preserve `starter` as its own boolean on each box-score row instead of embedding `ST` into the detail string.
- Add a compact `honors` list keyed by athlete ID to box-score and player-profile results, fetched once per sport/season and reused from cache rather than making a request per player row.
- Keep the honor resolver shared and sport-aware so future sports can add mappings without duplicating box-score or profile UI.
- Honors load independently from core scores and stats; if the honor source is slow or unavailable, the box score and profile still render normally.

## Verification
- Test starter-number selection for every supported team sport and confirm UFC receives none.
- Test honor priority, the two-mark cap, season validity, stable-ID matching, and no-mark fallbacks.
- Check representative NBA, NFL, MLB, NHL, college, soccer, and UFC screens at phone width: no wrapping, overlap, horizontal overflow, or row-height increase.
- Confirm existing BB Score badges, positions, headshots, and the redesigned box-score spacing remain intact.
