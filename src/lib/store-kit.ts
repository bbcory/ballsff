/**
 * App Store Kit — pure data and math for the admin screenshot builder
 * (/admin/store). The canvas drawing lives in store-kit-canvas.ts; the listing
 * copy here is the source of truth for App Store Connect (also mirrored in
 * docs/app-store-listing.md).
 */

/** Screenshot sizes App Store Connect accepts (portrait). 6.9" is the one Apple requires. */
export const STORE_SIZES = [
  { id: "iphone69", label: 'iPhone 6.9"', hint: "Required · 1290 × 2796", w: 1290, h: 2796 },
  { id: "iphone65", label: 'iPhone 6.5"', hint: "Optional · 1242 × 2688", w: 1242, h: 2688 },
] as const;
export type StoreSizeId = (typeof STORE_SIZES)[number]["id"];
export type StoreSize = (typeof STORE_SIZES)[number];

export interface StorePanel {
  id: string;
  /** Big display line on the panel (keep to ~3 words, two lines max). */
  headline: string;
  /** One supporting sentence under the headline. */
  sub: string;
  /** Where to take the raw screenshot. */
  route: string;
  /** What should be on screen when you take it. */
  shot: string;
}

/**
 * The screenshot set, in App Store order. The first three show in search
 * results, so they carry the newest, most different things about the app.
 */
export const STORE_PANELS: StorePanel[] = [
  {
    id: "baller",
    headline: "Ask the Big Baller",
    sub: "A fantasy helper who knows your roster, your scoring and this week's matchup.",
    route: "/baller",
    shot: "A finished answer to a start/sit or trade question with the reasons showing. Use a real question (“Who do I start at flex?”). Quick or Deep mode both work; Deep looks fuller.",
  },
  {
    id: "start",
    headline: "Every league, one screen",
    sub: "Your leagues as a live race with win chances, plus the one thing that needs you right now.",
    route: "/start",
    shot: "Start screen on a game day with lanes moving and a hero card showing (a starter who's out, a trade waiting, or last week's result).",
  },
  {
    id: "live",
    headline: "Live scores that keep up",
    sub: "Sub-second scores, play-by-play one play at a time, win probability and live fantasy points.",
    route: "/live",
    shot: "A live NFL or NBA game page: the drive tracker / play cards with the win chance visible. Take it mid-game, not after the final.",
  },
  {
    id: "lab",
    headline: "The Lab",
    sub: "Trade Calculator, Start/Sit, Buy Low, Sell High, streams and a graded track record.",
    route: "/lab/trade",
    shot: "Trade Calculator with a finished two-sided trade and the Value Grade showing. Alternative: Breakouts board with its hit rate.",
  },
  {
    id: "cards",
    headline: "Collect real games",
    sub: "Free daily packs. Player Cards cut from Bronze to Eclipse that level up from real performances.",
    route: "/cards",
    shot: "Your binder or a card up close in a rare finish (Gold Foil, Nebula, Molten). Tilt so the material catches the light before you capture.",
  },
  {
    id: "today",
    headline: "Your day, your week",
    sub: "Games, matchups with live odds, daily challenges and free Live Picks for BB Points.",
    route: "/today",
    shot: "My Day on a day with games: your matchups with win odds, BB Level and today's challenges in view.",
  },
  {
    id: "roster",
    headline: "Set it and win",
    sub: "Lineups, waivers, 2–4 team trades, knockout leagues and projections that match everywhere.",
    route: "/roster",
    shot: "Your roster or a matchup with all starters on one screen and projections showing. Pick a week with a close matchup.",
  },
  {
    id: "level",
    headline: "Level up",
    sub: "30 BB Levels, daily streaks and challenges, Vault packs and rewards worth earning.",
    route: "/points",
    shot: "BB Points page with your level ladder and today's streak/challenges. Best with a streak going.",
  },
];

export interface PanelLayout {
  w: number;
  h: number;
  /** Brand kicker (mark + wordmark) baseline. */
  kicker: { y: number; size: number };
  /** Headline baseline y, font size. */
  headline: { y: number; size: number; lineGap: number; maxWidth: number };
  sub: { y: number; size: number; lineGap: number; maxWidth: number };
  /** Phone bezel rect. */
  frame: { x: number; y: number; w: number; h: number; r: number; border: number };
  /** Screen rect inside the bezel (where the screenshot goes). */
  screen: { x: number; y: number; w: number; h: number; r: number };
}

/** Where everything sits on a panel. Scales from the 6.9" size so both sizes match. */
export function panelLayout(size: { w: number; h: number }): PanelLayout {
  const { w, h } = size;
  const s = w / 1290;
  const headlineSize = Math.round(132 * s);
  const subSize = Math.round(46 * s);
  const frameW = Math.round(w * 0.8);
  const border = Math.round(18 * s);
  const frameH = Math.round(frameW * (19.5 / 9)) + border * 2;
  const frameX = Math.round((w - frameW) / 2);
  const frameY = Math.round(h * 0.29);
  const frameR = Math.round(118 * s);
  return {
    w, h,
    kicker: { y: Math.round(h * 0.062), size: Math.round(40 * s) },
    headline: { y: Math.round(h * 0.135), size: headlineSize, lineGap: Math.round(headlineSize * 0.98), maxWidth: Math.round(w * 0.86) },
    sub: { y: Math.round(h * 0.215), size: subSize, lineGap: Math.round(subSize * 1.3), maxWidth: Math.round(w * 0.78) },
    frame: { x: frameX, y: frameY, w: frameW, h: frameH, r: frameR, border },
    screen: { x: frameX + border, y: frameY + border, w: frameW - border * 2, h: frameH - border * 2, r: frameR - border },
  };
}

/** Cover-fit a source image into a box, anchored to the top (status bar stays visible). */
export function fitCover(img: { w: number; h: number }, box: { w: number; h: number }) {
  const scale = Math.max(box.w / img.w, box.h / img.h);
  const w = img.w * scale, h = img.h * scale;
  return { x: (box.w - w) / 2, y: 0, w, h, scale };
}

/** Greedy word wrap by a measure function (canvas measureText or a char estimate). */
export function wrapLines(text: string, maxWidth: number, measure: (s: string) => number, maxLines = 3): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let cur = "";
  for (const word of words) {
    const next = cur ? `${cur} ${word}` : word;
    if (measure(next) <= maxWidth || !cur) cur = next;
    else { lines.push(cur); cur = word; }
  }
  if (cur) lines.push(cur);
  if (lines.length > maxLines) {
    const kept = lines.slice(0, maxLines);
    kept[maxLines - 1] = `${kept[maxLines - 1].replace(/[.,]$/, "")}…`;
    return kept;
  }
  return lines;
}

export function storeFileName(panel: StorePanel, size: StoreSize, index: number) {
  return `bb-sports-${size.id}-${String(index + 1).padStart(2, "0")}-${panel.id}.png`;
}

/** App Store Connect field limits (characters). */
export const STORE_LIMITS = { name: 30, subtitle: 30, promo: 170, keywords: 100, description: 4000, whatsNew: 4000 } as const;

export const STORE_LISTING = {
  name: "BB Sports and Fantasy",
  subtitle: "Fantasy, live scores & cards",
  promo:
    "New: Ask the Big Baller, a fantasy helper who knows your roster, your scoring and this week's matchup. Plus a new start screen, Live Picks and BB Level.",
  // Comma-separated, no spaces. Don't repeat words from the name (sports, fantasy) — Apple already indexes those.
  keywords:
    "football,basketball,nfl,nba,live scores,trade calculator,start sit,waivers,dynasty,draft,cards",
  description: `BB Sports is fantasy, live scores and collectible cards in one app, built by a fantasy manager who got tired of switching between five of them.

ASK THE BIG BALLER
A fantasy helper who actually knows your team. He reads your roster, your league's scoring and this week's matchup, then gives you the call with the reasons: who to start, who to pick up, how to beat your opponent, whether a trade helps you. Quick answers when you're in a hurry, a deep breakdown when it matters. He can even set the lineup change for you once you tap to confirm.

EVERY LEAGUE ON ONE SCREEN
The start screen shows all your leagues as a live race with win chances, plus the one thing that needs you right now: a starter who's out, a trade waiting, last week's result, your best waiver pickup, a new card set or a close start/sit call.

LIVE SCORES THAT KEEP UP
Sub-second scoreboards, play-by-play that lands one play at a time, drive trackers, win probability and live fantasy points for your players. NFL, NBA, college football, MLB, NHL, soccer, UFC, F1, NASCAR, golf and tennis, with alerts for the moments you care about.

FANTASY LEAGUES, DONE RIGHT
Redraft, dynasty, keeper, best ball, auction drafts, knockout leagues and category or roto formats across football, basketball, hockey, baseball and college. Waivers with FAAB, 2 to 4 team trades, a Trade Finder, co-managers, rule votes, league lore and a GOAT Ladder built from your real ESPN history. Projections match everywhere in the app and respect your league's custom scoring.

THE LAB
A research desk for your lineup: Trade Calculator with a 1 to 99 Value Grade, Start/Sit, Breakout, Buy Low and Sell High boards that get graded every week against what actually happened, D/ST and kicker streams, handcuffs, touchdown luck, weather, QB splits and deep usage stats.

COLLECT REAL GAMES
Open a free pack every day. Set Cards come from real games in six foil finishes, and Player Cards cut from Bronze to Eclipse level up as the real player performs. Rare finishes like Nebula, Molten and the Black 1/1 get their own reveal. Build your binder, pin a Showcase and climb the binder rankings. No real money, ever.

MY DAY, MY WEEK, LIVE PICKS
My Day puts your teams' games, your matchups with live odds and today's challenges on one screen. My Week recaps your whole week across every league with a card to save. Live Picks lets you make free calls on live games for BB Points and streak bonuses.

BB POINTS AND BB LEVEL
Earn points for showing up, following games, winning matchups and your cards' big games. Climb 30 levels for bonus packs, Vault packs, frames, banners and titles. Everything is earned in the app; there is nothing to buy.

ALSO IN THE APP
Stubs, a stadium passport for every game you've attended. Injury reports with a 3D body map. Box scores, game leaders and team stats in team colors. A black and gold look with premium themes.

Questions or ideas? Join the BB Sports Discord from the app and tell us what to build next.`,
  whatsNew: `• Ask the Big Baller: a fantasy helper who knows your roster, your scoring and this week's matchup. Ask who to start, who to pick up or how to beat your opponent and get the call with the reasons.
• New start screen: all your leagues as a live race with win chances, plus the one thing that needs you right now.
• My Day, My Week and Live Picks: your games, matchups and challenges on one screen, a weekly recap card, and free calls on live games for BB Points.
• BB Points 2.0 and BB Level: daily streaks, daily challenges and 30 levels of rewards.
• Live scores rebuilt for soccer, UFC, F1, NASCAR, golf and tennis, and a faster play-by-play feed everywhere.
• Cards: new finishes, inserts and binder rankings.`,
} as const;

/** Length check used by the admin page and tests. */
export function listingOverruns() {
  const over: string[] = [];
  for (const [k, max] of Object.entries(STORE_LIMITS) as [keyof typeof STORE_LIMITS, number][]) {
    const v = STORE_LISTING[k];
    if (v.length > max) over.push(`${k}: ${v.length}/${max}`);
  }
  return over;
}
