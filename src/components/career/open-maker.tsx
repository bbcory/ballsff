/**
 * Career — the open builder's screens (approved by Cory, Dec 25, 2026). Every rating is his own to buy; the pies set prices; only his size sets
 * limits. Rules: lib/career/open.ts. What the screens say: lib/career/open-view.ts. The drawings: docs/career (builder-open-mock).
 * Not in the app until all nine steps work in both sports: only the walk-through page opens it.
 */
import { Fragment, memo, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { Check, ChevronDown, Lock, Minus, Plus } from "lucide-react";
import { armLine } from "@/lib/rebuild/play/takes";
import { CAREER_POSITIONS, RARITIES, type Build, type BuilderTable, type CareerPlayer, type CareerPos, type EngineKit, type Ratings } from "@/lib/career/contract";
import { freeOf, nudge } from "@/lib/career/build";
import { maxPoints } from "@/lib/career/badge-points";
import { blankBuild, fillRest } from "@/lib/career/math";
import { pieOf, ranked } from "@/lib/career/pie";
import { arcadeOn } from "@/lib/rebuild/arcade";
import { suitsOf } from "@/lib/rebuild/nba/play/takeovers/words";
import { BOTTOM, canSpend, openFinish, forIdle, isIdle, limitsMoved, openBody, openMax, openPie, openShown, openYoung, overallFor, openSet, neverFor, pointsLeft, tapDown, tapUp, openStyles, pieShown, skillsOf, sliceFactor, takeovers, takeoversFor, twoOf, type Open } from "@/lib/career/open";
import { changes, measured, type Change } from "@/lib/career/felt";
import { openName } from "@/lib/career/open-names";
import { doesFor, doesWhat, gemsOf, marksOf, moveSays, moveSlots, nextBuy, nextMark, sliceSays } from "@/lib/career/open-view";
import { feet, POS_LONG } from "@/lib/career/stats";
import { Sheet } from "@/components/rebuild/app/sheet";
import { haptic } from "@/lib/haptics";
import { Figure } from "./figure";
import { PieChart } from "./pie";
import { Emblem } from "./takeover";

export type Look = Pick<CareerPlayer, "id" | "last" | "num" | "body" | "look" | "gear" | "sport">;
export type Colors = { c: string; c2: string; word: string };
export interface StepProps {
  table: BuilderTable;
  engine: Pick<EngineKit, "badges" | "anims">;
  sport: "nfl" | "nba";
  build: Build;
  who: Look;
  colors: Colors;
  onBuild: (b: Build) => void;
}
const color = (i: number) => `var(--pie-${i + 1})`;
const low = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);

/** Him, his number and his name. The number and the name come from what he has bought so far. */
export function Him({ table: t, build: b, who, colors, turn = 0, plain, stage, today, children }: {  /** Somebody already playing: his ratings today. */ today?: Ratings | undefined; table: BuilderTable; build: Build; who: Look; colors: Colors; turn?: number; /** Before anything is bought: only him. */ plain?: boolean; /** His size is what is being chosen: it has to show. */ stage?: number; children?: ReactNode }) {
  const ovr = openShown(t, b);
  const done = !canSpend(t, b);
  const young = useMemo(() => (today ? overallFor(t, { open: true, ceil: b.ceil }, today) : openYoung(t, b, t.start(b, 17))), [t, b, today]);
  const { name, rare } = openName(t, b);
  return (
    <div className="cr-mk-stand">
      <Figure player={who} colors={colors} turn={turn} {...(stage ? { stage } : {})} className="cr-mk-man" />
      {!plain && (
        <div className="cr-mk-who">
          <p aria-label={`${ovr} overall when he's grown${done ? "" : ", 95 once every point is spent"}. ${today ? "Now he is" : "He starts at"} ${young}.`}>
            <b>{ovr}</b>
            <span>
              {" "}
              <small>
                {today ? "Now" : "Starts at"} {young},
                <br />
                {done ? "grows into 95" : "95 when spent"}
              </small>
            </span>
          </p>
          <h2>
            {name.split(" ").map((w, i) => (
              <Fragment key={i}>
                {i > 0 && " "}
                {/* ("Line-of-Scrimmage" in one piece ran into his picture.) */}
                <span style={w.length > 12 ? { whiteSpace: "normal" } : undefined}>{w}</span>
              </Fragment>
            ))}
          </h2>
          {rare && <em className="cr-mk-rare">Rare build</em>}
        </div>
      )}
      {children}
    </div>
  );
}

/** One step: him, one line on what this step decides, the step, and the way on. */
export function Step({ at, him, why, children, foot, wide, tall }: { at: string; /** He is what is being changed: he gets the room. */ tall?: boolean; him: ReactNode; why: string; children: ReactNode; foot: ReactNode; /** Sits above the part that scrolls. */ wide?: ReactNode }) {
  return (
    <div className="cr-mk" data-step="open" data-at={at} data-tall={tall ? "1" : undefined}>
      {him}
      <div className="cr-mk-side">
        <p className="cr-op-why">{why}</p>
        {wide}
        <div className="cr-mk-scroll">{children}</div>
      </div>
      <div className="cr-mk-foot">{foot}</div>
    </div>
  );
}
export const NextButton = ({ onClick, disabled, children }: { onClick: () => void; disabled?: boolean; children: ReactNode }) => (
  <button type="button" onClick={onClick} disabled={disabled} className="rx-cta">
    {children}
  </button>
);

// ---------------------------------------------------------------- position and hand

export function PositionStep({ tables, sport, build: b, who, colors, onPos, onHand, onStyle, foot }: { tables: EngineKit["tables"]; sport: "nfl" | "nba"; build: Build; who: Look; colors: Colors; onPos: (p: CareerPos) => void; onHand: (h: "left" | "right") => void; onStyle: (b: Build) => void; foot: ReactNode }) {
  const [pick, setPick] = useState(false);
  const t = tables[b.pos]!;
  return (
    <Step
      at="pos"
      tall
      why="Where he plays sets his job and how tall he can be."
      him={<Him table={t} build={b} who={who} colors={colors} plain />}
      foot={
        <>
          {foot}
          <button type="button" className="cr-op-quick" aria-haspopup="dialog" onClick={() => setPick(true)}>
            In a hurry? <b>Start from a style</b>
          </button>
        </>
      }
    >
      <div className="cr-op-ticks" data-n={CAREER_POSITIONS[sport].length > 5 ? "4" : "3"} role="radiogroup" aria-label="Position">
        {CAREER_POSITIONS[sport].map((p) => (
          <button key={p} type="button" role="radio" aria-checked={p === b.pos} aria-label={POS_LONG[p]} disabled={!tables[p]} onClick={() => (haptic("light"), onPos(p))}>
            {p}
            {sport === "nba" && <small>{POS_LONG[p]}</small>}
          </button>
        ))}
      </div>
      <h3 className="cr-op-h">{POS_LONG[b.pos]}, which hand?</h3>
      <div className="cr-op-ticks" data-n="2" role="radiogroup" aria-label="Hand">
        {(["left", "right"] as const).map((h) => (
          <button key={h} type="button" role="radio" aria-checked={b.body.hand === h} onClick={() => (haptic("light"), onHand(h))}>
            {h === "left" ? "Left" : "Right"}
          </button>
        ))}
      </div>
      {pick && (
        <Sheet title="Start from a style" onClose={() => setPick(false)}>
          <p className="cr-op-why">He's filled in for you. Anything can still be changed.</p>
          <div className="cr-op-jump">
            {openStyles(t).map((s, i) => (
              <button key={i} type="button" className="cr-op-style" onClick={() => (haptic("medium"), setPick(false), onStyle({ ...s.build, body: { ...s.build.body, hand: b.body.hand } }))}>
                <PieChart slices={t.pies.skill} cut={s.build.pie!.skill} label="His skills" />
                {openName(t, s.build).name}
                <small>{s.note}</small>
              </button>
            ))}
          </div>
        </Sheet>
      )}
    </Step>
  );
}

// ---------------------------------------------------------------- size: the only thing that limits him

const TRADE = {
  nba: { ht: "Size against quickness", wt: "Strength against speed", arm: "Defense against shooting" },
  nfl: { ht: "Reach against quickness", wt: "Strength against speed", arm: "Longer reach" },
};
const SHORT: Record<string, string> = { "Offensive rebound": "Off. rebound", "Defensive rebound": "Def. rebound", "Interior defense": "Inside defense", "Perimeter defense": "Outside defense", "Contested catch": "Tough catches" };
function Limits({ table: t, from, build: b }: { table: BuilderTable; from: Build["body"]; build: Build }) {
  const m = useMemo(() => limitsMoved(t, from, b.body), [t, from, b.body]);
  const col = (rows: typeof m.up, up: boolean) => (
    <div data-up={up ? "1" : undefined}>
      <b>{up ? "Can go higher" : "Can't go as high"}</b>
      {rows.length ? (
        rows.slice(0, 4).map((x) => (
          <p key={x.k}>
            <span>{SHORT[t.attrName[x.k] ?? ""] ?? t.attrName[x.k]}</span>
            <span>{x.from}</span>
            <b>{x.to}</b>
          </p>
        ))
      ) : (
        <small>{m.up.length || m.down.length ? "Nothing" : up ? "Move a slider to see which ratings can." : "And which ones can't."}</small>
      )}
      {rows.length > 4 && <small>and {rows.length - 4} more</small>}
    </div>
  );
  return (
    <div className="cr-op-limits" aria-live="polite">
      {col(m.up, true)}
      {col(m.down, false)}
    </div>
  );
}
export function SizeStep({ table: t, sport, build: b, who, colors, onBuild, foot }: StepProps & { foot: ReactNode }) {
  /** Against the ordinary size of his position, whenever he comes back to it. */
  const from = useMemo(() => blankBuild(t).body, [t]);
  const [turn, setTurn] = useState(0);
  const [wl, wh] = t.weight(b.body.ht);
  const [al, ah] = t.arm(b.body.ht);
  const set = (p: Partial<Build["body"]>) => {
    haptic("light");
    setTurn((n) => n + 1);
    onBuild(openBody(t, b, { ...b.body, ...p }));
  };
  /** A new height keeps him as heavy and as long as he was for his size. */
  const grow = (ht: number) => {
    const keep = (v: number, [lo, hi]: [number, number], [lo2, hi2]: [number, number], step: number) => Math.round((lo2 + ((v - lo) / Math.max(1, hi - lo)) * (hi2 - lo2)) / step) * step;
    return { ht, wt: keep(b.body.wt, [wl, wh], t.weight(ht), 1), arm: keep(b.body.arm, [al, ah], t.arm(ht), sport === "nfl" ? 0.5 : 1) };
  };
  const bar = (label: string, does: string, value: number, [min, max]: readonly [number, number], was: number, show: string, step: number, on: (v: number) => void) => (
    <label className="cr-op-size">
      <span>
        <b>{label}</b>
        <small>{does}</small>
        <b>{show}</b>
      </span>
      <span className="cr-op-size-bar" style={{ "--was": `${((Math.max(min, Math.min(max, was)) - min) / Math.max(1, max - min)) * 100}%` } as CSSProperties}>
        <i aria-hidden />
        <input type="range" min={min} max={max} step={step} value={value} aria-valuetext={show} onChange={(e) => on(Number(e.target.value))} />
      </span>
    </label>
  );
  const say = TRADE[sport];
  return (
    <Step at="size" tall why="His size is the only thing that limits a rating." him={<Him table={t} build={b} who={who} colors={colors} turn={turn} stage={t.height[1]} plain />} foot={foot}>
      {bar("Height", say.ht, b.body.ht, t.height, from.ht, feet(b.body.ht), 1, (ht) => set(grow(ht)))}
      {bar("Weight", say.wt, b.body.wt, [wl, wh], from.wt, `${b.body.wt} lb`, 1, (wt) => set({ wt }))}
      {bar(sport === "nba" ? "Wingspan" : "Arms", say.arm, b.body.arm, [al, ah], from.arm, sport === "nba" ? feet(b.body.arm) : `${b.body.arm}"`, sport === "nba" ? 1 : 0.5, (arm) => set({ arm }))}
      <Limits table={t} from={from} build={b} />
    </Step>
  );
}

// ---------------------------------------------------------------- ratings: every one his own

const at = (v: number) => `${((v - BOTTOM) / (99 - BOTTOM)) * 100}%`;
interface RowProps {
  table: BuilderTable;
  engine: StepProps["engine"];
  build: Build;
  k: string;
  tint: string;
  left: number;
  onSet: (k: string, v: number) => void;
  /** He is on this one: it spells out what it does. */
  on: boolean;
  onActive: (k: string) => void;
}
const Row = memo(function Row({ table: t, engine, build: b, k, tint, left, onSet, on, onActive }: RowProps) {
  const v = b.ceil[k] ?? BOTTOM;
  const max = openMax(t, b.body, k);
  const name = t.attrName[k] ?? k;
  const gems = useMemo(() => gemsOf(t, engine, b, k), [t, engine, b, k]);
  const next = nextMark(marksOf(t, engine, b, k), v, max);
  const buys = nextBuy(t, b, k);
  /** A gem he tapped: which one it is. */
  const [gem, setGem] = useState<number | null>(null);
  /** His taps on plus and minus, so that the other one takes the last tap back exactly. */
  const taps = useRef<{ from: number; to: number }[]>([]);
  const tap = (up: boolean) => {
    haptic("light");
    setGem(null);
    const last = taps.current.at(-1);
    if (last && last.to === v && last.from < v !== up) {
      taps.current.pop();
      return onSet(k, last.from);
    }
    if (!on) onActive(k);
    const to = up ? tapUp(t, b, k) : tapDown(t, b, k);
    if (to === v) return;
    if (last?.to !== v) taps.current = [];
    taps.current.push({ from: v, to });
    onSet(k, to);
  };
  const also = next ? Object.entries(next.also)[0] : undefined;
  const does = doesFor(t, b, k);
  const price = buys.now > buys.usual ? "cheap" : buys.now < buys.usual ? "dear" : undefined;
  return (
    <li className="cr-op-row" data-on={on ? "1" : undefined} style={{ "--c": tint, "--v": at(v), "--max": at(max) } as CSSProperties}>
      <button type="button" className="cr-op-name" aria-expanded={on} aria-label={`${name} ${v}. ${on ? "Hide" : "Show"} what it does`} onClick={() => (haptic("light"), onActive(on ? "" : k))}>
        {name} <b>{v}</b>
        <span data-price={price}>{v >= max ? (max < 99 ? `Size limit ${max}` : "Maxed") : `+${buys.now} a point`}</span>
      </button>
      <div className="cr-op-slide">
        <button type="button" aria-label={`${name} down one`} disabled={v <= BOTTOM} onClick={() => tap(false)}>
          <Minus aria-hidden />
        </button>
        <span className="cr-op-track">
          <i aria-hidden />
          {gems?.tiers.map((x, i) => (x <= 99 ? (
            <button key={i} type="button" tabIndex={-1} className="cr-op-gem" aria-label={`${RARITIES[i]} ${gems.name} at ${x}`} onClick={() => (haptic("light"), setGem(gem === i ? null : i))} style={{ left: at(x) }}>
              <em className="cr-gem" data-tier={i + 1} data-off={v < x ? "1" : undefined} aria-hidden />
            </button>
          ) : null))}
          <input
            type="range"
            aria-label={`${name}: ${does}`}
            min={BOTTOM}
            max={99}
            value={v}
            onChange={(e) => {
              const to = Number(e.target.value);
              if (gems?.tiers.some((x) => v < x !== to < x)) haptic("light");
              if (gem !== null) setGem(null);
              if (!on) onActive(k);
              onSet(k, to);
            }}
          />
        </span>
        <button type="button" aria-label={`${name}: one point more`} disabled={v >= max || left < 1 || openSet(t, b, k, v + 1).ceil[k] === v} onClick={() => tap(true)}>
          <Plus aria-hidden />
        </button>
      </div>
      {gem !== null && gems ? (
        <p className="cr-op-next">
          <b>{gems.tiers[gem]! <= v ? "Yours:" : `At ${gems.tiers[gem]}:`}</b> {RARITIES[gem]} {gems.name}. {gems.note}
        </p>
      ) : on ? (
        <p className="cr-op-next">
          {does}.{" "}
          {next ? (
            <>
              <b>{next.at - v} more:</b> {next.label}
              {also && ` (and ${also[1]} ${low(t.attrName[also[0]] ?? also[0])})`}.
            </>
          ) : v >= max ? null : (
            "Nothing more to open here."
          )}{" "}
          {price === "cheap" ? "Cheap for him: it's in a big slice of his pie." : price === "dear" ? "Costs him extra: it's in a small slice of his pie." : null}
          {max < 99 && ` His size stops it at ${max}.`}
        </p>
      ) : null}
    </li>
  );
});

export function RatingsStep({ table: t, engine, build: b, who, colors, onBuild, foot, said }: StepProps & { foot: ReactNode; /** What the last change did, from played games. */ said?: ReactNode }) {
  const groups = useMemo(() => [...t.pies.skill.map((s, i) => ({ k: s.k, name: s.name, attrs: s.attrs.filter((k) => !isIdle(t, k)), tint: color(i) })), { k: "legs", name: "Body", attrs: t.pies.body.flatMap((s) => s.attrs), tint: "var(--primary)" }], [t]);
  /** One group is open at a time; the others show their numbers on one line. (Dec 28, 2026: the page was seven screens long.) */
  const [open, setOpen] = useState(groups[0]!.k);
  /** The rating he is on: only that one spells out what it does. */
  const [active, setActive] = useState("");
  const left = pointsLeft(t, b);
  const now = useRef(b);
  now.current = b;
  // (One function for every row, so moving one doesn't draw the others again.)
  const set = useRef((k: string, v: number) => {
    const next = openSet(t, now.current, k, v);
    if (next.ceil[k] !== now.current.ceil[k]) onBuildRef.current(next);
  }).current;
  const onBuildRef = useRef(onBuild);
  onBuildRef.current = onBuild;
  return (
    <Step
      at="ratings"
      why={left > 0 ? "Spend every point. All of them spent makes him a 95, so where they go decides what kind of 95." : "Every point is spent: he grows into a 95. Take points back and move them until he's the player you want."}
      him={<Him table={t} build={b} who={who} colors={colors} />}
      foot={foot}
      wide={
        <>
          <p className="cr-op-left">
            <b>{left}</b> {left === 1 ? "point" : "points"} left
            {left > 0 && canSpend(t, b) && (
              <button type="button" onClick={() => (haptic("medium"), onBuild(openFinish(t, fillRest(t, b))))}>
                Spend for me
              </button>
            )}
          </p>
          {said}
        </>
      }
    >
      <ul className="cr-op-rows">
        {groups.map((g) => (
          <Fragment key={g.k}>
            <li className="cr-op-group" data-group={g.k} style={{ "--c": g.tint } as CSSProperties}>
              <button type="button" aria-expanded={open === g.k} onClick={() => (haptic("light"), setActive(""), setOpen(open === g.k ? "" : g.k))}>
                <b>{g.name}</b>
                {open !== g.k && (
                  <span>
                    {g.attrs.map((k) => (
                      <i key={k} data-hi={(b.ceil[k] ?? BOTTOM) >= 88 ? "1" : undefined} data-lo={(b.ceil[k] ?? BOTTOM) <= 62 ? "1" : undefined}>
                        {SHORT[t.attrName[k] ?? k] ?? t.attrName[k] ?? k} <em>{b.ceil[k] ?? BOTTOM}</em>
                      </i>
                    ))}
                  </span>
                )}
                <ChevronDown aria-hidden />
              </button>
            </li>
            {open === g.k && g.attrs.map((k) => <Row key={k} table={t} engine={engine} build={b} k={k} tint={g.tint} left={left} onSet={set} on={active === k} onActive={setActive} />)}
          </Fragment>
        ))}
      </ul>
    </Step>
  );
}

// ---------------------------------------------------------------- the two pies: what is cheap for him

export function PieStep({ table: t, engine, build: b, onBuild, kind, half, onHalf, foot }: StepProps & { kind: "skill" | "body"; /** His cut while some of the 100 is free: kept beside the build, never on it. */ half: Record<string, number> | null; onHalf: (cut: Record<string, number> | null) => void; foot: ReactNode }) {
  const whole = b.pie!;
  const pie = half ? { ...whole, [kind]: half } : whole;
  const free = freeOf(pie[kind]);
  const list = t.pies[kind];
  const by = ranked(t, pie, kind);
  // In the order they had when he came in: a row that moves away under the thumb gets the next press wrong.
  const order = useRef(by.map((x) => x.slice.k)).current;
  const rows = order.map((k) => by.find((x) => x.slice.k === k)!);
  const points = useMemo(() => (kind === "skill" ? maxPoints(t, { pos: b.pos, pie }, engine.badges) : {}), [t, b.pos, whole, half, engine.badges, kind]);
  const sets = t.pies.sets[kind];
  const at = sets.findIndex((c) => c.every((v, i) => pie[kind][list[i]!.k] === v));
  const cut = (next: typeof pie) => (haptic("light"), onHalf(null), onBuild(openPie(t, b, next)));
  /** One slice up or down. His ratings are priced again only once all 100 is placed. */
  const step = (next: Record<string, number> | null) => {
    if (!next) return;
    if (freeOf(next) > 0) return (haptic("light"), onHalf(next));
    if (list.every((s) => next[s.k] === whole[kind][s.k])) return (haptic("light"), onHalf(null));
    cut({ ...whole, [kind]: next });
  };
  return (
    <div className="cr-mk" data-step="open" data-at="pie" data-tall="1">
      <div className="cr-mk-stand cr-op-pie">
        <PieChart slices={list} cut={pie[kind]} lead={by.slice(0, 2).map((x) => x.slice.k)} label={kind === "skill" ? "His skill pie" : "His physical pie"} />
      </div>
      <div className="cr-mk-side">
        <p className="cr-op-why">{kind === "skill" ? "A bigger slice makes those ratings cost less and lets him use more badges there." : "A bigger slice makes that part of his body cost less to raise."}</p>
        <p className="cr-op-free" data-free={free > 0 ? "1" : undefined} aria-live="polite">
          {free > 0 ? (
            <>
              <b>{free}%</b> left to use
            </>
          ) : (
            <>All 100% used. Lower something first to raise another.</>
          )}
        </p>
        <div className="cr-mk-scroll">
          <ul className="cr-op-slices">
            {rows.map(({ slice: s, pct }, n) => {
              const off = Math.round((sliceFactor(pct, list.length) - 1) * 100);
              const [up, down] = [nudge(t, pie[kind], kind, s.k, 1), nudge(t, pie[kind], kind, s.k, -1)];
              return (
                <li key={s.k} style={{ "--c": color(list.indexOf(s)) } as CSSProperties}>
                  <button type="button" aria-label={`Less ${low(s.name)}`} disabled={!down} onClick={() => step(down)}>
                    <Minus aria-hidden />
                  </button>
                  <span>
                    <b>{s.name}</b>
                    <b>{pct}%</b>
                    {kind === "skill" && <small className="cr-op-says">{sliceSays(s)}</small>}
                    <small>
                      {kind === "skill" ? `${points[s.k] ?? 0} badge points` : s.attrs.map((k, i) => (i ? low(doesWhat(t, k)) : doesWhat(t, k))).join(", ")}
                    </small>
                    <small data-cheap={off < 0 ? "1" : undefined}>{off === 0 ? "Usual rating price" : off <= -15 ? "Ratings cost much less" : off < 0 ? "Ratings cost less" : off < 25 ? "Ratings cost more" : "Ratings cost a lot more"}</small>
                  </span>
                  <button type="button" aria-label={free > 0 ? `More ${low(s.name)}` : `More ${low(s.name)}. Lower something first`} disabled={!up} onClick={() => step(up)}>
                    <Plus aria-hidden />
                  </button>
                </li>
              );
            })}
          </ul>
          <p className="cr-op-or">Or tap a ready-made one</p>
          <div className="cr-op-cuts" role="radiogroup" aria-label="Ready-made cuts" data-no-swipe-back>
            {sets.map((c, i) => {
              const next = kind === "skill" ? pieOf(t, c, list.map(() => 0)).skill : pieOf(t, t.pies.skill.map(() => 0), c).body;
              return (
                <button key={i} type="button" role="radio" aria-checked={i === at} aria-label={list.map((s, k) => `${s.name} ${c[k]}`).join(", ")} onClick={() => cut({ ...pie, [kind]: next })}>
                  <PieChart slices={list} cut={next} label={`Cut ${i + 1}`} />
                </button>
              );
            })}
          </div>
        </div>
      </div>
      <div className="cr-mk-foot">{foot}</div>
    </div>
  );
}

/** What the last change did, in things he'd notice, counted in played games. */
export function Did({ table: t, was, now, k }: { table: BuilderTable; was: Build; now: Build; /** The rating that moved. */ k: string }) {
  const rows = changes(t, was, now).slice(0, 2);
  const [a, b] = [was.ceil[k] ?? 0, now.ceil[k] ?? 0];
  if (a === b || !measured(t)) return null;
  return (
    <div className="cr-op-did" aria-live="polite">
      {rows.length ? rows.map((r) => <Shift key={r.label} change={r} />) : <p>Too small to notice in a game.</p>}
      <small>
        {t.attrName[k]} {a} to {b}
      </small>
    </div>
  );
}
const Shift = ({ change: c }: { change: Change }) => (
  <p>
    <span>{c.label}</span>
    <span>{c.from}</span>
    <b data-good={c.good ? "1" : undefined}>{c.to}</b>
  </p>
);

// ---------------------------------------------------------------- compare: beside who he could have been

/** A name with a word too wide for the big letters. */
const long = (name: string) => (name.split(/[\s-]/).some((w) => w.length > 10) || name.length > 30 ? "1" : undefined);
export interface Other {
  name: string;
  build: Build;
}
export function CompareStep({ table: t, build: b, who, colors, others, foot }: StepProps & { /** Who to stand him next to: the build he started from, somebody even. */ others: Other[]; foot: ReactNode }) {
  const [at, setAt] = useState(0);
  const o = others[at]!;
  const all = useMemo(() => changes(t, o.build, b), [t, o.build, b]);
  // The biggest both ways, what he does better first: what he gives up is half the choice.
  const shown = useMemo(() => {
    const [up, down] = [all.filter((c) => c.good), all.filter((c) => !c.good)];
    // (Four rows, two of each; what one side doesn't fill the other does.)
    const n = Math.max(2, 4 - down.length);
    return [...up.slice(0, n), ...down.slice(0, 4 - Math.min(n, up.length))];
  }, [all]);
  const card = (label: string, x: Build, me: boolean) => (
    <div className="cr-op-card" data-me={me ? "1" : undefined}>
      <small>{label}</small>
      <p>
        <b>{openShown(t, x)}</b>
        <PieChart slices={t.pies.skill} cut={pieShown(t, x).skill} label="His skills" />
      </p>
      <Figure player={{ ...who, body: x.body }} colors={colors} className="cr-op-card-man" />
      <h3 data-long={long(openName(t, x).name)}>{openName(t, x).name}</h3>
    </div>
  );
  // Not measured at his position yet: his ratings side by side, and no numbers from games.
  const plain = useMemo(() => {
    if (measured(t)) return [];
    const l = Object.keys(b.ceil).filter((k) => t.attrName[k] && !isIdle(t, k)).map((k) => ({ k, from: o.build.ceil[k] ?? BOTTOM, to: b.ceil[k] ?? BOTTOM })).filter((x) => x.from !== x.to).sort((x, y) => Math.abs(y.to - y.from) - Math.abs(x.to - x.from));
    return [...l.filter((x) => x.to > x.from).slice(0, 2), ...l.filter((x) => x.to < x.from).slice(0, 2)];
  }, [t, o.build, b]);
  return (
    <div className="cr-mk" data-step="open" data-at="compare" data-tall="1">
      <div className="cr-mk-stand cr-op-pair">
        {card(o.name, o.build, false)}
        {card("Your player", b, true)}
      </div>
      <div className="cr-mk-side">
        <p className="cr-op-why">{at === others.length - 1 ? "The other one has the same points, spread over everything. " : ""}{measured(t) ? "What that changes in games:" : "Where yours differs most:"}</p>
        {others.length > 1 && (
          <div className="cr-op-ticks" data-n="2" role="radiogroup" aria-label="Compare him with">
            {others.map((x, i) => (
              <button key={x.name} type="button" role="radio" aria-checked={i === at} onClick={() => (haptic("light"), setAt(i))}>
                {x.name}
              </button>
            ))}
          </div>
        )}
        <div className="cr-mk-scroll">
          {shown.length ? (
            shown.map((c) => (
              <div key={c.label} className="cr-op-diff">
                <Shift change={c} />
              </div>
            ))
          ) : (
            !plain.length && <p className="cr-op-why">You'd hardly tell them apart in a game. Go back and make him different.</p>
          )}
          {plain.map((x) => (
            <div key={x.k} className="cr-op-diff">
              <Shift change={{ label: t.attrName[x.k]!, from: String(x.from), to: String(x.to), good: x.to > x.from, size: 1 }} />
            </div>
          ))}
        </div>
      </div>
      <div className="cr-mk-foot">{foot}</div>
    </div>
  );
}

// ---------------------------------------------------------------- moves: what his ratings opened

export function MovesStep({ table: t, engine, build: b, who, colors, picked, onPick, foot }: StepProps & { picked: Record<string, string>; onPick: (slot: string, id: string) => void; foot: ReactNode }) {
  const slots = useMemo(() => moveSlots(t, engine, b, t.start(b, 17)), [t, engine, b]);
  return (
    <Step at="moves" why="Pick the ones he uses. Until one opens, he does the best he can already." him={<Him table={t} build={b} who={who} colors={colors} />} foot={foot}>
      {slots.map((s, i) => {
        const pick = s.moves.find((m) => m.a.id === (picked[s.slot] ?? s.moves[0]!.a.id));
        const until = pick?.later && s.moves.find((m) => m.open && !m.later);
        return (
        <section key={s.slot} className="cr-op-moves" data-looks={s.looks && !slots[i - 1]?.looks ? "1" : undefined}>
          <h3>
            {s.name} {s.looks ? <small>Only looks, changes nothing</small> : pick?.later && <small>{until ? `Until then: ${until.a.name}` : "None until then"}</small>}
          </h3>
          {moveSays(s.slot, pick?.a.id) && <p>{moveSays(s.slot, pick?.a.id)}</p>}
          <div role="radiogroup" aria-label={s.name} data-no-swipe-back>
            {s.moves.map((m) => {
              const [k, v] = Object.entries(m.short)[0] ?? [];
              const on = m.a.id === (picked[s.slot] ?? s.moves[0]!.a.id);
              return (
                <button key={m.a.id} type="button" role="radio" aria-checked={on} disabled={!m.open} onClick={() => (haptic("light"), onPick(s.slot, m.a.id))}>
                  {m.a.name}
                  {k ? (
                    <small>
                      {v! - (b.ceil[k] ?? 0)} more {low(t.attrName[k] ?? k)}
                    </small>
                  ) : m.later ? (
                    <small>
                      Opens at {m.later.at} {low(t.attrName[m.later.k] ?? m.later.k)}. His starts at {m.later.from}
                    </small>
                  ) : (
                    !s.looks && <small>From day one</small>
                  )}
                </button>
              );
            })}
          </div>
        </section>
        );
      })}
    </Step>
  );
}

// ---------------------------------------------------------------- takeovers: two, any his ratings open

export function TakeoverStep({ table: t, build: b, who, colors, picked, onPick, today, foot }: StepProps & { picked: string[]; onPick: (ids: string[]) => void; /** Somebody already playing: his ratings today. */ today?: Ratings; foot: ReactNode }) {
  const all = useMemo(() => takeoversFor(t, b, !today), [t, b, today]);
  /** Left off the list because he could never use it: shown locked, with why. */
  const never = useMemo(() => (today ? [] : takeovers(t, b.ceil).filter((x) => neverFor(x.ability.id, b.ceil))), [t, b, today]);
  const first = useMemo(() => takeovers(t, today ?? t.start(b, 17)), [t, b, today]);
  const two = twoOf(all, picked, true);
  /** Which of the two a tap changes. */
  const [slot, setSlot] = useState(0);
  const now = two[slot];
  // He has it from his first game, weaker: at Bronze at least.
  const grown = Math.max(1, now?.tier ?? 0);
  const young = Math.min(grown, Math.max(1, first.find((x) => x.ability.id === now?.ability.id)?.tier ?? 0));
  const early = now && young < grown ? t.effects(now.ability.id, young) : undefined;
  const take = (id: string) => {
    haptic("light");
    const ids = two.map((x) => x.ability.id);
    const other = ids[1 - slot];
    if (id === other) return setSlot(1 - slot);
    ids[slot] = id;
    onPick(ids);
  };
  const i = (x: Open) => t.pies.skill.indexOf(x.slice);
  return (
    <Step
      at="take"
      why="A takeover makes him better for a while. Good plays fill it, a tap turns it on."
      him={
        <Him table={t} build={b} who={who} colors={colors} today={today}>
          {now && (
            <span className="cr-mk-glow" style={{ "--c": color(i(now)) } as CSSProperties} aria-hidden>
              <Emblem icon={now.ability.icon} i={i(now)} solid />
            </span>
          )}
        </Him>
      }
      foot={foot}
      wide={
        <div className="cr-op-two" role="tablist" aria-label="His two takeovers">
          {[0, 1].map((n) => {
            const x = two[n];
            return (
              <button key={n} type="button" role="tab" aria-selected={slot === n} disabled={!x} onClick={() => (haptic("light"), setSlot(n))} style={{ "--c": x ? color(i(x)) : "var(--muted-foreground)" } as CSSProperties}>
                {x && <Emblem icon={x.ability.icon} i={i(x)} solid />}
                <span>
                  <small>{n ? "Second" : "First"}</small>
                  {x ? x.ability.name : "None yet"}
                </span>
              </button>
            );
          })}
        </div>
      }
    >
      {now && (
        <ul className="cr-mk-fx" style={{ "--c": color(i(now)) } as CSSProperties}>
          {early && (
            <li>
              <small>
                {RARITIES[young - 1]} {today ? "now" : "from day one"}, {RARITIES[grown - 1]} grown up
              </small>
            </li>
          )}
          {t.effects(now.ability.id, grown).map((x, _, list) => {
            // What it does on day one, and what growing adds to it: one line for each thing it does.
            const more = list.find((y) => y.label === `${x.label}, more`);
            if (x.label.endsWith(", more") && list.some((y) => `${y.label}, more` === x.label)) return null;
            const was = early?.find((y) => y.label === x.label);
            const adds = x.label.endsWith(", more");
            return (
              <li key={x.label}>
                {x.label.replace(/, more$/, "")}{" "}
                <b>
                  {was && was.v !== x.v && <i>{was.v} to </i>}
                  {early && !was && <i>later, {adds ? "another " : ""}</i>}
                  {!early && adds && <i>another </i>}
                  {x.v}
                  {more && (
                    <i>
                      , {early && !early.some((y) => y.label === more.label) ? "later another" : "and another"} {more.v}
                    </i>
                  )}
                </b>
              </li>
            );
          })}
          <li>
            Stays on <b>{t.lasts(grown)}</b>
          </li>
          {arcadeOn() && suitsOf(now.ability.id) && <li>{suitsOf(now.ability.id)}</li>}
        </ul>
      )}
      <div className="cr-mk-list" role="radiogroup" aria-label="Takeovers">
        {all.map((x) => (
          <button key={x.ability.id} type="button" role="radio" aria-checked={x === now} disabled={!x.tier} onClick={() => take(x.ability.id)} style={{ "--c": color(i(x)) } as CSSProperties}>
            <Emblem icon={x.ability.icon} i={i(x)} solid={x === now} />
            <span>
              <b>{x.ability.name}</b>
              <small>{x.tier ? armLine(x.ability) : `${x.short} more ${x.short === 1 ? "point" : "points"} across ${low(x.slice.name)}`}</small>
            </span>
            {x === now ? <Check aria-hidden /> : x.tier ? <span className="cr-op-tier"><em className="cr-gem" data-tier={x.tier} aria-hidden />{RARITIES[x.tier - 1]}</span> : <Lock aria-hidden />}
          </button>
        ))}
        {never.map((x) => (
          <button key={x.ability.id} type="button" role="radio" aria-checked={false} disabled style={{ "--c": color(i(x)) } as CSSProperties}>
            <Emblem icon={x.ability.icon} i={i(x)} />
            <span>
              <b>{x.ability.name}</b>
              <small>{neverFor(x.ability.id, b.ceil)}</small>
            </span>
            <Lock aria-hidden />
          </button>
        ))}
      </div>
    </Step>
  );
}

// ---------------------------------------------------------------- finished

export function DoneStep({ table: t, engine, sport, build: b, who, colors, picked, foot }: StepProps & { picked: string[]; foot: ReactNode }) {
  const two = twoOf(takeoversFor(t, b), picked, true);
  // What he became, not only what he set out to be: his pies made things cheap, his points decided.
  const became = useMemo(() => pieShown(t, b), [t, b]);
  const [main, second] = skillsOf(t, b.ceil, b.pie);
  const { name, rare, note } = openName(t, b);
  /** The best badges his ratings and size allow: what he is built for, not what he has yet. */
  const badges = useMemo(
    () =>
      engine.badges
        .filter((d) => d.kind === "skill" && (!d.positions || d.positions.includes(b.pos)) && !forIdle(t, d.tiers[0]!.need))
        .map((d) => ({ d, tier: d.tiers.filter((x) => Object.entries(x.need).every(([k, v]) => (b.ceil[k] ?? 0) >= v)).length }))
        .filter((x) => x.tier)
        .sort((x, y) => y.tier - x.tier)
        .slice(0, 6),
    [engine.badges, t, b],
  );
  const s = Object.keys(b.ceil).filter((k) => t.pies.skill.some((x) => x.attrs.includes(k)) && t.attrName[k] && !isIdle(t, k)).sort((x, y) => b.ceil[y]! - b.ceil[x]!);
  // The best of his main skill first: that is who he is.
  // Only what is really good: 75 and up.
  const good = s.filter((k) => b.ceil[k]! >= 75);
  const lead = good.find((k) => main!.slice.attrs.includes(k));
  const great = (lead ? [lead, ...good.filter((k) => k !== lead)] : good).slice(0, 3);
  const say = (l: string[]) => l.length < 2 ? low(t.attrName[l[0]!]!) : `${l.slice(0, -1).map((k) => low(t.attrName[k]!)).join(", ")} and ${low(t.attrName[l.at(-1)!]!)}`;
  return (
    <div className="cr-mk" data-step="open" data-at="done" data-tall="1">
      <div className="cr-mk-stand">
        <Figure player={who} colors={colors} className="cr-mk-man" />
        <div className="cr-mk-who">
          <p>
            <b>{openShown(t, b)}</b>
          </p>
          <small>
            Starts at {openYoung(t, b, t.start(b, 17))}, grows into {openShown(t, b)}
          </small>
          <h2 data-long={long(name)}>
            {name.split(" ").map((w, i) => (
              <Fragment key={i}>
                {i > 0 && " "}
                {/* ("Line-of-Scrimmage" in one piece ran into his picture.) */}
                <span style={w.length > 12 ? { whiteSpace: "normal" } : undefined}>{w}</span>
              </Fragment>
            ))}
          </h2>
          <small>
            {feet(b.body.ht)}, {b.body.wt} lb{sport === "nba" ? `, ${feet(b.body.arm)} wingspan` : `, ${b.body.arm}" arms`}
          </small>
          {rare && <em className="cr-mk-rare">Rare build</em>}
        </div>
      </div>
      <div className="cr-mk-side">
        <div className="cr-mk-scroll">
          {/* (Under him it ran over the pies once the buttons below took their room: it heads the list instead.) */}
          <p className="cr-mk-note">{note}</p>
          <div className="cr-op-pies">
            <PieChart slices={t.pies.skill} cut={became.skill} label="His skills" />
            <p>
              <small>Main skill</small> <b>{main!.slice.name}</b> <small>Second skill</small> <b>{second!.slice.name}</b>
            </p>
            <PieChart slices={t.pies.body} cut={became.body} label="His body" />
          </div>
          <p className="cr-mk-sides">
            {/* (The line above already says what he is best at: a second list of it, from his skills alone, said otherwise.) */}
            {note.startsWith("Best at") ? (
              <>
                <b>Gives up</b> {say(s.slice(-2))}.
              </>
            ) : great.length ? (
              <>
                <b>Great at</b> {say(great)}. <b>Gives up</b> {say(s.slice(-2))}.
              </>
            ) : (
              "Not great at anything yet. Go back and use his points."
            )}
          </p>
          <div className="cr-op-two">
            {two.map((x, n) => (
              <span key={x.ability.id} style={{ "--c": color(t.pies.skill.indexOf(x.slice)) } as CSSProperties}>
                <Emblem icon={x.ability.icon} i={t.pies.skill.indexOf(x.slice)} solid />
                <span>
                  <small>{n ? "Second takeover" : "First takeover"}</small>
                  {x.ability.name}
                </span>
              </span>
            ))}
          </div>
          <ul className="cr-op-badges" aria-label="Badges he can reach">
            {badges.map(({ d, tier }) => (
              <li key={d.id}>
                <i className="cr-gem" data-tier={tier} aria-hidden />
                {d.name}
              </li>
            ))}
          </ul>
        </div>
      </div>
      <div className="cr-mk-foot">{foot}</div>
    </div>
  );
}
