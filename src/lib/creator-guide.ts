export type GuideTab = "calendar" | "home" | "rankings" | "content" | "intel" | "library" | "queue" | "review";
export type GuidePage = { title: string; lead: string; points: string[]; tab?: GuideTab; adminOnly?: boolean };

const PAGES: GuidePage[] = [
  { title: "Getting around", lead: "Creator Studio is split into desks. Switch between them from the gold row of tabs under the logo.", points: [
    "The desk tabs stay pinned to the top as you scroll. On a phone, swipe the row sideways to see every desk.",
    "Get back here anytime from the Creator icon in the top bar, or Settings → Creator Studio.",
    "Copy bio link puts bbsports.app/ask on your clipboard so viewers can send you questions.",
    "Tap Guide in the header to reopen this walkthrough.",
  ] },
  { title: "Overview", lead: "Your home screen. It shows where your boards stand and what to work on this week.", tab: "home", points: [
    "Boards shows each of your rankings boards and its status: draft, submitted, approved or sent back.",
    "This week’s research lists top model picks you can jump straight into.",
    "Create a rankings board starts a new board in one tap.",
    "Quick create opens Production with a topic already chosen — Waivers, Booms, Matchup watch, Sit 'em and more. You pick the players next.",
  ] },
  { title: "Calendar", lead: "Every planned post on X and TikTok, at research-backed times, with who's doing it.", tab: "calendar", points: [
    "Week view: tap a day, then a post. Month view shows the whole month at a glance; tap a day to jump to it.",
    "Players are picked automatically about a day before each post: no injured, bye-week or already-kicked-off players, nobody who appeared in the last three days.",
    "My jobs shows only the posts assigned to you. You get a push when you're given a job and 20 minutes before it's due.",
    "Open editor shows the post in the normal builder. Change players, takes or the look, then Submit for approval.",
    "After an admin approves a TikTok post, save the slides, post them on TikTok with the caption, and tap Mark posted. X posts publish themselves once approved.",
    "Why these times explains the research behind every slot.",
  ] },
  { title: "Rankings Desk", lead: "Build your own NFL rankings. Your boards are private until you submit them.", tab: "rankings", points: [
    "Pick Weekly or Rest of season, then the season, week and scoring.",
    "Use BB baseline to start from the app’s rankings instead of a blank list.",
    "Drag players to reorder, or type a number to move a player straight to a spot. Add tiers and notes per player.",
    "Changes save automatically. Save draft saves right away.",
    "Submit sends the board for review. Nothing goes app-wide until it's approved.",
  ] },
  { title: "After you submit", lead: "Every board is reviewed before it goes public.", tab: "rankings", points: [
    "Approved: your board counts toward the consensus ranking shown in the Lab and league rankings.",
    "Changes requested: read the editor’s note, fix the board and submit again.",
    "Rejected or unpublished boards stop counting toward the consensus.",
    "Viewers can filter rankings by creator, so your board shows under your name once approved.",
  ] },
  { title: "Research Desk", lead: "All the data behind your content: model picks, player and team dossiers, and stat tables.", tab: "intel", points: [
    "Model picks lists the app’s Breakouts, Buy Lows and Sell Highs, ranked best to worst by Pick Rating.",
    "Player & team dossiers show a player’s or team’s outlook, usage, playoff schedule and defense against each position.",
    "Research metrics lets you sort every player by a stat. Filter by position and time span, search a name, or download the table.",
    "Create with this player sends the player straight to Production with their data filled in.",
  ] },
  { title: "Production", lead: "Make graphics for social posts: player cards, comparisons, trade posts, game posts and charts.", tab: "content", points: [
    "Tap a This week's posts button (Booms, Duds, Waiver adds, Risers) to get a finished draft in one tap, or pick any topic. Each topic says the question it answers.",
    "Pick or swap players by tapping their cards.",
    "Each player's take is written from their real data, leading with the story that matters most. Re-draft for another, or write your own. Writing style sets the tone (Analyst, Hype, Blunt, Funny), your own phrases and words to never use.",
    "Sizes: Story 9:16 for TikTok and Reels, Feed 4:5 for Instagram and Facebook posts, Square 1:1. Your scoring, size, layout, safe area and QR choices are remembered.",
    "Layouts: Equal rows, Lead spotlight, or Ranked list — compact numbered rows that keep a Top 5 readable on TikTok.",
    "Keep TikTok safe area on for TikTok and Reels: it keeps the story clear of the app's buttons and caption.",
    "The TikTok cover slide is your first slide: big headline, your players with a stat each, and a swipe prompt. Mystery mode hides who it is.",
    "Download PNG saves the graphic. Save all slides saves a whole carousel in posting order. Save updates the post you have open; Save as copy makes a new one in Saved work.",
  ] },
  { title: "Saved work", lead: "Everything you’ve made, in one place.", tab: "library", points: [
    "Search by title and reopen any saved graphic to edit it. Saving it again updates it instead of making a duplicate.",
    "Your saved work is private to your account.",
  ] },
  { title: "Live desk", lead: "Your stream console: what's on screen, the viewer queue and every number you need.", tab: "queue", adminOnly: true, points: [
    "The big screen is exactly what viewers see. Scene buttons (or keys 0–3, Q, P, C, B, S) switch it — Nothing gives a BB wall, green screen, black or a clear overlay.",
    "Stream it: the pop-out button opens just the on-air screen in its own window; the QR button opens it on your phone. On-air here fills this screen with a hidden controls button.",
    "Questions come in on the left, repeats folded together. ← / → picks a side, Space reveals the call, Enter saves it for everyone who asked and moves on.",
    "The right side has players (with talking points — PFF stays off screen), boards, live scores, recent calls and your notes. Go live tells the Ask page you're on.",
  ] },
  { title: "Editorial Review", lead: "Approve creator boards before they go app-wide.", tab: "review", adminOnly: true, points: [
    "Open a submitted board to see where it differs from the consensus.",
    "Approve & publish, Request changes with an editor’s note, or Reject.",
    "Consensus weight sets how much that board counts. Unpublish removes an approved board.",
    "Team & access in the header gives or removes Creator access.",
  ] },
];

/** Creators only see pages for desks they can open; admin-only desks are hidden from them. */
export function creatorGuide(isAdmin: boolean): GuidePage[] {
  return PAGES.filter((p) => isAdmin || !p.adminOnly);
}
