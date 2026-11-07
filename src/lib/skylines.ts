/**
 * Team-city skylines for Set Cards. Pure vector data, no images.
 *
 * Every city is a few hand-placed landmarks (the shapes people recognize the
 * city by) over a seeded run of filler buildings, drawn as a quiet silhouette on
 * the horizon of the set's scene. Keyed by ESPN team code per sport, with the
 * common alternate codes as aliases. Heights are in "skyline units" where 300 is
 * the tallest a card ever draws; `drawSkyline` scales to fit.
 */
import type { CardSport } from "./cards";

export type BuildingKind =
  | "box" // plain block
  | "step" // block with two setbacks
  | "taper" // narrows toward the top
  | "spire" // block with a thin spire
  | "antenna" // block with one or two masts
  | "twin" // block with two spires (Nashville's Batman building)
  | "needle" // thin shaft with a disc near the top (Space Needle, Reunion Tower)
  | "dome" // low base with a dome
  | "pyramid" // triangle (Memphis, Luxor, Transamerica)
  | "obelisk" // tall thin taper with a point (Washington Monument)
  | "cylinder" // rounded top
  | "crown" // block topped with a crown of spikes (Charlotte)
  | "slab" // wide and short
  | "tiara" // block with a tiara of curved bars (Cincinnati)
  | "sphere"; // a ball on a short base (Las Vegas Sphere)

export interface Building {
  /** Center x, 0–1000 across the horizon. */
  x: number;
  /** Height in skyline units. */
  h: number;
  /** Width in skyline units. */
  w: number;
  kind: BuildingKind;
}

export interface Skyline {
  city: string;
  landmarks: Building[];
  /** Seed for the filler run. */
  seed: number;
  /** Filler buildings across the horizon. */
  filler: number;
  /** Max filler height in skyline units. */
  fillerMax: number;
}

const L = (x: number, h: number, w: number, kind: BuildingKind): Building => ({ x, h, w, kind });

/** One skyline per city; team codes map onto these below. */
export const CITIES: Record<string, Skyline> = {
  oklahoma_city: { city: "Oklahoma City", seed: 11, filler: 24, fillerMax: 120, landmarks: [L(380, 300, 34, "spire"), L(300, 170, 44, "box"), L(470, 150, 60, "step"), L(600, 120, 46, "box")] },
  atlanta: { city: "Atlanta", seed: 12, filler: 26, fillerMax: 140, landmarks: [L(430, 300, 40, "spire"), L(560, 200, 44, "box"), L(330, 180, 56, "step"), L(680, 160, 40, "cylinder")] },
  boston: { city: "Boston", seed: 13, filler: 24, fillerMax: 130, landmarks: [L(420, 290, 46, "slab"), L(540, 260, 48, "antenna"), L(300, 150, 60, "box"), L(660, 120, 40, "dome")] },
  new_york: { city: "New York", seed: 14, filler: 34, fillerMax: 170, landmarks: [L(360, 300, 44, "spire"), L(620, 280, 40, "spire"), L(480, 240, 32, "taper"), L(740, 200, 50, "step"), L(240, 180, 36, "antenna")] },
  brooklyn: { city: "Brooklyn", seed: 15, filler: 30, fillerMax: 150, landmarks: [L(300, 300, 44, "spire"), L(560, 190, 46, "step"), L(680, 150, 60, "slab"), L(420, 170, 40, "box")] },
  charlotte: { city: "Charlotte", seed: 16, filler: 22, fillerMax: 120, landmarks: [L(460, 300, 48, "crown"), L(340, 200, 44, "step"), L(600, 180, 40, "taper"), L(720, 130, 46, "box")] },
  chicago: { city: "Chicago", seed: 17, filler: 32, fillerMax: 170, landmarks: [L(400, 300, 52, "antenna"), L(640, 270, 40, "taper"), L(520, 200, 46, "step"), L(280, 180, 42, "box"), L(760, 150, 60, "slab")] },
  cleveland: { city: "Cleveland", seed: 18, filler: 22, fillerMax: 120, landmarks: [L(440, 300, 40, "spire"), L(560, 230, 36, "spire"), L(320, 160, 56, "step"), L(680, 120, 40, "box")] },
  dallas: { city: "Dallas", seed: 19, filler: 26, fillerMax: 140, landmarks: [L(380, 300, 44, "box"), L(540, 260, 40, "taper"), L(680, 200, 30, "needle"), L(260, 170, 52, "step")] },
  denver: { city: "Denver", seed: 20, filler: 24, fillerMax: 130, landmarks: [L(420, 300, 46, "box"), L(560, 260, 44, "step"), L(300, 180, 40, "cylinder"), L(700, 150, 60, "slab")] },
  detroit: { city: "Detroit", seed: 21, filler: 24, fillerMax: 130, landmarks: [L(500, 300, 44, "cylinder"), L(440, 200, 30, "cylinder"), L(560, 200, 30, "cylinder"), L(320, 190, 40, "spire"), L(700, 150, 46, "step")] },
  san_francisco: { city: "San Francisco", seed: 22, filler: 28, fillerMax: 140, landmarks: [L(420, 300, 44, "cylinder"), L(560, 250, 30, "pyramid"), L(300, 180, 46, "step"), L(680, 160, 40, "box")] },
  houston: { city: "Houston", seed: 23, filler: 28, fillerMax: 150, landmarks: [L(440, 300, 46, "step"), L(580, 250, 42, "taper"), L(320, 220, 40, "spire"), L(700, 170, 50, "box")] },
  indianapolis: { city: "Indianapolis", seed: 24, filler: 22, fillerMax: 120, landmarks: [L(460, 300, 46, "antenna"), L(340, 200, 44, "step"), L(600, 150, 30, "obelisk"), L(720, 130, 50, "box")] },
  los_angeles: { city: "Los Angeles", seed: 25, filler: 28, fillerMax: 150, landmarks: [L(440, 300, 40, "spire"), L(560, 270, 44, "cylinder"), L(320, 200, 40, "box"), L(700, 180, 46, "step")] },
  memphis: { city: "Memphis", seed: 26, filler: 20, fillerMax: 110, landmarks: [L(300, 240, 110, "pyramid"), L(560, 260, 44, "box"), L(680, 180, 40, "step"), L(460, 150, 36, "spire")] },
  miami: { city: "Miami", seed: 27, filler: 30, fillerMax: 150, landmarks: [L(440, 300, 42, "box"), L(580, 260, 40, "spire"), L(320, 220, 44, "step"), L(700, 190, 36, "cylinder")] },
  milwaukee: { city: "Milwaukee", seed: 28, filler: 22, fillerMax: 120, landmarks: [L(460, 300, 46, "box"), L(340, 180, 40, "step"), L(600, 160, 30, "spire"), L(720, 120, 60, "slab")] },
  minneapolis: { city: "Minneapolis", seed: 29, filler: 24, fillerMax: 140, landmarks: [L(440, 300, 46, "box"), L(580, 270, 40, "spire"), L(320, 200, 44, "step"), L(700, 160, 40, "cylinder")] },
  new_orleans: { city: "New Orleans", seed: 30, filler: 22, fillerMax: 120, landmarks: [L(420, 300, 44, "box"), L(640, 150, 140, "dome"), L(300, 180, 40, "step"), L(540, 200, 36, "spire")] },
  orlando: { city: "Orlando", seed: 31, filler: 22, fillerMax: 120, landmarks: [L(460, 300, 44, "cylinder"), L(340, 190, 40, "box"), L(600, 170, 40, "step"), L(720, 130, 36, "spire")] },
  philadelphia: { city: "Philadelphia", seed: 32, filler: 28, fillerMax: 150, landmarks: [L(440, 300, 46, "box"), L(560, 280, 36, "spire"), L(620, 240, 32, "spire"), L(300, 200, 44, "step"), L(720, 150, 40, "dome")] },
  phoenix: { city: "Phoenix", seed: 33, filler: 22, fillerMax: 110, landmarks: [L(440, 300, 46, "box"), L(320, 190, 44, "step"), L(580, 170, 40, "taper"), L(720, 120, 60, "slab")] },
  portland: { city: "Portland", seed: 34, filler: 22, fillerMax: 120, landmarks: [L(440, 300, 46, "step"), L(320, 220, 50, "slab"), L(600, 180, 40, "box"), L(720, 140, 36, "spire")] },
  sacramento: { city: "Sacramento", seed: 35, filler: 20, fillerMax: 110, landmarks: [L(460, 300, 44, "box"), L(620, 170, 90, "dome"), L(320, 180, 40, "step"), L(740, 130, 40, "cylinder")] },
  salt_lake_city: { city: "Salt Lake City", seed: 36, filler: 20, fillerMax: 110, landmarks: [L(440, 300, 46, "box"), L(320, 200, 40, "step"), L(600, 180, 40, "spire"), L(720, 140, 44, "box")] },
  san_antonio: { city: "San Antonio", seed: 37, filler: 20, fillerMax: 110, landmarks: [L(600, 300, 30, "needle"), L(400, 220, 44, "box"), L(300, 160, 40, "step"), L(740, 130, 40, "cylinder")] },
  toronto: { city: "Toronto", seed: 38, filler: 30, fillerMax: 150, landmarks: [L(380, 300, 26, "needle"), L(540, 260, 46, "box"), L(660, 220, 40, "step"), L(260, 180, 40, "box")] },
  washington: { city: "Washington", seed: 39, filler: 18, fillerMax: 70, landmarks: [L(360, 300, 22, "obelisk"), L(640, 150, 120, "dome"), L(500, 90, 60, "slab"), L(240, 80, 60, "slab")] },
  arizona: { city: "Phoenix", seed: 40, filler: 22, fillerMax: 110, landmarks: [L(440, 300, 46, "box"), L(320, 190, 44, "step"), L(580, 170, 40, "taper"), L(720, 120, 60, "slab")] },
  baltimore: { city: "Baltimore", seed: 41, filler: 22, fillerMax: 120, landmarks: [L(440, 300, 46, "box"), L(600, 230, 30, "spire"), L(320, 200, 40, "step"), L(720, 140, 40, "cylinder")] },
  buffalo: { city: "Buffalo", seed: 42, filler: 20, fillerMax: 110, landmarks: [L(460, 300, 46, "box"), L(340, 190, 44, "step"), L(600, 170, 36, "spire"), L(720, 120, 50, "slab")] },
  cincinnati: { city: "Cincinnati", seed: 43, filler: 22, fillerMax: 120, landmarks: [L(460, 300, 46, "tiara"), L(340, 240, 40, "box"), L(600, 180, 40, "step"), L(720, 130, 40, "cylinder")] },
  green_bay: { city: "Green Bay", seed: 44, filler: 16, fillerMax: 70, landmarks: [L(480, 150, 240, "dome"), L(300, 110, 40, "spire"), L(720, 90, 50, "box")] },
  jacksonville: { city: "Jacksonville", seed: 45, filler: 22, fillerMax: 120, landmarks: [L(460, 300, 44, "box"), L(340, 220, 40, "step"), L(600, 200, 40, "cylinder"), L(720, 140, 40, "spire")] },
  kansas_city: { city: "Kansas City", seed: 46, filler: 22, fillerMax: 120, landmarks: [L(440, 300, 44, "spire"), L(320, 200, 40, "step"), L(620, 240, 26, "obelisk"), L(740, 130, 50, "box")] },
  las_vegas: { city: "Las Vegas", seed: 47, filler: 22, fillerMax: 120, landmarks: [L(360, 300, 26, "needle"), L(560, 200, 120, "pyramid"), L(720, 170, 70, "sphere"), L(260, 160, 50, "box")] },
  nashville: { city: "Nashville", seed: 48, filler: 22, fillerMax: 120, landmarks: [L(460, 300, 50, "twin"), L(340, 200, 44, "box"), L(600, 170, 40, "step"), L(720, 130, 40, "cylinder")] },
  pittsburgh: { city: "Pittsburgh", seed: 49, filler: 24, fillerMax: 130, landmarks: [L(440, 300, 50, "box"), L(580, 260, 40, "spire"), L(620, 220, 30, "spire"), L(300, 180, 44, "step")] },
  seattle: { city: "Seattle", seed: 50, filler: 26, fillerMax: 140, landmarks: [L(300, 280, 30, "needle"), L(520, 300, 46, "box"), L(640, 240, 40, "step"), L(740, 170, 40, "cylinder")] },
  tampa: { city: "Tampa", seed: 51, filler: 22, fillerMax: 120, landmarks: [L(440, 300, 44, "box"), L(580, 220, 40, "cylinder"), L(320, 190, 40, "step"), L(720, 140, 40, "spire")] },
  foxborough: { city: "Boston", seed: 13, filler: 24, fillerMax: 130, landmarks: [L(420, 290, 46, "slab"), L(540, 260, 48, "antenna"), L(300, 150, 60, "box"), L(660, 120, 40, "dome")] },
};

/** ESPN team code → city key. Alternate codes included so old prints still resolve. */
export const TEAM_CITY: Record<CardSport, Record<string, string>> = {
  nba: {
    ATL: "atlanta", BOS: "boston", BKN: "brooklyn", BRK: "brooklyn", CHA: "charlotte", CHO: "charlotte", CHI: "chicago", CLE: "cleveland",
    DAL: "dallas", DEN: "denver", DET: "detroit", GS: "san_francisco", GSW: "san_francisco", HOU: "houston", IND: "indianapolis",
    LAC: "los_angeles", LAL: "los_angeles", MEM: "memphis", MIA: "miami", MIL: "milwaukee", MIN: "minneapolis", NO: "new_orleans", NOP: "new_orleans",
    NY: "new_york", NYK: "new_york", OKC: "oklahoma_city", ORL: "orlando", PHI: "philadelphia", PHX: "phoenix", PHO: "phoenix", POR: "portland",
    SAC: "sacramento", SA: "san_antonio", SAS: "san_antonio", TOR: "toronto", UTAH: "salt_lake_city", UTA: "salt_lake_city", WSH: "washington", WAS: "washington",
  },
  nfl: {
    ARI: "arizona", ATL: "atlanta", BAL: "baltimore", BUF: "buffalo", CAR: "charlotte", CHI: "chicago", CIN: "cincinnati", CLE: "cleveland",
    DAL: "dallas", DEN: "denver", DET: "detroit", GB: "green_bay", HOU: "houston", IND: "indianapolis", JAX: "jacksonville", JAC: "jacksonville",
    KC: "kansas_city", LV: "las_vegas", LAC: "los_angeles", LAR: "los_angeles", LA: "los_angeles", MIA: "miami", MIN: "minneapolis", NE: "foxborough",
    NO: "new_orleans", NYG: "new_york", NYJ: "new_york", PHI: "philadelphia", PIT: "pittsburgh", SF: "san_francisco", SEA: "seattle",
    TB: "tampa", TEN: "nashville", WSH: "washington", WAS: "washington",
  },
};

export function skylineFor(sport: CardSport, teamCode: string): Skyline {
  const key = TEAM_CITY[sport][teamCode.toUpperCase()] ?? "oklahoma_city";
  return CITIES[key]!;
}

function seeded(seed: number) {
  let s = seed * 9301 + 49297;
  return () => { s = (s * 9301 + 49297) % 233280; return s / 233280; };
}

/** The full horizon: landmarks plus the seeded filler run, sorted left to right. */
export function skylineBuildings(sk: Skyline): Building[] {
  const rnd = seeded(sk.seed);
  const out: Building[] = [...sk.landmarks];
  for (let i = 0; i < sk.filler; i += 1) {
    const x = 20 + rnd() * 960;
    const h = 30 + rnd() * rnd() * sk.fillerMax;
    const w = 18 + rnd() * 40;
    out.push({ x, h, w, kind: rnd() < 0.15 ? "step" : "box" });
  }
  return out.sort((a, b) => a.x - b.x);
}

type Ctx = CanvasRenderingContext2D;

/**
 * Draw the skyline as a silhouette. `y0` is the ground line, `width` the span
 * the 0–1000 horizon maps to, `scale` the pixels per skyline unit. Window lights
 * are drawn when `windows` is given (sparse, seeded, never twice the same).
 */
export function drawSkyline(g: Ctx, sk: Skyline, x0: number, y0: number, width: number, scale: number, fill: string, windows?: { color: string; density: number }) {
  const sx = width / 1000;
  const bs = skylineBuildings(sk);
  g.save();
  g.fillStyle = fill;
  for (const b of bs) {
    const cx = x0 + b.x * sx, w = b.w * scale, h = b.h * scale, left = cx - w / 2;
    switch (b.kind) {
      case "box":
      case "slab": g.fillRect(left, y0 - h, w, h); break;
      case "step": g.fillRect(left, y0 - h * 0.6, w, h * 0.6); g.fillRect(left + w * 0.15, y0 - h * 0.85, w * 0.7, h * 0.85); g.fillRect(left + w * 0.3, y0 - h, w * 0.4, h); break;
      case "taper": g.beginPath(); g.moveTo(left, y0); g.lineTo(left + w * 0.2, y0 - h); g.lineTo(left + w * 0.8, y0 - h); g.lineTo(left + w, y0); g.closePath(); g.fill(); break;
      case "spire": g.fillRect(left, y0 - h * 0.78, w, h * 0.78); g.beginPath(); g.moveTo(left + w * 0.25, y0 - h * 0.78); g.lineTo(cx, y0 - h * 0.92); g.lineTo(left + w * 0.75, y0 - h * 0.78); g.closePath(); g.fill(); g.fillRect(cx - 1.5 * scale, y0 - h, 3 * scale, h * 0.1); break;
      case "antenna": g.fillRect(left, y0 - h * 0.82, w, h * 0.82); g.fillRect(left + w * 0.3, y0 - h, 2 * scale, h * 0.18); g.fillRect(left + w * 0.7, y0 - h * 0.96, 2 * scale, h * 0.14); break;
      case "twin": g.fillRect(left, y0 - h * 0.7, w, h * 0.7); g.beginPath(); g.moveTo(left + w * 0.1, y0 - h * 0.7); g.lineTo(left + w * 0.25, y0 - h); g.lineTo(left + w * 0.4, y0 - h * 0.7); g.closePath(); g.fill(); g.beginPath(); g.moveTo(left + w * 0.6, y0 - h * 0.7); g.lineTo(left + w * 0.75, y0 - h); g.lineTo(left + w * 0.9, y0 - h * 0.7); g.closePath(); g.fill(); break;
      case "needle": g.fillRect(cx - w * 0.12, y0 - h, w * 0.24, h); g.beginPath(); g.ellipse(cx, y0 - h * 0.82, w * 0.55, h * 0.05, 0, 0, Math.PI * 2); g.fill(); g.beginPath(); g.moveTo(cx - w * 0.3, y0); g.lineTo(cx - w * 0.1, y0 - h * 0.5); g.lineTo(cx + w * 0.1, y0 - h * 0.5); g.lineTo(cx + w * 0.3, y0); g.closePath(); g.fill(); break;
      case "dome": g.fillRect(left, y0 - h * 0.45, w, h * 0.45); g.beginPath(); g.ellipse(cx, y0 - h * 0.45, w * 0.42, h * 0.55, 0, Math.PI, 0); g.fill(); g.fillRect(cx - 1.5 * scale, y0 - h, 3 * scale, h * 0.08); break;
      case "pyramid": g.beginPath(); g.moveTo(left, y0); g.lineTo(cx, y0 - h); g.lineTo(left + w, y0); g.closePath(); g.fill(); break;
      case "obelisk": g.beginPath(); g.moveTo(cx - w * 0.5, y0); g.lineTo(cx - w * 0.32, y0 - h * 0.9); g.lineTo(cx, y0 - h); g.lineTo(cx + w * 0.32, y0 - h * 0.9); g.lineTo(cx + w * 0.5, y0); g.closePath(); g.fill(); break;
      case "cylinder": g.fillRect(left, y0 - h * 0.92, w, h * 0.92); g.beginPath(); g.ellipse(cx, y0 - h * 0.92, w / 2, h * 0.08, 0, Math.PI, 0); g.fill(); break;
      case "crown": g.fillRect(left, y0 - h * 0.85, w, h * 0.85); for (let k = 0; k < 5; k += 1) { const px = left + (w * (k + 0.5)) / 5; g.beginPath(); g.moveTo(px - w * 0.08, y0 - h * 0.85); g.lineTo(px, y0 - h * (k === 2 ? 1 : 0.95)); g.lineTo(px + w * 0.08, y0 - h * 0.85); g.closePath(); g.fill(); } break;
      case "tiara": g.fillRect(left, y0 - h * 0.88, w, h * 0.88); g.beginPath(); g.moveTo(left, y0 - h * 0.88); g.quadraticCurveTo(cx, y0 - h * 1.12, left + w, y0 - h * 0.88); g.closePath(); g.fill(); break;
      case "sphere": g.fillRect(cx - w * 0.15, y0 - h * 0.3, w * 0.3, h * 0.3); g.beginPath(); g.arc(cx, y0 - h * 0.62, h * 0.38, 0, Math.PI * 2); g.fill(); break;
    }
  }
  if (windows) {
    const rnd = seeded(sk.seed * 7 + 3);
    g.fillStyle = windows.color;
    const count = Math.round((width / 100) * windows.density * 4);
    for (let i = 0; i < count; i += 1) {
      const b = bs[Math.floor(rnd() * bs.length)]!;
      if (b.kind === "needle" || b.kind === "obelisk" || b.kind === "pyramid" || b.kind === "sphere") continue;
      const x = x0 + b.x * sx - (b.w * scale) / 2 + rnd() * b.w * scale * 0.9;
      const y = y0 - rnd() * b.h * scale * 0.8;
      if (y < y0 - 6) g.fillRect(x, y, 2 * scale * 0.8 + 0.6, 3 * scale * 0.8 + 0.6);
    }
  }
  g.restore();
}
