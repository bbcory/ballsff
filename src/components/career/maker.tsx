/**
 * Career — making him: pick a style (a finished player already), or change one with bars that push each other down. He stands there the whole
 * time and changes as he's changed. The rules are lib/career/build.ts; the drawings it follows are in docs/career/builder-plan.md.
 */
import { Fragment, useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { Check, Info, Lock, Minus, Plus, Undo2 } from "lucide-react";
import { armLine } from "@/lib/rebuild/play/takes";
import { RARITIES, type Build, type BuilderTable, type CareerPlayer, type CareerSport, type EngineKit, type Pie, type Tier } from "@/lib/career/contract";
import { movesOf, push, rebuild, sides, sliceNow, wordFor, type Style } from "@/lib/career/build";
import { attrsOf, bestOverall, floorOf, left as pointsLeft, maxOf, setCeil } from "@/lib/career/math";
import { abilitiesOf, choicesOf, ranked, sliceOf, topTier, type Held, type PieKind } from "@/lib/career/pie";
import { Sheet } from "@/components/rebuild/app/sheet";
import { haptic } from "@/lib/haptics";
import { BodySliders } from "./builder";
import { Figure } from "./figure";
import { PieChart } from "./pie";
import { Emblem } from "./takeover";

const color = (i: number) => `var(--pie-${i + 1})`;
type Made = Build & { pie: Pie };
type Look = Pick<CareerPlayer, "id" | "last" | "num" | "body" | "look" | "gear" | "sport">;
const low = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);
const list = (l: string[]) => (l.length > 1 ? `${l.slice(0, -1).join(", ")} and ${l.at(-1)}` : (l[0] ?? ""));

/** What he's great at and what he gives up, in one line each. */
function Sides({ table: t, build: b }: { table: BuilderTable; build: Build }) {
  const s = useMemo(() => sides(t, b), [t, b]);
  /** Ratings by name, or the whole slice's when they all sit in one. */
  const say = (ks: string[]) => {
    const of = new Set(ks.map((k) => sliceOf(t, k)?.slice.name));
    return ks.length > 1 && of.size === 1 ? low([...of][0]!).replace(/^after the catch$/, "yards after the catch") : list(ks.map((k) => low(t.attrName[k] ?? k)));
  };
  return (
    <p className="cr-mk-sides">
      <b>Great at</b> {say(s.great)}. <b>Gives up</b> {say(s.less)}.
    </p>
  );
}

/** Him, his number and his name, on every step. */
export function Stand({ table: t, build: b, who, colors, turn, best, children }: { table: BuilderTable; build: Build; who: Look; colors: { c: string; c2: string; word: string }; turn: number; best: number; children?: ReactNode }) {
  const ovr = t.overall(b.ceil);
  return (
    <div className="cr-mk-stand">
      <Figure player={who} colors={colors} turn={turn} className="cr-mk-man" />
      <div className="cr-mk-who">
        <p aria-label={`${ovr} overall when he's grown. The best this build can be is ${best}.`}>
          <b>{ovr}</b>
          <span> / {best}</span>
        </p>
        <h2>
          {t.archetype(b).name.split(" ").map((w, i) => (
            <Fragment key={i}>
              {i > 0 && " "}
              <span>{w}</span>
            </Fragment>
          ))}
        </h2>
      </div>
      {children}
    </div>
  );
}

// ---------------------------------------------------------------- 1. a style

export function StylePicker({ table: t, styles, at, who, colors, onPick, onPlay, onChange }: { table: BuilderTable; styles: Style[]; at: number; who: Look; colors: { c: string; c2: string; word: string }; onPick: (i: number) => void; onPlay: () => void; onChange: () => void }) {
  const s = styles[at]!;
  return (
    <div className="cr-mk" data-step="style">
      <Stand table={t} build={s.build} who={who} colors={colors} turn={at} best={s.best} />
      <div className="cr-mk-side">
        <Sides table={t} build={s.build} />
        <div className="cr-mk-styles" role="radiogroup" aria-label="Style" data-no-swipe-back>
          {styles.map((x, i) => {
            const lead = ranked(t, x.build.pie!, "skill").slice(0, 2).map((r) => r.slice.k);
            return (
              <button key={x.name} type="button" role="radio" aria-checked={i === at} onClick={() => (haptic("light"), onPick(i))} style={{ "--c": color(t.pies.skill.findIndex((k) => k.k === lead[0])) } as CSSProperties}>
                <PieChart slices={t.pies.skill} cut={x.build.pie!.skill} lead={lead} label={x.name} />
                <b>{x.name}</b>
                <span>{x.note}</span>
              </button>
            );
          })}
        </div>
      </div>
      <div className="cr-mk-foot">
        <button type="button" onClick={onPlay} className="rx-cta">
          Play as this player
        </button>
        <button type="button" onClick={onChange} className="rx-alt">
          Change the build first
        </button>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- 2. the build

/** The slices as bars. One goes up, another comes down, and the piece it lost shows for a moment. */
function Bars({ table: t, build: b, kind, onPush }: { table: BuilderTable; build: Made; kind: PieKind; onPush: (k: string, by: 1 | -1) => void }) {
  const slices = t.pies[kind];
  const was = useRef(b.pie[kind]);
  const [lost, setLost] = useState<Record<string, number>>({});
  useEffect(() => {
    const gone = Object.fromEntries(slices.map((s) => [s.k, (was.current[s.k] ?? 0) - (b.pie[kind][s.k] ?? 0)]).filter(([, v]) => (v as number) > 0));
    was.current = b.pie[kind];
    setLost(gone);
    const id = window.setTimeout(() => setLost({}), 1600);
    return () => window.clearTimeout(id);
  }, [b.pie, kind, slices]);
  const most = slices.length >= 5 ? 50 : 60;
  return (
    <ul className="cr-mk-bars">
      {slices.map((s, i) => {
        const pct = b.pie[kind][s.k] ?? 0;
        const v = sliceNow(s, b);
        const up = push(t, b.pie, kind, s.k, 1);
        const down = push(t, b.pie, kind, s.k, -1);
        return (
          <li key={s.k} style={{ "--c": color(i), "--v": `${(pct / most) * 100}%`, "--gone": `${((lost[s.k] ?? 0) / most) * 100}%` } as CSSProperties}>
            <button type="button" aria-label={`Less ${s.name.toLowerCase()}`} disabled={!down} onClick={() => onPush(s.k, -1)}>
              <Minus aria-hidden />
            </button>
            <span className="cr-mk-bar" role="img" aria-label={`${s.name}, ${wordFor(v).toLowerCase()}, ${v}`}>
              <span>
                {s.name}
                <small>{wordFor(v)}</small>
                <b>{v}</b>
              </span>
              <i aria-hidden />
              {lost[s.k] ? <em key={pct} aria-hidden /> : null}
            </span>
            <button type="button" aria-label={`More ${s.name.toLowerCase()}`} disabled={!up} onClick={() => onPush(s.k, 1)}>
              <Plus aria-hidden />
            </button>
          </li>
        );
      })}
    </ul>
  );
}

/** Single ratings, small enough that four fit sideways. */
function FineTune({ table: t, build: b, onChange }: { table: BuilderTable; build: Build; onChange: (b: Build) => void }) {
  const [g, setG] = useState(t.groups[0]!.k);
  const [help, setHelp] = useState<string | null>(null);
  const group = t.groups.find((x) => x.k === g) ?? t.groups[0]!;
  const left = Math.max(0, Math.round(pointsLeft(t, b)));
  const set = (k: string, v: number) => {
    const next = setCeil(t, b, k, v);
    if (next.ceil[k] === b.ceil[k]) return;
    haptic("light");
    onChange(next);
  };
  const lifts = help ? t.links.filter((l) => l.a === help).map((l) => low(t.attrName[l.b] ?? l.b)) : [];
  const flat = help ? t.overall(Object.fromEntries(attrsOf(t).map((k) => [k, k === help ? 95 : 70]))) === t.overall(Object.fromEntries(attrsOf(t).map((k) => [k, k === help ? 45 : 70]))) : false;
  return (
    <>
      <div className="cr-mk-groups" role="group" aria-label="Ratings" data-no-swipe-back>
        <span data-none={left ? undefined : "1"}>
          <b>{left}</b> to spend
        </span>
        {t.groups.map((x) => (
          <button key={x.k} type="button" aria-pressed={g === x.k} onClick={() => (haptic("light"), setG(x.k))}>
            {x.name}
          </button>
        ))}
      </div>
      <ul className="cr-mk-fine">
        {group.attrs.map((k) => {
          const v = b.ceil[k] ?? 0;
          const max = maxOf(t, b.body, k, b.pie);
          const lo = floorOf(t, b.body, b.ceil, k, b.pie);
          const at = sliceOf(t, k);
          const more = v < max && setCeil(t, b, k, v + 1).ceil[k]! > v;
          return (
            <li key={k} style={{ "--c": at ? color(t.pies[at.kind].indexOf(at.slice)) : "var(--foreground)", "--v": `${((v - 25) / 74) * 100}%`, "--lim": `${((max - 25) / 74) * 100}%` } as CSSProperties}>
              <button type="button" className="cr-mk-name" onClick={() => setHelp(k)} aria-label={`About ${t.attrName[k]}`}>
                <span>
                  {t.attrName[k]} <Info aria-hidden />
                </span>
                <i aria-hidden />
                <small>{v >= max ? "As high as this build goes" : `Up to ${max}`}</small>
              </button>
              <button type="button" aria-label={`${t.attrName[k]} down one`} disabled={v <= lo} onClick={() => set(k, v - 1)}>
                <Minus aria-hidden />
              </button>
              <b aria-live="polite">{v}</b>
              <button type="button" aria-label={`${t.attrName[k]} up one`} disabled={!more} onClick={() => set(k, v + 1)}>
                <Plus aria-hidden />
              </button>
            </li>
          );
        })}
      </ul>
      {left < 1 && <p className="cr-mk-grow">Every point is placed. Take some off one rating to put them in another.</p>}
      {help && (
        <Sheet title={t.attrName[help] ?? help} onClose={() => setHelp(null)}>
          <p className="text-[15px] leading-snug">{t.attrNote[help]}</p>
          <p className="mt-3 text-[15px] leading-snug text-muted-foreground">
            This build can take it to {maxOf(t, b.body, help, b.pie)}.{lifts.length ? ` Raising it lifts ${list(lifts)} too, for nothing.` : ""}
            {flat ? " It doesn't count toward overall, but he feels it in every game." : ""}
          </p>
        </Sheet>
      )}
    </>
  );
}

/** One takeover, what each rarity makes of it, and the others he could have. */
function TakeoverTab({ table: t, build: b, onPie }: { table: BuilderTable; build: Made; onPie: (p: Pie) => void }) {
  const has = abilitiesOf(t, b.pie);
  const choices = choicesOf(t, b.pie);
  const [look, setLook] = useState<Tier>(1);
  const top = topTier(has.main);
  const at = Math.min(5, look) as Tier;
  const i = t.pies.skill.indexOf(has.main.slice);
  const [now, first] = [t.effects(has.main.ability.id, at), t.effects(has.main.ability.id, 1)];
  const was = (label: string) => first.find((x) => x.label === label)?.v;
  const row = (h: Held, on: boolean, solid: boolean, pick: () => void) => (
    <button key={h.ability.id} type="button" role="radio" aria-checked={on} onClick={() => (haptic("light"), pick())} style={{ "--c": color(t.pies.skill.indexOf(h.slice)) } as CSSProperties}>
      <Emblem icon={h.ability.icon} i={t.pies.skill.indexOf(h.slice)} solid={solid} />
      <span>
        <b>{h.ability.name}</b>
        <small>{armLine(h.ability)}</small>
      </span>
      {on && <Check aria-hidden />}
    </button>
  );
  return (
    <div className="cr-mk-take" style={{ "--c": color(i) } as CSSProperties}>
      <h3>{has.main.ability.name}</h3>
      <p>
        {armLine(has.main.ability)} Fill it: {list(t.fills(has.main.slice.k).slice(0, 2).map(low))}.
      </p>
      <div className="cr-mk-rare" role="radiogroup" aria-label="Rarity">
        {RARITIES.map((r, n) => (
          <button key={r} type="button" role="radio" aria-checked={at === n + 1} data-off={n + 1 > top ? "1" : undefined} onClick={() => (haptic("light"), setLook((n + 1) as Tier))}>
            <i className="cr-gem" data-tier={n + 1} aria-hidden />
            {r}
            {n + 1 > top && <Lock aria-label="Not with this build" />}
          </button>
        ))}
      </div>
      <ul className="cr-mk-fx">
        {now.map((x) => (
          <li key={x.label}>
            {x.label} <b>{x.v}</b>
            {at > 1 && was(x.label) !== x.v && <small>{was(x.label) ? `was ${was(x.label)}` : "new"}</small>}
          </li>
        ))}
        <li>
          Stays on <b>{t.lasts(at)}</b>
          {at > 1 && t.lasts(at) !== t.lasts(1) && <small>was {t.lasts(1)}</small>}
        </li>
      </ul>
      <p className="cr-mk-grow">{at > top ? `Needs more ${has.main.slice.name.toLowerCase()} in the build. This one grows to ${RARITIES[top - 1]}.` : `Starts at Bronze. His ${has.main.slice.name.toLowerCase()} ratings grow it, up to ${RARITIES[top - 1]}.`}</p>
      <div className="cr-mk-list" role="radiogroup" aria-label="Takeover">
        {choices.main.map((h) => row(h, h.ability.id === has.main.ability.id, true, () => (setLook(1), onPie({ ...b.pie, main: h.ability.id }))))}
      </div>
      <h4>Always on</h4>
      <div className="cr-mk-list" role="radiogroup" aria-label="Always on">
        {choices.second.map((h) => row(h, h.ability.id === has.second.ability.id, false, () => onPie({ ...b.pie, second: h.ability.id })))}
      </div>
      {has.edge && (
        <p className="cr-mk-grow">
          <b>{has.edge.ability.name}</b> comes with his body. {has.edge.ability.note}
        </p>
      )}
    </div>
  );
}

const TABS = [["skill", "Skills"], ["body", "Body"], ["fine", "Fine tune"], ["take", "Takeover"]] as const;
type Tab = (typeof TABS)[number][0];

export function BuildScreen({ table: t, engine, sport, build: b, who, colors, onBuild, onDone, doneLabel }: { table: BuilderTable; engine: EngineKit; sport: CareerSport; build: Made; who: Look; colors: { c: string; c2: string; word: string }; onBuild: (b: Made) => void; onDone: () => void; doneLabel: string }) {
  const [tab, setTab] = useState<Tab>("skill");
  const [turn, setTurn] = useState(0);
  /** What the last change did, and the build before it. */
  const [last, setLast] = useState<{ up: string; down: string; was: Made } | null>(null);
  const { body, pie } = b;
  const best = useMemo(() => bestOverall(t, { body, pie }), [t, body, pie]);
  const moves = useMemo(() => movesOf(engine.anims, b), [engine.anims, b]);
  const change = (next: Build, said: { up: string; down: string } | null = null) => {
    setLast(said ? { ...said, was: b } : null);
    setTurn((n) => n + 1);
    onBuild(next as Made);
  };
  const pushed = (kind: PieKind) => (k: string, by: 1 | -1) => {
    const r = push(t, b.pie, kind, k, by);
    if (!r) return;
    haptic("light");
    const name = t.pies[kind].find((s) => s.k === k)!.name;
    change(rebuild(t, b, { pie: r.pie }), by > 0 ? { up: name, down: r.other.name } : { up: r.other.name, down: name });
  };
  const at = t.pies.skill.indexOf(abilitiesOf(t, b.pie).main.slice);
  return (
    <div className="cr-mk" data-step="build">
      <Stand table={t} build={b} who={who} colors={colors} turn={turn} best={Math.max(best, t.overall(b.ceil))}>
        {tab === "take" ? (
          <span className="cr-mk-glow" style={{ "--c": color(at) } as CSSProperties} aria-hidden>
            <Emblem icon={abilitiesOf(t, b.pie).main.ability.icon} i={at} solid />
          </span>
        ) : (
          moves.length > 0 && (
            <ul className="cr-mk-moves" aria-label="Moves he'll have">
              <li aria-hidden>Moves he'll have</li>
              {moves.map((a) => (
                <li key={a.id}>{a.name}</li>
              ))}
            </ul>
          )
        )}
        <PieChart slices={t.pies.skill} cut={b.pie.skill} lead={ranked(t, b.pie, "skill").slice(0, 2).map((x) => x.slice.k)} label="His skills as a pie" className="cr-mk-pie" />
      </Stand>
      <div className="cr-mk-side">
        <div className="cr-mk-tabs" role="tablist" aria-label="Build">
          {TABS.map(([k, name]) => (
            <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => (haptic("light"), setLast(null), setTab(k))}>
              {name}
            </button>
          ))}
        </div>
        <div className="cr-mk-scroll" key={tab}>
          {tab === "skill" && <Bars table={t} build={b} kind="skill" onPush={pushed("skill")} />}
          {tab === "body" && (
            <>
              <Bars table={t} build={b} kind="body" onPush={pushed("body")} />
              <div className="cr-mk-size">
                <BodySliders table={t} build={b} sport={sport} onChange={(n) => change(rebuild(t, b, { body: n.body }))} />
              </div>
            </>
          )}
          {tab === "fine" && <FineTune table={t} build={b} onChange={(n) => onBuild(n as Made)} />}
          {tab === "take" && <TakeoverTab table={t} build={b} onPie={(pie) => onBuild({ ...b, pie })} />}
          {(tab === "skill" || tab === "body") && (
            <>
              <p className="cr-mk-said" aria-live="polite">
                {last ? (
                  <>
                    <span>
                      <b>{last.up} up,</b> {last.down.toLowerCase()} down.
                    </span>
                    <button type="button" onClick={() => (haptic("light"), setTurn((n) => n + 1), onBuild(last.was), setLast(null))}>
                      <Undo2 aria-hidden />
                      Undo
                    </button>
                  </>
                ) : (
                  <span>More of one means less of another.</span>
                )}
              </p>
              {tab === "skill" && <Sides table={t} build={b} />}
            </>
          )}
        </div>
      </div>
      <div className="cr-mk-foot">
        <button type="button" onClick={onDone} className="rx-cta">
          {doneLabel}
        </button>
      </div>
    </div>
  );
}
