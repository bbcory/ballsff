# Live play and box score rework

## Goal
Make live games easier to read on a phone: no awkwardly cut-off play wording, a fully rebuilt modern box score, and basketball substitutions moved out of the play-card stream.

## Selected design direction
Use the chosen **Modern broadcast summary** direction with the locked BB Sports treatment:
- Broadcast Charcoal surfaces with restrained blue accents
- Existing Bebas Neue headings and Barlow body text
- A true stat table rather than stacked stat tiles
- Clear section spacing, thin dividers, compact headshots, and aligned numbers
- No neon glow, oversized cards, excessive pills, or nested-card clutter

## Changes

### 1. Stop play-card wording from being cut off
- Let headlines, player names, supporting summaries, and live stat lines wrap cleanly where the full wording matters.
- Rebalance the mobile card grid so fixed items such as the headshot, score, time, Play Score, and expand control cannot squeeze text into fragments.
- Keep cards compact by limiting secondary detail intelligently, but never cut a word in half or hide the main result.
- Preserve the existing expand action for the complete feed description.

### 2. Rebuild the box score
- Keep the period-by-period score as a clean broadcast summary with each team and total clearly anchored.
- Use a compact two-team selector with a strong active-team rail.
- Render each stat category as a real table: a sticky player identity column with headshot, name, position/starter mark, and BB Score; stat columns scroll horizontally as one aligned sheet.
- Keep the player identity visible while scrolling stats, with column labels fixed to the values beneath them.
- Give categories and team totals clear separation instead of wrapping every player into a dense mini-card.
- Preserve BB Score sorting, profile links, sport-specific categories, loading/empty states, and every supported sport.
- Keep team comparison as a clean side-by-side table beneath player statistics.

### 3. Move basketball substitutions above the play cards
- Detect basketball substitution events such as “substitution” and “enters the game.”
- Remove those events from the normal basketball play-card list.
- Show the latest substitution activity in a slim lineup-change strip above the feed, grouped by period/time and expandable when several changes occur together.
- Keep substitutions available in the full event context without letting routine checks crowd out shots, rebounds, turnovers, and other meaningful plays.
- Leave soccer substitutions as regular meaningful play cards.

## Validation
- Check phone layouts at 402×725 for long football descriptions, passing-touchdown pairs, penalties, and long player names.
- Check basketball substitutions during a game and confirm they appear only in the compact top strip.
- Check basketball plus one high-column sport such as baseball for sticky identity, horizontal stat scrolling, totals, and profile links.
- Confirm BB Score ordering and all underlying feed/stat data remain unchanged.
- Run the focused play-group and box-score ordering tests, then confirm a clean app build.

## Technical notes
- This is a presentation and feed-grouping change; no database or scoring-formula changes.
- Extend the shared play grouping layer for basketball substitutions and keep one shared box-score implementation for all sports.
