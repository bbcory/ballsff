import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { ArrowLeft, ArrowLeftRight, FlaskConical, Share2 } from "lucide-react";
import { getGuestLab } from "@/lib/guest-lab.functions";
import { SCORING_PRESETS, checkTrade, DEFAULT_SLOTS, type LabPlayer } from "@/lib/lab";
import { explainStartSit } from "@/lib/start-sit-reasoning";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { shareLabCard } from "@/components/lab/lab-ui";

export const Route = createFileRoute("/explore")({
  head: () => ({ meta: [{ title: "Try the Fantasy Lab — BB Sports" }, { name: "description", content: "Compare players and check fantasy trades with public scoring presets, no account required." }, { property: "og:title", content: "Try the Fantasy Lab — BB Sports" }, { property: "og:description", content: "Real player evidence for Start/Sit and trade decisions. Try before joining." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" }, { name: "robots", content: "index, follow" }, { property: "og:url", content: "https://bbsports.app/explore" }], links: [{ rel: "canonical", href: "https://bbsports.app/explore" }] }),
  component: GuestLab,
});
function GuestLab() {
  const [preset, setPreset] = useState("ppr");
  const [mode, setMode] = useState<"start" | "trade">("start");
  const [ids, setIds] = useState<[string, string]>(["", ""]);
  const [search, setSearch] = useState("");
  const [side, setSide] = useState<0 | 1>(0);
  const q = useQuery({ queryKey: ["guest-lab", preset], queryFn: () => getGuestLab({ data: { preset } }), staleTime: 60_000, refetchInterval: 120_000 });
  const pool = q.data?.pool;
  const players = pool?.players ?? [];
  const picked = ids.map((id) => players.find((p) => p.id === id));
  const selected = picked.filter((p): p is LabPlayer => Boolean(p));
  const reason = selected.length === 2 ? explainStartSit(selected, q.data?.intel ?? null) : null;
  const trade = pool && picked[0] && picked[1] ? checkTrade([], [picked[0]], [picked[1]], DEFAULT_SLOTS, pool.weeksLeft) : null;
  const title = mode === "start" ? `Start ${reason?.pick?.name ?? ""}` : trade?.verdict ?? "Trade check";
  return <main className="mx-auto min-h-[100dvh] max-w-3xl px-4 pb-10 pt-[max(1rem,var(--safe-top))]">
    <header className="flex items-center justify-between"><Button asChild variant="ghost" size="icon"><Link to="/" aria-label="Back to BB Sports"><ArrowLeft /></Link></Button><Button asChild variant="outline"><Link to="/login">Sign in</Link></Button></header>
    <p className="mt-6 flex items-center gap-2 text-xs font-bold uppercase text-lab"><FlaskConical className="h-4 w-4" /> Guest Lab</p><h1 className="mt-1 text-4xl">Make the call</h1>
    <div className="mt-5 flex flex-wrap items-center gap-2"><Button variant={mode === "start" ? "default" : "outline"} onClick={() => setMode("start")}>Start / Sit</Button><Button variant={mode === "trade" ? "default" : "outline"} onClick={() => setMode("trade")}><ArrowLeftRight /> Trade check</Button><select aria-label="Scoring preset" value={preset} onChange={(e) => { setPreset(e.target.value); setIds(["", ""]); }} className="h-9 rounded-md border border-border bg-surface px-2 text-sm">{SCORING_PRESETS.map((p) => <option key={p.key} value={p.key}>{p.label}</option>)}</select></div>
    <p className="mt-3 text-xs text-muted-foreground">{pool ? `Week ${pool.week} · ${pool.season} · Refreshed ${new Date(q.data?.builtAt ?? pool.builtAt).toLocaleString()}` : "Loading current player data…"} · Public preview, refreshed periodically—not live league projections. Sign in for your league's current numbers and custom scoring.</p>
    {q.isError && <p role="alert" className="mt-4 text-sm text-destructive">Advice is unavailable right now.<Button variant="link" onClick={() => void q.refetch()}>Try again</Button></p>}
    {q.isSuccess && !pool && <p className="mt-4 text-sm text-muted-foreground">This preset is updating. <Link to="/live" search={{ sport: "nfl", tab: "scores", date: undefined }} className="text-primary">Explore live scores</Link></p>}
    <div className="mt-5 grid grid-cols-2 gap-3">{picked.map((p, i) => <Button key={i} variant="outline" className={`h-auto min-h-32 flex-col whitespace-normal p-3 ${side === i ? "border-primary" : ""}`} onClick={() => setSide(i === 0 ? 0 : 1)}>{p?.headshot && <img src={p.headshot} width={48} height={48} alt="" className="h-12 w-12 object-contain" />}<span className="text-xs text-muted-foreground">{mode === "trade" ? i === 0 ? "Give" : "Receive" : `Option ${i + 1}`}</span><span>{p?.name ?? "Select player"}</span>{p && <span className="text-xs text-muted-foreground">{p.pos} · {p.team} · {p.week} projected</span>}</Button>)}</div>
    <Input className="mt-4" aria-label="Search players" placeholder="Search players" value={search} onChange={(e) => setSearch(e.target.value)} />
    <div className="mt-2 max-h-60 overflow-y-auto divide-y divide-border">{players.filter((p) => !ids.includes(p.id) && `${p.name} ${p.team} ${p.pos}`.toLowerCase().includes(search.toLowerCase())).sort((a,b) => b.week-a.week).slice(0,30).map((p) => <Button key={p.id} variant="ghost" className="h-11 w-full justify-between rounded-none" onClick={() => { setIds((old) => side === 0 ? [p.id, old[1]] : [old[0], p.id]); setSide(side === 0 ? 1 : 0); setSearch(""); }}><span className="truncate">{p.name} <span className="text-xs text-muted-foreground">{p.pos} · {p.team}</span></span><span>{p.week}</span></Button>)}</div>
    {selected.length === 2 && <section className="mt-6 border-t border-border pt-5"><h2 className="text-3xl">{title}</h2>{mode === "start" && reason ? <><p className="mt-2 text-sm">{reason.summary}</p><p className="mt-2 text-xs text-muted-foreground">{reason.caveat}</p><ul className="mt-4 space-y-3">{reason.evidence.map((e,i) => <li key={i} className={`border-l-2 pl-3 text-sm ${e.favors === "pick" ? "border-success" : "border-warning"}`}>{e.text}</li>)}</ul></> : <><p className="mt-2 text-sm">You receive {trade?.myShare}% of this deal's combined player value.</p><p className="mt-2 text-xs text-muted-foreground">Player value only; roster fit and your league's rules can change the decision.</p>{selected.map((p) => <p key={p.id} className="mt-3 text-sm">{p.name}: {p.perWeek} points/week remaining-season outlook · {p.playoffTotal} projected playoff points{p.injury ? ` · ${p.injury}` : ""}</p>)}</>}<Button className="mt-5" variant="outline" onClick={() => void shareLabCard({ kicker: `${SCORING_PRESETS.find((p) => p.key === preset)?.label} · Week ${pool?.week}`, title, lines: selected.map((p) => ({ left: p.name, right: String(mode === "start" ? p.week : p.value) })), footer: "BB Sports · bbsports.app/explore" })}><Share2 /> Share result</Button></section>}
    <div className="mt-8 border-t border-border pt-5"><h2 className="text-2xl">Bring your own team</h2><p className="mt-1 text-sm text-muted-foreground">Sign in for your league's scoring, roster fit and the full Lab.</p><Button asChild className="mt-3"><Link to="/login" onClick={() => sessionStorage.setItem("bb-after-login", "/lab")}>Open full Lab</Link></Button></div>
  </main>;
}