# What Park has to save

For the lead to take to Cory. No table is made by a chat. Each chat adds its own part.

## Clothes and the closet (Park menu)

| What | Whose | Shape | Written by |
|---|---|---|---|
| What he has on | one per player somebody made | the `Outfit` in `src/components/park/clothes/wear.ts`: names of pieces, a pattern, and colors as `#rrggbb` | the person, from the closet |
| What he owns | one row per piece | piece name, how it was earned ("beat the Night Shift"), when | only the server, after a finished game |
| How far along the next piece is | one per person and piece | games or wins counted so far | only the server |

- Another phone in the same game needs his outfit to draw him, so what he has on may be read by anybody. What he owns may not be changed from a phone.
- The server checks a saved outfit against what he owns, so nobody wears what they haven't earned.
- Small: an outfit is about 300 characters.

## Squads and inviting (Park menu, with Park online)

| What | Shape |
|---|---|
| A squad waiting together | who is in it, who asked them, which place, who is ready. Gone when the game starts or after ten quiet minutes |
| Which computer teams a squad has beaten | squad, team, date, score. Written only by the server |
