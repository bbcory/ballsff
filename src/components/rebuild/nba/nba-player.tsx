/**
 * Rebuild NBA — a player's page (bottom sheet): who he is, what he does well, how he plays,
 * his numbers by year, his deal, and what you can do with him.
 */
import { useState } from "react";
import { ArrowLeftRight, FileSignature, Scissors } from "lucide-react";
import { toast } from "sonner";
import { askConfirm } from "@/components/confirm-host";
import { Segmented, Sheet } from "../kit";
import { Flag, Ghost, Meter, Plate } from "../ui";
import { Hard } from "../hard";
import { arcadeOn } from "@/lib/rebuild/arcade";
import { Court, Fact, NbBadge, NbFace, NbSection, SkillBar, nbVars } from "./nba-ui";
import { TalkCard } from "./nba-events";
import { StoryButton } from "./nba-story";
import { dealText, hurtText } from "./nba-team";
import type { NbaUpdate } from "./use-nba-save";
import { levels, seasonText, TWO_WAY_GAMES } from "@/lib/rebuild/nba/cba";
import { knownOf, potRange, potText, TRAIT_LABEL, TRAIT_NOTE, traitRead, ovrRange } from "@/lib/rebuild/nba/dev";
import { TUNE } from "@/lib/rebuild/nba/engine";
import { SCOUT_COST, scoutProspect } from "@/lib/rebuild/nba/draft";
import { assign, convertTwoWay, waive, waiveCost } from "@/lib/rebuild/nba/office";
import { moodOf } from "@/lib/rebuild/nba/mood";
import { byId, lastYear, pct, per, salaryIn, type NbaSave } from "@/lib/rebuild/nba/save";
import { ATTR_NAME, heightText, money, POS_NAME, type NAttr, type NPlayer, type NStat } from "@/lib/rebuild/nba/types";

const GROUPS: [string, NAttr[]][] = [
  ["Scoring", ["ins", "mid", "tp", "ft"]],
  ["Playmaking", ["hnd", "pas", "iq"]],
  ["Defense", ["pdf", "idf", "stl", "blk"]],
  ["Body and boards", ["ath", "orb", "drb"]],
];

interface Props {
  save: NbaSave;
  id: string | undefined;
  onClose: () => void;
  update: NbaUpdate;
  goTrade: (deal: string) => void;
  goSign: (id: string) => void;
  goTalk: (id: string) => void;
  goStory: () => void;
}

export function PlayerSheet({ save, id, onClose, update, goTrade, goSign, goTalk, goStory }: Props) {
  const p = byId(save, id);
  const [tab, setTab] = useState<"skills" | "stats" | "deal">("skills");
  if (!p) return null;
  const team = p.t >= 0 ? save.teams[p.t] : undefined;
  const mine = p.t === save.team;
  const prospect = p.t === -2;
  return (
    <div style={nbVars(team ?? save.teams[save.team])} className="nb">
      <Sheet title={p.n} onClose={onClose}>
        <div className="flex items-start gap-3">
          <NbFace p={p} team={team} size={72} className="ring-2 ring-[var(--tm-ink)]" />
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5 text-sm font-semibold">
              {team ? <NbBadge team={team} size={20} /> : null}
              <span className="truncate">{team ? `${team.city} ${team.n}` : prospect ? p.col ? `${p.col} · ${p.pr?.cl ?? ""}` : `${save.season} draft class` : p.from === "Overseas" ? `${p.col} (overseas)` : "Free agent"}</span>
            </div>
            <div className="mt-0.5 text-[12px] text-muted-foreground">
              {POS_NAME[p.p]}
              {p.p2 ? ` / ${p.p2}` : ""} · {p.age} · {heightText(p.ht)} · {p.wt} lb
            </div>
            <div className="text-[12px] text-muted-foreground">
              {prospect ? `Board rank ${p.pr?.rk ?? "–"}` : p.dr ? `${p.dr[0]} draft, pick ${(p.dr[1] - 1) * 30 + p.dr[2]}` : "Undrafted"}
              {!prospect && ` · ${p.exp === 0 ? "Rookie" : `${p.exp} season${p.exp === 1 ? "" : "s"}`}`}
              {p.col && !prospect ? ` · ${p.col}` : ""}
            </div>
            <div className="mt-1 flex flex-wrap gap-1">
              {p.inj && <Flag tone="bad">Out</Flag>}
              {p.dem && <Flag tone="bad">Wants a trade</Flag>}
              {p.r === "tw" && <Flag>Two-way</Flag>}
              {p.r === "gl" && <Flag>G League</Flag>}
              {p.rfa !== undefined && p.t === -1 && <Flag tone="gold">Restricted</Flag>}
              {(p.hon ?? []).slice(-2).map((h) => (
                <Flag key={h} tone="gold">
                  {h}
                </Flag>
              ))}
            </div>
          </div>
          <div className="shrink-0 text-center">
            {prospect ? <Plate v={rangeText(ovrRange(save.seed, p))} size="lg" /> : <Plate v={p.ovr} size="xl" />}
            <div className="mt-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Overall</div>
          </div>
        </div>
        {p.inj && <p className="mt-2 text-sm text-destructive">{hurtText(p)}</p>}

        <TalkCard key={p.id} save={save} p={p} update={update} />

        <Development save={save} p={p} />

        <div className="mt-4">
          <Segmented
            value={tab}
            onChange={setTab}
            options={[
              { v: "skills", label: "Game" },
              { v: "stats", label: "Numbers" },
              { v: "deal", label: prospect ? "Scouting" : "Contract" },
            ]}
          />
        </div>
        {tab === "skills" && <Skills save={save} p={p} />}
        {tab === "stats" && <Numbers save={save} p={p} />}
        {tab === "deal" && (prospect ? <ScoutNote save={save} p={p} update={update} /> : <Deal save={save} p={p} />)}

        {/* What you can do. */}
        {!prospect && (
          <div className="mt-5 grid grid-cols-2 gap-2">
            <StoryButton save={save} p={p} update={update} open={goStory} />
            {mine && p.c?.k !== "tw" && p.c?.k !== "d10" && (
              <Ghost icon={ArrowLeftRight} onClick={() => goTrade(`g:${p.id}`)}>
                Trade him
              </Ghost>
            )}
            {!mine && p.t >= 0 && (
              <Ghost icon={ArrowLeftRight} onClick={() => goTrade(`t:${p.t},w:${p.id}`)} className="col-span-2">
                Trade for him
              </Ghost>
            )}
            {p.t === -1 && (
              <Ghost icon={FileSignature} onClick={() => goSign(p.id)} className="col-span-2">
                Sign him
              </Ghost>
            )}
            {mine && (
              <Ghost icon={FileSignature} onClick={() => goTalk(p.id)}>
                {lastYear(p) <= save.season && p.c?.k !== "tw" ? "Contract talks" : "Talk to him"}
              </Ghost>
            )}
            {mine && p.r === "tw" && (
              <Ghost
                onClick={() =>
                  update((s) => {
                    const r = convertTwoWay(s, p.id);
                    if (r.ok) toast.success(`${p.n} is on a standard deal`);
                    else toast.error(r.why);
                    return r.ok;
                  }, ["convert", p.id])
                }
              >
                Give him a standard deal
              </Ghost>
            )}
            {mine && p.r !== "tw" && p.exp <= 2 && (
              <Ghost
                onClick={() =>
                  update((s) => {
                    const r = assign(s, p.id, p.r === "gl" ? "nba" : "gl");
                    if (!r.ok) toast.error(r.why);
                    else toast.success(p.r === "gl" ? `${p.n} is back with the team` : `${p.n} is with the ${save.teams[save.team]!.gl}`);
                    return r.ok;
                  }, ["assign", p.id, p.r === "gl" ? "nba" : "gl"])
                }
              >
                {p.r === "gl" ? "Call him up" : "Send to the G League"}
              </Ghost>
            )}
            {mine && (
              <Ghost
                icon={Scissors}
                onClick={async () => {
                  const cost = waiveCost(save, p);
                  const stay = cost.now.reduce((s, v) => s + v, 0);
                  const ok = await askConfirm({
                    title: `Waive ${p.n}?`,
                    description: stay > 0 ? `${money(cost.now[0] ?? 0)} stays on this season's books${cost.now.length > 1 && cost.now.slice(1).some((v) => v > 0) ? `, and ${money(cost.now.slice(1).reduce((s, v) => s + v, 0))} in later seasons` : ""}. He becomes a free agent.` : "Nothing stays on your books. He becomes a free agent.",
                    confirmLabel: "Waive him",
                  });
                  if (!ok) return;
                  update((s) => {
                    const r = waive(s, p.id);
                    if (!r.ok) toast.error(r.why);
                    return r.ok;
                  }, ["waive", p.id]);
                  onClose();
                }}
              >
                Waive
              </Ghost>
            )}
          </div>
        )}
      </Sheet>
    </div>
  );
}

const rangeText = (r: { lo: number; hi: number }) => (r.lo === r.hi ? String(r.hi) : `${r.lo}-${r.hi}`);

function Development({ save, p }: { save: NbaSave; p: NPlayer }) {
  if (p.age >= 30 && !p.chg) return null;
  const tr = traitRead(save.seed, p);
  const pr = potRange(save.seed, p);
  const kn = p.pr ? p.pr.kn : knownOf(p);
  const young = p.age <= 27;
  return (
    <NbSection title="Development">
      <div className="grid grid-cols-3 gap-3">
        <Fact label="Ceiling">{young ? potText(save.seed, p) : "Reached"}</Fact>
        <Fact label={<Hard w="nba.trait">Trait</Hard>}>{tr.conf === "Too early to tell" ? "No read yet" : TRAIT_LABEL[tr.trait]}{tr.conf !== "Too early to tell" && TRAIT_LABEL[tr.trait] === "Cornerstone" && <Hard w="nba.cornerstone" />}</Fact>
        <Fact label="The read">{p.pr ? `${Math.round(kn)}% scouted` : tr.conf}</Fact>
      </div>
      {young && (
        <p className="mt-1.5 text-[11px] leading-snug text-muted-foreground">
          {tr.known ? TRAIT_NOTE[tr.trait] : tr.conf === "Too early to tell" ? "Not enough to go on yet. The read firms up as he plays for you." : `Looks like a ${TRAIT_LABEL[tr.trait]}, but the staff isn't sure yet. ${pr.exact ? "" : "The ceiling narrows as the read firms up."}`}
        </p>
      )}
      {p.chg && p.chg.d !== 0 && (
        <p className="mt-1.5 text-[11px] leading-snug">
          <span className={p.chg.d > 0 ? "font-semibold text-success" : "font-semibold text-destructive"}>
            {p.chg.d > 0 ? "+" : ""}
            {p.chg.d} last summer.
          </span>{" "}
          <span className="text-muted-foreground">{p.chg.why.length ? `${p.chg.why.join(". ")}.` : ""}</span>
        </p>
      )}
    </NbSection>
  );
}

function Skills({ save, p }: { save: NbaSave; p: NPlayer }) {
  const prospect = p.t === -2;
  const kn = p.pr?.kn ?? 100;
  if (prospect && kn < 30) {
    return (
      <NbSection title="His game">
        <p className="text-sm text-muted-foreground">Your scouts haven't seen enough of him. Spend scouting on him (Scouting tab) to open up his skills.</p>
      </NbSection>
    );
  }
  const fuzz = (k: NAttr) => {
    if (!prospect || kn >= 95) return p.a[k];
    // A prospect's skills are shown rounded to the nearest five until he's well scouted.
    return Math.round(p.a[k] / 5) * 5;
  };
  const m3 = TUNE.threeBase + (p.a.tp - TUNE.threeCenter) * TUNE.threeSlope;
  const mRim = TUNE.rimBase + (p.a.ins - TUNE.rimCenter) * TUNE.rimSlope;
  const mMid = TUNE.midBase + (p.a.mid - TUNE.midCenter) * TUNE.midSlope;
  const three = p.td.t3 / 100;
  const rim = (1 - three) * (p.td.rim / 100);
  const mid = 1 - three - rim;
  const zone = (share: number) => `color-mix(in oklch, var(--tm-ink) ${Math.round(12 + share * 78)}%, transparent)`;
  return (
    <div>
      {GROUPS.map(([title, keys]) => (
        <NbSection key={title} title={title}>
          {keys.map((k) => (
            <SkillBar key={k} label={ATTR_NAME[k]} v={fuzz(k)} />
          ))}
        </NbSection>
      ))}
      {!prospect && (
        <NbSection title="Where his shots come from">
          <div className="grid grid-cols-[1fr_auto] items-center gap-3">
            <Court>
              <path d="M30 0 L30 140 A237.5 237.5 0 0 0 470 140 L470 0 L500 0 L500 470 L0 470 L0 0 Z" fill={zone(three)} />
              <path d="M30 0 L30 140 A237.5 237.5 0 0 0 470 140 L470 0 Z" fill={zone(mid)} />
              <rect x="170" y="0" width="160" height="150" fill={zone(rim)} />
              <text x="250" y="95" textAnchor="middle" className="fill-foreground font-display" fontSize="44">
                {Math.round(rim * 100)}%
              </text>
              <text x="250" y="262" textAnchor="middle" className="fill-foreground font-display" fontSize="40">
                {Math.round(mid * 100)}%
              </text>
              <text x="250" y="430" textAnchor="middle" className="fill-foreground font-display" fontSize="44">
                {Math.round(three * 100)}%
              </text>
            </Court>
            <div className="w-[7.2rem] space-y-2 text-[11px]">
              <div>
                <div className="text-muted-foreground">At the rim</div>
                <div className="nb-num text-xl">{Math.round(mRim * 100)}%</div>
              </div>
              <div>
                <div className="text-muted-foreground">Mid-range</div>
                <div className="nb-num text-xl">{Math.round(mMid * 100)}%</div>
              </div>
              <div>
                <div className="text-muted-foreground">Threes</div>
                <div className="nb-num text-xl">{Math.round(m3 * 100)}%</div>
              </div>
            </div>
          </div>
          <p className="mt-1 text-[11px] leading-snug text-muted-foreground">Share of his shots from each area (darker = more), and how often he makes them against an average defense.</p>
          <div className="mt-3 space-y-2">
            <div>
              <div className="flex justify-between text-[11px]">
                <span className="text-muted-foreground">Usage: how often the possession ends with him</span>
                <span className="font-semibold">{Math.round(p.td.us / 2.5)}%</span>
              </div>
              <Meter v={p.td.us} max={95} />
            </div>
            <div>
              <div className="flex justify-between text-[11px]">
                <span className="text-muted-foreground">Gets to the line</span>
                <span className="font-semibold">{p.td.fd >= 60 ? "A lot" : p.td.fd >= 38 ? "Average" : "Rarely"}</span>
              </div>
              <Meter v={p.td.fd} max={99} />
            </div>
          </div>
        </NbSection>
      )}
      {prospect && <p className="mt-2 text-[11px] text-muted-foreground">Skills are rounded until he's fully scouted. {save.scout} scouting points left.</p>}
    </div>
  );
}

function StatBlock({ s, title }: { s: NStat; title: string }) {
  if (!s.gp) return null;
  const cells: [string, string][] = [
    ["Games", `${s.gp}${s.gs ? ` (${s.gs} starts)` : ""}`],
    ["Minutes", per(s.min, s.gp).toFixed(1)],
    ["Points", per(s.pts, s.gp).toFixed(1)],
    ["Rebounds", per(s.orb + s.drb, s.gp).toFixed(1)],
    ["Assists", per(s.ast, s.gp).toFixed(1)],
    ["Steals", per(s.stl, s.gp).toFixed(1)],
    ["Blocks", per(s.blk, s.gp).toFixed(1)],
    ["Turnovers", per(s.tov, s.gp).toFixed(1)],
    ["FG%", s.fga ? (pct(s.fgm, s.fga) * 100).toFixed(1) : "–"],
    ["3P%", s.tpa ? (pct(s.tpm, s.tpa) * 100).toFixed(1) : "–"],
    ["FT%", s.fta ? (pct(s.ftm, s.fta) * 100).toFixed(1) : "–"],
    ["Plus-minus", `${s.pm >= 0 ? "+" : ""}${per(s.pm, s.gp).toFixed(1)}`],
  ];
  return (
    <NbSection title={title}>
      <div className="grid grid-cols-4 gap-x-2 gap-y-2.5">
        {cells.map(([k, v]) => (
          <div key={k} className={k === "Games" ? "col-span-2" : ""}>
            <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">{k}</div>
            <div className="nb-num text-xl">{v}</div>
          </div>
        ))}
      </div>
    </NbSection>
  );
}

function Numbers({ save, p }: { save: NbaSave; p: NPlayer }) {
  const prospect = p.t === -2;
  return (
    <div>
      {prospect ? (p.col ? <StatBlock s={p.pr!.line} title={`This season at ${p.col}`} /> : <p className="mt-4 text-sm text-muted-foreground">His numbers before the draft aren't in our records. Scouting still opens up his skills.</p>) : <StatBlock s={p.s} title={seasonText(save.season)} />}
      {p.ps && <StatBlock s={p.ps} title="Playoffs" />}
      {!prospect && !p.s.gp && <p className="mt-3 text-sm text-muted-foreground">No games this season.</p>}
      {p.yrs && p.yrs.length > 0 && (
        <NbSection title="By season">
          <div className="flex items-center gap-1 pb-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
            <span className="w-12">Year</span>
            <span className="min-w-0 flex-1">Team</span>
            <span className="w-7 text-right">G</span>
            <span className="w-9 text-right">Pts</span>
            <span className="w-9 text-right">Reb</span>
            <span className="w-9 text-right">Ast</span>
            <span className="w-9 text-right">FG%</span>
            <span className="w-9 text-right">3P%</span>
          </div>
          <ul className="nb-list">
            {p.yrs.slice(0, 12).map((y) => (
              <li key={`${y[0]}-${y[1]}`} className="flex items-center gap-1 py-1.5 text-xs tabular-nums">
                <span className="w-12 text-muted-foreground">{seasonText(y[0])}</span>
                <span className="min-w-0 flex-1 truncate">{y[1]}</span>
                <span className="w-7 text-right text-muted-foreground">{y[2]}</span>
                <span className="w-9 text-right font-semibold">{(y[4] / Math.max(1, y[2])).toFixed(1)}</span>
                <span className="w-9 text-right">{(y[5] / Math.max(1, y[2])).toFixed(1)}</span>
                <span className="w-9 text-right">{(y[6] / Math.max(1, y[2])).toFixed(1)}</span>
                <span className="w-9 text-right text-muted-foreground">{y[10] ? ((y[9] / y[10]) * 100).toFixed(0) : "–"}</span>
                <span className="w-9 text-right text-muted-foreground">{y[12] ? ((y[11] / y[12]) * 100).toFixed(0) : "–"}</span>
              </li>
            ))}
          </ul>
          {p.cs.gp > 0 && (
            <p className="mt-1.5 text-[11px] text-muted-foreground">
              Career before this season: {p.cs.gp} games, {p.cs.pts.toLocaleString()} points, {(p.cs.orb + p.cs.drb).toLocaleString()} rebounds, {p.cs.ast.toLocaleString()} assists.
            </p>
          )}
        </NbSection>
      )}
    </div>
  );
}

function Deal({ save, p }: { save: NbaSave; p: NPlayer }) {
  const c = p.c;
  const lv = levels(save.cap);
  const mood = moodOf(save, p);
  const plain = arcadeOn();
  const BIRD = plain ? ["His team can't go over the cap to keep him", "His team can go over the cap to keep him, with a raise of up to 20%", "His team can go over the cap to keep him, for up to 175% of his pay", "His team can go over the cap to keep him, up to the most he may earn"] : ["None: he'd need cap room or an exception to stay", "Non-Bird: his team can offer a 20% raise", "Early Bird: his team can go over the cap up to 175% of his salary", "Full Bird: his team can go over the cap to keep him, up to his maximum"];
  return (
    <div>
      <NbSection title={c?.opt || c?.to?.length ? <>Contract<Hard w="nba.option" /></> : "Contract"}>
        {!c ? (
          <p className="text-sm text-muted-foreground">Not under contract.</p>
        ) : c.k === "tw" ? (
          <p className="text-sm">
            Two-way deal.<Hard w="nba.twoway" /> {p.twg ?? 0} of {TWO_WAY_GAMES} games used. Doesn't count against the cap.
          </p>
        ) : (
          <>
            <p className="text-sm font-semibold">{dealText(p, save.season)}</p>
            <ul className="mt-2 space-y-1.5">
              {c.y.map((amt, i) => {
                const yr = c.s + i;
                if (yr < save.season) return null;
                const option = c.opt && i === c.y.length - 1 ? (c.opt === "P" ? "Player option" : "Team option") : c.to?.includes(yr) ? "Team option" : c.ng?.includes(i) ? "Not guaranteed" : "";
                return (
                  <li key={yr} className="flex items-center gap-2">
                    <span className="w-14 shrink-0 text-xs text-muted-foreground">{seasonText(yr)}</span>
                    <span className="relative h-2 flex-1 rounded-full bg-surface-2">
                      <span className="absolute inset-y-0 left-0 rounded-full bg-[var(--tm-ink)]" style={{ width: `${Math.min(100, (amt / (lv.cap * 0.36)) * 100)}%`, opacity: option ? 0.5 : 1 }} />
                    </span>
                    <span className="nb-num w-16 shrink-0 text-right text-base">{money(amt)}</span>
                    <span className="w-[5.4rem] shrink-0 text-[10px] text-muted-foreground">{option}</span>
                  </li>
                );
              })}
            </ul>
            <p className="mt-2 text-[11px] leading-snug text-muted-foreground">
              {salaryIn(p, save.season) > 0 ? `${((salaryIn(p, save.season) / lv.cap) * 100).toFixed(1)}% of the cap this season. ` : ""}
              {c.k === "rk" ? <>{plain ? "Rookie contract: when it ends, his team can match any offer he gets." : "Rookie scale deal: when it ends he's a restricted free agent, so his team can match any offer."}<Hard w="nba.rookie" /> </> : ""}
              {c.k === "max" ? "A maximum contract. " : ""}
              {c.ntc ? <>{plain ? "He can say no to a trade." : "He has a no-trade clause."}<Hard w="nba.ntc" /> </> : ""}
              {c.real ? "" : "Terms set by the app (public salary data was missing)."}
            </p>
          </>
        )}
      </NbSection>
      {p.t >= 0 && c && c.k !== "tw" && (
        <NbSection title={plain ? <>Keeping him<Hard w="nba.bird" now={`He has ${p.bird} season${p.bird === 1 ? "" : "s"} with the ${save.teams[p.t]!.n}.`} /></> : "Bird rights"}>
          <p className="text-sm leading-snug">{BIRD[Math.min(3, p.bird + (p.bird >= 1 ? 0 : 0))] ?? BIRD[0]}</p>
          <p className="mt-1 text-[11px] text-muted-foreground">
            {p.bird} season{p.bird === 1 ? "" : "s"} counted with {save.teams[p.t]!.n}. They carry over in a trade, and reset if he changes teams as a free agent.
          </p>
        </NbSection>
      )}
      {p.t >= 0 && (
        <NbSection title="How he feels">
          <div className="flex items-center gap-3">
            <div className="flex-1">
              <Meter v={p.mo} max={100} color={p.mo >= 60 ? "var(--success)" : p.mo >= 40 ? "var(--warning)" : "var(--destructive)"} />
            </div>
            <span className="text-sm font-semibold">{mood.word}</span>
          </div>
          <ul className="mt-1.5 space-y-0.5 text-[11px] leading-snug text-muted-foreground">
            {mood.why.map((w) => (
              <li key={w}>{w}</li>
            ))}
          </ul>
        </NbSection>
      )}
    </div>
  );
}

function ScoutNote({ save, p, update }: { save: NbaSave; p: NPlayer; update: NbaUpdate }) {
  const pr = p.pr!;
  return (
    <NbSection title="Scouting report">
      <div className="grid grid-cols-3 gap-3">
        <Fact label="Board rank">{pr.rk}</Fact>
        <Fact label="Class">{pr.cl}</Fact>
        <Fact label="Scouted">{Math.round(pr.kn)}%</Fact>
      </div>
      <div className="mt-2">
        <Meter v={pr.kn} max={100} />
      </div>
      <div className="mt-3 grid grid-cols-2 gap-2">
        <Ghost
          disabled={save.scout < SCOUT_COST || pr.kn >= 100}
          onClick={() =>
            update((s) => {
              const r = scoutProspect(s, p.id);
              if (!r.ok) toast.error(r.why ?? "Couldn't scout him.");
              return r.ok;
            }, ["scout", p.id])
          }
        >
          {pr.kn >= 100 ? "Fully scouted" : `Scout him (${SCOUT_COST} of ${save.scout})`}
        </Ghost>
        <Ghost
          onClick={() =>
            update((s) => {
              const x = byId(s, p.id);
              if (!x?.pr) return;
              if (x.pr.star) delete x.pr.star;
              else x.pr.star = 1;
            }, ["star", p.id])
          }
        >
          {pr.star ? "Take off my board" : "Put on my board"}
        </Ghost>
      </div>
      {pr.kn >= 60 && pr.flag && <p className="mt-2 text-sm">{pr.flag === "gem" ? "Your scouts like him more than the public boards do. They think there's more here than the ranking says." : "Your scouts have concerns that the public boards don't show. They'd take him later than his ranking."}</p>}
      {pr.intl && <p className="mt-2 text-[11px] text-muted-foreground">Playing overseas. Picked late, he may stay there a season before coming over (you keep his rights).</p>}
      <p className="mt-2 text-[11px] leading-snug text-muted-foreground">The overall and ceiling shown are ranges that always contain the truth. They narrow as you scout him, at the combine, and from his season as it goes on.</p>
    </NbSection>
  );
}
