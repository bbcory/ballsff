/**
 * Dynasty team write-ups (pure, tested in tests/dynasty-blurbs.test.ts).
 *
 * Every team gets two sentences built from its own roster: a headline from its strongest
 * story (window closing, rebuild arriving early, one-man roster, youngest core, pick hoard,
 * best room in the league, the hole, depth…) and a supporting line from a different story.
 * Each story has several wordings. Across one league the same story leads at most twice,
 * no wording is used twice, and no two write-ups open with the same words, so the list never
 * reads like a template. Choices are seeded by team and day, so they change over time but
 * don't reshuffle on every refresh.
 *
 * The window tag comes from the same Now / Future ranks the screen shows, so the tag, the
 * order and the words always agree.
 */

export type DynWindow = "contend" | "compete" | "retool" | "rebuild";

export interface BlurbPlayer { name: string; position: string; age: number | null }

export interface BlurbTeam {
  id: string;
  name: string;
  nowRank: number;
  futureRank: number;
  /** Teams in the league. */
  n: number;
  avgStarterAge: number | null;
  /** 1 = youngest starting lineup. */
  ageRank: number;
  firsts: number;
  /** 1 = most first-round picks; null when every team has the same number (nothing to say). */
  firstsRank: number | null;
  /** Most valuable player and his share of the roster's player value. */
  top: (BlurbPlayer & { share: number }) | null;
  young: BlurbPlayer[];
  aging: BlurbPlayer[];
  /** Player value two seasons out vs today (players only, no picks), e.g. -0.18. */
  trend: number;
  /** Starting-lineup value by position, ranked in the league (1 = best). */
  rooms: { position: string; rank: number }[];
  /** Bench value rank (1 = deepest). */
  depthRank: number;
}

/** Window from the Now / Future ranks (thirds of the league). */
export function dynastyWindow(nowRank: number, futureRank: number, n: number): DynWindow {
  const top = Math.ceil(n / 3), bottom = n - Math.floor(n / 3);
  const now = nowRank <= top ? "top" : nowRank > bottom ? "bottom" : "mid";
  const fut = futureRank <= top ? "top" : futureRank > bottom ? "bottom" : "mid";
  if (now === "top") return "contend";
  if (now === "bottom") return "rebuild";
  // Middle now: heading up = compete, heading down = retool.
  return futureRank <= nowRank ? "compete" : fut === "bottom" ? "retool" : "compete";
}

const ord = (n: number) => `${n}${n % 100 >= 11 && n % 100 <= 13 ? "th" : ["th", "st", "nd", "rd"][n % 10] ?? "th"}`;
const last = (p: BlurbPlayer) => p.name.trim().split(/\s+/).slice(1).join(" ") || p.name;
const who = (p: BlurbPlayer) => `${p.name}${p.age ? ` (${p.age})` : ""}`;
const list = (ps: BlurbPlayer[], max = 2) => {
  const xs = ps.slice(0, max).map(last);
  return xs.length <= 1 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs.at(-1)}`;
};
const ROOM: Record<string, string> = { QB: "quarterback room", RB: "backfield", WR: "receiver room", TE: "tight end spot" };
const room = (pos: string) => ROOM[pos] ?? `${pos} group`;

function hash(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

type Line = (t: BlurbTeam) => string;
interface Story { kind: string; score: number; heads: Line[]; details: Line[] }

/** Every story that fits this team, most notable first. */
function stories(t: BlurbTeam): Story[] {
  const { n, nowRank: now, futureRank: fut } = t;
  const third = Math.max(1, Math.round(n / 3));
  const out: Story[] = [];
  const add = (kind: string, score: number, heads: Line[], details: Line[]) => out.push({ kind, score, heads, details });
  const best = [...t.rooms].sort((a, b) => a.rank - b.rank)[0];
  const worst = [...t.rooms].sort((a, b) => b.rank - a.rank)[0];
  const old = t.aging[0], kid = t.young[0];

  if (now <= third && fut >= n - third + 1)
    add("closing", 9 + (fut - now) / n, [
      (x) => `The window is this season. ${ord(x.nowRank)} today, ${ord(x.futureRank)} two years out, and the gap is the whole story.`,
      (x) => `Built for right now and only right now: ${ord(x.nowRank)} this year, ${ord(x.futureRank)} on the two-year board.`,
      (x) => `Every week this lineup wins is borrowed time. It drops from ${ord(x.nowRank)} to ${ord(x.futureRank)} once the clock runs.`,
      (x) => `All-in whether they planned it or not. The roster that ranks ${ord(x.nowRank)} now projects ${ord(x.futureRank)} by year two.`,
    ], [
      (x) => (old ? `${who(old)} is the first domino when it tips.` : `The decline shows up fast once it starts.`),
      (x) => `The value falls about ${Math.abs(Math.round(x.trend * 100))}% over two seasons if nothing changes.`,
      (x) => (old ? `Selling ${last(old)} a year early beats selling him a year late.` : `Cashing in one vet now would soften the landing.`),
    ]);
  if (now >= n - third + 1 && fut <= third)
    add("rising", 9 + (now - fut) / n, [
      (x) => `The rebuild is ahead of schedule. ${ord(x.nowRank)} this season, ${ord(x.futureRank)} on the two-year board.`,
      (x) => `Ignore the record. A ${ord(x.futureRank)}-ranked future is sitting under a ${ord(x.nowRank)}-ranked present.`,
      (x) => `Bad now, scary later: ${ord(x.nowRank)} today and climbing to ${ord(x.futureRank)} as the kids grow up.`,
      (x) => `This is what a rebuild is supposed to look like. Bottom of the standings, top of the two-year board.`,
    ], [
      (x) => (kid ? `${list(x.young)} carry most of the upside.` : `The upside is spread across the whole roster.`),
      (x) => `Player value climbs ${Math.round(x.trend * 100)}% over the next two seasons on age alone.`,
      (x) => (kid ? `${who(kid)} is the centerpiece.` : `Patience is the whole plan.`),
    ]);
  if (now <= 3 && fut <= 3)
    add("powerhouse", 8.5, [
      (x) => `No window to worry about. ${ord(x.nowRank)} now and ${ord(x.futureRank)} later, which is the hardest thing to build in dynasty.`,
      (x) => `Good today, good in two years. Everyone else is picking a lane; this team doesn't have to.`,
      (x) => `The team to beat now and the team to beat later: ${ord(x.nowRank)} and ${ord(x.futureRank)}.`,
    ], [
      (x) => `Trading with them means paying a premium.`,
      (x) => (kid ? `${list(x.young)} keep it going after the vets age out.` : `The prime-age core keeps it steady.`),
    ]);
  if (now >= n - 2 && fut >= n - 2)
    add("basement", 8, [
      (x) => `Bottom of both boards: ${ord(x.nowRank)} now, ${ord(x.futureRank)} later. Time to pick a direction.`,
      (x) => `There's no "for now" or "for later" here yet. ${ord(x.nowRank)} today and ${ord(x.futureRank)} in two years.`,
      (x) => `Stuck at the bottom either way you look. The next few trades decide which way this goes.`,
    ], [
      (x) => (x.firsts ? `${x.firsts} first-round pick${x.firsts === 1 ? "" : "s"} are the way out.` : `With no firsts, it has to be trades.`),
      (x) => (old ? `${last(old)} is the one piece other teams would pay for.` : `Youth is the only currency worth buying.`),
    ]);
  if (now > third && now <= n - third && fut > third && fut <= n - third)
    add("middle", 4, [
      (x) => `Middle of the pack on both boards. ${ord(x.nowRank)} now, ${ord(x.futureRank)} later, and no obvious move either way.`,
      (x) => `Not good enough to push, not bad enough to tear down. ${ord(x.nowRank)} today, ${ord(x.futureRank)} in two years.`,
      (x) => `The dynasty no-man's-land: ${ord(x.nowRank)} and ${ord(x.futureRank)}. One trade tips it.`,
    ], [
      (x) => `The ${best ? room(best.position) : "best group"} is the thing to build around.`,
    ]);
  if (t.top && t.top.share >= 0.27)
    add("oneman", 6 + t.top.share * 6, [
      (x) => `This roster runs through ${x.top!.name}. He's ${Math.round(x.top!.share * 100)}% of the team's player value.`,
      (x) => `One player holds it up: ${who(x.top!)} is worth more than anyone else here by a mile.`,
      (x) => `Take ${last(x.top!)} away and it's a different team. ${Math.round(x.top!.share * 100)}% of the value sits with him.`,
    ], [
      (x) => `${last(x.top!)} at ${x.top!.position} is ${Math.round(x.top!.share * 100)}% of everything this roster is worth.`,
      (x) => `An injury to ${last(x.top!)} would hit harder here than anywhere.`,
    ]);
  if (t.top && (t.top.age ?? 99) <= 24 && t.top.share >= 0.15)
    add("cornerstone", 5.5, [
      (x) => `${who(x.top!)} is already the best asset on the roster, and the best years are still coming.`,
      (x) => `Building around a ${x.top!.age}-year-old ${x.top!.position} is about as safe as dynasty gets. ${x.top!.name} is that guy.`,
    ], [
      (x) => `${last(x.top!)} is ${x.top!.age}, so this core has years left.`,
    ]);
  if (t.ageRank <= 2 && t.avgStarterAge)
    add("youngest", 6, [
      (x) => `${x.ageRank === 1 ? "The youngest" : "The second-youngest"} lineup in the league at ${x.avgStarterAge!.toFixed(1)} on average.`,
      (x) => `Starters averaging ${x.avgStarterAge!.toFixed(1)} years old. Time is the one thing this team has plenty of.`,
      (x) => `Nobody's getting younger faster${x.ageRank === 1 ? "" : " except one team"}: a ${x.avgStarterAge!.toFixed(1)}-year-old lineup.`,
    ], [
      (x) => `The lineup averages ${x.avgStarterAge!.toFixed(1)}, ${x.ageRank === 1 ? "youngest" : "second-youngest"} in the league.`,
      (x) => (kid ? `${list(x.young)} are all 24 or younger.` : `Almost nobody here is past their prime.`),
    ]);
  if (t.ageRank >= t.n - 1 && t.avgStarterAge)
    add("oldest", 6, [
      (x) => `${x.ageRank === x.n ? "The oldest" : "The second-oldest"} lineup in the league, averaging ${x.avgStarterAge!.toFixed(1)}.`,
      (x) => `A ${x.avgStarterAge!.toFixed(1)}-year-old lineup. It works until it doesn't.`,
      (x) => `Veteran-heavy, with starters averaging ${x.avgStarterAge!.toFixed(1)} years old${old ? ` and ${who(old)} leading the way` : ""}.`,
    ], [
      (x) => `Starters average ${x.avgStarterAge!.toFixed(1)}, ${x.ageRank === x.n ? "oldest" : "second-oldest"} in the league.`,
      (x) => (old ? `${list(x.aging)} are at the age their positions fall off.` : `Several starters are near the age cliff.`),
    ]);
  if (old && !t.aging.slice(1).length && t.ageRank < t.n - 1)
    add("sellchip", 4.5, [
      (x) => `${who(old)} is the trade chip. Worth the most right now and only going down from here.`,
      (x) => `Keep ${last(old)} or sell high? At ${old.age ?? "his age"} the price won't get better.`,
    ], [
      (x) => `${who(old)} is the one to shop before the age curve hits.`,
      (x) => `${last(old)} is the vet a contender would pay up for.`,
    ]);
  if (t.firstsRank === 1 && t.firsts >= 2)
    add("picks", 6, [
      (x) => `${x.firsts} first-round picks, the most in the league. That's the ammo for any trade they want.`,
      (x) => `Holding the pick pile: ${x.firsts} firsts. Every rebuilding plan in the league goes through them.`,
    ], [
      (x) => `They also own ${x.firsts} first-round picks, the most of anyone.`,
      (x) => `${x.firsts} firsts give them room to buy whenever they want.`,
    ]);
  if (t.firstsRank != null && t.firsts === 0)
    add("nopicks", 5, [
      (x) => `No first-round picks left. Whatever this roster becomes, it has to become it through trades.`,
    ], [
      (x) => `With no firsts, there's no rookie help coming.`,
    ]);
  if (best && best.rank === 1)
    add("room", 5.5, [
      (x) => `Best ${room(best.position)} in the league. That's the edge every week.`,
      (x) => `Nobody has a ${room(best.position)} like this one. It's the first thing opponents notice.`,
      (x) => `The ${room(best.position)} ranks 1st in the league, and it's not close.`,
    ], [
      (x) => `The ${room(best.position)} is the best in the league.`,
      (x) => `A league-best ${room(best.position)} gives them something to trade from.`,
    ]);
  if (worst && worst.rank >= t.n - 1 && t.n >= 6)
    add("hole", 5, [
      (x) => `The ${room(worst.position)} is the problem: ${ord(worst.rank)} of ${x.n}.`,
      (x) => `Everything works except the ${room(worst.position)}, which ranks ${ord(worst.rank)} in the league.`,
    ], [
      (x) => `Fixing the ${room(worst.position)} (${ord(worst.rank)} in the league) is the obvious next move.`,
      (x) => `The weak spot is the ${room(worst.position)}, ${ord(worst.rank)} of ${x.n}.`,
      (x) => `They need a ${worst.position}. Theirs ranks ${ord(worst.rank)}.`,
    ]);
  if (t.depthRank === 1)
    add("depth", 4.5, [
      (x) => `The deepest bench in the league. Injuries and byes barely register here.`,
      (x) => `More startable depth than anyone, which is also a lot of trade bait.`,
    ], [
      (x) => `The bench is the deepest in the league, so there's spare value to deal.`,
    ]);
  if (t.depthRank === t.n)
    add("thin", 4, [
      (x) => `The thinnest bench in the league. One injury and the lineup has a hole.`,
    ], [
      (x) => `The bench is the thinnest in the league.`,
      (x) => `There's nothing behind the starters.`,
    ]);
  const youngish = t.ageRank <= Math.ceil(n / 2);
  if (now <= third && fut > 3 && fut <= Math.ceil(n / 2) && !out.some((s) => s.kind === "closing"))
    add("steady", 5, [
      (x) => `A contender that isn't selling the future to do it: ${ord(x.nowRank)} now and still ${ord(x.futureRank)} two years out.`,
      (x) => `Good today, fine later. ${ord(x.nowRank)} this season with only a small slide to ${ord(x.futureRank)}.`,
    ], [
      (x) => `The slide from ${ord(x.nowRank)} to ${ord(x.futureRank)} is small enough to keep pushing.`,
    ]);
  if (fut - now >= 3 && !out.some((s) => s.kind === "closing" || s.kind === "basement"))
    add("slipping", 5 + (fut - now) / n, [
      (x) => `Better now than it will be: ${ord(x.nowRank)} this year, sliding to ${ord(x.futureRank)} on the two-year board.`,
      (x) => `The ${ord(x.nowRank)}-ranked roster today turns into a ${ord(x.futureRank)}-ranked one in two years if nothing changes.`,
      (x) => `Enjoy this season. The two-year board has them at ${ord(x.futureRank)}, down from ${ord(x.nowRank)}.`,
    ], [
      (x) => `The two-year board drops them from ${ord(x.nowRank)} to ${ord(x.futureRank)}.`,
      (x) => (old ? `${last(old)} aging out is most of that drop.` : `Most of that drop is age.`),
    ]);
  if (now - fut >= 3 && !out.some((s) => s.kind === "rising" || s.kind === "basement"))
    add("climbing", 5 + (now - fut) / n, [
      (x) => `On the way up: ${ord(x.nowRank)} today, ${ord(x.futureRank)} on the two-year board.`,
      (x) => `This roster ages well. ${ord(x.nowRank)} now, climbing to ${ord(x.futureRank)} as the young pieces mature.`,
      (x) => `The best days are ahead: from ${ord(x.nowRank)} this year to ${ord(x.futureRank)} in two.`,
    ], [
      (x) => `Two years out they climb to ${ord(x.futureRank)}.`,
      (x) => (kid ? `${list(x.young)} are the reason the arrow points up.` : `Youth is the reason the arrow points up.`),
    ]);
  // Supporting facts that fit any team (used only as the second sentence).
  if (t.top) add("topasset", 0.5, [], [
    (x) => `${who(x.top!)} is the most valuable piece here.`,
    (x) => `${x.top!.name} is worth ${Math.round(x.top!.share * 100)}% of the roster on his own.`,
    (x) => `Everything starts with ${last(x.top!)} at ${x.top!.position}.`,
  ]);
  if (best && best.rank <= 3) add("goodroom", 0.4, [], [
    (x) => `The ${room(best.position)} ranks ${ord(best.rank)} in the league.`,
    (x) => `Their ${room(best.position)} (${ord(best.rank)}) is a real strength to trade from.`,
  ]);
  if (worst && worst.rank >= n - 3) add("badroom", 0.4, [], [
    (x) => `The ${room(worst.position)} (${ord(worst.rank)}) is where an upgrade would help most.`,
    (x) => `A ${worst.position} upgrade is the obvious shopping item; theirs ranks ${ord(worst.rank)}.`,
  ]);
  if (t.avgStarterAge) add("agefact", 0.3, [], [
    (x) => `The lineup averages ${x.avgStarterAge!.toFixed(1)} years old, ${ord(x.ageRank)} youngest in the league.`,
  ]);
  if (t.depthRank <= 3 || t.depthRank >= n - 2) add("depthfact", 0.3, [], [
    (x) => (x.depthRank <= 3 ? `The bench ranks ${ord(x.depthRank)} in depth, so there's room to deal.` : `The bench ranks ${ord(x.depthRank)} in depth, so injuries hurt.`),
  ]);
  if (Math.abs(t.trend) >= 0.12 && (t.trend > 0) === youngish && !out.some((s) => s.kind === "closing" || s.kind === "rising"))
    add("trend", 4 + Math.abs(t.trend) * 5, [
      (x) => (x.trend > 0 ? `Quietly getting better: player value is up ${Math.round(x.trend * 100)}% two years out on age alone.` : `The value is slipping: down ${Math.abs(Math.round(x.trend * 100))}% two years out if the roster stands still.`),
    ], [
      (x) => (x.trend > 0 ? `Roster value grows ${Math.round(x.trend * 100)}% over two seasons as the young guys mature.` : `Roster value falls ${Math.abs(Math.round(x.trend * 100))}% over two seasons as the vets age.`),
    ]);
  // Fallback so every team always has something specific.
  add("ranks", 1, [
    (x) => `${ord(x.nowRank)} now and ${ord(x.futureRank)} on the two-year board${best ? `, with the ${room(best.position)} doing the heavy lifting` : ""}.`,
    (x) => (x.top ? `${x.top.name} leads a roster that ranks ${ord(x.nowRank)} now and ${ord(x.futureRank)} later.` : `${ord(x.nowRank)} today, ${ord(x.futureRank)} in two years.`),
  ], [
    (x) => (x.top ? `${who(x.top)} is the top asset.` : `${ord(x.futureRank)} on the two-year board.`),
    (x) => (best ? `The ${room(best.position)} ranks ${ord(best.rank)}.` : `${ord(x.nowRank)} this season.`),
  ]);
  return out.sort((a, b) => b.score - a.score);
}

/** Same player or the same rank pair already in the headline: pick another supporting line. */
function overlaps(head: string, detail: string) {
  const caps = (s: string) => new Set((s.match(/\b[A-Z][a-z]{3,}\b/g) ?? []).filter((w) => !["The", "This", "That", "Their", "They", "Everything", "Good", "Better", "Bottom", "Two"].includes(w)));
  const a = caps(head);
  for (const w of caps(detail)) if (a.has(w)) return true;
  const ords = (s: string) => (s.match(/\b\d+(st|nd|rd|th)\b/g) ?? []).join(",");
  return ords(detail).length > 0 && ords(head).includes(ords(detail));
}

const opening = (s: string) => s.split(/\s+/).slice(0, 3).join(" ").toLowerCase().replace(/[^a-z0-9 ]/g, "");

/** Two-sentence write-ups for every team, no repeated story leads (max 2), wordings or openings. */
export function dynastyBlurbs(teams: BlurbTeam[], seed = ""): Map<string, string> {
  const usedKind = new Map<string, number>();
  const usedLine = new Set<string>();
  const usedOpen = new Set<string>();
  const detailUses = new Map<string, number>();
  const usedText = new Set<string>();
  const out = new Map<string, string>();
  // Teams with the most distinctive story pick first.
  const order = teams.map((t) => ({ t, s: stories(t) })).sort((a, b) => (b.s[0]?.score ?? 0) - (a.s[0]?.score ?? 0));
  for (const { t, s } of order) {
    const h = hash(`${seed}|${t.id}`);
    let head = "", headKind = "";
    for (const st of s) {
      if (!st.heads.length) continue;
      if ((usedKind.get(st.kind) ?? 0) >= 2 && st.kind !== "ranks") continue;
      const lines = st.heads.map((f, i) => ({ key: `${st.kind}:h${i}`, text: f(t) }));
      const start = h % lines.length;
      const pick = [...lines.slice(start), ...lines.slice(0, start)].find((l) => !usedLine.has(l.key) && !usedOpen.has(opening(l.text)) && !l.text.includes("undefined"));
      if (!pick) continue;
      head = pick.text; headKind = st.kind;
      usedLine.add(pick.key); usedOpen.add(opening(pick.text));
      usedKind.set(st.kind, (usedKind.get(st.kind) ?? 0) + 1);
      break;
    }
    if (!head) head = `${ord(t.nowRank)} now, ${ord(t.futureRank)} in two years.`;
    let detail = "";
    // Supporting line: a different story, rotated by the seed so similar teams read differently.
    const rest = s.filter((x) => x.kind !== headKind);
    const rot = rest.length ? (h >>> 8) % Math.min(3, rest.length) : 0;
    // First pass: wordings nobody has used yet. Second pass: a wording at most twice in the league.
    for (const cap of [1, 2]) {
      for (const st of [...rest.slice(rot), ...rest.slice(0, rot)]) {
        if (!st.details.length) continue;
        const lines = st.details.map((f, i) => ({ key: `${st.kind}:d${i}`, text: f(t) }));
        const start = (h >>> 4) % lines.length;
        const pick = [...lines.slice(start), ...lines.slice(0, start)].find(
          (l) => (detailUses.get(l.key) ?? 0) < cap && !usedText.has(l.text) && !/undefined|NaN/.test(l.text) && !overlaps(head, l.text),
        );
        if (!pick) continue;
        detail = pick.text;
        detailUses.set(pick.key, (detailUses.get(pick.key) ?? 0) + 1);
        usedText.add(pick.text);
        break;
      }
      if (detail) break;
    }
    out.set(t.id, detail ? `${head} ${detail}` : head);
  }
  return out;
}
