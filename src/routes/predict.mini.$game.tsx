import { useEffect, useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { APP_NAME } from "@/lib/app-config";
import { useAuth } from "@/lib/auth";
import { PredictShell, PredictSignedOut } from "@/components/predict/predict-shell";
import { miniHubQuery } from "@/lib/mini-queries";
import { startMiniRun, submitMiniRun, type MiniRunRow } from "@/lib/mini.functions";
import { MINI_GAME_MAP, type MiniGame } from "@/lib/mini-config";
import type { SportKey } from "@/lib/sports-config";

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
  const { sport } = Route.useSearch();
  const { user } = useAuth();
  const qc = useQueryClient();
  const navigate = useNavigate();

  const def = MINI_GAME_MAP[game as MiniGame];
  const [run, setRun] = useState<MiniRunRow | null>(null);
  const [answers, setAnswers] = useState<string[]>([]);
  const [done, setDone] = useState<MiniRunRow | null>(null);

  const hub = useQuery({ ...miniHubQuery(), enabled: Boolean(user) });

  const start = useMutation({
    mutationFn: () => startMiniRun({ data: { game: game as MiniGame, sport } }),
    onSuccess: (res) => {
      setRun(res.run);
      setAnswers([]);
    },
    onError: (e: Error) => {
      toast.error(e.message);
      void navigate({ to: "/predict/mini" });
    },
  });

  const submit = useMutation({
    mutationFn: () => submitMiniRun({ data: { runId: run!.id, answers } }),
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

  // Resume anything already open for this game, otherwise take the entry.
  useEffect(() => {
    if (!user || run || start.isPending || start.isSuccess || start.isError) return;
    const open = (hub.data?.active ?? []).find((r) => r.game === game && r.status === "open");
    if (open) {
      setRun(open);
      return;
    }
    if (hub.isSuccess) start.mutate();
  }, [user, run, hub.data, hub.isSuccess, game, start]);

  if (!user) {
    return (
      <PredictShell title={def?.name ?? "Mini game"}>
        <PredictSignedOut />
      </PredictShell>
    );
  }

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
          <button
            type="button"
            onClick={() => navigate({ to: "/predict/mini" })}
            className="mt-4 h-10 w-full rounded-md bg-primary text-[14px] font-semibold text-primary-foreground"
          >
            Back to Mini Games
          </button>
        </div>
      </PredictShell>
    );
  }

  if (!run) {
    return (
      <PredictShell title={def?.name ?? "Mini game"} back="/predict/mini">
        <p className="py-10 text-center text-[13px] text-muted-foreground">Building your questions…</p>
      </PredictShell>
    );
  }

  const prompt = (run.prompt ?? {}) as any;
  const isTrivia = run.game === "hot_take";
  const isStartSit = run.game === "start_sit";
  const questions: any[] = isStartSit ? [{}] : ((prompt.questions ?? []) as any[]);
  const ready = answers.filter(Boolean).length === questions.length;

  const pick = (i: number, key: string) => {
    const next = [...answers];
    next[i] = key;
    setAnswers(next);
  };

  return (
    <PredictShell title={def?.name ?? "Mini game"} back="/predict/mini" subtitle={`${run.entryFee} pts in`}>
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
