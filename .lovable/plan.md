# Preserve the Classic Site Before Publishing the App Version

## Goal
Keep the current (pre-app) version of the site safe and recoverable, while the main project continues forward as the phone-optimized app.

## Steps

1. **Create a backup draft** labeled "Classic Site Backup". A draft is a frozen copy of the project with its own preview link — changes in the main project never touch it.

2. **Restore the old site inside the draft.** The draft starts as a copy of today's code (which already has the app changes). Inside the draft's own thread, we use the chat History/revert button to roll the draft back to the version right before the native-app work began (the last "site" version — badges, weekly recap, ESPN matchups, etc.). The draft then holds the classic site exactly as you liked it, forever.

3. **Main project keeps the app version.** We continue building/polishing the phone app here. Nothing is published until you say so.

4. **Your live site is untouched.** ballsff.com and ballsff.lovable.app keep serving the version currently published. Publishing the app version later is your call via Publish → Update — and if you ever regret it, the draft (or History tab) lets you bring the classic site back.

## What you can point at afterward
- Drafts panel: "Classic Site Backup" — open it anytime to see the old site running at its own preview link.
- Main project: the app version, ready to publish when you are.

## Technical details
- Drafts are separate copies of the project; accepting one would overwrite the main project, so we will never accept this draft — it exists purely as a preserve/view copy.
- Both draft and main share the same backend data (teams, rosters, chat, awards), so no data is lost either way.
- Reverting inside the draft only affects the draft's code, not the main project.
