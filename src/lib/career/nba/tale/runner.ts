/** Career story · Basketball — plays the pack with random answers, for tests and checks. Not used by the app: part 1's engine is. */
import type { Rng } from "@/lib/games/rng";
import type { CareerSave } from "../../contract";
import type { Moment, TaleEffect, TaleLine, TaleNow, TaleState } from "../../tale/types";
import { PACK } from "./index";
import { taleOf, worldOf } from "./world";

export interface Said { id: string; kind: Moment["kind"]; who: string; t: string; silent: boolean }
export interface Run { save: CareerSave; said: Said[]; problems: string[]; read: Set<string> }
type WithTale = CareerSave & { tale: TaleState };

export function start(save: CareerSave): Run {
  const s = PACK.world!(save, "begin");
  const people = Object.fromEntries(PACK.people(s).map((p) => [p.id, p]));
  return { save: { ...s, tale: { v: 1, people, marks: {}, seen: {}, open: [], threads: {}, notes: {} } } as WithTale, said: [], problems: [], read: new Set() };
}
const nudge = (save: CareerSave, by: number): CareerSave => {
  const w = structuredClone({ hs: worldOf(save).hs, col: worldOf(save).col, pro: worldOf(save).pro });
  const c = (v: number) => Math.max(0, Math.min(100, v + by));
  if (w.pro) w.pro.trust = c(w.pro.trust);
  else if (w.col) w.col.tr.hc = c(w.col.tr.hc);
  else if (w.hs) w.hs.trust = c(w.hs.trust);
  return { ...save, world: { ...worldOf(save), ...Object.fromEntries(Object.entries(w).filter(([, v]) => v)) } };
};
function apply(r: Run, fx: TaleEffect[] | undefined) {
  for (const e of fx ?? []) {
    const t = taleOf(r.save)!, at = r.save.story.step;
    const who = "close" in e ? e.close : "respect" in e ? e.respect : "silent" in e ? e.silent : "";
    const p = t.people[who];
    const put = (x: Partial<TaleState>) => (r.save = { ...r.save, tale: { ...t, ...x } } as WithTale);
    const clamp = (v: number) => Math.max(-100, Math.min(100, v));
    if ("close" in e && p) put({ people: { ...t.people, [who]: { ...p, close: clamp(p.close + e.by) } } });
    else if ("respect" in e && p) put({ people: { ...t.people, [who]: { ...p, respect: clamp(p.respect + e.by) } } });
    else if ("silent" in e && p) put({ people: { ...t.people, [who]: { ...p, silent: e.is } } });
    else if ("mark" in e) put({ marks: { ...t.marks, [e.mark]: t.marks[e.mark] ?? { at } } });
    else if ("trust" in e) r.save = nudge(r.save, e.trust);
    else if ("world" in e) r.save = PACK.world!(r.save, e.world, e.value);
    else if (!("followers" in e)) r.problems.push(`an effect about nobody: ${JSON.stringify(e)}`);
  }
}
export function now(r: Run): TaleNow {
  const t = taleOf(r.save)!;
  const marks = new Proxy(t.marks, { get: (m, k: string) => (r.read.add(k), m[k]) });
  const last = PACK.game!(r.save);
  return { save: r.save, tale: { ...t, marks }, stage: worldOf(r.save).stage, step: r.save.story.step, games: worldOf(r.save).tale?.nights.length ?? 0, ...(last ? { last } : {}) };
}
function speak(r: Run, m: Moment, lines: TaleLine[] | undefined) {
  const done = new Set<string>();
  for (const l of lines ?? []) {
    const n = now(r);
    if (l.group && done.has(l.group)) continue;
    if (l.if && !l.if(n)) continue;
    if (l.group) done.add(l.group);
    const t = typeof l.t === "string" ? l.t : l.t(n);
    if (!t.trim() || /undefined|NaN|null|\{|\bInfinity/.test(t)) r.problems.push(`${m.id}: "${t}"`);
    r.said.push({ id: m.id, kind: m.kind, who: l.who, t, silent: !!taleOf(r.save)!.people["bell"]?.silent });
  }
}
/**
 * One step, by the engine's rules: after a game what belongs to it, otherwise what belongs between games; at most two, one a thread, nothing
 * from a thread that is over, no text from somebody who isn't speaking. `before`: about to play, and at most one.
 */
export function play(r: Run, at: "before" | "game" | "step", rng: Rng, choose?: (m: Moment, ids: string[]) => string | undefined): string[] {
  const when: Moment["when"][] = at === "before" ? ["before-game"] : at === "game" ? ["after-game", "event"] : ["event", "between"];
  const ids: string[] = [], busy = new Set<string>();
  const voices = (m: Moment) => [...m.lines, ...(m.choices ?? []).flatMap((c) => c.lines ?? [])].map((l) => l.who);
  while (ids.length < (at === "before" ? 1 : 2)) {
    const t = taleOf(r.save)!;
    const m = PACK.moments.find((x) => when.includes(x.when) && !busy.has(x.thread) && !t.seen[x.id] && !t.threads[x.thread]?.end && x.stage.includes(worldOf(r.save).stage)
      && !(x.kind === "phone" && voices(x).some((w) => t.people[w]?.silent)) && x.if(now(r)));
    if (!m) return ids;
    ids.push(m.id);
    busy.add(m.thread);
    if (typeof m.title === "function") m.title(now(r));
    const seen = (pick?: string) => {
      const x = taleOf(r.save)!;
      r.save = { ...r.save, tale: { ...x, seen: { ...x.seen, [m.id]: { at: r.save.story.step, ...(pick ? { pick } : {}) } }, threads: { ...x.threads, [m.thread]: { at: x.threads[m.thread]?.at ?? r.save.story.step, ...(m.end ? { end: m.end } : {}) } } } } as WithTale;
    };
    // The words are filled in first, the answers' too: nothing said depends on what it does.
    speak(r, m, m.lines);
    const can = (m.choices ?? []).filter((c) => !c.if || c.if(now(r)));
    if (m.choices && !can.length) r.problems.push(`${m.id}: nothing to answer`);
    const want = can.length ? choose?.(m, can.map((c) => c.id)) : undefined;
    const c = can.find((x) => x.id === want) ?? (can.length ? rng.pick(can) : undefined);
    if (c) speak(r, m, c.lines);
    apply(r, m.do);
    seen(c?.id);
    apply(r, c?.do);
  }
  return ids;
}
