/**
 * Rebuild — headlines from games and from the transaction log. Pure.
 */
import { addNews, say } from "./news";
import type { RebuildSave } from "./season";
import type { GameResult } from "./sim";
import type { Player, ScheduledGame } from "./types";

const ROUND: Record<number, string> = { 19: "Wild Card", 20: "Divisional", 21: "Conference Championship", 22: "Super Bowl" };

/** After a game: your result, upsets, big individual games, playoff results. */
export function gameNews(save: RebuildSave, g: ScheduledGame, res: GameResult) {
  const T = save.teams;
  const hw = res.hs > res.as;
  const tie = res.hs === res.as;
  const w = hw ? g.h : g.a;
  const l = hw ? g.a : g.h;
  const ws = Math.max(res.hs, res.as);
  const ls = Math.min(res.hs, res.as);
  const v = { w: T[w]?.nick ?? "", l: T[l]?.nick ?? "", ws, ls, round: ROUND[g.po ? g.week : 0] ?? "" };
  const mine = g.h === save.team || g.a === save.team;
  if (g.po) {
    addNews(save, {
      k: g.po === 4 ? "champ" : "game",
      big: 1,
      t: [w, l],
      txt: g.po === 4 ? say(save, `sb:${g.id}`, ["The {w} win the Super Bowl, beating the {l} {ws}-{ls}.", "{w} are champions: {ws}-{ls} over the {l} in the Super Bowl.", "Super Bowl: {w} {ws}, {l} {ls}. A title for the {w}."], v) : say(save, `po:${g.id}`, ["{round}: the {w} beat the {l} {ws}-{ls}.", "The {w} move on, {ws}-{ls} over the {l} in the {round} round.", "{l} season over: {w} win {ws}-{ls} in the {round} round."], v),
    });
  } else if (mine && !tie) {
    const won = w === save.team;
    addNews(save, { k: "you", t: [save.team], txt: won ? say(save, `my:${g.id}`, ["The {w} beat the {l} {ws}-{ls}.", "Win: {w} {ws}, {l} {ls}.", "{w} top the {l}, {ws}-{ls}."], v) : say(save, `my:${g.id}`, ["The {w} beat the {l} {ws}-{ls}.", "Loss: {l} fall to the {w}, {ws}-{ls}.", "{l} drop one to the {w}, {ws}-{ls}."], v) });
  }
  // Upsets: a team much weaker on paper winning by two scores.
  const rank = save.preRank;
  if (!g.po && rank && !tie && (rank[w] ?? 16) - (rank[l] ?? 16) >= 18 && ws - ls >= 10) {
    addNews(save, { k: "upset", t: [w, l], txt: say(save, `up:${g.id}`, ["Upset: the {w} stun the {l}, {ws}-{ls}.", "Nobody saw this one coming: {w} {ws}, {l} {ls}.", "The {w} hand the {l} a {ws}-{ls} surprise."], v) });
  }
  // Big individual games.
  let told = 0;
  for (const [id, s] of Object.entries(res.players)) {
    if (told >= 2) break;
    if ((s.py ?? 0) < 400 && (s.ptd ?? 0) < 5 && (s.ry ?? 0) < 175 && (s.wy ?? 0) < 180 && (s.sks ?? 0) < 4 && (s.dint ?? 0) < 3) continue;
    const p = save.players.find((x) => x.id === id);
    if (!p) continue;
    const team = T[p.t]?.nick ?? "";
    let txt = "";
    if ((s.py ?? 0) >= 400) txt = say(save, `bg:${id}`, ["{n} throws for {x} yards for the {team}.", "{x} passing yards for {n}.", "{n} carves up the defense: {x} yards through the air."], { n: p.n, x: s.py ?? 0, team });
    else if ((s.ptd ?? 0) >= 5) txt = `${p.n} throws ${s.ptd} touchdown passes.`;
    else if ((s.ry ?? 0) >= 175) txt = say(save, `bg:${id}`, ["{n} runs for {x} yards.", "{x} rushing yards for {n} ({team}).", "{n} gashes the defense for {x} yards on the ground."], { n: p.n, x: s.ry ?? 0, team });
    else if ((s.wy ?? 0) >= 180) txt = say(save, `bg:${id}`, ["{n} piles up {x} receiving yards.", "{x} yards receiving for {n}.", "{n} ({team}) can't be covered: {x} yards."], { n: p.n, x: s.wy ?? 0, team });
    else if ((s.sks ?? 0) >= 4) txt = `${p.n} records ${s.sks} sacks.`;
    else if ((s.dint ?? 0) >= 3) txt = `${p.n} picks off ${s.dint} passes.`;
    if (!txt) continue;
    told++;
    addNews(save, { k: "big", t: [p.t], p: [p.id], txt });
  }
}

/** Trades and notable signings since the last call (from the transaction log). */
export function txNews(save: RebuildSave) {
  const from = save.newsTx ?? 0;
  const byId = new Map(save.players.map((p) => [p.id, p]));
  for (let i = from; i < save.tx.length; i++) {
    const x = save.tx[i];
    if (!x) continue;
    const ps = (x.ids ?? []).map((id) => byId.get(id)).filter((p): p is Player => !!p);
    const best = ps.sort((a, b) => b.ovr - a.ovr)[0];
    if (x.k === "trade" && (best?.ovr ?? 0) >= 80) addNews(save, { k: "trade", big: (best?.ovr ?? 0) >= 88 ? 1 : undefined, t: x.t, p: x.ids, s: x.s, w: x.w, txt: x.txt });
    else if (x.k === "sign" && (best?.ovr ?? 0) >= 84) addNews(save, { k: "sign", t: x.t, p: x.ids, s: x.s, w: x.w, txt: x.txt });
    else if (x.k === "coach") addNews(save, { k: "coach", t: x.t, s: x.s, w: x.w, txt: x.txt });
  }
  save.newsTx = save.tx.length;
}

/** Star injuries from the week just played. */
export function injuryNews(save: RebuildSave, week: number) {
  for (const p of save.players) {
    if (p.t < 0 || !p.inj || p.inj.at !== week || p.ovr < 84 || p.inj.w < 3) continue;
    const long = p.inj.w >= 99;
    addNews(save, { k: "injury", big: long && p.ovr >= 88 ? 1 : undefined, t: [p.t], p: [p.id], txt: long ? `${p.n} (${save.teams[p.t]?.nick}) is out for the season: ${p.inj.t.toLowerCase()}.` : `${p.n} will miss about ${p.inj.w} games with a ${p.inj.t.toLowerCase()}.` });
  }
}
