/**
 * Rebuild — League extras: the news feed, awards and races, the record book,
 * and history (your team's seasons, Rings of Honor, the Hall of Fame).
 */
import { useState } from "react";
import { toast } from "sonner";
import { AWARD_LABEL, awardRace, coachRace, execRace, SEASON_AWARDS, type AwardKind } from "@/lib/rebuild/awards";
import { latestNews, NEWS_LABEL, type NewsItem } from "@/lib/rebuild/news";
import { chasers, hofFinalists, induct, RECORD_DEFS, teamHistory, type RecordScope } from "@/lib/rebuild/records";
import { SEASON_OVER, type RebuildSave } from "@/lib/rebuild/season";
import { Panel, Segmented, TeamMark, recordText } from "./kit";

type Update = (fn: (s: RebuildSave) => void) => void;

const fmt = (v: number) => (Number.isInteger(v) ? v.toLocaleString("en-US") : v.toFixed(1));

// ---------------------------------------------------------------- news

export function NewsView({ save, openPlayer }: { save: RebuildSave; openPlayer: (id: string) => void }) {
  const [only, setOnly] = useState<"all" | "mine">("all");
  const [n, setN] = useState(40);
  const items = latestNews(save, n, only === "mine" ? (x) => !!x.t?.includes(save.team) : undefined);
  return (
    <div className="space-y-3">
      <Segmented
        value={only}
        onChange={setOnly}
        options={[
          { v: "all", label: "Around the league" },
          { v: "mine", label: "Your team" },
        ]}
      />
      {items.length === 0 && <Panel>No headlines yet. Play a week.</Panel>}
      <div className="space-y-1.5">
        {items.map((x, i) => (
          <NewsRow key={`${x.s}-${x.w}-${i}`} save={save} n={x} openPlayer={openPlayer} />
        ))}
      </div>
      {items.length >= n && (
        <button type="button" onClick={() => setN((v) => v + 40)} className="h-10 w-full rounded-xl border border-border bg-surface text-sm font-semibold">
          Show more
        </button>
      )}
    </div>
  );
}

export function NewsRow({ save, n, openPlayer }: { save: RebuildSave; n: NewsItem; openPlayer: (id: string) => void }) {
  const t = n.t?.[0] != null ? save.teams[n.t[0]] : undefined;
  const pid = n.p?.[0];
  const when = n.w === 0 ? `${n.s} offseason` : n.w >= 19 ? `${n.s} playoffs` : `${n.s} · Wk ${n.w}`;
  return (
    <button type="button" disabled={!pid} onClick={() => pid && openPlayer(pid)} className={`flex w-full items-start gap-2.5 rounded-xl px-3 py-2.5 text-left ${n.big ? "border border-primary/40 bg-primary/5" : "bg-surface"}`}>
      {t ? <TeamMark team={t} size={28} /> : <span className="h-7 w-7 shrink-0 rounded-lg bg-surface-2" />}
      <span className="min-w-0 flex-1">
        <span className="block text-[11px] font-semibold uppercase text-muted-foreground">
          {NEWS_LABEL[n.k]} · {when}
        </span>
        <span className={`block text-sm ${n.big ? "font-semibold" : ""}`}>{n.txt}</span>
      </span>
    </button>
  );
}

// ---------------------------------------------------------------- awards

export function AwardsView({ save, openPlayer }: { save: RebuildSave; openPlayer: (id: string) => void }) {
  const [mode, setMode] = useState<"race" | "past">(save.week >= SEASON_OVER || save.off ? "past" : "race");
  return (
    <div className="space-y-3">
      <Segmented
        value={mode}
        onChange={setMode}
        options={[
          { v: "race", label: "This season's races" },
          { v: "past", label: "Winners" },
        ]}
      />
      {mode === "race" ? <Races save={save} openPlayer={openPlayer} /> : <Winners save={save} openPlayer={openPlayer} />}
    </div>
  );
}

function Races({ save, openPlayer }: { save: RebuildSave; openPlayer: (id: string) => void }) {
  if (save.week === 0 || save.off) return <Panel>The races start when the season does.</Panel>;
  const week = save.awards.filter((a) => a.s === save.season && a.w != null).sort((a, b) => (b.w ?? 0) - (a.w ?? 0));
  const lastWeek = week[0]?.w;
  return (
    <div className="space-y-3">
      {lastWeek != null && (
        <Panel title={`Players of the Week · Week ${lastWeek}`}>
          <div className="space-y-1.5">
            {week
              .filter((a) => a.w === lastWeek)
              .map((a) => (
                <button key={a.k} type="button" onClick={() => openPlayer(a.id)} className="flex w-full items-center gap-2 rounded-lg bg-surface-2 px-2 py-1.5 text-left text-sm">
                  <TeamMark team={save.teams[a.t]} size={22} />
                  <span className="min-w-0 flex-1">
                    <span className="block text-[11px] text-muted-foreground">{AWARD_LABEL[a.k]}</span>
                    <span className="block truncate font-semibold">{a.n}</span>
                    <span className="block truncate text-xs text-muted-foreground">{a.why}</span>
                  </span>
                </button>
              ))}
          </div>
        </Panel>
      )}
      {(["mvp", "opoy", "dpoy", "oroy", "droy", "cpoy"] as AwardKind[]).map((k) => {
        const rows = awardRace(save, k, 5);
        return (
          <Panel key={k} title={AWARD_LABEL[k]}>
            {rows.length === 0 && <p className="text-sm text-muted-foreground">No one qualifies yet.</p>}
            <div className="space-y-1">
              {rows.map((r, i) => (
                <button key={r.id} type="button" onClick={() => openPlayer(r.id)} className={`flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-sm ${r.t === save.team ? "bg-primary/10" : ""}`}>
                  <span className="w-4 text-center font-display tabular-nums text-muted-foreground">{i + 1}</span>
                  <TeamMark team={save.teams[r.t]} size={22} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold">
                      {r.n} <span className="font-normal text-muted-foreground">· {r.pos}</span>
                    </span>
                    <span className="block truncate text-xs text-muted-foreground">{r.why}</span>
                  </span>
                  {i === 0 && <span className="text-[11px] font-semibold text-primary">Leader</span>}
                </button>
              ))}
            </div>
          </Panel>
        );
      })}
      <Panel title="Coach of the Year">
        {coachRace(save, 4).map((r, i) => (
          <div key={r.t} className="flex items-center gap-2 py-1 text-sm">
            <span className="w-4 text-center font-display text-muted-foreground">{i + 1}</span>
            <TeamMark team={save.teams[r.t]} size={22} />
            <span className="min-w-0 flex-1 truncate">
              <span className="font-semibold">{r.n}</span> <span className="text-xs text-muted-foreground">· {r.why}</span>
            </span>
          </div>
        ))}
      </Panel>
      <Panel title="Executive of the Year">
        {execRace(save, 4).map((r, i) => (
          <div key={r.t} className="flex items-center gap-2 py-1 text-sm">
            <span className="w-4 text-center font-display text-muted-foreground">{i + 1}</span>
            <TeamMark team={save.teams[r.t]} size={22} />
            <span className="min-w-0 flex-1 truncate">
              <span className="font-semibold">{r.t === save.team ? "You" : `${save.teams[r.t]?.nick} GM`}</span> <span className="text-xs text-muted-foreground">· {r.why}</span>
            </span>
          </div>
        ))}
      </Panel>
    </div>
  );
}

function Winners({ save, openPlayer }: { save: RebuildSave; openPlayer: (id: string) => void }) {
  const seasons = [...new Set(save.awards.filter((a) => SEASON_AWARDS.includes(a.k)).map((a) => a.s))].sort((a, b) => b - a);
  const [s, setS] = useState(seasons[0] ?? save.season);
  if (!seasons.length) return <Panel>Season awards are handed out when a season ends.</Panel>;
  const rows = save.awards.filter((a) => a.s === s);
  return (
    <div className="space-y-3">
      <div className="-mx-3 flex gap-1.5 overflow-x-auto px-3">
        {seasons.map((y) => (
          <button key={y} type="button" onClick={() => setS(y)} className={`h-8 shrink-0 rounded-full px-3 text-sm font-semibold ${y === s ? "bg-primary text-primary-foreground" : "bg-surface-2 text-muted-foreground"}`}>
            {y}
          </button>
        ))}
      </div>
      <Panel title={`${s} awards`}>
        <div className="space-y-1.5">
          {SEASON_AWARDS.map((k) => {
            const a = rows.find((x) => x.k === k);
            if (!a) return null;
            return (
              <button key={k} type="button" disabled={!a.id || k === "coy"} onClick={() => a.id && k !== "coy" && openPlayer(a.id)} className={`flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-sm ${a.t === save.team ? "bg-primary/10" : "bg-surface-2"}`}>
                <TeamMark team={save.teams[a.t]} size={24} />
                <span className="min-w-0 flex-1">
                  <span className="block text-[11px] text-muted-foreground">{AWARD_LABEL[k]}</span>
                  <span className="block truncate font-semibold">{a.n}</span>
                  {a.why && <span className="block truncate text-xs text-muted-foreground">{a.why}</span>}
                </span>
              </button>
            );
          })}
        </div>
      </Panel>
      <Panel title="First-team All-Pro">
        <div className="grid grid-cols-1 gap-1">
          {rows
            .filter((a) => a.k === "ap1")
            .map((a) => (
              <button key={a.id} type="button" onClick={() => openPlayer(a.id)} className={`flex items-center gap-2 rounded-lg px-2 py-1 text-left text-sm ${a.t === save.team ? "bg-primary/10" : ""}`}>
                <span className="w-10 text-xs font-semibold text-muted-foreground">{a.pos}</span>
                <TeamMark team={save.teams[a.t]} size={20} />
                <span className="min-w-0 flex-1 truncate">{a.n}</span>
              </button>
            ))}
        </div>
      </Panel>
    </div>
  );
}

// ---------------------------------------------------------------- records

export function RecordsView({ save, openPlayer }: { save: RebuildSave; openPlayer: (id: string) => void }) {
  const [scope, setScope] = useState<RecordScope>("season");
  return (
    <div className="space-y-3">
      <Segmented
        value={scope}
        onChange={setScope}
        options={[
          { v: "game", label: "Game" },
          { v: "season", label: "Season" },
          { v: "career", label: "Career" },
        ]}
      />
      <p className="px-1 text-xs text-muted-foreground">
        The NFL's real regular-season records when this league started. Career totals count each player's real career before the save (2004 on) plus everything since.
      </p>
      {RECORD_DEFS.filter((d) => d.scope === scope).map((d) => {
        const r = save.records[d.k] ?? { ...d.real };
        const chase = chasers(save, d, 3);
        return (
          <Panel key={d.k} title={d.label}>
            <button type="button" disabled={!r.id} onClick={() => r.id && openPlayer(r.id)} className={`flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left ${r.id ? "border border-primary/40 bg-primary/5" : "bg-surface-2"}`}>
              <span className="font-display text-2xl tabular-nums">{fmt(r.v)}</span>
              <span className="min-w-0 flex-1">
                <span className="block truncate font-semibold">{r.n}</span>
                <span className="block text-xs text-muted-foreground">
                  {r.y}
                  {r.id && r.t != null ? ` · ${save.teams[r.t]?.nick} · set in this league` : ""}
                </span>
              </span>
            </button>
            {r.prev && <p className="mt-1 px-1 text-xs text-muted-foreground">Broke {r.prev.n}'s {fmt(r.prev.v)} ({r.prev.y}).</p>}
            {chase.length > 0 && (
              <div className="mt-2 space-y-0.5">
                <div className="px-1 text-[11px] font-semibold uppercase text-muted-foreground">{scope === "season" ? "This season" : "Active leaders"}</div>
                {chase.map((c) => (
                  <button key={c.p.id} type="button" onClick={() => openPlayer(c.p.id)} className="flex w-full items-center gap-2 px-1 py-0.5 text-left text-sm">
                    <TeamMark team={save.teams[c.p.t]} size={18} />
                    <span className="min-w-0 flex-1 truncate">{c.p.n}</span>
                    <span className="tabular-nums">{fmt(c.v)}</span>
                    <span className="w-12 text-right text-[11px] tabular-nums text-muted-foreground">{Math.round((c.v / r.v) * 100)}%</span>
                  </button>
                ))}
              </div>
            )}
          </Panel>
        );
      })}
    </div>
  );
}

// ---------------------------------------------------------------- history

export function HistoryView({ save, update, openPlayer }: { save: RebuildSave; update: Update; openPlayer: (id: string) => void }) {
  const [mode, setMode] = useState<"team" | "hof">("team");
  return (
    <div className="space-y-3">
      <Segmented
        value={mode}
        onChange={setMode}
        options={[
          { v: "team", label: "Your team" },
          { v: "hof", label: "Hall of Fame" },
        ]}
      />
      {mode === "team" ? <TeamHistory save={save} update={update} openPlayer={openPlayer} /> : <Hof save={save} />}
    </div>
  );
}

function TeamHistory({ save, update, openPlayer }: { save: RebuildSave; update: Update; openPlayer: (id: string) => void }) {
  const h = teamHistory(save, save.team);
  const team = save.teams[save.team];
  const eligible = save.retired
    .filter((r) => (save.career?.[r.id] ?? []).some((c) => c.t === save.team) && !h.ring.some((x) => x.id === r.id))
    .map((r) => ({ r, seasons: (save.career?.[r.id] ?? []).filter((c) => c.t === save.team).length }))
    .filter((x) => x.seasons >= 3 || x.r.best >= 85)
    .sort((a, b) => b.seasons - a.seasons || b.r.best - a.r.best)
    .slice(0, 8);
  const FIN = ["Missed playoffs", "Lost Wild Card", "Lost Divisional", "Lost Conference", "Lost Super Bowl", "Won Super Bowl"];
  return (
    <>
      <Panel title={`${team?.n} in this league`}>
        <div className="grid grid-cols-3 gap-2 text-center">
          <Big label="Record" v={recordText(h.w, h.l, 0)} />
          <Big label="Playoffs" v={String(h.playoffs)} />
          <Big label="Titles" v={String(h.titles.length)} />
        </div>
        {h.titles.length > 0 && <p className="mt-2 text-sm">Super Bowl wins: {h.titles.join(", ")}</p>}
        {h.seasons.length === 0 && <p className="mt-2 text-sm text-muted-foreground">Seasons show up here once one is finished.</p>}
        <div className="mt-2 space-y-1">
          {h.seasons.map((x) => (
            <div key={x.s} className={`flex items-center gap-2 rounded-lg px-2 py-1.5 text-sm ${x.champ ? "bg-primary/10 font-semibold" : "bg-surface-2"}`}>
              <span className="w-12 tabular-nums text-muted-foreground">{x.s}</span>
              <span className="w-14 tabular-nums">{recordText(x.w, x.l, x.ties)}</span>
              <span className="flex-1 truncate text-xs">{FIN[x.finish]}</span>
            </div>
          ))}
        </div>
      </Panel>
      {h.awards.length > 0 && (
        <Panel title="Award winners">
          {h.awards.map((a, i) => (
            <div key={i} className="flex items-center gap-2 py-0.5 text-sm">
              <span className="w-12 tabular-nums text-muted-foreground">{a.s}</span>
              <span className="min-w-0 flex-1 truncate">
                <span className="font-semibold">{a.n}</span> · {a.label}
              </span>
            </div>
          ))}
        </Panel>
      )}
      <Panel title="Ring of Honor">
        {h.ring.length === 0 && <p className="text-sm text-muted-foreground">No one yet. Retired players who played for you can be inducted below.</p>}
        {h.ring.map((r) => (
          <button key={r.id} type="button" onClick={() => openPlayer(r.id)} className="flex w-full items-center gap-2 py-1 text-left text-sm">
            <span className="w-12 tabular-nums text-muted-foreground">{r.s}</span>
            <span className="flex-1 truncate font-semibold">{r.n}</span>
            <span className="text-xs text-muted-foreground">{r.p}</span>
          </button>
        ))}
        {eligible.length > 0 && (
          <div className="mt-3 border-t border-border pt-2">
            <div className="mb-1 text-[11px] font-semibold uppercase text-muted-foreground">Retired players you can induct</div>
            {eligible.map(({ r, seasons }) => (
              <div key={r.id} className="flex items-center gap-2 py-1 text-sm">
                <span className="min-w-0 flex-1 truncate">
                  {r.n} <span className="text-xs text-muted-foreground">· {r.p} · {seasons} season{seasons === 1 ? "" : "s"} here · best {r.best}</span>
                </span>
                <button
                  type="button"
                  onClick={() =>
                    update((s) => {
                      const res = induct(s, r.id);
                      if (!res.ok) toast.error(res.why ?? "Couldn't induct him.");
                      else toast.success(`${r.n} joins your Ring of Honor`);
                    })
                  }
                  className="rounded-lg bg-primary px-2.5 py-1 text-xs font-semibold text-primary-foreground"
                >
                  Induct
                </button>
              </div>
            ))}
          </div>
        )}
      </Panel>
    </>
  );
}

function Hof({ save }: { save: RebuildSave }) {
  const fin = hofFinalists(save);
  const classes = [...new Set(save.hof.map((h) => h.s))].sort((a, b) => b - a);
  return (
    <>
      <Panel title="Next year's finalists">
        <p className="mb-2 text-xs text-muted-foreground">Retired five seasons or more. Voters weigh career numbers (real seasons before this league included), MVPs, All-Pros and titles. Up to five go in each year.</p>
        {fin.length === 0 && <p className="text-sm text-muted-foreground">No finalists yet: players become eligible five seasons after they retire.</p>}
        {fin.slice(0, 10).map((f) => (
          <div key={f.id} className="flex items-center gap-2 py-1 text-sm">
            <TeamMark team={save.teams[f.t]} size={20} />
            <span className="min-w-0 flex-1 truncate">
              <span className="font-semibold">{f.n}</span> <span className="text-xs text-muted-foreground">· {f.p} · {f.why}</span>
            </span>
          </div>
        ))}
      </Panel>
      {classes.map((y) => (
        <Panel key={y} title={`Class of ${y}`}>
          {save.hof
            .filter((h) => h.s === y)
            .map((h) => (
              <div key={h.id} className="flex items-center gap-2 py-1 text-sm">
                <TeamMark team={save.teams[h.t]} size={22} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold">
                    {h.n} <span className="font-normal text-muted-foreground">· {h.p}</span>
                  </span>
                  <span className="block truncate text-xs text-muted-foreground">{h.why}</span>
                </span>
                <span className="text-xs tabular-nums text-muted-foreground">{h.vote}%</span>
              </div>
            ))}
        </Panel>
      ))}
    </>
  );
}

function Big({ label, v }: { label: string; v: string }) {
  return (
    <div className="rounded-xl bg-surface-2 p-2">
      <div className="font-display text-xl tabular-nums">{v}</div>
      <div className="text-[10px] font-semibold uppercase text-muted-foreground">{label}</div>
    </div>
  );
}
