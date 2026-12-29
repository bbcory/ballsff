/**
 * A career and the site admin (career/admin.ts): a small copy of the build goes up as he plays, and what the
 * admin changed comes down when the career is open, goes in once, and is told on a card. Nothing here blocks
 * the career: offline, signed out or before the database step, it plays as ever.
 */
import { useEffect, useRef, useState } from "react";
import { Sheet } from "@/components/rebuild/app/sheet";
import { supabase } from "@/integrations/supabase/client";
import { applyAction, careerIdOf, describe, takes, unwear, type BuildCopy, type Op } from "@/lib/career/admin";
import { dropCareerBuild, myCareerChanges, saveBuild, tookCareerChange } from "@/lib/career/admin.functions";
import { fitBadges } from "@/lib/career/badge-points";
import { RARITIES, type CareerSave, type CareerSport } from "@/lib/career/contract";
import { featsOf, ovrOf, tableOf, type Kit } from "@/lib/career/core";
import { animOpen } from "@/lib/career/math";
import { loadCareer } from "@/lib/career/store";
import { gearFor, openGear } from "@/lib/career/gear-open";
import { openNorm } from "@/lib/career/open";
import { arcadeOn } from "@/lib/rebuild/arcade";

const me = async () => (await supabase.auth.getSession()).data.session?.user.id;

/** Small notes kept on the phone until they are done with. */
function kept<T>(key: string) {
  const read = (): Record<string, T> => {
    try {
      return JSON.parse(localStorage.getItem(key) ?? "{}") as Record<string, T>;
    } catch {
      return {};
    }
  };
  const put = (id: string, v: T | undefined) => {
    try {
      const all = read();
      if (v === undefined) delete all[id];
      else all[id] = v;
      localStorage.setItem(key, JSON.stringify(all));
    } catch {
      /* private mode */
    }
  };
  return { read, put };
}
/** Who a copy went up under, by career: so a deleted career's copy can be taken down again. */
const copies = kept<{ sport: CareerSport; slot: number; users: string[]; gone?: boolean }>("bb-career-admin-copies");
/** Put in but not yet told to the server. */
const owed = kept<{ user: string; sport: CareerSport; slot: number; careerId: string; undo: Op[]; before: Record<string, unknown>; after: Record<string, unknown> }>("bb-career-admin-owed");
/** What the card still has to say, by career. */
const cards = kept<{ lines: string[]; taken: boolean }>("bb-career-admin-cards");

export function copyOf(k: Kit, s: CareerSave): BuildCopy {
  const p = s.player, c = k.world.card(s.world, p);
  return {
    careerId: careerIdOf(s),
    sport: s.sport,
    slot: s.slot,
    name: `${p.first} ${p.last}`,
    team: c.team,
    line: c.line,
    ovr: ovrOf(k, p),
    stage: k.world.now(s.world, p).stage,
    updated: s.updated,
    player: { pos: p.pos, body: p.body, now: p.now, ceil: p.ceil, open: p.open, norm: p.norm, base: p.base, marks: p.marks, pie: p.pie, points: p.points, badges: p.badges, anims: p.anims, admin: { badges: p.admin?.badges ?? {}, moves: p.admin?.moves ?? {}, gear: { ...Object.fromEntries(openGear(k.world.gear, s.facts).map((x) => [x.id, true])), ...p.admin?.gear } } } as BuildCopy["player"],
  };
}

const EVERY = 3 * 60_000;
const sent = new Map<string, number>();
const next = new Map<string, () => Promise<void>>();
const going = new Map<string, Promise<void>>();
/** At most every few minutes a career; the last state of a burst still goes. */
export function sendCopy(k: Kit, s: CareerSave): void {
  const key = careerIdOf(s), waiting = next.has(key);
  next.set(key, async () => {
    next.delete(key);
    sent.set(key, Date.now());
    const user = await me();
    if (!user || !arcadeOn() || copies.read()[key]?.gone) return;
    // Noted before it goes: a copy that may be up there is one to take down.
    copies.put(key, { sport: s.sport, slot: s.slot, users: [...new Set([...(copies.read()[key]?.users ?? []), user])] });
    await saveBuild({ data: copyOf(k, s) });
  });
  if (!waiting)
    setTimeout(() => {
      const f = next.get(key);
      if (f) going.set(key, f().catch(() => undefined));
    }, Math.max(2000, (sent.get(key) ?? 0) + EVERY - Date.now()));
}

/** Call before the career leaves the phone. Its copy comes down now, or the next time there is signal. */
export async function forgetCopy(sport: CareerSport, slot: number): Promise<void> {
  const s = await loadCareer(sport, slot).catch(() => null);
  if (!s) return;
  const key = careerIdOf(s), had = copies.read()[key];
  next.delete(key);
  if (had) copies.put(key, { ...had, gone: true });
}

/** Takes down what is waiting to come down. Quiet: offline, it stays for next time. */
export async function takeDown(): Promise<void> {
  const user = await me();
  if (!user) return;
  for (const [key, c] of Object.entries(copies.read())) {
    if (!c.gone || !c.users.includes(user)) continue;
    await going.get(key);
    await dropCareerBuild({ data: { sport: c.sport, slot: c.slot, careerId: key } });
    const users = c.users.filter((u) => u !== user);
    copies.put(key, users.length ? { ...c, users } : undefined);
  }
}

/** Tells the server what is in, but only of a change the saved career really has. */
async function tell(): Promise<void> {
  const user = await me();
  for (const [id, o] of Object.entries(owed.read())) {
    // Another account on this phone: theirs waits until they are signed in again.
    if (o.user !== user) continue;
    const on = await loadCareer(o.sport, o.slot);
    if (on && careerIdOf(on) === o.careerId && on.player.admin?.done?.includes(id)) await tookCareerChange({ data: { id, undo: o.undo, before: o.before, after: o.after } });
    // Not in the saved career (it was never written, or the career is gone): nothing to tell. It is offered again.
    owed.put(id, undefined);
  }
}

export function AdminGift({ kit, save, set, busy }: { kit: Kit; save: CareerSave; set: (s: CareerSave) => Promise<boolean>; /** A step or a game is running: what it writes at the end would go over the change. */ busy: boolean }) {
  const latest = useRef(save);
  latest.current = save;
  const held = useRef(busy);
  held.current = busy;
  const careerId = careerIdOf(save);
  const [card, setCard] = useState(() => cards.read()[careerId] ?? null);
  useEffect(() => {
    if (busy) return;
    let gone = false;
    const table = tableOf(kit, latest.current.player);
    const look = async () => {
      const user = await me();
      if (!user || !arcadeOn()) return;
      await tell();
      const actions = await myCareerChanges({ data: { careerId } });
      for (const a of actions) {
        // A step started while we were asking: after it.
        if (gone || held.current) return;
        let was = latest.current;
        // Raising what is open to him must not move the measure an open build is read by.
        if (table && was.player.open && was.player.norm === undefined) was = { ...was, player: { ...was.player, norm: openNorm(table, was.player.ceil) } };
        const done = applyAction(was, a);
        if (!done) continue;
        let p = done.save.player;
        if (table && p.pie) p = fitBadges(table, p, kit.engine.badges, kit.world.now(done.save.world, p).stage, featsOf(done.save));
        // What is closed to him now comes off.
        const shut = new Set(gearFor(kit.world.gear, done.save.facts, p.admin?.gear).flatMap((g) => (g.options ?? []).filter((o) => o.locked).map((o) => `${g.k}:${o.id}`)));
        const gear = a.ops.flatMap((o) => (o.t === "gear" && !o.to && shut.has(o.id) ? [o.id] : []));
        const moves = a.ops.flatMap((o) => (o.t === "move" && !o.to && kit.engine.anims.some((m) => m.id === o.id && !animOpen(m, p)) ? [o.id] : []));
        const s = { ...done.save, player: unwear(p, gear, moves) };
        const values = (x: CareerSave) => ({ overall: ovrOf(kit, x.player), points: x.player.points, ratings: x.player.now, badges: x.player.admin?.badges, gear: x.player.admin?.gear, moves: x.player.admin?.moves });
        owed.put(a.id, { user, sport: s.sport, slot: s.slot, careerId, undo: done.undo, before: values(was), after: values(s) });
        // On screen at once, so nothing he does meanwhile is written over. Written through the career's one door
        // (door.ts): changed somewhere else meanwhile, nothing is written, and it is offered again.
        latest.current = s;
        if (!(await set(s))) return;
        const [from, to] = [ovrOf(kit, was.player), ovrOf(kit, s.player)];
        const old = cards.read()[careerId];
        const said = { lines: [...(old?.lines ?? []), ...(from !== to ? [`Overall ${from} to ${to}`] : []), ...a.ops.map((op) => describe(op, (r) => table?.attrName[r] ?? r, RARITIES))], taken: !!old?.taken || takes(a.ops) };
        // Kept until he has read it, whatever closes in between.
        cards.put(careerId, said);
        setCard(said);
        await tell();
      }
    };
    // Offline or not there yet: next time.
    void look().catch(() => undefined);
    return () => void (gone = true);
    // When the career opens and after each step.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [careerId, busy]);
  const read = () => (cards.put(careerId, undefined), setCard(null));
  if (!card) return null;
  return (
    <Sheet title={card.taken ? "The admin changed your player" : "The admin gave you"} onClose={read}>
      <ul className="grid gap-2">
        {card.lines.map((l, i) => (
          <li key={i} className="rx-panel p-3 text-[15px] font-semibold">
            {l}
          </li>
        ))}
      </ul>
      <button type="button" className="rx-cta mt-3" onClick={read}>
        {card.taken ? "Got it" : "Nice"}
      </button>
    </Sheet>
  );
}
