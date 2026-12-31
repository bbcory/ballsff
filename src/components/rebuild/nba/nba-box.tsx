/**
 * Rebuild NBA — a game's box score (bottom sheet) and another team's page.
 */
import { useState } from "react";
import { Segmented, Sheet } from "../kit";
import { Flag, Ghost, Versus } from "../ui";
import { NbBadge, NbRow, NbSection, lastName, nbVars } from "./nba-ui";
import { dealText } from "./nba-team";
import { ordinal, seedLine, teamRanks } from "@/lib/rebuild/nba/brief";
import { dateText, ZONE_NAME } from "@/lib/rebuild/nba/cba";
import { standings } from "@/lib/rebuild/nba/league";
import { capSheet } from "@/lib/rebuild/nba/office";
import { isHurt, rosterOf, type NbaSave } from "@/lib/rebuild/nba/save";
import { systemOf } from "@/lib/rebuild/nba/systems";
import { pickLabel } from "@/lib/rebuild/nba/value";
import { BX, fullName, money, type BoxLine } from "@/lib/rebuild/nba/types";
import { narrowTable } from "./narrow-tables";

const sum = (lines: BoxLine[], i: number) => lines.reduce((s, l) => s + (l[i] ?? 0), 0);

export function BoxSheet({ save, id, onClose, openPlayer }: { save: NbaSave; id: string | undefined; onClose: () => void; openPlayer: (id: string) => void }) {
  const gid = id ? Number(id) : NaN;
  const box = Number.isFinite(gid) ? save.box[gid] : undefined;
  const game = save.games.find((g) => g.id === gid);
  const [side, setSide] = useState<"h" | "a">(box && box.a === save.team ? "a" : "h");
  if (!box || !game) return null;
  const h = save.teams[box.h]!;
  const a = save.teams[box.a]!;
  const hs = game.hs ?? sum(box.hl, BX.pts);
  const as = game.as ?? sum(box.al, BX.pts);
  const lines = (side === "h" ? box.hl : box.al).slice().sort((x, y) => y[BX.gs]! - x[BX.gs]! || y[BX.min]! - x[BX.min]!);
  const team = side === "h" ? h : a;
  const periods = Math.max(box.q[0].length, box.q[1].length);
  const pctOf = (lines2: BoxLine[], m: number, at: number) => (sum(lines2, at) ? (sum(lines2, m) / sum(lines2, at)) * 100 : 0);
  return (
    <div className="nb" style={nbVars(save.teams[save.team])}>
      <Sheet title={dateText(save.season, game.d, true)} onClose={onClose}>
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 flex-1 flex-col items-center gap-1">
            <NbBadge team={a} size={44} />
            <div className="truncate text-xs font-semibold">{a.n}</div>
          </div>
          <div className="shrink-0 text-center">
            <div className="nb-num text-[2.6rem]">
              <span className={as > hs ? "" : "text-muted-foreground"}>{as}</span>
              <span className="mx-1.5 text-muted-foreground">-</span>
              <span className={hs > as ? "" : "text-muted-foreground"}>{hs}</span>
            </div>
            <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Final{game.ot ? ` · ${game.ot > 1 ? game.ot : ""}OT` : ""}</div>
          </div>
          <div className="flex min-w-0 flex-1 flex-col items-center gap-1">
            <NbBadge team={h} size={44} />
            <div className="truncate text-xs font-semibold">{h.n}</div>
          </div>
        </div>

        <div className="mt-3 overflow-hidden rounded-md border border-border text-xs tabular-nums">
          {[
            { t: a, q: box.q[1], total: as },
            { t: h, q: box.q[0], total: hs },
          ].map((r, i) => (
            <div key={i} className={`flex items-center px-2.5 py-1.5 ${i ? "border-t border-border/60" : ""}`}>
              <span className="w-12 font-semibold">{r.t.ab}</span>
              {Array.from({ length: periods }, (_, k) => (
                <span key={k} className="flex-1 text-center text-muted-foreground">
                  {r.q[k] ?? 0}
                </span>
              ))}
              <span className="nb-num w-10 text-right text-base">{r.total}</span>
            </div>
          ))}
        </div>

        {box.notes && box.notes.length > 0 && (
          <ul className="mt-3 space-y-1 text-sm">
            {box.notes.map((n) => (
              <li key={n} className="leading-snug">
                {n}
              </li>
            ))}
          </ul>
        )}

        <NbSection title="Team numbers">
          <div className="mb-1 flex justify-between text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
            <span>{a.ab}</span>
            <span>{h.ab}</span>
          </div>
          <Versus label="Field goal %" a={pctOf(box.al, BX.fgm, BX.fga)} b={pctOf(box.hl, BX.fgm, BX.fga)} fmt={(v) => v.toFixed(1)} />
          <Versus label="Threes made" a={sum(box.al, BX.tpm)} b={sum(box.hl, BX.tpm)} />
          <Versus label="Free throws made" a={sum(box.al, BX.ftm)} b={sum(box.hl, BX.ftm)} />
          <Versus label="Rebounds" a={sum(box.al, BX.orb) + sum(box.al, BX.drb)} b={sum(box.hl, BX.orb) + sum(box.hl, BX.drb)} />
          <Versus label="Assists" a={sum(box.al, BX.ast)} b={sum(box.hl, BX.ast)} />
          <Versus label="Turnovers" a={sum(box.al, BX.tov)} b={sum(box.hl, BX.tov)} lowerWins />
        </NbSection>

        <div className="mt-4">
          <Segmented
            value={side}
            onChange={setSide}
            options={[
              { v: "a", label: a.n },
              { v: "h", label: h.n },
            ]}
          />
        </div>
        <div className={narrowTable("box")}>
        <NbSection title={fullName(team)}>
          <div className="flex items-center gap-1 pb-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
            <span className="min-w-0 flex-1">Player</span>
            <span className="w-7 text-right">Min</span>
            <span className="w-7 text-right">Pts</span>
            <span className="w-7 text-right">Reb</span>
            <span className="w-7 text-right">Ast</span>
            <span className="w-10 text-right">FG</span>
            <span className="w-9 text-right">3P</span>
            <span className="w-7 text-right">+/-</span>
          </div>
          <ul className="nb-list">
            {lines.map((l) => {
              const p = save.players[l[BX.i]!];
              if (!p) return null;
              return (
                <li key={p.id}>
                  <button type="button" onClick={() => openPlayer(p.id)} className="flex w-full items-center gap-1 py-1.5 text-left text-xs tabular-nums">
                    <span className={`min-w-0 flex-1 truncate text-sm ${l[BX.gs] ? "font-semibold" : ""}`}>{lastName(p.n)}</span>
                    <span className="w-7 text-right text-muted-foreground">{Math.round(l[BX.min]!)}</span>
                    <span className="nb-num w-7 text-right text-base">{l[BX.pts]}</span>
                    <span className="w-7 text-right">{l[BX.orb]! + l[BX.drb]!}</span>
                    <span className="w-7 text-right">{l[BX.ast]}</span>
                    <span className="w-10 text-right text-muted-foreground">
                      {l[BX.fgm]}-{l[BX.fga]}
                    </span>
                    <span className="w-9 text-right text-muted-foreground">
                      {l[BX.tpm]}-{l[BX.tpa]}
                    </span>
                    <span className={`w-7 text-right ${l[BX.pm]! > 0 ? "text-success" : l[BX.pm]! < 0 ? "text-destructive" : "text-muted-foreground"}`}>{l[BX.pm]! > 0 ? `+${l[BX.pm]}` : l[BX.pm]}</span>
                  </button>
                </li>
              );
            })}
          </ul>
          <p className="mt-1.5 text-[11px] text-muted-foreground">Starters in bold. Steals, blocks and turnovers are on each player's page.</p>
        </NbSection>
        </div>
      </Sheet>
    </div>
  );
}

/** Another team at a glance: where it stands, who's on it, its money and picks. */
export function TeamSheet({ save, t, onClose, openPlayer, goTrade }: { save: NbaSave; t: number | undefined; onClose: () => void; openPlayer: (id: string) => void; goTrade: (deal: string) => void }) {
  if (t === undefined || !save.teams[t]) return null;
  const team = save.teams[t]!;
  const row = standings(save)[t]!;
  const rk = teamRanks(save)[t]!;
  const cap = capSheet(save, t);
  const fo = save.fo[t]!;
  const roster = rosterOf(save, t).sort((a, b) => b.ovr - a.ovr);
  const picks = save.picks.filter((p) => p.t === t && p.r === 1 && !p.sw && p.y >= save.season && p.y <= save.season + 4).sort((a, b) => a.y - b.y);
  const MODE = { contend: "Trying to win now", middle: "In the middle", rebuild: "Rebuilding" } as const;
  return (
    <div className="nb" style={nbVars(team)}>
      <Sheet title={fullName(team)} onClose={onClose}>
        <div className="flex items-center gap-3">
          <NbBadge team={team} size={52} />
          <div className="min-w-0 flex-1">
            <div className="nb-num text-4xl">
              {row.w}-{row.l}
            </div>
            <div className="text-[12px] text-muted-foreground">{seedLine(save, t)}</div>
          </div>
          <div className="text-right text-[11px] text-muted-foreground">
            <div>Offense {ordinal(rk.offRank)}</div>
            <div>Defense {ordinal(rk.defRank)}</div>
          </div>
        </div>
        <div className="mt-3 flex flex-wrap gap-1.5">
          <Flag tone={fo.mode === "contend" ? "gold" : undefined}>{MODE[fo.mode]}</Flag>
          <Flag>{ZONE_NAME[cap.zone]}</Flag>
          <Flag>
            {fo.coach.n} · {systemOf(fo.coach.sys).name}
          </Flag>
        </div>
        <NbSection title="Money">
          <p className="text-sm">
            Payroll <b>{money(cap.payroll)}</b>. {cap.room > 0 ? `${money(cap.room)} in cap room.` : cap.toTax > 0 ? `${money(cap.toTax)} under the tax line.` : `${money(-cap.toTax)} over the tax line${cap.tax ? ` (tax bill ${money(cap.tax)})` : ""}.`}
          </p>
        </NbSection>
        <NbSection title="Roster">
          <ul className="nb-list">
            {roster.map((p) => (
              <li key={p.id}>
                <NbRow p={p} team={team} size={30} tone={isHurt(p) ? "hurt" : undefined} sub={`${p.age} · ${dealText(p, save.season)}`} onClick={() => openPlayer(p.id)} />
              </li>
            ))}
          </ul>
        </NbSection>
        <NbSection title="First-round picks">
          <p className="text-sm leading-relaxed">{picks.length ? picks.map((p) => pickLabel(save, p)).join(" · ") : "None in the next five drafts."}</p>
        </NbSection>
        {t !== save.team && (
          <div className="mt-4">
            <Ghost onClick={() => goTrade(`t:${t}`)} className="w-full">
              Open trade talks
            </Ghost>
          </div>
        )}
      </Sheet>
    </div>
  );
}
