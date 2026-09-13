# Chat, rebuilt

A full rework of the chat section: faster, cleaner, per-league, with reactions, replies, mentions, player/trade cards, GIFs, and one-on-one direct messages.

## 1. Fix what's broken today

- Chat currently shows messages from every league mixed together. Each league gets its own room; all existing messages stay with Big Balls.
- Only the newest 30 messages load when you open chat, with older ones pulling in as you scroll up. Today it loads 200 at once, which is why it feels slow.
- Your own message appears the instant you hit send, then quietly confirms — no waiting on the round trip.
- Photos load through one cached batch instead of re-requesting on every new message, and show a blurred placeholder while loading.
- The composer sits properly above the bottom bar on a phone, grows as you type, and the keyboard no longer covers the last message.

## 2. Look and feel

- Messages group by person: one name and avatar per burst instead of repeating on every line, with day dividers ("Today", "Yesterday").
- Team logo as the avatar, online dot, and a subtle "sending / sent / failed" state with a retry tap.
- Tighter bubbles, readable timestamps on the side, full-screen image viewer on tap.
- Empty state and a "jump to newest" pill when you have scrolled up.

## 3. New features

**Reactions** — long-press or tap a message to react. Quick row of six emojis plus a full picker; reaction chips show counts and who reacted.

**Replies** — swipe or tap reply to quote a message. The quoted snippet sits above your message and tapping it scrolls to the original.

**@mentions** — typing `@` opens a list of league members. Mentioned messages are highlighted for that person, and their chat badge flags the mention separately from ordinary unread.

**League cards** — typing `@` also offers players. Posting a player drops in a card with position, team, rank and projection, tappable to the player sheet. Completed trades and add/drops can auto-post as cards too.

**GIFs** — a GIF button opens a search-and-scroll picker, the same feel as the ones in TikTok/Instagram. This needs a free GIF service key (Tenor or GIPHY); I will ask you for one when I get to it, and everything else ships regardless.

**Direct messages** — a Chats list with the league room pinned at the top and your one-on-one conversations below. Start a DM from any league member or team page. DMs get their own unread counts, and support the same reactions, replies, images and GIFs. Only the two people in a DM can read it.

## 4. Technical notes

- Migration adds: `chat_reactions`, `reply_to_id` and `mentions`/`attachment` columns on `chat_messages`, plus `dm_threads` and `dm_messages` (with grants and RLS scoping DMs to their two participants and league chat to league members).
- League chat reads/writes filter on `league_id` from the active league; existing rows backfill to Big Balls.
- Realtime: one channel per room for inserts/deletes/reactions, subscribed on mount and torn down on leave; unread counts move to a per-room last-seen record so they survive reinstalling the app.
- Paging by `created_at` cursor, 30 per page, with scroll-anchoring so the view does not jump when older messages load.
- GIF search runs through a server function so no key reaches the phone.
- New routes: `/chat` (list + league room), `/chat/$threadId` (a DM).

## 5. Order of work

1. Per-league scoping, paging, optimistic send, grouped bubbles, composer fixes
2. Reactions and replies
3. Mentions and player/trade cards
4. Direct messages
5. GIF picker (needs the service key)
