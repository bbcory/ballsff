# Move league picker and repair admin points list

## Changes
- Move the current-league dropdown out of the crowded top bar and place it beside the Football/Basketball selector, keeping its same-sport league filtering.
- Give the top bar a simple Fantasy title so chat, points, profile, and settings have stable room on small screens.
- Fix the admin points lookup to read each profile's actual account ID, then join balances using that ID so every user appears even without an existing points wallet.
- Show a clear error and retry action if the user list cannot load instead of incorrectly showing “No one found.”

## Verification
- Check the signed-in request path and current database fields.
- Confirm the app builds successfully after the changes.
- Verify the phone layout and admin list in the preview if an authenticated preview session is available.
