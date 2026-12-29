/** Career — the pies: picking one, what it opens, the abilities that come with it, and the badge points it's worth. */
import { useId, type CSSProperties } from "react";
import { Check } from "lucide-react";
import { armLine } from "@/lib/rebuild/play/takes";
import { RARITIES, type BuilderTable, type CareerPlayer, type Pie, type Ratings, type Slice } from "@/lib/career/contract";
import { alwaysOn, takeovers } from "@/lib/career/open";
import { abilitiesOf, carried, type Carried, choicesOf, ranked, tierNow, topTier, type Held, type PieKind } from "@/lib/career/pie";
import { haptic } from "@/lib/haptics";
import { arcadeOn } from "@/lib/rebuild/arcade";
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
        const [x, y] = pt(to, lead ? 48 : 41);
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
  // Everything it does at its best, with what he has of it today (a higher rarity can add something new).
  const rows = z.map((x) => ({ label: x.label, top: x.v, v: a.find((y) => y.label === x.label)?.v ?? "Not yet" }));
  const grows = rows.some((x) => x.v !== x.top);
  return (
    <span className="cr-fx">
      {grows && (
        <span className="cr-fx-head">
          <span>{RARITIES[now - 1]}</span>
          <span>{RARITIES[top - 1]}</span>
        </span>
      )}
      {rows.map((x) => (
        <span key={x.label} className="cr-fx-row">
          <span>{x.label}</span>
          <b>{x.v}</b>
          {grows && <b data-top="1">{x.top}</b>}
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
      <span className="cr-ability-note">{armLine(held.ability)}</span>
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
  const hoops = !t.lasts(1).includes("snap");
  const tap = arcadeOn();
  const steps: [string, string][] = [
    ["Fill it", `Good plays fill the meter, and plays from your category (${held.slice.name.toLowerCase()}) fill it fastest. ${hoops ? "Turnovers and forced shots" : "Bad mistakes"} drain it.`],
    tap
      ? ["Turn it on", `When it's full your icon pulses. Tap it ${hoops ? "when you want it" : "between plays"}. It waits for you, and if you never use it, it comes on by itself late in the game.`]
      : ["It turns on", "When it's full it switches on by itself. There's no button to press."],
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

/** Somebody from the open builder: his two takeovers and what is always on, by his ratings alone. */
export function OpenAbilities({ table: t, player: p, onChange }: { table: BuilderTable; player: CareerPlayer & { pie: Pie }; /** Only between seasons. */ onChange?: () => void }) {
  const has = carried(t, p)!;
  const grown = [...takeovers(t, p.ceil), ...alwaysOn(t, p.ceil)];
  const card = (x: Carried, takeover: boolean, label: string, kind: PieKind = "skill") => {
    const i = t.pies[kind].indexOf(x.slice);
    const top = Math.max(x.tier, grown.find((o) => o.ability.id === x.ability.id)?.tier ?? 0);
    const [now, best] = [t.effects(x.ability.id, x.tier), t.effects(x.ability.id, top)];
    return (
      <div className="cr-ability" style={{ "--c": color(i) } as CSSProperties}>
        <span className="cr-ability-top">
          <Emblem icon={x.ability.icon} i={i} kind={kind} {...(takeover ? { solid: true } : {})} />
          <span className="min-w-0 flex-1">
            <span className="cr-ability-kind">{label}</span>
            <b>{x.ability.name}</b>
          </span>
        </span>
        <span className="cr-ability-note">{armLine(x.ability)}</span>
        <span className="cr-ability-more">
          <ul className="cr-mk-fx !mb-0">
            {best.map((e) => {
              const was = now.find((y) => y.label === e.label);
              return (
                <li key={e.label}>
                  {e.label.replace(/, more$/, "")}{" "}
                  <b>
                    {!was && <i>{e.label.endsWith(", more") ? "later, another " : "later, "}</i>}
                    {was && was.v !== e.v ? `${was.v} ` : ""}
                    {was && was.v !== e.v && <i>up to </i>}
                    {e.v}
                  </b>
                </li>
              );
            })}
            {takeover && (
              <li>
                Stays on <b>{t.lasts(x.tier)}</b>
              </li>
            )}
          </ul>
          {takeover && (
            <span className="cr-ability-facts">
              <span>
                <small>Fills fastest when you</small>
                {t.fills(x.slice.k).map((y) => y.charAt(0).toLowerCase() + y.slice(1)).join(", ")}
              </span>
            </span>
          )}
          <span className="cr-ability-note">
            {RARITIES[x.tier - 1]} now{top > x.tier ? `. Better ${x.slice.name.toLowerCase()} ratings take it to ${RARITIES[top - 1]}` : ", as far as his build goes"}.
          </span>
        </span>
      </div>
    );
  };
  return (
    <div className="grid gap-2.5">
      <h3 className="cr-ability-label">Takeovers</h3>
      <p className="cr-fine !m-0">Good plays fill the meter, a tap turns one on. They take turns.</p>
      {card(has.main, true, "First")}
      {has.also && card(has.also, true, "Second")}
      <h3 className="cr-ability-label">Always on</h3>
      {card(has.second, false, has.second.slice.name)}
      {has.edge && card(has.edge, false, "Body", "body")}
      {onChange ? (
        <button type="button" onClick={onChange} className="rx-alt mt-1">
          Choose other takeovers
        </button>
      ) : (
        <p className="cr-fine">You can choose other takeovers between seasons.</p>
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
