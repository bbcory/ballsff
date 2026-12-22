/**
 * Rebuild NBA — the front door: your saves, and starting a new one (when to start, which team).
 * Rendered inside the Rebuild front page when the sport switch is on basketball.
 */
import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { ChevronRight, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { askConfirm } from "@/components/confirm-host";
import { Sheet } from "../kit";
import { Flag, Ghost, Plate } from "../ui";
import { NbBadge, NbCta, NbSection, nbVars } from "./nba-ui";
import { NbaExtras } from "./nba-extras";
import { ordinal } from "@/lib/rebuild/nba/brief";
import { levels, seasonText, ZONE_NAME, zoneOf } from "@/lib/rebuild/nba/cba";
import { freshSeed } from "@/lib/games/rng";
import { newSave } from "@/lib/rebuild/nba/league";
import type { NbaPack } from "@/lib/rebuild/nba/pack";
import { NBA_SLOTS } from "@/lib/rebuild/nba/save";
import { deleteNbaSave, listNbaSaves, loadNbaPack, nbaSlotParam, writeNbaSave, type NbaSaveMeta } from "@/lib/rebuild/nba/store";
import { fullName, money } from "@/lib/rebuild/nba/types";
import "@/lib/rebuild/nba/wire";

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
  useEffect(() => void loadNbaPack().then(setPack).catch(() => toast.error("The league data didn't load. Check your connection and try again.")), []);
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

  if (step.k === "when") {
    return (
      <div className="nb">
        <NbSection title="When do you take over?">
          <div className="space-y-2">
            <button type="button" onClick={() => setStep({ k: "team", slot: step.slot, start: "today" })} className="flex w-full items-center gap-3 rounded-lg border border-border bg-surface p-3.5 text-left">
              <div className="min-w-0 flex-1">
                <div className="font-display text-xl">Today</div>
                <p className="mt-0.5 text-[12px] leading-snug text-muted-foreground">The real season so far: real records, real stats, real injuries, the real schedule from here. {pack ? `Data through ${pack.built}.` : ""}</p>
              </div>
              <ChevronRight className="h-5 w-5 shrink-0 text-muted-foreground" />
            </button>
            <button type="button" onClick={() => setStep({ k: "team", slot: step.slot, start: "opening" })} className="flex w-full items-center gap-3 rounded-lg border border-border bg-surface p-3.5 text-left">
              <div className="min-w-0 flex-1">
                <div className="font-display text-xl">Opening night</div>
                <p className="mt-0.5 text-[12px] leading-snug text-muted-foreground">Today's rosters, but every team starts 0-0 and all 82 games are yours to play.</p>
              </div>
              <ChevronRight className="h-5 w-5 shrink-0 text-muted-foreground" />
            </button>
          </div>
          <div className="mt-3">
            <Ghost onClick={() => setStep({ k: "home" })}>Back</Ghost>
          </div>
        </NbSection>
      </div>
    );
  }

  if (step.k === "team") {
    const start = step.start;
    const list = [...cards].sort((a, b) => a.rank - b.rank);
    const chosen = pick !== null ? cards[pick] : undefined;
    const lv = pack ? levels(pack.cap) : null;
    return (
      <div className="nb">
        <NbSection title="Pick your team" action={<span className="text-[11px] text-muted-foreground">Best roster first</span>}>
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
                            .map((p) => p.n.split(" ").slice(-1)[0])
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
          <div className="mt-3">
            <Ghost onClick={() => setStep({ k: "when", slot: step.slot })}>Back</Ghost>
          </div>
        </NbSection>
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
                Payroll {money(chosen.payroll)}: {ZONE_NAME[zoneOf(chosen.payroll, lv)].toLowerCase()}. Coach: {pack.coaches[chosen.t]?.n}.
              </p>
              <NbCta
                className="mt-4"
                disabled={busy}
                onClick={() => {
                  setBusy(true);
                  setTimeout(() => {
                    const save = newSave(pack, { slot: step.slot, team: chosen.t, seed: freshSeed(), start });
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
    );
  }

  return (
    <div className="nb">
      <NbSection title="Your franchises">
        <div className="space-y-2">
          {Array.from({ length: NBA_SLOTS }, (_, slot) => {
            const m = saves?.[slot] ?? null;
            if (saves == null) return <div key={slot} className="h-16 animate-pulse bg-surface" />;
            if (!m)
              return (
                <button key={slot} type="button" onClick={() => setStep({ k: "when", slot })} className="flex h-16 w-full items-center gap-3 rounded-lg border border-dashed border-border px-3.5 text-left text-muted-foreground">
                  <Plus className="h-5 w-5" />
                  <span className="text-sm font-semibold">Start a franchise</span>
                </button>
              );
            return (
              <div key={slot} className="flex items-stretch overflow-hidden rounded-lg border border-border bg-surface" style={nbVars({ c: m.color, c2: m.color2 })}>
                <button type="button" onClick={() => open(slot)} className="flex min-w-0 flex-1 items-center gap-3 border-l-4 border-[var(--tm)] p-3 text-left">
                  <span className="nb-badge" style={{ width: 40, height: 40, background: m.color, color: "var(--tm-on)", fontSize: m.teamAb.length > 3 ? 11 : 14, boxShadow: `inset 0 0 0 3px ${m.color2}` }}>
                    {m.teamAb}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold">{m.teamName}</span>
                    <span className="block truncate text-[11px] text-muted-foreground">
                      {seasonText(m.season)} · {m.phase === "off" ? "Offseason" : m.record}
                      {m.era ? ` · ${m.era}` : ""}
                      {m.story ? " · Story" : ""}
                    </span>
                  </span>
                  <ChevronRight className="h-5 w-5 shrink-0 text-muted-foreground" />
                </button>
                <button
                  type="button"
                  aria-label="Delete this franchise"
                  className="flex w-11 items-center justify-center border-l border-border text-muted-foreground"
                  onClick={async () => {
                    const ok = await askConfirm({ title: `Delete the ${m.teamName} franchise?`, description: "This can't be undone.", confirmLabel: "Delete", destructive: true });
                    if (!ok) return;
                    await deleteNbaSave(slot);
                    reload();
                  }}
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            );
          })}
        </div>
        <p className="mt-2 text-[11px] leading-snug text-muted-foreground">Run any team: set the rotation, work the cap, trade, draft and coach the big games. Saves live on this device.</p>
      </NbSection>
      <NbaExtras pack={pack} saves={saves} onStarted={(slot) => open(slot)} />
    </div>
  );
}
