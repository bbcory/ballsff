/**
 * Rebuild — street free agents and the waiver wire (the in-season market; the big offseason
 * free-agency rush is on Home during that step). Each player shows the role he'd have on your team
 * and his fit in your scheme, and "Your needs" filters to the positions where you're short.
 * Rules: lib/rebuild/office.ts.
 */
import { useArrival } from "./use-arrival";
import { byName, searching } from "@/lib/rebuild/name-search";
import { useMemo, useState } from "react";
import { capHit, fmtMoney } from "@/lib/rebuild/contracts";
import { leagueRooms, NEED_LABEL, ordinal, schemeFit, slotOn, teamNeeds } from "@/lib/rebuild/insight";
import { askOf, capSheetNow, freeAgents, injuryLabel, PS_MAX, PS_TOP, rosterMax, signFreeAgent, toggleClaim, waiverOrder } from "@/lib/rebuild/office";
import { POSITIONS } from "@/lib/rebuild/positions";
import type { RebuildSave } from "@/lib/rebuild/season";
import type { Player, Pos } from "@/lib/rebuild/types";
import { Chips, Segmented, NameSearch } from "./kit";
import { act } from "./act";
import { Hard } from "./hard";
import { celebrate, Flag, Plate, PlayerRow, StatStrip } from "./ui";
import { stampOf } from "./use-save";

type Update = (fn: (s: RebuildSave) => void) => void;

export function AgentsView({ save, update, openPlayer }: { save: RebuildSave; update: Update; openPlayer: (id: string) => void }) {
  const arrive = useArrival(update);
  const [tab, setTab] = useState<"fa" | "waivers">("fa");
  const [pos, setPos] = useState<Pos | "all" | "need">("all");
  const [q, setQ] = useState("");
  const me = save.team;
  const sheet = capSheetNow(save, me);
  const rooms = useMemo(() => leagueRooms(save)[me], [save, me, stampOf(save)]);
  const needs = rooms ? teamNeeds(rooms, 4) : [];
  const needPos = needs.map((r) => r.pos);
  const list = useMemo(() => freeAgents(save).filter((p) => pos === "all" || (pos === "need" ? needPos.includes(p.p) : p.p === pos)), [save, pos, save.tx.length, save.updated]); // eslint-disable-line react-hooks/exhaustive-deps
  // (A name typed looks through everybody, whatever position is picked.)
  const shown = searching(q) ? byName(freeAgents(save), q) : list;
  const order = waiverOrder(save);
  const mySpot = order.indexOf(me) + 1;
  const max = rosterMax(save);

  /** The role he'd have with you and how he fits, in one line. */
  const fitLine = (p: Player) => {
    const slot = slotOn(save, me, p);
    const fit = schemeFit(save, me, p);
    return { slot, text: `${slot.label}${fit && fit.f >= 1 ? ` · ${fit.label.toLowerCase()}` : fit && fit.f <= -2 ? " · poor scheme fit" : ""}` };
  };

  return (
    <>
      <StatStrip
        cells={[
          { label: `${sheet.year} cap space`, value: fmtMoney(sheet.space), tone: sheet.space < 0 ? "bad" : undefined },
          { label: "Active roster", value: `${sheet.active}/${max}`, tone: sheet.active >= max ? "gold" : undefined, sub: sheet.active >= max ? "Full: release someone first" : `${max - sheet.active} open` },
          { label: "Practice squad", help: <Hard w="nfl.ps" now={`You have ${sheet.ps} of ${PS_MAX}.`} />, value: `${sheet.ps}/${PS_MAX}`, sub: sheet.ps >= PS_MAX ? "Full" : `${PS_MAX - sheet.ps} open` },
        ]}
      />
      {needs.length > 0 && (
        <div className="ps-paper ps-short mt-3 flex flex-wrap items-center gap-1.5 text-xs">
          <span className="text-muted-foreground">You're short at</span>
          {needs.map((n) => (
            <button key={n.pos} type="button" onClick={() => setPos(n.pos)}>
              <Flag tone={n.need === "hole" ? "bad" : "gold"}>{`${n.pos} · ${n.need === "set" ? ordinal(n.rank) : NEED_LABEL[n.need].toLowerCase()}`}</Flag>
            </button>
          ))}
        </div>
      )}
      <Segmented
        className="mt-3"
        value={tab}
        onChange={setTab}
        options={[
          { v: "fa", label: "Free agents" },
          { v: "waivers", label: `Waivers ${save.waivers.length}` },
        ]}
      />

      {tab === "fa" && (
        <>
          <NameSearch className="mt-2" value={q} onChange={setQ} />
          <Chips className="mt-2" value={pos} onChange={setPos} options={[{ v: "all", label: "All" }, ...(needPos.length ? [{ v: "need" as const, label: "Your needs" }] : []), ...POSITIONS.map((k) => ({ v: k, label: k }))]} />
          <p className="ps-note text-xs text-muted-foreground">
            {save.week > 0 ? "In-season signings are one-year deals and you only pay the weeks that are left. The full market opens in the offseason." : "One-year deals at the asking price. The bidding for the top names happens in the free agency step."}
          </p>
          <div className="rb-list mt-1">
            {shown.slice(0, 80).map((p) => {
              const inj = injuryLabel(p);
              const f = fitLine(p);
              return (
                <div key={p.id} className="flex items-center gap-1.5">
                  <div className="min-w-0 flex-1">
                    <PlayerRow
                      p={p}
                      tone={needPos.includes(p.p) ? "gold" : undefined}
                      sub={
                        <>
                          <span className="ps-wrap block truncate">
                            Age {p.age} · asks {fmtMoney(askOf(p, save))}
                            {inj ? ` · ${inj}` : ""}
                          </span>
                          <span className={`ps-wrap block truncate ${f.slot.starter ? "font-semibold text-foreground" : ""}`}>{f.text}</span>
                        </>
                      }
                      right={<Plate v={p.ovr} />}
                      onClick={() => openPlayer(p.id)}
                    />
                  </div>
                  {p.exp <= 9 && p.ovr <= PS_TOP && (
                    <button type="button" aria-label={`Sign ${p.n} to the practice squad`} onClick={() => act(update, (s) => signFreeAgent(s, p.id, s.team, { ps: true }), `${p.n} joins the practice squad.`)} className="ps-small h-10 w-9 shrink-0 border border-border text-[11px] font-semibold text-muted-foreground">
                      PS
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      if (act(update, (s) => signFreeAgent(s, p.id), `Signed ${p.n}.`)) {
                        celebrate({ tag: "Signed", title: p.n, sub: f.slot.label, tone: "gold" });
                        arrive([p.id]);
                      }
                    }}
                    className="h-10 w-14 shrink-0 bg-foreground text-xs font-semibold text-background"
                  >
                    Sign
                  </button>
                </div>
              );
            })}
          </div>
          {shown.length === 0 && <p className="ps-note py-8 text-center text-sm text-muted-foreground">{searching(q) ? "Nobody unsigned by that name." : pos === "need" ? "No free agents at the positions you're short at." : "No free agents at this position."}</p>}
          {shown.length > 80 && <p className="ps-note py-3 text-center text-xs text-muted-foreground">Showing the best 80 of {shown.length}. Pick a position to see more.</p>}
        </>
      )}

      {tab === "waivers" && (
        <>
          <p className="ps-note mt-2 text-xs text-muted-foreground">
            Claims settle when the week is played. The worst record claims first and you're <span className="font-semibold text-foreground">{ordinal(mySpot)} in line</span> of {save.teams.length}. A claimed player brings his contract with him.
            <Hard w="nfl.waivers" now={`You're ${ordinal(mySpot)} of ${save.teams.length} in line.`} />
          </p>
          <div className="rb-list mt-1">
            {save.waivers.map((w) => {
              const p = save.players.find((x) => x.id === w.id);
              if (!p) return null;
              const claimed = save.claims.includes(p.id);
              const f = fitLine(p);
              return (
                <div key={w.id} className="flex items-center gap-1.5">
                  <div className="min-w-0 flex-1">
                    <PlayerRow
                      p={p}
                      tone={needPos.includes(p.p) ? "gold" : undefined}
                      sub={
                        <>
                          <span className="ps-wrap block truncate">
                            Waived by {save.teams[w.from]?.ab} · {fmtMoney(capHit(p.k, sheet.year))} cap hit
                          </span>
                          <span className={`ps-wrap block truncate ${f.slot.starter ? "font-semibold text-foreground" : ""}`}>{f.text}</span>
                        </>
                      }
                      right={<Plate v={p.ovr} />}
                      onClick={() => openPlayer(p.id)}
                    />
                  </div>
                  {w.from !== me && (
                    <button type="button" aria-pressed={claimed} onClick={() => act(update, (s) => toggleClaim(s, p.id), claimed ? "Claim removed." : "Claim in.")} className={`h-10 w-[4.6rem] shrink-0 text-xs font-semibold ${claimed ? "ps-small ps-in border border-success text-success" : "bg-foreground text-background"}`}>
                      {claimed ? "Claimed" : "Claim"}
                    </button>
                  )}
                </div>
              );
            })}
          </div>
          {save.waivers.length === 0 && <p className="ps-note py-8 text-center text-sm text-muted-foreground">Nobody is on waivers this week. Players land here when a team releases them during the season.</p>}
        </>
      )}
    </>
  );
}
