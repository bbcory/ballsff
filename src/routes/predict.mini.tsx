import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { APP_NAME } from "@/lib/app-config";
import { useAuth } from "@/lib/auth";
import { PredictShell, PredictSignedOut } from "@/components/predict/predict-shell";
import { miniHistoryQuery, walletQuery } from "@/lib/predict-queries";
import { MINI_GAMES, PREDICT_SPORTS } from "@/lib/predict-config";
import { startMiniGame, submitMiniGame } from "@/lib/predict.functions";
import { sportConfig, type SportKey } from "@/lib/sports-config";
import { pointsLabel } from "@/components/predict/bank";

export const Route = createFileRoute("/predict/mini")({
  head: () => ({
    meta: [
      { title: `Mini Games | ${APP_NAME}` },
      { name: "description", content: "Quick Snap, Drive and Hot Take — short points games you can run any day." },
      { property: "og:title", content: `Mini Games | ${APP_NAME}` },
      { property: "og:description", content: "Three short games. Points on the line, nothing else." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: MiniGamesPage,
});

interface RunQuestion {
  marketId?: string;
  key?: string;
  title?: string;
  text?: string;
  subtitle?: string;
  sideA: string;
  sideB: string;
}

interface TriviaQuestion {
  id: string;
  question: string;
  choices: string[];
  answer: number;
}

/* eslint-disable @typescript-eslint/no-explicit-any */
function MiniGamesPage() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [sport, setSport] = useState<SportKey>("nfl");
  const [run, setRun] = useState<any | null>(null);
  const [answers, setAnswers] = useState<string[]>([]);

  const wallet = useQuery({ ...walletQuery(), enabled: Boolean(user) });
  const history = useQuery({ ...miniHistoryQuery(), enabled: Boolean(user) });

  const start = useMutation({
    mutationFn: (game: "quick_snap" | "drive" | "hot_take") => startMiniGame({ data: { game, sport } }),
    onSuccess: (res) => {
      setRun(res.run);
      setAnswers([]);
      void qc.invalidateQueries({ queryKey: ["predict"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const submit = useMutation({
    mutationFn: () => submitMiniGame({ data: { runId: run.id, answers } }),
    onSuccess: (res) => {
      toast.success(
        res.instant ? `${res.correct} of ${res.total} right.` : "Locked in. We'll grade it when the game ends.",
      );
      setRun(null);
      setAnswers([]);
      void qc.invalidateQueries({ queryKey: ["predict"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  if (!user) {
    return (
      <PredictShell title="Mini games">
        <PredictSignedOut />
      </PredictShell>
    );
  }

  if (run) {
    const isTrivia = run.game_type === "hot_take";
    const questions: (RunQuestion | TriviaQuestion)[] = isTrivia
      ? ((run.prompt?.questions ?? []) as TriviaQuestion[])
      : ((run.prompt?.questions ?? []) as RunQuestion[]);
    const ready = answers.filter(Boolean).length === questions.length;

    return (
      <PredictShell title={run.game_type === "quick_snap" ? "Quick Snap" : isTrivia ? "Hot Take" : "Drive"}>
        <div className="space-y-3">
          {questions.map((q: any, i) => (
            <div key={i} className="rounded-xl border border-border/70 bg-surface-2 p-3">
              <p className="text-[13px] font-semibold">{isTrivia ? q.question : q.title || q.text}</p>
              {!isTrivia && q.subtitle && <p className="text-[11px] text-muted-foreground">{q.subtitle}</p>}
              <div className={`mt-2 grid gap-2 ${isTrivia ? "grid-cols-1" : "grid-cols-2"}`}>
                {(isTrivia
                  ? q.choices.map((c: string, ci: number) => ({ key: String(ci), label: c }))
                  : [
                      { key: "a", label: q.sideA },
                      { key: "b", label: q.sideB },
                    ]
                ).map((opt: { key: string; label: string }) => (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() => {
                      const next = [...answers];
                      next[i] = opt.key;
                      setAnswers(next);
                    }}
                    className={`rounded-lg border px-3 py-2 text-left text-[12px] font-semibold ${
                      answers[i] === opt.key ? "border-primary bg-primary/10" : "border-border bg-surface-1"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          ))}
          <button
            type="button"
            disabled={!ready || submit.isPending}
            onClick={() => submit.mutate()}
            className="h-11 w-full rounded-md bg-primary text-[14px] font-semibold text-primary-foreground disabled:bg-surface-3 disabled:text-muted-foreground"
          >
            {ready ? "Submit" : `Answer all ${questions.length}`}
          </button>
          <button
            type="button"
            onClick={() => setRun(null)}
            className="h-9 w-full text-[12px] text-muted-foreground"
          >
            Finish later
          </button>
        </div>
      </PredictShell>
    );
  }

  return (
    <PredictShell title="Mini games" subtitle="Short games, quick points">
      <div className="space-y-3">
        {wallet.data && (
          <p className="text-[12px] text-muted-foreground">
            Balance {pointsLabel(wallet.data.balance)} · five runs of each game per day
          </p>
        )}

        <div className="flex gap-1 overflow-x-auto">
          {PREDICT_SPORTS.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setSport(s)}
              className={`h-8 shrink-0 rounded-md px-3 text-[12px] font-semibold uppercase ${
                sport === s ? "bg-primary text-primary-foreground" : "bg-surface-2 text-muted-foreground"
              }`}
            >
              {sportConfig(s).label}
            </button>
          ))}
        </div>

        {MINI_GAMES.map((g) => (
          <div key={g.key} className="rounded-xl border border-border/70 bg-surface-2 p-3">
            <div className="flex items-center gap-2">
              <p className="flex-1 font-display text-[16px] uppercase">{g.name}</p>
              <span className="text-[11px] text-muted-foreground">{g.fee} pts in</span>
            </div>
            <p className="mt-1 text-[12px] text-muted-foreground">{g.blurb}</p>
            <button
              type="button"
              disabled={start.isPending}
              onClick={() => start.mutate(g.key)}
              className="mt-2 h-9 w-full rounded-md bg-primary text-[12px] font-semibold text-primary-foreground disabled:opacity-60"
            >
              Play
            </button>
          </div>
        ))}

        {(history.data ?? []).length > 0 && (
          <div className="rounded-xl border border-border/70 bg-surface-1 p-3">
            <p className="mb-2 text-[11px] uppercase text-muted-foreground">Recent runs</p>
            <div className="space-y-1.5">
              {(history.data ?? []).slice(0, 8).map((r: any) => (
                <div key={r.id} className="flex items-center gap-2 text-[12px]">
                  <span className="flex-1 truncate capitalize">{String(r.game_type).replace("_", " ")}</span>
                  <span className="text-muted-foreground">
                    {r.status === "graded" ? `${r.correct}/${r.total}` : "pending"}
                  </span>
                  <span className={r.pts_delta >= 0 ? "text-emerald-400" : "text-rose-400"}>
                    {r.pts_delta >= 0 ? "+" : ""}
                    {r.pts_delta}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </PredictShell>
  );
}
