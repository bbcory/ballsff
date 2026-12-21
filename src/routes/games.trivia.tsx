import { useEffect, useMemo, useRef, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, Eye, Users, X } from "lucide-react";
import { toast } from "sonner";

import { APP_NAME } from "@/lib/app-config";
import { maybeAskRating } from "@/lib/rate-prompt";

/** Once per page load: a trivia win is a good moment to ask for an App Store rating (rate-prompt.ts decides if it may). */
let askedThisLoad = false;
const askAfterWin = () => { if (!askedThisLoad) { askedThisLoad = true; maybeAskRating("trivia_win"); } };
import { useAuth } from "@/lib/auth";
import { answerTriviaFn, joinTriviaFn, triviaStateQuery } from "@/lib/trivia-show.functions";
import { TRIVIA, fmtPoints, payFor, phaseAt, type TriviaPhase } from "@/lib/trivia-show";
import { GamesShell, confetti, sfx, rememberReturn } from "@/components/games/kit";

export const Route = createFileRoute("/games/trivia")({
  head: () => ({ meta: [{ title: `Trivia · Games | ${APP_NAME}` }, { name: "description", content: "A live sports trivia show every night at 8:00 PM Eastern. Ten questions, ten seconds each, one miss and you're out." }] }),
  component: TriviaScreen,
});

function clock(ms: number) {
  const s = Math.max(0, Math.ceil(ms / 1000));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  return h > 0 ? `${h}:${String(m).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}` : `${m}:${String(s % 60).padStart(2, "0")}`;
}

const LETTERS = ["A", "B", "C", "D"];

function TriviaScreen() {
  const { user, isSiteAdmin } = useAuth();
  const qc = useQueryClient();
  const q = useQuery({ ...triviaStateQuery(), enabled: Boolean(user), refetchInterval: (query) => {
    const p = query.state.data?.phase.state;
    return p === "question" || p === "reveal" ? 1_500 : p === "lobby" ? 4_000 : p === "done" && !query.state.data?.result?.settled ? 4_000 : 30_000;
  } });
  const data = q.data;
  // The phone keeps its own copy of the show clock (corrected to server time) so the timer is smooth between reads.
  const skew = useMemo(() => (data ? data.now - Date.now() : 0), [data]);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 100); return () => clearInterval(t); }, []);
  const phase: TriviaPhase | null = data ? phaseAt(now + skew, data.startMs, data.rounds) : null;
  const stamp = phase ? `${phase.state}:${"round" in phase ? phase.round : ""}` : "";
  // Every change of phase needs fresh data right away (the next question, the answer, the result).
  useEffect(() => {
    if (!stamp) return;
    void qc.invalidateQueries({ queryKey: ["trivia", "state"] }, { cancelRefetch: false });
    const t = setTimeout(() => void qc.invalidateQueries({ queryKey: ["trivia", "state"] }, { cancelRefetch: false }), 700);
    return () => clearTimeout(t);
  }, [stamp, qc]);

  const [picked, setPicked] = useState<Record<number, number>>({});
  const join = useMutation({
    mutationFn: () => joinTriviaFn(),
    onSuccess: (r) => { if (r.ok) { sfx("lock"); void qc.invalidateQueries({ queryKey: ["trivia", "state"] }); } else toast.error(r.reason ?? "Couldn't join"); },
    onError: () => toast.error("Couldn't join"),
  });
  const answer = useMutation({
    mutationFn: (v: { round: number; choice: number }) => answerTriviaFn({ data: v }),
    onSuccess: (r, v) => { if (!r.ok) { setPicked((p) => { const n = { ...p }; delete n[v.round]; return n; }); toast.error(r.reason ?? "That didn't save"); } },
    onError: (_e, v) => { setPicked((p) => { const n = { ...p }; delete n[v.round]; return n; }); toast.error("That didn't save. Tap again."); },
  });

  // Sounds: a tick for the last three seconds, a hit on the reveal, the horn when it's over.
  const lastTick = useRef("");
  const lastReveal = useRef("");
  useEffect(() => {
    if (!phase || !data) return;
    if (phase.state === "question" && phase.msLeft <= 3_000 && data.me.alive) {
      const k = `${phase.round}:${Math.ceil(phase.msLeft / 1000)}`;
      if (lastTick.current !== k) { lastTick.current = k; sfx("tick"); }
    }
    if (phase.state === "reveal" && data.question?.round === phase.round && data.question.answer !== undefined) {
      const k = `${data.day}:${phase.round}`;
      if (lastReveal.current !== k) {
        lastReveal.current = k;
        const mine = picked[phase.round] ?? data.me.answers[phase.round];
        if (mine !== undefined && mine !== null) sfx(mine === data.question.answer ? "win" : "buzz");
      }
    }
  }, [phase, data, picked]);
  const celebrated = useRef("");
  useEffect(() => {
    if (!data || phase?.state !== "done") return;
    if (data.me.got >= data.rounds && celebrated.current !== data.day) { celebrated.current = data.day; confetti(120); sfx("horn"); }
  }, [data, phase?.state]);

  if (!user)
    return (
      <GamesShell title="Trivia">
        <div className="g-panel g-felt mt-6 p-6 text-center">
          <p className="g-title text-4xl g-chrome">Trivia night</p>
          <p className="mt-1 text-sm g-dim">Every night at 8:00 PM Eastern. Sign in to play.</p>
          <Link to="/login" onClick={rememberReturn} className="g-btn mt-4 w-full">Sign in</Link>
        </div>
      </GamesShell>
    );
  if (!data || !phase)
    return <GamesShell title="Trivia"><p className="mt-10 text-center g-dim">{q.error instanceof Error ? q.error.message : "Loading tonight's show…"}</p></GamesShell>;

  const admin = isSiteAdmin ? <Link to={"/admin/trivia" as never} className="g-btn-ghost mt-3 w-full">Check tonight's questions (admin)</Link> : null;
  const rules = (
    <ul className="mt-3 space-y-1.5 text-left text-[13px] g-dim">
      <li><b className="text-[color:var(--g-ink)]">{data.rounds} questions</b>, four choices, {TRIVIA.answerMs / 1000} seconds each.</li>
      <li><b className="text-[color:var(--g-ink)]">One miss and you're out.</b> You keep {data.perRound} BB Points for each one you got right.</li>
      <li><b className="text-[color:var(--g-ink)]">Get all {data.rounds}</b> and you split {fmtPoints(data.pool)} BB Points with everyone else who did, plus {fmtPoints(data.rounds * data.perRound)} for the ten right answers.</li>
      <li>Free to play. Join before question 1 ends; after that you can watch.</li>
    </ul>
  );

  if (data.off)
    return (
      <GamesShell title="Trivia">
        <section className="g-panel g-felt mt-2 p-6 text-center">
          <p className="g-title text-4xl g-chrome">No show tonight</p>
          <p className="mt-2 text-sm g-dim">Tonight's questions aren't ready. The next show is tomorrow at 8:00 PM Eastern.</p>
        </section>
        {admin}
      </GamesShell>
    );

  if (phase.state === "upcoming" || phase.state === "lobby") {
    const lobby = phase.state === "lobby";
    return (
      <GamesShell title="Trivia">
        <section className="g-panel g-felt p-5 text-center">
          <p className="g-label">{lobby ? "Lobby open" : "Tonight · 8:00 PM Eastern"}</p>
          <p className="mt-2 g-title g-title-xl g-chrome">Trivia night</p>
          <p className="mt-3 font-display text-6xl tabular-nums leading-none">{clock(phase.msToStart)}</p>
          <p className="mt-1 text-[11px] font-bold uppercase tracking-[0.2em] g-dim">until question 1</p>
          <div className="mt-4 flex items-center justify-center gap-4">
            <span className="g-chip">{fmtPoints(data.pool)} pool</span>
            {lobby && <span className="flex items-center gap-1 text-[13px] font-bold"><Users className="h-4 w-4 g-accent" /> {data.entered} in</span>}
          </div>
          {lobby ? (
            data.me.joined
              ? <p className="mt-4 rounded-xl g-panel-2 p-3 text-[14px] font-bold g-good"><Check className="mr-1 inline h-4 w-4" /> You're in. Stay on this screen.</p>
              : <button type="button" className="g-btn g-btn-xl mt-4 w-full" disabled={join.isPending} onClick={() => join.mutate()}>Join the show</button>
          ) : (
            <p className="mt-4 text-[13px] g-dim">The lobby opens 10 minutes before. You'll get a push if Games alerts are on.</p>
          )}
          {rules}
        </section>
        {admin}
      </GamesShell>
    );
  }

  if (phase.state === "done") {
    const res = data.result;
    const won = data.me.got >= data.rounds;
    if (won && data.me.joined) askAfterWin();
    const earned = res ? payFor(data.me.got, res, data.rounds) : 0;
    return (
      <GamesShell title="Trivia">
        <section className={`g-panel g-felt p-5 text-center ${won ? "g-result-win" : ""}`}>
          <p className="g-label">Tonight's show</p>
          <p className="mt-2 g-title g-title-xl g-chrome g-stamp">{won ? "You finished" : data.me.joined ? `Out on ${Math.min(data.rounds, data.me.got + 1)}` : "Show's over"}</p>
          {data.me.joined && <p className="mt-2 font-display text-4xl tabular-nums g-accent">+{fmtPoints(earned)}</p>}
          {data.me.joined && <p className="text-[12px] g-dim">BB Points{res?.settled ? "" : " (paying out now)"}</p>}
          <p className="mt-3 text-[13px] g-dim">
            {res && res.finishers > 0
              ? `${res.finishers} of ${data.entered} got all ${data.rounds} and took ${fmtPoints(res.finisherPay)} each.`
              : `Nobody got all ${data.rounds} out of ${data.entered}. The pool wasn't won tonight.`}
          </p>
          <p className="mt-1 text-[12px] g-dim">Next show: tomorrow, 8:00 PM Eastern.</p>
        </section>
        <div className="mt-3 g-panel p-3">
          <p className="g-label">The answers</p>
          <ol className="mt-2 space-y-1">
            {data.history.map((h) => (
              <li key={h.round} className="rounded-xl g-panel-2 px-3 py-2">
                <p className="text-[13px] font-bold">{h.round + 1}. {h.q}</p>
                <p className="mt-0.5 flex items-center justify-between text-[12px]">
                  <span className="g-good">{h.answerText}{h.voided ? " · thrown out" : ""}</span>
                  <span className="g-dim">{h.right} right · {h.wrong} out{h.mine !== null ? (h.correct ? " · you ✓" : " · you ✗") : ""}</span>
                </p>
              </li>
            ))}
          </ol>
        </div>
        <Link to="/games" className="g-btn-ghost mt-3 w-full">Back to Games</Link>
        {admin}
      </GamesShell>
    );
  }

  // Live: a question or its reveal.
  const round = phase.round;
  const qd = data.question && data.question.round === round ? data.question : null;
  const reveal = phase.state === "reveal" && qd?.answer !== undefined;
  const mine = picked[round] ?? data.me.answers[round] ?? null;
  const inIt = data.me.joined ? data.me.alive || (phase.state === "reveal" && data.me.got >= round) : round === 0;
  const canTap = phase.state === "question" && inIt && mine === null && Boolean(qd);
  const totalPicks = reveal ? Math.max(1, (qd?.picks ?? []).reduce((a, b) => a + b, 0)) : 1;
  const outNow = reveal && data.me.joined && data.me.got >= round && mine !== qd?.answer && !qd?.voided;
  return (
    <GamesShell title="Trivia">
      <div className="flex items-center justify-between px-1">
        <p className="g-label">Question {round + 1} of {data.rounds}</p>
        <p className="flex items-center gap-1 text-[12px] font-bold"><Users className="h-3.5 w-3.5 g-accent" /> {data.alive} left</p>
      </div>
      <div className="mt-1.5 flex gap-1" aria-hidden>
        {Array.from({ length: data.rounds }, (_, i) => <i key={i} className={`h-1.5 flex-1 rounded-full ${i < round ? "bg-[color:var(--ga)]" : i === round ? "bg-[color:var(--g-ink)]" : "bg-[color:var(--g-ink)]/15"}`} />)}
      </div>

      <section className="g-panel g-felt mt-3 p-4 text-center">
        {phase.state === "question" ? (
          <div className={`mx-auto h-16 w-16 g-ring p-1 ${phase.msLeft <= 3_000 ? "g-flicker" : ""}`} style={{ ["--p" as string]: phase.msLeft / TRIVIA.answerMs }}>
            <div className="flex h-full w-full items-center justify-center rounded-full bg-[color:var(--g-bg)] font-display text-3xl tabular-nums">{Math.ceil(phase.msLeft / 1000)}</div>
          </div>
        ) : (
          <p className="g-label">Answer</p>
        )}
        <p key={round} className="mt-3 min-h-[4.5rem] font-display text-[1.65rem] leading-tight g-rise">{qd?.q ?? "…"}</p>
      </section>

      <div className="mt-3 grid gap-2">
        {(qd?.options ?? ["", "", "", ""]).map((o, i) => {
          const isMine = mine === i;
          const right = reveal && qd?.answer === i;
          const wrong = reveal && isMine && !right;
          const share = reveal ? (qd?.picks?.[i] ?? 0) / totalPicks : 0;
          return (
            <button
              key={`${round}:${i}`}
              type="button"
              disabled={!canTap}
              onClick={() => { sfx("lock"); setPicked((p) => ({ ...p, [round]: i })); answer.mutate({ round, choice: i }); }}
              className={`g-answer ${isMine ? "is-mine" : ""} ${right ? "is-right" : ""} ${wrong ? "is-wrong g-shake" : ""}`}
            >
              {reveal && <i className="g-answer-fill" style={{ width: `${Math.round(share * 100)}%` }} aria-hidden />}
              <span className="g-answer-letter">{right ? <Check className="h-4 w-4" /> : wrong ? <X className="h-4 w-4" /> : LETTERS[i]}</span>
              <span className="relative min-w-0 flex-1 text-left text-[16px] font-bold leading-snug">{o}</span>
              {reveal && <span className="relative text-[12px] font-bold tabular-nums g-dim">{qd?.picks?.[i] ?? 0}</span>}
            </button>
          );
        })}
      </div>

      <p className="mt-3 min-h-[2.75rem] text-center text-[13px]">
        {phase.state === "question"
          ? !inIt
            ? <span className="g-dim"><Eye className="mr-1 inline h-4 w-4" />{data.me.joined ? `You're out. You keep ${fmtPoints(data.me.got * data.perRound)} BB Points.` : "You're watching this one. Join before question 1 tomorrow."}</span>
            : mine !== null ? <span className="g-accent font-bold">Locked in.</span> : <span className="g-dim">Tap your answer.</span>
          : qd?.voided ? <span className="g-dim">This question was thrown out. Everyone still in moves on.</span>
          : outNow ? <span className="g-bad font-bold">{mine === null ? "No answer. " : ""}You're out. You keep {fmtPoints(round * data.perRound)} BB Points.</span>
          : inIt && mine === qd?.answer ? <span className="g-good font-bold">Right. {round + 1 >= data.rounds ? "That's all ten." : "Next question coming."}</span>
          : <span className="g-dim">{qd?.source ? `Source: ${qd.source}` : ""}</span>}
      </p>
    </GamesShell>
  );
}
