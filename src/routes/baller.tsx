import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { rememberHere } from "@/lib/growth";
import { useKeyboardFrame } from "@/lib/keyboard-frame";
import { createFileRoute, Link, useRouter } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ArrowLeft, ArrowUp, ArrowUpRight, AtSign, Check, ChevronDown, Clock, History, Pin, PinOff, ThumbsDown, ThumbsUp, X } from "lucide-react";
import { toast } from "sonner";

import { APP_NAME } from "@/lib/app-config";
import { useAuth } from "@/lib/auth";
import { smartBack } from "@/lib/nav-history";
import { greeting } from "@/lib/my-day";
import type { BallerMode, UsageLeft } from "@/lib/baller";
import {
  askBaller, ballerHomeQuery, ballerStatusQuery, getBallerChat, pinBallerChat, rateBallerMessage, runBallerAction, searchBallerPlayers, type BallerMessage,
} from "@/lib/baller.functions";
import { BallerOrb, type OrbMood } from "@/components/baller/orb";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/baller")({
  // go=1 sends q straight away (the Lab's ask bar and Find use it); without it q only fills the box.
  validateSearch: (s: { league?: string; q?: string; chat?: string; go?: string }): { league?: string | undefined; q?: string | undefined; chat?: string | undefined; go?: "1" | undefined } => ({
    league: typeof s.league === "string" && /^[0-9a-f-]{36}$/i.test(s.league) ? s.league : undefined,
    q: typeof s.q === "string" ? s.q.slice(0, 300) : undefined,
    chat: typeof s.chat === "string" && /^[0-9a-f-]{36}$/i.test(s.chat) ? s.chat : undefined,
    go: s.go === "1" || (s.go as unknown) === 1 ? "1" : undefined,
  }),
  head: () => ({
    meta: [
      { title: `Ask the Big Baller | ${APP_NAME}` },
      { name: "description", content: "Your fantasy helper: start/sit calls, waiver adds and matchup plans built from your own league's numbers." },
    ],
  }),
  component: BallerPage,
});

const STEPS = ["Checking your roster", "Looking at this week's matchup", "Reading the injury report", "Running your league's scoring", "Putting it together"];

function BallerPage() {
  const router = useRouter();
  const { user } = useAuth();
  const search = Route.useSearch();
  const back = () => smartBack(router, () => void router.navigate({ to: "/" }));
  const status = useQuery(ballerStatusQuery);
  if (status.isPending) return <Shell onBack={back} mood="idle" sub="Your fantasy helper"><div className="flex-1" /></Shell>;
  if (status.data?.on !== true) {
    return (
      <Shell onBack={back} mood="resting" sub="Your fantasy helper">
        <div className="flex flex-1 flex-col items-center justify-center gap-4 p-6 text-center">
          <BallerOrb size={96} mood="resting" />
          <p className="text-sm text-muted-foreground">The Big Baller isn't available right now.</p>
        </div>
      </Shell>
    );
  }
  if (!user) {
    return (
      <Shell onBack={back} mood="idle" sub="Your fantasy helper">
        <div className="flex flex-1 flex-col items-center justify-center gap-4 p-6 text-center">
          <BallerOrb size={96} />
          <p className="text-sm text-muted-foreground"><Link to="/login" onClick={rememberHere} className="font-semibold text-primary">Sign in</Link> to ask the Big Baller about your teams.</p>
        </div>
      </Shell>
    );
  }
  return <Baller key={search.chat ?? "new"} search={search} onBack={back} />;
}

function Shell({ children, onBack, mood, sub, right }: { children: ReactNode; onBack: () => void; mood: OrbMood; sub: string; right?: ReactNode }) {
  // Fill exactly the space above the keyboard (see useKeyboardFrame): the header can never
  // slide under the status bar and there is never a gap between the ask box and the keyboard.
  const frame = useKeyboardFrame();
  return (
    <div className="baller-stage fixed inset-x-0 top-0 flex flex-col overflow-hidden" style={frame ? { top: frame.top, height: frame.height } : { height: "100dvh" }}>
      <header className="baller-head z-10 flex shrink-0 items-center gap-2.5 px-3 pb-2.5 pt-[calc(var(--safe-top)+0.5rem)]">
        <button type="button" onClick={onBack} aria-label="Back" className="-ml-1 flex h-11 w-11 items-center justify-center rounded-full text-muted-foreground active:bg-surface-2">
          <ArrowLeft className="h-5 w-5" />
        </button>
        <BallerOrb size={32} mood={mood} />
        <div className="min-w-0 flex-1">
          <p className="baller-title font-display text-[23px] leading-none tracking-wide">Big Baller</p>
          <p className={cn("mt-0.5 truncate text-[11.5px]", mood === "thinking" ? "baller-accent" : "text-muted-foreground")}>{sub}</p>
        </div>
        {right}
      </header>
      {children}
    </div>
  );
}

function Baller({ search, onBack }: { search: { league?: string | undefined; q?: string | undefined; chat?: string | undefined; go?: "1" | undefined }; onBack: () => void }) {
  const qc = useQueryClient();
  const { profile } = useAuth();
  const firstName = profile?.display_name?.trim().split(" ")[0] ?? "";
  const [leagueId, setLeagueId] = useState<string | null>(search.league ?? null);
  // Auto: he works out the league from each question. Picking a league by hand turns it off.
  const [auto, setAuto] = useState(true);
  const [answeredFor, setAnsweredFor] = useState<Record<string, string>>({});
  const home = useQuery(ballerHomeQuery(leagueId));
  const d = home.data && home.data.ready ? home.data : null;
  const activeLeague = leagueId ?? d?.leagueId ?? null;
  const [chatId, setChatId] = useState<string | null>(search.chat ?? null);
  const [messages, setMessages] = useState<BallerMessage[]>([]);
  const [pending, setPending] = useState<{ question: string; mode: BallerMode } | null>(null);
  const [draft, setDraft] = useState(search.q ?? "");
  const [mode, setMode] = useState<BallerMode>("quick");
  const [usage, setUsage] = useState<UsageLeft | null>(null);
  const [talkingId, setTalkingId] = useState<string | null>(null);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [tags, setTags] = useState<Array<{ id: string; name: string }>>([]);
  const scroller = useRef<HTMLDivElement>(null);
  const keyboard = useKeyboardFrame();
  const keyboardOpen = Boolean(keyboard?.open);
  // Keyboard up = less room: keep the newest message in view instead of hiding it behind the ask box.
  useEffect(() => {
    if (!keyboardOpen) return;
    const el = scroller.current;
    if (el) el.scrollTo({ top: el.scrollHeight });
  }, [keyboardOpen]);
  const inputRef = useRef<HTMLInputElement>(null);
  // Text after the last "@", unless it's a player already tagged.
  const rawTag = /(?:^|\s)@([^@\n]{2,30})$/u.exec(draft)?.[1] ?? "";
  const tagQuery = rawTag && !tags.some((t) => rawTag.startsWith(t.name)) ? rawTag.trim() : "";
  const [tagTerm, setTagTerm] = useState("");
  useEffect(() => {
    const t = setTimeout(() => setTagTerm(tagQuery), 220);
    return () => clearTimeout(t);
  }, [tagQuery]);
  const findPlayers = useServerFn(searchBallerPlayers);

  const loadChat = useServerFn(getBallerChat);
  const ask = useServerFn(askBaller);
  useEffect(() => {
    if (!search.chat) return;
    void loadChat({ data: { chatId: search.chat } }).then((r) => {
      setMessages(r.messages);
      if (r.chat.leagueId) setLeagueId(r.chat.leagueId);
    }).catch(() => toast.error("Couldn't open that chat."));
  }, [search.chat, loadChat]);
  useEffect(() => { if (d?.usage) setUsage(d.usage); }, [d?.usage]);
  useEffect(() => { scroller.current?.scrollTo({ top: scroller.current.scrollHeight, behavior: "smooth" }); }, [messages.length, pending]);
  useEffect(() => {
    if (!talkingId) return;
    const t = setTimeout(() => setTalkingId(null), 1800);
    return () => clearTimeout(t);
  }, [talkingId]);

  const left = usage ?? d?.usage ?? null;
  const quickOut = left?.quick === 0;
  const deepOut = left?.deep === 0;
  const effectiveMode: BallerMode = mode === "quick" && quickOut && !deepOut ? "deep" : mode;
  const outForDay = quickOut && deepOut;
  const off = d ? !d.enabled || d.resting : false;
  const tagSearch = useQuery({
    queryKey: ["baller", "tag", activeLeague, tagTerm],
    queryFn: () => findPlayers({ data: { leagueId: activeLeague!, q: tagTerm } }),
    enabled: Boolean(activeLeague) && tagTerm.length >= 2,
    staleTime: 60_000,
  });
  const pickTag = (p: { id: string; name: string }) => {
    setDraft((cur) => cur.replace(/@([^@\n]{2,30})$/u, `@${p.name} `));
    setTags((cur) => (cur.some((t) => t.id === p.id) ? cur : [...cur, { id: p.id, name: p.name }].slice(0, 4)));
    setTagTerm("");
    inputRef.current?.focus();
  };

  const send = useMutation({
    mutationFn: (v: { question: string; mode: BallerMode; tagged: string[] }) => ask({ data: { leagueId: activeLeague!, chatId, question: v.question, mode: v.mode, tagged: v.tagged, auto } }),
    onMutate: (v) => { setPending({ question: v.question, mode: v.mode }); setDraft(""); setTags([]); },
    onSuccess: (r, v) => {
      // Never fail silently: no answer in the reply means something broke after the model call.
      if (!r.messages.some((x) => x.role === "assistant")) {
        toast.error("Big Baller answered but it didn't come through. Try again.");
        setDraft(v.question);
        return;
      }
      setChatId(r.chatId);
      setMessages((m) => [...m, ...r.messages]);
      // Say which team the answer is about, and stay on that league for follow-ups.
      const label = r.league.team ? `${r.league.team} · ${r.league.name}` : r.league.name;
      setAnsweredFor((cur) => ({ ...cur, ...Object.fromEntries(r.messages.filter((x) => x.role === "assistant").map((x) => [x.id, label])) }));
      if (r.league.id !== activeLeague) setLeagueId(r.league.id);
      setUsage(r.usage);
      const a = r.messages.find((x) => x.role === "assistant");
      if (a) setTalkingId(a.id);
      void qc.invalidateQueries({ queryKey: ["baller", "home"] });
    },
    onError: (e, v) => { toast.error(e instanceof Error ? e.message : "Big Baller couldn't answer that."); setDraft(v.question); },
    onSettled: () => setPending(null),
  });
  const submit = (question: string, m: BallerMode = effectiveMode) => {
    const q = question.trim();
    if (q.length < 2 || !activeLeague || send.isPending) return;
    const tagged = tags.filter((t) => q.includes(`@${t.name}`)).map((t) => t.id);
    send.mutate({ question: q, mode: m, tagged });
  };

  // Arrived with go=1 (Lab ask bar / Find): send the question once, as soon as the screen is ready.
  const autoSent = useRef(false);
  useEffect(() => {
    if (autoSent.current || search.go !== "1" || !search.q || !activeLeague || !d || outForDay) return;
    autoSent.current = true;
    setDraft("");
    submit(search.q);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search.go, search.q, activeLeague, d, outForDay]);

  const mood: OrbMood = off || outForDay ? "resting" : pending ? "thinking" : talkingId ? "talking" : "idle";
  const sub = pending ? (pending.mode === "deep" ? "Working on a deep breakdown…" : "Thinking…") : d ? `${d.leagues.length === 1 ? "Knows your league" : `Knows your ${d.leagues.length} leagues`}${d.week ? ` · Week ${d.week}` : ""}` : "Your fantasy helper";
  const empty = messages.length === 0 && !pending;

  return (
    <Shell
      onBack={onBack}
      mood={mood}
      sub={sub}
      right={<button type="button" onClick={() => setHistoryOpen(true)} aria-label="Past chats" className="flex h-11 w-11 items-center justify-center rounded-full text-muted-foreground active:bg-surface-2"><History className="h-5 w-5" /></button>}
    >
      {d && d.leagues.length > 1 ? (
        <div className="shrink-0 px-3 pt-2.5">
          <label className="relative flex min-h-9 items-center gap-2 rounded-full border border-border bg-surface/70 px-3 text-[12px] font-semibold text-muted-foreground">
            <span className={cn("h-1.5 w-1.5 shrink-0 rounded-full", auto ? "bg-warning" : "bg-muted-foreground")} />
            <span className="sr-only">League</span>
            <select
              value={auto ? "auto" : activeLeague ?? ""}
              onChange={(e) => {
                if (e.target.value === "auto") { setAuto(true); return; }
                setAuto(false); setLeagueId(e.target.value); setChatId(null); setMessages([]);
              }}
              className="min-w-0 flex-1 appearance-none bg-transparent py-1.5 pr-6 text-foreground outline-none"
            >
              <option value="auto">Any league: I'll work out which one you mean</option>
              {d.leagues.map((l) => <option key={l.id} value={l.id}>Only {l.team ? `${l.team} · ${l.name}` : l.name}</option>)}
            </select>
            <ChevronDown className="pointer-events-none absolute right-3 h-3.5 w-3.5" />
          </label>
        </div>
      ) : null}

      <div ref={scroller} className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3.5 pb-4 pt-3">
        {home.isLoading && !d ? (
          <div className="flex h-full flex-col items-center justify-center gap-3"><BallerOrb size={72} mood="thinking" /><p className="text-[13px] text-muted-foreground">Getting your teams…</p></div>
        ) : home.data && !home.data.ready ? (
          <Centered mood="resting" title="Almost ready" body="Big Baller is getting set up. Check back soon." />
        ) : d && d.leagues.length === 0 ? (
          <Centered mood="idle" title="Join a league first" body="Big Baller works from your own team. Join or create a league and he'll know your roster." link={{ to: "/", label: "Go to leagues" }} />
        ) : d && !d.enabled ? (
          <Centered mood="resting" title="Big Baller is off right now" body="The Lab's Start/Sit, Trade Calculator and waiver boards all still work." link={{ to: "/lab", label: "Open the Lab" }} />
        ) : d && d.resting ? (
          <Centered mood="resting" title="Big Baller's resting until the 1st" body="The Lab's Start/Sit, Trade Calculator and waiver boards all still work." link={{ to: "/lab", label: "Open the Lab" }} />
        ) : empty && d ? (
          <div className={cn("flex flex-col items-center", keyboardOpen ? "gap-3 pt-1" : "gap-6 pt-8")}>
            {/* Keyboard up: the hero shrinks so the prompts and the ask bar all stay on screen. */}
            <BallerOrb size={keyboardOpen ? 56 : 120} mood={mood} rays={!keyboardOpen} />
            <div className="space-y-2 text-center">
              <h1 className={cn("font-display leading-[1.02] tracking-wide", keyboardOpen ? "text-[24px]" : "text-[36px]")}>{greeting(new Date().getHours())}{firstName ? <>, <span className="baller-title">{firstName}</span></> : ""}.</h1>
              {keyboardOpen ? null : <p className="mx-auto max-w-[19rem] text-[14px] leading-relaxed text-muted-foreground">{d.line}</p>}
            </div>
            <div className="flex w-full flex-col gap-2">
              <p className="baller-kicker px-1">Try asking</p>
              {d.suggestions.slice(0, keyboardOpen ? 2 : undefined).map((s) => (
                <button key={s.text} type="button" disabled={outForDay} onClick={() => submit(s.text)} className="baller-prompt flex min-h-[3.25rem] items-center gap-3 rounded-2xl px-3 text-left text-[14px] font-semibold disabled:opacity-50">
                  <span className="baller-prompt-mark flex h-8 w-8 shrink-0 items-center justify-center rounded-full"><ArrowUpRight className="h-4 w-4" /></span>
                  <span className="min-w-0 flex-1 leading-snug">{s.text}</span>
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            {messages.map((m) => m.role === "user"
              ? <UserBubble key={m.id} text={m.body} />
              : <AnswerCard key={m.id} m={m} league={d && d.leagues.length > 1 ? answeredFor[m.id] ?? null : null} fresh={m.id === talkingId} deepLeft={left?.deep ?? null} onDeeper={() => {
                  const q = [...messages].reverse().find((x) => x.role === "user" && x.createdAt <= m.createdAt)?.body;
                  if (q) submit(q, "deep");
                }} onFollowup={(q) => submit(q)} onActionDone={(id, status) => setMessages((list) => list.map((x) => (x.id === id ? { ...x, actionStatus: status } : x)))} />)}
            {pending ? (
              <>
                <UserBubble text={pending.question} />
                <Thinking deep={pending.mode === "deep"} />
              </>
            ) : null}
          </div>
        )}
      </div>

      {d && d.enabled && !d.resting && d.leagues.length > 0 ? (
        <footer className={cn("baller-dock shrink-0 space-y-2 px-3 pt-3", keyboard?.open ? "pb-2" : "pb-[max(0.75rem,var(--safe-bottom))]")}>
          {outForDay ? (
            <div className="flex items-center gap-3 rounded-2xl border border-border bg-surface p-3">
              <BallerOrb size={44} mood="resting" />
              <div className="min-w-0 flex-1"><p className="text-[14px] font-bold">That's your questions for today.</p><p className="text-[12px] text-muted-foreground">I'm back at midnight. Your past answers are in your chats.</p></div>
            </div>
          ) : (
            <>
              {left?.low ? (
                <p className="baller-soft flex items-center gap-2 rounded-xl border border-border px-3 py-2 text-[12px]">
                  <Clock className="baller-accent h-3.5 w-3.5" />
                  <span className="flex-1"><b>{left.quick}</b> quick and <b>{left.deep}</b> deep left today</span>
                  <span className="text-muted-foreground">Resets at midnight</span>
                </p>
              ) : null}
              {tagTerm.length >= 2 && tagQuery ? (
                <div className="max-h-56 overflow-y-auto rounded-xl border border-border bg-surface" role="listbox" aria-label="Players">
                  {tagSearch.isLoading ? <p className="px-3 py-2.5 text-[12px] text-muted-foreground">Searching…</p> : null}
                  {tagSearch.data?.players.length === 0 ? <p className="px-3 py-2.5 text-[12px] text-muted-foreground">No players match "{tagTerm}".</p> : null}
                  {tagSearch.data?.players.map((p) => (
                    <button key={p.id} type="button" role="option" aria-selected="false" onClick={() => pickTag(p)} className="flex min-h-11 w-full items-center gap-2.5 border-b border-border/60 px-3 text-left last:border-0 active:bg-surface-2">
                      <span className="flex h-7 w-9 shrink-0 items-center justify-center rounded-md bg-surface-2 text-[10px] font-bold text-muted-foreground">{p.pos}</span>
                      <span className="min-w-0 flex-1"><span className="block truncate text-[14px] font-semibold">{p.name}</span><span className="block truncate text-[11px] text-muted-foreground">{p.team} · {p.owner}</span></span>
                    </button>
                  ))}
                </div>
              ) : null}
              {tags.length ? (
                <div className="flex flex-wrap gap-1.5">
                  {tags.map((t) => (
                    <span key={t.id} className="baller-soft baller-outline inline-flex min-h-7 items-center gap-1 rounded-full border pl-2.5 pr-1 text-[12px] font-semibold">
                      @{t.name}
                      <button type="button" aria-label={`Remove ${t.name}`} onClick={() => { setTags((cur) => cur.filter((x) => x.id !== t.id)); setDraft((cur) => cur.replace(`@${t.name}`, t.name)); }} className="flex h-6 w-6 items-center justify-center rounded-full"><X className="h-3 w-3" /></button>
                    </span>
                  ))}
                </div>
              ) : null}
              {/* One ask bar: the field on top, answer type and the two buttons underneath, all in one rounded panel. */}
              <form className="baller-field p-1.5" onSubmit={(e) => { e.preventDefault(); submit(draft); }}>
                <label htmlFor="baller-ask" className="sr-only">Ask the Big Baller</label>
                <input
                  ref={inputRef}
                  id="baller-ask"
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  maxLength={500}
                  placeholder={messages.length ? "Ask a follow-up…" : "Ask anything about your team…"}
                  className="h-11 w-full bg-transparent px-3 text-[16px] outline-none placeholder:text-muted-foreground/70"
                  enterKeyHint="send"
                  autoComplete="off"
                />
                <div className="flex items-center gap-1.5">
                  <div className="baller-seg" role="group" aria-label="Answer type">
                    {(["quick", "deep"] as const).map((k) => (
                      <button key={k} type="button" disabled={k === "quick" ? quickOut : deepOut} aria-pressed={effectiveMode === k} onClick={() => setMode(k)}>
                        {k === "quick" ? "Quick" : "Deep"}{left ? <span className="ml-1 font-medium opacity-70">{k === "quick" ? left.quick : left.deep}</span> : null}
                      </button>
                    ))}
                  </div>
                  <span className="flex-1" />
                  <button type="button" aria-label="Tag a player" onClick={() => { setDraft((cur) => (cur && !cur.endsWith(" ") ? `${cur} @` : `${cur}@`)); inputRef.current?.focus(); }} className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-muted-foreground active:bg-surface-2">
                    <AtSign className="h-[18px] w-[18px]" />
                  </button>
                  <button type="submit" aria-label="Send" disabled={send.isPending || draft.trim().length < 2} className="baller-gold-btn flex h-10 w-10 shrink-0 items-center justify-center rounded-full">
                    <ArrowUp className="h-5 w-5" />
                  </button>
                </div>
              </form>
            </>
          )}
        </footer>
      ) : null}

      <ChatsSheet open={historyOpen} onOpenChange={setHistoryOpen} chats={d?.chats ?? []} current={chatId} />
    </Shell>
  );
}

function Centered({ mood, title, body, link }: { mood: OrbMood; title: string; body: string; link?: { to: string; label: string } }) {
  return (
    <div className="flex h-full flex-col items-center justify-center gap-3 px-6 text-center">
      <BallerOrb size={80} mood={mood} />
      <p className="font-display text-[26px] tracking-wide">{title}</p>
      <p className="max-w-xs text-[13px] leading-relaxed text-muted-foreground">{body}</p>
      {link ? <Link to={link.to as never} className="flex min-h-11 items-center rounded-xl border border-border px-4 text-[14px] font-semibold">{link.label}</Link> : null}
    </div>
  );
}

function UserBubble({ text }: { text: string }) {
  return <p className="ml-auto max-w-[80%] baller-user rounded-[20px_20px_6px_20px] px-4 py-2.5 text-[15px] leading-snug">{text}</p>;
}

function Thinking({ deep }: { deep: boolean }) {
  const [i, setI] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setI((n) => Math.min(n + 1, STEPS.length - 1)), deep ? 2200 : 1100);
    return () => clearInterval(t);
  }, [deep]);
  return (
    <div className="baller-card flex items-center gap-4 rounded-[22px] border p-4" role="status" aria-live="polite">
      <BallerOrb size={52} mood="thinking" />
      <ol className="flex-1 space-y-1 text-[13px]">
        {STEPS.map((s, n) => (
          <li key={s} className={cn("flex items-center gap-2", n < i ? "text-muted-foreground" : n === i ? "font-semibold" : "text-muted-foreground/50")}>
            {n < i ? <Check className="h-3.5 w-3.5 text-success" /> : <span className={cn("mx-[3px] h-2 w-2 rounded-full", n === i ? "bg-warning" : "border border-muted-foreground/50")} />}
            {s}
          </li>
        ))}
      </ol>
    </div>
  );
}

const CONF: Record<string, { label: string; bars: number }> = {
  lean: { label: "Lean", bars: 1 },
  solid: { label: "Solid", bars: 2 },
  strong: { label: "Strong", bars: 3 },
};

function AnswerCard({ m, league, fresh, deepLeft, onDeeper, onFollowup, onActionDone }: {
  m: BallerMessage; league: string | null; fresh: boolean; deepLeft: number | null; onDeeper: () => void; onFollowup: (q: string) => void;
  onActionDone: (id: string, status: BallerMessage["actionStatus"]) => void;
}) {
  const a = m.answer;
  const [rating, setRating] = useState(m.rating);
  const rate = useServerFn(rateBallerMessage);
  const act = useServerFn(runBallerAction);
  const action = useMutation({
    mutationFn: (decision: "do" | "dismiss") => act({ data: { messageId: m.id, decision } }),
    onSuccess: (r) => {
      onActionDone(m.id, r.status);
      if (r.status === "done") toast.success(r.label);
    },
    onError: (e) => { onActionDone(m.id, "failed"); toast.error(e instanceof Error ? e.message : "Couldn't change your lineup."); },
  });
  if (!a) return <p className="rounded-2xl border border-border bg-surface p-3.5 text-[14px]">{m.body}</p>;
  const conf = a.confidence ? CONF[a.confidence] : null;
  const anim = fresh ? "animate-in fade-in slide-in-from-bottom-1 duration-500" : "";
  const topProj = Math.max(1, ...(a.players ?? []).map((p) => p.proj));
  return (
    <div className="space-y-2">
      <article className={cn("baller-card space-y-3.5 rounded-[22px] border p-4", anim)}>
        <div className="flex items-center gap-3">
          <p className="baller-kicker min-w-0 flex-1">{m.mode === "deep" ? "Deep breakdown" : "The call"}</p>
          {conf ? (
            <span className="flex shrink-0 items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-muted-foreground" aria-label={`Confidence: ${conf.label}`}>
              <span className="baller-meter" aria-hidden="true">{[1, 2, 3].map((n) => <i key={n} className={n <= conf.bars ? "on" : ""} />)}</span>
              {conf.label}
            </span>
          ) : null}
        </div>
        {league ? <p className="-mt-1.5 truncate text-[12px] text-muted-foreground">For {league}</p> : null}
        {a.verdict ? <h2 className="font-display text-[38px] leading-[0.95] tracking-wide">{a.verdict}</h2> : null}
        {a.reasons.length ? (
          <ol className="space-y-2 text-[14px] leading-snug text-foreground/90">
            {a.reasons.map((r, i) => (
              <li key={i} className={cn("flex gap-3", fresh && "animate-in fade-in duration-500")} style={fresh ? { animationDelay: `${200 + i * 250}ms`, animationFillMode: "both" } : undefined}>
                <span className="baller-num w-5 shrink-0 font-display text-[17px] leading-[1.15]">{i + 1}</span>
                <span className="min-w-0 flex-1">{r}</span>
              </li>
            ))}
          </ol>
        ) : null}
        {a.text ? <p className="whitespace-pre-line text-[14px] leading-relaxed text-foreground/85">{a.text}</p> : null}
        {a.players?.length ? (
          <div className="overflow-hidden rounded-2xl border border-border bg-background/40">
            {a.players.map((p, i) => (
              <div key={p.id} className={cn("flex items-center gap-2.5 px-3 py-2.5", i > 0 && "border-t border-border", i === 0 && "baller-soft")}>
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-surface-2 text-[11px] font-bold text-muted-foreground">{p.pos}</span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[14px] font-bold">{p.name}</span>
                  <span className="block truncate text-[12px] text-muted-foreground">{[p.team, p.opp, p.slot && p.slot !== "BN" ? `in your ${p.slot}` : p.slot === "BN" ? "on your bench" : "", p.injury].filter(Boolean).join(" · ")}</span>
                </span>
                <span className="w-14 shrink-0 text-right">
                  <span className={cn("block font-display text-[22px] leading-none tabular-nums", i === 0 ? "baller-accent" : "text-muted-foreground")}>{p.proj.toFixed(1)}</span>
                  <span className={cn("baller-bar mt-1.5 block", i === 0 && "lead")} aria-hidden="true"><i style={{ width: `${Math.round((Math.max(0, p.proj) / topProj) * 100)}%` }} /></span>
                </span>
              </div>
            ))}
          </div>
        ) : null}
        {a.jab ? <p className="text-[13px] leading-snug text-muted-foreground">{a.jab}</p> : null}
        <div className="flex items-center gap-2">
          {m.mode === "quick" ? (
            <button type="button" onClick={onDeeper} disabled={deepLeft === 0} className="baller-outline min-h-11 flex-1 rounded-full border text-[13px] font-bold disabled:opacity-40">
              Go deeper{deepLeft != null ? <span className="font-medium text-muted-foreground"> · {deepLeft === 0 ? "none left today" : `uses 1 of ${deepLeft} left`}</span> : null}
            </button>
          ) : <span className="flex-1" />}
          <button type="button" aria-label="Good answer" aria-pressed={rating === 1} onClick={() => { setRating(1); void rate({ data: { messageId: m.id, rating: 1 } }); }} className={cn("flex h-11 w-11 items-center justify-center rounded-full border border-border", rating === 1 ? "text-success" : "text-muted-foreground")}><ThumbsUp className="h-4 w-4" /></button>
          <button type="button" aria-label="Bad answer" aria-pressed={rating === -1} onClick={() => { setRating(-1); void rate({ data: { messageId: m.id, rating: -1 } }); }} className={cn("flex h-11 w-11 items-center justify-center rounded-full border border-border", rating === -1 ? "text-destructive" : "text-muted-foreground")}><ThumbsDown className="h-4 w-4" /></button>
        </div>
      </article>

      {a.action && m.actionStatus === "pending" ? (
        <section className="space-y-2.5 rounded-2xl border border-border bg-surface p-3.5">
          <div>
            <p className="text-[14px] font-bold">{a.action.label}</p>
            <p className="text-[12px] text-muted-foreground">{a.players.find((p) => p.id === a.action!.benchId)?.name ?? "Your starter"} moves to your bench. Nothing changes until you tap.</p>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <button type="button" disabled={action.isPending} onClick={() => action.mutate("do")} className="baller-gold-btn min-h-11 rounded-xl text-[14px] font-bold">Set lineup</button>
            <button type="button" disabled={action.isPending} onClick={() => action.mutate("dismiss")} className="min-h-11 rounded-xl border border-border text-[14px] font-semibold">Not now</button>
          </div>
        </section>
      ) : a.action && m.actionStatus === "done" ? (
        <p className="flex items-center gap-1.5 px-1 text-[12px] text-success"><Check className="h-3.5 w-3.5" />Lineup updated.</p>
      ) : null}

      {a.followups.length ? (
        <div className="flex flex-wrap gap-1.5">
          {a.followups.map((f) => <button key={f} type="button" onClick={() => onFollowup(f)} className="baller-prompt min-h-9 rounded-full px-3.5 text-[12px] font-semibold text-foreground/90">{f}</button>)}
        </div>
      ) : null}
    </div>
  );
}

function ChatsSheet({ open, onOpenChange, chats, current }: { open: boolean; onOpenChange: (o: boolean) => void; chats: Array<{ id: string; title: string; pinned: boolean; updatedAt: string }>; current: string | null }) {
  const qc = useQueryClient();
  const pin = useServerFn(pinBallerChat);
  const sorted = useMemo(() => [...chats].sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.updatedAt.localeCompare(a.updatedAt)), [chats]);
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="bottom" className="max-h-[80dvh] overflow-y-auto rounded-t-2xl">
        <SheetHeader><SheetTitle>Your chats</SheetTitle></SheetHeader>
        <div className="mt-3 space-y-1.5">
          <Link to="/baller" search={{ league: undefined, q: undefined, chat: undefined }} onClick={() => onOpenChange(false)} className="flex min-h-11 items-center rounded-xl border border-border px-3 text-[14px] font-semibold">New chat</Link>
          {sorted.length === 0 ? <p className="py-4 text-center text-[13px] text-muted-foreground">No chats yet.</p> : null}
          {sorted.map((c) => (
            <div key={c.id} className={cn("flex items-center gap-2 rounded-xl border px-3", c.id === current ? "border-primary/50" : "border-border")}>
              <Link to="/baller" search={{ league: undefined, q: undefined, chat: c.id }} onClick={() => onOpenChange(false)} className="min-h-11 min-w-0 flex-1 py-2.5 text-[14px]">
                <span className="block truncate font-semibold">{c.title}</span>
                <span className="block text-[11px] text-muted-foreground">{new Date(c.updatedAt).toLocaleDateString(undefined, { month: "short", day: "numeric" })}</span>
              </Link>
              <button type="button" aria-label={c.pinned ? "Unpin" : "Pin"} onClick={() => void pin({ data: { chatId: c.id, pinned: !c.pinned } }).then(() => qc.invalidateQueries({ queryKey: ["baller", "home"] }))} className={cn("flex h-10 w-10 items-center justify-center rounded-full", c.pinned ? "baller-accent" : "text-muted-foreground")}>
                {c.pinned ? <PinOff className="h-4 w-4" /> : <Pin className="h-4 w-4" />}
              </button>
            </div>
          ))}
        </div>
      </SheetContent>
    </Sheet>
  );
}
