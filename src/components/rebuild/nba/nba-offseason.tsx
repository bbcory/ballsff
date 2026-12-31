/**
 * Rebuild NBA — the offseason on Home, one step at a time: season review, lottery night, the
 * draft room, options and extensions, free agency day by day, Summer League and training camp.
 */
import { mvpLine } from "@/lib/rebuild/mvp-line";
import type { Card as PickCardData } from "../pick-card";
import { MvpCards } from "../mvp-card";
import { lotteryLine } from "@/lib/rebuild/lottery-line";
import { arcadeOn } from "@/lib/rebuild/arcade";
import { portionsOf, whole } from "@/lib/rebuild/portions";
import { useEffect, useMemo, useState } from "react";
import { FastForward, Play } from "lucide-react";
import { toast } from "sonner";
import { askConfirm } from "@/components/confirm-host";
import { celebrate, Empty, Flag, Ghost, Plate } from "../ui";
import { TermsSheet } from "./nba-agents";
import { FINISH } from "./nba-league";
import { BoardList, NeedBars, scoutWord } from "./nba-scout";
import { pickCard } from "../pick-card";
import { playoffRun } from "@/lib/rebuild/nba/run";
import { aboutHoops } from "@/lib/rebuild/about-him";
import { fitNumbers } from "@/lib/rebuild/nba/nums";
import { ExpansionDesk, VoteCard } from "./nba-office-league";
import { Hard } from "../hard";
import { faceUrl, NbBadge, NbCta, NbFace, NbLink, NbRow, NbSection, ps } from "./nba-ui";
import type { HomeProps } from "./nba-home";
import { levels, ROSTER_MAX, seasonText, TWO_WAY_SLOTS, ZONE_NAME, zoneOf } from "@/lib/rebuild/nba/cba";
import { potText, TRAIT_LABEL, traitRead } from "@/lib/rebuild/nba/dev";
import { prospects, boardChoice, draftDone, draftSlots, makePick, simDraft, slotNow } from "@/lib/rebuild/nba/draft";
import { jobWord, takeJob } from "@/lib/rebuild/nba/people";
import { answerSheet, faDay, optionCalls, talkState, type OptionCall } from "@/lib/rebuild/nba/market";
import { payroll, waive, waiveCost } from "@/lib/rebuild/nba/office";
import { offseasonSteps, blocker, FA_DAYS, OFF_STEPS, optKey, STEP_NAME, STEP_NOTE } from "@/lib/rebuild/nba/offseason";
import { byId, lastYear, rosterOf, type NbaSave } from "@/lib/rebuild/nba/save";
import { expansionDue } from "@/lib/rebuild/nba/votes";
import { assetLabel, dealText, executeDeal, moveUpOffers } from "@/lib/rebuild/nba/trade";
import { money, type NPlayer } from "@/lib/rebuild/nba/types";
import { askOf } from "@/lib/rebuild/nba/value";

export function OffseasonDesk(props: HomeProps) {
  const { save, work, busy } = props;
  const off = save.off!;
  const at = OFF_STEPS.indexOf(off.step);
  const block = blocker(save);
  const next = OFF_STEPS[at + 1];
  // (In arcade free agency's days go one by one with the screen alive between them; otherwise all in one go.)
  const run = function* (s: NbaSave) {
    const why = yield* offseasonSteps(s);
    if (why) toast.error(why);
    window.scrollTo({ top: 0 });
  };
  const go = () =>
    work(
      off.step === "camp" ? "Building the schedule…" : off.step === "fa" ? "Finishing free agency…" : off.step === "options" ? "Turning the year over…" : "Moving on…",
      (s) => void whole(run(s)),
      (s) => portionsOf(run(s), () => (s.off?.faDay ?? FA_DAYS) / FA_DAYS),
    );
  // New look: the owners' vote is its own page, after your own season.
  const [atVote, setAtVote] = useState(false);
  const voteDue = arcadeOn() && !save.league && off.step === "recap" && !!save.lg.pending;
  const voting = arcadeOn() && !save.league && off.step === "recap" && atVote;
  return (
    <div>
      <ol className="flex gap-1" aria-label="Offseason steps">
        {OFF_STEPS.map((s, i) => (
          <li key={s} className={`h-1.5 flex-1 rounded-full ${i < at ? "bg-foreground/50" : i === at ? "bg-[var(--tm-ink)]" : "bg-surface-2"}`} />
        ))}
      </ol>
      <div className="mt-2 flex items-baseline justify-between gap-2">
        <h2 className="font-display text-3xl leading-none">{voting ? "The owners' vote" : STEP_NAME[off.step]}</h2>
        <span className="text-[11px] text-muted-foreground">
          Step {at + 1} of {OFF_STEPS.length}
        </span>
      </div>
      <p className="mt-1 text-[13px] leading-snug text-muted-foreground">{voting ? "One vote, and the offseason goes on." : STEP_NOTE[off.step]}</p>

      <div className="mt-5">
        {/* (With the new look your own season comes first and the owners' vote under it.) */}
        {off.step === "recap" && !arcadeOn() && <VoteCard save={save} update={props.update} />}
        {off.step === "recap" && !voting && <Recap {...props} />}
        {off.step === "recap" && arcadeOn() && (voting || save.league) && <VoteCard save={save} update={props.update} />}
        {off.step === "lottery" && <LotteryNight {...props} />}
        {off.step === "draft" && <DraftRoom {...props} />}
        {off.step === "options" && (expansionDue(save) ? <ExpansionDesk {...props} /> : <Options {...props} />)}
        {off.step === "fa" && <FreeAgency {...props} />}
        {off.step === "summer" && <Summer {...props} />}
        {off.step === "camp" && <Camp {...props} />}
      </div>

      {/* In a friends league the commissioner's desk moves the calendar. */}
      {!save.league && <div className="mt-6">
        <NbCta icon={off.step === "camp" ? Play : FastForward} onClick={voteDue && !atVote ? () => (setAtVote(true), window.scrollTo({ top: 0 })) : go} disabled={!!busy || !!block} sub={block ?? undefined}>
          {busy ?? (voteDue && !atVote ? "On to the owners' vote" : next ? `On to ${STEP_NAME[next] === "The draft" ? "the draft" : STEP_NAME[next].toLowerCase().replace("summer league", "Summer League")}` : "Start the season")}
        </NbCta>
      </div>}
    </div>
  );
}

// ---------------------------------------------------------------- season review

function Run({ save }: { save: NbaSave }) {
  const run = playoffRun(save.po, save.team);
  if (!run.length) return null;
  return (
    <NbSection title="Your playoff run">
      <ul className="nb-list">
        {run.map((r) => (
          <li key={r.round} className="flex items-center gap-2.5 py-2">
            <NbBadge team={save.teams[r.foe]} size={26} />
            <span className="min-w-0 flex-1">
              <span className="block text-[13px] text-muted-foreground">{r.round}</span>
              <span className="block text-[15px] font-semibold leading-tight">
                {r.won ? "Beat" : "Lost to"} the {save.teams[r.foe]?.n}
              </span>
            </span>
            <span className={`nb-num text-2xl ${r.won ? "text-success" : "text-destructive"}`}>
              {r.mine}–{r.theirs}
            </span>
          </li>
        ))}
      </ul>
    </NbSection>
  );
}

/** Your man won it: the card for him, the season's MVP and then the Finals'. */
function mvpCards(save: NbaSave): PickCardData[] {
  const h = save.hist[save.hist.length - 1];
  if (!h) return [];
  const team = save.teams[save.team]!;
  return ([["mvp", "MVP", "Most Valuable Player"], ["fmvp", "Finals MVP", "Finals MVP"]] as const).flatMap(([k, what, title]) => {
    const w = h.aw[k];
    if (!w || w.t !== save.team || h.team !== save.team) return [];
    const wins = save.hist.flatMap((x) => (x.aw[k] && x.aw[k]!.t === x.team ? [{ id: x.aw[k]!.id, s: x.s }] : []));
    const p = byId(save, w.id);
    return [{ tag: `${h.s} · ${title}`, colors: team, name: w.n, number: p?.j, sub: w.x, line: mvpLine(wins, { id: w.id, s: h.s }, what), go: "Shake his hand", face: p && faceUrl(p) ? <NbFace p={{ ...p, j: "" }} team={team} size={104} /> : null }];
  });
}

function Recap({ save, update, openPlayer, goTab }: HomeProps) {
  const h = save.hist[save.hist.length - 1];
  const aw = save.aw;
  if (!h) return null;
  const mine = h.rec[save.team] ?? [0, 0, 0];
  const champ = save.teams[h.champ]!;
  const best = rosterOf(save, save.team)
    .filter((p) => p.s.gp >= 20)
    .sort((a, b) => b.s.pts / b.s.gp - a.s.pts / a.s.gp)
    .slice(0, 5);
  const awards: [string, NonNullable<typeof aw>["mvp"]][] = aw
    ? [
        ["MVP", aw.mvp],
        ["Finals MVP", aw.fmvp],
        ["Defensive Player", aw.dpoy],
        ["Rookie", aw.roy],
        ["Sixth Man", aw.six],
        ["Most Improved", aw.mip],
      ]
    : [];
  const honored = aw ? aw.all.flatMap((five, i) => five.map((id) => ({ id, i }))).filter((x) => byId(save, x.id)?.t === save.team) : [];
  return (
    <div>
      {arcadeOn() && <MvpCards store={`bb-mvp-card:nba:${save.slot}:${save.seed}:${h.s}`} cards={mvpCards(save)} />}
      <div className="flex items-end justify-between gap-3">
        <div>
          <div className="nb-num text-[3.4rem]">
            {mine[0]}–{mine[1]}
          </div>
          <div className={`text-sm font-semibold ${mine[2] === 6 ? "text-primary" : ""}`}>{FINISH[mine[2]]}</div>
        </div>
        <div className="pb-1 text-right">
          <NbBadge team={champ} size={40} className="ml-auto" />
          <div className="mt-1 text-[11px] text-muted-foreground">{champ.n} won it all</div>
        </div>
      </div>
      {arcadeOn() && <Run save={save} />}
      <Verdict save={save} update={update} />
      {honored.length > 0 && (
        <p className="mt-3 text-sm">
          {honored.map((x) => `${byId(save, x.id)!.n} made All-League ${["First", "Second", "Third"][x.i]} Team`).join(". ")}.
        </p>
      )}
      <NbSection title="Who carried you">
        <ul className="nb-list">
          {best.map((p) => (
            <li key={p.id}>
              <NbRow p={p} team={save.teams[save.team]} size={32} sub={`${(p.s.pts / p.s.gp).toFixed(1)} pts, ${((p.s.orb + p.s.drb) / p.s.gp).toFixed(1)} reb, ${(p.s.ast / p.s.gp).toFixed(1)} ast in ${p.s.gp} games`} onClick={() => openPlayer(p.id)} />
            </li>
          ))}
        </ul>
      </NbSection>
      {awards.some(([, w]) => w) && (
        <NbSection title="The awards" action={<NbLink onClick={() => goTab("league", "awards")}>All of them</NbLink>}>
          <ul className="nb-list">
            {awards
              .filter(([, w]) => !!w)
              .map(([label, w]) => (
                <li key={label}>
                  <button type="button" onClick={() => openPlayer(w!.id)} className="flex w-full items-center gap-2.5 py-2 text-left">
                    <NbBadge team={save.teams[w!.t]} size={26} />
                    <span className="w-[6.8rem] shrink-0 text-[12px] text-muted-foreground">{label}</span>
                    <span className="min-w-0 flex-1 truncate text-sm font-semibold">{w!.n}</span>
                  </button>
                </li>
              ))}
          </ul>
        </NbSection>
      )}
    </div>
  );
}

/** The owner's read on the season, and the jobs on offer if he's let you go. */
function Verdict({ save, update }: Pick<HomeProps, "save" | "update">) {
  const r = save.job.review;
  if (!r) return null;
  return (
    <div className={`mt-4 border-l-4 py-1 pl-3 ${save.job.fired ? "border-destructive" : r.to >= r.from ? "border-success" : "border-warning"}${ps("ps-paper nb-paper nb-note")}`}>
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-sm font-semibold">{save.job.fired ? "You've been fired" : `The owner: ${jobWord(r.to).toLowerCase()}`}</span>
        <span className="text-[12px] text-muted-foreground">
          {arcadeOn() ? "Job security " : ""}{r.from} → <b className="text-foreground">{r.to}</b>
        </span>
      </div>
      <p className="mt-0.5 text-[13px] leading-snug text-muted-foreground">{r.x.join(" ")}</p>
      {save.job.fired && (
        <div className="mt-3">
          <p className="text-[13px]">Three teams called. Where to next?</p>
          <ul className="mt-2 space-y-2">
            {(save.job.offers ?? []).map((t) => {
              const h = save.hist[save.hist.length - 1]?.rec[t];
              const best = rosterOf(save, t).sort((a, b) => b.ovr - a.ovr)[0];
              return (
                <li key={t}>
                  <button
                    type="button"
                    className="flex w-full items-center gap-3 rounded-md border border-border p-3 text-left active:bg-surface-2"
                    onClick={async () => {
                      const ok = await askConfirm({ title: `Take the ${save.teams[t]!.n} job?`, description: "You start over with a new owner and a new roster in this same league.", confirmLabel: "Take it", cancelLabel: "Not yet" });
                      if (ok) update((s) => takeJob(s, t));
                    }}
                  >
                    <NbBadge team={save.teams[t]} size={36} />
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-semibold">
                        {save.teams[t]!.city} {save.teams[t]!.n}
                      </span>
                      <span className="block text-[11px] text-muted-foreground">
                        {h ? `${h[0]}-${h[1]} last season` : ""}
                        {best ? ` · ${best.n} (${best.ovr})` : ""} · payroll {money(payroll(save, t, save.season + 1))} next season
                      </span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------- lottery night

function LotteryNight({ save, update, openPlayer }: HomeProps) {
  const off = save.off!;
  const list = useMemo(() => [...(off.lottery ?? [])].sort((a, b) => b.pick - a.pick), [off.lottery]);
  const done = !!off.seen?.["lot"];
  const [n, setN] = useState(0);
  const [on, setOn] = useState(false);
  const me = list.find((x) => x.t === save.team);
  const owned = draftSlots(save).filter((s) => s.t === save.team);
  const shown = done ? list.length : n;
  const finish = () => update((s) => void ((s.off!.seen ??= {})["lot"] = 1), ["lottery"]);
  useEffect(() => {
    if (!on || done) return;
    if (n >= list.length) {
      finish();
      return;
    }
    // The last three get a longer pause.
    const t = setTimeout(() => setN(n + 1), n >= list.length - 3 ? 1500 : 620);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [on, n, done, list.length]);
  return (
    <div>
      <p className="text-sm leading-snug">
        {me ? (
          <>
            You went in with a <b>{(me.odds * 100).toFixed(1)}%</b> chance at the first pick. By record alone you'd pick {me.before}.
          </>
        ) : (
          "You weren't in the lottery this year."
        )}
      </p>
      {/* (The league's real 3-2-1 rule: without the sentence the odds look like a mistake.) */}
      {arcadeOn() && save.lg.lottery === "321" && me && me.before <= 3 && <p className="mt-1 text-sm font-semibold leading-snug">New rule: the three worst teams get fewer chances.</p>}
      {!done && !on && (
        <div className="mt-3 grid grid-cols-2 gap-2">
          <button type="button" onClick={() => setOn(true)} className="h-11 rounded-md bg-foreground text-sm font-semibold text-background">
            Open the envelopes
          </button>
          <Ghost onClick={finish}>Just show me</Ghost>
        </div>
      )}
      {arcadeOn() && done && me && (
        <MvpCards
          store={`bb-lottery-card:${save.slot}:${save.seed}:${save.season}`}
          cards={[{ tag: "Draft lottery", colors: save.teams[save.team]!, name: `${save.teams[save.team]!.city} ${save.teams[save.team]!.n}`, sub: "", line: lotteryLine(me.pick, me.before, prospects(save).sort((a, b) => a.pr!.rk - b.pr!.rk)[0]?.n), go: "On to the draft", face: <span className="font-display text-[7rem] leading-none">{me.pick}</span> }]}
        />
      )}
      {(on || done) && (
        <ul className="mt-3 space-y-1">
          {list.slice(0, shown).reverse().map((x) => {
            const team = save.teams[x.t]!;
            const top = x.pick === 1;
            const mine = x.t === save.team;
            return (
              <li key={x.t} className={`nb-pop flex items-center gap-2.5 rounded-md px-2.5 ${top ? "border-2 border-primary py-3" : mine ? "border border-[var(--tm-ink)] py-1.5" : "py-1.5"}`}>
                <span className={`nb-num w-8 ${top ? "text-4xl text-primary" : "text-xl"}`}>{x.pick}</span>
                <NbBadge team={team} size={top ? 40 : 26} />
                <span className="min-w-0 flex-1">
                  <span className={`block truncate font-semibold ${top ? "text-lg" : "text-sm"}`}>{top ? `${team.city} ${team.n}` : team.n}</span>
                  {top && <span className="block text-[11px] text-muted-foreground">win the lottery with a {(x.odds * 100).toFixed(1)}% chance</span>}
                </span>
                <span className={`text-[11px] font-semibold ${x.pick < x.before ? "text-success" : x.pick > x.before ? "text-destructive" : "text-muted-foreground"}`}>{x.pick < x.before ? `Up ${x.before - x.pick}` : x.pick > x.before ? `Down ${x.pick - x.before}` : "Held"}</span>
              </li>
            );
          })}
        </ul>
      )}
      {done && (
        <NbSection title="Your picks">
          {owned.length === 0 ? (
            <p className="text-sm text-muted-foreground">You have no picks in this draft. You can still trade for one.</p>
          ) : (
            <ul className="nb-list">
              {owned.map((s) => (
                <li key={s.n} className="flex items-center gap-3 py-2">
                  <span className="nb-num w-10 text-2xl">{s.n}</span>
                  <span className="text-sm">
                    {s.r === 1 ? "First" : "Second"} round{s.note ? <span className="text-muted-foreground"> · {s.note}</span> : ""}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </NbSection>
      )}
      {(off.ret?.length ?? 0) > 0 && (
        <NbSection title="Calling it a career">
          <ul className="nb-list">
            {off.ret!.slice(0, 8).map((r) => {
              const hof = save.hof.some((h) => h.id === r.id && h.s === save.season);
              return (
                <li key={r.id}>
                  <button type="button" onClick={() => openPlayer(r.id)} className="flex w-full items-center gap-2 py-2 text-left">
                    <NbBadge team={r.t >= 0 ? save.teams[r.t] : undefined} size={24} />
                    <span className="min-w-0 flex-1 truncate text-sm font-semibold">{r.n}</span>
                    {hof && <Flag tone="gold">Hall of Fame</Flag>}
                    <span className="text-[12px] text-muted-foreground">{r.age}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </NbSection>
      )}
    </div>
  );
}

// ---------------------------------------------------------------- the draft

/** One sentence from the scouts, for the card. */
function scoutLine(save: NbaSave, p: NPlayer): string {
  const word = scoutWord(save, p);
  if (word.startsWith("Early read: ")) return `Our scouts' early read: ${word.slice(12).toLowerCase()}.`;
  if (word === "Better than his ranking") return "Our scouts say he's better than his ranking.";
  if (word === "Scouts have concerns") return "Our scouts have concerns about him.";
  return p.pr?.rk ? `Most boards had him at No. ${p.pr.rk}.` : "Welcome to the team.";
}

function DraftRoom(props: HomeProps) {
  const { save, update, work, busy, openPlayer, goTrade } = props;
  const slots = draftSlots(save);
  const now = slotNow(save);
  const made = save.off!.picks ?? [];
  const mineNow = now?.t === save.team;
  const nextMine = slots.slice(now ? now.n - 1 : slots.length).find((s) => s.t === save.team);
  const [all, setAll] = useState(false);
  const offers = useMemo(() => (mineNow ? moveUpOffers(save) : []), [mineNow, save, made.length, save.picks.length]); // eslint-disable-line react-hooks/exhaustive-deps
  const recent = [...made].reverse().slice(0, all ? 60 : 6);
  const myKey = now ? `pk:${save.season}:${now.r}:${now.o}` : "";

  const pick = async (p: NPlayer) => {
    if (!now) return;
    const ok = await askConfirm({ title: `Draft ${p.n}?`, description: `${p.p}${p.col ? ` from ${p.col}` : ""}, with pick ${now.n}.`, confirmLabel: "Make the pick", cancelLabel: "Not yet" });
    if (!ok) return;
    let good = false;
    // (What the scouts said is read before the pick: after it he is a player, not a prospect.)
    const line = scoutLine(save, p);
    let man: NPlayer | undefined;
    update((s) => {
      const r = makePick(s, p.id);
      good = r.ok;
      if (r.ok && arcadeOn()) {
        fitNumbers(s);
        man = s.players.find((x) => x.id === p.id);
      }
      if (!r.ok) toast.error(r.why ?? "That pick didn't go through.");
      return r.ok;
    }, ["pick", p.id]);
    if (!good) return;
    const mine = save.teams[save.team]!;
    if (man) pickCard({ tag: `Round ${now.r} · Pick ${now.n}`, colors: mine, name: man.n, number: man.j, sub: [man.p, man.col].filter(Boolean).join(" · "), line: [aboutHoops(man), line].filter(Boolean).join(" "), face: faceUrl(man) ? <NbFace p={{ ...man, j: "" }} team={mine} size={104} /> : null });
    else celebrate({ tag: `Pick ${now.n}`, title: p.n, sub: p.col ? `${p.p}, ${p.col}` : p.p, tone: "team" });
  };

  return (
    <div>
      {now ? (
        <div className={`rounded-md border p-3 ${mineNow ? "border-2 border-[var(--tm-ink)]" : "border-border"}${ps("ps-paper")}`}>
          <div className="flex items-center gap-3">
            <span className="nb-num text-5xl">{now.n}</span>
            <NbBadge team={save.teams[now.t]} size={40} />
            <span className="min-w-0 flex-1">
              <span className="block text-base font-semibold">{mineNow ? "You're on the clock" : `${save.teams[now.t]!.n} are up`}</span>
              <span className="block text-[11px] leading-snug text-muted-foreground">
                Round {now.r}
                {now.note ? ` · ${now.note}` : ""}
                {!mineNow ? (nextMine ? ` · you pick at ${nextMine.n}, ${nextMine.n - now.n} away` : " · you have no picks left") : ""}
              </span>
            </span>
          </div>
          {!mineNow && (
            <div className="mt-3 grid grid-cols-2 gap-2">
              {!save.league && <button type="button" disabled={!!busy} onClick={() => work("Picks coming in…", (s) => void simDraft(s))} className="h-11 rounded-md bg-foreground text-sm font-semibold text-background disabled:opacity-50">
                {nextMine ? "Go to my pick" : "Finish the draft"}
              </button>}
              <Ghost onClick={() => goTrade(`t:${now.t},w:pk:${save.season}:${now.r}:${now.o}`)}>Trade for this pick</Ghost>
            </div>
          )}
          {mineNow && (
            <div className="mt-3">
              <NeedBars save={save} />
              <div className="mt-3 grid grid-cols-2 gap-2">
                <Ghost onClick={() => goTrade(`g:${myKey}`)}>Trade the pick</Ghost>
                <Ghost
                  onClick={async () => {
                    if (save.league) {
                      const ok = await askConfirm({ title: "Let the scouts make this pick?", description: "They take the best player on your board, or off the rankings if you don't have one.", confirmLabel: "Let them pick", cancelLabel: "Not yet" });
                      if (ok) update((s) => void makePick(s, boardChoice(s)!.id), ["autopick"]);
                      return;
                    }
                    const ok = await askConfirm({ title: "Let the scouts finish the draft?", description: "They make the rest of your picks from your board first, then from the rankings.", confirmLabel: "Let them pick", cancelLabel: "Not yet" });
                    if (ok) work("Finishing the draft…", (s) => void simDraft(s, { toEnd: true }));
                  }}
                >
                  Let my scouts pick
                </Ghost>
              </div>
            </div>
          )}
        </div>
      ) : (
        <p className="text-sm">
          The draft is over. {made.filter((m) => m[1] === save.team).length ? "Here's who you took." : "You didn't make a pick."}
        </p>
      )}

      {offers.length > 0 && (
        <NbSection title="Teams calling about your pick">
          <ul className="space-y-2">
            {offers.map((o) => (
              <li key={o.from} className="rounded-md border border-border p-3">
                <div className="flex items-center gap-2.5">
                  <NbBadge team={save.teams[o.from]} size={28} />
                  <span className="min-w-0 flex-1 text-[13px] leading-snug">
                    <b>{save.teams[o.from]!.n}</b> want to move up. You'd get <b>{o.deal.get.map((k) => assetLabel(save, k)).join(" and ")}</b>.
                  </span>
                </div>
                <div className="mt-2 grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    className="h-10 rounded-md bg-foreground text-sm font-semibold text-background"
                    onClick={async () => {
                      const ok = await askConfirm({ title: `Move down with the ${save.teams[o.from]!.n}?`, description: `You send pick ${now!.n} and get ${o.deal.get.map((k) => assetLabel(save, k)).join(" and ")}.`, confirmLabel: "Take the deal", cancelLabel: "Not yet" });
                      if (!ok) return;
                      const got = o.deal.get.map((k) => assetLabel(save, k));
                      update((s) => executeDeal(s, o.deal), ["deal", o.deal]);
                      if (arcadeOn()) pickCard({ tag: `Pick ${now!.n} traded. You get`, colors: save.teams[save.team]!, got });
                    }}
                  >
                    Take it
                  </button>
                  <Ghost className="!min-h-10" onClick={() => goTrade(dealText(o.deal))}>
                    Change it
                  </Ghost>
                </div>
              </li>
            ))}
          </ul>
        </NbSection>
      )}

      {made.length > 0 && (
        <NbSection title={draftDone(save) ? "The picks" : "Just picked"} action={made.length > 6 ? <NbLink onClick={() => setAll(!all)}>{all ? "Show fewer" : `All ${made.length}`}</NbLink> : undefined}>
          {draftDone(save) && <MyClass save={save} openPlayer={openPlayer} />}
          <ul className="nb-list">
            {recent.map(([n, t, id]) => {
              const p = byId(save, id);
              if (!p) return null;
              return (
                <li key={n}>
                  <button type="button" onClick={() => openPlayer(id)} className={`flex w-full items-center gap-2.5 py-1.5 text-left ${t === save.team ? "font-semibold" : ""}`}>
                    <span className="nb-num w-7 text-lg text-muted-foreground">{n}</span>
                    <NbBadge team={save.teams[t]} size={24} />
                    <span className="min-w-0 flex-1 truncate text-sm">{p.n}</span>
                    <span className="text-[11px] font-normal text-muted-foreground">
                      {p.p}{p.col ? ` · ${p.col}` : ""}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </NbSection>
      )}

      {now && (
        <NbSection title={mineNow ? "Who's left" : "Best available"} action={<span className="text-[11px] text-muted-foreground">Overall · ceiling</span>}>
          <BoardList save={save} update={update} openPlayer={openPlayer} onPick={mineNow ? (p) => void pick(p) : undefined} limit={mineNow ? 20 : 8} />
        </NbSection>
      )}
    </div>
  );
}

function MyClass({ save, openPlayer }: { save: NbaSave; openPlayer: (id: string) => void }) {
  const mine = (save.off!.picks ?? []).filter((m) => m[1] === save.team);
  if (!mine.length) return null;
  return (
    <ul className="mb-3 space-y-2">
      {mine.map(([n, , id]) => {
        const p = byId(save, id);
        if (!p) return null;
        return (
          <li key={n}>
            <button type="button" onClick={() => openPlayer(id)} className="flex w-full items-center gap-3 rounded-md border border-[var(--tm-ink)] p-2.5 text-left">
              <NbFace p={p} team={save.teams[save.team]} size={44} />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold">{p.n}</span>
                <span className="block text-[11px] text-muted-foreground">
                  Pick {n} · {p.p}{p.col ? ` · ${p.col}` : ""} · ceiling {potText(save.seed, p)}
                </span>
                <span className="block text-[11px] text-muted-foreground">{p.t === -3 ? "Staying overseas for now. You keep his rights." : p.r === "tw" ? "Two-way deal" : p.c ? `${money(p.c.y[0]!)} next season` : ""}</span>
              </span>
              <Plate v={p.ovr} />
            </button>
          </li>
        );
      })}
    </ul>
  );
}

// ---------------------------------------------------------------- options and extensions

function Options({ save, update, openPlayer }: HomeProps) {
  const off = save.off!;
  const [terms, setTerms] = useState<string | null>(null);
  const calls = optionCalls(save, save.team).filter((c) => c.kind !== "player");
  const team = save.teams[save.team]!;
  const say = (c: OptionCall) => {
    const k = optKey(c.p.id, c.kind, c.season);
    return off.seen?.[k] ? true : off.seen?.[`${k}:no`] ? false : c.lean;
  };
  const set = (c: OptionCall, yes: boolean) =>
    update((s) => {
      const k = optKey(c.p.id, c.kind, c.season);
      const seen = (s.off!.seen ??= {});
      delete seen[k];
      delete seen[`${k}:no`];
      seen[yes ? k : `${k}:no`] = 1;
    }, ["opt", optKey(c.p.id, c.kind, c.season), yes]);
  const expiring = rosterOf(save, save.team).filter((p) => p.c && p.c.k !== "tw" && p.c.k !== "d10" && lastYear(p) === save.season);
  const extend = rosterOf(save, save.team)
    .filter((p) => p.ovr >= 70 && lastYear(p) <= save.season + 1 && talkState(save, p).can)
    .sort((a, b) => b.ovr - a.ovr);
  const nextPay = payroll(save, save.team, save.season + 1);
  const nextLv = levels(Math.round(save.cap * 1.07));
  const kindText = { team: "Team option", rookie: "Rookie-deal option", qo: "Qualifying offer", player: "Player option" } as const;
  const p = byId(save, terms ?? undefined);
  return (
    <div>
      <div className="flex items-end justify-between gap-3">
        <div>
          <div className="text-[11px] text-muted-foreground">Committed for {seasonText(save.season + 1)}</div>
          <div className="nb-num text-[2.6rem]">{money(nextPay)}</div>
        </div>
        <div className="pb-1 text-right text-[11px] leading-snug text-muted-foreground">
          Next cap about {money(nextLv.cap)}
          <br />
          {ZONE_NAME[zoneOf(nextPay, nextLv)]}
        </div>
      </div>
      {(off.pol?.length ?? 0) > 0 && (
        <NbSection title={<>Your players' options<Hard w="nba.option" /></>}>
          <ul className="nb-list">
            {off.pol!.map(([id, stay, note]) => {
              const x = byId(save, id);
              if (!x) return null;
              return (
                <li key={id}>
                  <NbRow p={x} team={team} size={32} tag={<Flag tone={stay ? "good" : "bad"}>{stay ? "Stays" : "Opts out"}</Flag>} note={note} onClick={() => openPlayer(id)} />
                </li>
              );
            })}
          </ul>
        </NbSection>
      )}
      <NbSection title={<>Your calls<Hard w={calls.some((c) => c.kind === "qo") ? "nba.qo" : "nba.option"} /></>}>
        {calls.length === 0 ? (
          <p className="text-sm text-muted-foreground">No options or qualifying offers to decide this summer.</p>
        ) : (
          <ul className="nb-list">
            {calls.map((c) => {
              const yes = say(c);
              return (
                <li key={optKey(c.p.id, c.kind, c.season)} className="pb-3">
                  <NbRow p={c.p} team={team} size={32} sub={`${kindText[c.kind]} · ${money(c.amt)} for ${seasonText(c.season)}`} note={c.note} onClick={() => openPlayer(c.p.id)} />
                  <div className="mt-1 grid grid-cols-2 gap-2">
                    {([true, false] as const).map((v) => (
                      <button key={String(v)} type="button" onClick={() => set(c, v)} className={`h-9 rounded-md border text-sm font-semibold ${yes === v ? "border-foreground bg-foreground text-background" : "border-border text-muted-foreground"}`}>
                        {v ? (c.kind === "qo" ? "Make the offer" : "Pick it up") : c.kind === "qo" ? "Don't make it" : "Decline it"}
                      </button>
                    ))}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
        {calls.length > 0 && <p className="mt-1 text-[11px] text-muted-foreground">What's lit is what happens when you move on. Your front office's lean is picked to start.</p>}
      </NbSection>
      {extend.length > 0 && (
        <NbSection title="Lock them up now">
          <ul className="nb-list">
            {extend.map((x) => (
              <li key={x.id}>
                <NbRow
                  p={x}
                  team={team}
                  size={32}
                  tag={lastYear(x) === save.season ? <Flag tone="bad">Deal up</Flag> : undefined}
                  sub={`asks about ${money(askOf(save, x).sal)} · ${x.age}`}
                  onClick={() => openPlayer(x.id)}
                  right={
                    <button type="button" onClick={() => setTerms(x.id)} className="h-8 shrink-0 rounded bg-foreground px-3 text-xs font-semibold text-background">
                      Talk
                    </button>
                  }
                />
              </li>
            ))}
          </ul>
          <p className="mt-1 text-[11px] leading-snug text-muted-foreground">
            {expiring.length ? `${expiring.length} of your deals ${expiring.length === 1 ? "is" : "are"} up. Anyone you don't extend can hear from every team tomorrow. You keep the right to go over the cap for him.` : "None of your deals are up this summer."}
          </p>
        </NbSection>
      )}
      {p && p.t === save.team && <TermsSheet save={save} p={p} mode="extend" update={update} onClose={() => setTerms(null)} />}
    </div>
  );
}

// ---------------------------------------------------------------- free agency

function FreeAgency({ save, update, work, busy, openPlayer, goTab }: HomeProps) {
  const off = save.off!;
  const day = off.faDay ?? 0;
  const [terms, setTerms] = useState<string | null>(null);
  const team = save.teams[save.team]!;
  const pay = payroll(save, save.team);
  const lv = levels(save.cap);
  const std = rosterOf(save, save.team).filter((p) => p.r !== "tw").length;
  const mine = save.players.filter((p) => p.t === -1 && (p.own === save.team || p.rfa === save.team)).sort((a, b) => b.ovr - a.ovr);
  const best = save.players
    .filter((p) => p.t === -1 && !p.pr && p.own !== save.team && p.rfa !== save.team)
    .sort((a, b) => b.ovr - a.ovr)
    .slice(0, 6);
  const target = byId(save, terms ?? undefined);
  const over = day > FA_DAYS;
  const standing = new Set((off.offers ?? []).map((o) => o.id));
  const askSub = (p: NPlayer) => {
    const a = askOf(save, p);
    return `${p.age} · asks ${money(a.sal)}, ${a.years} yr${a.years === 1 ? "" : "s"}`;
  };
  const offerBtn = (p: NPlayer) => (
    <button type="button" onClick={() => setTerms(p.id)} className={`h-8 shrink-0 rounded px-2.5 text-xs font-semibold ${standing.has(p.id) ? "border border-border" : "bg-foreground text-background"}`}>
      {standing.has(p.id) ? "Offer in" : "Offer"}
    </button>
  );
  return (
    <div>
      <div className="grid grid-cols-3 gap-2">
        <div>
          <div className="nb-num text-3xl">{over ? "Done" : day === 0 ? "Talks" : `Day ${day}`}</div>
          <div className="text-[11px] text-muted-foreground">{over ? "Signing period over" : day === 0 ? "No signings yet" : `of ${FA_DAYS}`}</div>
        </div>
        <div>
          <div className="nb-num text-3xl">{lv.cap - pay > 0 ? money(lv.cap - pay) : money(pay)}</div>
          <div className="text-[11px] text-muted-foreground">{lv.cap - pay > 0 ? "Cap room" : `Payroll · ${ZONE_NAME[zoneOf(pay, lv)].toLowerCase()}`}</div>
        </div>
        <div>
          <div className="nb-num text-3xl">{std}</div>
          <div className="text-[11px] text-muted-foreground">under contract</div>
        </div>
      </div>
      {!over && !save.league && (
        <button type="button" disabled={!!busy || !!off.sheets?.length} onClick={() => work("Phones are ringing…", (s) => void faDay(s))} className="mt-3 h-11 w-full rounded-md bg-foreground text-sm font-semibold text-background disabled:opacity-50">
          {busy ?? (day === 0 ? "Open the market" : "Next day")}
        </button>
      )}

      {off.sheets?.map((s) => {
        const p = byId(save, s.id);
        if (!p) return null;
        return (
          <div key={s.id} className={`mt-4 rounded-md border-2 border-[var(--tm-ink)] p-3${ps("ps-paper")}`}>
            <p className="text-sm leading-snug">
              <b>{p.n}</b> signed an offer sheet<Hard w="nba.sheet" /> with the <b>{save.teams[s.from]!.n}</b>: {s.y.length} years, {money(s.y.reduce((a, b) => a + b, 0))}, starting at {money(s.y[0]!)}. Match it and he stays on those terms.
            </p>
            <p className="mt-1 text-[12px] text-muted-foreground">Matching takes your payroll to {money(pay + s.y[0]!)}: {ZONE_NAME[zoneOf(pay + s.y[0]!, lv)].toLowerCase()}.</p>
            <div className="mt-2 grid grid-cols-2 gap-2">
              {([true, false] as const).map((v) => (
                <button
                  key={String(v)}
                  type="button"
                  onClick={() =>
                    update((x) => {
                      const r = answerSheet(x, s.id, v);
                      if (!r.ok) toast.error(r.why);
                      return r.ok;
                    }, ["sheet", s.id, v])
                  }
                  className={`h-10 rounded-md text-sm font-semibold ${v ? "bg-foreground text-background" : "border border-border"}`}
                >
                  {v ? "Match it" : "Let him go"}
                </button>
              ))}
            </div>
          </div>
        );
      })}

      {off.rep && (
        <NbSection title={`What happened on day ${off.rep.d}`}>
          {off.rep.missed.length > 0 && (
            <ul className="mb-2 space-y-1.5">
              {off.rep.missed.map((m) => (
                <li key={m.id} className="border-l-2 border-destructive pl-2.5 text-[13px] leading-snug">
                  <b>{byId(save, m.id)?.n}</b>: {m.why}
                </li>
              ))}
            </ul>
          )}
          {off.rep.signed.length === 0 ? (
            <p className="text-sm text-muted-foreground">A quiet day. Nobody of note signed.</p>
          ) : (
            <ul className="nb-list">
              {off.rep.signed.slice(0, 12).map((s) => {
                const p = byId(save, s.id);
                if (!p) return null;
                return (
                  <li key={s.id}>
                    <button type="button" onClick={() => openPlayer(s.id)} className={`flex w-full items-center gap-2.5 py-1.5 text-left ${s.t === save.team ? "font-semibold" : ""}`}>
                      <NbBadge team={save.teams[s.t]} size={24} />
                      <span className="min-w-0 flex-1 truncate text-sm">{p.n}</span>
                      <span className="text-[11px] font-normal text-muted-foreground">
                        {s.years} yr{s.years === 1 ? "" : "s"}, {money(s.first)}
                      </span>
                      <span className="nb-num w-6 text-right text-base">{p.ovr}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </NbSection>
      )}

      {mine.length > 0 && (
        <NbSection title="Your own free agents">
          <ul className="nb-list">
            {mine.slice(0, 10).map((p) => (
              <li key={p.id}>
                <NbRow p={p} team={team} size={32} tag={p.rfa === save.team ? <Flag tone="gold">Can match</Flag> : undefined} sub={askSub(p)} onClick={() => openPlayer(p.id)} right={offerBtn(p)} />
              </li>
            ))}
          </ul>
          <p className="mt-1 text-[11px] leading-snug text-muted-foreground">You can go over the cap to keep these players. Nobody holds a spot for you: once he signs elsewhere he's gone, unless he's restricted.</p>
        </NbSection>
      )}
      <NbSection title="Best available" action={<NbLink onClick={() => goTab("office", "agents")}>Everyone</NbLink>}>
        <ul className="nb-list">
          {best.map((p) => (
            <li key={p.id}>
              <NbRow p={p} size={32} tag={p.rfa !== undefined ? <Flag>Restricted</Flag> : undefined} sub={askSub(p)} onClick={() => openPlayer(p.id)} right={offerBtn(p)} />
            </li>
          ))}
        </ul>
      </NbSection>
      {!over && !save.league && <p className="mt-2 text-[11px] text-muted-foreground">Moving on plays out the rest of the signing period without you.</p>}
      {target && target.t === -1 && <TermsSheet save={save} p={target} mode="sign" update={update} onClose={() => setTerms(null)} />}
    </div>
  );
}

// ---------------------------------------------------------------- Summer League and camp

function Summer({ save, openPlayer }: HomeProps) {
  const sl = save.off!.sl;
  if (!sl) return <Empty title="No team this year" hint="You didn't have enough young players to send one." />;
  const mine = sl.lines.filter((l) => byId(save, l.id)?.t === save.team);
  const others = sl.lines.filter((l) => byId(save, l.id)?.t === -1);
  const row = (l: (typeof sl.lines)[number]) => {
    const p = byId(save, l.id)!;
    const tr = traitRead(save.seed, p);
    return (
      <li key={l.id}>
        <NbRow p={p} team={p.t >= 0 ? save.teams[p.t] : undefined} size={32} sub={`${(l.pts / l.g).toFixed(1)} pts, ${(l.reb / l.g).toFixed(1)} reb, ${(l.ast / l.g).toFixed(1)} ast`} note={`Ceiling ${potText(save.seed, p)}${tr.conf === "Too early to tell" ? "" : ` · ${tr.conf.toLowerCase()}: ${TRAIT_LABEL[tr.trait]}`}`} onClick={() => openPlayer(l.id)} />
      </li>
    );
  };
  return (
    <div>
      <div className="nb-num text-[3.2rem]">
        {sl.w}–{sl.l}
      </div>
      <p className="text-[13px] leading-snug text-muted-foreground">Five games. A week of watching your young players up close firmed up what the staff thinks of them.</p>
      {mine.length > 0 && (
        <NbSection title="Your players">
          <ul className="nb-list">{mine.map(row)}</ul>
        </NbSection>
      )}
      {others.length > 0 && (
        <NbSection title="On a tryout">
          <ul className="nb-list">{others.map(row)}</ul>
          <p className="mt-1 text-[11px] text-muted-foreground">Free agents who filled out your team. Any of them would take a two-way or minimum deal: open his page to sign him.</p>
        </NbSection>
      )}
    </div>
  );
}

function Camp({ save, update, openPlayer, goTab }: HomeProps) {
  const team = save.teams[save.team]!;
  const roster = rosterOf(save, save.team);
  const std = roster.filter((p) => p.r !== "tw");
  const tw = roster.length - std.length;
  const moved = roster.filter((p) => p.chg && p.chg.d !== 0).sort((a, b) => b.chg!.d - a.chg!.d);
  const cut = std.length - ROSTER_MAX;
  const fringe = [...std].sort((a, b) => a.ovr + (a.pot - a.ovr) * 0.4 - (b.ovr + (b.pot - b.ovr) * 0.4)).slice(0, Math.max(4, cut + 3));
  const league = save.players
    .filter((p) => p.t >= 0 && p.t !== save.team && p.chg && p.chg.d >= 4 && p.ovr >= 78)
    .sort((a, b) => b.chg!.d - a.chg!.d)
    .slice(0, 5);
  const drop = async (p: NPlayer) => {
    const cost = waiveCost(save, p).now.reduce((s, v) => s + v, 0);
    const ok = await askConfirm({ title: `Waive ${p.n}?`, description: `${arcadeOn() ? `${p.n} becomes a free agent. ` : ""}${cost > 0 ? `${money(cost)} stays on your books.` : "Nothing stays on your books."}`, confirmLabel: "Waive him", cancelLabel: "Keep him" });
    if (!ok) return;
    update((s) => {
      const r = waive(s, p.id);
      if (!r.ok) toast.error(r.why);
      return r.ok;
    }, ["waive", p.id]);
  };
  return (
    <div>
      <div className="flex items-baseline gap-5">
        <span>
          <span className={`nb-num text-4xl ${cut > 0 ? "text-destructive" : ""}`}>{std.length}</span>
          <span className="text-sm text-muted-foreground"> of {ROSTER_MAX} players</span>
        </span>
        <span>
          <span className={`nb-num text-4xl ${tw > TWO_WAY_SLOTS ? "text-destructive" : ""}`}>{tw}</span>
          <span className="text-sm text-muted-foreground"> of {TWO_WAY_SLOTS} two-way</span>
        </span>
      </div>
      {cut > 0 && (
        <NbSection title={`${cut} too many`}>
          <ul className="nb-list">
            {fringe.map((p) => (
              <li key={p.id}>
                <NbRow
                  p={p}
                  team={team}
                  size={32}
                  sub={`${p.age} · ceiling ${potText(save.seed, p)}`}
                  onClick={() => openPlayer(p.id)}
                  right={
                    <button type="button" onClick={() => void drop(p)} className="h-8 shrink-0 rounded border border-border px-2.5 text-xs font-semibold">
                      Waive
                    </button>
                  }
                />
              </li>
            ))}
          </ul>
        </NbSection>
      )}
      {std.length < ROSTER_MAX && (
        <div className="mt-3">
          <Ghost className="w-full" onClick={() => goTab("office", "agents")}>
            {ROSTER_MAX - std.length} open spot{ROSTER_MAX - std.length === 1 ? "" : "s"}: look at free agents
          </Ghost>
        </div>
      )}
      <NbSection title="Your summer">
        {moved.length === 0 ? (
          <p className="text-sm text-muted-foreground">Everyone came back about the same.</p>
        ) : (
          <ul className="nb-list">
            {moved.map((p) => (
              <li key={p.id}>
                <NbRow p={p} team={team} size={32} sub={`${p.age} · ceiling ${potText(save.seed, p)}`} note={p.chg!.why.join(". ")} onClick={() => openPlayer(p.id)} right={<span className={`nb-num w-9 shrink-0 text-right text-xl ${p.chg!.d > 0 ? "text-success" : "text-destructive"}`}>{p.chg!.d > 0 ? `+${p.chg!.d}` : p.chg!.d}</span>} />
              </li>
            ))}
          </ul>
        )}
      </NbSection>
      {league.length > 0 && (
        <NbSection title="Big summers elsewhere">
          <ul className="nb-list">
            {league.map((p) => (
              <li key={p.id}>
                <NbRow p={p} team={save.teams[p.t]} size={30} sub={`${save.teams[p.t]!.n} · ${p.age}`} onClick={() => openPlayer(p.id)} right={<span className="nb-num w-9 shrink-0 text-right text-xl text-success">+{p.chg!.d}</span>} />
              </li>
            ))}
          </ul>
        </NbSection>
      )}
    </div>
  );
}
