import { useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Timer } from "lucide-react";

import { APP_NAME } from "@/lib/app-config";
import { useAuth } from "@/lib/auth";
import { PredictShell, PredictSignedOut } from "@/components/predict/predict-shell";
import { pointsLabel } from "@/components/predict/bank";
import { miniHubQuery } from "@/lib/mini-queries";
import { startMiniRun, submitMiniRun, type MiniRunRow } from "@/lib/mini.functions";
import { MINI_DAILY_LIMIT, MINI_GAME_MAP, type MiniGame } from "@/lib/mini-config";
import { PREDICT_SPORTS } from "@/lib/predict-config";
import { sportConfig, type SportKey } from "@/lib/sports-config";

export const Route = createFileRoute("/predict/mini/$game")({
  validateSearch: (s: Record<string, unknown>) => ({ sport: (s["sport"] as SportKey) ?? "nfl" }),
  head: ({ params }) => {
    const name = MINI_GAME_MAP[params.game as MiniGame]?.name ?? "Mini game";
    return {
      meta: [
        { title: `${name} | ${APP_NAME}` },
        { name: "description", content: `Play ${name} — a short points game built off tonight's real slate.` },
        { property: "og:title", content: `${name} | ${APP_NAME}` },
        { property: "og:description", content: `Play ${name} on BB Sports.` },
        { property: "og:type", content: "website" },
        { name: "twitter:card", content: "summary" },
      ],
    };
  },
  component: PlayPage,
});

/* eslint-disable @typescript-eslint/no-explicit-any */

function PlayPage() {
  const { game } = Route.useParams();
  const search = Route.useSearch();
  const { user } = useAuth();
  const qc = useQueryClient();
  const navigate = useNavigate();

  const def = MINI_GAME_MAP[game as MiniGame];
  const [sport, setSport] = useState<SportKey>(search.sport);
  const [run, setRun] = useState<MiniRunRow | null>(null);
  const [answers, setAnswers] = useState<string[]>([]);
  const [done, setDone] = useState<MiniRunRow | null>(null);
  const [problem, setProblem] = useState<string | null>(null);

  const hub = useQuery({ ...miniHubQuery(), enabled: Boolean(user) });
  const balance = hub.data?.wallet.balance ?? 0;
  const used = hub.data?.used?.[game] ?? 0;
  const fee = def?.fee ?? 0;
  const openRun = (hub.data?.active ?? []).find((r) => r.game === game && r.status === "open") ?? null;
  const current = run ?? openRun;

  const start = useMutation({
    mutationFn: () => startMiniRun({ data: { game: game as MiniGame, sport } }),
    onSuccess: (res) => {
      setProblem(null);
      setRun(res.run);
      setAnswers([]);
      void qc.invalidateQueries({ queryKey: ["mini"] });
    },
    onError: (e: Error) => setProblem(e.message),
  });

  const submit = useMutation({
    mutationFn: () => submitMiniRun({ data: { runId: current!.id, answers } }),
    onSuccess: (res) => {
      void qc.invalidateQueries({ queryKey: ["mini"] });
      void qc.invalidateQueries({ queryKey: ["predict"] });
      if (res.instant) {
        setDone(res.run);
      } else {
        toast.success("Locked in. We'll grade it when the games finish.");
        void navigate({ to: "/predict/mini" });
      }
    },
    onError: (e: Error) => toast.error(e.message),
  });

  if (!user) {
    return (
      <PredictShell title={def?.name ?? "Mini game"}>
        <PredictSignedOut />
      </PredictShell>
    );
  }

  /* ------------------------------------------------------------- result */
  if (done) {
    const won = done.ptsDelta >= 0;
    return (
      <PredictShell title={def?.name ?? "Mini game"} back="/predict/mini">
        <div className="rounded-xl border border-border/70 bg-surface-2 p-5 text-center">
          <p className="font-display text-3xl uppercase">
            {done.correct}/{done.total}
          </p>
          <p className={`mt-1 font-display text-2xl ${won ? "text-emerald-400" : "text-rose-400"}`}>
            {won ? "+" : ""}
            {done.ptsDelta} pts
          </p>
          {done.capped && (
            <p className="mt-2 text-[12px] text-amber-300">Daily earn cap hit — extra return skipped.</p>
          )}
          <div className="mt-4 grid gap-2">
            <button
              type="button"
              onClick={() => {
                setDone(null);
                setRun(null);
                setAnswers([]);
              }}
              className="h-10 w-full rounded-md bg-primary text-[14px] font-semibold text-primary-foreground"
            >
              Play again
            </button>
            <button
              type="button"
              onClick={() => navigate({ to: "/predict/mini" })}
              className="h-10 w-full rounded-md bg-surface-3 text-[14px] font-semibold"
            >
              Back to Mini Games
            </button>
          </div>
        </div>
      </PredictShell>
    );
  }

  /* -------------------------------------------------------- entry screen */
  if (!current) {
    const short = balance < fee;
    const maxed = used >= MINI_DAILY_LIMIT;
    return (
      <PredictShell title={def?.name ?? "Mini game"} back="/predict/mini" subtitle={def?.hook}>
        <div className="space-y-3 pb-4">
          <div className="rounded-xl border border-border/70 bg-surface-2 p-4">
            <p className="font-display text-2xl uppercase leading-none">{def?.name ?? game}</p>
            <p className="mt-1 text-[12px] text-muted-foreground">{def?.hook}</p>
            <p className="mt-2 flex items-center gap-1 text-[11px] text-muted-foreground">
              <Timer className="h-3 w-3" /> {def?.seconds} · {fee} pts in · {def?.pays}
            </p>
            <p className="mt-2 text-[12px] text-muted-foreground">
              Your bank: <span className="font-semibold text-foreground">{pointsLabel(balance)} pts</span> · played{" "}
              {used}/{MINI_DAILY_LIMIT} today
            </p>
          </div>

          {game !== "hot_take" && (
            <div className="flex gap-1 overflow-x-auto">
              {PREDICT_SPORTS.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => {
                    setSport(s);
                    setProblem(null);
                  }}
                  className={`h-8 shrink-0 rounded-md px-3 text-[12px] font-semibold uppercase ${
                    sport === s ? "bg-primary text-primary-foreground" : "bg-surface-2 text-muted-foreground"
                  }`}
                >
                  {sportConfig(s).label}
                </button>
              ))}
            </div>
          )}

          {problem && (
            <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-[12px] text-amber-200">
              {problem}
              {game !== "hot_take" && <span> Try another sport above, or a different game.</span>}
            </div>
          )}

          {short ? (
            <div className="rounded-xl border border-border/70 bg-surface-1 p-3">
              <p className="text-[13px] font-semibold">You need {fee - balance} more pts to play this one.</p>
              <p className="mt-1 text-[12px] text-muted-foreground">
                Points come from your daily check-in, Free Picks and correct calls.
              </p>
              <div className="mt-2 grid gap-2">
                <Link
                  to="/predict"
                  className="flex h-10 items-center justify-center rounded-md bg-primary text-[13px] font-semibold text-primary-foreground"
                >
                  Earn points
                </Link>
                <Link
                  to="/predict/mini"
                  className="flex h-10 items-center justify-center rounded-md bg-surface-3 text-[13px] font-semibold"
                >
                  Cheaper games
                </Link>
              </div>
            </div>
          ) : (
            <button
              type="button"
              disabled={maxed || start.isPending}
              onClick={() => start.mutate()}
              className="h-11 w-full rounded-md bg-primary text-[14px] font-semibold text-primary-foreground disabled:bg-surface-3 disabled:text-muted-foreground"
            >
              {maxed ? "That's 15 today" : start.isPending ? "Dealing you in…" : `Play for ${fee} pts`}
            </button>
          )}
          <p className="text-center text-[11px] text-muted-foreground">
            The {fee} pts come out when you start. BB Points have no cash value.
          </p>
        </div>
      </PredictShell>
    );
  }

  /* --------------------------------------------------------- play screen */
  const prompt = (current.prompt ?? {}) as any;
  const isTrivia = current.game === "hot_take";
  const isStartSit = current.game === "start_sit";
  const questions: any[] = isStartSit ? [{}] : ((prompt.questions ?? []) as any[]);
  const ready = answers.filter(Boolean).length === questions.length;

  const pick = (i: number, key: string) => {
    const next = [...answers];
    next[i] = key;
    setAnswers(next);
  };

  return (
    <PredictShell title={def?.name ?? "Mini game"} back="/predict/mini" subtitle={`${current.entryFee} pts in`}>
      <div className="space-y-3 pb-4">
        {isStartSit ? (
          <div className="grid grid-cols-2 gap-2">
            {((prompt.players ?? []) as any[]).map((p, i) => (
              <button
                key={p.id}
                type="button"
                onClick={() => pick(0, i === 0 ? "a" : "b")}
                className={`rounded-xl border p-3 text-left ${
                  answers[0] === (i === 0 ? "a" : "b") ? "border-primary bg-primary/10" : "border-border bg-surface-2"
                }`}
              >
                <p className="font-display text-[15px] leading-tight">{p.name}</p>
                <p className="text-[11px] text-muted-foreground">
                  {p.team} {p.position ? `· ${p.position}` : ""}
                </p>
                <p className="mt-2 text-[11px] text-muted-foreground">Season avg {p.projected}</p>
                {p.yourGuy && <p className="mt-1 text-[10px] font-semibold text-primary">Your guy</p>}
              </button>
            ))}
          </div>
        ) : (
          questions.map((q: any, i) => (
            <div key={i} className="rounded-xl border border-border/70 bg-surface-2 p-3">
              <p className="text-[13px] font-semibold">{isTrivia ? q.question : q.title || q.text}</p>
              {!isTrivia && q.subtitle && <p className="text-[11px] text-muted-foreground">{q.subtitle}</p>}
              {!isTrivia && q.yourGuy && <p className="text-[10px] font-semibold text-primary">Your guy</p>}
              <div className={`mt-2 grid gap-2 ${isTrivia ? "grid-cols-1" : "grid-cols-2"}`}>
                {(isTrivia
                  ? (q.choices as string[]).map((c, ci) => ({ key: String(ci), label: c }))
                  : [
                      { key: "a", label: q.sideA },
                      { key: "b", label: q.sideB },
                    ]
                ).map((opt) => (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() => pick(i, opt.key)}
                    className={`rounded-lg border px-3 py-2 text-left text-[12px] font-semibold ${
                      answers[i] === opt.key ? "border-primary bg-primary/10" : "border-border bg-surface-1"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          ))
        )}

        <button
          type="button"
          disabled={!ready || submit.isPending}
          onClick={() => submit.mutate()}
          className="h-11 w-full rounded-md bg-primary text-[14px] font-semibold text-primary-foreground disabled:bg-surface-3 disabled:text-muted-foreground"
        >
          {ready ? "Lock in" : `Answer all ${questions.length}`}
        </button>
        <p className="text-center text-[11px] text-muted-foreground">
          Your entry is already in. Lock your answers before the games start.
        </p>
      </div>
    </PredictShell>
  );
}
