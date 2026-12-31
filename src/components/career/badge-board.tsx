/** Career — badges for a player with a pie: points by category from his archetype, put on whatever he likes. */
import { useState, type CSSProperties } from "react";
import { RARITIES, type BadgeDef, type BuilderTable, type CareerPlayer, type Stage, type Tier } from "@/lib/career/contract";
import { categories, setBadge, spendOf, usedIn } from "@/lib/career/badge-points";
import { forIdle } from "@/lib/career/open";
import { canHave, needAt, reach } from "@/lib/career/math";
import { feet } from "@/lib/career/stats";
import { fillBadges } from "@/lib/career/spend";
import { useArcade } from "./arcade-place";
import { Page } from "@/components/rebuild/app/frame";
import { Sheet } from "@/components/rebuild/app/sheet";
import { Pills } from "@/components/rebuild/app/stage";
import { haptic } from "@/lib/haptics";
import "@/components/rebuild/gameday/small";

const sizeNeed = (b: BadgeDef["tiers"][number]["body"]) => [b?.minHt ? `${feet(b.minHt)} or taller` : "", b?.maxHt ? `${feet(b.maxHt)} or shorter` : "", b?.minWt ? `${b.minWt} lb or more` : "", b?.maxWt ? `${b.maxWt} lb or less` : "", b?.minArm ? `reach of ${b.minArm} in` : ""].filter(Boolean);

export function BadgeBoard({ table: t, defs, p, stage, feats, put, onBack }: { table: BuilderTable; defs: BadgeDef[]; p: CareerPlayer; stage: Stage; feats: ReadonlySet<string>; put: (p: CareerPlayer) => void; onBack: () => void }) {
  const cats = categories(t, p, defs);
  const [k, setK] = useState(cats[0]!.k);
  const [look, setLook] = useState<BadgeDef | null>(null);
  const on = spendOf(p);
  const arcade = useArcade();
  const [was, setWas] = useState<CareerPlayer | null>(null);
  const filled = arcade ? fillBadges(t, p, defs, stage, feats) : p;
  const color = (x: string) => (x === "body" ? "var(--muted-foreground)" : `var(--pie-${t.pies.skill.findIndex((s) => s.k === x) + 1})`);
  const cat = k === "who" ? null : cats.find((c) => c.k === k)!;
  const list = defs.filter((d) => canHave(d, p) && !(p.open && d.kind === "skill" && !on[d.id] && forIdle(t, d.tiers[0]!.need)) && (cat ? d.kind === "skill" && t.pies.badges[d.id] === cat.k : d.kind === "character"));
  const who = defs.some((d) => d.kind === "character" && canHave(d, p));
  const free = cat ? cat.have - usedIn(t, cat.k, on, defs) : 0;
  return (
    <Page title="Badges" onBack={onBack}>
      <Pills label="Loadout" value={p.loadout} options={[{ v: 0, label: "Loadout 1" }, { v: 1, label: "Loadout 2" }] as const} onPick={(loadout) => put({ ...p, loadout })} />
      <div className="cr-cats" role="group" aria-label="Category">
        {cats.map((c) => {
          const used = usedIn(t, c.k, on, defs);
          return (
            <button key={c.k} type="button" aria-pressed={k === c.k} onClick={() => (haptic("light"), setK(c.k))} style={{ "--c": color(c.k), "--v": `${(c.have / c.max) * 100}%`, "--u": `${(used / c.max) * 100}%` } as CSSProperties}>
              <span>{c.name}</span>
              <b>
                {used}
                <small> of {c.have}</small>
              </b>
              <i aria-hidden />
            </button>
          );
        })}
        {who && (
          <button type="button" aria-pressed={k === "who"} onClick={() => (haptic("light"), setK("who"))} style={{ "--c": "var(--muted-foreground)", "--v": "0%", "--u": "0%" } as CSSProperties}>
            <span>Character</span>
            <b>
              <small>Always on</small>
            </b>
          </button>
        )}
      </div>
      {filled !== p && (
        <button type="button" className="rx-cta mt-3" onClick={() => (haptic("medium"), setWas(p), put(filled))}>
          Fill them for me
        </button>
      )}
      {was && (
        <button type="button" className="rx-alt mt-3" onClick={() => (haptic("light"), put(was), setWas(null))}>
          Undo
        </button>
      )}
      <p className="cr-fine !mb-3">
        {!cat ? "Earned by how you carry yourself. They cost nothing." : free > 0 ? `${free} ${free === 1 ? "point" : "points"} to use. ` : ""}
        {cat && (cat.have < cat.max ? `Playing unlocks more, up to ${cat.max} for your ${p.open ? "build" : "archetype"}.` : `That's all ${cat.max} your ${p.open ? "build" : "archetype"} has here. Move them whenever you like.`)}
      </p>
      <div className="cr-badges">
        {list.map((d) => {
          const v = cat ? (on[d.id] ?? 0) : (p.badges[d.id]?.tier ?? 0);
          const can = cat ? reach(d, p, stage, feats) : v;
          return (
            <button key={d.id} type="button" onClick={() => setLook(d)} data-on={v ? "1" : undefined} data-tier={v || can}>
              <i className="cr-gem cr-gem-lg" data-tier={v} aria-hidden />
              <b>{d.name}</b>
              <small>{v ? RARITIES[v - 1] : can ? `Up to ${RARITIES[can - 1]}` : cat ? "Ratings too low" : "Not earned"}</small>
              {arcade && <small className="cr-badge-does">{d.note}</small>}
            </button>
          );
        })}
      </div>
      {look && (
        <Sheet title={look.name} onClose={() => setLook(null)}>
          <p className="text-[15px] leading-snug">{look.note}</p>
          {look.kind === "skill" ? (
            <>
              <p className="mt-1 text-[14px] text-muted-foreground">Unlocks points when you: {look.earn.charAt(0).toLowerCase() + look.earn.slice(1).replace(/\.$/, "")}.</p>
              <ul className="rx-panel rx-rows mt-4">
                {look.tiers.map((x, i) => {
                  const tier = (i + 1) as Tier;
                  const v = on[look.id] ?? 0;
                  const can = reach(look, p, stage, feats) >= tier;
                  const next = v === tier ? null : setBadge(t, p, look, tier, defs, stage, feats);
                  const miss = Object.entries(needAt(look, i, stage).need).filter(([a, n]) => (p.now[a] ?? 0) < n).map(([a, n]) => `${t.attrName[a] ?? a} ${n}`);
                  return (
                    <li key={i}>
                      <button type="button" aria-pressed={v === tier} disabled={v !== tier && next === p} onClick={() => (haptic("light"), put(v === tier ? setBadge(t, p, look, 0, defs, stage, feats) : next!))} className="rx-row disabled:opacity-55">
                        <i className="cr-gem" data-tier={tier} aria-hidden />
                        <span className="min-w-0 flex-1">
                          <span className="block text-[15px] font-semibold">{RARITIES[i]}</span>
                          <span className="block text-[13px] text-muted-foreground">{can ? x.text : `Needs ${[...miss, ...(miss.length ? [] : i === 4 && (stage !== "pro" || !feats.has(look.id)) ? ["the pros, and a night people remember"] : sizeNeed(x.body))].join(", ")}`}</span>
                        </span>
                        <span className="text-right text-[13px] font-semibold tabular-nums">{v === tier ? "On" : `${look.cost[i]} ${look.cost[i] === 1 ? "point" : "points"}`}</span>
                        <i className="cr-check" data-on={v === tier ? "1" : undefined} aria-hidden />
                      </button>
                    </li>
                  );
                })}
              </ul>
              <p className="mt-3 text-[14px] text-muted-foreground">
                {free} of {cat?.have ?? 0} {cat?.name.toLowerCase()} points free. Tap the one that's on to take it off.
              </p>
            </>
          ) : (
            <p className="mt-1 text-[14px] text-muted-foreground">Grows when you: {look.earn.charAt(0).toLowerCase() + look.earn.slice(1).replace(/\.$/, "")}. Character badges are always on.</p>
          )}
        </Sheet>
      )}
    </Page>
  );
}
