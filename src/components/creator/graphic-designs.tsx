/**
 * Graphic designs v3: ten layouts for social posts, each built for one kind of
 * story. Data comes only from graphic-design-model.ts (the post's own card
 * facts, calls and pool numbers); styles are the "Graphic designs v3" block in
 * styles.css (classes gd-*), black + gold like every BB graphic, readable at
 * phone size. No person's name, no betting numbers.
 */
import { Fragment, type CSSProperties, type ReactNode } from "react";
import type { LabPlayer } from "@/lib/lab";
import { PlayerPhoto } from "./player-photo";
import type { LabIntel } from "@/lib/lab-boards";
import { cardContext, gameLine, ratingLabel, suggestRating, type GraphicConfig } from "./graphic-model";
import { climbOf, designFits, designPlayer, formChange, numOf, posterNumber, tapeRows, tierRows, type DesignKey, type DesignPlayer, type DesignPoint, type DesignStat } from "./graphic-design-model";

export interface DesignRow { p: LabPlayer; d: DesignPlayer }
export interface DesignProps { rows: DesignRow[]; week: number; groups: { label: string; ids: string[] }[]; onDetail: (id: string) => void }

export const DESIGNS: { key: DesignKey; label: string; best: string }[] = [
  { key: "final", label: "Final", best: "Recaps — the box score vs the projection" },
  { key: "tape", label: "Tale of the tape", best: "Two players head to head" },
  { key: "tiers", label: "Tiers", best: "Waiver and ranking tiers (3+ players)" },
  { key: "climb", label: "The climb", best: "Risers and breakouts — the trend line" },
  { key: "cover", label: "Cover", best: "One player, magazine cover" },
  { key: "receipt", label: "Receipt", best: "The receipts on a big game or call" },
  { key: "ticker", label: "Ticker", best: "Buy / sell / stock up, stock down" },
  { key: "heat", label: "Heat map", best: "Schedules — playoffs, smash spots" },
  { key: "poster", label: "Poster", best: "One number that says it all" },
  { key: "card", label: "Card", best: "Trading-card style player spotlight" },
];

const Name = ({ d, onDetail, className }: { d: DesignPlayer; onDetail: (id: string) => void; className: string }) => (
  <button type="button" className={`gd-name-btn ${className} ${d.last.length >= 12 ? "gd-xlong" : d.last.length >= 9 ? "gd-long" : ""}`} onClick={() => onDetail(d.id)} aria-label={`Inspect ${d.name}`}>{d.last}</button>
);
const Photo = ({ p, className }: { p: LabPlayer; className: string }) => <PlayerPhoto player={p} className={`gd-photo ${className}`} />;
const meta = (d: DesignPlayer) => [d.pos, d.team, d.opp ? `vs ${d.opp}` : ""].filter(Boolean).join(" · ");
const RECAPS = new Set(["booms", "duds", "top_performers", "superlatives", "shock"]);
const DEFAULT_CALL: Record<string, string> = { booms: "BOOM", duds: "DUD", top_performers: "STAR", superlatives: "STAR", waiver: "ADD", waiver_tiers: "ADD", buy_low: "BUY", sell_high: "SELL", smash: "SMASH", tough: "FADE", panic: "HOLD", plays: "PLAY", risers: "RISING", playoffs: "TARGET", spotlight: "STAR", outlook: "STAR", start_sit: "START", matchup_tiers: "START", shock: "STAR", stat_sheet: "STAR" };

/** Everything a design draws, from the post's own card data (same cardContext the other layouts use). */
export function designRows(players: LabPlayer[], intel: LabIntel | null | undefined, config: GraphicConfig, rank = 0): DesignRow[] {
  const recap = RECAPS.has(config.template);
  return players.map((p, i) => {
    const ctx = cardContext(p, intel, config.template, config.week, config.stat);
    const rating = config.ratings[p.id] ?? suggestRating(config.template, ctx.facts);
    const u = recap ? (intel?.usage[p.id] ?? []).find((x) => x.w === config.week) : undefined;
    const proj = u ? intel?.projByWeek?.[p.id]?.[String(u.w)] : undefined;
    const lastGame = u ? { w: u.w, line: gameLine(u, p.pos), ppr: u.ppr, proj: typeof proj === "number" ? proj : null } : null;
    const extraSchedule = ctx.sections.some((x) => x.kind === "schedule") ? undefined : cardContext(p, intel, "spotlight", config.week).sections;
    const weeks = [...(intel?.usage[p.id] ?? [])].filter((x) => x.w <= config.week).sort((x, y) => x.w - y.w);
    const seasonPoints = weeks.length >= 3 ? weeks.map((x) => ({ x: `W${x.w}`, v: x.ppr, proj: null })) : null;
    return { p, d: designPlayer(p, ctx, { call: (config.calls[p.id] as string | undefined) ?? DEFAULT_CALL[config.template] ?? "STAR", why: config.whys[p.id] || config.notes[p.id] || "", rank: rank + i + 1, rating: ratingLabel(config.template, rating) ?? "", extraSchedule, lastGame, recap, seasonPoints }) };
  });
}

/** Stats worth listing beside a recap's big number (the score and projection are already shown). */
const listStats = (d: DesignPlayer) => d.stats.filter((s) => !(d.latest && /^(scored|projected)$/i.test(s.label)));
const StatValue = ({ s }: { s: DesignStat }) => <>{s.value}{s.from && <small className="gd-from">from {s.from}</small>}</>;
const signed = (n: number) => `${n > 0 ? "+" : n < 0 ? "−" : "±"}${Math.abs(n).toFixed(1)}`;

/* 1 — Final: a stadium box score. Actual vs projected, the stat line, the gap. */
function Final({ rows, week, onDetail }: DesignProps) {
  const [lead, ...rest] = rows;
  if (!lead) return null;
  const L = lead.d.latest;
  return <div className="gd-final">
    <article className={`gd-final-lead is-${lead.d.mood}`}>
      <div className="gd-final-head"><span>FINAL</span><span>WEEK {L?.w ?? week}</span><span>{lead.d.pos} · {lead.d.team}</span></div>
      {lead.d.series && <div className="gd-final-season"><span>{lead.d.series.label} by week</span><Spark points={lead.d.series.points.slice(-8)} w={440} h={rest.length >= 3 ? 96 : 170} /></div>}
      <div className="gd-final-main">
        <Photo p={lead.p} className="gd-final-photo" />
        <div className="gd-final-id"><span className="gd-first">{lead.d.first}</span><Name d={lead.d} onDetail={onDetail} className="gd-final-name" /><p className="gd-final-line">{L?.line ?? lead.d.hero.sub}</p></div>
      </div>
      <div className="gd-final-board">
        <div><span>Scored</span><b>{L ? L.ppr.toFixed(1) : lead.d.hero.value}</b></div>
        {L?.proj != null && <div className="is-dim"><span>Projected</span><b>{L.proj.toFixed(1)}</b></div>}
        {L?.proj != null && <div className={L.ppr >= L.proj ? "is-up" : "is-down"}><span>Gap</span><b>{signed(L.ppr - L.proj)}</b></div>}
      </div>
    </article>
    {rest.map(({ p, d }) => <article key={d.id} className={`gd-final-row is-${d.mood}`}>
      <Photo p={p} className="gd-final-mini" />
      <div className="gd-final-row-id"><Name d={d} onDetail={onDetail} className="gd-final-row-name" /><p>{d.latest?.line ?? meta(d)}</p></div>
      <div className="gd-final-row-score"><b>{d.latest ? d.latest.ppr.toFixed(1) : d.hero.value}</b>{d.latest?.proj != null && <span className={d.latest.ppr >= d.latest.proj ? "is-up" : "is-down"}>{signed(d.latest.ppr - d.latest.proj)} vs proj</span>}</div>
    </article>)}
  </div>;
}

/* 2 — Tale of the tape: two players, mirrored bars from the middle. */
function Tape({ rows, onDetail }: DesignProps) {
  const [A, B] = rows;
  if (!A || !B) return null;
  const tape = tapeRows(A.d, B.d);
  const side = (r: DesignRow, right: boolean) => <div className={`gd-tape-side ${right ? "is-right" : ""} is-${r.d.mood}`}>
    <Photo p={r.p} className="gd-tape-photo" />
    <span className="gd-tape-call">{r.d.call}</span>
    <span className="gd-first">{r.d.first}</span>
    <Name d={r.d} onDetail={onDetail} className="gd-tape-name" />
    <span className="gd-tape-meta">{meta(r.d)}</span>
  </div>;
  return <div className="gd-tape">
    <div className="gd-tape-top">{side(A, false)}<span className="gd-tape-vs">VS</span>{side(B, true)}</div>
    <div className="gd-tape-rows">{tape.map((r) => {
      const max = Math.max(Math.abs(r.an), Math.abs(r.bn), 0.0001);
      return <div key={r.label} className="gd-tape-row">
        <b className={r.win === "a" ? "is-win" : ""}>{r.a}</b>
        <span className="gd-tape-bar is-left"><i className={r.win === "a" ? "is-win" : ""} style={{ width: `${Math.max(6, (Math.abs(r.an) / max) * 100)}%` }} /></span>
        <em>{r.label}</em>
        <span className="gd-tape-bar"><i className={r.win === "b" ? "is-win" : ""} style={{ width: `${Math.max(6, (Math.abs(r.bn) / max) * 100)}%` }} /></span>
        <b className={r.win === "b" ? "is-win" : ""}>{r.b}</b>
      </div>;
    })}</div>
    {(A.d.why || B.d.why) && <div className="gd-tape-why"><p>{A.d.why}</p><p>{B.d.why}</p></div>}
  </div>;
}

/* 3 — Tiers: labelled bands, players as chips with one number. */
function Tiers({ rows, groups, onDetail }: DesignProps) {
  const tiers = tierRows(rows.map((r) => r.d), groups);
  const photo = new Map(rows.map((r) => [r.d.id, r.p]));
  return <div className="gd-tiers">{tiers.map((t, i) => <section key={`${t.label}-${i}`} className={`gd-tier gd-tier-${Math.min(i, 3)}`} style={{ flexGrow: t.players.length }}>
    <div className="gd-tier-label"><span>Tier {i + 1}</span><b>{t.label}</b></div>
    <div className="gd-tier-chips">{t.players.map((d) => <div key={d.id} className="gd-chip">
      <Photo p={photo.get(d.id)!} className="gd-chip-photo" />
      <div className="gd-chip-id"><Name d={d} onDetail={onDetail} className="gd-chip-name" /><span>{d.pos} · {d.team}</span></div>
      <div className="gd-chip-num"><b>{d.hero.value}</b><span>{d.hero.unit}</span></div>
    </div>)}</div>
  </section>)}</div>;
}

/** A smooth-ish polyline chart with labelled points; the newest point is highlighted. */
function Spark({ points, w, h, labels = true, className = "" }: { points: DesignPoint[]; w: number; h: number; labels?: boolean; className?: string }) {
  if (points.length < 2) return null;
  const pad = labels ? 22 : 4, max = Math.max(...points.map((p) => Math.max(p.v, p.proj ?? 0))) * 1.12 || 1;
  const x = (i: number) => pad + (i / (points.length - 1)) * (w - pad * 2);
  const y = (v: number) => h - (labels ? 22 : 4) - (v / max) * (h - (labels ? 44 : 8));
  const line = points.map((p, i) => `${x(i)},${y(p.v)}`).join(" ");
  const area = `${x(0)},${h - (labels ? 22 : 4)} ${line} ${x(points.length - 1)},${h - (labels ? 22 : 4)}`;
  const proj = points.every((p) => p.proj != null) ? points.map((p, i) => `${x(i)},${y(p.proj!)}`).join(" ") : null;
  const lastI = points.length - 1;
  return <svg viewBox={`0 0 ${w} ${h}`} className={`gd-spark ${className}`} role="img" aria-label="Weekly trend">
    <defs><linearGradient id="gdArea" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="var(--creator-gold)" stopOpacity=".38" /><stop offset="1" stopColor="var(--creator-gold)" stopOpacity="0" /></linearGradient></defs>
    {labels && [0.25, 0.5, 0.75].map((f) => <line key={f} x1={pad} x2={w - pad} y1={y(max * f / 1.12)} y2={y(max * f / 1.12)} className="gd-grid" />)}
    <polygon points={area} fill="url(#gdArea)" />
    {proj && <polyline points={proj} fill="none" className="gd-proj" />}
    <polyline points={line} fill="none" className="gd-line" />
    {points.map((p, i) => <g key={p.x}>
      <circle cx={x(i)} cy={y(p.v)} r={i === lastI ? 7 : 4} className={i === lastI ? "gd-dot-last" : "gd-dot"} />
      {labels && <text x={x(i)} y={y(p.v) - 12} textAnchor="middle" className={i === lastI ? "gd-val-last" : "gd-val"}>{Number.isInteger(p.v) ? p.v : p.v.toFixed(1)}</text>}
      {labels && <text x={x(i)} y={h - 4} textAnchor="middle" className="gd-xlab">{p.x}</text>}
    </g>)}
  </svg>;
}

/* 4 — The climb: the weekly line is the story. */
function Climb({ rows, onDetail }: DesignProps) {
  const solo = rows.length === 1;
  return <div className={`gd-climb ${solo ? "is-solo" : ""}`}>{rows.map(({ p, d }) => {
    const s = d.series; const c = s ? climbOf(s.points) : null;
    return <article key={d.id} className={`gd-climb-card is-${d.mood}`}>
      <div className="gd-climb-head">
        <Photo p={p} className="gd-climb-photo" />
        <div className="gd-climb-id"><span className="gd-first">{d.first}</span><Name d={d} onDetail={onDetail} className="gd-climb-name" /><span className="gd-climb-meta">{meta(d)}</span></div>
        {c && <div className="gd-climb-delta"><b>{c.from.v === c.to.v ? "=" : c.to.v > c.from.v ? "▲" : "▼"} {Math.abs(c.change) % 1 ? Math.abs(c.change).toFixed(1) : Math.abs(c.change)}</b><span>{s!.label.toLowerCase()} since {c.from.x}</span></div>}
      </div>
      {s && <Spark points={s.points.slice(-8)} w={480} h={solo ? 300 : 150} className="gd-climb-chart" />}
      {c && <p className="gd-climb-note">{s!.label}: <b>{fmtV(c.from.v)}</b> in {c.from.x} → <b>{fmtV(c.to.v)}</b> in {c.to.x}{c.before !== null ? <> · last 3 avg <b>{c.recent.toFixed(1)}</b> vs <b>{c.before.toFixed(1)}</b> before</> : null}</p>}
      {solo && d.why && <p className="gd-climb-why">{d.why}</p>}
    </article>;
  })}</div>;
}
const fmtV = (v: number) => (Number.isInteger(v) ? String(v) : v.toFixed(1));

/* 5 — Cover: a magazine cover. Huge last name, cover lines, the call. */
function Cover({ rows, week, onDetail }: DesignProps) {
  const [lead, ...rest] = rows;
  if (!lead) return null;
  const d = lead.d;
  const lines = listStats(d).filter((s) => s.num !== null).slice(0, 3);
  const long = d.last.length > 9;
  return <div className={`gd-cover is-${d.mood}`}>
    <Photo p={lead.p} className="gd-cover-photo" />
    <div className="gd-cover-issue"><span>WEEK</span><b>{week}</b></div>
    <span className="gd-cover-call">{d.call}</span>
    <div className="gd-cover-name"><span className="gd-first">{d.first}</span><Name d={d} onDetail={onDetail} className={`gd-cover-last ${long ? "is-long" : ""}`} /></div>
    <div className="gd-cover-lines">
      <div className="gd-cover-hero"><b>{d.hero.value}</b><span>{d.hero.unit}</span></div>
      {lines.map((s) => <div key={s.label}><b><StatValue s={s} /></b><span>{s.label}</span></div>)}
    </div>
    {d.why && <p className="gd-cover-dek">{d.why}</p>}
    {rest.length > 0 && <div className="gd-cover-inside"><span>Also inside</span>{rest.map(({ p, d: o }) => <div key={o.id}><Photo p={p} className="gd-cover-mini" /><Name d={o} onDetail={onDetail} className="gd-cover-mini-name" /><b>{o.hero.value}</b></div>)}</div>}
  </div>;
}

/* 6 — Receipt: the receipts, itemized. */
function Receipt({ rows, week, onDetail }: DesignProps) {
  return <div className={`gd-receipts ${rows.length > 1 ? "is-pair" : ""}`}>{rows.map(({ d }, i) => {
    const items = listStats(d).slice(0, rows.length > 1 ? 6 : 8);
    const total = d.latest ? d.latest.ppr.toFixed(1) : d.hero.value;
    return <article key={d.id} className="gd-receipt" style={{ "--tilt": `${rows.length > 1 ? (i ? 1.6 : -1.6) : -1}deg` } as CSSProperties}>
      <p className="gd-rc-store">BB SPORTS</p>
      <p className="gd-rc-sub">FANTASY DEPT · WEEK {d.latest?.w ?? week}</p>
      <p className="gd-rc-sub">ORDER #{String(d.rank).padStart(3, "0")} · {d.pos} · {d.team}</p>
      <div className="gd-rc-rule" />
      <Name d={d} onDetail={onDetail} className="gd-rc-name" />
      {d.latest && <p className="gd-rc-line">{d.latest.line}</p>}
      <div className="gd-rc-rule" />
      {items.map((s) => <p key={s.label} className="gd-rc-item"><span>{s.label}</span><i /><b>{s.from ? `${s.from} → ${s.value}` : s.value}</b></p>)}
      <div className="gd-rc-rule" />
      <p className="gd-rc-total"><span>{d.latest ? "TOTAL PTS" : d.hero.unit}</span><b>{total}</b></p>
      {d.latest?.proj != null && <p className="gd-rc-item"><span>PROJECTED</span><i /><b>{d.latest.proj.toFixed(1)}</b></p>}
      <p className="gd-rc-call">VERDICT: {d.call}</p>
      <div className="gd-rc-barcode" aria-hidden="true" />
      <p className="gd-rc-sub">KEEP THIS RECEIPT · BBSPORTS.APP</p>
    </article>;
  })}</div>;
}

/* 7 — Ticker: the fantasy market. Symbol, price, change, sparkline, call. */
function Ticker({ rows, week, onDetail }: DesignProps) {
  return <div className="gd-ticker">
    <div className="gd-tk-head"><span>BBX</span><span>FANTASY MARKET</span><span>WEEK {week}</span></div>
    {rows.map(({ p, d }, i) => {
      const ch = formChange(d);
      return <article key={d.id} className={`gd-tk-row is-${d.mood} ${i === 0 ? "is-lead" : ""}`}>
        <div className="gd-tk-sym"><b>{d.team || "FA"}</b><span>{d.pos}</span></div>
        <Photo p={p} className="gd-tk-photo" />
        <div className="gd-tk-id"><Name d={d} onDetail={onDetail} className="gd-tk-name" /><span>{tickerLine(d)}</span></div>
        {d.series && <Spark points={d.series.points.slice(-6)} w={i === 0 ? 150 : 110} h={i === 0 ? 56 : 40} labels={false} className="gd-tk-spark" />}
        <div className="gd-tk-px">{ch !== null && <b className={ch >= 0 ? "is-up" : "is-down"}>{ch >= 0 ? "▲" : "▼"} {Math.abs(ch).toFixed(0)}%</b>}<span className="gd-tk-call">{d.call}</span></div>
      </article>;
    })}
    <p className="gd-tk-foot">▲▼ = points per game over the last 3 vs his season average</p>
  </div>;
}

function tickerLine(d: DesignPlayer): ReactNode {
  if (numOf(d.hero.value) !== null) return <>{d.hero.unit}: <b>{d.hero.value}</b></>;
  const s = listStats(d).find((x) => x.num !== null);
  return s ? <>{s.label}: <b>{s.from ? `${s.from} → ${s.value}` : s.value}</b></> : d.rating;
}

/* 8 — Heat map: weeks across, players down, every cell graded. */
function Heat({ rows, onDetail }: DesignProps) {
  const weeks = [...new Set(rows.flatMap((r) => r.d.schedule.map((s) => s.w)))].sort((a, b) => a - b).slice(0, 7);
  return <div className="gd-heat">
    <div className="gd-heat-grid" style={{ gridTemplateColumns: `138px repeat(${weeks.length}, minmax(0, 1fr)) 64px`, gridTemplateRows: `auto repeat(${rows.length}, minmax(58px, 1fr))` }}>
      <span />{weeks.map((w) => <span key={w} className="gd-heat-wk">W{w}</span>)}<span className="gd-heat-wk">{rows[0]?.d.hero.unit === "Playoff schedule" ? "Grade" : "Proj"}</span>
      {rows.map(({ p, d }) => <Fragment key={d.id}>
        <div className="gd-heat-id"><Photo p={p} className="gd-heat-photo" /><div><Name d={d} onDetail={onDetail} className="gd-heat-name" /><span>{d.pos} · {d.team}</span></div></div>
        {weeks.map((w) => { const s = d.schedule.find((x) => x.w === w); const bye = !s || s.opp === "BYE"; return <div key={w} className={`gd-heat-cell ${bye ? "is-none" : `is-${s.tone ?? "flat"}`}`}>{!bye ? <><b>{s.opp}</b>{s.grade && <span>{s.grade}</span>}{numOf(s.detail.split(" ")[0] ?? "") !== null && <em>{s.detail.split(" ")[0]}</em>}</> : <span>BYE</span>}</div>; })}
        <div className="gd-heat-grade"><b>{d.hero.unit === "Playoff schedule" ? d.hero.value : d.proj.toFixed(1)}</b></div>
      </Fragment>)}
    </div>
    <p className="gd-heat-key"><i className="is-good" />Easy <i className="is-flat" />Neutral <i className="is-bad" />Tough <span>· number = projected points that week</span></p>
  </div>;
}

/* 9 — Poster: one enormous number, the player behind it, one sentence. */
function Poster({ rows, onDetail }: DesignProps) {
  const solo = rows.length === 1;
  return <div className={`gd-poster ${solo ? "is-solo" : ""}`}>{rows.map(({ p, d }) => { const n = posterNumber(d); return <article key={d.id} className={`gd-poster-band is-${d.mood}`}>
    <Photo p={p} className="gd-poster-photo" />
    <div className="gd-poster-num"><b className={n.value.length > 4 ? "is-long" : ""}>{n.value}</b><span>{n.unit}</span></div>
    <div className="gd-poster-id"><span className="gd-first">{d.first}</span><Name d={d} onDetail={onDetail} className="gd-poster-name" /><span className="gd-poster-meta">{meta(d)}</span></div>
    {(solo ? d.why || n.sub : n.sub) && <p className="gd-poster-why">{solo ? d.why || n.sub : n.sub}</p>}
    {solo && <div className="gd-poster-strip">{listStats(d).filter((s) => s.num !== null && s.value !== n.value).slice(0, 3).map((s) => <div key={s.label}><b><StatValue s={s} /></b><span>{s.label}</span></div>)}</div>}
  </article>; })}</div>;
}

/* 10 — Card: a trading card per player. */
function Card({ rows, onDetail }: DesignProps) {
  const n = rows.length;
  return <div className={`gd-cards is-${n}`}>{rows.map(({ p, d }) => <article key={d.id} className={`gd-card is-${d.mood}`}>
    <div className="gd-card-inner">
      <div className="gd-card-top"><span className="gd-card-pos">{d.pos}</span><span>{d.team}</span><span className="gd-card-no">#{d.rank}/{n}</span></div>
      <Photo p={p} className="gd-card-photo" />
      <div className="gd-card-plate"><span className="gd-first">{d.first}</span><Name d={d} onDetail={onDetail} className="gd-card-name" /></div>
      <div className="gd-card-stats">
        <div className="is-hero"><b>{d.hero.value}</b><span>{d.hero.unit}</span></div>
        {listStats(d).filter((s) => s.num !== null).slice(0, n > 2 ? 2 : 4).map((s) => <div key={s.label}><b>{s.value}</b><span>{s.label}</span></div>)}
      </div>
      {n <= 2 && d.why && <p className="gd-card-why">{d.why}</p>}
      <div className="gd-card-foot"><span>{d.call}</span>{d.opp && <span>vs {d.opp}</span>}</div>
    </div>
  </article>)}</div>;
}

const RENDER: Record<DesignKey, (props: DesignProps) => ReactNode> = { final: Final, tape: Tape, tiers: Tiers, climb: Climb, cover: Cover, receipt: Receipt, ticker: Ticker, heat: Heat, poster: Poster, card: Card };

export function GraphicDesign({ design, ...props }: DesignProps & { design: DesignKey }) {
  const R = RENDER[design];
  return <div className={`gd gd-${design}-wrap`}>{R(props)}</div>;
}

/** Builder chips for the ten designs; a design the post can't fill is shown but disabled, with why. */
export function DesignPicker({ value, rows, onPick }: { value: string; rows: DesignRow[]; onPick: (layout: DesignKey) => void }) {
  const ds = rows.map((r) => r.d);
  const need: Record<DesignKey, string> = { final: "needs a recorded game", tape: "needs exactly 2 players", tiers: "needs 3+ players", climb: "needs a weekly line, 1–3 players", cover: "1–4 players", receipt: "1–2 players", ticker: "2–6 players", heat: "needs a schedule", poster: "1–4 players", card: "1–4 players" };
  return <div className="space-y-1.5">
    <p className="text-[11px] font-bold uppercase tracking-wide text-muted-foreground">Designs</p>
    <div className="grid grid-cols-2 gap-1.5">{DESIGNS.map((d) => {
      const ok = ds.length > 0 && designFits(d.key, ds);
      return <button key={d.key} type="button" disabled={!ok} aria-pressed={value === d.key} onClick={() => onPick(d.key)} title={d.best}
        className={`min-h-11 rounded-md border px-2 py-1.5 text-left text-xs ${value === d.key ? "border-dynasty bg-dynasty/10" : "border-border bg-surface"} disabled:opacity-40`}>
        <span className="block font-semibold">{d.label}</span>
        <span className="block text-[10px] text-muted-foreground">{ok ? d.best : need[d.key]}</span>
      </button>;
    })}</div>
  </div>;
}
