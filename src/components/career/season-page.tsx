/** Career — the page at the end of a pro season: the numbers, the best night, what people said, and what he is after next. Skippable. */
import { mvpLine } from "@/lib/rebuild/mvp-line";
import { PickCardHost } from "@/components/rebuild/pick-card";
import { MvpCards } from "@/components/rebuild/mvp-card";
import { useState } from "react";
import { createPortal } from "react-dom";
import type { Recap, SeasonGoal } from "@/lib/career/recap";
import type { CareerSave } from "@/lib/career/contract";
import type { Kit } from "@/lib/career/core";
import { clean, teamVars } from "./bits";
import { HisFigure } from "./his-figure";
import { light } from "./home-colors";
import { APP_TEAMS } from "@/lib/rebuild/app-teams";
import { haptic } from "@/lib/haptics";

const Numbers = ({ rows }: { rows: Recap["rows"] }) => (
  <dl className={`grid gap-2 ${rows.length > 3 ? "grid-cols-4" : "grid-cols-3"}`}>
    {rows.map((r) => (
      <div key={r.k} className="rounded-xl bg-muted px-2 py-2 text-center">
        <dd className="font-display text-[1.35rem] leading-none">{r.value}</dd>
        <dt className="mt-1 text-[12px] leading-tight text-muted-foreground">{r.label}</dt>
      </div>
    ))}
  </dl>
);
const Head = ({ children }: { children: string }) => <h2 className="mb-2 mt-5 font-display text-[1.25rem] leading-none">{children}</h2>;

export function SeasonPage({ recap, kit, save, colors, onDone }: { recap: Recap; kit: Kit; save: CareerSave; colors: { c: string; c2: string; word: string }; onDone: (goal?: SeasonGoal) => void }) {
  const [pick, setPick] = useState<SeasonGoal | null>(null);
  // The team the season was with: by the time it is read he may be between deals, and would stand in nobody's kit.
  const club = APP_TEAMS[save.sport].find((t) => t.n === recap.team);
  const kitColors = club ? { c: club.c, c2: club.c2, word: club.ab } : colors;
  const bright = clean(light(kitColors.c) < 0.05 ? kitColors.c2 : kitColors.c);
  // Every MVP gets the card (the first one has its phone call as well), and a Finals MVP after it.
  const me = save.player;
  const cards = ([["MVP", "Most Valuable Player", (f: CareerSave["facts"][number]) => f.k === "mvp"], ["Finals MVP", "Finals MVP", (f: CareerSave["facts"][number]) => f.k === "award" && f.v === "Finals MVP"]] as const).flatMap(([what, title, is]) => {
    const wins = save.facts.filter(is).map((f) => ({ id: me.id, s: f.s }));
    if (!wins.some((w) => w.s === recap.y)) return [];
    return [{ tag: `${recap.y} · ${title}`, colors: kitColors, name: `${me.first} ${me.last}`, number: me.num, sub: `${recap.big.value} ${recap.big.label.toLowerCase()}`, line: mvpLine(wins, { id: me.id, s: recap.y }, what, true), go: "Take it home", face: null }];
  });
  return createPortal(
    <div className="rebuild gmd fixed inset-0 z-[70] overflow-y-auto overscroll-contain bg-background text-foreground" style={teamVars(kitColors)} role="dialog" aria-modal="true" aria-label={`Season ${recap.n}`} data-no-pull data-no-swipe-back>
      <div className="mx-auto max-w-md pb-8" style={{ paddingBottom: "calc(env(safe-area-inset-bottom) + 2rem)" }}>
        <PickCardHost />
        <MvpCards store={`bb-mvp-card:${save.sport}:${save.slot}:${save.seed}:${recap.y}`} cards={cards} />
        {/* The top, in his team's colors: him, the season and the record. */}
        <header className="relative h-[20rem] overflow-hidden px-4" style={{ paddingTop: "calc(env(safe-area-inset-top) + 0.75rem)", background: `radial-gradient(90% 75% at 72% 38%, color-mix(in oklab, ${bright} 85%, white), transparent 80%), linear-gradient(180deg, color-mix(in oklab, ${bright} 55%, var(--background)), var(--background))` }}>
          <HisFigure kit={kit} save={save} colors={kitColors} className="!absolute bottom-0 right-0 top-6 w-[58%]" />
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-background to-transparent" />
          <button type="button" onClick={() => onDone()} className="absolute right-4 z-10 h-11 rounded-full border border-border bg-background/60 px-4 text-[15px] font-semibold" style={{ top: "calc(env(safe-area-inset-top) + 0.75rem)" }}>
            Skip
          </button>
          <div className="relative flex h-full flex-col justify-end pb-3">
            <h1 className="whitespace-nowrap font-display text-[4rem] leading-[0.82]">Season {recap.n}</h1>
            {recap.record && <p className="mt-2 font-display text-[2rem] leading-none">{recap.record}</p>}
            <p className="mt-1 max-w-[52%] text-[14px] leading-snug">
              {recap.team}
              {recap.finish ? `. ${recap.finish.replace(/\.$/, "")}.` : ""}
            </p>
          </div>
        </header>

        <div className="px-4">
        {recap.awards.length > 0 && <p className="mt-2 text-[15px] font-semibold text-primary">{recap.awards.slice(0, 3).join(", ")}</p>}

        {recap.goal && (
          <p className="mt-3 rounded-xl border border-border px-3 py-2 text-[15px]">
            <b>{recap.goal.made ? "You did it:" : "Not this year:"}</b> {recap.goal.text}
          </p>
        )}

        <p className="mt-3 flex items-end gap-3">
          <b className="font-display text-[5rem] font-normal leading-[0.85]">{recap.big.value}</b>
          <span className="pb-1 text-[17px] font-semibold leading-tight">{recap.big.label.toLowerCase()}</span>
        </p>
        <div className="mt-3">
          <Numbers rows={recap.rows} />
        </div>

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

        {recap.closing && <p className="mt-6 text-[17px] font-semibold leading-snug">{recap.closing}</p>}

        {recap.next.length > 0 && (
          <>
            <Head>What are you after next season?</Head>
            <div className="space-y-2" role="group">
              {recap.next.map((g) => (
                <button key={g.text} type="button" aria-pressed={pick?.text === g.text} onClick={() => (haptic("light"), setPick(g))} className={`min-h-14 w-full py-1.5 rounded-xl border px-3 text-left text-[16px] font-semibold ${pick?.text === g.text ? "border-primary bg-primary text-primary-foreground" : "border-border"}`}>
                  {g.step && <span className="block text-[12px] font-semibold opacity-70">{g.step}</span>}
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
      </div>
    </div>,
    document.body,
  );
}
