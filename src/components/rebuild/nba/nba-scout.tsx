/**
 * Rebuild NBA — the Scouting tab: the draft board (ranges, never the true numbers), where your
 * scouting goes, your picks, the lottery picture, and players whose rights you hold overseas.
 */
import { useState } from "react";
import { Star } from "lucide-react";
import { toast } from "sonner";
import { Chips } from "../kit";
import { Empty, Flag, Ghost, Meter } from "../ui";
import { NbBadge, NbFace, NbSection, NbTabs } from "./nba-ui";
import type { NbaUpdate, NbaWork } from "./use-nba-save";
import { DAY } from "@/lib/rebuild/nba/cba";
import { ovrRange, potText, TRAIT_LABEL, traitRead } from "@/lib/rebuild/nba/dev";
import { autoScout, lotteryPool, needs, prospects, SCOUT_COST, SCOUT_MAX, SCOUT_WEEKLY, scoutProspect } from "@/lib/rebuild/nba/draft";
import { recordOf, standings } from "@/lib/rebuild/nba/league";
import { byId, per, type NbaSave } from "@/lib/rebuild/nba/save";
import type { NPlayer, NPos } from "@/lib/rebuild/nba/types";
import { pickLabel, projectedPick, setSlot } from "@/lib/rebuild/nba/value";

export type ScoutView = "board" | "picks" | "lottery";
const VIEWS: ScoutView[] = ["board", "picks", "lottery"];

interface Props {
  save: NbaSave;
  update: NbaUpdate;
  work: NbaWork;
  busy: string | null;
  openPlayer: (id: string) => void;
  view: string | undefined;
  setView: (v: string) => void;
}

const range = (r: { lo: number; hi: number }) => (r.lo === r.hi ? String(r.hi) : `${r.lo}–${r.hi}`);
export const heightOf = (inches: number) => `${Math.floor(inches / 12)}'${inches % 12}"`;
export const collegeLine = (p: NPlayer) => {
  const s = p.pr?.line;
  return s && s.gp > 0 ? `${per(s.pts, s.gp)} pts, ${per(s.orb + s.drb, s.gp)} reb, ${per(s.ast, s.gp)} ast` : p.col ? "No games yet" : "";
};

/** What your scouts would say about him in a few words, only from what they know. */
export function scoutWord(save: NbaSave, p: NPlayer): string {
  const kn = p.pr?.kn ?? 100;
  if (kn < 30) return "Barely seen";
  if (kn >= 60 && p.pr?.flag === "gem") return "Better than his ranking";
  if (kn >= 60 && p.pr?.flag === "red") return "Scouts have concerns";
  const tr = traitRead(save.seed, { ...p, dk: Math.min(44, Math.round(kn * 0.55)) } as NPlayer);
  return kn >= 55 && tr.trait > 0 ? `Early read: ${TRAIT_LABEL[tr.trait]}` : "";
}

export function ScoutTab(props: Props) {
  const view = VIEWS.includes(props.view as ScoutView) ? (props.view as ScoutView) : "board";
  return (
    <div>
      <NbTabs
        value={view}
        onChange={props.setView}
        options={[
          { v: "board", label: "Draft board" },
          { v: "picks", label: "My picks" },
          { v: "lottery", label: "Lottery" },
        ]}
      />
      <div className="pt-4">
        {view === "board" && <Board {...props} />}
        {view === "picks" && <Picks {...props} />}
        {view === "lottery" && <Lottery {...props} />}
      </div>
    </div>
  );
}

function Board({ save, update, openPlayer }: Props) {
  const list = prospects(save);
  const [more, setMore] = useState(false);
  if (!list.length) return <Empty title="The class is in" hint="This year's prospects have all been picked or signed. Next year's class shows up when the league year turns over." />;
  return (
    <div>
      <NbSection title="Scouting">
        <div className="flex items-end justify-between gap-3">
          <div>
            <div className="nb-num text-[2.6rem]">
              {save.scout}
              <span className="text-lg text-muted-foreground"> of {SCOUT_MAX}</span>
            </div>
            <div className="text-[11px] text-muted-foreground">
              points. A look costs {SCOUT_COST}. You get {SCOUT_WEEKLY} a week.
            </div>
          </div>
          <Ghost disabled={save.scout < SCOUT_COST} onClick={() => update((s) => autoScout(s), ["autoscout"])}>
            Spend them for me
          </Ghost>
        </div>
        <div className="mt-2">
          <Meter v={save.scout} max={SCOUT_MAX} />
        </div>
        <p className="mt-2 text-[12px] leading-snug text-muted-foreground">
          Ratings here are ranges that always hold the truth. Every look narrows them.
          {more ? " At about 60% scouted you find out whether your people think the public boards have a player too low or too high. The college season itself adds a little for everyone, and the combine adds more." : ""}{" "}
          {!more && (
            <button type="button" className="font-semibold text-foreground underline decoration-border underline-offset-2" onClick={() => setMore(true)}>
              More
            </button>
          )}
        </p>
      </NbSection>
      <NbSection title={`The ${save.season} class`} action={<span className="text-[11px] text-muted-foreground">Overall · ceiling</span>}>
        <BoardList save={save} update={update} openPlayer={openPlayer} />
      </NbSection>
    </div>
  );
}

/** The board itself. The draft room uses it too, with a Draft button in place of Scout. */
export function BoardList({ save, update, openPlayer, onPick, limit = 30 }: { save: NbaSave; update: NbaUpdate; openPlayer: (id: string) => void; onPick?: ((p: NPlayer) => void) | undefined; limit?: number }) {
  const [filter, setFilter] = useState<"all" | "mine" | "need" | NPos>("all");
  const [show, setShow] = useState(limit);
  const need = needs(save, save.team);
  const wanted = (Object.keys(need) as NPos[]).sort((a, b) => need[b] - need[a]).slice(0, 2);
  const list = prospects(save)
    .filter((p) => (filter === "all" ? true : filter === "mine" ? !!p.pr!.star : filter === "need" ? wanted.includes(p.p) || (!!p.p2 && wanted.includes(p.p2)) : p.p === filter || p.p2 === filter))
    .sort((a, b) => a.pr!.rk - b.pr!.rk);
  return (
    <div>
      <Chips
        value={filter}
        onChange={setFilter}
        options={[
          { v: "all", label: "Everyone" },
          { v: "mine", label: "My board" },
          { v: "need", label: `Your needs (${wanted.join(", ")})` },
          { v: "PG", label: "PG" },
          { v: "SG", label: "SG" },
          { v: "SF", label: "SF" },
          { v: "PF", label: "PF" },
          { v: "C", label: "C" },
        ]}
      />
      {list.length === 0 ? (
        <p className="py-6 text-center text-sm text-muted-foreground">{filter === "mine" ? "Tap the star next to a prospect to put him on your board." : "Nobody left there."}</p>
      ) : (
        <ul className="nb-list mt-1">
          {list.slice(0, show).map((p) => {
            const word = scoutWord(save, p);
            return (
              <li key={p.id} className="flex items-center gap-1.5 py-2">
                <button
                  type="button"
                  aria-label={p.pr!.star ? `Take ${p.n} off my board` : `Put ${p.n} on my board`}
                  onClick={() =>
                    update((s) => {
                      const x = byId(s, p.id);
                      if (!x?.pr) return;
                      if (x.pr.star) delete x.pr.star;
                      else x.pr.star = 1;
                    }, ["star", p.id])
                  }
                  className="flex h-10 w-7 shrink-0 flex-col items-center justify-center"
                >
                  <span className="nb-num text-sm text-muted-foreground">{p.pr!.rk}</span>
                  <Star className={`h-3.5 w-3.5 ${p.pr!.star ? "fill-primary text-primary" : "text-muted-foreground/50"}`} />
                </button>
                <button type="button" onClick={() => openPlayer(p.id)} className="flex min-w-0 flex-1 items-center gap-2 text-left">
                  <NbFace p={p} size={34} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold">{p.n}</span>
                    <span className="block truncate text-[11px] text-muted-foreground">
                      {p.p} · {heightOf(p.ht)} · {p.age}{p.col ? ` · ${p.col}` : ""}
                    </span>
                    <span className="block truncate text-[11px] text-muted-foreground">{collegeLine(p)}</span>
                    {word && <span className={`block truncate text-[11px] font-semibold ${p.pr!.flag === "red" && p.pr!.kn >= 60 ? "text-destructive" : p.pr!.flag === "gem" && p.pr!.kn >= 60 ? "text-success" : "text-muted-foreground"}`}>{word}</span>}
                  </span>
                </button>
                <span className="w-[3.7rem] shrink-0 text-right leading-tight">
                  <span className="nb-num block text-base">{range(ovrRange(save.seed, p))}</span>
                  <span className="nb-num block text-sm text-[var(--tm-ink)]">{potText(save.seed, p)}</span>
                </span>
                {onPick ? (
                  <button type="button" onClick={() => onPick(p)} className="h-8 shrink-0 rounded bg-foreground px-2.5 text-xs font-semibold text-background">
                    Draft
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={save.scout < SCOUT_COST || p.pr!.kn >= 100}
                    onClick={() =>
                      update((s) => {
                        const r = scoutProspect(s, p.id);
                        if (!r.ok) toast.error(r.why ?? "Couldn't scout him.");
                        return r.ok;
                      }, ["scout", p.id])
                    }
                    className="flex h-9 w-[3.1rem] shrink-0 flex-col items-center justify-center rounded border border-border text-[11px] font-semibold leading-tight disabled:opacity-50"
                  >
                    {p.pr!.kn >= 100 ? "Done" : "Scout"}
                    <span className="text-[9px] font-normal text-muted-foreground">{Math.round(p.pr!.kn)}%</span>
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {list.length > show && (
        <Ghost className="mt-2 w-full" onClick={() => setShow(show + 40)}>
          Show more
        </Ghost>
      )}
    </div>
  );
}

function Picks({ save, openPlayer }: Props) {
  const mine = save.picks.filter((p) => p.t === save.team && !p.sw && !setSlot(save, p)?.used).sort((a, b) => a.y - b.y || a.r - b.r);
  const swaps = save.picks.filter((p) => p.t === save.team && p.sw);
  const away = save.picks.filter((p) => p.o === save.team && p.t !== save.team && !p.sw && p.r === 1).sort((a, b) => a.y - b.y);
  const stash = save.players.filter((p) => p.t === -3 && p.stash === save.team);
  const years = [...new Set(mine.map((p) => p.y))];
  return (
    <div>
      <NbSection title="What you hold">
        <ul className="nb-list">
          {years.map((y) => (
            <li key={y} className="flex items-start gap-3 py-2.5">
              <span className="nb-num w-12 shrink-0 text-xl">{y}</span>
              <span className="flex min-w-0 flex-1 flex-wrap gap-1.5">
                {mine
                  .filter((p) => p.y === y)
                  .map((p) => {
                    const own = p.o === save.team;
                    const slot = setSlot(save, p)?.k ?? projectedPick(save, p.o, p.y);
                    return (
                      <span key={`${p.r}${p.o}`} className={`rounded-md border px-2 py-1 text-xs ${p.r === 1 ? "border-[var(--tm-ink)] font-semibold" : "border-border text-muted-foreground"}`}>
                        {pickLabel(save, p).replace(`${y} `, "")}
                        {!own && setSlot(save, p) ? ` (from ${save.teams[p.o]!.ab})` : ""}
                        {p.r === 1 && y <= save.season + 1 && !setSlot(save, p) ? <span className="font-normal text-muted-foreground"> about #{slot}</span> : null}
                        {p.fz ? <span className="text-destructive"> frozen</span> : null}
                      </span>
                    );
                  })}
              </span>
            </li>
          ))}
        </ul>
        {swaps.length > 0 && <p className="mt-2 text-[12px] text-muted-foreground">Swap rights: {swaps.map((p) => `${p.y} with ${save.teams[p.o]!.n}`).join(", ")}. If their first lands higher than yours, you take it and they get yours.</p>}
      </NbSection>
      {away.length > 0 && (
        <NbSection title="Your firsts that others own">
          <ul className="nb-list">
            {away.map((p) => (
              <li key={p.y} className="flex items-center gap-2.5 py-2">
                <NbBadge team={save.teams[p.t]} size={26} />
                <span className="min-w-0 flex-1 text-sm font-semibold">{p.y} first</span>
                <span className="text-[12px] text-muted-foreground">
                  {save.teams[p.t]!.n}
                  {p.pr ? `, top-${p.pr} protected` : ""}
                </span>
              </li>
            ))}
          </ul>
          <p className="mt-1 text-[11px] leading-snug text-muted-foreground">A protected pick that lands in the protected range stays with you, and they get your second-rounder that year instead.</p>
        </NbSection>
      )}
      {stash.length > 0 && (
        <NbSection title="Your rights overseas">
          <ul className="nb-list">
            {stash.map((p) => (
              <li key={p.id}>
                <button type="button" onClick={() => openPlayer(p.id)} className="flex w-full items-center gap-2.5 py-2 text-left">
                  <NbFace p={p} size={34} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold">{p.n}</span>
                    <span className="block text-[11px] text-muted-foreground">
                      {p.p} · {p.age} · playing for {p.col}
                    </span>
                  </span>
                  <Flag>Next summer</Flag>
                </button>
              </li>
            ))}
          </ul>
          <p className="mt-1 text-[11px] leading-snug text-muted-foreground">You drafted them and they stayed with their club. When they're ready to come over they show up in free agency with your rights attached.</p>
        </NbSection>
      )}
      <NbSection title="What you need">
        <NeedBars save={save} />
      </NbSection>
    </div>
  );
}

export function NeedBars({ save }: { save: NbaSave }) {
  const need = needs(save, save.team);
  const word = (v: number) => (v >= 0.6 ? "Hole" : v >= 0.35 ? "Thin" : v >= 0.15 ? "Fine" : "Set");
  return (
    <div className="grid grid-cols-5 gap-2 text-center">
      {(["PG", "SG", "SF", "PF", "C"] as NPos[]).map((k) => (
        <div key={k}>
          <div className="nb-num text-lg">{k}</div>
          <div className="mt-1 h-1.5 rounded-full bg-surface-2">
            <div className={`h-full rounded-full ${need[k] >= 0.6 ? "bg-destructive" : need[k] >= 0.35 ? "bg-warning" : "bg-success"}`} style={{ width: `${Math.round(100 - need[k] * 85)}%` }} />
          </div>
          <div className="mt-1 text-[11px] text-muted-foreground">{word(need[k])}</div>
        </div>
      ))}
    </div>
  );
}

function Lottery({ save }: Props) {
  if (save.off?.lottery) {
    return (
      <NbSection title="How the lottery landed">
        <ul className="nb-list">
          {[...save.off.lottery]
            .sort((a, b) => a.pick - b.pick)
            .map((x) => (
              <li key={x.t} className={`flex items-center gap-2.5 py-2 ${x.t === save.team ? "font-semibold" : ""}`}>
                <span className="nb-num w-7 text-xl">{x.pick}</span>
                <NbBadge team={save.teams[x.t]} size={26} />
                <span className="min-w-0 flex-1 truncate text-sm">{save.teams[x.t]!.n}</span>
                <span className="text-[11px] text-muted-foreground">{x.pick < x.before ? `Up ${x.before - x.pick}` : x.pick > x.before ? `Down ${x.pick - x.before}` : "Held"}</span>
              </li>
            ))}
        </ul>
      </NbSection>
    );
  }
  if (save.off) return <Empty title="Next lottery is a season away" hint="The odds build here once games are being played." />;
  const early = save.phase === "reg" && save.day < DAY.dec15;
  // Before the play-in is settled, the picture comes from today's standings.
  const settled = save.phase === "po";
  const rows = settled ? lotteryPool(save).map((x) => ({ t: x.t, balls: x.balls, odds: x.odds, why: x.why })) : provisional(save);
  const me = rows.find((r) => r.t === save.team);
  return (
    <div>
      <NbSection title={settled ? "The odds are set" : "If the season ended today"}>
        <p className="text-[13px] leading-snug">
          {me ? (
            <>
              You'd have a <b>{(me.odds * 100).toFixed(1)}%</b> chance at the first pick. {me.why}.
            </>
          ) : (
            "You're in a playoff spot, so you're not in the lottery."
          )}
          {early ? " It's early: this will move a lot." : ""}
        </p>
        <ul className="nb-list mt-2">
          {rows.map((x) => (
            <li key={x.t} className={`flex items-center gap-2.5 py-2 ${x.t === save.team ? "font-semibold" : ""}`}>
              <NbBadge team={save.teams[x.t]} size={26} />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm">{save.teams[x.t]!.n}</span>
                <span className="block text-[11px] font-normal text-muted-foreground">{recordOf(save, x.t)}</span>
              </span>
              <span className="flex w-16 justify-end gap-1" aria-label={`${x.balls} balls`}>
                {save.lg.lottery === "321" && Array.from({ length: x.balls }, (_, i) => <span key={i} className="h-2.5 w-2.5 rounded-full bg-primary" />)}
              </span>
              <span className="nb-num w-12 text-right text-lg">{(x.odds * 100).toFixed(1)}</span>
            </li>
          ))}
        </ul>
      </NbSection>
      {save.lg.lottery === "321" && (
        <NbSection title="How it works now">
          <ul className="space-y-1.5 text-[13px] leading-snug text-muted-foreground">
            <li>Sixteen teams are in it: everyone except the top six seeds in each conference and the two winners of the seven-eight play-in games.</li>
            <li>Missing the play-in gets you three balls. The three worst records get only two, so losing on purpose costs you, but they can't pick lower than 12th.</li>
            <li>Nine and ten seeds get two balls. The losers of the seven-eight games get one.</li>
            <li>Every lottery pick is drawn. Nobody can pick first two years running or in the top five three years running.</li>
          </ul>
        </NbSection>
      )}
    </div>
  );
}

function provisional(save: NbaSave): { t: number; balls: number; odds: number; why: string }[] {
  const rows = [...standings(save)].sort((a, b) => a.pct - b.pct);
  const worst = rows.slice(0, 3).map((r) => r.t);
  const out: { t: number; balls: number; odds: number; why: string }[] = [];
  if (save.lg.lottery !== "321") {
    rows.slice(0, 14).forEach((r, i) => out.push({ t: r.t, balls: save.lg.lottery === "flat" ? 1 : [14, 14, 14, 12.5, 10.5, 9, 7.5, 6, 4.5, 3, 2, 1.5, 1, 0.5][i]!, odds: 0, why: "By record" }));
  } else
    for (const conf of [0, 1]) {
      const order = [...standings(save)].filter((r) => save.teams[r.t]!.conf === conf).sort((a, b) => b.pct - a.pct);
      order.slice(10).forEach((r) => out.push(worst.includes(r.t) ? { t: r.t, balls: 2, odds: 0, why: "One of the three worst records: two balls" } : { t: r.t, balls: 3, odds: 0, why: "Out of the play-in: three balls" }));
      order.slice(8, 10).forEach((r) => out.push({ t: r.t, balls: 2, odds: 0, why: "Nine or ten seed: two balls" }));
      const eight = order[7];
      if (eight) out.push({ t: eight.t, balls: 1, odds: 0, why: "Seven-eight loser if the favorite wins: one ball" });
    }
  const total = out.reduce((s, x) => s + x.balls, 0);
  for (const x of out) x.odds = x.balls / total;
  const pos = new Map(rows.map((r, i) => [r.t, i]));
  return out.sort((a, b) => pos.get(a.t)! - pos.get(b.t)!);
}
