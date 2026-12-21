import { useMemo } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Copy, Trophy } from "lucide-react";
import { toast } from "sonner";

import { APP_NAME } from "@/lib/app-config";
import { useAuth } from "@/lib/auth";
import { duelMove, duelQuery, type DuelView } from "@/lib/games-duel.functions";
import { player, row, teamSeason, type PackIndex } from "@/lib/games/pack";
import { builderVersion, rawSkillText, rowSkills, skillRating, skillWeights } from "@/lib/games/builder";
import { duelState, openSkills, type DuelState } from "@/lib/games/duel";
import { ratingCache } from "@/lib/games/ratings";
import { Face, GamesShell, PackGate, confetti, sfx, rememberReturn } from "@/components/games/kit";
import { rowLabel } from "@/components/games/stat-lines";

export const Route = createFileRoute("/games/duel/$id")({
  head: () => ({ meta: [{ title: `1v1 | ${APP_NAME}` }] }),
  component: DuelScreen,
});

function DuelScreen() {
  const { id } = Route.useParams();
  const { user } = useAuth();
  const q = useQuery({ ...duelQuery(id), enabled: Boolean(user), refetchInterval: (query) => (query.state.data?.status === "done" ? false : 3000) });
  return (
    <GamesShell title="1v1" game="duel">
      {!user ? (
        <Link to="/login" onClick={rememberReturn} className="g-btn mt-6 w-full">Sign in to play</Link>
      ) : !q.data ? (
        <p className="mt-10 text-center g-dim">{q.error instanceof Error ? q.error.message : "Loading the duel…"}</p>
      ) : (
        <PackGate sport={q.data.sport}>{(index) => <Match index={index} duel={q.data!} />}</PackGate>
      )}
    </GamesShell>
  );
}

function overallOf(index: PackIndex, version: string, taken: DuelState["a"]): number {
  const v = builderVersion(index.pack.sport, version);
  if (!v) return 0;
  const w = skillWeights(index, v, ratingCache(index).value);
  let s = 0;
  let t = 0;
  v.skills.forEach((sk, k) => {
    const got = taken[sk.key];
    if (!got) return;
    s += (w[k] ?? 0.2) * got.pct;
    t += w[k] ?? 0.2;
  });
  return t > 0 ? Math.round(40 + 59 * Math.pow(s / t, 0.9)) : 0;
}

function Match({ index, duel }: { index: PackIndex; duel: DuelView }) {
  const qc = useQueryClient();
  const v = builderVersion(index.pack.sport, duel.version);
  const state = useMemo(() => duelState(index, duel.version, duel.seed, duel.moves), [index, duel.version, duel.seed, duel.moves]);
  const move = useMutation({
    mutationFn: (skill: string) => duelMove({ data: { id: duel.id, skill, at: duel.moves.length } }),
    onSuccess: (d) => {
      sfx("lock");
      qc.setQueryData(["games", "duel", duel.id], d);
      if (d.status === "done" && d.winner === d.side) {
        confetti();
        sfx("horn");
      }
    },
    onError: (e) => {
      sfx("buzz");
      toast.error(e instanceof Error ? e.message : "That move didn't go through");
      void qc.invalidateQueries({ queryKey: ["games", "duel", duel.id] });
    },
  });
  if (!v) return null;
  const me = duel.side;
  const mine = me === "a" ? state.a : state.b;
  const theirs = me === "a" ? state.b : state.a;
  const myOvr = overallOf(index, duel.version, mine);
  const theirOvr = overallOf(index, duel.version, theirs);
  const tug = myOvr + theirOvr > 0 ? myOvr / (myOvr + theirOvr) : 0.5;
  const myTurn = !state.done && state.turn === me && duel.status === "active";
  const board = state.spins[state.spin] ?? -1;
  const open = myTurn ? openSkills(index, state, me) : [];
  const takenThisSpin = state.moves.slice(state.spin * 2).map((m) => m.skill);

  if (duel.status === "waiting")
    return (
      <div className="g-panel mt-4 p-6 text-center g-rise">
        <p className="g-title text-4xl g-chrome">Waiting for a rival</p>
        <p className="mt-2 text-sm g-dim">Share this code. The first person to join plays you.</p>
        <button
          type="button"
          className="g-btn mt-4 w-full font-mono tracking-[0.3em]"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(`https://bbsports.app/games/duel?code=${duel.code}`);
              toast.success("Invite link copied");
            } catch {
              toast(duel.code);
            }
          }}
        >
          <Copy className="h-5 w-5" /> {duel.code}
        </button>
      </div>
    );

  const result = duel.result as null | { overallA: number; overallB: number; winsA: number; winsB: number; games: Array<{ a: number; b: number }> };

  return (
    <div className="space-y-3">
      {/* Split header + tug of war */}
      <div className="relative overflow-hidden rounded-[1.3rem] g-panel !p-0">
        <div className="flex">
          <div className="flex-1 bg-[color:var(--ga)]/30 p-3">
            <p className="text-[10px] font-extrabold uppercase tracking-[0.2em] g-dim">You</p>
            <p className="truncate font-display text-xl">{duel.me.name}</p>
            <p className="g-title text-4xl">{myOvr || "--"}</p>
          </div>
          <div className="flex-1 bg-[color:var(--gb)]/30 p-3 text-right">
            <p className="text-[10px] font-extrabold uppercase tracking-[0.2em] g-dim">Rival</p>
            <p className="truncate font-display text-xl">{duel.rival?.name ?? "—"}</p>
            <p className="g-title text-4xl">{theirOvr || "--"}</p>
          </div>
        </div>
        <div className="flex h-2">
          <div className="bg-[color:var(--ga)] transition-all duration-700" style={{ width: `${tug * 100}%` }} />
          <div className="flex-1 bg-[color:var(--gb)]" />
        </div>
      </div>

      {duel.status === "done" && result ? (
        <div className="g-panel p-4 text-center g-rise">
          <p className={`g-title g-title-xl ${duel.winner === me ? "g-chrome" : "g-bad"}`}>{duel.winner === me ? "You win" : "You lose"}</p>
          <p className="font-display text-2xl">
            {me === "a" ? `${result.winsA}-${result.winsB}` : `${result.winsB}-${result.winsA}`} in the series
          </p>
          <div className="mt-3 grid grid-cols-7 gap-1">
            {result.games.map((g, i) => {
              const us = me === "a" ? g.a : g.b;
              const them = me === "a" ? g.b : g.a;
              return (
                <div key={i} className={`rounded-lg p-1 ${us > them ? "g-tile-good" : "g-tile-bad"}`}>
                  <p className="text-[9px] font-bold">G{i + 1}</p>
                  <p className="font-display text-[13px] leading-none">{us}</p>
                  <p className="font-display text-[13px] leading-none opacity-70">{them}</p>
                </div>
              );
            })}
          </div>
          <Link to="/games/play" search={{ kind: "builder", code: undefined }} className="g-btn mt-4 w-full">
            <Trophy className="h-5 w-5" /> Another duel
          </Link>
        </div>
      ) : (
        board >= 0 && (
          <div className="g-panel p-3">
            {(() => {
              const r = row(index, board);
              const t = teamSeason(index, r.ts);
              const skills = rowSkills(index, v, board);
              return (
                <>
                  <div className="flex items-center gap-3">
                    <Face index={index} p={r.p} color={index.pack.teams[t.t]?.c} size={54} />
                    <div className="min-w-0 flex-1">
                      <p className="text-[10px] font-extrabold uppercase tracking-[0.2em] g-dim">Spin {state.spin + 1} of {v.skills.length}</p>
                      <p className="truncate g-title text-3xl leading-none">{player(index, r.p).n}</p>
                      <p className="text-[12px] g-dim">{rowLabel(index, board)}</p>
                    </div>
                  </div>
                  <p className={`mt-2 text-center font-display text-xl ${myTurn ? "g-accent" : "g-dim"}`}>{myTurn ? "Your pick" : "Their pick — hang tight"}</p>
                  <div className="mt-2 grid grid-cols-2 gap-1.5">
                    {v.skills.map((s, k) => {
                      const rating = skillRating(skills[k] ?? 0.5);
                      const goneThisSpin = takenThisSpin.includes(s.key);
                      const can = open.includes(s.key);
                      return (
                        <button
                          key={s.key}
                          type="button"
                          disabled={!can || move.isPending}
                          onClick={() => move.mutate(s.key)}
                          className={`relative flex items-center justify-between rounded-xl p-2 text-left ${can ? "g-panel-2 ring-1 ring-[color:var(--ga)]/50" : "g-panel-2 opacity-40"}`}
                        >
                          <span>
                            <span className={`block text-[12px] font-bold ${goneThisSpin ? "line-through" : ""}`}>{s.label}</span>
                            <span className="block text-[10px] g-dim">{rawSkillText(index, v, board, k)} {s.unit}</span>
                          </span>
                          <span className="font-display text-2xl">{rating}</span>
                        </button>
                      );
                    })}
                  </div>
                </>
              );
            })()}
          </div>
        )
      )}

      {/* Both builds */}
      <div className="grid grid-cols-2 gap-2">
        {[
          { label: "Your build", taken: mine },
          { label: "Rival build", taken: theirs },
        ].map((b) => (
          <div key={b.label} className="g-blueprint p-2">
            <p className="text-[10px] font-extrabold uppercase tracking-[0.2em]">{b.label}</p>
            <ul className="mt-1 space-y-0.5">
              {v.skills.map((s) => (
                <li key={s.key} className="flex justify-between text-[11px]">
                  <span>{s.label}</span>
                  <span className="font-display text-sm">{b.taken[s.key] ? skillRating(b.taken[s.key]!.pct) : "—"}</span>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </div>
  );
}
