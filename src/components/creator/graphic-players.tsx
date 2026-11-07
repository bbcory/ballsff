import type { LabPlayer } from "@/lib/lab";
import type { LabIntel } from "@/lib/lab-boards";
import { Button } from "@/components/ui/button";
import { PlayerPhoto } from "./player-photo";
import { cardContext, FAAB_RANGE, ratingLabel, RATING_SCALES, suggestRating, type CardSection, type GraphicConfig, type GraphicRating, type Tone } from "./graphic-model";
import { draftSummary } from "./graphic-summary";

const toneClass = { booms: "text-success", duds: "text-destructive", top_performers: "text-lab", waiver: "text-dynasty", buy_low: "text-lab", sell_high: "text-warning", smash: "text-success", tough: "text-destructive", panic: "text-destructive", plays: "text-dynasty", risers: "text-lab", playoffs: "text-dynasty", spotlight: "text-lab", outlook: "text-dynasty", start_sit: "text-lab", waiver_tiers: "text-dynasty", matchup_tiers: "text-success", shock: "text-lab", superlatives: "text-dynasty" };
const toneText = (t?: Tone) => t === "good" ? "text-success" : t === "bad" ? "text-destructive" : "text-foreground";
const RATING_CENTRIC = new Set(["buy_low", "sell_high", "panic"]);

export function playerRating(config: GraphicConfig, player: LabPlayer, intel: LabIntel | null | undefined): GraphicRating {
  return config.ratings[player.id] ?? suggestRating(config.template, cardContext(player, intel, config.template, config.week, config.stat).facts);
}

function RatingBadge({ template, rating }: { template: GraphicConfig["template"]; rating: GraphicRating }) {
  const label = ratingLabel(template, rating);
  if (typeof rating === "string" && template === "panic") return <div className={`social-panic-meter social-call-${rating}`}><span className="text-xs font-bold uppercase">Creator’s call</span><b className="block font-display text-3xl">{label}</b><div className="mt-1 flex gap-1" aria-label={label}>{["hold", "bench", "move"].map((call) => <span key={call} className={`h-3 w-8 rounded-sm ${call === rating ? "bg-current" : "bg-muted"}`} />)}</div></div>;
  if (typeof rating === "string") return <div className={`social-rating social-call-${rating}`}><span>{RATING_SCALES[template].name}</span><b>{label}</b></div>;
  return <div className="social-rating"><span>{RATING_SCALES[template].name}</span><b>{label}</b><i className="social-meter" aria-label={`${rating} of 5`}>{[1, 2, 3, 4, 5].map((n) => <em key={n} className={n <= rating ? "on" : ""} />)}</i>{(template === "waiver" || template === "waiver_tiers") && <small>My bid {FAAB_RANGE[rating - 1]} FAAB</small>}</div>;
}

export function Section({ s }: { s: CardSection }) {
  const head = <p className="social-section-title">{s.title}</p>;
  if (s.kind === "compare") {
    const max = Math.max(1, ...s.rows.map((r) => r.value));
    return <div className="social-section">{head}<div className="social-compare">{s.rows.map((r) => <div key={r.label}><span className="text-muted-foreground">{r.label}</span><span className="social-bar"><i className={r.tone ? toneText(r.tone) : "text-muted-foreground"} style={{ width: `${Math.max(3, (r.value / max) * 100)}%` }} /></span><b className={`font-mono ${toneText(r.tone)}`}>{r.value.toFixed(1)}</b></div>)}</div></div>;
  }
  if (s.kind === "facts") return <div className="social-section">{head}<div className="social-facts">{s.facts.map((f) => <div key={f.label}><strong className={`font-mono ${toneText(f.tone)}`}>{f.value}</strong><span className="text-muted-foreground">{f.label}</span></div>)}</div></div>;
  if (s.kind === "games") return <div className="social-section">{head}<div className="social-games">{s.games.map((g) => <div key={g.w}><b className="text-lab">W{g.w}</b><span className="truncate">{g.line}</span><strong className={`font-mono ${toneText(g.tone)}`}>{g.ppr.toFixed(1)}</strong></div>)}</div></div>;
  if (s.kind === "schedule") return s.games.length ? <div className="social-section">{head}<div className="social-sched">{s.games.map((g) => <div key={g.w} className={g.tone === "good" ? "is-good" : g.tone === "bad" ? "is-bad" : ""}><span className="text-muted-foreground">W{g.w}</span><b>{g.opp}</b>{g.grade && <em className={toneText(g.tone)}>{g.grade}</em>}{g.detail && <small className="text-muted-foreground">{g.detail}</small>}</div>)}</div></div> : null;
  if (s.kind === "bullets") return <div className="social-section">{head}<ul className="social-bullets">{s.items.map((t) => <li key={t}>{t}</li>)}</ul></div>;
  if (s.kind === "split") {
    const total = s.parts.reduce((a, p) => a + p.value, 0) || 1;
    const colors = ["bg-lab", "bg-dynasty", "bg-success", "bg-muted-foreground"];
    return <div className="social-section">{head}<div className="social-split">{s.parts.map((p, i) => <i key={p.label} className={colors[i]} style={{ width: `${(p.value / total) * 100}%` }} />)}</div><div className="social-split-legend">{s.parts.map((p, i) => <span key={p.label}><i className={colors[i]} />{p.label} <b className="font-mono">{Math.round((p.value / total) * 100)}%</b></span>)}</div></div>;
  }
  if (s.kind === "usage") {
    if (!s.points.length) return null;
    const max = Math.max(1, ...s.points.map((p) => p.touches));
    return <div className="social-section">{head}<div className="social-usage">{s.points.map((p) => <div key={p.w}><span className="social-usage-col"><i className="bg-lab" style={{ height: `${Math.max(4, (p.touches / max) * 100)}%` }} /></span><b className="font-mono">{p.touches}</b><span className="text-muted-foreground">W{p.w}{p.snap !== null ? ` · ${Math.round(p.snap)}%` : ""}</span></div>)}</div></div>;
  }
  // chart
  const pts = s.points; if (pts.length < 2) return null;
  const W = 520, H = 110, max = Math.max(1, ...pts.flatMap((p) => [p.actual, p.proj ?? 0])) * 1.1;
  const x = (i: number) => 14 + (i / (pts.length - 1)) * (W - 28), y = (v: number) => H - 16 - (v / max) * (H - 28);
  const actual = pts.map((p, i) => `${x(i)},${y(p.actual)}`).join(" ");
  const proj = pts.map((p, i) => p.proj !== null ? `${x(i)},${y(p.proj)}` : null).filter(Boolean).join(" ");
  return <div className="social-section">{head}<svg viewBox={`0 0 ${W} ${H}`} className="social-chart" role="img" aria-label={s.title}>
    {proj && <polyline points={proj} fill="none" className="stroke-muted-foreground" strokeWidth="3" strokeDasharray="6 4" />}
    <polyline points={actual} fill="none" className="stroke-lab" strokeWidth="4" />
    {pts.map((p, i) => <g key={p.w}><circle cx={x(i)} cy={y(p.actual)} r="5" className={p.proj !== null ? p.actual >= p.proj ? "fill-success" : "fill-destructive" : "fill-lab"} /><text x={x(i)} y={y(p.actual) - 8} textAnchor="middle" className="fill-foreground" fontSize="12" fontWeight="800">{p.actual.toFixed(0)}</text><text x={x(i)} y={H - 2} textAnchor="middle" className="fill-muted-foreground" fontSize="11" fontWeight="700">W{p.w}</text></g>)}
  </svg><p className="social-chart-key text-muted-foreground"><span className="text-lab">━ Actual</span> <span>┅ Projected</span> · green = beat it</p></div>;
}

/** Spotlight slides add the outlook sections (schedule, usage) the topic card does not already carry. */
function spotlightSections(p: LabPlayer, intel: LabIntel | null | undefined, config: GraphicConfig, own: CardSection[]) {
  const kinds = new Set(own.map((s) => s.kind));
  const extra = cardContext(p, intel, "spotlight", config.week).sections.filter((s) => !kinds.has(s.kind));
  return [...own, ...extra].slice(0, 6);
}

/** rank: position in the full post when this renders one carousel slide (keeps "02" on player two's slide). */
export function GraphicPlayers({ players, intel, config, onDetail, rank, spotlight = false }: { players: LabPlayer[]; intel: LabIntel | null | undefined; config: GraphicConfig; onDetail: (id: string) => void; rank?: number | undefined; spotlight?: boolean }) {
  const ordered = ["waiver_tiers", "matchup_tiers"].includes(config.template) ? [...players].sort((a,b) => Number(playerRating(config,b,intel)) - Number(playerRating(config,a,intel))) : players;
  // Ranked list: one compact row per player, built for "Top 5" posts that must read on a phone.
  if (config.layout === "list" && !spotlight && ordered.length > 1) {
    const tone = toneClass[config.template];
    return <ol className={`social-rank-list social-t-${config.template}`}>
      {ordered.map((p, i) => {
        const ctx = cardContext(p, intel, config.template, config.week, config.stat);
        const rating = config.ratings[p.id] ?? suggestRating(config.template, ctx.facts);
        const n = rank ?? i;
        const summary = config.notes[p.id] ?? draftSummary(config.template, ctx.facts, rating, 0, n);
        const lead = ctx.sections.find((s) => s.kind === "facts");
        const fact = lead?.kind === "facts" ? lead.facts[0] : undefined;
        return <li key={p.id} className={`social-rank-row ${tone}`}>
          <span className="social-rank-n font-display">{String(n + 1).padStart(2, "0")}</span>
          <PlayerPhoto player={p} className="social-portrait" />
          <div className="min-w-0 flex-1">
            <Button variant="ghost" className="social-player-name h-auto w-full justify-start whitespace-normal p-0 text-left font-display hover:bg-transparent" onClick={() => onDetail(p.id)} aria-label={`Inspect ${p.name}`}>{p.name}</Button>
            <p className="social-rank-meta">{p.pos} · {p.team}{fact ? <> · <b className={toneText(fact.tone)}>{fact.value}</b> {fact.label.toLowerCase()}</> : null}</p>
            <p className={`social-rank-call ${typeof rating === "string" ? `social-call-${rating}` : ""}`}>{ratingLabel(config.template, rating)}</p>
            {summary ? <p className="social-rank-take">{summary}</p> : null}
          </div>
          <div className="social-rank-number">
            {RATING_CENTRIC.has(config.template) ? null : <strong className={`font-display ${ctx.headline.tone ? toneText(ctx.headline.tone) : tone}`}>{ctx.headline.value}</strong>}
            <span>{RATING_CENTRIC.has(config.template) ? RATING_SCALES[config.template].name : ctx.headline.unit}</span>
          </div>
        </li>;
      })}
    </ol>;
  }
  return <div className={`social-player-list ${config.layout === "hero" ? "social-hero-list" : ""}`}>
    {ordered.map((p, i) => {
      const ctx = cardContext(p, intel, config.template, config.week, config.stat);
      const rating = config.ratings[p.id] ?? suggestRating(config.template, ctx.facts);
      const n = rank ?? i;
      const summary = config.notes[p.id] ?? draftSummary(config.template, ctx.facts, rating, 0, n);
      const sections = spotlight ? spotlightSections(p, intel, config, ctx.sections) : ctx.sections;
      const lead = players.length <= 1 || (config.layout === "hero" && i === 0);
      // Big lists keep one section per card so the post stays readable instead of shrinking.
      const limit = spotlight ? 6 : players.length <= 1 ? 5 : players.length >= 3 ? (lead ? 2 : 1) : 3;
      const ratingFirst = RATING_CENTRIC.has(config.template);
      const tone = toneClass[config.template];
      return <article key={p.id} className={`social-player social-player-rich social-t-${config.template} ${tone} ${lead && players.length > 1 ? "social-player-hero" : ""}`}>
        <div className="social-player-top"><span className={`font-display text-xl ${tone}`}>0{n + 1}</span><span className="text-[10px] font-bold uppercase text-muted-foreground">{p.pos} · {p.team}{p.posRank ? ` · ${p.pos}${p.posRank}` : ""}</span>{p.injury && <span className="ml-auto text-[10px] font-bold text-destructive">{p.injury}</span>}</div>
        <div className="social-player-identity"><PlayerPhoto player={p} className="social-portrait" /><div className="min-w-0 flex-1"><Button variant="ghost" className="social-player-name h-auto w-full justify-start whitespace-normal p-0 text-left font-display hover:bg-transparent" onClick={() => onDetail(p.id)} aria-label={`Inspect ${p.name}`}>{p.name}</Button>{ctx.headline.sub && <p className={`mt-1 text-[11px] font-semibold ${tone}`}>{ctx.headline.sub}</p>}{!ratingFirst && <RatingBadge template={config.template} rating={rating} />}</div>
          {ratingFirst ? <div className="social-player-number social-number-rating"><RatingBadge template={config.template} rating={rating} /></div> : <div className="social-player-number"><strong className={`font-display ${ctx.headline.tone ? toneText(ctx.headline.tone) : tone}`}>{ctx.headline.value}</strong><span className="block text-[9px] font-bold uppercase text-muted-foreground">{ctx.headline.unit}</span></div>}
        </div>
        <div className="social-sections">{sections.slice(0, limit).map((s, k) => <Section key={`${s.kind}-${k}`} s={s} />)}</div>
        {summary && <p className="social-take text-xs">{summary}</p>}
        {ctx.caution && <p className="social-caution text-muted-foreground">{ctx.caution}</p>}
      </article>;
    })}
  </div>;
}
