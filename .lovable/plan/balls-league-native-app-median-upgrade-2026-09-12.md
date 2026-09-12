# Balls League — native app (Median) upgrade

Turn the site into something that feels like a real phone app inside the iOS/Android wrapper, and add real accounts plus league chat.

## 1. Accounts (username + password)

- Sign-up: username, password, pick your team. Sign-in: username + password. Stays signed in after the app is force-closed and reopened.
- Because there is no email address on file, password reset is handled by you: in Commish → Members you can set a new password for anyone and see who has signed up. (Email-based "forgot password" is not possible with username-only accounts — this is the trade-off.)
- Your claimed team moves from "this device" to "your account", so it follows you to any phone. Existing check-in popup is retired.
- Commissioner access becomes a flag on your account instead of the PIN, so you are never re-prompted.
- Demo account: a single throwaway login (`demo` / `ballsdemo2026`) used for the app-store review. Opening `/login?demo=1` shows a small banner and fills those details in; the banner never appears otherwise.

## 2. League chat

- One shared league chat: messages, sender name and team, newest at the bottom, updates live without refreshing.
- Photo sharing: pick from camera roll or take a photo; images are stored in the app's own file storage and shown inline.
- Commissioner can delete any message; members can delete their own.

## 3. Phone-first shell

- Fixed bottom bar: Home, Matchup, League, Chat, Profile. "League" opens a sheet listing everything else (Rosters, Player Ranks, Power Ranks, Pos Ranks, Trades, Trade Calc, Draft tools, ESPN, Trophy Room, History, Rules, Commish).
- Solid header bar with notch padding so nothing sits under the status bar; bottom bar padded above the home indicator.
- Everything laid out for 360–430px with no sideways scrolling; wide tables switch to stacked cards or scroll inside their own box.
- Zoom locked (`maximum-scale=1, user-scalable=no`), rubber-band overscroll suppressed.
- Instant first paint: the logo and "Balls Fantasy 2026" render immediately, with skeleton placeholders while ESPN data loads.

## 4. Links

- In-app pages never leave the app. Anything external (ESPN, YouTube, X, payment links, `mailto:`, `tel:`) opens in the phone's browser/mail/dialer via a shared link helper.

## 5. Public pages (work logged-out)

- `/privacy` — real text: this is a private fantasy league app; we collect username, display/team name, chat messages and photos, and league activity; no ads, no selling data; deletion by emailing cory.rines@icloud.com.
- `/terms` — private invite-only league use, acceptable conduct in chat, commissioner moderation rights, no warranty, contact email.
- `/support` — what the app is, how to get help, cory.rines@icloud.com.
- Also linked from Profile so store reviewers can find them.

## 6. Phone checks

Sign-up, sign-in, password change, chat, photo upload and the commissioner tools all verified at 390px before finishing.

Not doing: PWA, service worker, add-to-home-screen prompt.

## Technical notes

- Supabase email auth enabled; username mapped to a deterministic synthetic address (`<username>@ballsff.local`) with auto-confirm on, uniqueness enforced on a normalized username in a new `profiles` table.
- New tables: `profiles` (user_id, username, display_name, espn_team_id, is_commish), `chat_messages` (author, body, image_path). RLS + GRANTs; commissioner checks via a `user_roles` table and `has_role()` security-definer function, never a client flag.
- Storage bucket `chat-images` with authenticated upload and read policies; client-side downscale before upload.
- Protected app routes move under the managed `_authenticated` layout; `/privacy`, `/terms`, `/support`, `/login` stay public with their own head metadata.
- Root viewport meta updated; `env(safe-area-inset-*)` padding tokens in `styles.css`; `overscroll-behavior: none` on body.
- Password changes for other members use the Auth Admin API from a commissioner-verified server function.
