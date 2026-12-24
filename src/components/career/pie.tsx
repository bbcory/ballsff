/** Career — the pies. Drag an edge or tap plus and minus; the biggest slices give his abilities. */
import { useId, useRef, useState, type CSSProperties, type PointerEvent, type ReactNode } from "react";
import { ArrowUpDown, Minus, Plus } from "lucide-react";
import { RARITIES, type Build, type BuilderTable, type CareerPlayer, type Pie, type Slice } from "@/lib/career/contract";
import { maxOf } from "@/lib/career/math";
import { abilitiesOf, biggest, nextAt, nudge, ranked, shift, STEP, tierNow, topTier, type Held, type PieKind } from "@/lib/career/pie";
import { Pills } from "@/components/rebuild/app/stage";
import { haptic } from "@/lib/haptics";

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

/** The pie itself. With `onCut`, its edges can be dragged. */
export function PieChart({ slices, cut, lead, label, onCut, className }: { slices: Slice[]; cut: Record<string, number>; /** Slice keys that stand out, biggest first. */ lead?: string[]; label: string; onCut?: (from: string, to: string, by: number) => void; className?: string }) {
  const svg = useRef<SVGSVGElement>(null);
  const [held, setHeld] = useState<number | null>(null);
  const clip = useId();
  const parts = edgesOf(slices, cut);
  const sizeOf = (s: Slice) => (lead?.[0] === s.k ? 48 : lead?.[1] === s.k ? 45 : 41);
  const where = (e: PointerEvent) => {
    const b = svg.current!.getBoundingClientRect();
    const [x, y] = [e.clientX - b.left - b.width / 2, e.clientY - b.top - b.height / 2];
    return { pct: ((Math.atan2(x, -y) / (2 * Math.PI)) * 100 + 100) % 100, r: Math.hypot(x, y) / (b.width / 2) };
  };
  const gap = (a: number, b: number) => ((a - b + 150) % 100) - 50;
  const down = (e: PointerEvent) => {
    if (!onCut) return;
    const { pct, r } = where(e);
    if (r < 0.2) return;
    // The nearest edge, as long as the finger is near one.
    const near = parts.map((p, i) => ({ i, d: Math.abs(gap(pct, p.to % 100)) })).sort((a, b) => a.d - b.d)[0]!;
    if (near.d > 6) return;
    e.preventDefault();
    svg.current!.setPointerCapture(e.pointerId);
    setHeld(near.i);
    haptic("light");
  };
  const move = (e: PointerEvent) => {
    if (held === null || !onCut) return;
    const off = gap(where(e).pct, parts[held]!.to % 100);
    const steps = Math.round(off / STEP);
    if (!steps) return;
    // The slice on the far side gives way. One that's already as small as it gets passes the push on to the next.
    const n = slices.length;
    const grow = steps > 0 ? held : (held + 1) % n;
    for (let i = 1; i < n; i++) {
      const give = steps > 0 ? (held + i) % n : (held + 1 - i + n) % n;
      if (cut[slices[give]!.k]! > STEP) return onCut(slices[give]!.k, slices[grow]!.k, Math.abs(steps) * STEP);
    }
  };
  const up = () => setHeld(null);
  return (
    <svg ref={svg} viewBox="0 0 100 100" role="img" aria-label={`${label}: ${parts.map((p) => `${p.s.name} ${cut[p.s.k]} percent`).join(", ")}`} className={`cr-pie ${className ?? ""}`} data-live={onCut ? "1" : undefined} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
      <defs>
        <radialGradient id={clip} gradientUnits="userSpaceOnUse" cx="38" cy="30" r="70">
          <stop offset="0" stopColor="white" stopOpacity=".22" />
          <stop offset=".6" stopColor="white" stopOpacity="0" />
          <stop offset="1" stopColor="black" stopOpacity=".2" />
        </radialGradient>
      </defs>
      {parts.map(({ s, from, to }, i) => (
        <g key={s.k}>
          <path d={wedge(from, to, sizeOf(s))} fill={color(i)} />
          <path d={wedge(from, to, sizeOf(s))} fill={`url(#${clip})`} />
        </g>
      ))}
      {parts.map(({ s, to }) => {
        const [x, y] = pt(to, 48);
        return <line key={s.k} x1="50" y1="50" x2={x} y2={y} className="cr-pie-cut" />;
      })}
      {parts.map(({ s, from, to }) => {
        const [x, y] = pt((from + to) / 2, to - from >= 15 ? 28 : 34);
        return onCut ? (
          <text key={s.k} x={x} y={y} dy=".36em" className="cr-pie-n" data-small={to - from < 15 ? "1" : undefined}>
            {to - from}
          </text>
        ) : null;
      })}
      {onCut &&
        parts.map(({ s, to }, i) => {
          const [x, y] = pt(to, 41);
          return <circle key={s.k} cx={x} cy={y} r={held === i ? 4.4 : 3} className="cr-pie-grip" />;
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

function Ability({ kind, held, i, children, action }: { kind: string; held: Held; i: number; children: ReactNode; action?: ReactNode }) {
  const a = kind === "Second ability" ? held.slice.second! : held.slice.main;
  return (
    <div className="cr-ability" style={{ "--c": color(i) } as CSSProperties}>
      <div className="flex items-center justify-between gap-3">
        <span className="cr-ability-kind">
          {kind}, from {held.slice.name.toLowerCase()}
        </span>
        <Level n={held.level} />
      </div>
      <b>{a.name}</b>
      <p>{a.note}</p>
      <small>{children}</small>
      {action}
    </div>
  );
}

/** Cutting both pies, one at a time. */
export function PieEditor({ table: t, build: b, kind, onKind, onPie }: { table: BuilderTable; build: Build & { pie: Pie }; kind: PieKind; onKind: (k: PieKind) => void; onPie: (p: Pie) => void }) {
  const list = t.pies[kind];
  const cut = b.pie[kind];
  const order = ranked(t, b.pie, kind);
  const has = abilitiesOf(t, b.pie);
  const arch = t.archetype(b);
  const at = (s: Slice) => list.indexOf(s);
  const change = (p: Pie) => {
    if (p === b.pie) return;
    haptic("light");
    onPie(p);
  };
  const next = (k: "main" | "second", h: Held) => {
    const n = nextAt(k, h, t.pies.skill.length);
    return n ? `A ${n}% slice makes it level ${h.level + 1}.` : "As strong as it gets.";
  };
  const tie = kind === "skill" && has.main.pct === has.second.pct;
  return (
    <div className="cr-pie-page">
      <div className="cr-arch !pb-2">
        <div className="min-w-0 flex-1">
          <h2>{arch.name}</h2>
          <div className="cr-gives">
            {(kind === "skill" ? [has.main, has.second] : [has.edge]).map((h, i) =>
              h ? (
                <span key={h.slice.k} style={{ "--c": color(at(h.slice)) } as CSSProperties}>
                  {(i ? h.slice.second! : h.slice.main).name}
                  <Level n={h.level} />
                </span>
              ) : (
                <span key="none">No body edge yet</span>
              ),
            )}
          </div>
        </div>
      </div>
      <Pills label="Which pie" value={kind} options={[{ v: "skill", label: "Skills" }, { v: "body", label: "Body" }] as const} onPick={onKind} />
      <PieChart slices={list} cut={cut} lead={order.slice(0, kind === "skill" ? 2 : 1).map((x) => x.slice.k)} label={kind === "skill" ? "Skill pie" : "Body pie"} onCut={(from, to, by) => change(shift(t, b.pie, kind, from, to, by))} />
      <ul className="cr-slices">
        {list.map((s, i) => {
          const top = Math.max(...s.attrs.map((k) => maxOf(t, b.body, k, b.pie)));
          return (
            <li key={s.k} style={{ "--c": color(i) } as CSSProperties}>
              <i aria-hidden />
              <span className="min-w-0 flex-1">
                <b>{s.name}</b>
                <small>Can reach {top}</small>
              </span>
              <button type="button" aria-label={`Less ${s.name}`} disabled={cut[s.k]! <= STEP} onClick={() => change(nudge(t, b.pie, kind, s.k, -1))}>
                <Minus aria-hidden />
              </button>
              <strong>{cut[s.k]}%</strong>
              <button type="button" aria-label={`More ${s.name}`} disabled={cut[s.k]! >= biggest(list.length)} onClick={() => change(nudge(t, b.pie, kind, s.k, 1))}>
                <Plus aria-hidden />
              </button>
            </li>
          );
        })}
      </ul>
      <div className="grid gap-2.5">
        {kind === "skill" ? (
          <>
            <Ability
              kind="Main ability"
              held={has.main}
              i={at(has.main.slice)}
              action={
                tie && (
                  <button type="button" onClick={() => change({ ...b.pie, lead: has.second.slice.k })} className="cr-swap">
                    <ArrowUpDown aria-hidden />
                    Make {has.second.slice.name.toLowerCase()} the main one
                  </button>
                )
              }
            >
              {next("main", has.main)}
            </Ability>
            <Ability kind="Second ability" held={has.second} i={at(has.second.slice)}>
              {next("second", has.second)}
            </Ability>
          </>
        ) : has.edge ? (
          <Ability kind="Body edge" held={has.edge} i={at(has.edge.slice)}>
            {has.edge.level === 3 ? "As strong as it gets." : "A 45% slice makes it level 3."}
          </Ability>
        ) : (
          <div className="cr-ability">
            <span className="cr-ability-kind">Body edge</span>
            <b>None yet</b>
            <p>Cut one slice to 35% and it gives you an edge that's always on.</p>
          </div>
        )}
      </div>
    </div>
  );
}

/** A tiny pie for a list. */
export const MiniPie = ({ table: t, pie }: { table: BuilderTable; pie: Pie }) => {
  const cut = edgesOf(t.pies.skill, pie.skill);
  return <span className="cr-mini-pie" aria-hidden style={{ background: `conic-gradient(${cut.map((c, i) => `${color(i)} ${c.from}% ${c.to}%`).join(", ")})` }} />;
};

/** On his Player tab: the pies he was built with, and how far each ability has come. */
export function PieView({ table: t, player: p }: { table: BuilderTable; player: CareerPlayer & { pie: Pie } }) {
  const has = abilitiesOf(t, p.pie);
  const grown = (h: Held) => {
    const [now, top] = [tierNow(h, p.now), topTier(h)];
    return now >= top ? `${RARITIES[now - 1]}. That's as far as a ${h.pct}% slice takes it.` : `${RARITIES[now - 1]} now, up to ${RARITIES[top - 1]} as your ratings there go up.`;
  };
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
        <Ability kind="Main ability" held={has.main} i={t.pies.skill.indexOf(has.main.slice)}>
          {grown(has.main)}
        </Ability>
        <Ability kind="Second ability" held={has.second} i={t.pies.skill.indexOf(has.second.slice)}>
          {grown(has.second)}
        </Ability>
        {has.edge && (
          <Ability kind="Body edge" held={has.edge} i={t.pies.body.indexOf(has.edge.slice)}>
            {grown(has.edge)}
          </Ability>
        )}
      </div>
      <div className="mt-6 grid grid-cols-2 gap-6">
        {pie("skill", "Skills")}
        {pie("body", "Body")}
      </div>
      <p className="mt-5 text-[13px] leading-snug text-muted-foreground">Your slices are who you are, so they don't change. Ceiling raises can push a skill a few points past its slice.</p>
    </>
  );
}
