import { lazy, Suspense, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { getCreatorLibrary } from "@/lib/creator.functions";
import { tradePostSchema, gamePostSchema } from "@/lib/creator-config";
import { graphicConfigSchema } from "./graphic-model";
import type { GraphicConfig } from "./graphic-model";
import type { IntelSelection } from "./intel-database";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Image, ArrowLeftRight, ChartNoAxesCombined, Trophy, Sparkles } from "lucide-react";
import { LoadingLine } from "@/components/loading";
import { MakePostBox } from "./make-post";
const Graphics = lazy(() => import("./graphic-builder"));
const Presentations = lazy(() => import("./content-maker"));
const Trade = lazy(() => import("./trade-post"));
const Games = lazy(() => import("./game-post"));
const Picks = lazy(() => import("./forecast-desk"));
export default function ContentStudio({ initial, initialDraft, initialRequest, library = false, onReviews, onResearch, onLibrary }: { initial?: IntelSelection | undefined; initialDraft?: GraphicConfig | undefined; initialRequest?: string | undefined; library?: boolean; onReviews?: () => void; onResearch?: () => void; onLibrary?: () => void }) {
  const [mode, setMode] = useState(initialDraft || initialRequest ? "graphics" : initial ? "presentations" : library ? "graphics" : "picks"), [saved, setSaved] = useState<unknown>(initialDraft), [savedId, setSavedId] = useState<string | undefined>(), [version, setVersion] = useState(0), [editing, setEditing] = useState(false);
  const [search, setSearch] = useState(""), [limit, setLimit] = useState(60);
  // "Make a post" lives up front on every tab: typing here opens Social cards with the request filled in and run.
  const [request, setRequest] = useState<string | undefined>(initialRequest);
  function makePost(t: string) {
    setRequest(t); setSaved(undefined); setSavedId(undefined); setEditing(true); setMode("graphics"); setVersion((n) => n + 1);
  }
  const term = search.trim();
  const q = useQuery({ queryKey: ["admin", "creator-library", term, limit], queryFn: () => getCreatorLibrary({ data: { search: term || undefined, limit } }), enabled: library, staleTime: 0, placeholderData: (prev) => prev });
  function open(config: unknown, id?: string) {
    setSaved(config); setSavedId(id); setVersion((n) => n + 1); setEditing(true);
    setMode(tradePostSchema.safeParse(config).success ? "trade" : gamePostSchema.safeParse(config).success ? "games" : graphicConfigSchema.safeParse(config).success ? "graphics" : "presentations");
  }
  const graphic = graphicConfigSchema.safeParse(saved), trade = tradePostSchema.safeParse(saved), game = gamePostSchema.safeParse(saved);
  return <><div className="mb-5 border-b border-border pb-4"><div className="mb-3 flex flex-wrap gap-2">{onResearch && <Button variant="ghost" size="sm" onClick={onResearch}>Research</Button>}{onLibrary && <Button variant={library ? "secondary" : "ghost"} size="sm" onClick={onLibrary}>Saved work</Button>}</div><p className="text-xs font-bold uppercase text-dynasty">Production desk</p><h2 className="mt-1 text-3xl">{library ? "Your library" : "Content studio"}</h2></div>{!library && mode !== "graphics" && <MakePostBox className="mb-5" onMake={makePost} />}<div className="mb-5 grid grid-cols-2 gap-2 lg:grid-cols-5" role="group" aria-label="Content format">{[{ key: "picks", label: "Model picks & intel", icon: Sparkles }, { key: "graphics", label: "Social cards", icon: Image }, { key: "trade", label: "Trade grade", icon: ArrowLeftRight }, { key: "presentations", label: "Comparisons & charts", icon: ChartNoAxesCombined }, { key: "games", label: "Multi-sport game posts", icon: Trophy }].map((m) => <Button key={m.key} aria-pressed={mode === m.key} className="h-auto min-h-12 justify-start whitespace-normal text-left" variant={mode === m.key ? "secondary" : "outline"} onClick={() => { setMode(m.key); setRequest(undefined); setEditing(true); setSaved(undefined); setSavedId(undefined); setVersion((n) => n + 1); }}><m.icon />{m.label}</Button>)}{library && onReviews && <Button variant="ghost" onClick={onReviews}>Review history</Button>}</div>{library && !editing ? <section><h2 className="mb-4 text-3xl">Content library</h2><Input aria-label="Search saved posts" type="search" value={search} maxLength={60} onChange={(e) => { setSearch(e.target.value); setLimit(60); }} placeholder="Search by title…" className="mb-4 max-w-sm" />{q.isPending && <LoadingLine>Loading saved posts…</LoadingLine>}{q.isError && <p role="alert">Couldn’t load posts.<Button variant="link" onClick={() => void q.refetch()}>Retry</Button></p>}<div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{q.data?.map((p) => <Button key={p.id} variant="outline" className="h-auto min-h-28 flex-col items-start whitespace-normal p-4 text-left" onClick={() => open(p.config, p.id)}><span className="text-xs text-lab">{new Date(p.created_at).toLocaleDateString()}</span><span className="mt-2 text-lg font-semibold">{p.title}</span><span className="mt-2 text-xs text-muted-foreground">Open post →</span></Button>)}</div>{q.data?.length === 0 && <p className="py-10 text-muted-foreground">{term ? "No saved posts match that search." : "No saved posts yet."}</p>}{q.data && q.data.length >= limit && limit < 500 && <Button variant="outline" className="mt-4" disabled={q.isFetching} onClick={() => setLimit((n) => Math.min(500, n + 60))}>{q.isFetching ? "Loading…" : "Load more"}</Button>}</section> : <>{library && <Button className="mb-4" variant="ghost" onClick={() => setEditing(false)}>← Back to library</Button>}<Suspense fallback={<LoadingLine className="py-8">Opening content…</LoadingLine>}>{mode === "picks" ? <Picks onDraft={(config) => open(config)} /> : mode === "graphics" ? <Graphics key={version} savedConfig={graphic.success ? graphic.data : undefined} savedId={graphic.success ? savedId : undefined} request={request} /> : mode === "trade" ? <Trade key={version} initial={trade.success ? trade.data : undefined} /> : mode === "games" ? <Games key={version} initial={game.success ? game.data : undefined} /> : <Presentations key={version} initial={initial} savedConfig={saved} />}</Suspense></>}</>;
}