/**
 * League Snapshot: one tap copies the whole league as one block of text to paste into an AI chat
 * (lib/league-snapshot.ts formats it, league-snapshot.server.ts gathers it). The copy starts inside the tap
 * (ClipboardItem with a pending text), so phones that only allow copying during a tap still get it; if a phone
 * refuses anyway, the text is kept and a second tap copies it instantly.
 */
import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Check, ClipboardCopy, Eye, EyeOff, Loader2, Share2 } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { getLeagueSnapshot } from "@/lib/league-snapshot.functions";

type Snap = Awaited<ReturnType<typeof getLeagueSnapshot>>;
type Phase = "idle" | "working" | "copied" | "retry" | "error";

const noteKey = (leagueId: string) => `bb-snapshot-note:${leagueId}`;

function readNote(leagueId: string | null): string {
  if (!leagueId || typeof window === "undefined") return "";
  try { return window.localStorage.getItem(noteKey(leagueId)) ?? ""; } catch { return ""; }
}

/** Copy text that may still be loading. Throws only when every way of copying was refused. */
async function copyPending(pending: Promise<string>): Promise<void> {
  if (typeof ClipboardItem !== "undefined" && navigator.clipboard?.write) {
    try {
      await navigator.clipboard.write([new ClipboardItem({ "text/plain": pending.then((t) => new Blob([t], { type: "text/plain" })) })]);
      return;
    } catch {
      /* try the next way */
    }
  }
  copyNow(await pending);
}

/** Copy text that is already here (must run inside a tap on some phones). */
function copyNow(text: string): void {
  if (navigator.clipboard?.writeText) {
    // writeText resolves later; the textarea copy below is the synchronous fallback for phones that refuse it.
    void navigator.clipboard.writeText(text).catch(() => textareaCopy(text));
    return;
  }
  if (!textareaCopy(text)) throw new Error("copy refused");
}

function textareaCopy(text: string): boolean {
  const ta = document.createElement("textarea");
  ta.value = text;
  ta.setAttribute("readonly", "");
  ta.style.position = "fixed";
  ta.style.opacity = "0";
  document.body.appendChild(ta);
  ta.select();
  let ok = false;
  try { ok = document.execCommand("copy"); } catch { ok = false; }
  ta.remove();
  return ok;
}

/** The snapshot, cached for 45 s per league and note so a second tap is instant. */
function useSnapshot(leagueId: string | null) {
  const qc = useQueryClient();
  const [snap, setSnap] = useState<Snap | null>(null);
  const [phase, setPhase] = useState<Phase>("idle");
  const load = (note: string) =>
    qc.fetchQuery({
      queryKey: ["league-snapshot", leagueId, note],
      queryFn: () => getLeagueSnapshot({ data: { leagueId: leagueId!, ...(note ? { note } : {}) } }),
      staleTime: 45_000,
    }).then((s) => { setSnap(s); return s; });

  const copy = async (note: string) => {
    if (!leagueId) return;
    // A text already in hand: copy it straight away, inside this tap.
    if (phase === "retry" && snap) {
      try { copyNow(snap.text); setPhase("copied"); toast.success("League copied. Paste it into your chat."); } catch { setPhase("error"); }
      return;
    }
    setPhase("working");
    const pending = load(note).then((s) => s.text);
    try {
      await copyPending(pending);
      setPhase("copied");
      toast.success("League copied. Paste it into your chat.");
    } catch {
      // The text loaded but the phone refused the copy: one more tap copies it.
      try { await pending; setPhase("retry"); } catch { setPhase("error"); }
    }
  };
  return { snap, phase, copy, load, setPhase };
}

const INCLUDED = ["League rules", "Standings", "Every roster", "Values + stats", "Picks", "Race to the 1.01", "Draft results", "Trades", "Adds and drops", "Schedule left"];

/** The full screen: one big copy button, an optional note, share, and a preview of exactly what gets copied. */
export function LeagueSnapshotPanel({ leagueId }: { leagueId: string | null }) {
  const { snap, phase, copy, load, setPhase } = useSnapshot(leagueId);
  const [note, setNote] = useState(() => readNote(leagueId));
  const [preview, setPreview] = useState(false);
  const [previewBusy, setPreviewBusy] = useState(false);

  useEffect(() => setNote(readNote(leagueId)), [leagueId]);
  useEffect(() => {
    if (!leagueId) return;
    try { window.localStorage.setItem(noteKey(leagueId), note); } catch { /* private mode */ }
    setPhase((p) => (p === "copied" || p === "retry" ? "idle" : p));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [note, leagueId]);

  const share = async () => {
    try {
      const s = snap ?? (await load(note.trim()));
      if (navigator.share) await navigator.share({ title: "League snapshot", text: s.text });
      else { copyNow(s.text); toast.success("League copied. Paste it into your chat."); }
    } catch (e) {
      if (!(e instanceof Error && e.name === "AbortError")) toast.error("Couldn't share. Try Copy instead.");
    }
  };

  const togglePreview = async () => {
    if (preview) return setPreview(false);
    setPreview(true);
    if (!snap) {
      setPreviewBusy(true);
      try { await load(note.trim()); } catch { toast.error("Couldn't load the preview."); } finally { setPreviewBusy(false); }
    }
  };

  const label =
    phase === "working" ? "Building your snapshot…"
      : phase === "copied" ? "Copied — paste it into your chat"
        : phase === "retry" ? "Ready — tap to copy"
          : phase === "error" ? "Couldn't copy — tap to try again"
            : "Copy league";

  return (
    <div className="space-y-3">
      <section className="rounded-2xl border border-border bg-card p-3">
        <Button
          size="lg"
          className="h-14 w-full text-base font-bold"
          disabled={!leagueId || phase === "working"}
          onClick={() => void copy(note.trim())}
          variant={phase === "copied" ? "secondary" : "default"}
        >
          {phase === "working" ? <Loader2 className="h-5 w-5 animate-spin" /> : phase === "copied" ? <Check className="h-5 w-5" /> : <ClipboardCopy className="h-5 w-5" />}
          {label}
        </Button>
        <p className="mt-2 text-center text-[11px] text-muted-foreground">
          One block of text, no screenshots. Paste it into any AI chat and ask about trades, rookies, your lineup or anyone's roster.
        </p>
        <div className="mt-3 flex flex-wrap justify-center gap-1.5">
          {INCLUDED.map((x) => (
            <span key={x} className="rounded-full bg-surface-2 px-2 py-0.5 text-[10px] font-semibold text-muted-foreground">{x}</span>
          ))}
        </div>
      </section>

      <section className="rounded-2xl border border-border bg-card p-3">
        <label htmlFor="snapshot-note" className="text-xs font-semibold">Add a note at the top <span className="font-normal text-muted-foreground">(optional, saved on this phone)</span></label>
        <textarea
          id="snapshot-note"
          value={note}
          maxLength={400}
          onChange={(e) => setNote(e.target.value)}
          placeholder="e.g. I'm rebuilding and need running backs"
          className="mt-1.5 min-h-16 w-full rounded-xl border border-border bg-surface p-2.5 text-sm"
        />
      </section>

      <div className="grid grid-cols-2 gap-2">
        <Button variant="outline" disabled={!leagueId} onClick={() => void share()}><Share2 className="h-4 w-4" />Share</Button>
        <Button variant="outline" disabled={!leagueId} onClick={() => void togglePreview()}>
          {preview ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}{preview ? "Hide preview" : "Preview"}
        </Button>
      </div>

      {snap && (
        <p className="text-center text-[11px] text-muted-foreground">
          Built {new Date(snap.builtAt).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })} · {snap.teams} teams · {snap.players} players · {snap.text.length.toLocaleString("en-US")} characters
        </p>
      )}
      {snap && snap.missing.length > 0 && (
        <p className="rounded-xl border border-warning/40 bg-warning/10 px-3 py-2 text-[11px]">Couldn't load this time: {snap.missing.join(", ")}. The rest is in the copy; try again in a minute for the full thing.</p>
      )}

      {preview && (
        <section className="rounded-2xl border border-border bg-card p-2">
          {previewBusy || !snap ? (
            <p className="flex items-center justify-center gap-2 py-8 text-xs text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" />Building…</p>
          ) : (
            <pre className="max-h-[28rem] overflow-auto whitespace-pre-wrap break-words p-2 font-mono text-[10.5px] leading-snug">{snap.text}</pre>
          )}
        </section>
      )}
    </div>
  );
}

/** Small one-tap version for other screens (Dynasty HQ, League Rosters). */
export function LeagueSnapshotButton({ leagueId, className }: { leagueId: string | null; className?: string }) {
  const { phase, copy } = useSnapshot(leagueId);
  return (
    <Button
      variant="outline"
      size="sm"
      className={className}
      disabled={!leagueId || phase === "working"}
      onClick={() => void copy(readNote(leagueId).trim())}
    >
      {phase === "working" ? <Loader2 className="h-4 w-4 animate-spin" /> : phase === "copied" ? <Check className="h-4 w-4" /> : <ClipboardCopy className="h-4 w-4" />}
      {phase === "working" ? "Copying…" : phase === "copied" ? "Copied" : phase === "retry" ? "Tap to copy" : "Copy league for AI"}
    </Button>
  );
}
