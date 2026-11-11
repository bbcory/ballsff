import { useEffect, useMemo, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ArrowDown, ArrowUp, Check, Copy, FolderOpen, Images, RefreshCw, Save, Sparkles, X, Eye } from "lucide-react";
import { toast } from "sonner";
import { getGuestLab } from "@/lib/guest-lab.functions";
import { getCreatorGame, getCreatorLibrary, saveCreatorContent, updateCreatorContent } from "@/lib/creator.functions";
import { SCORING_PRESETS, type LabPlayer } from "@/lib/lab";
import { explainStartSit } from "@/lib/start-sit-reasoning";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cardContext, GRAPHIC_LOOKS, GRAPHIC_TEMPLATES, graphicCandidates, graphicConfigSchema, PANIC_CALLS, ratingLabel, RATING_SCALES, suggestRating, templateInfo, type GraphicConfig, type GraphicRating, type GraphicTemplate } from "./graphic-model";
import { DEFAULT_WRITER, writeTake, type WriterProfile } from "./graphic-summary";
import { getCreatorWriter, rememberCreatorTakes, saveCreatorWriter } from "@/lib/creator-writer.functions";
import { TopicPicker } from "./topic-picker";
import { WriterSettings } from "./writer-settings";
import { FORMAT_HEIGHT } from "./stage";
import { saveImageToPhotos } from "@/lib/median-native";
import { GraphicPlayers } from "./graphic-players";
import { DesignPicker, designRows } from "./graphic-designs";
import { DESIGN_KEYS } from "./graphic-design-model";
import { CreatorStage } from "./stage";
import { CreatorPlayerDetail } from "./player-detail";
import { PlayerPicker } from "./player-picker";
import { PlayerPhoto } from "./player-photo";
import { CoverSlide } from "./cover-slide";
import { TalkBoardPanel } from "./talk-board";
import { MakePost, SelectionCase, TalkingPointsPanel } from "./make-post";
import { talkingPoints } from "./stat-sheet";
import { selectionBrief, type SelectionBrief } from "./post-request";
import { cardFacts, cardTrend, type TalkBoard, type TalkSection } from "./talk-board-model";
import { playerPhotoSources } from "@/lib/player-photo";
import { OutlookGraphic } from "./outlook-graphic";
import { outlookModel } from "./outlook-model";
import { creatorGameEvidence } from "@/lib/creator-game";
import { getCreatorPlayerAge } from "@/lib/creator.functions";
import { useAuth } from "@/lib/auth";
import { readTakeHistory, rememberTakes, writeTakeHistory } from "./graphic-summary-history";
import { LoadingLine } from "@/components/loading";
import type { CalendarApiRef } from "./calendar-api";
import { buildSlate, capSlate, maxPlayersFor, slateProblems } from "./post-brief";
import { buildForecasts } from "@/lib/prediction-engine";

const initialConfig: GraphicConfig = { kind: "social_graphic", template: "booms", preset: "ppr", ids: [], headline: "Biggest booms of the week", caption: "", week: 1, format: "story", layout: "editorial", position: "ALL", notes: {}, tags: {}, ratings: {}, qr: false, safe: true, highlights: [], gameId: "", stat: "targets", look: "metal", calls: {}, whys: {}, groups: [] };
const DEFAULTS_KEY = "bb-creator-defaults-v1:";
type CreatorDefaults = Pick<GraphicConfig, "preset" | "format" | "layout" | "safe" | "qr">;
function readDefaults(accountId: string): Partial<CreatorDefaults> {
  try {
    const v = JSON.parse(window.localStorage.getItem(DEFAULTS_KEY + accountId) ?? "{}") as Record<string, unknown>;
    const out: Partial<CreatorDefaults> = {};
    if (["ppr", "half", "std", "sf", "tep"].includes(String(v["preset"]))) out.preset = v["preset"] as CreatorDefaults["preset"];
    if (["story", "portrait", "square"].includes(String(v["format"]))) out.format = v["format"] as CreatorDefaults["format"];
    if (["stack", "hero", "list", "editorial", ...DESIGN_KEYS].includes(String(v["layout"]))) out.layout = v["layout"] as CreatorDefaults["layout"];
    if (typeof v["safe"] === "boolean") out.safe = v["safe"];
    if (typeof v["qr"] === "boolean") out.qr = v["qr"];
    return out;
  } catch { return {}; }
}
function writeDefaults(accountId: string, d: CreatorDefaults) { try { window.localStorage.setItem(DEFAULTS_KEY + accountId, JSON.stringify(d)); } catch { /* cosmetic only */ } }
const nextFrame = () => new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));

export default function GraphicBuilder({ savedConfig, savedId, calendarApi, request }: { savedConfig?: GraphicConfig | undefined; savedId?: string | undefined; calendarApi?: CalendarApiRef | undefined; request?: string | undefined }) {
  const { user } = useAuth();
  const [config, setConfig] = useState<GraphicConfig>(savedConfig ?? initialConfig), [detail, setDetail] = useState<string | null>(null), [library, setLibrary] = useState(false), [saving, setSaving] = useState(false), [initialized, setInitialized] = useState(Boolean(savedConfig));
  const queryClient = useQueryClient(), load = useServerFn(getGuestLab), saveContent = useServerFn(saveCreatorContent), updateContent = useServerFn(updateCreatorContent), loadLibrary = useServerFn(getCreatorLibrary);
  // The open post's library id: Save updates it; Save as copy makes a new one.
  const [postId, setPostId] = useState<string | undefined>(savedId);
  const [autoFill, setAutoFill] = useState(false);
  const q = useQuery({ queryKey: ["guest-lab", config.preset], queryFn: () => load({ data: { preset: config.preset } }), staleTime: 60_000 }); // no timed refresh: the card must not change mid-edit (Refresh data button instead)
  const saved = useQuery({ queryKey: ["admin", "creator-library"], queryFn: () => loadLibrary({ data: {} }), enabled: library, staleTime: 30_000 });
  const loadAge = useServerFn(getCreatorPlayerAge);
  const outlookId = config.template === "outlook" ? config.ids[0] : undefined;
  const ageQ = useQuery({ queryKey: ["admin", "creator-age", outlookId], queryFn: () => loadAge({ data: { id: outlookId ?? "" } }), enabled: Boolean(outlookId), staleTime: 3_600_000 });
  const loadGame = useServerFn(getCreatorGame);
  const gameMode = config.template === "top_performers" && config.gameId !== "week";
  const gameQ = useQuery({ queryKey: ["admin", "creator-game", q.data?.intel.season, config.gameId || "latest"], queryFn: () => loadGame({ data: { season: q.data?.intel.season ?? 2026, gameId: config.gameId || "latest" } }), enabled: gameMode && Boolean(q.data), staleTime: 15_000, refetchInterval: gameMode ? 30_000 : false });
  const selectedGame = gameMode ? gameQ.data?.game : null;
  const sourcePlayers = q.data?.pool.players ?? [];
  const gameEvidence = useMemo(() => creatorGameEvidence(sourcePlayers, q.data?.intel, gameQ.data?.tables ?? [], selectedGame?.week ?? config.week, config.preset), [q.data, gameQ.data, selectedGame?.week, config.week, config.preset]);
  const players = gameMode ? gameEvidence.players : sourcePlayers, intel = gameMode ? gameEvidence.intel : q.data?.intel, info = templateInfo(config.template);
  const gameLabel = selectedGame ? `${selectedGame.away_team} at ${selectedGame.home_team} · ${selectedGame.kickoff ? new Date(selectedGame.kickoff).toLocaleDateString() : ""} · ${selectedGame.status === "post" ? "Final" : "Live"}` : "Loading game…";
  useEffect(() => {
    if (selectedGame && (config.gameId !== selectedGame.external_id || config.week !== selectedGame.week)) setConfig((c) => ({ ...c, gameId: selectedGame.external_id, week: selectedGame.week }));
  }, [selectedGame?.external_id, selectedGame?.week, config.gameId, config.week]);
  // Initialize from the loaded feed week, never from the device date.
  useEffect(() => {
    if (!initialized && q.data) { setInitialized(true); setConfig((c) => ({ ...c, week: q.data?.intel?.lastWeek ?? q.data?.pool.week ?? 1 })); }
  }, [initialized, q.data]);
  const chosen = config.ids.map((id) => players.find((p) => p.id === id)).filter((p): p is LabPlayer => Boolean(p));
  const candidates = useMemo(() => graphicCandidates(players, intel, config.template, config.week, config.position), [players, intel, config.template, config.week, config.position]);
  const forecasts = useMemo(() => (["buy_low", "sell_high"].includes(config.template) && q.data ? buildForecasts(players, intel ?? null) : []), [players, intel, config.template, q.data]);
  /** Fill the post the editorial way: borderline players with a call and a why, never a list of obvious starters. `different` swaps out the current picks. */
  function fillSlate(different = false) {
    if (!q.data) return;
    const slate = capSlate(buildSlate(config.template, players, intel, { now: Date.now(), week: config.week, exclude: different ? new Set(config.ids) : undefined }, forecasts), maxPlayersFor(config.format));
    const issues = [...slate.issues, ...slateProblems(slate.ids, players, intel, config.template)];
    if (!slate.ids.length) { toast.info(issues[0] ?? "Nothing clears the bar for this topic right now. Pick players yourself."); return; }
    update({ ids: slate.ids, calls: slate.calls, whys: slate.whys, groups: slate.groups, layout: config.layout === "stack" || config.layout === "list" ? "editorial" : config.layout, notes: {}, ratings: {}, tags: {} });
    if (issues.length) toast.info(issues.join(" "));
  }
  useEffect(() => {
    if (!autoFill || !q.data) return;
    setAutoFill(false);
    if (!config.ids.length) fillSlate();
  }, [autoFill, q.data]);
  const maxPlayers = config.template === "shock" ? 1 : config.template === "spotlight" || config.template === "outlook" || config.template === "stat_sheet" ? 1 : config.template === "start_sit" ? 2 : 5;
  const recap = config.template === "booms" || config.template === "duds" || config.template === "top_performers" || config.template === "shock" || config.template === "superlatives";
  const weeks = [...new Set(Object.values(intel?.usage ?? {}).flatMap((u) => u.map((w) => w.w)))].sort((a, b) => b - a);
  const partial = new Set(intel?.partialWeeks ?? []);
  const isPartial = gameMode ? selectedGame?.status !== "post" : partial.has(config.week);
  const reason = config.template === "start_sit" && chosen.length === 2 ? explainStartSit(chosen, intel ?? null) : null;
  const [slide, setSlide] = useState<string>("all");
  const slidePlayer = chosen.find((p) => p.id === slide) ?? null;
  const history = useRef<string[]>([]);
  const [historyAccount, setHistoryAccount] = useState<string | null>(null);
  const [drafts, setDrafts] = useState<Record<string, { key: string; text: string; angle: string }>>({});
  const loadWriter = useServerFn(getCreatorWriter), saveWriter = useServerFn(saveCreatorWriter), rememberRemote = useServerFn(rememberCreatorTakes);
  const writerQ = useQuery({ queryKey: ["admin", "creator-writer", user?.id ?? ""], queryFn: () => loadWriter(), enabled: Boolean(user), staleTime: 600_000, retry: 1 });
  const profile: WriterProfile = writerQ.data?.profile ?? DEFAULT_WRITER;
  // Draft only once the account's used takes are known, so a take used on another device never comes back.
  const writerReady = !user || !writerQ.isPending;
  const renderRef = useRef<(() => Promise<Blob | null>) | null>(null);
  const [savingAll, setSavingAll] = useState(false);
  const ratingOf = (p: LabPlayer): GraphicRating => config.ratings[p.id] ?? suggestRating(config.template, cardContext(p, intel, config.template, config.week, config.stat).facts);
  const summaryInputs = chosen.map((p) => ({ id: p.id, facts: cardContext(p, intel, config.template, config.week, config.stat).facts, rating: ratingOf(p) }));
  const summaryKey = JSON.stringify([config.template, config.week, config.gameId, config.stat, summaryInputs, profile]);
  useEffect(() => {
    history.current = user ? readTakeHistory(window.localStorage, user.id) : [];
    setDrafts({}); setHistoryAccount(user?.id ?? null);
  }, [user?.id]);
  useEffect(() => { if (writerQ.data?.takes.length) history.current = rememberTakes(writerQ.data.takes, history.current); }, [writerQ.data]);
  // New posts start from this account's saved defaults (scoring, size, layout, safe area, QR).
  useEffect(() => { if (user && !savedConfig) setConfig((c) => ({ ...c, ...readDefaults(user.id) })); }, [user?.id]);
  useEffect(() => { if (user && !calendarApi) writeDefaults(user.id, { preset: config.preset, format: config.format, layout: config.layout, safe: config.safe, qr: config.qr }); }, [user?.id, config.preset, config.format, config.layout, config.safe, config.qr]);
  useEffect(() => {
    if (!user || historyAccount !== user.id || !writerReady) return;
    const [, , , , inputs] = JSON.parse(summaryKey) as [GraphicTemplate, number, string, string, typeof summaryInputs];
    const next = { ...drafts };
    // Each player gets a different story where the facts allow it.
    const used = inputs.flatMap((input) => next[input.id]?.key === summaryKey ? [next[input.id]!.angle] : []);
    inputs.forEach((input, index) => {
      if (config.notes[input.id] !== undefined || drafts[input.id]?.key === summaryKey) return;
      const take = writeTake(config.template, input.facts, input.rating, history.current.length, index, history.current, { profile, avoid: used });
      if (take?.text) { next[input.id] = { key: summaryKey, text: take.text, angle: take.angle }; used.push(take.angle); history.current = rememberTakes(history.current, [take.text]); }
    });
    writeTakeHistory(window.localStorage, user.id, history.current);
    setDrafts(next);
  }, [summaryKey, historyAccount, user?.id, config.notes, config.template, writerReady]);
  const summaryOf = (p: LabPlayer) => config.notes[p.id] ?? (drafts[p.id]?.key === summaryKey ? drafts[p.id]?.text ?? "" : "");
  const resolvedConfig = { ...config, notes: { ...Object.fromEntries(chosen.map((p) => [p.id, summaryOf(p)])), ...config.notes } };
  // Talk-over background: every player with his call, the big number, the card's facts and the why.
  const boardKicker = gameMode ? gameLabel : `${info.category} · Week ${recap ? config.week : (q.data?.pool.week ?? config.week)}`;
  const talkBoard: TalkBoard | null = chosen.length ? {
    kicker: boardKicker,
    title: config.headline || info.title,
    rows: chosen.map((p) => {
      const ctx = cardContext(p, intel, config.template, config.week, config.stat);
      const why = config.whys[p.id] || summaryOf(p);
      const trend = cardTrend(ctx.sections as TalkSection[]);
      return {
        name: p.name,
        meta: [p.pos, p.team, !recap && p.opp ? `vs ${p.opp}` : ""].filter(Boolean).join(" · "),
        ...(config.calls[p.id] ? { call: config.calls[p.id] } : {}),
        value: ctx.headline.value, unit: ctx.headline.unit, note: ctx.headline.sub,
        facts: cardFacts(ctx.sections as TalkSection[], 8, { series: !trend }),
        ...(why ? { why } : {}),
        ...(trend ? { trend } : {}),
        photo: playerPhotoSources(p),
      };
    }),
  } : null;
  // The content calendar's editor approves exactly what is on screen.
  if (calendarApi)
    calendarApi.current = {
      render: () => renderRef.current?.() ?? Promise.resolve(null),
      renderSlides: () => renderSlideBlobs(),
      config: resolvedConfig,
      facts: { headline: config.headline, names: chosen.map((p) => p.name), lines: chosen.map((p, i) => `${i + 1}. ${p.name}${config.calls[p.id] ? ` — ${config.calls[p.id]}` : ""}`) },
    };
  function redraft(p: LabPlayer) {
    history.current = rememberTakes(history.current, [...chosen.map(summaryOf), ...Object.values(config.notes)]);
    const others = chosen.filter((o) => o.id !== p.id).flatMap((o) => drafts[o.id]?.key === summaryKey && config.notes[o.id] === undefined ? [drafts[o.id]!.angle] : []);
    const text = writeTake(config.template, cardContext(p, intel, config.template, config.week, config.stat).facts, ratingOf(p), history.current.length, Math.max(0, chosen.indexOf(p)), history.current, { profile, avoid: others })?.text ?? "";
    if (!text) { toast.info("No unused takes left for these details. Add your own take or refresh the player data."); return; }
    history.current = rememberTakes(history.current, [text]);
    if (user) writeTakeHistory(window.localStorage, user.id, history.current);
    update({ notes: { ...config.notes, [p.id]: text } });
  }
  /** Takes the creator saved, downloaded or posted are kept on the account so no device reuses them. */
  function rememberShared() {
    const takes = chosen.map(summaryOf).filter((t) => t.trim().length > 0).slice(0, 10);
    if (takes.length && writerQ.data?.available) void rememberRemote({ data: { takes } }).catch(() => undefined);
  }
  async function saveWriterProfile(next: WriterProfile) {
    await saveWriter({ data: next });
    await queryClient.invalidateQueries({ queryKey: ["admin", "creator-writer"] });
  }
  /** One-tap "This week's posts": topic, best candidates and drafted takes, ready to check and share. */
  /** Make a post from a message: the topic and players the creator asked for, with the case for each. */
  const [brief, setBrief] = useState<SelectionBrief[]>([]);
  function buildFromMessage(template: GraphicTemplate, picked: LabPlayer[]) {
    const isRecap = ["booms", "duds", "top_performers", "shock", "superlatives"].includes(template);
    const week = isRecap ? q.data?.intel?.lastWeek ?? config.week : config.week;
    const fc = ["buy_low", "sell_high"].includes(template) ? buildForecasts(players, intel ?? null) : [];
    const cases = selectionBrief({ template, chosen: picked, players, intel, forecasts: fc, week, now: Date.now() });
    changeTemplate(template);
    update({
      ids: picked.map((p) => p.id), week, layout: template === "stat_sheet" ? "stack" : "editorial",
      calls: Object.fromEntries(cases.map((c) => [c.id, c.call])),
      whys: Object.fromEntries(cases.filter((c) => c.why).map((c) => [c.id, c.why.slice(0, 160)])),
      groups: template === "start_sit" && picked.length === 2 ? [{ label: "Start", ids: [picked[0]!.id] }, { label: "Sit", ids: [picked[1]!.id] }] : [],
    });
    setBrief(cases);
    const against = cases.filter((c) => !c.modelAgrees).map((c) => c.name.split(" ").slice(-1)[0]);
    toast.success("Post made", against.length ? { description: `Our model wouldn't pick ${against.join(", ")} for this — the reasons are under "Why these picks".` } : undefined);
  }
  function quickStart(template: GraphicTemplate) {
    changeTemplate(template);
    update({ layout: "editorial", week: q.data?.intel?.lastWeek ?? config.week });
    setAutoFill(true);
  }
  function update(patch: Partial<GraphicConfig>) { setConfig((c) => ({ ...c, ...patch })); }
  function changeTemplate(template: GraphicTemplate) { update({ template, headline: templateInfo(template).title, ids: [], notes: {}, tags: {}, ratings: {}, calls: {}, whys: {}, groups: [], caption: "", highlights: [], gameId: template === "top_performers" ? "latest" : "", ...(template === "stat_sheet" ? { layout: "stack" as const } : {}) }); }
  function move(index: number, direction: number) { const ids = [...config.ids]; const other = ids[index + direction], current = ids[index]; if (!other || !current) return; ids[index] = other; ids[index + direction] = current; update({ ids }); }
  async function save(copy = false) {
    if (!chosen.length || saving) return; setSaving(true);
    try {
      const payload = { title: config.headline || info.title, config: resolvedConfig };
      const result = postId && !copy ? await updateContent({ data: { ...payload, id: postId } }) : await saveContent({ data: payload });
      if (result.id) setPostId(result.id);
      await queryClient.invalidateQueries({ queryKey: ["admin", "creator-library"] });
      toast.success(postId && !copy ? "Saved" : copy ? "Saved as a new copy" : "Graphic saved to your library");
      rememberShared();
    } catch (error) { toast.error(error instanceof Error && error.message.includes("isn't yours") ? error.message : "Couldn’t save this graphic"); } finally { setSaving(false); }
  }
  const slideKeys = chosen.length > 1 && config.template !== "outlook" ? ["all", ...chosen.map((p) => p.id)] : [];
  /**
   * Too full for the size: step to a more compact layout (spotlight → editorial
   * → equal rows → ranked list) instead of dropping players. Runs before every
   * export, so Download, Save all slides and the calendar all get a post that fits.
   */
  const fitRef = useRef<(() => boolean) | null>(null);
  const layoutNow = useRef(config.layout);
  layoutNow.current = config.layout;
  async function fitLayout() {
    const ladder: GraphicConfig["layout"][] = ["hero", "editorial", "stack", "list"];
    for (let i = 0; i < ladder.length; i++) {
      await nextFrame(); await new Promise((r) => setTimeout(r, 120));
      if (!fitRef.current?.()) return;
      const next = ladder[ladder.indexOf(layoutNow.current) + 1];
      if (!next) return;
      layoutNow.current = next;
      update({ layout: next });
      await nextFrame(); await new Promise((r) => setTimeout(r, 250));
    }
  }
  /** Every slide in posting order (just the one image when there's no carousel); null when the stage can't render. */
  async function renderSlideBlobs(): Promise<Blob[] | null> {
    if (!renderRef.current) return null;
    if (!slideKeys.length) { const b = await renderRef.current(); return b ? [b] : null; }
    const before = slide, out: Blob[] = [];
    try {
      for (const key of slideKeys) {
        setSlide(key); await nextFrame(); await new Promise((r) => setTimeout(r, 150));
        const blob = await renderRef.current?.();
        if (!blob) return null;
        out.push(blob);
      }
      return out;
    } finally { setSlide(before); }
  }
  /** Save every carousel slide in order: shared together on a phone, downloaded one after another on a computer. */
  async function saveAllSlides() {
    if (!slideKeys.length || savingAll || !renderRef.current) return;
    setSavingAll(true);
    const before = slide, files: File[] = [];
    try {
      for (const [i, key] of slideKeys.entries()) {
        setSlide(key); await nextFrame(); await new Promise((r) => setTimeout(r, 150));
        const blob = await renderRef.current?.();
        if (!blob) return; // the stage already said why (too full, images loading)
        files.push(new File([blob], `bb-sports-${String(i + 1).padStart(2, "0")}-of-${slideKeys.length}.png`, { type: "image/png" }));
      }
      if (navigator.share && navigator.canShare?.({ files })) {
        try { await navigator.share({ files, title: config.headline || info.title }); rememberShared(); return; } catch (e) { if (e instanceof Error && e.name === "AbortError") return; }
      }
      let photos = 0;
      for (const f of files) { try { if (await saveImageToPhotos(f)) photos += 1; } catch { /* browser fallback below */ } }
      if (photos === files.length) { toast.success(`Saved ${photos} slides to your camera roll, in order`); rememberShared(); return; }
      for (const f of files) { const url = URL.createObjectURL(f); const a = document.createElement("a"); a.href = url; a.download = f.name; a.click(); URL.revokeObjectURL(url); await new Promise((r) => setTimeout(r, 350)); }
      toast.success(`Downloaded ${files.length} slides, numbered in posting order`); rememberShared();
    } catch (error) { console.error("Save all slides failed", error); toast.error("Couldn't save every slide. Try again."); }
    finally { setSlide(before); setSavingAll(false); }
  }
  async function copyCaption() {
    // Ready to paste: headline, your words, one line per player, the call to action. No disclaimer paragraphs.
    const text = [config.headline, config.caption, chosen.map((p, i) => `${chosen.length > 1 ? `${i + 1}. ` : ""}${p.name}${summaryOf(p) ? ` — ${summaryOf(p)}` : ""}`).join("\n"), `${info.cta}\nbbsports.app`].filter((t) => t.trim()).join("\n\n");
    try { await navigator.clipboard.writeText(text); toast.success("Post caption copied"); } catch { toast.error("Couldn’t copy caption"); }
  }
  const previewRef = useRef<HTMLElement>(null);
  const controls = <div className="space-y-3"><select aria-label="Presentation graphic template" value={config.template} onChange={(e) => changeTemplate(e.target.value as GraphicTemplate)} className="h-10 w-full rounded-md border border-border bg-surface px-2 text-sm">{GRAPHIC_TEMPLATES.map((t) => <option key={t.key} value={t.key}>{t.title}</option>)}</select><Button variant="outline" size="sm" onClick={() => fillSlate()} disabled={!q.data}><Sparkles className="h-4 w-4" />Build the post</Button><PlayerPicker players={players} excluded={config.ids} onPick={(p) => update({ ids: [...config.ids, p.id].slice(0, maxPlayers) })} /></div>;
  return <div className="grid min-w-0 gap-6 xl:grid-cols-[340px_minmax(0,1fr)]"><aside className="creator-tools min-w-0 space-y-5">
    <div className="flex items-center justify-between gap-2"><div><p className="text-[10px] font-bold uppercase text-dynasty">Content studio</p><h2 className="mt-1 text-3xl">Your next post</h2></div><Button variant={library ? "secondary" : "ghost"} size="icon" aria-label="Open graphic library" title="Graphic library" onClick={() => setLibrary(!library)}><FolderOpen className="h-5 w-5" /></Button></div>
    {library && <section className="divide-y divide-border" aria-label="Saved graphics">{saved.isPending && <LoadingLine className="py-3 text-sm text-muted-foreground">Loading library…</LoadingLine>}{saved.isError && <p role="alert" className="text-sm text-destructive">Couldn’t load your library.</p>}{saved.data?.filter((row) => graphicConfigSchema.safeParse(row.config).success).map((row) => <Button key={row.id} variant="ghost" className="h-auto w-full justify-start whitespace-normal py-3 text-left" onClick={() => { const parsed = graphicConfigSchema.safeParse(row.config); if (parsed.success) { setConfig(parsed.data); setPostId(row.id); setInitialized(true); setLibrary(false); } }}>{row.title}</Button>)}{saved.data && !saved.data.some((row) => graphicConfigSchema.safeParse(row.config).success) && <p className="py-3 text-sm text-muted-foreground">No saved graphics yet.</p>}</section>}
    <MakePost players={players} disabled={!q.data} onBuild={buildFromMessage} initialText={request} />
    <TopicPicker value={config.template} onChange={changeTemplate} onQuick={quickStart} quickDisabled={!q.data} />
    <WriterSettings profile={profile} available={Boolean(writerQ.data?.available)} onSave={saveWriterProfile} />
    {config.template === "shock" && <label className="block text-xs text-muted-foreground">Stat spotlight<select aria-label="Shock stat" value={config.stat} onChange={(e) => update({ stat: e.target.value as GraphicConfig["stat"] })} className="mt-1 h-10 w-full rounded-md border border-border bg-surface px-2 text-sm">{["targets", "carries", "yards", "points", "snap"].map((v) => <option key={v} value={v}>{v}</option>)}</select></label>}

    <div className="grid grid-cols-2 gap-2"><label className="space-y-1 text-xs text-muted-foreground">Scoring<select aria-label="Graphic scoring" className="h-10 w-full rounded-md border border-border bg-surface px-2 text-sm text-foreground" value={config.preset} onChange={(e) => update({ preset: e.target.value as GraphicConfig["preset"] })}>{SCORING_PRESETS.map((p) => <option key={p.key} value={p.key}>{p.label}</option>)}</select></label><label className="space-y-1 text-xs text-muted-foreground">Position<select aria-label="Graphic position" className="h-10 w-full rounded-md border border-border bg-surface px-2 text-sm text-foreground" value={config.position} onChange={(e) => update({ position: e.target.value })}>{["ALL", "QB", "RB", "WR", "TE"].map((p) => <option key={p}>{p}</option>)}</select></label>{recap && !gameMode && <label className="col-span-2 space-y-1 text-xs text-muted-foreground">Recorded week<select aria-label="Recap week" value={config.week} onChange={(e) => update({ week: Number(e.target.value) })} className="h-10 w-full rounded-md border border-border bg-surface px-2 text-sm text-foreground">{(weeks.length ? weeks : [config.week]).map((w) => <option key={w} value={w}>Week {w}{partial.has(w) ? " (in progress)" : ""}</option>)}</select></label>}</div>
    {config.template === "top_performers" && <label className="block space-y-1 text-xs text-muted-foreground">Game<select aria-label="Top performers game" value={config.gameId || "latest"} onChange={(e) => update({ gameId: e.target.value, ids: [], notes: {}, ratings: {}, tags: {} })} className="h-10 w-full rounded-md border border-border bg-surface px-2 text-sm text-foreground"><option value="latest">Latest finished game</option><option value="week">Whole week</option>{gameQ.data?.games.map((g) => <option key={g.external_id} value={g.external_id}>{g.away_team} at {g.home_team} · W{g.week}{g.kickoff ? ` · ${new Date(g.kickoff).toLocaleDateString()}` : ""}</option>)}</select></label>}
    {gameMode && <div className="flex items-center justify-between gap-2"><span className="text-xs text-muted-foreground">{gameQ.isError ? "Game stats unavailable" : gameLabel}</span><Button variant="ghost" size="icon" aria-label="Refresh game stats" title="Refresh game stats" onClick={() => void gameQ.refetch()}><RefreshCw className="h-4 w-4" /></Button></div>}
    <div className="grid grid-cols-[1fr_auto] gap-2"><Button variant="secondary" disabled={q.isPending} onClick={() => fillSlate()}><Sparkles className="h-4 w-4" />Build the post</Button><Button variant="outline" disabled={q.isPending || !config.ids.length} title="Swap in different players" onClick={() => fillSlate(true)}><RefreshCw className="h-4 w-4" />Different picks</Button></div>
    <p className="text-[11px] text-muted-foreground">Picks the players a 12-team manager would actually be deciding on, stamps each with a call and writes the why. Obvious starters stay off.</p>
    {q.isPending && <LoadingLine className="text-sm text-muted-foreground">Loading player intel…</LoadingLine>}{q.isSuccess && <Button variant="ghost" size="sm" className="h-7 px-2 text-[11px]" disabled={q.isFetching} onClick={() => void q.refetch()}><RefreshCw className="h-3 w-3" />{q.isFetching ? "Refreshing…" : `Refresh data${q.data?.builtAt ? ` · updated ${new Date(q.data.builtAt).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}` : ""}`}</Button>}{q.isError && <p role="alert" className="text-sm text-destructive">Player intel unavailable.<Button variant="link" onClick={() => void q.refetch()}>Retry</Button></p>}
    {recap && <p className="text-xs text-muted-foreground">Candidates compare each recorded score with the projection we saved before that game; players without one use their earlier average and the card says so.</p>}{["buy_low", "sell_high", "panic"].includes(config.template) && <p className="text-xs text-muted-foreground">Research candidates, not automatic trade advice. Add your own take; no market price or injury cause is assumed.</p>}{config.template === "waiver" && <p className="text-xs text-muted-foreground">Candidates are under 50% rostered in the outside-league feed. Availability in your league may differ.</p>}{q.data && !candidates.length && <p className="text-xs text-muted-foreground">No supported candidates in this selection. Pick players manually.</p>}
    <div className="space-y-3"><Input aria-label="Graphic headline" value={config.headline} maxLength={100} onChange={(e) => update({ headline: e.target.value })} /><textarea aria-label="Graphic subheading" placeholder="Your opening take…" value={config.caption} maxLength={280} onChange={(e) => update({ caption: e.target.value })} className="min-h-20 w-full rounded-md border border-border bg-surface p-3 text-sm" /></div>
    <CoverSlide title={config.headline || info.title} kicker={gameMode ? gameLabel : `Week ${recap ? config.week : (q.data?.pool.week ?? config.week)} · Fantasy football`} players={chosen.map((p) => { const w = intel?.usage[p.id]?.find((u) => u.w === config.week); return { player: p, stat: recap ? (w ? `${w.ppr.toFixed(1)} PTS` : "") : `${p.week.toFixed(1)} PROJ` }; })} />
    <SelectionCase briefs={brief.filter((b) => config.ids.includes(b.id))} />
    <TalkingPointsPanel players={chosen} points={new Map(chosen.map((p) => [p.id, talkingPoints(p, intel, players)]))} />
    <TalkBoardPanel board={talkBoard} />
    <div className="divide-y divide-border">{chosen.map((p, i) => <div key={p.id} className="space-y-2 py-3"><div className="flex items-center gap-2"><PlayerPhoto player={p} className="h-12 w-12 shrink-0" /><span className="min-w-0 flex-1 truncate text-sm font-semibold">{i + 1}. {p.name}</span><Button size="icon" variant="ghost" aria-label={`Move ${p.name} up`} title="Move up" disabled={i === 0} onClick={() => move(i, -1)}><ArrowUp className="h-4 w-4" /></Button><Button size="icon" variant="ghost" aria-label={`Move ${p.name} down`} title="Move down" disabled={i === chosen.length - 1} onClick={() => move(i, 1)}><ArrowDown className="h-4 w-4" /></Button><Button size="icon" variant="ghost" aria-label={`Remove ${p.name}`} onClick={() => update({ ids: config.ids.filter((id) => id !== p.id) })}><X className="h-4 w-4" /></Button></div><div className="space-y-1"><p className="text-[10px] font-bold uppercase text-muted-foreground">{RATING_SCALES[config.template].name}</p><div className="flex flex-wrap gap-1" role="group" aria-label={`${p.name} ${RATING_SCALES[config.template].name}`}>{(config.template === "panic" ? [...PANIC_CALLS] : [1, 2, 3, 4, 5]).map((r) => <Button key={String(r)} size="sm" variant={ratingOf(p) === r ? "secondary" : "outline"} className="h-7 px-2 text-[11px]" aria-pressed={ratingOf(p) === r} onClick={() => update({ ratings: { ...config.ratings, [p.id]: r as GraphicRating } })}>{ratingLabel(config.template, r as GraphicRating)}</Button>)}</div></div><div className="flex items-center justify-between"><span className="text-[10px] font-bold uppercase text-muted-foreground">Your take</span><Button size="sm" variant="ghost" className="h-7 px-2 text-[11px]" onClick={() => redraft(p)}><RefreshCw className="h-3 w-3" />Re-draft</Button></div><textarea aria-label={`${p.name} commentary`} maxLength={320} value={summaryOf(p)} onChange={(e) => update({ notes: { ...config.notes, [p.id]: e.target.value } })} className="min-h-20 w-full rounded-md border border-border bg-surface p-2 text-xs" /></div>)}</div>
    {config.template === "outlook" && chosen[0] && (() => { const tiles = outlookModel(chosen[0], intel, players, ageQ.data ?? null).horizons.flatMap((h) => h.tiles.map((t) => ({ ...t, h: h.title }))); return <div className="space-y-2"><p className="text-[10px] font-bold uppercase text-dynasty">Highlight up to 4 · {config.highlights.length}/4</p><div className="flex flex-wrap gap-1" role="group" aria-label="Outlook highlights">{tiles.map((t) => { const on = config.highlights.includes(t.key); return <Button key={t.key} size="sm" variant={on ? "secondary" : "outline"} aria-pressed={on} className={`h-auto whitespace-normal px-2 py-1 text-left text-[11px] ${on ? "border-dynasty" : ""}`} disabled={!on && config.highlights.length >= 4} onClick={() => update({ highlights: on ? config.highlights.filter((k) => k !== t.key) : [...config.highlights, t.key] })}><span className="text-muted-foreground">{t.h} ·</span> {t.label}</Button>; })}</div>{ageQ.isSuccess && ageQ.data.age === null && <p className="text-xs text-muted-foreground">No recorded age for this player, so the dynasty section is hidden.</p>}</div>; })()}
    {chosen.length < maxPlayers && <PlayerPicker players={players} excluded={config.ids} onPick={(p) => update({ ids: [...config.ids, p.id] })} />}
    <details className="rounded-md border border-border bg-surface px-3 py-2"><summary className="cursor-pointer text-sm font-semibold">Layout & extras</summary><div className="mt-3 space-y-3">
    <div className="space-y-1"><p className="text-[10px] font-bold uppercase text-muted-foreground">Look</p><div className="grid grid-cols-2 gap-1.5" role="group" aria-label="Graphic look">{GRAPHIC_LOOKS.map((l) => <Button key={l.key} size="sm" variant={config.look === l.key ? "secondary" : "outline"} aria-pressed={config.look === l.key} className={`h-auto flex-col items-start whitespace-normal px-2 py-1.5 text-left ${config.look === l.key ? "border-dynasty" : ""}`} onClick={() => update({ look: l.key })}><span className="text-xs font-semibold">{l.label}</span><span className="text-[10px] font-normal text-muted-foreground">{l.detail}</span></Button>)}</div></div>
    <div className="flex flex-wrap gap-2" role="group" aria-label="Graphic layout"><Button variant={config.layout === "editorial" ? "secondary" : "outline"} size="sm" onClick={() => update({ layout: "editorial" })}>Editorial</Button><Button variant={config.layout === "stack" ? "secondary" : "outline"} size="sm" onClick={() => update({ layout: "stack" })}>Equal rows</Button><Button variant={config.layout === "hero" ? "secondary" : "outline"} size="sm" onClick={() => update({ layout: "hero" })}>Lead spotlight</Button><Button variant={config.layout === "list" ? "secondary" : "outline"} size="sm" onClick={() => update({ layout: "list" })}>Ranked list</Button></div><DesignPicker value={config.layout} rows={chosen.length ? designRows(chosen, intel, config) : []} onPick={(layout) => update({ layout })} />
    <div className="space-y-2"><label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={config.safe} onChange={(e) => update({ safe: e.target.checked })} />Keep TikTok safe area</label><label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={config.qr} onChange={(e) => update({ qr: e.target.checked })} />App QR code</label></div>
    <p className="text-[11px] text-muted-foreground">Scoring, size, layout, safe area and QR are remembered for your next post.</p></div></details>

  </aside><section ref={previewRef} className="min-w-0"><div className="mb-3 flex flex-wrap items-center justify-between gap-2"><p className="flex items-center gap-2 text-xs font-bold uppercase text-lab"><Check className="h-4 w-4" />BB Sports · Social edition</p><span className="text-xs text-muted-foreground">{chosen.length}/{maxPlayers} players · {`1080 × ${FORMAT_HEIGHT[config.format]}`}</span></div>{chosen.length > 1 && config.template !== "outlook" && <div className="mb-3 space-y-1"><p className="text-[10px] font-bold uppercase text-muted-foreground">Carousel slides · Save all saves them in posting order</p><div className="flex gap-1.5 overflow-x-auto pb-1 [scrollbar-width:none]" role="tablist" aria-label="Carousel slides"><Button size="sm" role="tab" aria-selected={!slidePlayer} variant={!slidePlayer ? "secondary" : "outline"} className="shrink-0" onClick={() => setSlide("all")}>1 · All players</Button>{chosen.map((p, i) => <Button key={p.id} size="sm" role="tab" aria-selected={slide === p.id} variant={slide === p.id ? "secondary" : "outline"} className="shrink-0 gap-1.5" onClick={() => setSlide(p.id)}><PlayerPhoto player={p} className="h-5 w-5" />{i + 2} · {p.name.split(" ").slice(-1)[0]}</Button>)}</div></div>}<CreatorStage title={slidePlayer ? `${config.headline || info.title} · #${chosen.indexOf(slidePlayer) + 1}` : (config.headline || info.title)} kicker={gameMode ? `${gameLabel} · ${SCORING_PRESETS.find((p) => p.key === config.preset)?.label}` : `${info.category} · ${recap ? (isPartial ? `Week ${config.week} so far · PPR` : `Week ${config.week} recap · PPR`) : `Week ${q.data?.pool.week ?? "—"} · ${SCORING_PRESETS.find((p) => p.key === config.preset)?.label}`}`} caption={config.caption} controls={controls} revealKey={`${config.ids.join(",")}|${slide}`} verdict={reason?.summary ?? null} renderRef={renderRef} prepare={fitLayout} fitRef={fitRef} onShared={rememberShared} actions={<>{slideKeys.length > 0 && <Button variant="secondary" disabled={savingAll} onClick={() => void saveAllSlides()}><Images className="h-4 w-4" />{savingAll ? "Saving slides…" : `Save all ${slideKeys.length} slides`}</Button>}<Button disabled={!chosen.length || saving} onClick={() => void save()}><Save className="h-4 w-4" />{saving ? "Saving…" : postId ? "Save" : "Save to library"}</Button>{postId && <Button variant="ghost" disabled={!chosen.length || saving} onClick={() => void save(true)}>Save as copy</Button>}<Button variant="outline" disabled={!chosen.length} onClick={() => void copyCaption()}><Copy className="h-4 w-4" />Copy caption</Button></>} look={config.look} formatValue={config.format} onFormatChange={(format) => update({ format })} promotion={info.cta} qr={config.qr} social safe={config.safe} footer={gameMode ? "From the game box score · Two-point conversions not included" : recap ? (isPartial ? "Live stats · Week still in progress" : "Compared with our pre-game projection") : "BB Sports projections · Public scoring"}>
    {chosen.length ? <>{config.template === "outlook" && chosen[0] ? <OutlookGraphic player={chosen[0]} intel={intel} pool={players} age={ageQ.data ?? null} highlights={config.highlights} rating={ratingLabel("outlook", ratingOf(chosen[0]))} summary={summaryOf(chosen[0])} week={config.week} format={config.format} /> : <GraphicPlayers players={slidePlayer ? [slidePlayer] : chosen} rank={slidePlayer ? chosen.indexOf(slidePlayer) : undefined} spotlight={!!slidePlayer} intel={intel} config={resolvedConfig} onDetail={setDetail} />}{reason && <div className="social-comparison"><p className="text-[10px] font-bold uppercase text-lab">The deciding evidence</p>{reason.evidence.slice(0, 2).map((e, i) => <p key={i} className="mt-1 text-xs text-muted-foreground">{e.text}</p>)}</div>}</> : <div className="flex min-h-72 items-center justify-center border-y border-border"><div className="text-center"><Sparkles className="mx-auto h-8 w-8 text-dynasty" /><p className="mt-3 font-display text-3xl">Your players. Your take.</p><p className="mt-2 text-sm text-muted-foreground"><Button variant="outline" onClick={() => fillSlate()} disabled={!q.data}>Build the post</Button></p></div></div>}
    </CreatorStage><Button className="fixed bottom-[max(1rem,var(--safe-bottom))] right-4 z-40 xl:hidden" onClick={() => previewRef.current?.scrollIntoView({ behavior: "instant", block: "start" })}><Eye className="h-4 w-4" />Preview · {chosen.length}</Button><CreatorPlayerDetail players={players} player={players.find((p) => p.id === detail)} intel={intel} onClose={() => setDetail(null)} /></section></div>;
}