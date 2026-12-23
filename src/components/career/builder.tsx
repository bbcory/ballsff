/** Career — the builder. His body sets how far he can go; the points decide where. Every number says what it opens before you spend. */
import { useMemo, useState } from "react";
import { RotateCcw } from "lucide-react";
import type { Build, BuilderTable } from "@/lib/career/contract";
import { blankBuild, floorOf, left as pointsLeft, setCeil, settle } from "@/lib/career/math";
import { feet } from "@/lib/career/stats";
import { Pills } from "@/components/rebuild/app/stage";
import { Sheet } from "@/components/rebuild/app/sheet";
import { haptic } from "@/lib/haptics";
import { Chips, Slide } from "./bits";

export function BodySliders({ table: t, build: b, sport, onChange }: { table: BuilderTable; build: Build; sport: "nfl" | "nba"; onChange: (b: Build) => void }) {
  const [wl, wh] = t.weight(b.body.ht);
  const [al, ah] = t.arm(b.body.ht);
  const set = (p: Partial<Build["body"]>) => onChange(settle(t, { ...b, body: { ...b.body, ...p } }));
  return (
    <div className="grid gap-3">
      <Slide label="Height" value={b.body.ht} min={t.height[0]} max={t.height[1]} show={feet(b.body.ht)} onChange={(ht) => set({ ht })} />
      <Slide label="Weight" value={b.body.wt} min={wl} max={wh} show={`${b.body.wt} lb`} onChange={(wt) => set({ wt })} />
      <Slide label={sport === "nba" ? "Wingspan" : "Arm length"} value={b.body.arm} min={al} max={ah} show={sport === "nba" ? feet(b.body.arm) : `${b.body.arm}"`} onChange={(arm) => set({ arm })} />
      <Pills label="Hand" value={b.body.hand} options={[{ v: "right", label: "Right-handed" }, { v: "left", label: "Left-handed" }] as const} onPick={(hand) => set({ hand })} />
    </div>
  );
}

export function SkillSliders({ table: t, build: b, onChange, floor, budget }: { table: BuilderTable; build: Build; onChange: (b: Build) => void; /** Re-tooling: how a change is checked instead of the pool. */ floor?: (b: Build) => boolean; budget?: { label: string; left: number } }) {
  const [g, setG] = useState(t.groups[0]!.k);
  const [help, setHelp] = useState<string | null>(null);
  const group = t.groups.find((x) => x.k === g) ?? t.groups[0]!;
  const arch = useMemo(() => t.archetype(b), [t, b]);
  const like = useMemo(() => t.like(b), [t, b]);
  const left = budget?.left ?? Math.round(pointsLeft(t, b));
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="cr-arch">
        <div className="min-w-0 flex-1">
          <h2>{arch.name}</h2>
          <p>{like.length ? `Plays like ${like.slice(0, 3).join(", ")}` : arch.note}</p>
        </div>
        <div className="cr-points" data-none={left <= 0 ? "1" : undefined}>
          <b>{left}</b>
          <span>{budget?.label ?? "points left"}</span>
        </div>
      </div>
      <Chips label="Skills" value={g} options={t.groups.map((x) => ({ v: x.k, label: x.name }))} onPick={setG} />
      <div className="cr-sliders">
        {group.attrs.map((k) => {
          const max = Math.round(t.max(k, b.body));
          return (
            <div key={k} className="relative">
              <Slide
                label={t.attrName[k] ?? k}
                value={b.ceil[k] ?? 0}
                min={25}
                max={99}
                limit={max}
                marks={t.unlocks(k)}
                onChange={(v) => {
                  const next = setCeil(t, b, k, v);
                  if (!floor || floor(next)) onChange(next);
                }}
              />
              <button type="button" onClick={() => setHelp(k)} aria-label={`About ${t.attrName[k]}`} className="absolute inset-x-0 top-0 h-6" />
            </div>
          );
        })}
      </div>
      {help && (
        <Sheet title={t.attrName[help] ?? help} onClose={() => setHelp(null)}>
          <p className="text-[15px] leading-snug">{t.attrNote[help]}</p>
          <p className="mt-2 text-[14px] text-muted-foreground">
            At this height and weight it can reach {Math.round(t.max(help, b.body))}. It starts at {floorOf(t, b.body, b.ceil, help)}.
          </p>
          {t.unlocks(help).length > 0 && (
            <ul className="rx-panel rx-rows mt-4">
              {t.unlocks(help).map((u) => (
                <li key={`${u.at}${u.label}`} className="flex min-h-12 items-center justify-between gap-3 px-4 text-[15px]">
                  <span className={u.at <= (b.ceil[help] ?? 0) ? "font-semibold" : "text-muted-foreground"}>{u.label}</span>
                  <b className="tabular-nums">{u.at}</b>
                </li>
              ))}
            </ul>
          )}
        </Sheet>
      )}
    </div>
  );
}

/** Ready-made builds, or a clean start. */
export function Starters({ table: t, build, onPick }: { table: BuilderTable; build: Build; onPick: (b: Build) => void }) {
  return (
    <div className="grid gap-2.5">
      {t.starters.map((s) => {
        const b = settle(t, s.build);
        return (
          <button key={s.name} type="button" onClick={() => (haptic("light"), onPick({ ...b, body: { ...b.body, hand: build.body.hand } }))} className="rx-choice !py-3.5">
            <span className="min-w-0 flex-1">
              <b>{s.name}</b>
              <span>{s.note}</span>
            </span>
            <span className="text-right text-[13px] leading-tight text-muted-foreground">
              {feet(b.body.ht)}
              <br />
              {b.body.wt} lb
            </span>
          </button>
        );
      })}
      <button type="button" onClick={() => (haptic("light"), onPick(blankBuild(t, build.body)))} className="rx-alt">
        <RotateCcw className="h-[1.1rem] w-[1.1rem]" aria-hidden />
        Start from nothing
      </button>
    </div>
  );
}
