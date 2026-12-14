/**
 * Streamer console (Creator → Live desk). One screen to run a TikTok LIVE:
 * the program monitor (exactly what viewers see), scene switcher with
 * hotkeys, the viewer queue with repeats folded together, the call controls,
 * and every piece of data at hand (players, boards, scores, recent calls,
 * notes). The on-air frame goes to a pop-out window or a paired phone over
 * realtime (stream-sync.ts), or full screen on this device.
 */
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, ChevronLeft, Copy, Crown, ExternalLink, Eye, EyeOff, Keyboard, Maximize2, Minimize2, MonitorSmartphone, Plus, QrCode, Radio, RotateCcw, Search, Settings2, SkipForward, Smartphone, Monitor, X } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { getCreatorQueue, reviewCreatorQuestion, setStreamLive } from "@/lib/creator.functions";
import { getGuestLab } from "@/lib/guest-lab.functions";
import { getScoreboard } from "@/lib/sports-scores.functions";
import { modeLabel, type StreamSubmission } from "@/lib/creator";
import { SCORING_PRESETS, type LabPlayer } from "@/lib/lab";
import { explainStartSit } from "@/lib/start-sit-reasoning";
import { CARD_COPY, HOTKEYS, blankModel, elapsed, groupQueue, hotkeyFor, isPairingKey, nextUp, pairingKey, sessionStats, verdictText, waitLabel, type BlankStyle, type CardTone, type Format, type OnAirModel, type SceneModel } from "@/lib/stream-console";
import { statSheet, talkingPoints } from "@/components/creator/stat-sheet";
import { Button } from "@/components/ui/button";
import { OnAirFrame } from "./on-air";
import { BOARDS, boardScene, compareScene, lite, playerScene, questionScene, scoresScene, type BoardKey, type GameIn } from "./scene-builders";
import { useOnAirSender } from "./stream-sync";

type Sel =
  | { kind: "blank" } | { kind: "card"; tone: CardTone } | { kind: "question" }
  | { kind: "player" } | { kind: "compare" } | { kind: "board" } | { kind: "scores" };

interface Prefs { format: Format; safe: boolean; title: string; qr: boolean; showNext: boolean; showTicker: boolean; key: string; preset: string; notes: string; blank: BlankStyle; sport: string; board: BoardKey; showModel: boolean }
const PREFS_KEY = "bb-stream-console-v1";
const DEFAULT_PREFS: Prefs = { format: "portrait", safe: true, title: "Fantasy desk", qr: true, showNext: true, showTicker: true, key: "", preset: "ppr", notes: "", blank: "brand", sport: "nfl", board: "waivers", showModel: false };
function loadPrefs(): Prefs {
  try { const v = JSON.parse(localStorage.getItem(PREFS_KEY) ?? "{}") as Partial<Prefs>; const p = { ...DEFAULT_PREFS, ...v }; if (!isPairingKey(p.key)) p.key = pairingKey(); return p; } catch { return { ...DEFAULT_PREFS, key: pairingKey() }; }
}
const SCORE_SPORTS = [["nfl", "NFL"], ["ncaaf", "CFB"], ["nba", "NBA"], ["nhl", "NHL"], ["ncaam", "CBB"], ["mlb", "MLB"], ["soccer", "Soccer"]] as const;

export default function StreamConsole() {
  const client = useQueryClient();
  const [prefs, setPrefsState] = useState<Prefs>(DEFAULT_PREFS);
  const [ready, setReady] = useState(false);
  useEffect(() => { setPrefsState(loadPrefs()); setReady(true); }, []);
  const setPrefs = (patch: Partial<Prefs>) => setPrefsState((p) => { const n = { ...p, ...patch }; try { localStorage.setItem(PREFS_KEY, JSON.stringify(n)); } catch { /* private mode */ } return n; });

  const [sel, setSel] = useState<Sel>({ kind: "card", tone: "starting" });
  const [qId, setQId] = useState<string | null>(null);
  const [verdict, setVerdict] = useState<string | null>(null);
  const [revealed, setRevealed] = useState(false);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [playerId, setPlayerId] = useState<string | null>(null);
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [full, setFull] = useState(false);
  const [onAirHere, setOnAirHere] = useState(false);
  const [pairOpen, setPairOpen] = useState(false);
  const [keysOpen, setKeysOpen] = useState(false);
  const [tab, setTab] = useState<"players" | "boards" | "scores" | "calls" | "notes">("players");
  const [mobileTab, setMobileTab] = useState<"queue" | "call" | "data">("queue");
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => { const t = window.setInterval(() => setNow(Date.now()), 1000); return () => window.clearInterval(t); }, []);

  // Data
  const pending = useQuery({ queryKey: ["admin", "creator-queue", false], queryFn: () => getCreatorQueue({ data: { history: false } }), staleTime: 5_000, refetchInterval: 30_000 });
  const history = useQuery({ queryKey: ["admin", "creator-queue", true], queryFn: () => getCreatorQueue({ data: { history: true } }), staleTime: 15_000, refetchInterval: 60_000 });
  useEffect(() => {
    const ch = supabase.channel(`stream-console-${Math.random().toString(36).slice(2)}`).on("postgres_changes", { event: "*", schema: "public", table: "stream_submissions" }, () => void client.invalidateQueries({ queryKey: ["admin", "creator-queue"] })).subscribe();
    return () => { void supabase.removeChannel(ch); };
  }, [client]);
  const liveQ = useQuery({ queryKey: ["stream-live"], queryFn: async () => { const { data } = await supabase.from("site_settings").select("value").eq("key", "public_stream_live").maybeSingle(); return (data?.value ?? null) as { on?: boolean; since?: string | null; title?: string } | null; }, staleTime: 10_000 });
  const live = Boolean(liveQ.data?.on);
  const snap = useQuery({ queryKey: ["guest-lab", prefs.preset], queryFn: () => getGuestLab({ data: { preset: prefs.preset } }), staleTime: 60_000, enabled: ready });
  const players = useMemo(() => snap.data?.pool.players ?? [], [snap.data]);
  const intel = snap.data?.intel ?? null;
  const week = snap.data?.pool.week ?? 1;
  const scores = useQuery({ queryKey: ["stream-scores", prefs.sport], queryFn: () => getScoreboard({ data: { sport: prefs.sport } }), staleTime: 15_000, refetchInterval: sel.kind === "scores" || tab === "scores" ? 20_000 : false, enabled: ready });

  const groups = useMemo(() => groupQueue(pending.data ?? []), [pending.data]);
  const current = groups.find((g) => g.lead.id === qId) ?? groups[0] ?? null;
  const qPlayers = (ids: string[]) => ids.map((id) => players.find((p) => p.id === id)).filter((p): p is LabPlayer => Boolean(p));
  const sideA = current ? qPlayers(current.lead.side_a) : [], sideB = current ? qPlayers(current.lead.side_b) : [];
  useEffect(() => { setVerdict(null); setRevealed(false); setNote(""); }, [current?.lead.id]);
  const stats = sessionStats(history.data ?? [], pending.data ?? [], liveQ.data?.since ?? null, now);

  // The frame on air
  const scene: SceneModel = useMemo(() => {
    switch (sel.kind) {
      case "blank": return { kind: "blank", style: prefs.blank };
      case "card": return { kind: "card", tone: sel.tone, ...CARD_COPY[sel.tone] };
      case "question": return current ? questionScene(current, players, intel, prefs.showModel) : { kind: "card", tone: "starting", title: "Send your question", sub: "Start/sit, trades and lineups" };
      case "player": { const p = players.find((x) => x.id === playerId); return p ? playerScene(p, intel) : { kind: "blank", style: "brand" }; }
      case "compare": { const ps = compareIds.map((id) => players.find((x) => x.id === id)).filter((p): p is LabPlayer => Boolean(p)); return ps.length >= 2 ? compareScene(ps, intel) : { kind: "blank", style: "brand" }; }
      case "board": return boardScene(prefs.board, players, intel, week);
      case "scores": return scoresScene(`${SCORE_SPORTS.find((s) => s[0] === prefs.sport)?.[1] ?? "Live"} scores`, ((scores.data?.games ?? []) as unknown as GameIn[]));
    }
  }, [sel, prefs.blank, prefs.showModel, prefs.board, prefs.sport, current, players, intel, playerId, compareIds, week, scores.data]);
  const ticker = useMemo(() => (history.data ?? []).filter((h) => h.status === "answered" && h.verdict).slice(0, 8).map((h) => `${h.viewer_handle}: ${h.verdict}`), [history.data]);
  const seq = useRef(0);
  const model: OnAirModel = useMemo(() => ({
    ...blankModel(++seq.current), format: prefs.format, safe: prefs.safe, live, title: prefs.title || "Fantasy desk", scene, verdict, revealed,
    overlay: { qr: prefs.qr, nextUp: nextUp(groups, sel.kind === "question" ? current?.lead.id ?? null : null), waiting: groups.length, ticker, showTicker: prefs.showTicker, showNext: prefs.showNext },
  }), [prefs.format, prefs.safe, live, prefs.title, scene, verdict, revealed, prefs.qr, groups, sel.kind, current, ticker, prefs.showTicker, prefs.showNext]);
  useOnAirSender(ready ? prefs.key : null, model);

  // Actions
  async function goLive(on: boolean) {
    try { await setStreamLive({ data: { on, title: prefs.title } }); await client.invalidateQueries({ queryKey: ["stream-live"] }); toast.success(on ? "You're live — the Ask page shows it" : "Stream ended"); if (!on) setSel({ kind: "card", tone: "ending" }); } catch { toast.error("Couldn't change the live status."); }
  }
  function pick(side: "A" | "B") {
    if (!current || current.lead.mode === "lineup") return;
    const v = verdictText(current.lead.mode, (side === "A" ? sideA : sideB).map(lite));
    setVerdict(v); setRevealed(true);
  }
  async function finish(status: "answered" | "skipped") {
    if (!current || busy) return;
    if (status === "answered" && !verdict) { toast.error("Make the call first (← / → or a grade)."); return; }
    setBusy(true);
    try {
      await reviewCreatorQuestion({ data: { id: current.lead.id, status, verdict: status === "answered" ? verdict : null, note, alsoIds: current.all.slice(1).map((r) => r.id) } });
      const next = groups.find((g) => g.lead.id !== current.lead.id);
      setQId(next?.lead.id ?? null);
      await client.invalidateQueries({ queryKey: ["admin", "creator-queue"] });
      if (!next) setSel({ kind: "card", tone: "starting" });
    } catch { toast.error("Couldn't save. Try again."); } finally { setBusy(false); }
  }
  async function returnToQueue(r: StreamSubmission) {
    try { await reviewCreatorQuestion({ data: { id: r.id, status: "pending", verdict: null, note: r.creator_note } }); await client.invalidateQueries({ queryKey: ["admin", "creator-queue"] }); } catch { toast.error("Couldn't return it."); }
  }
  const showPlayer = (id: string) => { setPlayerId(id); setSel({ kind: "player" }); };
  const addCompare = (id: string) => setCompareIds((c) => (c.includes(id) ? c : [...c, id].slice(-4)));

  // Hotkeys (desktop)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).closest("input,textarea,select,[contenteditable]") || e.metaKey || e.ctrlKey || e.altKey) return;
      const a = hotkeyFor(e.key); if (!a) return;
      e.preventDefault();
      if (a === "blank") setSel({ kind: "blank" });
      else if (a === "starting" || a === "brb" || a === "ending") setSel({ kind: "card", tone: a });
      else if (a === "question" || a === "player" || a === "compare" || a === "board" || a === "scores") setSel({ kind: a });
      else if (a === "reveal") setRevealed((r) => !r);
      else if (a === "next") void finish("answered");
      else if (a === "skip") void finish("skipped");
      else if (a === "sideA") pick("A");
      else if (a === "sideB") pick("B");
    };
    window.addEventListener("keydown", onKey); return () => window.removeEventListener("keydown", onKey);
  });

  const outUrl = typeof window !== "undefined" ? `${window.location.origin}/stream/out?k=${prefs.key}` : "";
  const modelEvidence = current?.lead.mode === "start_sit" && sideA[0] && sideB[0] ? explainStartSit([sideA[0], sideB[0]], intel) : null;

  /* ------------------------------------------------------------ pieces */
  const header = <div className="sc-head">
    <button type="button" className={`sc-live ${live ? "is-on" : ""}`} onClick={() => void goLive(!live)}>
      <Radio className="h-4 w-4" />{live ? <>LIVE <span className="font-mono">{elapsed(liveQ.data?.since, now)}</span><em>End</em></> : "Go live"}
    </button>
    <input aria-label="Stream title" className="sc-title" value={prefs.title} maxLength={60} onChange={(e) => setPrefs({ title: e.target.value })} placeholder="Stream title" />
    <div className="sc-stats">
      <Stat n={stats.waiting} label="waiting" hot={stats.waiting > 0} /><Stat n={stats.answered} label="answered" />{stats.avgWaitMin !== null && <Stat n={`${stats.avgWaitMin}m`} label="avg wait" />}{stats.perHour !== null && <Stat n={stats.perHour} label="/ hour" />}
    </div>
    <div className="sc-head-tools">
      <div className="sc-seg" role="group" aria-label="Output size">
        <button type="button" aria-pressed={prefs.format === "portrait"} onClick={() => setPrefs({ format: "portrait" })}><Smartphone className="h-4 w-4" />Phone</button>
        <button type="button" aria-pressed={prefs.format === "landscape"} onClick={() => setPrefs({ format: "landscape" })}><Monitor className="h-4 w-4" />Desktop</button>
      </div>
      <IconBtn label={prefs.safe ? "TikTok overlay zones on" : "TikTok overlay zones off"} on={prefs.safe} onClick={() => setPrefs({ safe: !prefs.safe })}><MonitorSmartphone className="h-4 w-4" /></IconBtn>
      <IconBtn label="Pop out the on-air window" onClick={() => window.open(outUrl, "bb-on-air", "popup,width=540,height=960")}><ExternalLink className="h-4 w-4" /></IconBtn>
      <IconBtn label="Show on another device" onClick={() => setPairOpen(true)}><QrCode className="h-4 w-4" /></IconBtn>
      <IconBtn label="Hotkeys" onClick={() => setKeysOpen(true)}><Keyboard className="h-4 w-4" /></IconBtn>
      <IconBtn label={full ? "Exit full screen" : "Full-screen console"} onClick={() => setFull(!full)}>{full ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}</IconBtn>
    </div>
  </div>;

  const scenes: { sel: Sel; label: string; key: string; on: boolean }[] = [
    { sel: { kind: "blank" }, label: "Nothing", key: "0", on: sel.kind === "blank" },
    { sel: { kind: "card", tone: "starting" }, label: "Starting", key: "1", on: sel.kind === "card" && sel.tone === "starting" },
    { sel: { kind: "card", tone: "brb" }, label: "BRB", key: "2", on: sel.kind === "card" && sel.tone === "brb" },
    { sel: { kind: "card", tone: "ending" }, label: "Ending", key: "3", on: sel.kind === "card" && sel.tone === "ending" },
    { sel: { kind: "question" }, label: "Question", key: "Q", on: sel.kind === "question" },
    { sel: { kind: "player" }, label: "Player", key: "P", on: sel.kind === "player" },
    { sel: { kind: "compare" }, label: "Compare", key: "C", on: sel.kind === "compare" },
    { sel: { kind: "board" }, label: "Board", key: "B", on: sel.kind === "board" },
    { sel: { kind: "scores" }, label: "Scores", key: "S", on: sel.kind === "scores" },
  ];
  const switcher = <div className="sc-scenes">{scenes.map((s) => <button key={s.label} type="button" className={`sc-scene ${s.on ? "is-on" : ""}`} onClick={() => setSel(s.sel)}><b>{s.label}</b><kbd>{s.key}</kbd></button>)}</div>;
  const blankRow = sel.kind === "blank" && <div className="sc-chips">{(["brand", "green", "black", "clear"] as const).map((b) => <Chip key={b} on={prefs.blank === b} onClick={() => setPrefs({ blank: b })}>{b === "brand" ? "BB wall" : b === "green" ? "Green screen" : b === "black" ? "Black" : "Clear (overlay only)"}</Chip>)}</div>;
  const overlayRow = <div className="sc-chips"><Chip on={prefs.qr} onClick={() => setPrefs({ qr: !prefs.qr })}>Ask QR</Chip><Chip on={prefs.showNext} onClick={() => setPrefs({ showNext: !prefs.showNext })}>Next up</Chip><Chip on={prefs.showTicker} onClick={() => setPrefs({ showTicker: !prefs.showTicker })}>Recent calls ticker</Chip><Chip on={prefs.showModel} onClick={() => setPrefs({ showModel: !prefs.showModel })}>BB model on screen</Chip>
    <select aria-label="Scoring" className="sc-select" value={prefs.preset} onChange={(e) => setPrefs({ preset: e.target.value })}>{SCORING_PRESETS.map((p) => <option key={p.key} value={p.key}>{p.label}</option>)}</select></div>;

  const monitor = <div className={`sc-monitor ${prefs.format}`}>
    <div className="sc-monitor-tag"><span className={live ? "is-live" : ""}>{live ? "ON AIR" : "PROGRAM"}</span><em>{prefs.format === "portrait" ? "1080×1920" : "1920×1080"}</em><button type="button" onClick={() => setOnAirHere(true)}><Eye className="h-3.5 w-3.5" />On air here</button></div>
    <OnAirFrame model={model} className="sc-frame" />
  </div>;

  const queueList = <div className="sc-queue">
    <div className="sc-col-head"><b>Queue</b><span>{groups.length} waiting{(pending.data?.length ?? 0) > groups.length ? ` · ${(pending.data?.length ?? 0) - groups.length} repeats folded` : ""}</span></div>
    {pending.isPending && <p className="sc-empty">Loading…</p>}
    {!pending.isPending && groups.length === 0 && <div className="sc-empty"><Radio className="mx-auto h-7 w-7 text-dynasty" /><p className="mt-2 font-semibold">No questions yet</p><p className="mt-1 text-xs">Put the Ask QR on screen or say bbsports.app/ask.</p></div>}
    <ol>{groups.map((g, i) => <li key={g.key}><button type="button" className={`sc-q ${current?.lead.id === g.lead.id ? "is-on" : ""}`} onClick={() => { setQId(g.lead.id); setSel({ kind: "question" }); setMobileTab("call"); }}>
      <span className="sc-q-n">{i + 1}</span>
      <span className="min-w-0 flex-1"><span className="sc-q-handle">{g.lead.viewer_handle}{g.app && <Crown className="ml-1 inline h-3.5 w-3.5 text-dynasty" />}</span><span className="sc-q-what">{questionLine(g.lead, players)}</span></span>
      <span className="sc-q-meta"><span className={`sc-mode m-${g.lead.mode}`}>{g.lead.mode === "start_sit" ? "S/S" : g.lead.mode === "trade" ? "TRADE" : "LINEUP"}</span>{g.all.length > 1 && <b>×{g.all.length}</b>}<em>{waitLabel(g.lead.created_at, now)}</em></span>
    </button></li>)}</ol>
  </div>;

  const callPanel = current ? <div className="sc-call">
    <div className="sc-col-head"><b>{current.lead.viewer_handle}</b><span>#{current.lead.ticket} · {modeLabel(current.lead.mode)} · {SCORING_PRESETS.find((p) => p.key === current.lead.preset)?.label}{current.all.length > 1 ? ` · asked by ${current.all.length}` : ""}</span></div>
    {current.lead.note && <p className="sc-note">“{current.lead.note}”</p>}
    {current.lead.mode === "lineup" ? <div className="sc-grades">{["A+", "A", "B", "C", "D", "F"].map((g) => <button key={g} type="button" className={verdict === `LINEUP ${g}` ? "is-on" : ""} onClick={() => { setVerdict(verdictText("lineup", null, g)); setRevealed(true); }}>{g}</button>)}</div> : <div className="sc-sides">
      {[sideA, sideB].map((side, i) => { const v = verdictText(current.lead.mode, side.map(lite)); return <button key={i} type="button" className={`sc-side ${verdict && verdict === v ? "is-on" : ""}`} onClick={() => pick(i ? "B" : "A")}><kbd>{i ? "→" : "←"}</kbd><b>{side.map((p) => p.name).join(" + ") || "—"}</b><span>{side.map((p) => `${p.week.toFixed(1)} proj · ${p.ppg.toFixed(1)} avg`).join(" / ")}</span></button>; })}
    </div>}
    <div className="sc-actions">
      <Button size="sm" variant={revealed ? "secondary" : "outline"} disabled={!verdict} onClick={() => setRevealed(!revealed)}>{revealed ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}{revealed ? "Hide call" : "Reveal call"}<kbd className="sc-kbd">Space</kbd></Button>
      <Button size="sm" disabled={busy || !verdict} onClick={() => void finish("answered")}><Check className="h-4 w-4" />Save & next<kbd className="sc-kbd">Enter</kbd></Button>
      <Button size="sm" variant="outline" disabled={busy} onClick={() => void finish("skipped")}><SkipForward className="h-4 w-4" />Skip</Button>
    </div>
    <textarea aria-label="Your take (saved with the call; the viewer sees it on the Ask page)" className="sc-take" maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Your take — the viewer sees this with your call" />
    <div className="sc-private"><p className="sc-private-tag">For you · not on screen</p>
      {modelEvidence ? <><p className="text-sm">{modelEvidence.summary}</p>{modelEvidence.evidence.slice(0, 4).map((e, i) => <p key={i} className="mt-1 text-xs text-muted-foreground">• {e.text}</p>)}</> : null}
      {[...sideA, ...sideB].slice(0, 4).map((p) => <PlayerBrief key={p.id} p={p} intel={intel} players={players} onAir={() => showPlayer(p.id)} />)}
    </div>
  </div> : <div className="sc-empty">Pick a question from the queue.</div>;

  const data = <div className="sc-data">
    <div className="sc-tabs">{(["players", "boards", "scores", "calls", "notes"] as const).map((t) => <button key={t} type="button" aria-pressed={tab === t} onClick={() => setTab(t)}>{t[0]!.toUpperCase() + t.slice(1)}</button>)}</div>
    {tab === "players" && <PlayersTab players={players} intel={intel} loading={snap.isPending} selected={playerId} onSelect={setPlayerId} onAir={showPlayer} compareIds={compareIds} onCompare={addCompare} onCompareClear={() => setCompareIds([])} onCompareAir={() => setSel({ kind: "compare" })} />}
    {tab === "boards" && <div className="sc-pane">{BOARDS.map((b) => <button key={b.key} type="button" className={`sc-row ${prefs.board === b.key ? "is-on" : ""}`} onClick={() => setPrefs({ board: b.key })}><b>{b.label}</b></button>)}
      <BoardPreview k={prefs.board} players={players} intel={intel} week={week} />
      <Button className="mt-2 w-full" onClick={() => setSel({ kind: "board" })}><Radio className="h-4 w-4" />Put this board on air</Button></div>}
    {tab === "scores" && <div className="sc-pane"><div className="sc-chips">{SCORE_SPORTS.map(([k, l]) => <Chip key={k} on={prefs.sport === k} onClick={() => setPrefs({ sport: k })}>{l}</Chip>)}</div>
      {scores.isPending ? <p className="sc-empty">Loading…</p> : ((scores.data?.games ?? []) as unknown as GameIn[]).map((g) => <div key={g.externalId} className="sc-game"><span>{g.away.code} <b>{g.status === "pre" ? "" : g.away.score}</b></span><span>{g.home.code} <b>{g.status === "pre" ? "" : g.home.score}</b></span><em className={g.status === "in" ? "text-destructive" : ""}>{g.statusDetail}</em></div>)}
      <Button className="mt-2 w-full" onClick={() => setSel({ kind: "scores" })}><Radio className="h-4 w-4" />Scoreboard on air</Button></div>}
    {tab === "calls" && <div className="sc-pane">{(history.data ?? []).slice(0, 30).map((h) => <div key={h.id} className="sc-call-row"><div className="min-w-0 flex-1"><b>{h.viewer_handle}</b><span>{h.status === "answered" ? h.verdict : "Skipped"} · #{h.ticket}</span></div><button type="button" aria-label="Return to queue" title="Return to queue" onClick={() => void returnToQueue(h)}><RotateCcw className="h-4 w-4" /></button></div>)}{!history.data?.length && <p className="sc-empty">No calls yet.</p>}</div>}
    {tab === "notes" && <div className="sc-pane"><textarea aria-label="Stream notes" className="sc-notes" value={prefs.notes} onChange={(e) => setPrefs({ notes: e.target.value })} placeholder="Run of show, sponsor reads, topics to hit… (stays on this device)" /></div>}
  </div>;

  const body = <div className={`sc ${full ? "is-full" : ""}`}>
    {header}
    <div className="sc-grid">
      <aside className="sc-left hidden lg:flex">{queueList}</aside>
      <section className="sc-center">
        {monitor}
        {switcher}{blankRow}{overlayRow}
        <div className="hidden lg:block">{callPanel}</div>
        <div className="lg:hidden">
          <div className="sc-tabs">{(["queue", "call", "data"] as const).map((t) => <button key={t} type="button" aria-pressed={mobileTab === t} onClick={() => setMobileTab(t)}>{t === "queue" ? `Queue (${groups.length})` : t === "call" ? "The call" : "Data"}</button>)}</div>
          {mobileTab === "queue" ? queueList : mobileTab === "call" ? callPanel : data}
        </div>
      </section>
      <aside className="sc-right hidden lg:flex">{data}</aside>
    </div>
    {pairOpen && <Pair url={outUrl} onClose={() => setPairOpen(false)} onReset={() => setPrefs({ key: pairingKey() })} />}
    {keysOpen && <Modal title="Hotkeys" onClose={() => setKeysOpen(false)}><ul className="space-y-1.5 text-sm">{HOTKEYS.map((h) => <li key={h.key} className="flex justify-between gap-4"><span>{h.label}</span><kbd className="sc-kbd">{h.key === " " ? "Space" : h.key.replace("Arrow", "")}</kbd></li>)}</ul></Modal>}
    {onAirHere && createPortal(<OnAirHere model={model} onClose={() => setOnAirHere(false)} scenes={scenes} setSel={setSel} reveal={() => setRevealed((r) => !r)} next={() => void finish("answered")} pick={pick} canCall={Boolean(current && sel.kind === "question")} />, document.body)}
  </div>;
  return full ? createPortal(body, document.body) : body;
}

function questionLine(s: StreamSubmission, players: LabPlayer[]) {
  const n = (id: string) => { const p = players.find((x) => x.id === id); return p ? p.name.split(" ").slice(-1)[0] : "?"; };
  if (s.mode === "lineup") return `${s.side_a.length} starters`;
  return `${s.side_a.map(n).join(" + ")} ${s.mode === "trade" ? "⇄" : "vs"} ${s.side_b.map(n).join(" + ")}`;
}

function Stat({ n, label, hot }: { n: number | string; label: string; hot?: boolean }) { return <span className={`sc-stat ${hot ? "is-hot" : ""}`}><b>{n}</b>{label}</span>; }
function IconBtn({ label, onClick, on, children }: { label: string; onClick: () => void; on?: boolean; children: ReactNode }) { return <button type="button" className={`sc-icon ${on ? "is-on" : ""}`} aria-label={label} title={label} onClick={onClick}>{children}</button>; }
function Chip({ on, onClick, children }: { on: boolean; onClick: () => void; children: ReactNode }) { return <button type="button" className={`sc-chip ${on ? "is-on" : ""}`} aria-pressed={on} onClick={onClick}>{children}</button>; }
function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  return <div className="sc-modal" role="dialog" aria-modal="true" aria-label={title} onClick={onClose}><div onClick={(e) => e.stopPropagation()}><div className="mb-3 flex items-center justify-between"><b className="font-display text-2xl uppercase">{title}</b><button type="button" aria-label="Close" onClick={onClose}><X className="h-5 w-5" /></button></div>{children}</div></div>;
}

function Pair({ url, onClose, onReset }: { url: string; onClose: () => void; onReset: () => void }) {
  const [qr, setQr] = useState<string | null>(null);
  useEffect(() => { void import("qrcode").then((m) => m.default.toDataURL(url, { width: 360, margin: 1 })).then(setQr).catch(() => setQr(null)); }, [url]);
  return <Modal title="Show it on another device" onClose={onClose}>
    <p className="text-sm text-muted-foreground">Open this on the phone (or computer) you stream from. It shows only the on-air screen and follows this console. Phone: open it, then start your TikTok LIVE screen share.</p>
    {qr && <img decoding="async" src={qr} alt="Scan to open the on-air screen" className="mx-auto mt-4 h-56 w-56 rounded-md bg-white p-2" />}
    <div className="mt-4 flex gap-2"><input readOnly value={url} className="h-10 min-w-0 flex-1 rounded-md border border-border bg-surface px-2 font-mono text-xs" /><Button variant="outline" onClick={() => { void navigator.clipboard.writeText(url).then(() => toast.success("Link copied")); }}><Copy className="h-4 w-4" /></Button></div>
    <p className="mt-3 text-xs text-muted-foreground">Anyone with this link can watch your on-air screen (not control it). <button type="button" className="font-semibold text-dynasty" onClick={onReset}>Make a new link</button> to cut off old ones.</p>
  </Modal>;
}

/** Full-screen on-air on this device (stream your own phone screen). A faint corner handle opens quick controls. */
function OnAirHere({ model, onClose, scenes, setSel, reveal, next, pick, canCall }: { model: OnAirModel; onClose: () => void; scenes: { sel: Sel; label: string; on: boolean }[]; setSel: (s: Sel) => void; reveal: () => void; next: () => void; pick: (s: "A" | "B") => void; canCall: boolean }) {
  const [open, setOpen] = useState(false);
  useEffect(() => { const k = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); }; window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k); }, [onClose]);
  return <div className="sc-here" role="dialog" aria-modal="true" aria-label="On air">
    <OnAirFrame model={model} className="sc-here-frame" />
    <button type="button" className="sc-here-handle" aria-label="Quick controls" onClick={() => setOpen(!open)}><Settings2 className="h-5 w-5" /></button>
    {open && <div className="sc-here-sheet">
      <div className="sc-scenes is-compact">{scenes.map((s) => <button key={s.label} type="button" className={`sc-scene ${s.on ? "is-on" : ""}`} onClick={() => setSel(s.sel)}><b>{s.label}</b></button>)}</div>
      {canCall && <div className="mt-2 grid grid-cols-4 gap-1.5"><Button size="sm" variant="outline" onClick={() => pick("A")}>Side A</Button><Button size="sm" variant="outline" onClick={() => pick("B")}>Side B</Button><Button size="sm" variant="outline" onClick={reveal}>Reveal</Button><Button size="sm" onClick={next}>Next</Button></div>}
      <Button size="sm" variant="ghost" className="mt-2 w-full" onClick={onClose}><ChevronLeft className="h-4 w-4" />Back to the console</Button>
    </div>}
  </div>;
}

function PlayerBrief({ p, intel, players, onAir }: { p: LabPlayer; intel: Parameters<typeof talkingPoints>[1]; players: LabPlayer[]; onAir: () => void }) {
  const tp = useMemo(() => talkingPoints(p, intel, players), [p, intel, players]);
  return <div className="sc-brief">
    <div className="flex items-center gap-2"><b className="min-w-0 flex-1 truncate">{p.name}</b><span className="text-[11px] text-muted-foreground">{p.pos} · {p.team}{p.opp ? ` vs ${p.opp}` : ""}</span><button type="button" className="sc-mini" onClick={onAir}>On air</button></div>
    <p className="mt-1 font-mono text-xs">{p.week.toFixed(1)} proj · {p.ppg.toFixed(1)} avg · {p.floor.toFixed(1)}–{p.ceiling.toFixed(1)}{p.injury ? ` · ${p.injury}` : ""}</p>
    <ul className="mt-1 space-y-0.5">{tp.free.slice(0, 4).map((t, i) => <li key={i} className="text-xs">• {t}</li>)}</ul>
    {tp.pff.length > 0 && <><p className="mt-1 text-[10px] font-bold uppercase text-warning">PFF · say it, don't show it</p><ul className="space-y-0.5">{tp.pff.slice(0, 4).map((t, i) => <li key={i} className="text-xs">• {t}</li>)}</ul></>}
  </div>;
}

function PlayersTab({ players, intel, loading, selected, onSelect, onAir, compareIds, onCompare, onCompareClear, onCompareAir }: { players: LabPlayer[]; intel: Parameters<typeof talkingPoints>[1]; loading: boolean; selected: string | null; onSelect: (id: string) => void; onAir: (id: string) => void; compareIds: string[]; onCompare: (id: string) => void; onCompareClear: () => void; onCompareAir: () => void }) {
  const [q, setQ] = useState("");
  const list = useMemo(() => { const t = q.trim().toLowerCase(); return players.filter((p) => ["QB", "RB", "WR", "TE"].includes(p.pos) && (!t || p.name.toLowerCase().includes(t) || p.team.toLowerCase() === t)).sort((a, b) => b.value - a.value).slice(0, t ? 30 : 15); }, [q, players]);
  const p = players.find((x) => x.id === selected) ?? null;
  const sheet = p ? statSheet(p, intel) : null;
  const facts = sheet?.sections.find((s) => s.kind === "facts");
  return <div className="sc-pane">
    <div className="relative"><Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" /><input aria-label="Find a player" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Find a player or team (MIN)" className="h-9 w-full rounded-md border border-border bg-surface pl-8 pr-2 text-sm" /></div>
    {compareIds.length > 0 && <div className="mt-2 flex flex-wrap items-center gap-1.5 text-xs"><span className="text-muted-foreground">Compare:</span>{compareIds.map((id) => <span key={id} className="sc-chip is-on">{players.find((x) => x.id === id)?.name.split(" ").slice(-1)[0]}</span>)}<button type="button" className="sc-mini" disabled={compareIds.length < 2} onClick={onCompareAir}>On air</button><button type="button" className="text-muted-foreground" onClick={onCompareClear}>Clear</button></div>}
    {loading && <p className="sc-empty">Loading players…</p>}
    <div className="mt-2 max-h-56 overflow-y-auto">{list.map((x) => <button key={x.id} type="button" className={`sc-row ${selected === x.id ? "is-on" : ""}`} onClick={() => onSelect(x.id)}><b>{x.name}</b><span>{x.pos} · {x.team} · {x.week.toFixed(1)}</span></button>)}</div>
    {p && <div className="sc-brief mt-2">
      <div className="flex items-center gap-2"><b className="min-w-0 flex-1 truncate text-base">{p.name}</b><button type="button" className="sc-mini" onClick={() => onAir(p.id)}>On air</button><button type="button" className="sc-mini" onClick={() => onCompare(p.id)}><Plus className="inline h-3 w-3" />Compare</button></div>
      <p className="mt-1 font-mono text-xs">{sheet?.headline.value} {sheet?.headline.unit} · {p.week.toFixed(1)} proj · {p.ppg.toFixed(1)} avg</p>
      {facts?.kind === "facts" && <div className="mt-2 grid grid-cols-2 gap-1">{facts.facts.map((f) => <div key={f.label} className="rounded bg-surface px-2 py-1"><b className="block font-mono text-sm">{f.value}</b><span className="text-[10px] text-muted-foreground">{f.label}</span></div>)}</div>}
      <PlayerBrief p={p} intel={intel} players={players} onAir={() => onAir(p.id)} />
    </div>}
  </div>;
}

function BoardPreview({ k, players, intel, week }: { k: BoardKey; players: LabPlayer[]; intel: Parameters<typeof boardScene>[2]; week: number }) {
  const b = useMemo(() => (players.length ? boardScene(k, players, intel, week) : null), [k, players, intel, week]);
  if (!b) return null;
  return <ol className="mt-2 space-y-1">{b.rows.map((r, i) => <li key={r.player.id} className="flex items-center gap-2 text-sm"><span className="w-4 text-right font-mono text-xs text-muted-foreground">{i + 1}</span><b className="min-w-0 flex-1 truncate">{r.player.name}</b><span className="font-mono text-xs">{r.value} {r.unit}</span></li>)}{!b.rows.length && <li className="sc-empty">Nothing qualifies right now.</li>}</ol>;
}

