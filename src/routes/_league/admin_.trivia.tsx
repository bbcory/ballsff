import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { useAuth } from "@/lib/auth";
import { rewriteTriviaSetFn, saveTriviaSetFn, triviaAdminQuery, voidTriviaQuestionFn } from "@/lib/trivia-show.functions";
import { TRIVIA, type TriviaAdminDay, type TriviaQuestion } from "@/lib/trivia-show";
import { AdminShell } from "@/components/admin/admin-shell";
import { askConfirm } from "@/components/confirm-host";
import { LoadingLine } from "@/components/loading";

// New page: Lovable adds it to the page list on its next build (until then the path is cast).
export const Route = createFileRoute("/_league/admin_/trivia" as never)({
  head: () => ({ meta: [{ title: "Trivia — BB Sports Admin" }, { name: "description", content: "Check, edit and approve the nightly trivia questions." }] }),
  component: TriviaAdmin,
});

const DIFF = ["", "Easy", "Medium", "Hard"];
const blank = (): TriviaQuestion => ({ q: "", options: ["", "", "", ""], answer: 0, source: "", difficulty: 2 });

function TriviaAdmin() {
  const { ready, isSiteAdmin } = useAuth();
  const qc = useQueryClient();
  const q = useQuery({ ...triviaAdminQuery(), enabled: ready && isSiteAdmin });
  const [dayKey, setDayKey] = useState<string | null>(null);
  const days = q.data?.days ?? [];
  const day = days.find((d) => d.day === dayKey) ?? days.find((d) => d.day === q.data?.today) ?? days[0];
  const [draft, setDraft] = useState<{ day: string; questions: TriviaQuestion[]; spares: TriviaQuestion[]; dirty: boolean } | null>(null);
  useEffect(() => {
    if (day && (!draft || draft.day !== day.day || !draft.dirty)) setDraft({ day: day.day, questions: day.questions, spares: day.spares, dirty: false });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [day?.day, day?.questions, day?.spares]);
  const put = (data: { days: TriviaAdminDay[]; hasKey: boolean; today: string }) => { qc.setQueryData(["trivia", "admin"], data); setDraft(null); };
  const fail = (e: unknown) => toast.error(e instanceof Error ? e.message : "That didn't work.");
  const save = useMutation({
    mutationFn: (approve: boolean | undefined) => saveTriviaSetFn({ data: { day: draft!.day, questions: draft!.questions, spares: draft!.spares, ...(approve !== undefined ? { approve } : {}) } }),
    onSuccess: (r, approve) => { put(r); toast.success(approve ? "Approved" : "Saved"); },
    onError: fail,
  });
  const rewrite = useMutation({
    mutationFn: () => rewriteTriviaSetFn({ data: { day: day!.day } }),
    onSuccess: (r) => { put(r.admin); if (r.made === "written") toast.success("New set written"); else toast.error("Couldn't write a set. Check the AI key and monthly cap."); },
    onError: fail,
  });
  const voidQ = useMutation({
    mutationFn: (round: number) => voidTriviaQuestionFn({ data: { day: day!.day, round } }),
    onSuccess: (r) => { put(r.admin); toast.success(`Thrown out. ${r.toppedUp} player${r.toppedUp === 1 ? "" : "s"} paid as finishers.`); },
    onError: fail,
  });

  const edit = (i: number, patch: Partial<TriviaQuestion>) => setDraft((d) => (d ? { ...d, dirty: true, questions: d.questions.map((x, k) => (k === i ? { ...x, ...patch } : x)) } : d));
  const swap = (i: number, s: number) => setDraft((d) => {
    if (!d) return d;
    const questions = [...d.questions];
    const spares = [...d.spares];
    const out = questions[i]!;
    questions[i] = spares[s]!;
    spares[s] = out;
    return { ...d, dirty: true, questions, spares };
  });
  const label = (d: TriviaAdminDay) => (d.day === q.data?.today ? "Tonight" : d.day < (q.data?.today ?? "") ? "Last night" : "Tomorrow");
  const busy = save.isPending || rewrite.isPending || voidQ.isPending;

  return (
    <AdminShell title="Trivia" description="The nightly 8:00 PM Eastern show. Questions are written by AI. Check them here; an unapproved set still runs.">
      {q.isLoading ? <LoadingLine className="text-sm text-muted-foreground">Loading…</LoadingLine> : null}
      {q.error ? <p className="text-sm text-destructive">{q.error.message}</p> : null}
      {q.data && !q.data.hasKey ? <p className="rounded-lg border border-border bg-surface-2 p-3 text-sm text-muted-foreground">No AI key is set, so sets can't be written automatically. You can still type questions in by hand.</p> : null}
      {day && draft ? (
        <div className="space-y-3">
          <div className="grid grid-cols-3 gap-1 rounded-lg bg-surface-2 p-1">
            {days.map((d) => (
              <button key={d.day} type="button" aria-pressed={d.day === day.day} onClick={async () => { if (draft.dirty && !(await askConfirm({ title: "Leave without saving?", description: "Your edits to this set will be lost." }))) return; setDraft(null); setDayKey(d.day); }}
                className={`rounded-md px-1 py-1.5 text-xs font-semibold ${d.day === day.day ? "bg-background text-foreground shadow-sm" : "text-muted-foreground"}`}>
                {label(d)}
              </button>
            ))}
          </div>

          <div className="rounded-lg border border-border bg-card p-3 text-sm">
            <p className="font-semibold">{day.day} · {!day.exists ? "No set yet" : day.settled ? "Finished and paid" : day.locked ? "Locked (show time)" : day.status === "approved" ? "Approved" : "Drafted, not approved"}</p>
            <p className="mt-1 text-muted-foreground">
              {day.settled
                ? `${day.entered} played. ${day.result?.finishers ?? 0} finished${day.result?.finishers ? ` and got ${Number(day.result.finisherPay).toLocaleString("en-US")} each` : ""}.`
                : day.locked ? "The set can't change now."
                : day.status === "approved" ? "You approved this set. Edits un-save until you tap Save or Approve again."
                : "If you don't approve it, it runs as written. Each answer was re-checked by a second AI pass, but nobody has read it."}
            </p>
            {!day.locked && (
              <div className="mt-3 flex flex-wrap gap-2">
                <button type="button" disabled={busy || draft.questions.length < TRIVIA.rounds} onClick={() => save.mutate(true)} className="rounded-md bg-primary px-3 py-2 text-sm font-semibold text-primary-foreground disabled:opacity-50">{draft.dirty ? "Save and approve" : "Approve"}</button>
                {draft.dirty && <button type="button" disabled={busy} onClick={() => save.mutate(undefined)} className="rounded-md border border-border bg-surface-2 px-3 py-2 text-sm font-semibold disabled:opacity-50">Save edits</button>}
                <button type="button" disabled={busy} onClick={async () => { if (await askConfirm({ title: "Write a whole new set?", description: "This replaces all 10 questions and the spares for this day. It takes about a minute." })) rewrite.mutate(); }} className="rounded-md border border-border bg-surface-2 px-3 py-2 text-sm font-semibold disabled:opacity-50">{rewrite.isPending ? "Writing…" : day.exists ? "Rewrite all" : "Write a set"}</button>
                {draft.questions.length < TRIVIA.rounds && <button type="button" disabled={busy} onClick={() => setDraft((d) => (d ? { ...d, dirty: true, questions: [...d.questions, blank()] } : d))} className="rounded-md border border-border bg-surface-2 px-3 py-2 text-sm font-semibold">Add a question</button>}
              </div>
            )}
          </div>

          {draft.questions.map((x, i) => (
            <div key={i} className={`rounded-lg border bg-card p-3 ${day.voided.includes(i) ? "border-destructive/60 opacity-70" : "border-border"}`}>
              <div className="flex items-center justify-between text-xs font-semibold text-muted-foreground">
                <span>Question {i + 1} · {DIFF[x.difficulty]}{day.voided.includes(i) ? " · thrown out" : ""}</span>
                {!day.locked && (
                  <select aria-label="Difficulty" value={x.difficulty} onChange={(e) => edit(i, { difficulty: Number(e.target.value) as 1 | 2 | 3 })} className="rounded border border-border bg-background px-1 py-0.5">
                    <option value={1}>Easy</option><option value={2}>Medium</option><option value={3}>Hard</option>
                  </select>
                )}
              </div>
              <textarea aria-label={`Question ${i + 1}`} value={x.q} disabled={day.locked} onChange={(e) => edit(i, { q: e.target.value })} rows={2} className="mt-2 w-full rounded-md border border-border bg-background p-2 text-sm font-semibold" />
              <div className="mt-2 space-y-1.5">
                {x.options.map((o, k) => (
                  <label key={k} className={`flex items-center gap-2 rounded-md border p-1.5 ${x.answer === k ? "border-success bg-success/10" : "border-border"}`}>
                    <input type="radio" name={`ans-${draft.day}-${i}`} checked={x.answer === k} disabled={day.locked} onChange={() => edit(i, { answer: k })} aria-label={`Choice ${k + 1} is the answer`} />
                    <input value={o} disabled={day.locked} onChange={(e) => edit(i, { options: x.options.map((v, n) => (n === k ? e.target.value : v)) })} aria-label={`Question ${i + 1} choice ${k + 1}`} className="min-w-0 flex-1 bg-transparent text-sm" />
                    {x.answer === k && <span className="text-[11px] font-bold text-success">Answer</span>}
                  </label>
                ))}
              </div>
              <label className="mt-2 block text-[11px] text-muted-foreground">
                Where the AI says this comes from (not checked by a person)
                <input value={x.source} disabled={day.locked} onChange={(e) => edit(i, { source: e.target.value })} className="mt-0.5 w-full rounded border border-border bg-background px-2 py-1 text-xs text-foreground" />
              </label>
              {!day.locked && draft.spares.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {draft.spares.map((s, n) => (
                    <button key={n} type="button" onClick={() => swap(i, n)} title={s.q} className="max-w-full truncate rounded-full border border-border bg-surface-2 px-2.5 py-1 text-[11px] font-semibold text-muted-foreground">Swap in: {s.q.slice(0, 38)}{s.q.length > 38 ? "…" : ""}</button>
                  ))}
                </div>
              )}
              {day.settled && !day.voided.includes(i) && (
                <button type="button" disabled={busy} onClick={async () => { if (await askConfirm({ title: `Throw out question ${i + 1}?`, description: "Use this when the question or its answer was wrong. Everyone it knocked out is paid what a finisher got. This can't be undone." })) voidQ.mutate(i); }} className="mt-2 rounded-md border border-destructive/50 px-3 py-1.5 text-xs font-semibold text-destructive disabled:opacity-50">This question was wrong: throw it out</button>
              )}
            </div>
          ))}
          {draft.questions.length === 0 && <p className="text-sm text-muted-foreground">No questions for this day yet.</p>}
        </div>
      ) : null}
    </AdminShell>
  );
}
