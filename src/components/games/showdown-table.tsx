/**
 * Stat Showdown table: your five cards, your rival's face-down hand, the call
 * in the middle. Rules are pure in lib/games/showdown.ts; the server replays
 * every move. The rival's called card never reaches this phone until you answer.
 */
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Check, Crown, Hourglass, Minus } from "lucide-react";

import { player, type PackIndex } from "@/lib/games/pack";
import { seasonLabel, type GameSport } from "@/lib/games/sports";
import { statPacks } from "@/lib/games/knowledge";
import { SHOWDOWN_HAND, SHOWDOWN_WINS, callable, callerOf, cardValue, replayShowdown, type ShowdownAction, type ShowdownCard, type ShowdownRound } from "@/lib/games/showdown";
import { Face, sfx } from "@/components/games/kit";

type Move = { t: "call"; card: number; stat: string } | { t: "answer"; card: number } | { t: "auto" };

export function ShowdownTable({
  index,
  sport,
  seed,
  actions,
  pendingCall,
  seat,
  names,
  done,
  busy,
  onMove,
  onNudge,
  footer,
}: {
  index: PackIndex;
  sport: GameSport;
  seed: number;
  actions: ShowdownAction[];
  /** A call waiting on me (its card is still on the server). */
  pendingCall: { by: number; stat: string } | undefined;
  seat: number;
  names: [string, string];
  done: boolean;
  busy: boolean;
  onMove: (m: Move) => void;
  /** Shown when the rival has been away long enough to play for them. */
  onNudge: (() => void) | undefined;
  footer?: ReactNode;
}) {
  const state = useMemo(() => replayShowdown(index, seed, actions), [index, seed, actions]);
  const packs = useMemo(() => statPacks(sport), [sport]);
  const pack = (key: string) => packs.find((s) => s.key === key);
  const fmt = (v: number | null, key: string) => (v === null ? "none" : `${v.toFixed(pack(key)?.dp ?? 0)}`);
  const other = seat === 0 ? 1 : 0;
  const mine = state.hands[seat as 0 | 1]!;
  const used = state.used[seat as 0 | 1]!;
  const theirUsed = state.used[other as 0 | 1]!;
  const answering = Boolean(pendingCall);
  const myCall = state.pending && state.pending.by === seat ? state.pending : null;
  const myTurn = !done && (answering || (!state.pending && state.turn === seat));
  const [card, setCard] = useState<number | null>(null);
  const [stat, setStat] = useState<string | null>(null);
  useEffect(() => { setCard(null); setStat(null); }, [actions.length, answering]);
  const stats = card !== null && !answering ? callable(index, state, seat, card) : [];
  const last: ShowdownRound | undefined = state.rounds[state.rounds.length - 1];
  // A hit when a round lands.
  const seen = useRef(state.rounds.length);
  useEffect(() => {
    if (state.rounds.length > seen.current && last) sfx(last.winner === seat ? "win" : last.winner === null ? "stamp" : "lose");
    seen.current = state.rounds.length;
  }, [state.rounds.length, last, seat]);
  const callStat = pendingCall?.stat ?? myCall?.stat ?? null;

  const cardFace = (c: ShowdownCard, opts: { value?: string | undefined; dim?: boolean; on?: boolean; small?: boolean }) => (
    <span className={`g-sd-card ${opts.on ? "is-on" : ""} ${opts.dim ? "is-spent" : ""} ${opts.small ? "is-small" : ""}`}>
      <Face index={index} p={c.p} size={opts.small ? 34 : 44} className="mx-auto" />
      <span className="mt-1 block truncate text-[11px] font-bold leading-tight">{player(index, c.p).n}</span>
      <span className="block truncate text-[9px] font-bold uppercase tracking-wide g-dim">{seasonLabel(sport, c.season)} {c.team}</span>
      {opts.value !== undefined && <span className="mt-0.5 block font-display text-lg leading-none g-accent">{opts.value}</span>}
    </span>
  );

  return (
    <div className="space-y-3">
      {/* Score */}
      <div className="g-panel flex items-center justify-between gap-2 px-3 py-2">
        <span className="min-w-0 flex-1 truncate text-[13px] font-bold">You</span>
        <span className="flex items-center gap-1">
          {Array.from({ length: SHOWDOWN_WINS }, (_, i) => <i key={`m${i}`} className={`h-2.5 w-2.5 rounded-full ${i < (state.wins[seat as 0 | 1] ?? 0) ? "bg-[color:var(--ga)]" : "bg-[color:var(--g-ink)]/15"}`} />)}
          <span className="mx-1.5 font-display text-xl tabular-nums">{state.wins[seat as 0 | 1]} – {state.wins[other as 0 | 1]}</span>
          {Array.from({ length: SHOWDOWN_WINS }, (_, i) => <i key={`r${i}`} className={`h-2.5 w-2.5 rounded-full ${i < (state.wins[other as 0 | 1] ?? 0) ? "bg-[color:var(--gb)]" : "bg-[color:var(--g-ink)]/15"}`} />)}
        </span>
        <span className="min-w-0 flex-1 truncate text-right text-[13px] font-bold">{names[other as 0 | 1]}</span>
      </div>

      {/* Rival's hand, face down */}
      <div className="flex justify-center gap-1.5" aria-label={`${names[other as 0 | 1]}'s hand`}>
        {Array.from({ length: SHOWDOWN_HAND }, (_, i) => <span key={i} className={`g-sd-back ${theirUsed.includes(i) ? "is-spent" : ""} ${myCall && !theirUsed.includes(i) ? "g-glow" : ""}`} />)}
      </div>

      {/* The middle of the table */}
      <section className="g-panel g-felt p-4 text-center">
        {done ? (
          <p className="g-label">Final · {state.rounds.length} rounds</p>
        ) : answering ? (
          <>
            <p className="g-label">{names[other as 0 | 1]} called</p>
            <p className="mt-1 g-title text-3xl g-chrome g-stamp">{pack(pendingCall!.stat)?.label ?? pendingCall!.stat}</p>
            <p className="mt-1 text-[12px] g-dim">Their card is face down. Play the card you think beats it.</p>
          </>
        ) : myCall ? (
          <>
            <p className="g-label">You called</p>
            <p className="mt-1 g-title text-3xl g-chrome">{pack(myCall.stat)?.label ?? myCall.stat}</p>
            <p className="mt-1 flex items-center justify-center gap-1 text-[12px] g-dim"><Hourglass className="h-3.5 w-3.5" /> Waiting on {names[other as 0 | 1]}. Your card is face down.</p>
          </>
        ) : state.turn === seat ? (
          <>
            <p className="g-label">Round {state.rounds.length + 1} · your call</p>
            <p className="mt-1 text-[13px] g-dim">Pick a card, then the stat you think it wins. Each stat can be called once.</p>
          </>
        ) : (
          <>
            <p className="g-label">Round {state.rounds.length + 1}</p>
            <p className="mt-1 flex items-center justify-center gap-1 text-[13px] g-dim"><Hourglass className="h-3.5 w-3.5" /> {names[other as 0 | 1]} is choosing a card and a stat.</p>
          </>
        )}
        {last && (
          <div key={state.rounds.length} className="mt-3 g-rise">
            {!done && <p className="text-[10px] font-extrabold uppercase tracking-[0.2em] g-dim">Last round · {pack(last.stat)?.label ?? last.stat}</p>}
            <div className="mt-1.5 grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2">
              {[seat, other].map((s, k) => {
                const c = state.hands[s as 0 | 1]![last.cards[s as 0 | 1]!]!;
                const won = last.winner === s;
                return (
                  <div key={k} className={k === 1 ? "order-3" : ""}>
                    <div className={`rounded-xl p-1.5 ${won ? "g-result-win" : ""}`}>
                      {cardFace(c, { value: `${fmt(last.values[s as 0 | 1] ?? null, last.stat)} ${last.values[s as 0 | 1] === null ? "" : pack(last.stat)?.unit ?? ""}`, small: true })}
                    </div>
                  </div>
                );
              })}
              <span className="order-2 font-display text-xl">{last.winner === seat ? <Check className="h-6 w-6 g-good" /> : last.winner === null ? <Minus className="h-6 w-6 g-dim" /> : <Crown className="h-6 w-6 g-accent-2" />}</span>
            </div>
            <p className="mt-1.5 text-[12px] font-bold">{last.winner === seat ? "You took it." : last.winner === null ? "Tied. Nobody scores." : `${names[other as 0 | 1]} took it.`}</p>
          </div>
        )}
      </section>

      {/* My hand */}
      {!done && (
        <>
          <div className="grid grid-cols-5 gap-1.5">
            {mine.map((c, i) => {
              const spent = used.includes(i) || (myCall?.card === i);
              const v = callStat ? cardValue(index, c, callStat) : null;
              return (
                <button key={i} type="button" disabled={!myTurn || spent || busy} aria-pressed={card === i} onClick={() => { sfx("tap"); setCard(i); setStat(null); }} className="min-w-0 text-center">
                  {cardFace(c, { dim: spent, on: card === i || myCall?.card === i, value: answering && !spent ? fmt(v, callStat ?? "") : undefined })}
                </button>
              );
            })}
          </div>

          {myTurn && !answering && card !== null && (
            <div className="g-panel p-3 g-rise">
              <p className="g-label">Call a stat for {player(index, mine[card]!.p).n}</p>
              <div className="mt-2 grid grid-cols-2 gap-1.5">
                {stats.map((s) => (
                  <button key={s} type="button" aria-pressed={stat === s} onClick={() => { sfx("tap"); setStat(s); }} className={`flex items-center justify-between gap-2 rounded-xl px-3 py-2 text-left ${stat === s ? "g-panel ring-2 ring-[color:var(--ga)]" : "g-panel-2"}`}>
                    <span className="min-w-0 truncate text-[12px] font-bold">{pack(s)?.label ?? s}</span>
                    <span className="font-display text-lg g-accent">{fmt(cardValue(index, mine[card]!, s), s)}</span>
                  </button>
                ))}
              </div>
              {stats.length === 0 && <p className="mt-2 text-[12px] g-dim">Every stat this card has was already called. Pick another card.</p>}
            </div>
          )}

          {myTurn && (
            <button
              type="button"
              className="g-btn g-btn-xl w-full"
              disabled={busy || card === null || (!answering && !stat)}
              onClick={() => { if (card === null) return; sfx("lock"); onMove(answering ? { t: "answer", card } : { t: "call", card, stat: stat ?? "" }); }}
            >
              {answering ? "Play this card" : "Call it"}
            </button>
          )}
          {!myTurn && onNudge && <button type="button" className="g-btn-ghost w-full" disabled={busy} onClick={onNudge}>They've been away 12 hours. Play their move</button>}
          {!myTurn && state.turn !== null && <p className="text-center text-[11px] g-dim">{callerOf(state.rounds.length) === seat ? "You called this round." : `${names[other as 0 | 1]} calls this round.`} You'll get a push when it's your move.</p>}
        </>
      )}

      {done && state.rounds.length > 1 && (
        <div className="g-panel p-3">
          <p className="g-label">Every round</p>
          <ul className="mt-2 space-y-1">
            {state.rounds.map((r, i) => {
              const a = state.hands[seat as 0 | 1]![r.cards[seat as 0 | 1]!]!;
              const b = state.hands[other as 0 | 1]![r.cards[other as 0 | 1]!]!;
              return (
                <li key={i} className="rounded-xl g-panel-2 px-3 py-2 text-[12px]">
                  <p className="font-bold">{i + 1}. {pack(r.stat)?.label ?? r.stat} <span className={r.winner === seat ? "g-good" : r.winner === null ? "g-dim" : "g-bad"}>· {r.winner === seat ? "won" : r.winner === null ? "tied" : "lost"}</span></p>
                  <p className="g-dim">{player(index, a.p).n} {fmt(r.values[seat as 0 | 1] ?? null, r.stat)} vs {player(index, b.p).n} {fmt(r.values[other as 0 | 1] ?? null, r.stat)}</p>
                </li>
              );
            })}
          </ul>
        </div>
      )}
      {footer}
    </div>
  );
}
