/** Career · Football — a game's session, fresh or had back from the night kept (night.ts), and finishing a kept one. */
import { FOURTHS } from "@/lib/rebuild/fourths";
import { LANE } from "@/lib/rebuild/play/sight";
import { STYLES } from "@/lib/rebuild/play/style";
import type { GameAsk, GameResult } from "../../contract";
import { type Wet, wetOf } from "@/lib/rebuild/play/weather";
import { COACH_CLOCK, TWO_TRIES } from "@/lib/rebuild/coach-clock";
import { KICK_BLOCKS } from "@/lib/rebuild/kick-block";
import { KICK_HAND } from "@/lib/rebuild/play/kick-hand";
import { dropNight, keptNight, nightOf, writeNight, type Night } from "./night";
import { SHARED } from "./down";
import { CareerSession, type KeptDown } from "./session";

export interface Opts {
  arcade: boolean;
  rotate: boolean;
  kicks?: boolean;
  shots?: string[];
  steps?: boolean;
  blocks?: boolean;
  wise?: boolean;
  shared?: boolean;
  tries?: boolean;
  styles?: boolean;
  guess?: boolean;
  fourths?: boolean;
  wet?: Wet | undefined;
  sharp?: boolean;
}

function fresh(ask: GameAsk, o: Opts): CareerSession {
  const s = new CareerSession(ask, { rotate: o.rotate, kicks: !!o.kicks, steps: !!o.steps, blocks: !!o.blocks, wise: !!o.wise, wet: o.wet, shared: !!o.shared, tries: !!o.tries, styles: !!o.styles, guess: !!o.guess, fourths: !!o.fourths, sharp: !!o.sharp, ...(o.shots ? { hand: true, shots: o.shots } : {}) });
  if (o.arcade) s.arcade = [0, 0];
  return s;
}

function again(n: Night): CareerSession | null {
  try {
    const s = fresh(n.ask, n);
    for (const d of n.downs) s.replay(d);
    for (const p of n.pre ?? []) s.press(p);
    const [us, them, q, clock] = n.at;
    // (The rules changed under it: the score and the clock are the ones he saw.)
    if (!n.open) s.standAt([us, them], q, clock);
    return s;
  } catch {
    return null;
  }
}

export function openSession(ask: GameAsk, o: Opts): CareerSession {
  const kept = keptNight(nightOf(ask));
  return (kept && again(kept)) ?? fresh(ask, { ...o, kicks: o.arcade, steps: o.arcade, blocks: o.arcade && KICK_BLOCKS.on && !!ask.player.blk, wise: o.arcade && COACH_CLOCK.on, wet: (o.arcade && wetOf(ask.us.name, ask.them.name)) || undefined, shared: o.arcade && SHARED.on, tries: o.arcade && TWO_TRIES.on, styles: o.arcade && STYLES.on, guess: o.arcade && LANE.honest, fourths: o.arcade && FOURTHS.on, sharp: o.arcade, ...(o.arcade && KICK_HAND.on ? { shots: [] } : {}) });
}

/** Write down where it is; `last` is a down that is over and not yet booked. */
export function keepSession(ask: GameAsk, o: Opts, s: CareerSession, last?: KeptDown | null) {
  writeNight({ of: nightOf(ask), ask, arcade: o.arcade, rotate: o.rotate, ...(s.kicks ? { kicks: true } : {}), ...(s.steps ? { steps: true } : {}), ...(s.blocks ? { blocks: true } : {}), ...(s.wise ? { wise: true } : {}), ...(s.wet ? { wet: s.wet } : {}), ...(s.shared ? { shared: true } : {}), ...(s.tries ? { tries: true } : {}), ...(s.styles ? { styles: true } : {}), ...(s.guess ? { guess: true } : {}), ...(s.fourths ? { fourths: true } : {}), ...(s.sharp ? { sharp: true } : {}), ...(s.hand ? { shots: [...s.shots] } : {}), downs: last ? [...s.downs, { ...last, ...(s.pre.length ? { pre: [...s.pre] } : {}) }] : s.downs, ...(!last && s.pre.length ? { pre: [...s.pre] } : {}), at: [...s.score, s.game.q, s.game.clock], ...(last ? { open: true } : {}) });
}

/** "Sim it" on a game left in the middle: the coaches play the rest. */
export function finishNight(ask: GameAsk): { ask: GameAsk; result: GameResult } | null {
  const kept = keptNight(nightOf(ask));
  const s = kept && again(kept);
  if (!s) return null;
  s.finish();
  dropNight(kept.of);
  return { ask: kept.ask, result: s.result() };
}
