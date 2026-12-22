/**
 * Rebuild NBA — more than one person running teams in the same league. The rules everywhere are
 * written for "the GM at the desk" (save.team, his inbox, his offers, his scouting). In a friends
 * league each GM has a seat holding those things; sitting down at a seat puts them on the desk,
 * so every rule works for whoever is sitting there. Pure.
 */
import type { NbaSave, OffState, Seat } from "./save";

const HELP = { rotation: true, roster: false, scout: false, resign: false, fa: false, draft: false, gleague: true };
const PRIVATE = ["offers", "seen", "pol", "rep", "sl", "sheets"] as const;

export const newSeat = (save: NbaSave): Seat => ({ inbox: [], offers: [], assist: { ...HELP }, job: { since: save.season, trust: 60 }, scout: 12, ...(save.phase === "off" ? { off: {} } : {}) });

/** Clear the desk into a seat. */
export function standUp(save: NbaSave): Seat {
  const seat: Seat = { inbox: save.inbox, offers: save.offers, assist: save.assist, job: save.job, scout: save.scout };
  if (save.gp) seat.gp = save.gp;
  if (save.talks) seat.talks = save.talks;
  if (save.off) {
    const off: Record<string, unknown> = {};
    for (const k of PRIVATE) if (save.off[k] !== undefined) off[k] = save.off[k];
    seat.off = off as NonNullable<Seat["off"]>;
  }
  const board: NonNullable<Seat["board"]> = {};
  for (const p of save.players) if (p.t === -2 && p.pr) board[p.id] = p.pr.my === undefined ? [p.pr.kn, p.pr.star ? 1 : 0] : [p.pr.kn, p.pr.star ? 1 : 0, p.pr.my];
  if (Object.keys(board).length) seat.board = board;
  return seat;
}

/** Put a seat's things on the desk. */
export function sit(save: NbaSave, t: number, seat: Seat) {
  save.team = t;
  save.inbox = seat.inbox;
  save.offers = seat.offers;
  save.assist = seat.assist;
  save.job = seat.job;
  save.scout = seat.scout;
  if (seat.gp) save.gp = seat.gp;
  else delete save.gp;
  if (seat.talks) save.talks = seat.talks;
  else delete save.talks;
  if (save.off) {
    const off = save.off as unknown as Record<string, unknown>;
    for (const k of PRIVATE) {
      const v = (seat.off as Record<string, unknown> | undefined)?.[k];
      if (v !== undefined) off[k] = v;
      else delete off[k];
    }
  }
  for (const p of save.players) {
    if (p.t !== -2 || !p.pr) continue;
    const b = seat.board?.[p.id];
    if (b) p.pr.kn = b[0];
    if (b?.[1]) p.pr.star = 1;
    else delete p.pr.star;
    if (b?.[2] !== undefined) p.pr.my = b[2];
    else delete p.pr.my;
  }
}

/** Swap who is at the desk. */
export function takeSeat(save: NbaSave, t: number) {
  if (!save.league || t === save.team) return;
  const seats = (save.league.seats ??= {});
  const next = seats[t] ?? newSeat(save);
  seats[save.team] = standUp(save);
  delete seats[t];
  sit(save, t, next);
}

/** Do something at every other GM's desk, then go back to the one we started at. */
export function eachSeat(save: NbaSave, fn: (save: NbaSave) => void) {
  if (!save.league?.seats) return;
  const home = save.team;
  for (const t of save.league.gms) {
    if (t === home) continue;
    takeSeat(save, t);
    fn(save);
  }
  takeSeat(save, home);
}

/** The offseason papers on a GM's desk (offers, answers, offer sheets), whoever is sitting now. */
export function deskOff(save: NbaSave, t: number): Partial<OffState> {
  if (t === save.team || !save.league) return save.off!;
  const seat = ((save.league.seats ??= {})[t] ??= newSeat(save));
  return (seat.off ??= {});
}

/** The league without anyone's private papers: what gets stored for everyone. */
export function splitSeats(save: NbaSave): { shared: NbaSave; seats: Record<number, Seat> } {
  const seats: Record<number, Seat> = { ...(save.league?.seats ?? {}), [save.team]: standUp(save) };
  const blank = newSeat(save);
  // The board is put back to what a new GM would know.
  sit(save, save.team, blank);
  if (save.league) delete save.league.seats;
  return { shared: save, seats };
}
