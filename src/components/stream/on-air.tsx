/**
 * The on-air screen: what viewers see. Draws one OnAirModel at a fixed
 * 1080×1920 (phone) or 1920×1080 (desktop) canvas and scales it to the space
 * it's given, so the console's monitor, the pop-out window and a phone all
 * show the same frame. Styles: "Streamer console" block in styles.css (oa-*).
 */
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { ASK_URL, type OnAirModel, type PlayerLite, type SceneModel } from "@/lib/stream-console";
import { modeLabel } from "@/lib/creator";
import { BRAND_MARK } from "@/lib/brand";

const SIZE = { portrait: { w: 1080, h: 1920 }, landscape: { w: 1920, h: 1080 } } as const;

/** Fit the fixed canvas into its box (letterboxed, centered). */
export function OnAirFrame({ model, className = "" }: { model: OnAirModel; className?: string }) {
  const box = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0.2);
  const { w, h } = SIZE[model.format];
  useLayoutEffect(() => {
    const el = box.current; if (!el) return;
    const fit = () => setScale(Math.min(el.clientWidth / w, el.clientHeight / h) || 0.1);
    fit();
    const ro = new ResizeObserver(fit); ro.observe(el);
    return () => ro.disconnect();
  }, [w, h]);
  return <div ref={box} className={`oa-box ${className}`}>
    <div className="oa-scaled" style={{ width: w, height: h, transform: `translate(-50%, -50%) scale(${scale})` }}><OnAir model={model} /></div>
  </div>;
}

let qrCache: string | null = null;
function useQr(on: boolean) {
  const [src, setSrc] = useState<string | null>(qrCache);
  useEffect(() => {
    if (!on || qrCache) return;
    let live = true;
    void import("qrcode").then((m) => m.default.toDataURL(`https://${ASK_URL}`, { width: 360, margin: 1, errorCorrectionLevel: "M", color: { dark: "#0b0b0a", light: "#f4efe2" } })).then((d) => { qrCache = d; if (live) setSrc(d); }).catch(() => {});
    return () => { live = false; };
  }, [on]);
  return src;
}

export function OnAir({ model }: { model: OnAirModel }) {
  const { scene, overlay } = model;
  const qr = useQr(overlay.qr);
  const bare = scene.kind === "blank" && scene.style !== "brand";
  const cls = `oa oa-${model.format} ${model.safe && model.format === "portrait" ? "oa-safe" : ""} oa-scene-${scene.kind} ${scene.kind === "blank" ? `oa-blank-${scene.style}` : ""}`;
  return <div className={cls}>
    {!bare || scene.kind === "blank" && scene.style === "clear" ? <TopBar model={model} /> : null}
    {model.format === "portrait" && overlay.showTicker && overlay.ticker.length > 0 && !bare && <Ticker items={overlay.ticker} />}
    <main className="oa-main" key={sceneKey(scene)}><Scene scene={scene} model={model} qr={qr} /></main>
    {(!bare || (scene.kind === "blank" && scene.style === "clear")) && <aside className="oa-rail">
      {overlay.qr && qr && scene.kind !== "card" && <div className="oa-ask"><img decoding="async" src={qr} alt="" /><div><span>Ask a question</span><b>{ASK_URL}</b></div></div>}
      {overlay.showNext && overlay.nextUp.length > 0 && scene.kind !== "card" && <div className="oa-next"><span>Next up{overlay.waiting > overlay.nextUp.length ? ` · ${overlay.waiting} waiting` : ""}</span>{overlay.nextUp.map((n, i) => <b key={`${n}-${i}`}>{n}</b>)}</div>}
    </aside>}
    {model.format === "landscape" && overlay.showTicker && overlay.ticker.length > 0 && !bare && <Ticker items={overlay.ticker} />}
    {model.verdict && model.revealed && scene.kind === "question" && <div className="oa-verdict" key={model.verdict}><span>The call</span><b>{model.verdict}</b></div>}
  </div>;
}

const sceneKey = (s: SceneModel) => s.kind === "question" ? `q${s.ticket}` : s.kind === "player" ? `p${s.player.id}` : s.kind === "card" ? `c${s.tone}` : s.kind === "blank" ? `b${s.style}` : s.kind === "board" ? `bd${s.title}` : s.kind === "compare" ? `cp${s.players.map((p) => p.id).join()}` : "scores";

function TopBar({ model }: { model: OnAirModel }) {
  return <header className="oa-top">
    <img decoding="async" src={BRAND_MARK} alt="" className="oa-logo" />
    <div className="oa-brand"><b>BB <i>SPORTS</i></b><span>{model.title}</span></div>
    {model.live && <span className="oa-live"><i />LIVE</span>}
  </header>;
}

function Ticker({ items }: { items: string[] }) {
  const line = items.join("   •   ");
  return <div className="oa-ticker"><span className="oa-ticker-tag">Recent calls</span><div className="oa-ticker-track"><span style={{ animationDuration: `${Math.max(18, line.length / 6)}s` }}>{line}   •   {line}</span></div></div>;
}

function Photo({ p, className }: { p: PlayerLite; className: string }) {
  const [bad, setBad] = useState(false);
  return <div className={`oa-photo ${className}`}>{p.photo && !bad ? <img decoding="async" src={p.photo} alt="" crossOrigin="anonymous" onError={() => setBad(true)} /> : <span>{(p.first[0] ?? "") + (p.last[0] ?? "")}</span>}</div>;
}
const meta = (p: PlayerLite) => [p.pos, p.team, p.opp ? `vs ${p.opp}` : ""].filter(Boolean).join(" · ");

function Scene({ scene, model, qr }: { scene: SceneModel; model: OnAirModel; qr: string | null }): ReactNode {
  switch (scene.kind) {
    case "blank":
      return scene.style === "brand" ? <div className="oa-brandwall"><img decoding="async" src={BRAND_MARK} alt="" /><b>{model.title}</b></div> : null;
    case "card":
      return <div className={`oa-card oa-card-${scene.tone}`}>
        <span className="oa-card-kicker">{model.live ? "Live now" : "BB Sports"}</span>
        <h1>{scene.title}</h1>
        <p>{scene.sub}</p>
        {qr && model.overlay.qr && <div className="oa-card-qr"><img decoding="async" src={qr} alt="" /><span>Scan or go to</span><b>{ASK_URL}</b></div>}
      </div>;
    case "question": return <Question s={scene} />;
    case "player": return <PlayerScene s={scene} />;
    case "compare": return <Compare s={scene} />;
    case "board": return <Board s={scene} />;
    case "scores": return <Scores s={scene} />;
  }
}

function Question({ s }: { s: Extract<SceneModel, { kind: "question" }> }) {
  const head = <div className="oa-q-head">
    <div><span className="oa-q-kicker">{modeLabel(s.mode)} · {s.scoring}</span><h2><i>{s.handle}</i> asks</h2></div>
    <div className="oa-q-ticket"><span>Ticket</span><b>#{s.ticket}</b>{s.asked > 1 && <em>asked ×{s.asked}</em>}</div>
  </div>;
  const note = s.note ? <p className="oa-q-note">“{s.note}”</p> : null;
  if (s.mode === "lineup") {
    const players = s.sides[0] ?? [];
    const total = players.reduce((a, p) => a + p.proj, 0);
    return <div className="oa-q">{head}{note}
      <div className="oa-lineup">{players.map((p, i) => <div key={p.id} className="oa-lineup-row"><span className="oa-slot">{s.slots[i] ?? p.pos}</span><Photo p={p} className="oa-lineup-photo" /><div className="oa-lineup-id"><b>{p.last}</b><span>{meta(p)}</span></div><strong>{p.proj.toFixed(1)}</strong></div>)}</div>
      <p className="oa-lineup-total">Projected <b>{total.toFixed(1)}</b> pts</p>
      {s.model && <p className="oa-model">BB model: {s.model}</p>}
    </div>;
  }
  const [A = [], B = []] = s.sides;
  if (s.mode === "trade") {
    const side = (ps: PlayerLite[], label: string) => <div className="oa-trade-side"><span className="oa-trade-label">{label}</span>{ps.map((p) => <div key={p.id} className="oa-trade-row"><Photo p={p} className="oa-trade-photo" /><div><b>{p.last}</b><span>{meta(p)}</span></div><strong>{p.proj.toFixed(1)}<small>proj</small></strong></div>)}</div>;
    return <div className="oa-q">{head}{note}<div className="oa-trade">{side(A, "Gives")}<span className="oa-vs">⇄</span>{side(B, "Gets")}</div>{s.model && <p className="oa-model">BB model: {s.model}</p>}</div>;
  }
  const one = (p: PlayerLite | undefined) => p ? <div className="oa-ss-side"><Photo p={p} className="oa-ss-photo" /><span className="oa-first">{p.first}</span><b className="oa-ss-name">{p.last}</b><span className="oa-ss-meta">{meta(p)}</span><div className="oa-ss-nums"><div><b>{p.proj.toFixed(1)}</b><span>Projected</span></div><div><b>{p.avg.toFixed(1)}</b><span>Season avg</span></div></div>{p.injury && <em className="oa-inj">{p.injury}</em>}</div> : <div />;
  return <div className="oa-q">{head}{note}<div className="oa-ss">{one(A[0])}<span className="oa-vs">VS</span>{one(B[0])}</div>{s.model && <p className="oa-model">BB model: {s.model}</p>}</div>;
}

function MiniLine({ points }: { points: { x: string; v: number }[] }) {
  if (points.length < 2) return null;
  const W = 900, H = 220, max = Math.max(...points.map((p) => p.v)) * 1.15 || 1;
  const x = (i: number) => 40 + (i / (points.length - 1)) * (W - 80), y = (v: number) => H - 34 - (v / max) * (H - 70);
  const line = points.map((p, i) => `${x(i)},${y(p.v)}`).join(" ");
  return <svg viewBox={`0 0 ${W} ${H}`} className="oa-line">
    <polygon points={`${x(0)},${H - 34} ${line} ${x(points.length - 1)},${H - 34}`} className="oa-line-area" />
    <polyline points={line} className="oa-line-stroke" />
    {points.map((p, i) => <g key={p.x}><circle cx={x(i)} cy={y(p.v)} r={i === points.length - 1 ? 11 : 7} className={i === points.length - 1 ? "oa-dot-last" : "oa-dot"} /><text x={x(i)} y={y(p.v) - 20} textAnchor="middle" className="oa-line-val">{Number.isInteger(p.v) ? p.v : p.v.toFixed(1)}</text><text x={x(i)} y={H - 4} textAnchor="middle" className="oa-line-x">{p.x}</text></g>)}
  </svg>;
}

function PlayerScene({ s }: { s: Extract<SceneModel, { kind: "player" }> }) {
  const p = s.player;
  return <div className="oa-player">
    <div className="oa-player-top">
      <Photo p={p} className="oa-player-photo" />
      <div className="oa-player-id"><span className="oa-first">{p.first}</span><b>{p.last}</b><span className="oa-ss-meta">{meta(p)}</span>{p.injury && <em className="oa-inj">{p.injury}</em>}</div>
    </div>
    <div className="oa-player-hero"><b>{s.hero.value}</b><span>{s.hero.label}{s.hero.from ? ` · up from ${s.hero.from}` : ""}</span></div>
    <div className="oa-player-stats">{s.stats.slice(0, 6).map((t) => <div key={t.label}><b>{t.value}</b>{t.from && <em>from {t.from}</em>}<span>{t.label}</span></div>)}</div>
    {s.series && <div className="oa-player-series"><span>{s.series.label} by week</span><MiniLine points={s.series.points} /></div>}
    {s.line && <p className="oa-player-line">{s.line}</p>}
  </div>;
}

function Compare({ s }: { s: Extract<SceneModel, { kind: "compare" }> }) {
  const cols = `260px repeat(${s.players.length}, minmax(0, 1fr))`;
  return <div className="oa-compare">
    <div className="oa-compare-head" style={{ gridTemplateColumns: cols }}><span />{s.players.map((p) => <div key={p.id}><Photo p={p} className="oa-compare-photo" /><b>{p.last}</b><span>{p.pos} · {p.team}</span></div>)}</div>
    {s.rows.map((r) => <div key={r.label} className="oa-compare-row" style={{ gridTemplateColumns: cols }}><span>{r.label}</span>{r.values.map((v, i) => <b key={i} className={r.best === i ? "is-best" : ""}>{v}</b>)}</div>)}
  </div>;
}

function Board({ s }: { s: Extract<SceneModel, { kind: "board" }> }) {
  return <div className="oa-board">
    <div className="oa-board-head"><h2>{s.title}</h2>{s.sub && <span>{s.sub}</span>}</div>
    <ol>{s.rows.slice(0, 8).map((r, i) => <li key={r.player.id}><span className="oa-rank">{i + 1}</span><Photo p={r.player} className="oa-board-photo" /><div className="oa-board-id"><b>{r.player.last}</b><span>{meta(r.player)}{r.note ? ` · ${r.note}` : ""}</span></div><div className="oa-board-num"><b>{r.value}</b><span>{r.unit}</span></div></li>)}</ol>
  </div>;
}

function Scores({ s }: { s: Extract<SceneModel, { kind: "scores" }> }) {
  return <div className="oa-scores">
    <h2>{s.title}</h2>
    <div className="oa-score-grid">{s.games.slice(0, 8).map((g) => <div key={g.id} className={`oa-game is-${g.status} ${g.red ? "is-red" : ""}`}>
      {[g.away, g.home].map((t, i) => <div key={i} className={`oa-team ${g.status === "post" && t.score !== null && t.score >= ((i ? g.away : g.home).score ?? 0) ? "is-win" : ""}`}>{t.logo ? <img decoding="async" src={t.logo} alt="" crossOrigin="anonymous" /> : <i />}<b>{t.code}</b>{t.possession && <em>●</em>}<strong>{t.score ?? ""}</strong></div>)}
      <span className="oa-game-detail">{g.status === "in" && <i className="oa-dot-live" />}{g.detail}</span>
    </div>)}</div>
  </div>;
}
