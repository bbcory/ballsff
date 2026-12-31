/**
 * Jump In — small helpers the play-calling screens share: who you are on defense, and what his job is this down.
 */
import { called } from "@/lib/rebuild/called";
import { LOOKS } from "@/lib/rebuild/play/design";
import type { PlaySim } from "@/lib/rebuild/play/sim";

const POS_WORD: Record<string, string> = { DL0: "edge", DL3: "edge", DL1: "DT", DL2: "DT", LB1: "LB", LB2: "LB", CB1: "CB", CB2: "CB", CB3: "slot CB", S1: "S", S2: "S" };

const surnameAlone = (n: string) => {
  const parts = n.trim().split(/\s+/);
  const tail = parts[parts.length - 1] ?? n;
  return /^(jr\.?|sr\.?|ii|iii|iv|v)$/i.test(tail) && parts.length > 2 ? (parts[parts.length - 2] as string) : tail;
};

export const lastOf = (n: string) => called(n, surnameAlone);

/** Who you control on defense and what he's supposed to do this down, in plain words. */
export function defJob(sim: PlaySim | null | undefined): { who: string; job: string } | null {
  const me = sim?.userDef ? sim.byId.get(sim.userDef) : undefined;
  if (!sim || !me) return null;
  const who = `${lastOf(me.p.n)}, ${me.box ? "LB" : (POS_WORD[me.role] ?? "DEF")}`;
  const man = me.man ? sim.byId.get(me.man) : undefined;
  const zone = sim.zoneOf(me);
  const job = me.role.startsWith("DL") ? "rush the passer" : sim.rushes(me) ? "blitz" : man ? `cover ${lastOf(man.p.n)}` : zone ? (zone[2] ? "deep zone" : "short zone") : LOOKS[sim.o.look].man ? "deep help" : "help";
  return { who, job };
}

/** The defenders a person can take, in the order the "You are" button cycles through them. */
export const DEF_ROLES = ["S1", "DL3", "LB1", "LB2", "DL0", "CB1", "CB2", "CB3", "S2"] as const;
export const nextDefRole = (role: string) => DEF_ROLES[(DEF_ROLES.indexOf(role as (typeof DEF_ROLES)[number]) + 1) % DEF_ROLES.length] as string;
/** Put the person on this role (or the nearest thing to it that's on the field). */
export function takeRole(sim: PlaySim, role: string) {
  const e = sim.ents.find((x) => x.side === "d" && x.role === role) ?? sim.ents.find((x) => x.side === "d" && x.role === "S1") ?? sim.ents.find((x) => x.side === "d" && !x.role.startsWith("DL"));
  if (e) sim.control(e.id);
}

export const ordWord = (d: number) => (d === 1 ? "1st" : d === 2 ? "2nd" : d === 3 ? "3rd" : "4th");
export const downWord = (down: number, togo: number, yl: number) => `${ordWord(down)} & ${yl + togo >= 100 ? "goal" : togo}`;
export const spotWord = (yl: number) => (yl === 50 ? "the 50" : yl < 50 ? `own ${yl}` : `opp ${100 - yl}`);
