/**
 * Rebuild — box score: score by quarter, team stats, player stats and (for
 * your games) the full play-by-play.
 */
import { useState } from "react";
import { X } from "lucide-react";
import { playerMap, ROUND_NAME, weekLabel, type RebuildSave } from "@/lib/rebuild/season";
import type { PlayLog } from "@/lib/rebuild/sim";
import type { Player, StatLine } from "@/lib/rebuild/types";
import { Segmented, TeamMark } from "./kit";

type View = "box" | "plays";

export function BoxScoreSheet({ save, id, onClose, openPlayer, onWatch }: { save: RebuildSave; id: string | undefined; onClose: () => void; openPlayer: (id: string) => void; onWatch?: (id: string) => void }) {
  const [view, setView] = useState<View>("box");
  if (!id) return null;
  const g = save.schedule.find((x) => x.id === id);
  if (!g) return null;
  const box = save.box[id];
  const plays = save.plays[id];
  const home = save.teams[g.h];
  const away = save.teams[g.a];
  const byId = playerMap(save);
  return (
    <div className="fixed inset-0 z-50 flex items-end bg-background/80 backdrop-blur-sm" onClick={onClose}>
      <div className="flex max-h-[92dvh] w-full flex-col overflow-hidden rounded-t-2xl border-t border-border bg-background desk:mx-auto desk:max-w-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="border-b border-border p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-muted-foreground">
              {g.po ? ROUND_NAME[g.po] : weekLabel(g.week)} · Final{g.ot ? " (OT)" : ""}
            </span>
            <button type="button" onClick={onClose} aria-label="Close" className="p-1 text-muted-foreground">
              <X className="h-5 w-5" />
            </button>
          </div>
          <div className="mt-2 grid grid-cols-[1fr_auto_1fr] items-center gap-3">
            <TeamSide team={away} score={g.as ?? 0} win={(g.as ?? 0) > (g.hs ?? 0)} />
            <span className="text-xs text-muted-foreground">at</span>
            <TeamSide team={home} score={g.hs ?? 0} win={(g.hs ?? 0) > (g.as ?? 0)} right />
          </div>
          {plays && onWatch && (
            <button type="button" onClick={() => onWatch(id)} className="mt-3 h-10 w-full rounded-xl bg-primary text-sm font-semibold text-primary-foreground">
              Watch the game
            </button>
          )}
          {box && (
            <table className="mt-3 w-full text-center text-xs tabular-nums">
              <thead className="text-muted-foreground">
                <tr>
                  <th className="text-left font-semibold">Team</th>
                  {box.team[0].q.map((_, i) => (
                    <th key={i} className="font-semibold">
                      {i < 4 ? i + 1 : "OT"}
                    </th>
                  ))}
                  <th className="font-semibold">T</th>
                </tr>
              </thead>
              <tbody>
                {([1, 0] as const).map((side) => (
                  <tr key={side}>
                    <td className="text-left font-semibold">{(side ? away : home)?.ab}</td>
                    {box.team[side].q.map((v, i) => (
                      <td key={i}>{v}</td>
                    ))}
                    <td className="font-bold">{box.team[side].pts}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
        {!box ? (
          <div className="p-6 text-center text-sm text-muted-foreground">This game was played for real before your save started, so there's no simulated box score. The score above is the real final.</div>
        ) : (
          <div className="flex-1 overflow-y-auto p-4 pb-[calc(1rem+var(--safe-bottom,0px))]">
            {plays && (
              <Segmented
                className="mb-3"
                value={view}
                onChange={setView}
                options={[
                  { v: "box", label: "Box score" },
                  { v: "plays", label: "Play-by-play" },
                ]}
              />
            )}
            {view === "plays" && plays ? (
              <PlayList plays={plays} save={save} home={g.h} away={g.a} />
            ) : (
              <>
                <TeamStats box={box} homeAb={home?.ab ?? ""} awayAb={away?.ab ?? ""} />
                {([1, 0] as const).map((side) => (
                  <PlayerTables key={side} team={side ? away : home} box={box} side={side} byId={byId} openPlayer={openPlayer} />
                ))}
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

function TeamSide({ team, score, win, right }: { team: RebuildSave["teams"][number] | undefined; score: number; win: boolean; right?: boolean }) {
  return (
    <div className={`flex items-center gap-2 ${right ? "flex-row-reverse text-right" : ""}`}>
      <TeamMark team={team} size={40} />
      <div className="min-w-0">
        <div className="truncate text-sm font-semibold">{team?.nick}</div>
        <div className={`font-display text-3xl leading-none tabular-nums ${win ? "" : "text-muted-foreground"}`}>{score}</div>
      </div>
    </div>
  );
}

function TeamStats({ box, homeAb, awayAb }: { box: NonNullable<RebuildSave["box"][string]>; homeAb: string; awayAb: string }) {
  const [h, a] = box.team;
  const top = (s: number) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, "0")}`;
  const rows: [string, string | number, string | number][] = [
    ["Total yards", a.yds, h.yds],
    ["Passing", a.py, h.py],
    ["Rushing", a.ry, h.ry],
    ["First downs", a.fd, h.fd],
    ["3rd down", `${a.d3c}/${a.d3a}`, `${h.d3c}/${h.d3a}`],
    ["Turnovers", a.to, h.to],
    ["Sacks", a.sacks, h.sacks],
    ["Penalties", `${a.pen}-${a.peny}`, `${h.pen}-${h.peny}`],
    ["Possession", top(a.top), top(h.top)],
  ];
  return (
    <div className="mb-4 overflow-hidden rounded-xl border border-border">
      <div className="flex bg-surface px-3 py-1.5 text-xs font-semibold text-muted-foreground">
        <span className="w-14">{awayAb}</span>
        <span className="flex-1 text-center">Team stats</span>
        <span className="w-14 text-right">{homeAb}</span>
      </div>
      {rows.map(([label, av, hv]) => (
        <div key={label} className="flex border-t border-border px-3 py-1.5 text-sm tabular-nums">
          <span className="w-14 font-semibold">{av}</span>
          <span className="flex-1 text-center text-muted-foreground">{label}</span>
          <span className="w-14 text-right font-semibold">{hv}</span>
        </div>
      ))}
    </div>
  );
}

interface Col {
  k: keyof StatLine | ((l: StatLine) => string | number);
  label: string;
}

const TABLES: { title: string; has: (l: StatLine) => boolean; sort: (l: StatLine) => number; cols: Col[] }[] = [
  {
    title: "Passing",
    has: (l) => (l.pa ?? 0) > 0,
    sort: (l) => l.pa ?? 0,
    cols: [
      { k: (l) => `${l.pc ?? 0}/${l.pa ?? 0}`, label: "C/A" },
      { k: "py", label: "Yds" },
      { k: "ptd", label: "TD" },
      { k: "int", label: "Int" },
      { k: "sk", label: "Sk" },
    ],
  },
  {
    title: "Rushing",
    has: (l) => (l.ra ?? 0) > 0,
    sort: (l) => l.ry ?? 0,
    cols: [
      { k: "ra", label: "Car" },
      { k: "ry", label: "Yds" },
      { k: (l) => ((l.ra ?? 0) ? ((l.ry ?? 0) / (l.ra ?? 1)).toFixed(1) : "0"), label: "Avg" },
      { k: "rtd", label: "TD" },
      { k: "rl", label: "Lng" },
    ],
  },
  {
    title: "Receiving",
    has: (l) => (l.tg ?? 0) > 0,
    sort: (l) => l.wy ?? 0,
    cols: [
      { k: (l) => `${l.rc ?? 0}/${l.tg ?? 0}`, label: "Rec/Tgt" },
      { k: "wy", label: "Yds" },
      { k: "wtd", label: "TD" },
      { k: "wl", label: "Lng" },
    ],
  },
  {
    title: "Defense",
    has: (l) => (l.tk ?? 0) + (l.sks ?? 0) + (l.dint ?? 0) + (l.pd ?? 0) > 0,
    sort: (l) => (l.tk ?? 0) + 3 * (l.sks ?? 0) + 4 * (l.dint ?? 0),
    cols: [
      { k: "tk", label: "Tkl" },
      { k: "tfl", label: "TFL" },
      { k: "sks", label: "Sck" },
      { k: "dint", label: "Int" },
      { k: "pd", label: "PD" },
    ],
  },
  {
    title: "Kicking",
    has: (l) => (l.fga ?? 0) + (l.xpa ?? 0) + (l.pn ?? 0) > 0,
    sort: (l) => (l.fga ?? 0) + (l.xpa ?? 0),
    cols: [
      { k: (l) => ((l.fga ?? 0) || (l.xpa ?? 0) ? `${l.fgm ?? 0}/${l.fga ?? 0}` : "—"), label: "FG" },
      { k: (l) => ((l.xpa ?? 0) ? `${l.xpm ?? 0}/${l.xpa ?? 0}` : "—"), label: "XP" },
      { k: (l) => ((l.pn ?? 0) ? `${l.pn}` : "—"), label: "Punts" },
      { k: (l) => ((l.pn ?? 0) ? ((l.pny ?? 0) / (l.pn ?? 1)).toFixed(1) : "—"), label: "Avg" },
    ],
  },
];

function PlayerTables({ team, box, side, byId, openPlayer }: { team: RebuildSave["teams"][number] | undefined; box: NonNullable<RebuildSave["box"][string]>; side: 0 | 1; byId: Map<string, Player>; openPlayer: (id: string) => void }) {
  const mine = Object.entries(box.players).filter(([pid]) => box.side[pid] === side);
  return (
    <div className="mb-4">
      <div className="mb-2 flex items-center gap-2">
        <TeamMark team={team} size={24} />
        <span className="font-display text-lg">{team?.n}</span>
      </div>
      {TABLES.map((t) => {
        const rows = mine.filter(([, l]) => t.has(l)).sort((a, b) => t.sort(b[1]) - t.sort(a[1])).slice(0, t.title === "Defense" ? 8 : 6);
        if (!rows.length) return null;
        return (
          <div key={t.title} className="mb-2 overflow-hidden rounded-xl border border-border">
            <div className="flex bg-surface px-3 py-1 text-[11px] font-semibold uppercase text-muted-foreground">
              <span className="flex-1">{t.title}</span>
              {t.cols.map((c) => (
                <span key={c.label} className="w-12 text-right">
                  {c.label}
                </span>
              ))}
            </div>
            {rows.map(([pid, l]) => {
              const p = byId.get(pid);
              return (
                <button key={pid} type="button" onClick={() => openPlayer(pid)} className="flex w-full border-t border-border px-3 py-1.5 text-left text-sm tabular-nums active:bg-surface-2">
                  <span className="flex-1 truncate font-semibold">{p ? p.n : pid}</span>
                  {t.cols.map((c) => (
                    <span key={c.label} className="w-12 text-right">
                      {typeof c.k === "function" ? c.k(l) : (l[c.k] ?? 0)}
                    </span>
                  ))}
                </button>
              );
            })}
          </div>
        );
      })}
    </div>
  );
}

const clock = (t: number) => `${Math.floor(t / 60)}:${String(t % 60).padStart(2, "0")}`;
const quarterName = (q: number) => (q <= 4 ? `Quarter ${q}` : q === 5 ? "Overtime" : `Overtime ${q - 4}`);

function fieldSpot(yl: number, off: string, def: string) {
  if (yl === 50) return "50";
  return yl < 50 ? `${off} ${yl}` : `${def} ${100 - yl}`;
}

function PlayList({ plays, save, home, away }: { plays: PlayLog[]; save: RebuildSave; home: number; away: number }) {
  const ab = (side: 0 | 1) => save.teams[side === 0 ? home : away]?.ab ?? "";
  const quarters = [...new Set(plays.map((p) => p.q))];
  return (
    <div className="space-y-3">
      {quarters.map((q) => (
        <div key={q}>
          <div className="sticky top-0 z-10 bg-background py-1 font-display text-base">{quarterName(q)}</div>
          <div className="overflow-hidden rounded-xl border border-border">
            {plays
              .filter((p) => p.q === q)
              .map((p, i) => {
                const scoring = !!p.s || p.td;
                const big = p.k === "int" || p.k === "fum" || p.k === "safety" || p.k === "turnover";
                const kick = p.k === "ko" || p.k === "punt" || p.k === "xp" || p.k === "xpx" || p.k === "two" || p.k === "twox" || p.k === "end";
                return (
                  <div key={i} className={`flex gap-2 border-t border-border px-3 py-1.5 text-sm first:border-t-0 ${scoring ? "bg-primary/10" : big ? "bg-destructive/10" : ""}`}>
                    <span className="w-10 shrink-0 text-xs tabular-nums text-muted-foreground">{clock(p.t)}</span>
                    <span className="w-9 shrink-0 text-xs font-semibold">{p.k === "end" ? "" : ab(p.o)}</span>
                    <div className="min-w-0 flex-1">
                      {!kick && p.dn > 0 && (
                        <div className="text-[11px] text-muted-foreground">
                          {["", "1st", "2nd", "3rd", "4th"][p.dn]} &amp; {p.yl + p.tg >= 100 ? "Goal" : p.tg} at {fieldSpot(p.yl, ab(p.o), ab(p.o === 0 ? 1 : 0))}
                        </div>
                      )}
                      <div className={scoring ? "font-semibold" : p.k === "end" ? "text-xs font-semibold text-muted-foreground" : ""}>{p.txt}</div>
                    </div>
                    {p.s && <span className="shrink-0 text-xs font-bold tabular-nums">{`${ab(1)} ${p.s[1]}–${p.s[0]} ${ab(0)}`}</span>}
                  </div>
                );
              })}
          </div>
        </div>
      ))}
    </div>
  );
}
