/**
 * What changed in a NASCAR / F1 / golf / tennis event since the last pass,
 * as alert events (ids match game_alert_prefs: start, score = lead change,
 * card = caution / red flag, period_end = stage or round, final). Pure.
 */
import type { EventDetail } from "./event-sports-types";

export interface EventAlertState {
  state: string;
  session: string;
  raceSession: boolean;
  leaderId: string;
  leaderName: string;
  leadChanges: number;
  flag: string;
  cautions: number;
  stages: number;
  round: number;
}

export interface EventAlertChange {
  event: "start" | "score" | "card" | "period_end" | "final";
  ref: string;
  title: string;
  body: string;
}

/** Practice and qualifying don't send lead or flag alerts; races and sprints do. */
export function isRaceSession(d: Pick<EventDetail, "sport" | "session" | "sessions">): boolean {
  if (d.sport === "golf" || d.sport === "tennis") return true;
  const label = d.sessions.find((s) => s.id === d.session)?.label ?? d.session;
  return /race|sprint|grand prix|\bgp\b/i.test(label) && !/qualif|shootout|practice/i.test(label);
}

function leaderOf(d: EventDetail): { id: string; name: string } {
  if (d.sport === "tennis") {
    const final = (d.matches ?? []).find((m) => /^final$/i.test(m.round) && m.state === "post");
    const w = final?.sides.find((s) => s.winner);
    return w ? { id: w.athleteId ?? w.name, name: w.name } : { id: "", name: "" };
  }
  const first = d.rows[0];
  if (!first) return { id: "", name: "" };
  const tied = d.rows.filter((r) => r.pos === first.pos).length > 1 || /^T/i.test(first.pos);
  if (tied) return { id: "tie", name: "" };
  return { id: first.athleteId ?? first.id, name: first.name };
}

export function eventAlertState(d: EventDetail, prev?: EventAlertState | null): EventAlertState {
  const found = leaderOf(d);
  // A tie at the top keeps the last outright leader, so ties never count as lead changes.
  const leader = found.id === "tie" && prev && prev.session === d.session ? { id: prev.leaderId, name: prev.leaderName } : found;
  const flags = d.flags ?? [];
  return {
    state: d.state,
    session: d.session,
    raceSession: isRaceSession(d),
    leaderId: leader.id,
    leaderName: leader.name,
    leadChanges: prev?.leadChanges ?? 0,
    flag: d.flagNow ?? "",
    cautions: flags.filter((f) => f.kind === "yellow" || f.kind === "red" || f.kind === "sc" || f.kind === "vsc").length,
    stages: flags.filter((f) => f.kind === "stage").length,
    round: Number((d.statusLine ?? d.detail ?? "").match(/round\s*(\d)/i)?.[1] ?? 0),
  };
}

const START: Record<string, string> = { nascar: "Green flag", f1: "Lights out", golf: "Play underway", tennis: "Play underway" };
const FINISH: Record<string, string> = { nascar: "Checkered flag", f1: "Chequered flag", golf: "Winner", tennis: "Champion" };
const FLAG: Record<string, string> = { yellow: "Caution", red: "Red flag", sc: "Safety car", vsc: "Virtual safety car" };

/**
 * Compare stored state with the new pass. `next.leadChanges` is advanced in
 * place when the leader changed so the dedupe ref stays unique per change.
 */
export function eventAlertChanges(prev: EventAlertState | null, next: EventAlertState, d: EventDetail): EventAlertChange[] {
  if (!prev) return [];
  const out: EventAlertChange[] = [];
  const sameSession = prev.session === next.session;
  const status = d.statusLine ? ` · ${d.statusLine}` : "";
  if (next.state === "in" && prev.state !== "in" && next.raceSession) {
    out.push({ event: "start", ref: `${next.session}:start`, title: START[d.sport] ?? "Underway", body: d.name });
  }
  if (d.sport === "golf" && sameSession && next.round > prev.round && prev.round > 0) {
    out.push({
      event: "period_end",
      ref: `round:${prev.round}`,
      title: `Round ${prev.round} complete`,
      body: next.leaderName ? `${next.leaderName} leads ${d.name}` : `${d.name} · tied at the top`,
    });
  }
  if (
    next.state === "in" &&
    next.raceSession &&
    sameSession &&
    next.leaderId &&
    next.leaderId !== "tie" &&
    prev.leaderId &&
    next.leaderId !== prev.leaderId
  ) {
    next.leadChanges = prev.leadChanges + 1;
    out.push({
      event: "score",
      ref: `${next.session}:lead:${next.leadChanges}`,
      title: d.sport === "golf" ? "New leader" : "Lead change",
      body: `${next.leaderName} ${d.sport === "golf" ? "leads" : "takes the lead"}${status}`,
    });
  }
  if (next.raceSession && sameSession && next.cautions > prev.cautions && FLAG[next.flag]) {
    out.push({ event: "card", ref: `${next.session}:flag:${next.cautions}`, title: FLAG[next.flag]!, body: `${d.name}${status}` });
  }
  if (d.sport === "nascar" && next.raceSession && sameSession && next.stages > prev.stages) {
    out.push({
      event: "period_end",
      ref: `${next.session}:stage:${next.stages}`,
      title: `Stage ${next.stages} final`,
      body: next.leaderName ? `${next.leaderName} wins stage ${next.stages}` : d.name,
    });
  }
  if (next.state === "post" && prev.state !== "post" && next.raceSession && next.leaderName) {
    out.push({
      event: "final",
      ref: `${next.session}:final`,
      title: FINISH[d.sport] ?? "Final",
      body: `${next.leaderName} wins ${d.name}`,
    });
  }
  return out;
}
