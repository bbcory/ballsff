/** Career — the pies: picking one, what it opens, the abilities that come with it, and the badge points it's worth. */
import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { Check, Lock } from "lucide-react";
import { RARITIES, type Build, type BuilderTable, type CareerPlayer, type EngineKit, type Pie, type Ratings, type Slice } from "@/lib/career/contract";
import { maxPoints } from "@/lib/career/badge-points";
import { bestOverall, blankBuild, maxOf } from "@/lib/career/math";
import { abilitiesOf, bodyName, choicesOf, evenPie, pieOf, ranked, sliceOk, tierNow, topTier, type Held, type PieKind } from "@/lib/career/pie";
import { haptic } from "@/lib/haptics";
import { Chips } from "./bits";
import { Emblem } from "./takeover";

const color = (i: number) => `var(--pie-${i + 1})`;
const pt = (pct: number, r: number): [number, number] => [50 + r * Math.sin((pct / 100) * 2 * Math.PI), 50 - r * Math.cos((pct / 100) * 2 * Math.PI)];
const wedge = (from: number, to: number, r: number) => {
  const [x0, y0] = pt(from, r);
  const [x1, y1] = pt(to, r);
  return `M50 50 L${x0} ${y0} A${r} ${r} 0 ${to - from > 50 ? 1 : 0} 1 ${x1} ${y1} Z`;
};
const edgesOf = (list: Slice[], cut: Record<string, number>) => {
  let at = 0;
  return list.map((s) => ({ s, from: at, to: (at += cut[s.k] ?? 0) }));
};

/** The pie itself, its two biggest slices standing out. */
export function PieChart({ slices, cut, lead, label, numbers, className }: { slices: Slice[]; cut: Record<string, number>; /** Slice keys that stand out, biggest first. */ lead?: string[]; label: string; /** Percents on the slices. */ numbers?: boolean; className?: string }) {
  const shade = useId();
  const parts = edgesOf(slices, cut);
  const sizeOf = (s: Slice) => (lead?.[0] === s.k ? 48 : lead?.[1] === s.k ? 45 : 41);
  return (
    <svg viewBox="0 0 100 100" role="img" aria-label={`${label}: ${parts.map((p) => `${p.s.name} ${cut[p.s.k]} percent`).join(", ")}`} className={`cr-pie ${className ?? ""}`}>
      <defs>
        <radialGradient id={shade} gradientUnits="userSpaceOnUse" cx="38" cy="30" r="70">
          <stop offset="0" stopColor="white" stopOpacity=".22" />
          <stop offset=".6" stopColor="white" stopOpacity="0" />
          <stop offset="1" stopColor="black" stopOpacity=".2" />
        </radialGradient>
      </defs>
      {parts.map(({ s, from, to }, i) => (
        <g key={s.k}>
          <path d={wedge(from, to, sizeOf(s))} fill={color(i)} />
          <path d={wedge(from, to, sizeOf(s))} fill={`url(#${shade})`} />
        </g>
      ))}
      {parts.map(({ s, to }) => {
        const [x, y] = pt(to, 48);
        return <line key={s.k} x1="50" y1="50" x2={x} y2={y} className="cr-pie-cut" />;
      })}
      {numbers &&
        parts.map(({ s, from, to }) => {
          const [x, y] = pt((from + to) / 2, to - from >= 15 ? 28 : 34);
          return (
            <text key={s.k} x={x} y={y} dy=".36em" className="cr-pie-n" data-small={to - from < 15 ? "1" : undefined}>
              {to - from}
            </text>
          );
        })}
    </svg>
  );
}

/** Three marks, as many lit as the ability's level. */
const Level = ({ n }: { n: number }) => (
  <span className="cr-level" role="img" aria-label={`Level ${n} of 3`}>
    {[1, 2, 3].map((x) => (
      <i key={x} data-on={x <= n ? "1" : undefined} />
    ))}
  </span>
);

/** What it changes, in the game's own numbers: at the rarity he has (or starts at), and at the best his pie allows. */
function Effects({ table: t, held, now }: { table: BuilderTable; held: Held; /** The rarity he has now; a new player starts at Bronze. */ now: number }) {
  const top = topTier(held);
  const [a, z] = [t.effects(held.ability.id, now), t.effects(held.ability.id, top)];
  const grows = a.some((x, i) => x.v !== z[i]?.v);
  return (
    <span className="cr-fx">
      {grows && (
        <span className="cr-fx-head">
          <span>{RARITIES[now - 1]}</span>
          <span>{RARITIES[top - 1]}</span>
        </span>
      )}
      {a.map((x, i) => (
        <span key={x.label} className="cr-fx-row">
          <span>{x.label}</span>
          <b>{x.v}</b>
          {grows && <b data-top="1">{z[i]?.v}</b>}
        </span>
      ))}
    </span>
  );
}

/** One ability. Closed: its emblem, name and what it does. Open (the one he has): the numbers, what fills it, how long it lasts. */
function Ability({ table: t, held, kind, takeover, now, open, on, label, fresh, onPick }: { table: BuilderTable; held: Held; kind: PieKind; takeover?: boolean; now: number; open: boolean; on?: boolean; /** Say which category it's from (when it isn't under a heading). */ label?: boolean; /** Not made yet: it starts here. */ fresh?: boolean; onPick?: () => void }) {
  const i = t.pies[kind].indexOf(held.slice);
  const top = topTier(held);
  const pure = held.ability.id.startsWith("pure.");
  const [short, long] = [t.lasts(now), t.lasts(top)];
  const body = (
    <>
      <span className="cr-ability-top">
        <Emblem icon={held.ability.icon} i={i} kind={kind} {...(takeover ? { solid: true } : {})} />
        <span className="min-w-0 flex-1">
          {(label || pure) && (
            <span className="cr-ability-kind">
              {label && held.slice.name}
              {label && pure && ", "}
              {pure && (label ? "specialists only" : "Specialists only")}
            </span>
          )}
          <b>{held.ability.name}</b>
        </span>
        {onPick && <span className="cr-ability-pick" data-on={on ? "1" : undefined}>{on && <Check aria-hidden />}</span>}
      </span>
      <span className="cr-ability-note">{held.ability.note}</span>
      {open && (
        <span className="cr-ability-more">
          <Effects table={t} held={held} now={now} />
          {takeover && (
            <span className="cr-ability-facts">
              <span>
                <small>Fills fastest when you</small>
                {t.fills(held.slice.k).map((x) => x.charAt(0).toLowerCase() + x.slice(1)).join(", ")}
              </span>
              <span>
                <small>Stays on for</small>
                {short === long ? short : `${short}, up to ${long} at ${RARITIES[top - 1]}`}
              </span>
            </span>
          )}
          <span className="cr-ability-grow">
            <Level n={held.level} />
            <span>
              {now >= top ? `${RARITIES[top - 1]}, as far as your pie takes it.` : `${fresh ? "Starts at " : ""}${RARITIES[now - 1]}${fresh ? "" : " now"}. Your ${held.slice.name.toLowerCase()} ratings grow it to ${RARITIES[top - 1]}, the most a ${held.pct}% slice allows.`}
            </span>
          </span>
        </span>
      )}
    </>
  );
  const style = { "--c": color(i) } as CSSProperties;
  return onPick ? (
    <button type="button" aria-pressed={!!on} onClick={() => (haptic("light"), onPick())} className="cr-ability" style={style}>
      {body}
    </button>
  ) : (
    <div className="cr-ability" style={style}>
      {body}
    </div>
  );
}

/** How a takeover works, with his own one as the example. */
function HowTakeovers({ table: t, held, now }: { table: BuilderTable; held: Held; now: number }) {
  const i = t.pies.skill.indexOf(held.slice);
  const hoops = t.lasts(1).includes("second");
  const steps: [string, string][] = [
    ["Fill it", `Good plays fill the meter, and plays from your category (${held.slice.name.toLowerCase()}) fill it fastest. ${hoops ? "Turnovers and forced shots" : "Bad mistakes"} drain it.`],
    ["It turns on", "When it's full it switches on by itself. There's no button to press."],
    ["Use it", `Your icon glows under your player for ${t.lasts(now)}. Then the meter starts over from empty.`],
  ];
  return (
    <section className="cr-how" style={{ "--c": color(i) } as CSSProperties}>
      <div className="cr-how-stage" aria-hidden>
        <span className="cr-how-floor">
          <Emblem icon={held.ability.icon} i={i} solid />
        </span>
        <svg viewBox="0 0 40 78" className="cr-how-man">
          <path d="M20 2a7 7 0 1 1 0 14a7 7 0 1 1 0-14zM12 19h16c3.5 0 6 2.3 6.700 5.5l3 14.5c.7 3.600-4.3 4.900-5.200 1.3L30 30.5V72c0 4.700-7 4.700-7.5.2L20.600 50h-1.200l-1.900 22.200C17 76.700 10 76.700 10 72V30.5L7.5 40.3C6.600 43.900 1.600 42.600 2.3 39l3-14.5C6 21.3 8.5 19 12 19z" />
        </svg>
      </div>
      <h2>How takeovers work</h2>
      <ol>
        {steps.map(([title, text], n) => (
          <li key={title}>
            <i aria-hidden>{n + 1}</i>
            <span>
              <b>{title}</b>
              {text}
            </span>
          </li>
        ))}
      </ol>
    </section>
  );
}

const same = (a: Record<string, number>, b: Record<string, number>) => Object.keys(a).every((k) => a[k] === b[k]);

/** Picking one pie from the position's set: swipe through them, or jump to the ones built on one slice. */
export function PiePicker({ table: t, build: b, kind, engine, onPie }: { table: BuilderTable; build: Build & { pie: Pie }; kind: PieKind; engine: EngineKit; onPie: (p: Pie) => void }) {
  const list = t.pies[kind];
  const all = useMemo(() => t.pies.sets[kind].map((c) => (kind === "skill" ? pieOf(t, c, t.pies.body.map((s) => b.pie.body[s.k]!)) : pieOf(t, t.pies.skill.map((s) => b.pie.skill[s.k]!), c))), [t, kind, kind === "skill" ? b.pie.body : b.pie.skill]);
  const first = (p: Pie) => ranked(t, p, kind)[0]!.slice.k;
  const now = Math.max(0, all.findIndex((p) => same(p[kind], b.pie[kind])));
  const row = useRef<HTMLDivElement>(null);
  const timer = useRef(0);
  const pie = all[now]!;
  /** The name his skills give him, before his body has a say. */
  const plain = evenPie(t).body;
  const name = (p: Pie) => (kind === "skill" ? t.archetype({ ...b, pie: { ...p, body: plain } }).name : bodyName(t, p));
  const go = (i: number, smooth = true) => row.current?.scrollTo({ left: (row.current.children[i] as HTMLElement).offsetLeft - (row.current.clientWidth - (row.current.children[i] as HTMLElement).clientWidth) / 2, behavior: smooth ? "smooth" : "instant" });
  useLayoutEffect(() => {
    go(now, false);
  }, [kind]);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const settled = () => {
    const el = row.current;
    if (!el) return;
    const mid = el.scrollLeft + el.clientWidth / 2;
    const kids = [...el.children] as HTMLElement[];
    const i = kids.reduce((best, k, j) => (Math.abs(k.offsetLeft + k.clientWidth / 2 - mid) < Math.abs(kids[best]!.offsetLeft + kids[best]!.clientWidth / 2 - mid) ? j : best), 0);
    if (i === now) return;
    haptic("light");
    onPie(all[i]!);
  };
  const points = maxPoints(t, b, engine.badges);
  const [base, best] = useMemo(() => [t.overall(blankBuild(t, b.body, pie).ceil), bestOverall(t, { body: b.body, pie })], [t, b.body, pie]);
  const choices = choicesOf(t, pie);
  const edge = abilitiesOf(t, pie).edge;
  // The moves this pie opens that some other pie doesn't.
  const moves = engine.anims.filter((a) => a.slice && a.slice.any.some((k) => list.some((s) => s.k === k)) && (!(a as { positions?: string[] }).positions || (a as { positions?: string[] }).positions!.includes(b.pos)));
  const even = Math.max(...list.map((s) => pie[kind][s.k]!)) - Math.min(...list.map((s) => pie[kind][s.k]!)) <= 10;
  return (
    <div className="cr-pick-page">
      {kind === "skill" && <Chips label="Built on" value={even ? "even" : first(pie)} options={[...list.map((s) => ({ v: s.k, label: s.name })), { v: "even", label: "Balanced" }]} onPick={(k) => go(k === "even" ? all.length - 1 : all.findIndex((p) => first(p) === k))} />}
      <div ref={row} className="cr-carousel" role="listbox" aria-label={kind === "skill" ? "Skill pies" : "Body pies"} data-no-swipe-back onScroll={() => (window.clearTimeout(timer.current), (timer.current = window.setTimeout(settled, 90)))}>
        {all.map((p, i) => (
          <button key={i} type="button" role="option" aria-selected={i === now} aria-label={name(p)} onClick={() => go(i)}>
            <PieChart slices={list} cut={p[kind]} lead={ranked(t, p, kind).slice(0, kind === "skill" ? 2 : 1).map((x) => x.slice.k)} label={name(p)} numbers />
          </button>
        ))}
      </div>
      <div className="cr-pick-name" aria-live="polite">
        <h2>{name(pie)}</h2>
        <p>
          {now + 1} of {all.length}
        </p>
        <p className="cr-pick-range">
          Starts at <b>{base}</b> overall. Your points can build it to about <b>{best}</b>.
        </p>
      </div>
      <ul className="cr-slices">
        {ranked(t, pie, kind).map(({ slice: s }) => {
          const top = Math.max(...s.attrs.map((k) => maxOf(t, b.body, k, pie)));
          const lo = Math.min(...s.attrs.map((k) => Math.round(t.floor(k, b.body))));
          return (
            <li key={s.k} style={{ "--c": color(list.indexOf(s)), "--lo": `${((lo - 25) / 74) * 100}%`, "--v": `${((top - 25) / 74) * 100}%` } as CSSProperties}>
              <span className="cr-slices-top">
                <b>{s.name}</b>
                <small>
                  {kind === "skill" && points[s.k] ? `${points[s.k]} badge ${points[s.k] === 1 ? "point" : "points"}` : ""}
                </small>
                <strong>
                  <em>{lo} to</em> {top}
                </strong>
              </span>
              <i aria-hidden />
            </li>
          );
        })}
      </ul>
      <p className="cr-fine">{kind === "skill" ? "Where each one starts, and the highest you could take it. Your height, weight and wingspan move both." : "Where each one starts, and the highest you could take it at your size."} You spend the points yourself two steps from now.</p>
      <dl className="cr-opens">
        {kind === "skill" ? (
          <>
            <dt>Main ability, pick one</dt>
            <dd>{choices.main.map((h) => <span key={h.ability.id} style={{ "--c": color(list.indexOf(h.slice)) } as CSSProperties}>{h.ability.name}</span>)}</dd>
            <dt>Second ability, pick one</dt>
            <dd>{choices.second.map((h) => <span key={h.ability.id} style={{ "--c": color(list.indexOf(h.slice)) } as CSSProperties}>{h.ability.name}</span>)}</dd>
          </>
        ) : (
          <>
            <dt>Body edge</dt>
            <dd>{edge ? <span style={{ "--c": color(list.indexOf(edge.slice)) } as CSSProperties}>{edge.ability.name}</span> : <span>None. That takes a body built around something</span>}</dd>
            {edge && <dd className="cr-opens-note">{edge.ability.note}</dd>}
          </>
        )}
        {moves.length > 0 && (
          <>
            <dt>Moves</dt>
            <dd>
              {[...moves].sort((x, y) => Number(sliceOk(y, pie)) - Number(sliceOk(x, pie))).map((a) => (
                <span key={a.id} data-off={sliceOk(a, pie) ? undefined : "1"}>
                  {!sliceOk(a, pie) && <Lock aria-label="Not with this pie" />}
                  {a.name}
                </span>
              ))}
            </dd>
          </>
        )}
      </dl>
    </div>
  );
}

/** Choosing his two abilities from what his archetype has. */
/** Side by side by what they belong to: finishing, shooting, and so on. */
const byslice = (list: Held[]) => {
  const out = new Map<string, Held[]>();
  for (const h of list) out.set(h.slice.k, [...(out.get(h.slice.k) ?? []), h]);
  return [...out.values()];
};
export function AbilityPicker({ table: t, pie, now, onPie }: { table: BuilderTable; pie: Pie; /** A player who already exists: his ratings, for how far each has grown. */ now?: Ratings; onPie: (p: Pie) => void }) {
  const has = abilitiesOf(t, pie);
  const choices = choicesOf(t, pie);
  const at = (h: Held) => (now ? tierNow(h, now) : 1);
  const group = (list: Held[], takeover: boolean, mine: string, pick: (id: string) => void) =>
    byslice(list).map((hs) => (
      <section key={hs[0]!.slice.k} className="cr-ability-group" style={{ "--c": color(t.pies.skill.indexOf(hs[0]!.slice)) } as CSSProperties}>
        <h3>
          <i aria-hidden />
          {hs[0]!.slice.name}
        </h3>
        {hs.map((h) => (
          <Ability key={h.ability.id} table={t} held={h} kind="skill" takeover={takeover} now={at(h)} fresh={!now} open={mine === h.ability.id} on={mine === h.ability.id} onPick={() => pick(h.ability.id)} />
        ))}
      </section>
    ));
  return (
    <div className="cr-abilities">
      <HowTakeovers table={t} held={has.main} now={at(has.main)} />
      <h2 className="rx-h !mb-1">Pick your takeover</h2>
      <p className="cr-fine !mb-3 !mt-0">You carry one. Tap one to see its numbers.</p>
      {group(choices.main, true, has.main.ability.id, (main) => onPie({ ...pie, main }))}
      <h2 className="rx-h !mb-1">Pick your always-on ability</h2>
      <p className="cr-fine !mb-3 !mt-0">Smaller than a takeover, but it works on every play. Nothing to fill.</p>
      {group(choices.second, false, has.second.ability.id, (second) => onPie({ ...pie, second }))}
      {has.edge && (
        <>
          <h2 className="rx-h !mb-1">Your body edge</h2>
          <p className="cr-fine !mb-3 !mt-0">This one comes with your body pie, and it's always on.</p>
          <Ability table={t} held={has.edge} kind="body" now={at(has.edge)} fresh={!now} label open />
        </>
      )}
    </div>
  );
}

/** How this body moves his limits next to an ordinary one at his position. */
export function BodyLimits({ table: t, build: b, plain }: { table: BuilderTable; build: Build; plain: Build["body"] }) {
  const rows = t.groups
    .flatMap((g) => g.attrs)
    .map((k) => ({ k, top: maxOf(t, b.body, k, b.pie), by: maxOf(t, b.body, k, b.pie) - maxOf(t, plain, k, b.pie) }))
    .filter((x) => x.by)
    .sort((x, y) => Math.abs(y.by) - Math.abs(x.by));
  const [up, down] = [rows.filter((x) => x.by > 0).slice(0, 4), rows.filter((x) => x.by < 0).slice(0, 4)];
  const pick = [0, 1, 2, 3].flatMap((i) => [up[i], down[i]].filter((x) => x !== undefined));
  return (
    <div className="cr-limits" aria-live="polite" data-no-swipe-back>
      {pick.length ? (
        pick.map((x) => (
          <span key={x.k} data-up={x.by > 0 ? "1" : undefined}>
            {t.attrName[x.k]} <b>{x.top}</b> <em>{x.by > 0 ? `+${x.by}` : `−${-x.by}`}</em>
          </span>
        ))
      ) : (
        <span>An ordinary size for the position. Move a slider to see what it changes.</span>
      )}
    </div>
  );
}

/** On his Player tab: his abilities and how far each has come, and the pies he was built with. */
export function PieView({ table: t, player: p, onChange }: { table: BuilderTable; player: CareerPlayer & { pie: Pie }; /** Only between seasons: choosing different abilities. */ onChange?: () => void }) {
  const has = abilitiesOf(t, p.pie);
  const pie = (kind: PieKind, title: string) => (
    <div>
      <PieChart slices={t.pies[kind]} cut={p.pie[kind]} lead={ranked(t, p.pie, kind).slice(0, kind === "skill" ? 2 : 1).map((x) => x.slice.k)} label={title} className="!w-full" />
      <h2 className="mt-2 text-[15px] font-semibold">{title}</h2>
      <ul className="mt-1 grid gap-1 text-[13px] text-muted-foreground">
        {t.pies[kind].map((s, i) => (
          <li key={s.k} className="flex items-center gap-2">
            <i className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: color(i) }} aria-hidden />
            <span className="min-w-0 flex-1 truncate">{s.name}</span>
            <b className="tabular-nums text-foreground">{p.pie[kind][s.k]}%</b>
          </li>
        ))}
      </ul>
    </div>
  );
  return (
    <>
      <div className="grid gap-2.5">
        <h3 className="cr-ability-label">Takeover</h3>
        <Ability table={t} held={has.main} kind="skill" takeover now={tierNow(has.main, p.now)} label open />
        <h3 className="cr-ability-label">Always on</h3>
        <Ability table={t} held={has.second} kind="skill" now={tierNow(has.second, p.now)} label open />
        {has.edge && <Ability table={t} held={has.edge} kind="body" now={tierNow(has.edge, p.now)} label open />}
      </div>
      {onChange ? (
        <button type="button" onClick={onChange} className="rx-alt mt-3">
          Choose different abilities
        </button>
      ) : (
        <p className="cr-fine">You can choose different abilities between seasons.</p>
      )}
      <div className="mt-6 grid grid-cols-2 gap-6">
        {pie("skill", "Skills")}
        {pie("body", "Body")}
      </div>
      <p className="mt-5 text-[13px] leading-snug text-muted-foreground">Your pies are who you are, so they don't change. Ceiling raises can push a skill a few points past its slice.</p>
    </>
  );
}
