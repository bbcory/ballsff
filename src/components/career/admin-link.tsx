/**
 * A career and the site admin (career/admin.ts): a small copy of the build goes up as he plays, and what the
 * admin changed comes down when the career is open, goes in once, and is told on a card. Nothing here blocks
 * the career: offline, signed out or before the database step, it plays as ever.
 */
import { useEffect, useRef, useState } from "react";
import { Sheet } from "@/components/rebuild/app/sheet";
import { supabase } from "@/integrations/supabase/client";
import { applyAction, careerIdOf, describe, takes, type BuildCopy, type Op } from "@/lib/career/admin";
import { myCareerChanges, saveBuild, tookCareerChange } from "@/lib/career/admin.functions";
import { fitBadges } from "@/lib/career/badge-points";
import { RARITIES, type CareerSave } from "@/lib/career/contract";
import { featsOf, ovrOf, tableOf, type Kit } from "@/lib/career/core";
import { openGear } from "@/lib/career/gear-open";
import { openNorm } from "@/lib/career/open";
import { arcadeOn } from "@/lib/rebuild/arcade";

const signedIn = async () => arcadeOn() && !!(await supabase.auth.getSession()).data.session;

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
/** At most every few minutes a career; the last state of a burst still goes. */
export function sendCopy(k: Kit, s: CareerSave): void {
  const key = careerIdOf(s), waiting = next.has(key);
  next.set(key, async () => {
    next.delete(key);
    sent.set(key, Date.now());
    if (await signedIn()) await saveBuild({ data: copyOf(k, s) });
  });
  if (!waiting) setTimeout(() => void next.get(key)?.().catch(() => undefined), Math.max(2000, (sent.get(key) ?? 0) + EVERY - Date.now()));
}

/** Put in but not yet told to the server: kept until it hears, so the undo isn't lost with the signal. */
const OWED = "bb-career-admin-owed";
type Owed = Record<string, { undo: Op[]; before: Record<string, unknown>; after: Record<string, unknown> }>;
const owed = (): Owed => {
  try {
    return JSON.parse(localStorage.getItem(OWED) ?? "{}") as Owed;
  } catch {
    return {};
  }
};
const owe = (all: Owed) => {
  try {
    localStorage.setItem(OWED, JSON.stringify(all));
  } catch {
    /* private mode */
  }
};

export function AdminGift({ kit, save, set, keep }: { kit: Kit; save: CareerSave; set: (s: CareerSave) => void; keep: (k: Kit, s: CareerSave) => Promise<void> }) {
  const latest = useRef(save);
  latest.current = save;
  const [card, setCard] = useState<{ lines: string[]; taken: boolean } | null>(null);
  const careerId = careerIdOf(save);
  useEffect(() => {
    let gone = false;
    const table = tableOf(kit, latest.current.player);
    const look = async () => {
      if (!(await signedIn())) return;
      const actions = await myCareerChanges({ data: { careerId } });
      const lines: string[] = [];
      let taken = false;
      for (const a of actions) {
        if (gone) return;
        let was = latest.current;
        // Raising what is open to him must not move the measure an open build is read by.
        if (table && was.player.open && was.player.norm === undefined) was = { ...was, player: { ...was.player, norm: openNorm(table, was.player.ceil) } };
        const done = applyAction(was, a);
        if (done) {
          let p = done.save.player;
          if (table && p.pie) p = fitBadges(table, p, kit.engine.badges, kit.world.now(done.save.world, p).stage, featsOf(done.save));
          const s = { ...done.save, player: p };
          const values = (x: CareerSave) => ({ overall: ovrOf(kit, x.player), points: x.player.points, ratings: x.player.now, badges: x.player.admin?.badges, gear: x.player.admin?.gear, moves: x.player.admin?.moves });
          // On screen at once, so nothing he does meanwhile is written over; on the phone before the server hears.
          latest.current = s;
          set(s);
          await keep(kit, s);
          owe({ ...owed(), [a.id]: { undo: done.undo, before: values(was), after: values(s) } });
          const [from, to] = [ovrOf(kit, was.player), ovrOf(kit, s.player)];
          if (from !== to) lines.push(`Overall ${from} to ${to}`);
          for (const op of a.ops) lines.push(describe(op, (r) => table?.attrName[r] ?? r, RARITIES));
          taken ||= takes(a.ops);
        }
        const told = owed();
        if (told[a.id]) {
          await tookCareerChange({ data: { id: a.id, ...told[a.id]! } });
          const rest = owed();
          delete rest[a.id];
          owe(rest);
        }
      }
      if (!gone && lines.length) setCard({ lines, taken });
    };
    // Offline or not there yet: next time the career opens.
    void look().catch(() => undefined);
    return () => void (gone = true);
    // Once per career on screen.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [careerId]);
  if (!card) return null;
  return (
    <Sheet title={card.taken ? "The admin changed your player" : "The admin gave you"} onClose={() => setCard(null)}>
      <ul className="grid gap-2">
        {card.lines.map((l, i) => (
          <li key={i} className="rx-panel p-3 text-[15px] font-semibold">
            {l}
          </li>
        ))}
      </ul>
      <button type="button" className="rx-cta mt-3" onClick={() => setCard(null)}>
        {card.taken ? "Got it" : "Nice"}
      </button>
    </Sheet>
  );
}
