import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { ArrowLeft, ArrowLeftRight, FlaskConical, Link as LinkIcon, Share2, X } from "lucide-react";
import { getGuestLab } from "@/lib/guest-lab.functions";
import { checkTrade, DEFAULT_SLOTS, type LabPlayer } from "@/lib/lab";
import { SCORING_PRESETS } from "@/lib/lab-presets";
import { explainStartSit } from "@/lib/start-sit-reasoning";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { shareLabCard } from "@/components/lab/lab-ui";

const list = (v: unknown) => (typeof v === "string" ? v.split(",").filter((x) => /^[\w-]{1,40}$/.test(x)).slice(0, 4).join(",") || undefined : undefined);
export const Route = createFileRoute("/explore")({
  validateSearch: (s: Record<string, unknown>): { mode?: "trade" | "start" | undefined; preset?: string | undefined; a?: string | undefined; b?: string | undefined } => ({
    mode: s["mode"] === "trade" ? "trade" : s["mode"] === "start" ? "start" : undefined,
    preset: typeof s["preset"] === "string" && SCORING_PRESETS.some((p) => p.key === s["preset"]) ? (s["preset"] as string) : undefined,
    a: list(s["a"]),
    b: list(s["b"]),
  }),
  head: () => ({ meta: [{ title: "Free Fantasy Trade Calculator & Start/Sit — BB Sports Lab" }, { name: "description", content: "Analyze fantasy trade packages with player value, remaining-season outlooks and playoff points. Try five scoring presets and Start/Sit with no account required." }, { property: "og:title", content: "Free Fantasy Trade Calculator & Start/Sit — BB Sports Lab" }, { property: "og:description", content: "A better trade starts in the Lab. Compare what you give and get, then explore the evidence behind your next lineup decision." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" }, { name: "robots", content: "index, follow" }, { property: "og:url", content: "https://bbsports.app/explore" }], links: [{ rel: "canonical", href: "https://bbsports.app/explore" }] }),
  component: GuestLab,
});
function GuestLab() {
  const sp = Route.useSearch();
  const navigate = useNavigate({ from: "/explore" });
  const preset = sp.preset ?? "ppr";
  const mode = sp.mode ?? "trade";
  const sideA = (sp.a ?? "").split(",").filter(Boolean), sideB = (sp.b ?? "").split(",").filter(Boolean);
  const go = (next: { mode?: "start" | "trade"; preset?: string; a?: string[]; b?: string[] }) => void navigate({ replace: true, search: { mode: next.mode ?? mode, preset: (next.preset ?? preset) === "ppr" ? undefined : next.preset ?? preset, a: (next.a ?? sideA).join(",") || undefined, b: (next.b ?? sideB).join(",") || undefined } });
  const [search, setSearch] = useState("");
  const [side, setSide] = useState<0 | 1>(0);
  const q = useQuery({ queryKey: ["guest-lab", preset], queryFn: () => getGuestLab({ data: { preset } }), staleTime: 60_000, refetchInterval: 120_000 });
  const pool = q.data?.pool;
  const players = pool?.players ?? [];
  const find = (id: string) => players.find((p) => p.id === id);
  const groups = [sideA, sideB].map((g) => g.map(find).filter((p): p is LabPlayer => Boolean(p)));
  const giveL = groups[0] ?? [], getL = groups[1] ?? [];
  const selected = [...giveL, ...getL];
  const ready = giveL.length > 0 && getL.length > 0;
  const firstGive = giveL[0], firstGet = getL[0];
  const reason = mode === "start" && firstGive && firstGet ? explainStartSit([firstGive, firstGet], q.data?.intel ?? null) : null;
  const trade = mode === "trade" && pool && ready ? checkTrade([], giveL, getL, DEFAULT_SLOTS, pool.weeksLeft) : null;
  const title = mode === "start" ? `Start ${reason?.pick?.name ?? ""}` : trade?.verdict ?? "Trade check";
  const shareUrl = (() => { const u = new URL("/explore", "https://bbsports.app"); u.searchParams.set("mode", mode); if (preset !== "ppr") u.searchParams.set("preset", preset); if (sideA.length) u.searchParams.set("a", sideA.join(",")); if (sideB.length) u.searchParams.set("b", sideB.join(",")); return u.toString(); })();
  const pick = (p: LabPlayer) => {
    const cur = side === 0 ? sideA : sideB;
    const nextSide = mode === "trade" ? [...cur, p.id].slice(0, 4) : [p.id];
    go(side === 0 ? { a: nextSide } : { b: nextSide });
    if (mode === "start") setSide(side === 0 ? 1 : 0);
    setSearch("");
  };
  const card = { kicker: `${SCORING_PRESETS.find((p) => p.key === preset)?.label} · Week ${pool?.week}`, title, lines: selected.map((p) => ({ left: mode === "trade" ? `${giveL.includes(p) ? "Give" : "Get"}: ${p.name}` : p.name, right: String(mode === "start" ? p.week : p.value) })), footer: "Tap the link to open this live — no account needed.", link: shareUrl };
  const copy = async () => { try { await navigator.clipboard.writeText(shareUrl); toast.success("Link copied — anyone can open it"); } catch { toast.error("Couldn't copy the link"); } };
  return <main className="mx-auto min-h-[100dvh] max-w-3xl px-4 pb-10 pt-[max(1rem,var(--safe-top))]">
    <header className="flex items-center justify-between"><Button asChild variant="ghost" size="icon"><Link to="/" aria-label="Back to BB Sports"><ArrowLeft /></Link></Button><Button asChild variant="outline"><Link to="/login">Sign in</Link></Button></header>
    <p className="mt-6 flex items-center gap-2 text-xs font-bold uppercase text-lab"><FlaskConical className="h-4 w-4" /> BB Sports Lab · Free preview</p><h1 className="mt-1 text-4xl">{mode === "trade" ? "Trade calculator & analyzer" : "Start / Sit"}</h1>
    <p className="mt-2 max-w-xl text-sm text-muted-foreground">{mode === "trade" ? "The deal, beyond the names: compare package value, remaining-season production and playoff outlook." : "Two players. One decision. Compare their weekly outlooks and the evidence behind the pick."}</p>
    <div className="mt-5 flex flex-wrap items-center gap-2"><Button variant={mode === "trade" ? "default" : "outline"} onClick={() => go({ mode: "trade" })}><ArrowLeftRight /> Trade analyzer</Button><Button variant={mode === "start" ? "default" : "outline"} onClick={() => go({ mode: "start", a: sideA.slice(0, 1), b: sideB.slice(0, 1) })}>Start / Sit</Button><select aria-label="Scoring preset" value={preset} onChange={(e) => go({ preset: e.target.value })} className="h-9 rounded-md border border-border bg-surface px-2 text-sm">{SCORING_PRESETS.map((p) => <option key={p.key} value={p.key}>{p.label}</option>)}</select></div>
    <p className="mt-3 text-xs text-muted-foreground">{pool ? `Week ${pool.week} · ${pool.season} · Refreshed ${new Date(q.data?.builtAt ?? pool.builtAt).toLocaleString()}` : "Loading current player data…"} · Public preview, refreshed periodically—not live league projections. Sign in for your league's current numbers and custom scoring.</p>
    {q.isError && <p role="alert" className="mt-4 text-sm text-destructive">Advice is unavailable right now.<Button variant="link" onClick={() => void q.refetch()}>Try again</Button></p>}
    {q.isSuccess && !pool && <p className="mt-4 text-sm text-muted-foreground">This preset is updating. <Link to="/live" search={{ sport: "nfl", tab: "scores", date: undefined }} className="text-primary">Explore live scores</Link></p>}
    <div className="mt-5 grid grid-cols-2 gap-3">{[giveL, getL].map((g, i) => <div key={i} role="button" tabIndex={0} onClick={() => setSide(i === 0 ? 0 : 1)} onKeyDown={(e) => e.key === "Enter" && setSide(i === 0 ? 0 : 1)} className={`min-h-32 rounded-md border bg-surface-1 p-3 text-center ${side === i ? "border-primary" : "border-border"}`}><p className="text-xs text-muted-foreground">{mode === "trade" ? i === 0 ? "Give" : "Receive" : `Option ${i + 1}`}</p>{g.length === 0 && <p className="mt-6 text-sm font-semibold">{side === i ? "Search below" : "Tap to select"}</p>}{g.map((p) => <div key={p.id} className="mt-2 flex items-center gap-2 text-left">{p.headshot && <img loading="lazy" decoding="async" src={p.headshot} width={36} height={36} alt="" className="h-9 w-9 shrink-0 object-contain" />}<span className="min-w-0 flex-1"><span className="block truncate text-sm font-semibold">{p.name}</span><span className="block text-xs text-muted-foreground">{p.pos} · {p.team} · {p.week} proj</span></span><button type="button" aria-label={`Remove ${p.name}`} onClick={(e) => { e.stopPropagation(); go(i === 0 ? { a: sideA.filter((x) => x !== p.id) } : { b: sideB.filter((x) => x !== p.id) }); }} className="text-muted-foreground"><X className="h-4 w-4" /></button></div>)}{mode === "trade" && g.length > 0 && g.length < 4 && side === i && <p className="mt-2 text-xs text-muted-foreground">Add up to 4</p>}</div>)}</div>
    <Input className="mt-4" aria-label="Search players" placeholder="Search players" value={search} onChange={(e) => setSearch(e.target.value)} />
    <div className="mt-2 max-h-60 overflow-y-auto divide-y divide-border">{players.filter((p) => !sideA.includes(p.id) && !sideB.includes(p.id) && `${p.name} ${p.team} ${p.pos}`.toLowerCase().includes(search.toLowerCase())).sort((a,b) => b.week-a.week).slice(0,30).map((p) => <Button key={p.id} variant="ghost" className="h-11 w-full justify-between rounded-none" onClick={() => pick(p)}><span className="truncate">{p.name} <span className="text-xs text-muted-foreground">{p.pos} · {p.team}</span></span><span>{p.week}</span></Button>)}</div>
    {ready && <section className="mt-6 border-t border-border pt-5"><h2 className="text-3xl">{title}</h2>{mode === "start" && reason ? <><p className="mt-2 text-sm">{reason.summary}</p><p className="mt-2 text-xs text-muted-foreground">{reason.caveat}</p><ul className="mt-4 space-y-3">{reason.evidence.map((e,i) => <li key={i} className={`border-l-2 pl-3 text-sm ${e.favors === "pick" ? "border-success" : "border-warning"}`}>{e.text}</li>)}</ul></> : <><p className="mt-2 text-sm">You receive {trade?.myShare}% of this deal's combined player value.</p><p className="mt-2 text-xs text-muted-foreground">Player value only; roster fit and your league's rules can change the decision.</p>{selected.map((p) => <p key={p.id} className="mt-3 text-sm">{p.name}: {p.perWeek} points/week remaining-season outlook · {p.playoffTotal} projected playoff points{p.injury ? ` · ${p.injury}` : ""}</p>)}</>}<div className="mt-5 flex flex-wrap gap-2"><Button onClick={() => void copy()}><LinkIcon /> Copy link</Button><Button variant="outline" onClick={() => void shareLabCard(card, "story")}><Share2 /> Story 9:16</Button><Button variant="outline" onClick={() => void shareLabCard(card)}><Share2 /> Post image</Button></div></section>}
    <section className="mt-8 border-t border-lab/40 pt-5"><p className="text-xs font-bold uppercase text-lab">Go deeper in the full Lab</p><h2 className="mt-1 text-3xl">The whole picture, for your team</h2><div className="mt-4 grid gap-4 sm:grid-cols-2">{[{ title: "Trade research", text: "Roster fit, trade targets and buy-low / sell-high signals." }, { title: "Rankings & movement", text: "Player rankings, usage risers and projection changes." }, { title: "Waivers & Start / Sit", text: "Pickup research and evidence-rich lineup decisions." }, { title: "Graphs & player intel", text: "Interactive trends, matchup evidence and playoff schedules." }].map((tool) => <div key={tool.title}><h3 className="text-xl">{tool.title}</h3><p className="text-sm text-muted-foreground">{tool.text}</p></div>)}</div><p className="mt-4 text-xs text-muted-foreground">The guest preview uses public snapshots. The full Lab keeps your selected league's custom scoring and roster context.</p><Button asChild className="mt-4"><Link to="/login" search={{ mode: "signup" }} onClick={() => sessionStorage.setItem("bb-after-login", "/lab")}>Create free account · Open full Lab</Link></Button></section>
  </main>;
}