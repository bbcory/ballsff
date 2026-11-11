import { useRef, useState } from "react";
import { ArrowDown, ArrowUp, X } from "lucide-react";
import { appPostSchema, SPORT_LABEL, type AppPost } from "@/lib/app-posts";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { GRAPHIC_LOOKS } from "./graphic-model";
import { CreatorStage } from "./stage";
import { TalkBoardPanel } from "./talk-board";
import { appBoard } from "./talk-board-model";
import type { CalendarApiRef } from "./calendar-api";

const BLANK: AppPost = appPostSchema.parse({ kind: "app_post", type: "feature", sport: "all", headline: "New on BB Sports", kicker: "BB Sports", caption: "", cta: "Free on the App Store: BB Sports.", bullets: ["Live scores for every sport", "Fantasy leagues and the Lab", "Player Cards from real games"] });

/** App posts: lists (other-sport fantasy, card pulls), scoreboards (last night, tonight) and feature spotlights. */
export default function AppPostBuilder({ initial, calendarApi }: { initial?: AppPost | undefined; calendarApi?: CalendarApiRef | undefined }) {
  const [post, set] = useState<AppPost>(() => appPostSchema.safeParse(initial).success ? appPostSchema.parse(initial) : BLANK);
  const renderRef = useRef<(() => Promise<Blob | null>) | null>(null);
  const itemLines =
    post.type === "list" ? post.rows.map((r, i) => `${i + 1}. ${r.title}${r.tag ? ` (${r.tag.toLowerCase()})` : ""}`)
    : post.type === "scores" ? post.games.map((g) => (g.as !== null ? `${g.away} ${g.as}, ${g.home} ${g.hs}` : `${g.away} at ${g.home}, ${g.status}`))
    : post.type === "moment" && post.hero ? [`${post.hero.name}: ${post.hero.result || post.hero.heat}`]
    : post.bullets;
  if (calendarApi) calendarApi.current = { render: () => renderRef.current?.() ?? Promise.resolve(null), config: post, facts: { headline: post.headline, names: [], line: itemLines.slice(0, 3).join(" · "), lines: itemLines, ...(post.ask ? { ask: post.ask } : {}) } };
  const update = (patch: Partial<AppPost>) => set((p) => ({ ...p, ...patch }));
  function move<T>(list: T[], i: number, d: number) { const next = [...list]; const a = next[i], b = next[i + d]; if (a === undefined || b === undefined) return list; next[i] = b; next[i + d] = a; return next; }

  const body = post.type === "list" ? <ol className="social-rank-list">{post.rows.map((r, i) => <li key={`${r.title}-${i}`} className="social-rank-row">
      <span className="social-rank-n font-display text-dynasty">{i + 1}</span>
      <div className="min-w-0 flex-1"><p className="social-player-name font-display">{r.title}</p><p className="social-rank-meta">{r.sub}</p>{r.tag && <span className="social-rank-call text-dynasty">{r.tag}</span>}</div>
      <div className="social-rank-number"><strong className="font-display text-dynasty">{r.value}</strong><span>{r.unit}</span></div>
    </li>)}</ol>
    : post.type === "scores" ? <ol className="social-score-list">{post.games.map((g, i) => {
      const final = g.as !== null && g.hs !== null, awayWon = final && (g.as ?? 0) > (g.hs ?? 0), homeWon = final && (g.hs ?? 0) > (g.as ?? 0);
      return <li key={`${g.away}-${g.home}-${i}`} className="social-score-row">
        <div className="social-score-top"><span className="social-score-sport">{SPORT_LABEL[g.sport] ?? g.sport.toUpperCase()}</span><span className="social-score-status">{g.status}</span></div>
        <div className="social-score-teams">
          <p className={awayWon ? "is-win" : ""}><b className="font-display">{g.away}</b>{final && <strong className="font-display">{g.as}</strong>}</p>
          <span className="social-score-at">{final ? "" : "at"}</span>
          <p className={homeWon ? "is-win" : ""}><b className="font-display">{g.home}</b>{final && <strong className="font-display">{g.hs}</strong>}</p>
        </div>
        {g.note && <p className="social-score-note">{g.note}</p>}
      </li>;
    })}</ol>
    : post.type === "moment" && post.hero ? <div className="social-moment">
      <p className="social-moment-heat">{post.hero.heat}</p>
      <h3 className="social-moment-name font-display">{post.hero.name}</h3>
      <p className="social-moment-team">{post.hero.team}</p>
      <div className="social-moment-stat"><strong className="font-display">{post.hero.stat}</strong><span>{post.hero.unit}</span></div>
      <div className="social-moment-chips">{post.hero.chips.map((c) => <span key={c}>{c}</span>)}</div>
      <div className="social-moment-foot"><p>{post.hero.result}</p>{post.hero.score !== null && <p className="social-moment-score"><b className="font-display">{post.hero.score}</b><span>BB Score</span></p>}</div>
    </div>
    : <ol className="social-feature">{post.bullets.map((b, i) => <li key={i}><span className="font-display">{String(i + 1).padStart(2, "0")}</span><p>{b}</p></li>)}</ol>;

  return <div className="grid min-w-0 gap-6 xl:grid-cols-[340px_minmax(0,1fr)]">
    <aside className="creator-tools min-w-0 space-y-4">
      <div><p className="text-[10px] font-bold uppercase text-dynasty">App post</p><h2 className="mt-1 text-3xl">{post.type === "list" ? "Ranked list" : post.type === "scores" ? "Scoreboard" : post.type === "moment" ? "Big moment" : "Feature spotlight"}</h2></div>
      <label className="block space-y-1 text-xs text-muted-foreground">Headline<Input aria-label="Headline" value={post.headline} maxLength={100} onChange={(e) => update({ headline: e.target.value })} /></label>
      <label className="block space-y-1 text-xs text-muted-foreground">Top line<Input aria-label="Top line" value={post.kicker} maxLength={80} onChange={(e) => update({ kicker: e.target.value })} /></label>
      <label className="block space-y-1 text-xs text-muted-foreground">Subheading (optional)<textarea aria-label="Subheading" value={post.caption} maxLength={280} onChange={(e) => update({ caption: e.target.value })} className="min-h-16 w-full rounded-md border border-border bg-surface p-2 text-sm text-foreground" /></label>
      {post.type === "list" && <section className="space-y-1"><p className="text-[10px] font-bold uppercase text-muted-foreground">Rows</p>{post.rows.map((r, i) => <div key={`${r.title}-${i}`} className="flex items-center gap-1 rounded-md border border-border bg-surface px-2 py-1 text-sm"><span className="min-w-0 flex-1 truncate">{i + 1}. {r.title}</span><Button size="icon" variant="ghost" aria-label="Move up" disabled={i === 0} onClick={() => update({ rows: move(post.rows, i, -1) })}><ArrowUp className="h-4 w-4" /></Button><Button size="icon" variant="ghost" aria-label="Move down" disabled={i === post.rows.length - 1} onClick={() => update({ rows: move(post.rows, i, 1) })}><ArrowDown className="h-4 w-4" /></Button><Button size="icon" variant="ghost" aria-label={`Remove ${r.title}`} onClick={() => update({ rows: post.rows.filter((_, j) => j !== i) })}><X className="h-4 w-4" /></Button></div>)}</section>}
      {post.type === "scores" && <section className="space-y-1"><p className="text-[10px] font-bold uppercase text-muted-foreground">Games</p>{post.games.map((g, i) => <div key={`${g.away}-${g.home}-${i}`} className="flex items-center gap-1 rounded-md border border-border bg-surface px-2 py-1 text-sm"><span className="min-w-0 flex-1 truncate">{g.away} {g.as ?? ""} · {g.home} {g.hs ?? ""} <span className="text-muted-foreground">{g.status}</span></span><Button size="icon" variant="ghost" aria-label="Move up" disabled={i === 0} onClick={() => update({ games: move(post.games, i, -1) })}><ArrowUp className="h-4 w-4" /></Button><Button size="icon" variant="ghost" aria-label="Remove game" onClick={() => update({ games: post.games.filter((_, j) => j !== i) })}><X className="h-4 w-4" /></Button></div>)}</section>}
      {post.type === "moment" && post.hero && <section className="space-y-1"><p className="text-[10px] font-bold uppercase text-muted-foreground">Stamp</p><div className="flex gap-1.5">{["On fire", "Historic", "Unreal", "Takeover"].map((h) => <Button key={h} size="sm" variant={post.hero?.heat === h ? "secondary" : "outline"} onClick={() => update({ hero: post.hero ? { ...post.hero, heat: h } : null })}>{h}</Button>)}</div></section>}
      {post.type === "feature" && <section className="space-y-1"><p className="text-[10px] font-bold uppercase text-muted-foreground">Points</p>{post.bullets.map((b, i) => <textarea key={i} aria-label={`Point ${i + 1}`} value={b} maxLength={120} onChange={(e) => update({ bullets: post.bullets.map((x, j) => (j === i ? e.target.value : x)) })} className="min-h-14 w-full rounded-md border border-border bg-surface p-2 text-sm" />)}</section>}
      <TalkBoardPanel board={appBoard(post)} />
      <section className="space-y-1"><p className="text-[10px] font-bold uppercase text-muted-foreground">Look</p><div className="grid grid-cols-2 gap-1.5">{GRAPHIC_LOOKS.map((l) => <Button key={l.key} size="sm" variant={post.look === l.key ? "secondary" : "outline"} aria-pressed={post.look === l.key} className={`h-auto flex-col items-start whitespace-normal px-2 py-1.5 text-left ${post.look === l.key ? "border-dynasty" : ""}`} onClick={() => update({ look: l.key })}><span className="text-xs font-semibold">{l.label}</span><span className="text-[10px] font-normal text-muted-foreground">{l.detail}</span></Button>)}</div></section>
    </aside>
    <section className="min-w-0">
      <CreatorStage title={post.headline} kicker={post.kicker} caption={post.caption} social look={post.look} formatValue={post.format} onFormatChange={(format) => update({ format })} promotion={post.cta} renderRef={renderRef} footer={post.type === "moment" ? "Graded live by BB Score · BB Sports Live" : post.type === "scores" ? "Final scores from BB Sports Live" : post.type === "list" && post.sport !== "all" ? "BB Sports Lab · default points scoring" : "BB Sports"}>
        {body}
      </CreatorStage>
    </section>
  </div>;
}
