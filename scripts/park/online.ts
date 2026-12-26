/**
 * Park online, measured: several pretend phones in one game over a pretend line (src/lib/park/net/table.ts).
 *   bun scripts/park/online.ts <first seed> <seconds> <file to add results to>      then: ... show <file>
 * Run it through the queue. Three phones play the real squad game (three friends, each his own man, against a computer team,
 * to 21). Six phones play today's basketball (arcade rules) with three people sharing each team, the same roster on both
 * sides, until the three-against-three game exists. The same good player sits in every seat. Delay is each way between two phones, a fifth of it uneven; lost = never
 * arrives. Every line plays the same seeds in turn, so stopping early favors none.
 *
 * What happens in a game: "plain" nothing; "player" one player closes the app at 0:25 and is back at 0:40; "host" the phone
 * running the game closes the app at 0:50 and is back at 1:10; "dark" the next in line loses its connection (without knowing)
 * from 0:30 to 0:40.
 */
import { appendFileSync, readFileSync } from "node:fs";
import { PARK_TEAMS, testSquad } from "../../src/lib/park/game/teams";
import { hoopBench, parkBench, plainRoster, Table } from "../../src/lib/park/net/table";

const [from = "1", secs = "8", file = ""] = process.argv.slice(2);
type Line = { seats: number; ms: number; lost: number; what: "plain" | "player" | "host" | "dark" };
const LINES: Line[] = [];
for (const seats of [3, 6])
  for (const what of ["plain", "player", "host", "dark"] as const)
    for (const [ms, lost] of what === "plain"
      ? [
          [0, 0],
          [0, 0.05],
          [75, 0.05],
          [75, 0.2],
          [150, 0.05],
          [150, 0.2],
        ]
      : [
          [75, 0.1],
          [150, 0.2],
        ])
      LINES.push({ seats, ms: ms!, lost: lost!, what });
const FOES = ["sunday", ...PARK_TEAMS.slice(3, 5).map((t) => t.id)];
const key = (l: Line) => `${l.seats} ${l.what} ${l.ms} ${l.lost}`;
const pct = (a: number, b: number) => (b ? `${Math.round((100 * a) / b)}%` : "-");

if (from === "show") {
  const all = readFileSync(secs, "utf8")
    .trim()
    .split("\n")
    .map((l) => JSON.parse(l));
  console.table(
    LINES.map((l) => {
      const g = all.filter((x) => x.key === key(l));
      const n = g.length;
      const avg = (k: string) => (n ? g.reduce((a, x) => a + x[k], 0) / n : 0);
      const most = (k: string) => g.reduce((a, x) => Math.max(a, x[k]), 0);
      const took = g.filter((x) => x.took >= 0);
      const hostTeam = g.filter((x) => x.winner >= 0 && x.winner === x.hostTeam).length;
      const decided = g.filter((x) => x.winner >= 0).length;
      return {
        phones: l.seats,
        what: l.what,
        "ms each way": l.ms,
        lost: pct(l.lost, 1),
        games: n,
        finished: pct(g.filter((x) => x.ended).length, n),
        "all agree": pct(g.filter((x) => x.agree).length, n),
        "wrong pictures": g.reduce((a, x) => a + x.wrong, 0),
        "picture age ms": Math.round(avg("age")),
        "longest freeze s": (most("longest") / 1000).toFixed(1),
        "takeover s": took.length
          ? `${(took.reduce((a, x) => a + x.took, 0) / took.length / 1000).toFixed(1)} (most ${(took.reduce((a, x) => Math.max(a, x.took), 0) / 1000).toFixed(1)})`
          : "-",
        "points lost": took.length
          ? `${(took.reduce((a, x) => a + x.back, 0) / took.length).toFixed(2)} (most ${took.reduce((a, x) => Math.max(a, x.back), 0)})`
          : "-",
        "two hosts s": (avg("twoHosts") / 60).toFixed(1),
        "counted /s": Math.round(avg("perSec")),
        "game s": Math.round(avg("secs")),
        "counted a game": Math.round(avg("perSec") * avg("secs")),
        ...(l.seats === 3 ? { "squad wins": pct(g.filter((x) => x.winner === 0).length, n) } : {}),
        "presses dropped": pct(
          g.reduce((a, x) => a + x.ignored, 0),
          g.reduce((a, x) => a + x.pressed, 0),
        ),
        ...(l.seats === 6
          ? {
              "host's team wins": `${pct(hostTeam, decided)} ±${decided ? Math.round(196 * Math.sqrt(0.25 / decided)) : 0}`,
            }
          : {}),
      };
    }),
  );
  process.exit(0);
}

const end = Date.now() + Number(secs) * 1000;
let done = 0;
for (let seed = Number(from); Date.now() < end; seed++) {
  const round: string[] = [];
  for (const l of LINES) {
    // Six phones: the phone that runs the game belongs to the home team on even seeds, the away team on odd ones.
    const people = l.seats === 3 ? [0, 1, 2] : seed % 2 ? [3, 4, 5, 0, 1, 2] : [0, 1, 2, 3, 4, 5];
    const first = people[0]!;
    const next = people[1]!;
    const other = people[2]!;
    const bench =
      l.seats === 3
        ? parkBench({ seed, squad: testSquad(), seats: [0, 1, 2], foe: FOES[seed % FOES.length]! })
        : hoopBench({
            seed,
            teams: [plainRoster(78, "h"), plainRoster(78, "a")],
            quarter: 1,
            arcade: {},
          });
    const t = new Table({ seed, people, bench, ms: l.ms, lost: l.lost });
    let closedAt = -1,
      took = -1,
      before: [number, number] = [0, 0],
      back = 0,
      pressed = 0;
    const ended = t.run(1200, () => {
      const s = Math.floor(t.now / 1000);
      if (l.what === "player") {
        if (s === 25 && t.phone(other)) t.close(other);
        if (s === 40 && !t.phone(other)) t.open(other);
      } else if (l.what === "dark") {
        if (s === 30) t.cut(next, true);
        if (s === 40) t.cut(next, false);
      } else if (l.what === "host") {
        if (s === 50 && closedAt < 0 && t.phone(first)) {
          before = t.phone(first)!.state().score;
          closedAt = t.now;
          t.close(first);
        }
        if (closedAt >= 0 && took < 0) {
          const h = t.hosts()[0];
          if (
            h &&
            t.chairs.every(
              (c) =>
                !c.phone ||
                c.phone === h ||
                (c.phone.state().round === h.round && !c.phone.state().waiting),
            )
          ) {
            took = t.now - closedAt;
            const now = h.state().score;
            back = Math.max(0, before[0] - now[0]) + Math.max(0, before[1] - now[1]);
          }
        }
        if (s === 70 && !t.phone(first)) t.open(first);
      }
    });
    const r = t.results();
    const sc = r[0]?.score ?? [0, 0];
    pressed = t.pressed;
    round.push(
      JSON.stringify({
        key: key(l),
        seed,
        ended,
        agree:
          ended &&
          r.length === l.seats &&
          new Set(r.map((x) => x.score.join("-"))).size === 1 &&
          r.every((x) => !x.disputed),
        wrong: t.wrong,
        age: t.ageN ? t.ageSum / t.ageN : 0,
        longest: t.longest,
        twoHosts: t.twoHosts,
        took,
        back,
        perSec: t.line.counted / (t.now / 1000),
        ignored: r.reduce((a, x) => a + x.ignored, 0),
        pressed,
        winner: sc[0] === sc[1] ? -1 : sc[0] > sc[1] ? 0 : 1,
        hostTeam: first < 3 ? 0 : 1,
        score: sc,
        secs: Math.round(t.now / 1000),
      }),
    );
  }
  if (file) appendFileSync(file, round.join("\n") + "\n");
  done++;
}
console.log(`${done} rounds of ${LINES.length} games from seed ${from}`);
