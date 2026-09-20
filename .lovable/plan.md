# Matchup win chart redesign

## Build
- Replace the single-team percentage area with one shared matchup chart centered on 50%.
- Put the user’s team at the top and the opponent at the bottom so movement clearly leans toward one side.
- Keep the user’s side blue in every matchup; give the opponent a contrasting orange/red color.
- Fill only the favored side between the trend line and the 50% midpoint, switching colors when the lead changes.
- Keep the all-week time axis, kickoff markers, touch tooltip, projected-score context, and summary stats.

## Technical details
- Derive both teams’ probability values from each saved history point.
- Use fixed semantic chart colors rather than the customizable app accent, ensuring the user remains blue.
- Update chart labels and tooltip to show both teams clearly without changing history collection.
- Verify the preview build after the visual update.
