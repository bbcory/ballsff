# BB Sports: a complete social experience

## Outcome
Make people, profiles and conversations a major, reliable part of the app—not a separate feature hidden in settings. Build on the current Friends directory, follows, chat, profiles, honors and privacy controls.

## Your choices
- Follow each other to become friends; keep followers and following.
- Friends message immediately. Other registered people send a message request that the recipient accepts or declines.
- Scores gets game conversations, friends watching, profile links from picks/results and people search.
- Registered members see photo, bio, favorite teams, honors and public achievements by default. League memberships and activity stay friends-only.

## 1. People and discovery
- Upgrade the shared Friends screen with clear relationship states, fast name/username search, useful empty states and retry controls.
- Add suggestions from shared leagues and mutual friends, with short reasons where privacy permits; no contact uploads or invented recommendations.
- Keep follow/follow-back/unfollow actions consistent on search results, profiles and chat. Update immediately, restore on failure, and synchronize every affected list/count.
- Make people search reachable from both Fantasy and Scores through the shared social entry without overcrowding the phone header.
- Add connection notifications that open the relevant profile and respect existing notification preferences.

## 2. Rich member profiles
- Refine the banner, avatar, name, username, bio, favorite teams and featured players into a clean identity-led layout using the existing appearance system.
- Keep detailed honors beside identity and achievement badges in their own showcase.
- Show recorded sports/fantasy achievements only when supported by real data. Never fabricate résumé statistics or expose private Stubs entries.
- Add Follow/Following/Follow back, Message/Request message, mutual connections and permission-aware league memberships.
- Give friends/followers/following their own paged lists; fix profile counts and provide loading, empty and failure states.
- Add a compact profile menu for block/report and a clear privacy shortcut on your own profile.

## 3. Messages that work end to end
- Refine the existing inbox with unread indicators, quick conversation search and clearly separated conversations and requests; retain league/group chats and attachments.
- A non-friend can send one text introduction, not an unrestricted conversation or attachment stream. Acceptance opens messaging; declining closes the request without notifying the sender of private details.
- Existing accepted conversations continue normally; newly blocked people cannot request, message or add the blocker to a group.
- Add recipient-controlled request acceptance/decline, optional blocking, safe request previews and notification links.
- Open the exact conversation from a profile instead of sending people to the generic Chat screen. Make one-to-one conversation identity tappable.
- Fix sequential inbox-preview fetching and quiet failures; preserve draft text, safe areas, keyboard behavior, replies and existing reactions.

## 4. Profile access throughout Fantasy
- Use one shared member identity link wherever a real owner ID exists: standings, roster/team headers, matchup manager labels, draft picks, trade partners and chat authors.
- Keep fantasy team logos distinct from account photos. Player-name taps still open athlete profiles, not manager profiles.
- Preserve league/sport context when returning from profiles or messages; no new alternative fantasy screens.

## 5. Social within Scores
- Add a compact conversation section for each game, scoped by sport, competition and stable game ID, with member avatars/profile links, replies, reactions and report/block controls.
- Keep scores, play cards and box scores primary. Conversations are an intentional secondary view, not a large feed inserted above live action.
- Add an explicitly opt-in “watching” action and a small friends-watching row. Following a score or opening a game must not silently broadcast activity.
- Watching visibility respects activity privacy, mutual friendship, blocks and expiry; no permanent viewing history or location disclosure.
- Make existing member names in picks/results/leaderboards open the same profiles. Preserve the app's non-gambling language and current mini-game access settings.

## 6. Safety and privacy
- Enforce permissions before returning data or saving actions, not only by hiding buttons.
- Blocked pairs cannot follow, request/message or reveal watching activity; remove their content from personal social surfaces and allow unblocking from privacy settings.
- Hide connection lists and sensitive counts when visibility does not permit them. Shared-league suggestions must not reveal a person's private memberships.
- Keep message contents out of Site Admin aggregate insights. Reports follow the existing restricted moderation path, not a new admin message browser.
- Preserve existing follows, chats, group memberships and explicit privacy choices. Apply the chosen defaults to new accounts; never widen existing private settings automatically.

## Visual direction
Clean sports-native detail: compact avatar-led rows, balanced banners, restrained status marks, clear unread/request states and the user's saved colors. No oversized social dashboard, cluttered extra header buttons or nested cards. Phone-first, accessible touch targets and reduced-motion support.

## Technical details
- Reuse FriendsDirectory, UserAvatar, ChatRoomView, existing follow records and authenticated server functions. Ordinary member reads use user-scoped access; privileged reads require explicit authorization and field filtering.
- Extend existing messaging contracts with a durable request lifecycle and safe compatibility for existing threads. Database migrations include grants, RLS and indexes, with checks against direct unauthorized access.
- Add game-conversation and expiring watching records with sport/competition/game keys; do not backfill old games into sport_games.
- Use query-backed identity/discovery reads, bounded/paged results and batched preview fetches. Scope caches to the signed-in viewer and invalidate them on relationship/privacy changes.
- Keep public profile URLs stable and protect signed-in actions server-side; do not duplicate profiles into separate Fantasy and Scores versions.

## Verification and delivery
- Tests: mutual-follow transitions; request limits/accept/decline; block permissions; profile/list/count visibility; watching opt-in/expiry; sport/competition isolation.
- Verify search → follow → follow back → profile → exact message conversation, plus non-friend request/accept/decline and block/unblock with two designated accounts.
- Check entry points in every fantasy sport and Scores, empty states, refresh/back navigation and mobile keyboard behavior at 360, 402 and 430px.
- Verify the actual signed-in screens and persisted actions—not just whether a page reaches sign-in. If no authorized test session is available, identify precisely which checks remain blocked rather than call them complete.
- Deliver as one integrated upgrade, with completed work and any external blockers tracked in the roadmap.
