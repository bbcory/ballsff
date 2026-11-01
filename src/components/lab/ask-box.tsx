import { useMemo, useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Search } from "lucide-react";

import { Input } from "@/components/ui/input";
import { ASK_EXAMPLES, buildNameIndex, parseQuestion, type AskResult } from "@/lib/lab-ask";
import { bumpLabTrending } from "@/lib/lab.functions";
import { bestPickups, checkTrade, dropCandidate, letter, playoffStrength, startSit, type LabPlayer } from "@/lib/lab";
import { useLab, useLabIntel } from "./lab-context";
import * as B from "@/lib/lab-boards";
import { GradeChip, PlayerLine, Verdict } from "./lab-ui";
import { explainStartSit } from "@/lib/start-sit-reasoning";

/** Free question box. Compact mode jumps to the Ask page. */
export function AskBox({ compact = false, initial = "" }: { compact?: boolean; initial?: string }) {
  const navigate = useNavigate();
  const [q, setQ] = useState(initial);
  const submit = (text: string) => {
    if (!text.trim()) return;
    void navigate({ to: "/lab/ask", search: { q: text.trim() } });
  };
  return (
    <form
      onSubmit={(e) => { e.preventDefault(); submit(q); }}
      className={compact ? "mb-3" : "mb-2"}
    >
      <div className="relative">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-lab" />
        <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder='Ask: "Jeanty or Hall this week?"' className="h-12 rounded-2xl border-lab/40 bg-surface-1 pl-9 text-sm" />
      </div>
      {!compact && (
        <div className="mt-2 flex gap-1.5 overflow-x-auto pb-1">
          {ASK_EXAMPLES.map((ex) => (
            <button key={ex} type="button" onClick={() => { setQ(ex); submit(ex); }} className="h-8 shrink-0 rounded-full border border-border bg-surface-2 px-3 text-[11px] font-medium text-muted-foreground">{ex}</button>
          ))}
        </div>
      )}
    </form>
  );
}

export function AskAnswer({ question }: { question: string }) {
  const { pool, roster, slots, free, league } = useLab();
  const intel = useLabIntel().data ?? null;
  const bump = useServerFn(bumpLabTrending);
  const index = useMemo(() => buildNameIndex((pool?.players ?? []).map((p, i) => ({ id: p.id, name: p.name, rank: i }))), [pool]);
  const parsed: AskResult | null = useMemo(() => (pool ? parseQuestion(question, index) : null), [pool, question, index]);
  const byId = useMemo(() => new Map((pool?.players ?? []).map((p) => [p.id, p])), [pool]);
  const [bumped, setBumped] = useState("");
  if (!pool || !parsed) return null;
  if (bumped !== question && parsed.intent !== "unknown") {
    setBumped(question);
    void bump({ data: { kind: "question", key: question.toLowerCase().slice(0, 120), label: question } }).catch(() => {});
  }
  const ps = parsed.players.map((r) => byId.get(r.id)).filter(Boolean) as LabPlayer[];

  if (parsed.intent === "startsit" && ps.length >= 2) {
    const r = explainStartSit(ps, intel);
    return (
      <div>
        <Verdict tone={r.close ? "ok" : "good"} title={`Start ${r.pick?.name ?? ""}`}><p>{r.summary}</p><p className="mt-1 text-xs text-muted-foreground">{r.caveat}</p></Verdict>
        <div className="divide-y divide-border rounded-2xl border border-border bg-surface-1 px-3">
          {r.order.map((p) => <PlayerLine key={p.id} p={p} right={<span className="text-right"><span className="block font-display text-sm tabular-nums">{p.week}</span><span className="text-[10px] text-muted-foreground">{B.dash(B.outcomeRange(p).floor)}–{B.dash(B.outcomeRange(p).ceiling)}</span></span>} />)}
        </div>
        <ToolLink to="/lab/start-sit" search={{ ids: ps.map((p) => p.id).join(",") }} label="Open in Start/Sit" />
      </div>
    );
  }
  if (parsed.intent === "trade") {
    const give = parsed.give.map((r) => byId.get(r.id)).filter(Boolean) as LabPlayer[];
    const get = parsed.get.map((r) => byId.get(r.id)).filter(Boolean) as LabPlayer[];
    const base = roster.length ? roster : give;
    const c = checkTrade(base, give, get, slots, pool.weeksLeft);
    return (
      <div>
        <Verdict tone={c.favors === "them" ? "bad" : c.favors === "me" ? "good" : "ok"} title={`${c.verdict}: ${c.headline}`}>
          You'd get {c.myShare}% of the value. {c.reasons[0]}
        </Verdict>
        <ToolLink to="/lab/trade" search={{ give: give.map((p) => p.id).join(","), get: get.map((p) => p.id).join(",") }} label="Open full trade check" />
      </div>
    );
  }
  if (parsed.intent === "pickup") {
    const list = roster.length && league ? bestPickups(roster, free, slots, 30) : [];
    const pos = parsed.position;
    const shown = (list.length ? list.map((x) => x.player) : free.filter((p) => p.pos !== "K" && p.pos !== "DEF")).filter((p) => !pos || p.pos === pos).slice(0, 5);
    const target = ps[0];
    return (
      <div>
        {target ? (
          <Verdict tone={target.value >= 45 ? "good" : "ok"} title={`${target.name}: ${target.value >= 45 ? "worth adding" : target.value >= 25 ? "a depth add" : "probably not"}`}>
            Value {letter(target.value)} · {target.perWeek} pts/week rest of season{target.trend > 1 ? `, projection up ${target.trend} this week` : ""}.
          </Verdict>
        ) : (
          <Verdict tone="ok" title={`Best pickups${pos ? ` at ${pos}` : ""}`}>{league ? "Ranked by how much they help your lineup." : "Add your team to rank pickups for your roster."}</Verdict>
        )}
        <div className="divide-y divide-border rounded-2xl border border-border bg-surface-1 px-3">
          {shown.map((p) => <PlayerLine key={p.id} p={p} right={<GradeChip score={p.value} />} />)}
        </div>
        <ToolLink to="/lab/waivers" label="Open Waivers" />
      </div>
    );
  }
  if (parsed.intent === "drop") {
    const p = ps[0];
    const worst = roster.length ? dropCandidate(roster, slots) : null;
    return (
      <div>
        {p ? (
          <Verdict tone={p.value < 25 ? "good" : p.value < 45 ? "ok" : "bad"} title={p.value < 25 ? `Fine to drop ${p.name}` : p.value < 45 ? `${p.name} is a borderline hold` : `Keep ${p.name}`}>
            Value {letter(p.value)} ({p.value}/99), {p.perWeek} pts/week.{worst && worst.id !== p.id ? ` Your weakest bench piece is ${worst.name}.` : ""}
          </Verdict>
        ) : worst ? (
          <Verdict tone="ok" title={`Drop ${worst.name} first`}>He's your lowest-value bench player.</Verdict>
        ) : (
          <Verdict tone="ok" title="Tell us who">Try "Should I drop [player]?"</Verdict>
        )}
      </div>
    );
  }
  if (parsed.intent === "playoffs") {
    const p = ps[0];
    const list = [...pool.players].filter((x) => !parsed.position || x.pos === parsed.position).sort((a, b) => playoffStrength(b) - playoffStrength(a)).slice(0, 6);
    return (
      <div>
        {p ? (
          <Verdict tone={p.schedule >= 60 ? "good" : p.schedule <= 40 ? "bad" : "ok"} title={`${p.name}: ${p.schedule >= 60 ? "great" : p.schedule <= 40 ? "tough" : "average"} playoff schedule`}>
            {p.playoff.map((c) => `Wk ${c.week} ${c.opp ? `${c.home ? "vs" : "@"} ${c.opp}` : "bye"} (${c.proj})`).join(" · ")}
          </Verdict>
        ) : (
          <div className="divide-y divide-border rounded-2xl border border-border bg-surface-1 px-3">
            {list.map((x) => <PlayerLine key={x.id} p={x} right={<span className="font-display text-sm tabular-nums">{x.playoffTotal}</span>} />)}
          </div>
        )}
        <ToolLink to="/lab/playoffs" label="Open Playoffs" />
      </div>
    );
  }
  if (parsed.intent === "value" && ps[0]) {
    const p = ps[0];
    const rank = pool.players.filter((x) => x.pos === p.pos).findIndex((x) => x.id === p.id) + 1;
    return (
      <div>
        <Verdict tone={p.value >= 72 ? "good" : p.value >= 45 ? "ok" : "bad"} title={`${p.name}: ${letter(p.value)} value, ${p.pos}${rank}`}>
          {p.perWeek} pts/week rest of season ({p.ros} total). Averaging {p.ppg} over {p.games} games, season range {p.floor}–{p.ceiling}. This week: {p.week}{p.opp ? ` vs ${p.opp}` : " (bye)"}.
        </Verdict>
        <ToolLink to="/lab/rankings" label="See rankings" />
      </div>
    );
  }
  if (parsed.intent === "handcuff" || parsed.intent === "bye" || parsed.intent === "range" || parsed.intent === "ros") {
    return <ExtraAnswer parsed={parsed} players={ps} />;
  }
  return (
    <Verdict tone="ok" title="We didn't catch that">
      Try one of the examples, or jump to a tool: <Link to="/lab/trade" search={{ give: undefined, get: undefined }} className="font-semibold text-lab">Trade</Link>, <Link to="/lab/start-sit" search={{ ids: undefined }} className="font-semibold text-lab">Start/Sit</Link>, <Link to="/lab/waivers" className="font-semibold text-lab">Waivers</Link>.
    </Verdict>
  );
}

function ExtraAnswer({ parsed, players }: { parsed: AskResult; players: LabPlayer[] }) {
  const { pool, roster } = useLab();
  const intel = useLabIntel().data ?? null;
  if (!pool) return null;
  const p = players[0];
  if (parsed.intent === "handcuff") {
    const board = B.handcuffBoard(pool.players, intel);
    const h = p ? board.find((x) => x.starter.id === p.id || x.backup.id === p.id) : null;
    if (!h) return <><Verdict tone="ok" title={p ? `No clear handcuff for ${p.name}` : "Top handcuffs"}>{p ? "His backfield doesn't have a clear backup yet." : "Here's the full board."}</Verdict><ToolLink to="/lab/handcuffs" label="Open handcuff board" /></>;
    return <><Verdict tone="good" title={`${h.starter.name}'s handcuff: ${h.backup.name}`}>{h.reason} Would project about {h.ifOut} a week if {h.starter.name} sits.{h.third ? ` ${h.third.name} would also get work.` : ""}</Verdict><ToolLink to="/lab/handcuffs" label="Open handcuff board" /></>;
  }
  if (parsed.intent === "bye") {
    const weeks = B.byeWeeks(intel, pool.week);
    const w = weeks.find((x) => x.week === parsed.week) ?? weeks[0];
    if (!w) return <Verdict tone="ok" title="No more byes">There are no bye weeks left on the schedule.</Verdict>;
    const mine = roster.filter((x) => w.teams.includes(x.team));
    return <><Verdict tone={mine.length ? "bad" : "good"} title={`Week ${w.week} byes: ${w.teams.join(", ")}`}>{mine.length ? `On your team: ${mine.map((x) => x.name).join(", ")}.` : roster.length ? "None of your players are on bye." : "Pick your team to see who you lose."}</Verdict><ToolLink to="/lab/byes" label="Open bye planner" /></>;
  }
  if (!p) return <Verdict tone="ok" title="Which player?">Add a player's name, like “Chase floor and ceiling”.</Verdict>;
  if (parsed.intent === "range") {
    const r = B.outcomeRange(p);
    return <><Verdict tone="ok" title={`${p.name} this week: ${B.dash(r.floor)} / ${r.median} / ${B.dash(r.ceiling)}`}>Floor, projection and ceiling{p.opp ? ` vs ${p.opp}` : ""}. {r.floor === null ? "Not enough games yet for a full range." : ""}</Verdict><ToolLink to="/lab/range" label="Open range of outcomes" /></>;
  }
  const rank = B.rosRanks(pool.players).find((x) => x.player.id === p.id)?.rank;
  const prev = intel?.rosPrev[p.id];
  return <><Verdict tone="ok" title={`${p.name}: #${rank ?? "—"} rest of season`}>{p.perWeek} pts/week the rest of the way.{prev && rank ? ` ${prev > rank ? `Up ${prev - rank}` : prev < rank ? `Down ${rank - prev}` : "No change"} since last week.` : ""}</Verdict><ToolLink to="/lab/ros" label="Open rest-of-season rankings" /></>;
}

function ToolLink({ to, label, search }: { to: "/lab/trade" | "/lab/start-sit" | "/lab/waivers" | "/lab/playoffs" | "/lab/rankings" | "/lab/handcuffs" | "/lab/byes" | "/lab/range" | "/lab/ros"; label: string; search?: Record<string, string> }) {
  return (
    <Link to={to} search={(search ?? {}) as never} className="mt-3 flex h-11 items-center justify-center rounded-xl bg-primary text-sm font-semibold text-primary-foreground">{label}</Link>
  );
}
