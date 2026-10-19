import { useMemo, useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Search } from "lucide-react";

import { Input } from "@/components/ui/input";
import { ASK_EXAMPLES, buildNameIndex, parseQuestion, type AskResult } from "@/lib/lab-ask";
import { bumpLabTrending } from "@/lib/lab.functions";
import { bestPickups, checkTrade, dropCandidate, letter, playoffStrength, startSit, type LabPlayer } from "@/lib/lab";
import { useLab } from "./lab-context";
import { GradeChip, PlayerLine, Verdict } from "./lab-ui";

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
    const r = startSit(ps);
    return (
      <div>
        <Verdict tone="good" title={`Start ${r.pick!.name}`}>{r.line}</Verdict>
        <div className="divide-y divide-border rounded-2xl border border-border bg-surface-1 px-3">
          {r.order.map((p) => <PlayerLine key={p.id} p={p} right={<span className="text-right"><span className="block font-display text-sm tabular-nums">{p.week}</span><span className="text-[10px] text-muted-foreground">{p.floor}–{p.ceiling}</span></span>} />)}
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
          {p.perWeek} pts/week rest of season ({p.ros} total). Averaging {p.ppg} over {p.games} games, range {p.floor}–{p.ceiling}. This week: {p.week}{p.opp ? ` vs ${p.opp}` : " (bye)"}.
        </Verdict>
        <ToolLink to="/lab/rankings" label="See rankings" />
      </div>
    );
  }
  return (
    <Verdict tone="ok" title="We didn't catch that">
      Try one of the examples, or jump to a tool: <Link to="/lab/trade" search={{ give: undefined, get: undefined }} className="font-semibold text-lab">Trade</Link>, <Link to="/lab/start-sit" search={{ ids: undefined }} className="font-semibold text-lab">Start/Sit</Link>, <Link to="/lab/waivers" className="font-semibold text-lab">Waivers</Link>.
    </Verdict>
  );
}

function ToolLink({ to, label, search }: { to: "/lab/trade" | "/lab/start-sit" | "/lab/waivers" | "/lab/playoffs" | "/lab/rankings"; label: string; search?: Record<string, string> }) {
  return (
    <Link to={to} search={(search ?? {}) as never} className="mt-3 flex h-11 items-center justify-center rounded-xl bg-lab text-sm font-semibold text-lab-foreground">{label}</Link>
  );
}
