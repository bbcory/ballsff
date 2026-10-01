# My Account, commissioner access, and admin access rework

## Goal
Turn My Account into a clean mobile hub instead of one long form, place league commissioner controls where commissioners manage their roster, and keep Site Admin subtle and accessible only from My Account.

## My Account overview
- Rebuild the first screen as a balanced account overview with the banner, avatar, display name, username, member date, and short bio presented as one clear identity area.
- Add a compact current-team summary for the active league with team logo, league name, record/status where available, and direct access to edit the team or manage leagues.
- Show the pinned badge showcase and trophy-room progress as compact, visual account highlights rather than full-width disconnected panels.
- Add a clean grouped menu for:
  - Edit profile
  - Appearance
  - Favorite teams and Scores order
  - Privacy
  - Notifications
  - Password and security
- Keep Sign out, support/legal links, and account deletion visually separated at the bottom.
- Remove duplicated controls from the overview; each setting should have one obvious home.

## Focused account sections
- Move the current long-form fields into focused account pages so users do not scroll through unrelated controls:
  - **Edit profile:** banner, avatar, display name, username, bio, and location.
  - **Appearance:** approved background/accent options and spacing.
  - **Sports preferences:** favorite teams and Scores sport order.
  - **Privacy:** social, league-membership, and activity visibility.
  - **Notifications:** reuse the existing notification preferences destination.
  - **Security:** password change, sign out, and account deletion safeguards.
- Preserve all existing uploads, validation, profile-saving behavior, visibility controls, and deletion warnings.
- Use partial loading states and keep controls comfortably sized for the 402×725 phone layout.

## Commissioner access on My Team
- Replace the current expanded commissioner tools block with one compact **Commissioner** menu in the roster header.
- Include shortcuts for:
  - League settings
  - Commissioner console
  - Manage this team / switch the team being edited
  - Lock override when editing lineups
- Show it only when the viewer is a commissioner of the active league.
- Keep the active league context visible in the menu and prevent controls from covering roster rows.

## Site Admin access
- Add one subtle **Site Admin** row inside a role-only section of My Account.
- Show the section only to the site admin.
- Do not add Site Admin to the top bar, League menu, roster, settings pages, or other navigation.
- Keep the existing server-side authorization intact; visibility is convenience, not the security boundary.

## Visual direction
- Match the recent broadcast-style fantasy screens: compact, high-contrast, headshot-led, and information-rich without becoming busy.
- Use semantic theme colors, restrained accent treatment, clear section dividers, and no nested-card clutter.
- Keep the identity area visually distinctive while the settings rows remain fast to scan and tap.
- Preserve safe-area spacing and ensure no actions float over bottom navigation.

## Technical details
- Split the oversized profile implementation into reusable account components and dedicated TanStack route files; every new page gets unique metadata.
- Reuse existing profile, image, sports preference, notification, team-edit, badge, and account-deletion functions rather than changing storage or business rules.
- Use the existing Button, avatar, team logo, page-header, and settings-row patterns.
- Keep commissioner checks league-scoped and site-admin checks account-scoped.
- Add the new route files before linking to them; do not modify generated routing files.

## Verification
- Verify regular member, commissioner, and site-admin visibility states.
- Verify profile and banner edits, appearance, sports preferences, privacy, notification navigation, password updates, sign out, and delete confirmation.
- Verify commissioner menu actions on My Team without covering lineup rows.
- Check the 402×725 mobile viewport and desktop layout, then confirm tests and the latest build are clean.
