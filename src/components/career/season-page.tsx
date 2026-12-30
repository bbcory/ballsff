/** Career — the page at the end of a pro season: the numbers, the best night, what people said, and what he is after next. Skippable. */
import { useState } from "react";
import { createPortal } from "react-dom";
import type { Recap, SeasonGoal } from "@/lib/career/recap";
import { haptic } from "@/lib/haptics";

const Numbers = ({ rows }: { rows: Recap["rows"] }) => (
  <dl className="grid grid-cols-3 gap-2">
    {rows.map((r) => (
      <div key={r.k} className="rounded-xl bg-muted px-2 py-2 text-center">
        <dd className="font-display text-[1.6rem] leading-none">{r.value}</dd>
        <dt className="mt-1 text-[12px] leading-tight text-muted-foreground">{r.label}</dt>
      </div>
    ))}
  </dl>
);
const Head = ({ children }: { children: string }) => <h2 className="mb-2 mt-5 font-display text-[1.25rem] leading-none">{children}</h2>;

export function SeasonPage({ recap, onDone }: { recap: Recap; onDone: (goal?: SeasonGoal) => void }) {
  const [pick, setPick] = useState<SeasonGoal | null>(null);
  return createPortal(
    <div className="rebuild gmd fixed inset-0 z-[70] overflow-y-auto overscroll-contain bg-background text-foreground" role="dialog" aria-modal="true" aria-label={`Season ${recap.n}`} data-no-pull data-no-swipe-back>
      <div className="mx-auto max-w-md px-4 pb-8" style={{ paddingTop: "calc(env(safe-area-inset-top) + 0.75rem)", paddingBottom: "calc(env(safe-area-inset-bottom) + 2rem)" }}>
        <div className="flex items-start justify-between gap-3">
          <h1 className="font-display text-[2.6rem] leading-[0.9]">Season {recap.n}</h1>
          <button type="button" onClick={() => onDone()} className="h-11 shrink-0 rounded-full border border-border px-4 text-[15px] font-semibold">
            Skip
          </button>
        </div>
        <p className="mt-2 text-[15px] text-muted-foreground">
          {recap.team}
          {recap.record ? `, ${recap.record}` : ""}
          {recap.finish ? `. ${recap.finish.replace(/\.$/, "")}.` : ""}
        </p>
        {recap.awards.length > 0 && <p className="mt-1 text-[15px] font-semibold text-primary">{recap.awards.slice(0, 3).join(", ")}</p>}

        {recap.goal && (
          <p className="mt-3 rounded-xl border border-border px-3 py-2 text-[15px]">
            <b>{recap.goal.made ? "You did it:" : "Not this year:"}</b> {recap.goal.text}
          </p>
        )}

        <Head>Your numbers</Head>
        <Numbers rows={recap.rows} />

        {recap.night && (
          <>
            <Head>Your best night</Head>
            <p className="mb-2 text-[15px] text-muted-foreground">{recap.night.head}</p>
            <Numbers rows={recap.night.rows} />
          </>
        )}

        <Head>What people said</Head>
        <ul className="space-y-2">
          {recap.said.map((x) => (
            <li key={x.id} className="rounded-xl bg-muted px-3 py-2">
              <b className="block text-[13px] text-muted-foreground">{x.who}</b>
              <span className="text-[15px] leading-snug">{x.t}</span>
            </li>
          ))}
        </ul>

        {recap.next.length > 0 && (
          <>
            <Head>What are you after next season?</Head>
            <div className="space-y-2" role="group">
              {recap.next.map((g) => (
                <button key={g.text} type="button" aria-pressed={pick?.text === g.text} onClick={() => (haptic("light"), setPick(g))} className={`min-h-12 w-full rounded-xl border px-3 text-left text-[16px] font-semibold ${pick?.text === g.text ? "border-primary bg-primary text-primary-foreground" : "border-border"}`}>
                  {g.text}
                </button>
              ))}
            </div>
          </>
        )}

        <button type="button" onClick={() => (haptic("medium"), onDone(pick ?? undefined))} className="rx-cta mt-6 w-full">
          {pick ? "That's the goal" : "Go on"}
        </button>
      </div>
    </div>,
    document.body,
  );
}
