/** Career — Player: what he is now, what he can become, his badges, his moves, how he looks. */
import { lazy, Suspense, useState, type ReactNode, useEffect } from "react";
import { ChevronRight, Lock } from "lucide-react";
import { RARITIES, type AnimSet, type BadgeDef, type Build, type BuilderTable, type CareerPlayer, type CareerSave } from "@/lib/career/contract";
import { badgeBudget, featsOf, ovrOf, tableOf, type Kit } from "@/lib/career/core";
import { categories, spendOf, usedIn } from "@/lib/career/badge-points";
import { formOf, openTo } from "@/lib/career/form";
import { animOpen, breakthrough, buildOf, raisedTo, canHave, loadCost, place, retoolOk, retoolPoints, tierFor, toggleBadge, attrsOf } from "@/lib/career/math";
import { abilitiesOf, carried, sliceOk } from "@/lib/career/pie";
import { feet, POS_LONG } from "@/lib/career/stats";
import { Page } from "@/components/rebuild/app/frame";
import { Sheet } from "@/components/rebuild/app/sheet";
import { Pills } from "@/components/rebuild/app/stage";
import { askConfirm } from "@/components/confirm-host";
import { haptic } from "@/lib/haptics";
import { freePainter } from "./tale/people";
import { Bar, Chips } from "./bits";
import { SkillSliders } from "./builder";
import { isIdle } from "@/lib/career/open";
import { NextButton, TakeoverStep } from "./open-maker";
import { AbilityPicker, OpenAbilities, PieView } from "./pie";
import { BadgeBoard } from "./badge-board";
import { fillLoadout, movedBy, spendTraining } from "@/lib/career/spend";
import { doesWhat, moveSays } from "@/lib/career/open-view";
import { ArcadePlace, useArcade } from "./arcade-place";
import { HisFigure } from "./his-figure";
import { LookEditor } from "./look-editor";
import { gearFor } from "@/lib/career/gear-open";
import "@/components/rebuild/gameday/small";

/** Park's closet, with him in it (arcade look only, like Park). */
const ClosetOf = lazy(() => import("@/components/park/menu/closet-of").then((m) => ({ default: m.ClosetOf })));

type Open = "skills" | "pie" | "abilities" | "badges" | "moves" | "look" | "clothes" | "retool" | null;
export interface TabProps {
  kit: Kit;
  save: CareerSave;
  set: (s: CareerSave) => void;
  colors: { c: string; c2: string; word: string };
}

/** Basketball files its badges under short codes. */
const KIND: Record<string, string> = { sht: "Shooting", fin: "Finishing", ply: "Playmaking", def: "Defense", reb: "Rebounding", phy: "Physical", sig: "Takeover" };

export function PlayerTab({ kit, save, set, colors, first = null }: TabProps & { /** The page to open at once. */ first?: "badges" | "skills" | null }) {
  const [open, setOpen] = useState<Open>(first);
  // (So does the closet.)
  useEffect(() => {
    if (open === "clothes") freePainter();
  }, [open]);
  const p = save.player;
  const t = tableOf(kit, p)!;
  const now = kit.world.now(save.world, p);
  const put = (n: CareerPlayer) => set({ ...save, player: n });
  const worn = (p.loadouts[p.loadout] ?? []).length;
  const earned = Object.values(p.badges).filter((b) => b.tier).length;
  const arch = t.archetype(buildOf(p));
  // Once a year, before that season's first game.
  const arcade = useArcade();
  const between = !kit.world.season(save.world, p).schedule.some((g) => g.result);
  const canTool = save.story.flags["retool"] !== now.season && kit.world.history(save.world).length > 0 && between;
  const free = p.pie ? categories(t, p, kit.engine.badges).reduce((n, c) => n + c.have - usedIn(t, c.k, spendOf(p), kit.engine.badges), 0) : 0;
  const row = (k: Open, title: string, note: ReactNode, dot = false) => (
    <li>
      <button type="button" onClick={() => setOpen(k)} className="rx-row">
        <span className="min-w-0 flex-1">
          <span className="block text-[16px] font-semibold">{title}</span>
          <span className="block text-[13px] text-muted-foreground">{note}</span>
        </span>
        {dot && <i className="cr-dot" aria-label="Something to do" />}
        <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
      </button>
    </li>
  );
  return (
    <>
      {/* (Sideways on a short screen: him to the left, the list beside him, as the Season page does it.) */}
      <div className={arcade ? "ar-player" : undefined}>
      <div className="cr-hero" data-arcade={arcade}>
        {arcade && <ArcadePlace place="rays" c={colors.c} c2={colors.c2} />}
        <HisFigure kit={kit} save={save} colors={colors} page className="cr-hero-fig" />
        <div className="cr-hero-text" data-long={arcade && arch.name.length > 22 ? true : undefined}>
          <b>{ovrOf(kit, p)}</b>
          <h1>{arch.name}</h1>
          <p>
            {POS_LONG[p.pos]}, {p.age}
            <br />
            {feet(p.body.ht)}, {p.body.wt} lb
          </p>
        </div>
      </div>
      <div>
      <ul className="rx-panel rx-rows">
        {row("skills", "Skills", p.points || p.breaks ? `${p.points ? `${p.points} training ${p.points === 1 ? "point" : "points"}` : ""}${p.points && p.breaks ? ", " : ""}${p.breaks ? `${p.breaks} ceiling ${p.breaks === 1 ? "raise" : "raises"}` : ""} to place` : "Where every rating is, and how far it can go", p.points + p.breaks > 0)}
        {p.pie && row("pie", "Abilities", carriedNames(t, p))}
        {p.pie ? row("badges", "Badges", `${worn} on${free > 0 ? `, ${free} badge ${free === 1 ? "point" : "points"} to use` : ""}`, free > 0) : row("badges", "Badges", earned ? `${worn} worn, ${earned} earned` : "None yet. You earn them by doing the thing they're named for")}
        {row("moves", "Moves", "Which ones you use, and what opens the rest")}
        {row("look", "Look and gear", "Hair, build, tattoos, what you wear")}
        {arcade && row("clothes", "Street clothes", "What you wear in Park")}
        {canTool && row("retool", "Re-tool your build", "Once a year, before the first game", true)}
      </ul>
      {/* (Only where the new builder is the one he'd get.) */}
      {arcade && !p.open && <p className="mt-3 px-1 text-[13px] leading-snug text-muted-foreground">Made in the earlier builder, so he plays the way he always has{p.pie ? ", with one takeover" : ""}. Players you make now have two.</p>}
      <Wear v={p.wear} />
      </div>
      </div>
      {open === "skills" && <Skills kit={kit} p={p} put={put} onBack={() => setOpen(null)} />}
      {open === "pie" && p.pie && (
        <Page title="Abilities" onBack={() => setOpen(null)}>
          {p.open ? <OpenAbilities table={t} player={{ ...p, pie: p.pie }} {...(between ? { onChange: () => setOpen("abilities") } : {})} /> : <PieView table={t} player={{ ...p, pie: p.pie }} {...(between ? { onChange: () => setOpen("abilities") } : {})} />}
        </Page>
      )}
      {open === "abilities" && p.pie && p.open && (
        <Page title="Takeovers" onBack={() => setOpen("pie")} fill>
          <TakeoverStep
            table={t}
            engine={kit.engine}
            sport={p.sport}
            build={buildOf(p)}
            who={p}
            colors={colors}
            onBuild={() => undefined}
            today={p.now}
            picked={[p.pie.main, p.pie.also].filter((x): x is string => !!x)}
            onPick={([main, also]) => put({ ...p, pie: { ...p.pie!, ...(main ? { main } : {}), ...(also ? { also } : {}) }, ...(p.sport === "nba" && main ? { sig: main } : {}) })}
            foot={<NextButton onClick={() => setOpen("pie")}>Done</NextButton>}
          />
        </Page>
      )}
      {open === "abilities" && p.pie && !p.open && (
        <Page title="Choose your abilities" onBack={() => setOpen("pie")} foot={<button type="button" onClick={() => setOpen("pie")} className="rx-cta">Done</button>}>
          <AbilityPicker table={t} pie={p.pie} now={p.now} onPie={(pie) => put({ ...p, pie, ...(p.sport === "nba" ? { sig: abilitiesOf(t, pie).main.ability.id } : {}) })} />
        </Page>
      )}
      {open === "badges" && p.pie && <BadgeBoard table={t} defs={kit.engine.badges} p={p} stage={now.stage} feats={featsOf(save)} put={put} onBack={() => setOpen(null)} />}
      {open === "badges" && !p.pie && <Badges kit={kit} save={save} put={put} onBack={() => setOpen(null)} />}
      {open === "moves" && <Moves anims={kit.engine.anims} p={p} table={t} put={put} onBack={() => setOpen(null)} />}
      {open === "look" && (
        <Page title="Look and gear" onBack={() => setOpen(null)} fill foot={<button type="button" onClick={() => setOpen(null)} className="rx-cta">Done</button>}>
          <LookEditor player={p} colors={colors} gear={gearFor(kit.world.gear, save.facts, p.admin?.gear)} onLook={(look) => put({ ...p, look })} onGear={(gear) => put({ ...p, gear })} />
        </Page>
      )}
      {open === "clothes" && (
        <Suspense fallback={null}>
          <ClosetOf sport={p.sport} slot={save.slot} onClose={() => setOpen(null)} />
        </Suspense>
      )}
      {open === "retool" && (
        <Retool
          kit={kit}
          p={p}
          onBack={() => setOpen(null)}
          onSave={(b) => {
            // A ceiling that came down brings today's rating down with it.
            const nowR = Object.fromEntries(Object.entries(p.now).map(([k, v]) => [k, Math.min(v, b.ceil[k] ?? v)]));
            set({ ...save, player: { ...p, ceil: b.ceil, now: nowR }, story: { ...save.story, flags: { ...save.story.flags, retool: now.season } } });
            setOpen(null);
          }}
        />
      )}
    </>
  );
}

const carriedNames = (t: BuilderTable, p: CareerPlayer) => {
  const c = carried(t, p);
  return c ? `${c.main.ability.name}${c.also ? `, ${c.also.ability.name}` : ""} and ${c.second.ability.name}` : "";
};

function Wear({ v }: { v: number }) {
  const word = v < 20 ? "Fresh" : v < 40 ? "Fine" : v < 60 ? "Sore" : v < 80 ? "Worn down" : "Running on fumes";
  return (
    <div className="mt-4 px-1">
      <div className="flex justify-between text-[14px]">
        <span className="font-semibold">Your body: {word.toLowerCase()}</span>
        <span className="text-muted-foreground">{v < 40 ? "Nothing to worry about" : "Rest brings it down"}</span>
      </div>
      <div className="cr-wear" data-bad={v >= 60 ? "1" : undefined}>
        <i style={{ width: `${Math.max(3, v)}%` }} />
      </div>
    </div>
  );
}

function Skills({ kit, p, put, onBack }: { kit: Kit; p: CareerPlayer; put: (p: CareerPlayer) => void; onBack: () => void }) {
  const t = tableOf(kit, p)!;
  const [g, setG] = useState(t.groups[0]!.k);
  const [mode, setMode] = useState<"train" | "raise">(p.breaks && !p.points ? "raise" : "train");
  const group = t.groups.find((x) => x.k === g)!;
  const raise = mode === "raise" && p.breaks > 0;
  const arcade = useArcade();
  // (Arcade: the last points up to a ceiling are open to a man who has been playing well.)
  const open = arcade && kit.engine.growth.hand ? openTo(p, kit.engine) : p.ceil;
  const shut = Object.keys(p.now).some((k) => (open[k] ?? 0) < (p.ceil[k] ?? 0));
  /** What "Spend for me" did, until he leaves the page or spends something himself. */
  const [spent, setSpent] = useState<{ was: CareerPlayer; now: CareerPlayer } | null>(null);
  const can = arcade && p.points > 0 && !raise && spendTraining(t, p, open) !== p;
  return (
    <Page title="Skills" onBack={onBack}>
      {can && (
        <button type="button" className="rx-cta mb-3" onClick={() => { haptic("medium"); const next = spendTraining(t, p, open); setSpent({ was: p, now: next }); put(next); }}>
          Spend for me
        </button>
      )}
      {spent && (
        <div className="rx-panel mb-3 p-4" role="status">
          <p className="text-[15px] leading-snug">
            {spent.was.points - spent.now.points} {spent.was.points - spent.now.points === 1 ? "point" : "points"} spent. {movedBy(t, spent.was, spent.now).map((m) => `${m.name} ${m.from} to ${m.to}`).join(", ") || "No rating turned over yet: the work counts toward the next one."}
          </p>
          <button type="button" className="rx-alt mt-3" onClick={() => (haptic("light"), put(spent.was), setSpent(null))}>
            Undo
          </button>
        </div>
      )}
      {p.points + p.breaks > 0 && (
        <div className="mb-3">
          {p.breaks > 0 && p.points > 0 && <Pills label="Spend" value={mode} options={[{ v: "train", label: `Train (${p.points})` }, { v: "raise", label: `Raise a ceiling (${p.breaks})` }] as const} onPick={setMode} />}
          <p className="mt-2.5 text-[14px] leading-snug text-muted-foreground">{raise ? "A raise lets one skill go higher than you built it. You earned it. Tap a skill." : `${p.points} training ${p.points === 1 ? "point" : "points"}. Tap a skill to work on it. A point goes further where you have more room to grow.`}</p>
        </div>
      )}
      {arcade && kit.engine.growth.hand && (
        <div className="mb-3">
          <p className="flex justify-between text-[14px] font-semibold">
            <span>Your form</span>
            <span>{Math.round(formOf(p) * 100)} of 100</span>
          </p>
          <span className="cr-budget-bar mt-1 block">
            <i style={{ width: `${Math.round(formOf(p) * 100)}%` }} />
          </span>
          <p className="mt-1.5 text-[13px] leading-snug text-muted-foreground">
            {shut ? "Play your games well and you grow faster, and further. The last points only open when you're in form. What you have stays yours." : "You are playing well enough to reach every ceiling you have."}
          </p>
        </div>
      )}
      <Chips label="Group" value={g} options={t.groups.map((x) => ({ v: x.k, label: x.name }))} onPick={setG} />
      <ul className="rx-panel rx-rows mt-3">
        {[...group.attrs.filter((k) => !(p.open && isIdle(t, k))), ...(g === t.groups[0]!.k ? Object.keys(p.now).filter((k) => !attrsOf(t).includes(k)) : [])].map((k) => {
          const now = p.now[k] ?? 0;
          const ceil = p.ceil[k] ?? 0;
          const top = open[k] ?? ceil;
          const can = !t.attrName[k] ? false : raise ? raisedTo(t, p, k) > ceil : p.points > 0 && now < top;
          return (
            <li key={k}>
              <button type="button" disabled={!can} onClick={() => (haptic("light"), setSpent(null), put(raise ? breakthrough(p, k, t) : place(p, k, open)))} className="cr-skill">
                <span>
                  <b>{t.attrName[k] ?? "Feel for the game"}</b>
                  {arcade && !!t.attrName[k] && doesWhat(t, k) && <small>{doesWhat(t, k)}</small>}
                  <small>{!t.attrName[k] ? "Comes from playing and film" : raise ? (can ? `Ceiling ${ceil}, up ${raisedTo(t, p, k) - ceil}` : "As far as your build can go") : now >= ceil ? "At its ceiling" : now >= top ? `Better form opens ${ceil}` : top < ceil ? `Open to ${top}, can reach ${ceil}` : `Can reach ${ceil}`}</small>
                </span>
                <Bar now={now} ceil={ceil} />
                <strong>{now}</strong>
              </button>
            </li>
          );
        })}
      </ul>
    </Page>
  );
}

function Badges({ kit, save, put, onBack }: { kit: Kit; save: CareerSave; put: (p: CareerPlayer) => void; onBack: () => void }) {
  const p = save.player;
  const defs = kit.engine.badges.filter((d) => canHave(d, p) && !(p.pie && d.kind === "signature"));
  const groups = [...new Set(defs.map((d) => d.group))];
  const [g, setG] = useState(groups[0] ?? "");
  const [look, setLook] = useState<BadgeDef | null>(null);
  const max = badgeBudget(kit, save);
  const worn = p.loadouts[p.loadout] ?? [];
  const used = loadCost(worn, p, kit.engine.badges);
  const stage = kit.world.now(save.world, p).stage;
  const names = tableOf(kit, p)!.attrName;
  const arcade = useArcade();
  const [was, setWas] = useState<CareerPlayer | null>(null);
  const filled = arcade && defs.length ? fillLoadout(p, kit.engine.badges, stage, max) : p;
  if (!defs.length)
    return (
      <Page title="Badges" onBack={onBack}>
        <p className="text-[15px] text-muted-foreground">Badges aren't in for this sport yet.</p>
      </Page>
    );
  return (
    <Page title="Badges" onBack={onBack}>
      <Pills label="Loadout" value={p.loadout} options={[{ v: 0, label: "Loadout 1" }, { v: 1, label: "Loadout 2" }] as const} onPick={(loadout) => put({ ...p, loadout })} />
      <div className="cr-budget">
        <span>
          <b>{max - used}</b> of {max} badge points free
        </span>
        <span className="cr-budget-bar">
          <i style={{ width: `${(used / max) * 100}%` }} />
        </span>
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
      <Chips label="Kind" value={g} options={groups.map((x) => ({ v: x, label: KIND[x] ?? x }))} onPick={setG} />
      <div className="cr-badges">
        {defs.filter((d) => d.group === g).map((d) => {
          const b = p.badges[d.id] ?? { xp: 0, tier: 0 };
          const next = d.tiers[b.tier];
          const from = b.tier ? d.tiers[b.tier - 1]!.xp : 0;
          const part = next ? Math.min(1, (b.xp - from) / Math.max(1, next.xp - from)) : 1;
          return (
            <button key={d.id} type="button" onClick={() => setLook(d)} data-on={worn.includes(d.id) || p.sig === d.id ? "1" : undefined} data-tier={b.tier}>
              <i className="cr-gem cr-gem-lg" data-tier={b.tier} aria-hidden />
              <b>{d.name}</b>
              <small>{b.tier ? RARITIES[b.tier - 1] : "Not earned"}</small>
              {arcade && <small className="cr-badge-does">{d.note}</small>}
              <span className="cr-mini">
                <i style={{ width: `${part * 100}%` }} />
              </span>
            </button>
          );
        })}
      </div>
      {look && (() => {
        const b = p.badges[look.id] ?? { xp: 0, tier: 0 };
        const next = look.tiers[b.tier];
        const on = worn.includes(look.id);
        const cost = b.tier ? look.cost[b.tier - 1]! : 0;
        const held = next && b.xp >= next.xp && tierFor(look, p, b.xp, stage, new Set()) <= b.tier;
        return (
          <Sheet title={look.name} onClose={() => setLook(null)}>
            <p className="text-[15px] leading-snug">{look.note}</p>
            <p className="mt-1 text-[14px] text-muted-foreground">Grows when you: {look.earn.charAt(0).toLowerCase() + look.earn.slice(1)}.</p>
            <ul className="rx-panel rx-rows mt-4">
              {look.tiers.map((x, i) => (
                <li key={i} className={`flex min-h-12 items-center gap-3 px-4 py-2 text-[14px] ${i < b.tier ? "" : "text-muted-foreground"}`}>
                  <i className="cr-gem" data-tier={i + 1} aria-hidden />
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold">{RARITIES[i]}</span>
                    <span className="block text-[13px]">{x.text}</span>
                  </span>
                  <span className="text-right text-[12px]">{Object.entries(x.need).map(([k, v]) => <span key={k} className={`block ${(p.now[k] ?? 0) >= v ? "" : "text-foreground"}`}>{names[k] ?? k} {v}</span>)}</span>
                </li>
              ))}
            </ul>
            {held && <p className="mt-3 text-[14px]">You've done enough for {RARITIES[b.tier as 0 | 1 | 2 | 3 | 4]}. {b.tier === 4 ? "It takes the pros, and a night people remember." : "Your ratings have to catch up."}</p>}
            {look.kind === "signature" && (
              <>
                <p className="mt-3 text-[14px] text-muted-foreground">Your one signature ability. It costs no badge points and comes alive when you're hot.</p>
                <button type="button" disabled={!b.tier} onClick={() => (haptic("light"), put(p.sig === look.id ? (({ sig: _, ...rest }) => rest)(p) as CareerPlayer : { ...p, sig: look.id }), setLook(null))} className={`${p.sig === look.id ? "rx-alt" : "rx-cta"} mt-4`}>
                  {!b.tier ? "Not earned yet" : p.sig === look.id ? "Stop using it" : "Make it your signature"}
                </button>
              </>
            )}
            {look.kind === "skill" && (
              <button type="button" disabled={!b.tier || (!on && used + cost > max)} onClick={() => (haptic("light"), put(toggleBadge(p, look.id, kit.engine.badges, max)), setLook(null))} className={`${on ? "rx-alt" : "rx-cta"} mt-4 disabled:opacity-40`}>
                {!b.tier ? "Not earned yet" : on ? "Take it off" : used + cost > max ? `Needs ${cost} points` : `Wear it (${cost} ${cost === 1 ? "point" : "points"})`}
              </button>
            )}
            {look.kind === "character" && <p className="mt-3 text-[14px] text-muted-foreground">Character badges are always on.</p>}
          </Sheet>
        );
      })()}
    </Page>
  );
}

/** Why a move is locked: his archetype never gets it, or what he still needs. */
function lockedBy(a: AnimSet, p: CareerPlayer, t: BuilderTable): string {
  if (!sliceOk(a, p.pie)) return `Not for your archetype. It takes a build with ${a.slice!.any.map((k) => [...t.pies.skill, ...t.pies.body].find((s) => s.k === k)?.name.toLowerCase()).filter(Boolean).join(" or ")} at ${a.slice!.pct}%`;
  const size = [a.body?.minHt ? `${feet(a.body.minHt)} or taller` : "", a.body?.maxHt ? `${feet(a.body.maxHt)} or shorter` : "", a.body?.maxWt ? `${a.body.maxWt} lb or less` : ""].filter(Boolean);
  // One rating short: where it opens, and where he is.
  const miss = Object.entries(a.need).filter(([k, v]) => (p.now[k] ?? 0) < v);
  if (p.pie?.open && miss.length) return `Opens at ${miss.map(([k, v]) => `${v} ${(t.attrName[k] ?? k).toLowerCase()} (he's at ${p.now[k] ?? 0})`).join(" and ")}${p.anims[a.slot] === a.id ? ". You picked this one" : ""}`;
  return `Needs ${[...Object.entries(a.need).map(([k, v]) => `${t.attrName[k] ?? k} ${v}`), ...size].join(", ")}`;
}

function Moves({ anims: every, p, table: t, put, onBack }: { anims: AnimSet[]; p: CareerPlayer; table: BuilderTable; put: (p: CareerPlayer) => void; onBack: () => void }) {
  const arcade = useArcade();
  // Football's sets say who they're for: a quarterback never sees a pass rusher's moves.
  const anims = every.filter((a) => { const who = (a as AnimSet & { positions?: string[] }).positions; return !who || who.includes(p.pos); });
  const slots = [...new Map(anims.map((a) => [a.slot, a.slotName])).entries()];
  return (
    <Page title="Moves" onBack={onBack}>
      {!slots.length && <p className="text-[15px] text-muted-foreground">Moves aren't in for this sport yet.</p>}
      {slots.map(([slot, name]) => {
        const list = anims.filter((a) => a.slot === slot);
        const want = list.find((a) => a.id === p.anims[slot]);
        const cur = want && (animOpen(want, p) || !p.pie?.open) ? want.id : p.pie?.open && want ? [...list].filter((a) => animOpen(a, p)).sort((x, y) => Object.values(y.need).reduce((n, v) => n + v, 0) - Object.values(x.need).reduce((n, v) => n + v, 0))[0]?.id : (p.anims[slot] ?? list.find((a) => animOpen(a, p))?.id);
        return (
          <section key={slot} className="mb-5">
            <h2 className="rx-h !mb-2 !mt-0">{name}</h2>
            {arcade && moveSays(slot, cur) && <p className="-mt-1 mb-2 text-[13px] leading-snug text-muted-foreground">{moveSays(slot, cur)}</p>}
            <ul className="rx-panel rx-rows">
              {list.map((a) => {
                const ok = animOpen(a, p);
                return (
                  <li key={a.id}>
                    <button type="button" disabled={!ok} onClick={() => (haptic("light"), put({ ...p, anims: { ...p.anims, [slot]: a.id } }))} className="rx-row disabled:opacity-55">
                      <span className="min-w-0 flex-1">
                        <span className="block text-[15px] font-semibold">{a.name}</span>
                        {!ok && <span className="block text-[13px] text-muted-foreground">{lockedBy(a, p, t)}</span>}
                      </span>
                      {ok ? <i className="cr-check" data-on={cur === a.id ? "1" : undefined} aria-hidden /> : <Lock className="h-4 w-4 text-muted-foreground" aria-hidden />}
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}
    </Page>
  );
}

function Retool({ kit, p, onBack, onSave }: { kit: Kit; p: CareerPlayer; onBack: () => void; onSave: (b: Build) => void }) {
  const t = tableOf(kit, p)!;
  const was: Build = buildOf(p);
  const [b, setB] = useState<Build>(was);
  const moved = Math.round(attrsOf(t).reduce((n, k) => n + Math.max(0, t.cost(k, b.ceil[k] ?? 0, p.ceil[k] ?? 0, p.body)), 0));
  const same = attrsOf(t).every((k) => b.ceil[k] === p.ceil[k]);
  return (
    <Page
      title="Re-tool"
      onBack={onBack}
      fill
      foot={
        <button
          type="button"
          disabled={same}
          onClick={async () => {
            if (await askConfirm({ title: "Change your build?", description: "This is your one re-tool until next year. Any rating above a ceiling you lowered comes down with it.", confirmLabel: "Change it" })) onSave(b);
          }}
          className="rx-cta disabled:opacity-40"
        >
          Change my build
        </button>
      }
    >
      <p className="mb-2 text-[14px] leading-snug text-muted-foreground">Take points out of one skill and put them in another. You can move {retoolPoints(t, was)} this year.</p>
      <SkillSliders table={t} build={b} onChange={setB} floor={(n) => retoolOk(t, was, n)} budget={{ label: "points to move", left: retoolPoints(t, was) - moved }} />
    </Page>
  );
}
