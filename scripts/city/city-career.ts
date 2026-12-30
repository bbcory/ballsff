// The street and his career: the newsstand's page shows his last game, and people say something about it.
// The words are src/lib/city/career-words.ts; this reads the save and paints. One hook each in corner.ts and corner-paint.ts.
import { listCareers, loadCareer } from "@/lib/career/store";
import { careerSays, lastNight, lastPage, type LastNight, type Told } from "@/lib/city/career-words";
import { newsFront } from "./corner-shops";
import { theirs } from "./from-career";
import { CORAL, HAND, INK, SIGN, text } from "./corner-paint";

const KEY = "bb-city-career";
let last: LastNight | null = null;

/** Read before the street is painted: the career he came in from, else the one played last. */
export async function readCareer() {
  try {
    const cards = theirs((await Promise.all([listCareers("nba"), listCareers("nfl")])).flat().flatMap((c) => (c ? [c] : [])));
    for (const c of cards) {
      const save = await loadCareer(c.sport, c.slot).catch(() => null);
      if (save) return void (last = lastNight(save));
    }
    last = null;
  } catch {
    last = null;
  }
}

const told = (): Told => {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? "{}") as Told;
  } catch {
    return {};
  }
};

/** A line about his last game, once per person per game; "" lets them talk as they always do. */
export function aboutHisGame(id: string, how: "pass" | "tap"): string {
  const out = careerSays(last, id, how, told());
  if (out.line)
    try {
      localStorage.setItem(KEY, JSON.stringify(out.told));
    } catch {
      // (Nowhere to keep it: they may say it again.)
    }
  return out.line;
}

/** A headline in as many lines as it needs, in the width of the page. */
function wrap(c: CanvasRenderingContext2D, words: string, max: number) {
  const out: string[] = [];
  for (const w of words.split(" ")) {
    const at = out.length - 1;
    if (at >= 0 && c.measureText(`${out[at]} ${w}`).width <= max) out[at] += ` ${w}`;
    else out.push(w);
  }
  return out;
}

/** The newsstand's front, with his game on the big page where "BAY WINS" was. No game: the front as it was. */
export function newsStand(c: CanvasRenderingContext2D, g: CanvasRenderingContext2D, w: number, h: number) {
  newsFront(c, g, w, h);
  const page = lastPage(last);
  if (!page) return;
  c.fillStyle = "#fbf6ea";
  c.fillRect(12, 36, 96, 116);
  c.font = HAND(15);
  const head = wrap(c, page.head, 88).slice(0, 4);
  head.forEach((line, i) => text(c, line, 60, 47 + i * 15, HAND(15), INK, "center", 90));
  const y = 47 + head.length * 15;
  c.fillStyle = CORAL;
  c.fillRect(20, y - 2, 80, 34);
  text(c, page.score!, 60, y + 16, SIGN(24), "#fbf6ea", "center", 76);
  c.fillStyle = "rgba(32,36,44,0.6)";
  for (let j = 0, at = y + 40; at < 150; j++, at += 6) c.fillRect(20, at, j % 3 === 2 ? 50 : 80, 2.4);
}
