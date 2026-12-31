/** Kicks run back by hand, made-up thumbs against the computer and the league: bun scripts/gameday/return-hand-count.ts 200 [sweep] */
import { runBack, RUN, type ThumbKind } from "@/lib/rebuild/play/return-hand";
const n = Number(process.argv[2] ?? 200), sweep = process.argv[3] === "sweep";
const mean = (a: number[]) => a.reduce((x, y) => x + y, 0) / a.length;
function table(rule: typeof RUN, name: string) {
  for (const kind of ["ko", "punt"] as const) for (const thumb of ["ordinary", "good", "best"] as ThumbKind[]) {
    const r = Array.from({ length: n }, (_, i) => runBack({ kind, seed: i + 1, toGoal: kind === "ko" ? 97 : 72, spd: 91, agi: 88 }, thumb, rule)), y = r.map((x) => x.yards).sort((a, b) => a - b), td = r.filter((x) => x.td).length;
    const lane = (ok: boolean) => { const l = r.filter((x) => x.right === ok); return l.length ? mean(l.map((x) => Math.min(x.yards, 60))).toFixed(1) : "-"; };
    console.log(`COUNT ${name} ${kind} ${thumb}: average ${mean(y).toFixed(1)}, middle ${y[n >> 1]}, a tenth under ${y[Math.floor(n / 10)]}, a tenth over ${y[Math.floor(n * 0.9)]}, all the way ${td} (${td ? `1 in ${Math.round(n / td)}` : "none"}), right lane ${lane(true)}, wrong ${lane(false)}, ${mean(r.map((x) => x.secs)).toFixed(1)} s`);
  }
}
if (!sweep) table(RUN, "now");
else for (const cover of [8.35, 8.7, 9]) for (const other of [0.35, 0.55, 0.8]) for (const last of [8.1, 8.8]) table({ ...RUN, cover: { ko: cover, punt: cover }, last, holds: { ...RUN.holds, other: [other, 0.8] } } as never, `cover ${cover} other ${other} last ${last}`);
