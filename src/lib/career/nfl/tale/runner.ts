/**
 * Career · Football, the new story: a small runner for the tests. It plays the pack the way the types say it is meant to be played, with whatever
 * answers it is given. The app does not use it: part 1 has the real one.
 */
import type { CareerSave } from "../../contract";
import type { Moment, TaleChoice, TaleEffect, TaleLine, TaleNow, TalePack, TaleState } from "../../tale/types";
import { nudgeOf } from "../world/world";
import type { NflWorld } from "../world/state";

export type TaleSave = CareerSave & { tale: TaleState };
export interface Shown { id: string; kind: Moment["kind"]; when: Moment["when"]; stage: string; title: string; lines: { who: string; t: string }[]; pick?: string; silent: string[] }

export function start(pack: TalePack, save: CareerSave): TaleSave {
  return { ...save, tale: { v: 1, people: Object.fromEntries(pack.people(save).map((p) => [p.id, p])), marks: {}, seen: {}, open: [], threads: {}, notes: {} } };
}
const gamesIn = (w: NflWorld) => (w.stage === "hs" ? w.hs?.run : w.stage === "college" ? w.col?.run : undefined)?.games.filter((g) => g.res).length ?? 0;
export function nowOf(pack: TalePack, s: TaleSave): TaleNow {
  const w = s.world as NflWorld, last = pack.game?.(s);
  // (Games of the seasons before this one count too: `games` is how many he has played in this stage.)
  const before = w.hist.filter((h) => h.stage === w.stage).reduce((n, h) => n + h.gp, 0);
  return { save: s, tale: s.tale, stage: w.stage, step: s.story.step, games: before + gamesIn(w), ...(last ? { last } : {}) };
}

function say(lines: TaleLine[] | undefined, n: TaleNow): { who: string; t: string }[] {
  const groups = new Set<string>();
  return (lines ?? []).flatMap((l) => {
    if ((l.group && groups.has(l.group)) || (l.if && !l.if(n))) return [];
    if (l.group) groups.add(l.group);
    return [{ who: l.who, t: typeof l.t === "function" ? l.t(n) : l.t }];
  });
}

export function apply(pack: TalePack, s0: TaleSave, effects: TaleEffect[] | undefined, id: string): TaleSave {
  let s = s0;
  const people = (who: string, f: (p: TaleState["people"][string]) => TaleState["people"][string]) => {
    const p = s.tale.people[who];
    if (!p) throw new Error(`${id}: nobody called ${who}`);
    s = { ...s, tale: { ...s.tale, people: { ...s.tale.people, [who]: f(p) } } };
  };
  const in10 = (x: number) => Math.max(0, Math.min(10, x));
  for (const e of effects ?? []) {
    if ("close" in e) people(e.close, (p) => ({ ...p, close: in10(p.close + e.by) }));
    else if ("respect" in e) people(e.respect, (p) => ({ ...p, respect: in10(p.respect + e.by) }));
    else if ("silent" in e) people(e.silent, (p) => ({ ...p, silent: e.is }));
    else if ("mark" in e) s = { ...s, tale: { ...s.tale, marks: { ...s.tale.marks, [e.mark]: { at: s.story.step } } } };
    else if ("followers" in e) s = { ...s, story: { ...s.story, followers: Math.round(s.story.followers * (1 + e.followers / 100)) } };
    else if ("trust" in e) s = { ...s, world: nudgeOf(s.world as NflWorld, "coach", e.trust * 3) };
    else if (pack.world) s = pack.world(s, e.world, e.value) as TaleSave;
  }
  return s;
}

/** Every moment that can play in this place, one after another, each answered by `choose`. */
export function play(pack: TalePack, s0: TaleSave, when: Moment["when"], choose: (m: Moment, open: TaleChoice[]) => TaleChoice, out: Shown[], max = 9): TaleSave {
  let s = s0;
  for (let k = 0; k < max; k++) {
    const n = nowOf(pack, s);
    const m = pack.moments.find((x) => x.when === when && x.stage.includes(n.stage) && !s.tale.seen[x.id] && x.if(n));
    if (!m) break;
    const shown: Shown = { id: m.id, kind: m.kind, when, stage: n.stage, title: typeof m.title === "function" ? m.title(n) : (m.title ?? ""), lines: [], silent: [] };
    // (What happens when it plays happens first: a man who picks up the phone again isn't silent while he talks.)
    s = apply(pack, s, (m.do ?? []).filter((e) => !("silent" in e && e.is)), m.id);
    shown.silent = Object.values(s.tale.people).filter((p) => p.silent).map((p) => p.id);
    shown.lines.push(...say(m.lines, nowOf(pack, s)));
    s = { ...apply(pack, s, (m.do ?? []).filter((e) => "silent" in e && e.is), m.id) };
    s = { ...s, tale: { ...s.tale, seen: { ...s.tale.seen, [m.id]: { at: s.story.step } }, ...(m.end ? { threads: { ...s.tale.threads, [m.thread]: { at: s.story.step, end: m.end } } } : {}) } };
    const can = (m.choices ?? []).filter((c) => !c.if || c.if(nowOf(pack, s)));
    if (m.choices && !can.length) throw new Error(`${m.id}: nothing to answer`);
    if (can.length) {
      const c = choose(m, can);
      shown.pick = c.id;
      shown.lines.push(...say(c.lines, nowOf(pack, s)));
      s = apply(pack, s, c.do, m.id);
      s = { ...s, tale: { ...s.tale, seen: { ...s.tale.seen, [m.id]: { at: s.story.step, pick: c.id } } } };
    }
    out.push(shown);
  }
  return s;
}
