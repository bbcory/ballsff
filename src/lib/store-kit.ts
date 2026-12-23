/**
 * App Store Kit — pure data and math for the admin screenshot builder
 * (/admin/store). The canvas drawing lives in store-kit-canvas.ts; the listing
 * copy here is the source of truth for App Store Connect (also mirrored in
 * docs/app-store-listing.md).
 */

/**
 * Screenshot sizes App Store Connect accepts (portrait), checked against Apple's
 * screenshot specifications in Nov 2026. One iPhone set is required (the large display
 * scales down to the others); the 13" iPad set is required when the app runs on iPad.
 */
export const STORE_SIZES = [
  { id: "iphone69", label: 'iPhone 6.9"', hint: "Upload this one · 1290 × 2796", w: 1290, h: 2796, device: "phone" },
  { id: "iphone63", label: 'iPhone 6.3"', hint: "Optional · 1206 × 2622", w: 1206, h: 2622, device: "phone" },
  { id: "iphone65", label: 'iPhone 6.5"', hint: "Optional · 1242 × 2688", w: 1242, h: 2688, device: "phone" },
  { id: "ipad13", label: 'iPad 13"', hint: "Required for iPad · 2064 × 2752", w: 2064, h: 2752, device: "tablet" },
] as const;
export type StoreSizeId = (typeof STORE_SIZES)[number]["id"];
export type StoreSize = (typeof STORE_SIZES)[number];

/**
 * Creative assets (App Store, iOS 27+): the wide header on the product page and the
 * image shown in search results. Key art must sit inside the safe area — the rest can
 * be cropped on any device. No transparency (exported as JPEG).
 */
export const STORE_CREATIVE = [
  { id: "search", label: "Search results", hint: "3:2 · 3840 × 2560", w: 3840, h: 2560, safe: { x: 836, y: 765, w: 2168, h: 1030 } },
  { id: "header", label: "Product page header", hint: "21:9 · 3840 × 1646", w: 3840, h: 1646, safe: { x: 1097, y: 493, w: 1646, h: 661 } },
] as const;
export type StoreCreativeId = (typeof STORE_CREATIVE)[number]["id"];
export type StoreCreative = (typeof STORE_CREATIVE)[number];

/** Lines on the two creative assets. They are built to look different: search shows three screens, the header is one idea. */
export const CREATIVE_COPY = {
  search: { kicker: "BB SPORTS", lines: ["Fantasy.", "Live scores.", "Cards."], sub: "One app for your leagues, every game and a pack a day." },
  header: { kicker: "BB SPORTS", lines: ["Run your league.", "Rip a pack."], sub: "Fantasy · Live scores · Cards" },
} as const;

/** The panels whose screenshots fill the three phones on the search asset, left to right. */
export const SEARCH_PANEL_IDS = ["live", "fantasy", "packs"] as const;
/** The panel whose screenshot sits behind the header. */
export const HEADER_PANEL_ID = "packs";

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
 * The screenshot set, in App Store order (10 max). The first three show in search
 * results when there's no search asset, so they carry what the app is: fantasy,
 * live scores, cards.
 */
export const STORE_PANELS: StorePanel[] = [
  {
    id: "fantasy",
    headline: "Fantasy, done right",
    sub: "Redraft, dynasty, keeper and knockout leagues with projections that match everywhere.",
    route: "/matchups",
    shot: "A close matchup with every starter on one screen, projections and win odds showing. Take it on a game day so the numbers are live.",
  },
  {
    id: "live",
    headline: "Live scores that keep up",
    sub: "Sub-second scores, plays one at a time, win probability and your players' fantasy points.",
    route: "/live",
    shot: "A live NFL or NBA game page: play cards with the win chance visible. Mid-game, not after the final.",
  },
  {
    id: "packs",
    headline: "Rip a pack every day",
    sub: "A free pack daily. Cards come from real games, in finishes from Chrome to a Black 1/1.",
    route: "/cards?view=packs",
    shot: "Mid-rip with the cards rising out of the pack, or a rare card just landed with its name showing. Screenshot during the opening.",
  },
  {
    id: "binder",
    headline: "Collect real games",
    sub: "Player Cards level up from Bronze to Eclipse as the real player performs.",
    route: "/cards?view=binder",
    shot: "Your binder with rare finishes in view, or one card open and tilted so the material catches the light.",
  },
  {
    id: "trades",
    headline: "Trade cards with anyone",
    sub: "Offers and counters, a trade block, a wishlist with matches and an open trade board.",
    route: "/cards?view=trades",
    shot: "The Trade Center with an offer showing both sides, or the trade builder with cards picked and the value meter visible. No one else's username in view.",
  },
  {
    id: "lab",
    headline: "The Lab",
    sub: "Trade Calculator, Start/Sit, Buy Low, Sell High and streams, graded every week.",
    route: "/lab/trade",
    shot: "Trade Calculator with a finished two-sided trade and the Value Grade showing. Alternative: Breakouts board with its hit rate.",
  },
  {
    id: "games",
    headline: "Games that never repeat",
    sub: "Build a perfect season, become a Baller and play the daily knowledge games.",
    route: "/games",
    shot: "A perfect-season run mid-build or a Becoming a Baller season screen. Pick one with a full, good-looking board.",
  },
  {
    id: "today",
    headline: "Your day, your week",
    sub: "Games, matchups with live odds, daily challenges and free Live Picks for BB Points.",
    route: "/today",
    shot: "My Day on a day with games: your matchups with win odds, BB Level and today's challenges in view.",
  },
  {
    id: "level",
    headline: "Earn it all",
    sub: "30 BB Levels, daily streaks and free packs for winning. Nothing to buy, ever.",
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

/** Where everything sits on a panel. Scales from the 6.9" size so every phone size matches; iPad has its own. */
export function panelLayout(size: { w: number; h: number; device?: "phone" | "tablet" }): PanelLayout {
  const { w, h } = size;
  if (size.device === "tablet") {
    // iPad: no phone bezel (Apple rejects iPhone frames in iPad screenshots). A wide screen
    // card under the headline that runs off the bottom, with a thin gold edge.
    const s = w / 2064;
    const headlineSize = Math.round(190 * s);
    const subSize = Math.round(62 * s);
    const border = Math.round(6 * s);
    const frameW = Math.round(w * 0.74);
    const frameX = Math.round((w - frameW) / 2);
    const frameY = Math.round(h * 0.3);
    const frameH = h - frameY + Math.round(120 * s);
    const frameR = Math.round(70 * s);
    return {
      w, h,
      kicker: { y: Math.round(h * 0.066), size: Math.round(56 * s) },
      headline: { y: Math.round(h * 0.15), size: headlineSize, lineGap: Math.round(headlineSize * 0.98), maxWidth: Math.round(w * 0.86) },
      sub: { y: Math.round(h * 0.235), size: subSize, lineGap: Math.round(subSize * 1.3), maxWidth: Math.round(w * 0.74) },
      frame: { x: frameX, y: frameY, w: frameW, h: frameH, r: frameR, border },
      screen: { x: frameX + border, y: frameY + border, w: frameW - border * 2, h: frameH - border * 2, r: frameR - border },
    };
  }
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

/** Phone rectangles for the search asset: three phones fanned inside the safe area's right side. */
export function searchPhones(c: { safe: { x: number; y: number; w: number; h: number } }) {
  const { safe } = c;
  const ph = Math.round(safe.h * 0.9);
  const pw = Math.round(ph * (9 / 19.5));
  // The phones overlap a little (the middle one sits on top) so the words get room.
  const gap = -Math.round(pw * 0.1);
  const total = pw * 3 + gap * 2;
  const x0 = safe.x + safe.w - total;
  const cy = safe.y + safe.h / 2;
  return [-1, 0, 1].map((k, i) => ({ x: x0 + i * (pw + gap), y: Math.round(cy - ph / 2 + (k === 0 ? -ph * 0.03 : ph * 0.03)), w: pw, h: ph, rot: k * 0.05 }));
}

export function creativeFileName(c: { id: string; w: number; h: number }) {
  return `bb-sports-${c.id}-${c.w}x${c.h}.jpg`;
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
    kept[maxLines - 1] = `${(kept[maxLines - 1] ?? "").replace(/[.,]$/, "")}…`;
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
    "New: trade cards with anyone, Team and Player packs, a rebuilt pack opening and free packs for streaks and matchup wins. Plus a full Games section.",
  // Comma-separated, no spaces. Don't repeat words from the name or subtitle (sports, fantasy, live, scores, cards) — Apple already indexes those.
  keywords:
    "football,basketball,nfl,nba,dynasty,trade calculator,start sit,waivers,draft,packs,collect,trading",
  description: `BB Sports is fantasy leagues, live scores and collectible cards in one app, built by a fantasy manager who got tired of switching between five of them. Everything is free and earned by playing. There is nothing to buy.

FANTASY LEAGUES, DONE RIGHT
Redraft, dynasty, keeper, best ball, auction, knockout and category or roto leagues across football, basketball, hockey, baseball and college. Waivers with FAAB, 2 to 4 team trades, startup pick trading, a Trade Finder, co-managers, playoff mode, season awards and a Season Wrapped. Link your ESPN league to bring in its history, lore and a GOAT Ladder. Projections match on every screen and respect your league's custom scoring.

LIVE SCORES THAT KEEP UP
Sub-second scoreboards, play-by-play that lands one play at a time, drive trackers, win probability and live fantasy points for your players. NFL, NBA, college football, MLB, NHL, soccer, UFC, F1, NASCAR, golf and tennis, with alerts for the moments you care about.

RIP A PACK EVERY DAY
A free pack every day, and more for check-in streaks, matchup wins, Live Picks runs and the daily Games. Every card comes from a real game this season. Pull the pack open with your finger, watch the cards come out one at a time and see your best card land last. Open Team packs for one team or Player packs for one player. Odds are shown in the app before you open.

COLLECT AND TRADE
Set Cards come in finishes from Chrome to a one-of-one Black. Player Cards cut from Bronze to Eclipse level up as the real player performs and as you collect his games. Trade cards with anyone: send offers and counters, put spares on your trade block, keep a wishlist and post on the open trade board. Cards trade for cards only. No real money, ever.

THE LAB
A research desk for your lineup: Trade Calculator with a 1 to 99 Value Grade, Start/Sit, Breakout, Buy Low and Sell High boards graded every week against what actually happened, D/ST and kicker streams, handcuffs, touchdown luck, weather and deep usage stats.

GAMES
Build a perfect season from a random team and era, create a player and take him through a full career in Becoming a Baller, and play daily knowledge games across every major sport. New boards every day.

MY DAY, MY WEEK, LIVE PICKS
My Day puts your teams' games, your matchups with live odds and today's challenges on one screen. My Week recaps your whole week across every league. Live Picks are free calls on live games for BB Points and streak bonuses.

BB POINTS AND BB LEVEL
Earn points for showing up, following games, winning matchups and your cards' big games. Climb 100 levels for bonus packs, Vault packs, frames, banners and titles.

ALSO IN THE APP
League and direct chats where you can share scores, plays, trades and card pulls. Postseason brackets. Stubs, a passport for every game you've attended. Injury reports with a 3D body map. A black and gold look with premium themes.

Questions or ideas? Join the BB Sports Discord from the app and tell us what to build next.`,
  whatsNew: `• Card trading: send offers and counters, a trade block, a wishlist with matches and an open trade board. Duplicates are now kept as spares to trade or recycle.
• Team packs and Player packs: open a pack of just one team or one player.
• Pack opening rebuilt: the tear follows your finger, cards rise out of the wrapper and your best card comes last. The summary shows what the pack did for your Player Cards.
• Free packs for 7-day streaks, matchup wins, Live Picks runs and sweeping the daily Games.
• Binder: search, sort and a By player view.
• Dynasty: startup pick trading and a new My Team screen before your draft.
• Chats rebuilt, with sharing from anywhere in the app.`,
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
