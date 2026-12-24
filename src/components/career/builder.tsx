/** Career — the builder. His body and his pies set how far he can go; the points decide where inside that. Every number says what it opens before you spend. */
import { useMemo, useState, type CSSProperties } from "react";
import { Info, Minus, Plus, RotateCcw, WandSparkles } from "lucide-react";
import type { Build, BuilderTable } from "@/lib/career/contract";
import { attrsOf, bestOverall, blankBuild, clamp, fillRest, floorOf, left as pointsLeft, maxOf, poolOf, setCeil, settle } from "@/lib/career/math";
import { sliceOf } from "@/lib/career/pie";
import { feet } from "@/lib/career/stats";
import { Pills } from "@/components/rebuild/app/stage";
import { Sheet } from "@/components/rebuild/app/sheet";
import { haptic } from "@/lib/haptics";
import { Slide } from "./bits";

export function BodySliders({ table: t, build: b, sport, onChange }: { table: BuilderTable; build: Build; sport: "nfl" | "nba"; onChange: (b: Build) => void }) {
  const [wl, wh] = t.weight(b.body.ht);
  const [al, ah] = t.arm(b.body.ht);
  const set = (p: Partial<Build["body"]>) => onChange(settle(t, { ...b, body: { ...b.body, ...p } }));
  /** A new height keeps him as heavy and as long as he was for his size. */
  const grow = (ht: number) => {
    const keep = (v: number, [lo, hi]: [number, number], [lo2, hi2]: [number, number], step: number) => Math.round((lo2 + ((v - lo) / Math.max(1, hi - lo)) * (hi2 - lo2)) / step) * step;
    return { ht, wt: keep(b.body.wt, [wl, wh], t.weight(ht), 1), arm: keep(b.body.arm, [al, ah], t.arm(ht), sport === "nfl" ? 0.5 : 1) };
  };
  return (
    <div className="grid gap-3">
      <Slide label="Height" value={b.body.ht} min={t.height[0]} max={t.height[1]} show={feet(b.body.ht)} onChange={(ht) => set(grow(ht))} />
      <Slide label="Weight" value={b.body.wt} min={wl} max={wh} show={`${b.body.wt} lb`} onChange={(wt) => set({ wt })} />
      <Slide label={sport === "nba" ? "Wingspan" : "Arm length"} value={b.body.arm} min={al} max={ah} show={sport === "nba" ? feet(b.body.arm) : `${b.body.arm}"`} onChange={(arm) => set({ arm })} />
      <Pills label="Hand" value={b.body.hand} options={[{ v: "right", label: "Right-handed" }, { v: "left", label: "Left-handed" }] as const} onPick={(hand) => set({ hand })} />
    </div>
  );
}

/** Where a rating sits in his pies, and the color that slice has there. */
const sliceColor = (t: BuilderTable, k: string) => {
  const at = sliceOf(t, k);
  return at ? { name: at.slice.name, color: `var(--pie-${t.pies[at.kind].indexOf(at.slice) + 1})` } : { name: "", color: "var(--foreground)" };
};

/**
 * One rating: where it starts, where it is, how far this build can take it, and what the next point costs. Drag the
 * bar for big moves, the buttons for single points.
 */
function Rating({ table: t, build: b, k, marks, canBuy, onSet, onHelp }: { table: BuilderTable; build: Build; k: string; marks: { at: number; label: string; kind?: string }[]; /** Points he could still put here. */ canBuy: number; onSet: (v: number) => void; onHelp: () => void }) {
  const v = b.ceil[k] ?? 0;
  const lo = floorOf(t, b.body, b.ceil, k, b.pie);
  const max = maxOf(t, b.body, k, b.pie);
  const base = Math.min(lo, Math.round(t.floor(k, b.body)));
  const pct = (x: number) => ((x - base) / Math.max(1, 99 - base)) * 100;
  const price = v < max ? Math.max(1, Math.round(t.cost(k, v, v + 1, b.body))) : 0;
  const next = marks.find((m) => m.at > v && m.at <= max);
  const { color } = sliceColor(t, k);
  const name = t.attrName[k] ?? k;
  const note = v >= max ? "As high as this build goes" : canBuy < 1 ? "No points left" : price > canBuy ? `Next point costs ${price}. You have ${canBuy}` : next ? `${next.label} at ${next.at}` : `Next point costs ${price}`;
  return (
    <div className="cr-attr" data-max={v >= max ? "1" : undefined} data-min={v <= lo ? "1" : undefined} style={{ "--c": color, "--v": `${pct(v)}%`, "--lim": `${pct(max)}%`, "--lo": `${pct(lo)}%` } as CSSProperties}>
      <div className="cr-attr-top">
        <button type="button" onClick={onHelp} className="cr-attr-name" aria-label={`About ${name}`}>
          <i aria-hidden />
          <span>{name}</span>
          <Info aria-hidden />
        </button>
        <div className="cr-attr-step">
          <button type="button" aria-label={`${name} down one`} disabled={v <= lo} onClick={() => (haptic("light"), onSet(v - 1))}>
            <Minus aria-hidden />
          </button>
          <b aria-live="polite">{v}</b>
          <button type="button" aria-label={`${name} up one`} disabled={v >= max || price > canBuy} onClick={() => (haptic("light"), onSet(v + 1))}>
            <Plus aria-hidden />
          </button>
        </div>
      </div>
      <div className="cr-attr-track">
        {marks.filter((m) => m.at > base && m.at <= 99).map((m) => (
          <i key={`${m.at}${m.label}`} data-on={v >= m.at ? "1" : undefined} data-off={m.at > max ? "1" : undefined} style={{ left: `${pct(m.at)}%` }} />
        ))}
        <input
          type="range"
          aria-label={name}
          min={base}
          max={99}
          value={v}
          onChange={(e) => {
            const to = Number(e.target.value);
            if (marks.some((m) => (v < m.at) !== (to < m.at)) || (to >= max && v < max)) haptic("light");
            onSet(to);
          }}
        />
      </div>
      <div className="cr-attr-foot">
        <span>
          Min <b>{lo}</b>
        </span>
        <em>{note}</em>
        <span>
          Max <b>{max}</b>
        </span>
      </div>
    </div>
  );
}

export function SkillSliders({ table: t, build: b, onChange, floor, budget }: { table: BuilderTable; build: Build; onChange: (b: Build) => void; /** Re-tooling: how a change is checked instead of the pool. */ floor?: (b: Build) => boolean; budget?: { label: string; left: number } }) {
  const [g, setG] = useState(t.groups[0]!.k);
  const [help, setHelp] = useState<string | null>(null);
  const group = t.groups.find((x) => x.k === g) ?? t.groups[0]!;
  // His abilities come from his pie, so the old signature marks only show for a player made before pies.
  const marks = (k: string) => t.unlocks(k).filter((u) => !(b.pie && u.kind === "ability"));
  const arch = useMemo(() => t.archetype(b), [t, b]);
  const like = useMemo(() => t.like(b), [t, b]);
  /** The slice that limits the skill he asked about. */
  const why = help && b.pie ? sliceOf(t, help) : undefined;
  const left = budget?.left ?? Math.round(pointsLeft(t, b));
  const pool = useMemo(() => poolOf(t, b), [t, b.body, b.pie]);
  const blank = useMemo(() => blankBuild(t, b.body, b.pie), [t, b.body, b.pie]);
  const [base, best] = useMemo(() => [t.overall(blank.ceil), bestOverall(t, b)], [t, blank]);
  const ovr = t.overall(b.ceil);
  const start = useMemo(() => t.overall(t.start(b, 17)), [t, b]);
  const untouched = attrsOf(t).every((k) => (b.ceil[k] ?? 0) <= blank.ceil[k]!);
  const set = (k: string, v: number) => {
    const next = setCeil(t, b, k, v);
    if (next.ceil[k] !== b.ceil[k] && (!floor || floor(next))) onChange(next);
  };
  const at = (x: number) => `${clamp(((x - base) / Math.max(1, Math.max(best, ovr) - base)) * 100, 0, 100)}%`;
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {budget ? (
        <div className="cr-arch">
          <div className="min-w-0 flex-1">
            <h2>{arch.name}</h2>
            <p>{like.length ? `Plays like ${like.slice(0, 3).join(", ")}` : arch.note}</p>
          </div>
          <div className="cr-points" data-none={left <= 0 ? "1" : undefined}>
            <b>{left}</b>
            <span>{budget.label}</span>
          </div>
        </div>
      ) : (
        <div className="cr-board">
          <div className="cr-board-who">
            <h2>{arch.name}</h2>
            <p>{like.length ? `Plays like ${like.slice(0, 3).join(", ")}` : arch.note}</p>
          </div>
          <div className="cr-board-nums">
            <div className="cr-board-ovr" data-best={ovr >= best ? "1" : undefined}>
              <b>{ovr}</b>
              <span>overall</span>
            </div>
            <div className="cr-board-meter" role="img" aria-label={`Overall ${ovr}. This build starts at ${base} and the most these points can buy is about ${best}.`} style={{ "--v": at(ovr) } as CSSProperties}>
              <i aria-hidden />
              <span>
                <small>
                  Base <b>{base}</b>
                </small>
                <small>
                  Best <b>{Math.max(best, ovr)}</b>
                </small>
              </span>
            </div>
            <div className="cr-board-pts" data-none={left <= 0 ? "1" : undefined} style={{ "--v": `${clamp((1 - left / Math.max(1, pool)) * 100, 0, 100)}%` } as CSSProperties}>
              <b>{left}</b>
              <span>of {pool} points left</span>
              <i aria-hidden />
            </div>
          </div>
          <div className="cr-board-tools">
            <button type="button" disabled={left < 1} onClick={() => (haptic("light"), onChange(untouched ? t.fill(b) : fillRest(t, b)))}>
              <WandSparkles aria-hidden />
              {untouched ? "Spend them for me" : "Spend the rest for me"}
            </button>
            <button type="button" disabled={untouched} onClick={() => (haptic("light"), onChange(blank))}>
              <RotateCcw aria-hidden />
              Back to minimums
            </button>
          </div>
          <p className="cr-board-note">
            You grow into this. Senior year starts around <b>{start}</b> overall.
          </p>
        </div>
      )}
      <div className="cr-groups" role="group" aria-label="Skills" data-no-swipe-back>
        {t.groups.map((x) => {
          const got = x.attrs.reduce((n, k) => n + (b.ceil[k] ?? 0) - floorOf(t, b.body, b.ceil, k, b.pie), 0);
          const room = x.attrs.reduce((n, k) => n + maxOf(t, b.body, k, b.pie) - Math.round(t.floor(k, b.body)), 0);
          const done = x.attrs.every((k) => (b.ceil[k] ?? 0) >= maxOf(t, b.body, k, b.pie));
          return (
            <button key={x.k} type="button" aria-pressed={g === x.k} onClick={() => (haptic("light"), setG(x.k))} style={{ "--v": `${clamp((got / Math.max(1, room)) * 100, 0, 100)}%` } as CSSProperties}>
              <span>{x.name}</span>
              <small>{done ? "Maxed" : Math.round(x.attrs.reduce((n, k) => n + (b.ceil[k] ?? 0), 0) / x.attrs.length)}</small>
              <i aria-hidden />
            </button>
          );
        })}
      </div>
      <div className="cr-sliders cr-attrs">
        {group.attrs.map((k) => (
          <Rating key={k} table={t} build={b} k={k} marks={marks(k)} canBuy={left} onSet={(v) => set(k, v)} onHelp={() => setHelp(k)} />
        ))}
      </div>
      {help && (
        <Sheet title={t.attrName[help] ?? help} onClose={() => setHelp(null)}>
          <p className="text-[15px] leading-snug">{t.attrNote[help]}</p>
          <ul className="rx-panel rx-rows mt-4">
            {(
              [
                ["Now", b.ceil[help] ?? 0],
                ["Lowest it can be", floorOf(t, b.body, b.ceil, help, b.pie)],
                ["Highest this build can take it", maxOf(t, b.body, help, b.pie)],
                ["Highest your body could ever take it", Math.round(t.max(help, b.body))],
              ] as const
            ).map(([label, n]) => (
              <li key={label} className="flex min-h-12 items-center justify-between gap-3 px-4 text-[15px]">
                <span>{label}</span>
                <b className="tabular-nums">{n}</b>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-[14px] leading-snug text-muted-foreground">
            {why && b.pie ? `It sits in your ${b.pie[why.kind][why.slice.k]}% ${why.slice.name.toLowerCase()} slice. A bigger slice lets it go higher. ` : ""}
            Every point costs more than the one before it, so the last few are the expensive ones.
            {t.links.some((l) => l.a === help) ? ` Raising it also lifts ${t.links.filter((l) => l.a === help).map((l) => (t.attrName[l.b] ?? l.b).toLowerCase()).join(" and ")} for nothing.` : ""}
          </p>
          {marks(help).length > 0 && (
            <>
              <h3 className="rx-h">What it opens</h3>
              <ul className="rx-panel rx-rows">
                {marks(help).map((u) => (
                  <li key={`${u.at}${u.label}`} className="flex min-h-12 items-center justify-between gap-3 px-4 text-[15px]">
                    <span className={u.at <= (b.ceil[help] ?? 0) ? "font-semibold" : "text-muted-foreground"}>{u.label}</span>
                    <b className="tabular-nums">{u.at > maxOf(t, b.body, help, b.pie) ? `${u.at}, out of reach` : u.at}</b>
                  </li>
                ))}
              </ul>
            </>
          )}
        </Sheet>
      )}
    </div>
  );
}
