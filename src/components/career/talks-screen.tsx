/**
 * Career — the talk over a contract (BB Players/CAREER-OFFERS-CONTRACTS.md §3f, §5): their offer, a counter, their answer, or the agent does it.
 * The engine (lib/career/talks.ts) decides everything; this screen only shows the table and hands back what he tapped. New look, behind TALKS.on.
 * Somebody who doesn't care: Let my agent handle it, Do it, Sign for me.
 */
import { useState, type ReactNode } from "react";
import { Minus, Plus } from "lucide-react";
import type { CareerPlayer } from "@/lib/career/contract";
import { dollars } from "@/lib/career/deal";
import { read, talk, type Act, type Facts, type Offer, type Rules, type Table, type Terms } from "@/lib/career/talks";
import { Page } from "@/components/rebuild/app/frame";
import { haptic } from "@/lib/haptics";
import { clean } from "./bits";
import { useArcade } from "./arcade-place";
import { Signing } from "./contract-talks";
import { Face } from "./story-view";

const FIT = { fair: "Fair ask", reach: "A reach", risky: "They may walk" } as const;
const CAME = { met: "They met you.", moved: "They came up a little.", held: "They didn't move.", pulled: "They pulled the offer." } as const;
const years = (n: number) => `${n} ${n === 1 ? "year" : "years"}`;
const patience = (o: Offer) => (o.final || o.roundsLeft <= 0 ? "That's as far as they'll go." : o.roundsLeft === 1 ? "One more, at most." : "They'll listen again.");

/** Why nobody has called, in one line, from what the talks already know about him. */
const whyQuiet = (f: Facts): string =>
  f.hurt > 0.3 ? "Teams saw the injury." : f.form < -0.25 ? "They want to see you play again." : f.age >= 31 ? "Teams are looking at your age." : "Nobody has a spot open for you yet.";

export function TalksScreen({ facts, rules, acts, onActs, onSigned, onBack, me, agent }: {
  facts: Facts;
  rules: Rules;
  /** What he has tapped so far: the only thing that is saved. */
  acts: Act[];
  onActs: (next: Act[]) => void;
  onSigned: (signed: NonNullable<Table["signed"]>) => void;
  onBack: () => void;
  me: CareerPlayer;
  agent: string | null;
}) {
  const table = talk(facts, rules, acts);
  const arcade = useArcade();
  const [picked, setPicked] = useState<number | null>(null);
  const [counter, setCounter] = useState<Terms | null>(null);
  const [ask, setAsk] = useState(false);
  const only = table.offers.length === 1 ? table.offers[0]! : null;
  const open = table.offers.find((o) => o.t === (picked ?? table.answer?.t)) ?? only;
  // (picked -1: he went back to the list, so the last answer doesn't pull him in again. A new tap starts fresh.)
  // (What each choice risks is said in the first talks of a career only: they are told apart by their seed, kept on the phone.)
  const [first] = useState(() => {
    try {
      const key = `bb-talks-first:${me.id}`;
      const was = localStorage.getItem(key);
      if (was === null) localStorage.setItem(key, String(facts.seed));
      return was === null || was === String(facts.seed);
    } catch {
      return false;
    }
  });
  /** What a button does, under it, every time (nobody calling is rare, and the hardest moment there is). */
  const says = (say: string): ReactNode => <p className="-mt-1 text-center text-[13px] font-semibold leading-snug text-muted-foreground">{say}</p>;
  const risk = (say: string): ReactNode => first && <p className="-mt-1 text-center text-[13px] font-semibold leading-snug text-muted-foreground">{say}</p>;
  const act = (a: Act) => (haptic("medium"), setCounter(null), setAsk(false), setPicked(a.do === "counter" ? a.t : null), onActs([...acts, a]));
  const clubOf = (t: number) => [...facts.clubs, ...(facts.reserve ?? [])].find((c) => c.t === t);

  const signed = table.signed;
  if (signed) {
    const c = clubOf(signed.t);
    const s = signed.terms;
    return (
      <Signing
        option={{ id: String(signed.t), label: c?.name ?? "Your new team", note: `${years(s.years)}, ${dollars(s.perYear)} a year` }}
        color={clean(c?.color ?? "#3a3f4b")}
        me={me}
        onBack={onBack}
        onSign={() => onSigned(signed)}
      />
    );
  }

  const agentLine = (say: string) => (
    <div className="cr-agent">
      {agent && <Face name={agent} size={44} />}
      <p>
        {agent && <b>{agent}</b>}
        {say}
      </p>
    </div>
  );
  const main = "rx-cta w-full";
  const other = "rx-choice w-full justify-center !py-3.5 text-center";
  const nums = (t: Terms, was?: Terms) => (
    <span className="cr-offer-nums">
      <span>
        <strong>{t.years}</strong>
        {t.years === 1 ? "year" : "years"}
        {was && was.years !== t.years && <small className="block opacity-70">was {was.years}</small>}
      </span>
      <span>
        <strong>{dollars(t.perYear)}</strong>a year
        {was && was.perYear !== t.perYear && <small className="block opacity-70">was {dollars(was.perYear)}</small>}
      </span>
      <span>
        <strong>{dollars(t.guaranteed)}</strong>guaranteed
        {was && was.guaranteed !== t.guaranteed && <small className="block opacity-70">was {dollars(was.guaranteed)}</small>}
      </span>
    </span>
  );
  const byAgent = table.offers.length > 0 && rules.kind !== "rookie" && (
    <button type="button" onClick={() => (haptic("light"), setAsk(true))} className={other}>
      <b>Let my agent handle it</b>
    </button>
  );

  // (A club that walked is off the table, so what it said is shown wherever he is.)
  const walked = table.answer?.outcome === "pulled" ? table.answer : null;
  const asked = walked && [...acts].reverse().find((a): a is Extract<Act, { do: "counter" }> => a.do === "counter" && a.t === walked.t)?.terms;
  const gone = walked && (
    <div className="rx-panel mb-3 p-3" role="status">
      <p className="text-[15px]">
        {clubOf(walked.t)?.name}: “{walked.say}”
      </p>
      <p className="mt-1 text-[15px] font-bold">{CAME.pulled}</p>
      {asked && (
        <p className="mt-1 text-[14px] text-muted-foreground">
          You asked for more than they had: {years(asked.years)}, {dollars(asked.perYear)} a year, {dollars(asked.guaranteed)} guaranteed.
        </p>
      )}
    </div>
  );
  const wait = table.ways.includes("wait") && (
    <>
      <button type="button" onClick={() => act({ do: "wait" })} className={other}>
        <b>Wait for a better call</b>
      </button>
      {risk("A team may move on, and whoever stays offers less.")}
    </>
  );

  if (ask)
    return (
      <Page title="Your agent" onBack={() => setAsk(false)}>
        {agentLine("I'll take the best deal I can get, and I won't risk losing it. OK?")}
        <div className="mt-4 grid gap-2.5">
          <button type="button" onClick={() => act({ do: "agent" })} className={main}>
            Do it
          </button>
          <button type="button" onClick={() => setAsk(false)} className={other}>
            <b>I'll do it myself</b>
          </button>
        </div>
      </Page>
    );

  if (open && counter) {
    const lim = rules;
    const top = (t: Terms) => Math.round(lim.gtdMax * t.perYear * t.years);
    const set = (next: Terms) => (haptic("light"), setCounter({ ...next, guaranteed: Math.min(next.guaranteed, top(next)) }));
    const row = (label: string, shown: string, theirs: string, down: number, up: number, now: number, floor: number, cap: number, put: (v: number) => Terms, mark = false) => (
      <div className="rx-panel mt-2.5 flex items-center gap-3 p-3">
        <button type="button" aria-label={`Less: ${label}`} disabled={now <= floor} onClick={() => set(put(Math.max(floor, now - down)))} className="rb-ghost flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-border disabled:opacity-30">
          <Minus className="h-5 w-5" aria-hidden />
        </button>
        <p className="min-w-0 flex-1 text-center">
          <span className="block text-[13px] font-semibold uppercase text-muted-foreground">{label}</span>
          <strong className="block font-display text-3xl leading-none">{shown}</strong>
          <span className="block text-[12px] text-muted-foreground">
            they offered {theirs}
            {mark && <em className="ml-1.5 inline-block rounded-full border border-current px-1.5 text-[11px] font-bold uppercase not-italic text-foreground">Firm</em>}
          </span>
        </p>
        <button type="button" aria-label={`More: ${label}`} disabled={now >= cap} onClick={() => set(put(Math.min(cap, now + up)))} className="rb-ghost flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-border disabled:opacity-30">
          <Plus className="h-5 w-5" aria-hidden />
        </button>
      </div>
    );
    const o = open.terms;
    return (
      <Page title="Your counter" onBack={() => setCounter(null)}>
        {/* (His line is about his own numbers: once they are changed it must not stand behind ours.) */}
        {agentLine(counter.years === open.suggested.years && counter.perYear === open.suggested.perYear && counter.guaranteed === open.suggested.guaranteed ? open.suggested.say : `Your call. I'd have asked ${dollars(open.suggested.perYear)} a year.`)}
        {row("Years", String(counter.years), String(o.years), 1, 1, counter.years, lim.years[0], lim.years[1], (v) => ({ ...counter, years: v }))}
        {row("A year", dollars(counter.perYear), dollars(o.perYear), lim.step, lim.step, counter.perYear, lim.min, lim.max, (v) => ({ ...counter, perYear: v }), open.firm)}
        {row("Guaranteed", dollars(counter.guaranteed), dollars(o.guaranteed), lim.step, lim.step, counter.guaranteed, 0, top(counter), (v) => ({ ...counter, guaranteed: v }))}
        <p className="mt-3 text-center text-[15px] font-bold" aria-live="polite">
          {FIT[read(table, open.t, counter)]}
        </p>
        <button type="button" onClick={() => act({ do: "counter", t: open.t, terms: counter })} className={`${main} mt-3`}>
          Send it
        </button>
      </Page>
    );
  }

  if (open) {
    const answer = table.answer?.t === open.t ? table.answer : null;
    const rookie = rules.kind === "rookie";
    return (
      <Page title={open.name} onBack={only ? onBack : () => setPicked(-1)}>
        {gone}
        {answer && answer !== walked && (
          <div className="rx-panel mb-3 p-3" role="status">
            <p className="text-[15px]">
              {open.name}: “{answer.say}”
            </p>
            <p className="mt-1 text-[15px] font-bold">
              {CAME[answer.outcome]} {answer.outcome === "met" ? "" : patience(open)}
            </p>
          </div>
        )}
        <div className="cr-offers" data-arcade={arcade}>
          <div className="cr-offer" style={{ "--cr-o": clean(open.color) } as React.CSSProperties}>
            <span className="cr-offer-top">
              <b>{answer ? (open.final ? "Their last offer" : "Their new offer") : "Their offer"}</b>
            </span>
            {nums(open.terms, open.was)}
            <span className="cr-offer-why">
              {dollars(open.total)} in all{open.note ? ` · ${open.note}` : ""}
            </span>
          </div>
        </div>
        {/* (A rookie deal says why in the offer's own note.) */}
        {!rookie && <div className="mt-3">{agentLine(open.heard ?? table.hand.say)}</div>}
        <div className="mt-4 grid gap-2.5">
          <button type="button" onClick={() => act({ do: "take", t: open.t })} className={main}>
            {rookie ? "Sign" : "Take it"}
          </button>
          {!rookie && risk("Ends the talks: you won't hear what else was out there.")}
          {!rookie && !open.final && open.roundsLeft > 0 && (
            <button type="button" onClick={() => (haptic("light"), setCounter({ years: open.suggested.years, perYear: open.suggested.perYear, guaranteed: open.suggested.guaranteed }))} className={other}>
              <b>Counter</b>
            </button>
          )}
          {byAgent}
          {only && wait}
          {!rookie && (
            <button type="button" onClick={() => act({ do: "turnDown", t: open.t })} className="h-11 text-[15px] font-semibold text-muted-foreground">
              Turn it down
            </button>
          )}
        </div>
      </Page>
    );
  }

  return (
    <Page title="Offers" onBack={onBack}>
      {gone}
      {agentLine(table.offers.length ? table.hand.say : acts.at(-1)?.do === "tryout" ? (acts.filter((x) => x.do === "tryout").length > 1 ? "Another week, another no. Somebody will say yes." : "The tryout didn't get you a deal. We keep going.") : walked ? "That was the only one. We keep going." : `The phone hasn't rung. ${whyQuiet(facts)}`)}
      {/* Side by side, the same line of each at the same height, so they compare at a glance. */}
      <div className={`cr-offers grid items-stretch gap-2 ${table.offers.length === 2 ? "grid-cols-2" : "grid-cols-3"}`} data-arcade={arcade}>
        {table.offers.map((o) => (
          <button key={o.t} type="button" onClick={() => (haptic("light"), setPicked(o.t))} className="cr-offer !flex min-w-0 !flex-col !items-center !justify-start !px-1.5 !pb-3 !text-center" style={{ "--cr-o": clean(o.color) } as React.CSSProperties}>
            <b className="flex h-[2.6em] shrink-0 items-center font-display text-[17px] uppercase leading-tight">{o.name}</b>
            {(
              [
                [dollars(o.terms.perYear), "a year"],
                [String(o.terms.years), o.terms.years === 1 ? "year" : "years"],
                [dollars(o.terms.guaranteed), "guaranteed"],
              ] as const
            ).map(([n, what]) => (
              <span key={what} className="mt-2 block">
                <strong className="block font-display text-[22px] leading-none">{n}</strong>
                <span className="block text-[11px] text-muted-foreground">{what}</span>
              </span>
            ))}
            <span className="mt-2 flex flex-col items-center gap-1">
              {o.chips.map((c) => (
                <em key={c} className="rounded-full border border-current px-1.5 py-0.5 text-[10px] font-bold uppercase not-italic leading-tight">
                  {c}
                </em>
              ))}
            </span>
          </button>
        ))}
      </div>
      <div className="mt-4 grid gap-2.5">
        {byAgent}
        {table.ways.includes("tryout") && (
          <>
            <button type="button" onClick={() => act({ do: "tryout" })} className={main}>
              Go to a tryout
            </button>
            {says("A week with one team. Do well and they sign you.")}
          </>
        )}
        {table.ways.includes("minimum") && (
          <>
            <button type="button" onClick={() => act({ do: "minimum" })} className={other}>
              <b>Take a minimum deal</b>
            </button>
            {says("One year at the lowest pay, and a sure roster spot.")}
          </>
        )}
        {wait}
      </div>
    </Page>
  );
}
