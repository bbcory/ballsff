/**
 * Rebuild NBA — the front door: your saves, and starting a new one (when to start, which team).
 * Rendered inside the Rebuild front page when the sport switch is on basketball.
 */
import { listed } from "@/lib/rebuild/called";
import { youthWord } from "@/lib/rebuild/nba/youth";
import { setGoal } from "@/lib/rebuild/nba/people";
import { arcadeOn } from "@/lib/rebuild/arcade";
import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { CalendarClock, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { BigChoice, Page, Shelf } from "@/components/rebuild/app/frame";
import { Sheet } from "../kit";
import { Flag, Plate } from "../ui";
import { NbBadge, NbCta, nbVars } from "./nba-ui";
import { NbaExtras } from "./nba-extras";
import { ordinal } from "@/lib/rebuild/nba/brief";
import { levels, seasonText, ZONE_NAME, zoneOf } from "@/lib/rebuild/nba/cba";
import { freshSeed } from "@/lib/games/rng";
import { newSave } from "@/lib/rebuild/nba/league";
import type { NbaPack } from "@/lib/rebuild/nba/pack";
import { NBA_SLOTS } from "@/lib/rebuild/nba/save";
import { deleteNbaSave, listNbaSaves, loadNewFranchisePack, nbaSlotParam, newBlocks, newFouls, writeNbaSave, type NbaSaveMeta } from "@/lib/rebuild/nba/store";
import { fullName, money } from "@/lib/rebuild/nba/types";
import "@/lib/rebuild/nba/wire";
import { dayWords } from "@/lib/rebuild/day";

type Step = { k: "home" } | { k: "when"; slot: number } | { k: "team"; slot: number; start: "today" | "opening" };

interface TeamCard {
  t: number;
  w: number;
  l: number;
  strength: number;
  rank: number;
  payroll: number;
  top: NbaPack["players"];
}

function teamCards(pack: NbaPack): TeamCard[] {
  const cards = pack.teams.map((_, t) => {
    const roster = pack.players.filter((p) => p.t === t).sort((a, b) => b.ovr - a.ovr);
    const w = [1.7, 1.5, 1.3, 1.15, 1, 0.75, 0.6, 0.45, 0.3];
    let s = 0;
    let ws = 0;
    roster.slice(0, 9).forEach((p, i) => {
      s += p.ovr * w[i]!;
      ws += w[i]!;
    });
    let wins = 0;
    let losses = 0;
    for (const g of pack.games) {
      if (g[4] === undefined) continue;
      if (g[2] === t) g[4] > g[5]! ? wins++ : losses++;
      else if (g[3] === t) g[5]! > g[4] ? wins++ : losses++;
    }
    return { t, w: wins, l: losses, strength: ws ? s / ws : 60, rank: 0, payroll: roster.filter((p) => p.r === "nba").reduce((a, p) => a + (p.c?.y[0] ?? 0), 0), top: roster.slice(0, 3) };
  });
  const sorted = [...cards].sort((a, b) => b.strength - a.strength);
  for (const c of cards) c.rank = sorted.indexOf(c) + 1;
  return cards;
}

/** `begin`: go straight into starting a franchise, with this team open (from the walkthrough). */
export function NbaDoor({ begin }: { begin?: { team?: number | undefined } | undefined }) {
  const navigate = useNavigate();
  const [saves, setSaves] = useState<(NbaSaveMeta | null)[] | null>(null);
  const [pack, setPack] = useState<NbaPack | null>(null);
  const [step, setStep] = useState<Step>({ k: "home" });
  const [pick, setPick] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const reload = () => void listNbaSaves().then(setSaves).catch(() => setSaves(Array.from({ length: NBA_SLOTS }, () => null)));
  useEffect(reload, []);
  useEffect(() => void loadNewFranchisePack().then(setPack).catch(() => toast.error("The league data didn't load. Check your connection and try again.")), []);
  const [begun, setBegun] = useState(false);
  useEffect(() => {
    if (!begin || begun || !saves) return;
    setBegun(true);
    const free = saves.findIndex((x) => !x);
    if (free < 0) return;
    setPick(begin.team ?? null);
    setStep({ k: "when", slot: free });
  }, [begin, begun, saves]);
  const cards = useMemo(() => (pack ? teamCards(pack) : []), [pack]);
  const open = (slot: number) => void navigate({ to: "/rebuild/$slot", params: { slot: nbaSlotParam(slot) }, search: { tab: "hub" } });

  const when = step.k === "when" && (
    <Page title="When do you take over?" onBack={() => setStep({ k: "home" })}>
      <div className="grid gap-3">
        <BigChoice icon={<CalendarClock className="h-6 w-6" aria-hidden />} title="Today" note={`The real season so far: real records, real stats, real injuries, the real schedule from here.${pack ? ` Data through ${dayWords(pack.built)}.` : ""}`} onClick={() => setStep({ k: "team", slot: step.slot, start: "today" })} />
        <BigChoice icon={<Sparkles className="h-6 w-6" aria-hidden />} title="Opening night" note="Today's rosters, but every team starts 0-0 and all 82 games are yours to play." onClick={() => setStep({ k: "team", slot: step.slot, start: "opening" })} />
      </div>
    </Page>
  );

  if (step.k === "team") {
    const start = step.start;
    const list = [...cards].sort((a, b) => a.rank - b.rank);
    const chosen = pick !== null ? cards[pick] : undefined;
    const lv = pack ? levels(pack.cap) : null;
    return (
      <Page title="Pick your team" onBack={() => setStep({ k: "when", slot: step.slot })}>
      <div className="nb">
        <p className="mb-1 text-[13px] text-muted-foreground">Best roster first.</p>
          {!pack ? (
            <div className="h-40 animate-pulse bg-surface" />
          ) : (
            <ul className="nb-list">
              {list.map((c) => {
                const team = pack.teams[c.t]!;
                return (
                  <li key={c.t}>
                    <button type="button" onClick={() => setPick(c.t)} className="flex w-full items-center gap-2.5 py-2 text-left">
                      <NbBadge team={team} size={34} />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-semibold">{fullName(team)}</span>
                        <span className="block truncate text-[11px] text-muted-foreground">
                          {start === "today" ? `${c.w}-${c.l} · ` : ""}
                          {c.top
                            .slice(0, 2)
                            .map((p) => listed(p.n, (n) => n.split(" ").slice(-1)[0]!))
                            .join(", ")}
                        </span>
                      </span>
                      <span className="text-right">
                        <span className="nb-num block text-lg">{ordinal(c.rank)}</span>
                        <span className="block text-[10px] text-muted-foreground">roster</span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        {chosen && pack && lv && (
          <div style={nbVars(pack.teams[chosen.t])}>
            <Sheet title={fullName(pack.teams[chosen.t])} onClose={() => setPick(null)}>
              <div className="flex items-center gap-3">
                <NbBadge team={pack.teams[chosen.t]} size={52} />
                <div className="min-w-0 flex-1">
                  <div className="nb-num text-3xl">{start === "today" ? `${chosen.w}-${chosen.l}` : "0-0"}</div>
                  <div className="text-[12px] text-muted-foreground">
                    {ordinal(chosen.rank)}-best roster · {chosen.rank <= 8 ? "Win now" : chosen.rank <= 20 ? "In the middle" : "A rebuild"}
                  </div>
                </div>
                <Flag tone={chosen.rank > 20 ? "gold" : undefined}>{chosen.rank <= 8 ? "Easier" : chosen.rank <= 20 ? "Medium" : "Hard"}</Flag>
              </div>
              <div className="mt-3 nb-list">
                {chosen.top.map((p) => (
                  <div key={p.id} className="flex items-center gap-2 py-1.5">
                    <span className="nb-pos">{p.p}</span>
                    <span className="min-w-0 flex-1 truncate text-sm font-semibold">{p.n}</span>
                    <Plate v={p.ovr} size="sm" />
                  </div>
                ))}
              </div>
              <p className="mt-2 text-[12px] leading-snug text-muted-foreground">
                Payroll {money(chosen.payroll)}: {ZONE_NAME[zoneOf(chosen.payroll, lv)].toLowerCase()}{arcadeOn() && zoneOf(chosen.payroll, lv) === "apron2" ? ", the highest spending line, with the fewest moves allowed" : ""}. Coach: {pack.coaches[chosen.t]?.n}.
              </p>
              <NbCta
                className="mt-4"
                disabled={busy}
                onClick={() => {
                  setBusy(true);
                  setTimeout(() => {
                    const save = newSave(pack, { slot: step.slot, team: chosen.t, seed: freshSeed(), start });
                    if (arcadeOn()) {
                      save.goals2 = 1;
                      setGoal(save);
                      if (youthWord()) save.youth = 1;
                    }
                    if (newBlocks()) save.blk2 = 1;
                    if (newFouls()) save.ft2 = 1;
                    writeNbaSave(save)
                      .then(() => open(step.slot))
                      .catch(() => {
                        setBusy(false);
                        toast.error("Couldn't save on this device.");
                      });
                  }, 30);
                }}
              >
                {busy ? "Setting up the league…" : `Take the ${pack.teams[chosen.t]!.n} job`}
              </NbCta>
            </Sheet>
          </div>
        )}
      </div>
      </Page>
    );
  }

  return (
    <div className="nb">
      <Shelf
        sport="nba"
        saves={saves && Array.from({ length: NBA_SLOTS }, (_, i) => { const m = saves[i]; return m ? { slot: i, ab: m.teamAb, name: m.teamName, c: m.color, record: m.record, when: `${seasonText(m.season)}${m.phase === "off" ? ", offseason" : ""}${m.era ? `, ${m.era}` : ""}${m.story ? ", story" : ""}` } : null; })}
        onOpen={open}
        onDelete={async (slot) => {
          await deleteNbaSave(slot);
          reload();
        }}
        onNew={(slot) => setStep({ k: "when", slot })}
      />
      <NbaExtras pack={pack} saves={saves} onStarted={(slot) => open(slot)} />
      {when}
    </div>
  );
}
