/** Career — a game's box score, and a team's season, in the tables people read them in. */
import { arcadeOn } from "@/lib/rebuild/arcade";
import { useState } from "react";
import { boxSummary, boxTables } from "@/lib/career/box";
import type { BoxLine, BoxScore, CareerSport, MateLine, Squad } from "@/lib/career/contract";
import { Page } from "@/components/rebuild/app/frame";
import { Pills } from "@/components/rebuild/app/stage";
import "@/components/rebuild/gameday/small";

const WIDE = new Set(["C/A", "FG", "XP", "3PT"]);
/** Columns that only ever hold a small number get less room, so a name fits beside seven of them on a phone. */
const SLIM: Record<string, number> = { GP: 1.9, TD: 1.9, INT: 1.9, TFL: 1.9, SCK: 1.9, PD: 1.9, FF: 1.9, STL: 1.9, BLK: 1.9, TKL: 2.3, REC: 2.2, TGT: 2.2 };
const short = (name: string) => {
  const parts = name.trim().split(/\s+/);
  return parts.length > 1 ? `${parts[0]?.[0]}. ${parts.slice(1).join(" ")}` : name;
};

/** `games`: these are season totals, so each row says how many games they come from. */
export function StatTables({ sport, lines, games = false, empty }: { sport: CareerSport; lines: (BoxLine | MateLine)[]; games?: boolean; empty: string }) {
  const tables = boxTables(sport, lines);
  if (!tables.length) return <p className="rx-panel mt-3 px-4 py-4 text-[15px] text-muted-foreground">{empty}</p>;
  return (
    <>
      {tables.map((t) => {
        const cols = [...(games ? ["GP"] : []), ...t.cols];
        const tight = cols.length >= 5;
        const grid = `minmax(${arcadeOn() ? "7rem" : "0px"}, 1fr) ${cols.map((c) => `${WIDE.has(c) ? (games ? 4.3 : 3.3) : c === "YDS" ? (games ? 3 : 2.6) : (SLIM[c] ?? 2.4)}rem`).join(" ")}`;
        return (
          <section key={t.id} className="cr-box rx-panel" style={{ "--cr-cols": grid } as React.CSSProperties} data-no-swipe-back>
            <header>
              <h3>{t.title}</h3>
              {cols.map((c) => (
                <span key={c}>{c}</span>
              ))}
            </header>
            {t.rows.map(({ line, cells }) => {
              const m = line as MateLine;
              const sub = [line.pos, m.year, m.ovr ? `${m.ovr} ovr` : ""].filter(Boolean).join(" · ");
              return (
                <div key={line.id} data-me={line.me ? "1" : undefined}>
                  <span className="cr-box-who">
                    <b>{tight ? short(line.name) : line.name}</b>
                    <small>{line.me ? `You · ${sub}` : sub}</small>
                  </span>
                  {games && <span>{m.gp ?? 0}</span>}
                  {cells.map((c, i) => (
                    <span key={i}>{c}</span>
                  ))}
                </div>
              );
            })}
          </section>
        );
      })}
    </>
  );
}

/** One game: the result on top, a side at a time. */
export function BoxPage({ sport, box, us, them, head, onBack }: { sport: CareerSport; box: BoxScore; us: string; them: string; head: string; onBack: () => void }) {
  const [side, setSide] = useState<"us" | "them">("us");
  const lines = side === "us" ? box.us : box.them;
  return (
    <Page title="Box score" onBack={onBack}>
      <p className="mb-3 mt-1 font-display text-[1.9rem] leading-none">{head}</p>
      <Pills label="Team" value={side} options={[{ v: "us", label: us }, { v: "them", label: them }]} onPick={setSide} />
      <p className="mt-3 text-[14px] text-muted-foreground">{boxSummary(sport, lines)}</p>
      <StatTables sport={sport} lines={lines} empty="Nobody on this side had a stat." />
    </Page>
  );
}

/** A finished season's team. */
export function SquadPage({ sport, squad, onBack }: { sport: CareerSport; squad: Squad; onBack: () => void }) {
  return (
    <Page title={`${squad.season} ${squad.team}`} onBack={onBack}>
      <p className="mb-1 mt-1 font-display text-[1.9rem] leading-none">{squad.record}</p>
      <p className="text-[14px] text-muted-foreground">{squad.mates.length} players in the book this season</p>
      <StatTables sport={sport} lines={squad.mates} games empty="Nobody had a stat this season." />
    </Page>
  );
}
