// Drawings only, for Cory (docs/career/builder-open.md): the open builder at phone size, side by side. The pie is the result, not the rule.
// Limits and badge marks are the game's own; the rest is an example. builder-open-mock.html?arcade=1 ; pictures by scripts/career-review/mock.ts open
import "@/styles.css";
import type { CSSProperties, ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { Figure } from "@/components/career/figure";
import { PieChart } from "@/components/career/pie";
import { Emblem } from "@/components/career/takeover";
import type { BadgeDef, BuilderTable } from "@/lib/career/contract";
import { BADGES as HBADGES } from "@/lib/career/nba/engine/badges";
import { TABLES } from "@/lib/career/nba/engine/tables";
import { BADGES as FBADGES } from "@/lib/career/nfl/engine/badges";
import { tables } from "@/lib/career/nfl/engine/tables";

const FB = new URLSearchParams(location.search).get("sport") === "nfl";
const t = (FB ? tables().WR : TABLES.SG) as BuilderTable;
const BADGES = (FB ? FBADGES : HBADGES) as BadgeDef[];
const look = { skin: "#8d5a3c", head: "a", face: {}, hair: { style: "twists", color: "#15110f" }, beard: { style: "goatee", color: "#15110f" }, shape: {}, tattoos: {} };
const man = (id: string, ht: number, wt: number, arm = ht + 4) => ({ id, last: "Rivers", num: FB ? "11" : "7", sport: FB ? "nfl" : "nba", body: { ht, wt, arm, hand: "right" }, look, gear: { home: {} } }) as never;
const COLORS = { c: "#22201d", c2: "#d9b45b", word: "CAREER" };
const dim = "var(--muted-foreground)", line = "color-mix(in oklab, var(--foreground) 11%, transparent)", soft = "color-mix(in oklab, var(--foreground) 6%, transparent)", more = "color-mix(in oklab, var(--foreground) 13%, transparent)";
const big: CSSProperties = { fontFamily: "var(--font-display)", fontWeight: 400, lineHeight: 0.9, margin: 0 };
const pie = (i: number) => `var(--pie-${i + 1})`;
const row: CSSProperties = { display: "flex", alignItems: "center" };
const Phone = ({ title, right, foot, children }: { title: string; right?: string; foot: ReactNode; children: ReactNode }) => (
  <div style={{ position: "relative", width: 390, height: 844, overflow: "hidden", background: "var(--background)", borderRadius: 28, boxShadow: `0 0 0 1px ${line}` }}>
    <div style={{ display: "grid", gridTemplateColumns: "44px 1fr 44px", alignItems: "center", height: 54, padding: "0 12px" }}>
      <span style={{ display: "grid", placeItems: "center", width: 44, height: 44, borderRadius: 22, background: soft, fontSize: 20 }}>‹</span>
      <b style={{ textAlign: "center", fontSize: 16 }}>{title}</b>
      <span style={{ textAlign: "right", fontSize: 13, color: dim }}>{right}</span>
    </div>
    {children}
    <div style={{ position: "absolute", left: 14, right: 14, bottom: 16 }}>{foot}</div>
  </div>
);
const Man = ({ id, ht, wt, arm, h, left = 0 }: { id: string; ht: number; wt: number; arm?: number; h: number; left?: number }) => (
  <div style={{ position: "absolute", inset: `0 0 auto ${left}px`, height: h, display: "flex" }}><Figure player={man(id, ht, wt, arm)} colors={COLORS} className="h-full w-full flex-1" /></div>
);
const Gem = ({ n, s = 1 }: { n: number; s?: number }) => <i className="cr-gem" data-tier={n} style={{ transform: `scale(${s})`, margin: `${(s - 1) * 13}px ${(s - 1) * 12}px` }} />;
/** The one line that says what this step decides. */
const Why = ({ children }: { children: ReactNode }) => <p style={{ margin: "0 16px 10px", fontSize: 14, lineHeight: 1.35, color: dim, textAlign: "center" }}>{children}</p>;
const cut = (list: BuilderTable["pies"]["skill"], c: number[]) => Object.fromEntries(list.map((s, k) => [s.k, c[k]!]));
const Next = ({ children }: { children: ReactNode }) => <button className="rx-cta">{children}</button>;
const Tick = ({ on, children, small }: { on?: boolean; children: ReactNode; small?: string }) => (
  <span style={{ display: "grid", placeItems: "center", alignContent: "center", minHeight: 54, borderRadius: 16, background: soft, boxShadow: on ? "inset 0 0 0 2px var(--foreground)" : "none", fontSize: 15, fontWeight: 650 }}>{children}{small && <small style={{ fontSize: 12, fontWeight: 500, color: dim }}>{small}</small>}</span>
);
const POS = FB ? ["QB", "RB", "WR", "TE", "EDGE", "LB", "CB", "S"] : ["PG", "SG", "SF", "PF", "C"];
const WHERE: Record<string, string> = { QB: "Quarterback", RB: "Running back", WR: "Receiver", TE: "Tight end", EDGE: "Pass rusher", LB: "Linebacker", CB: "Corner", S: "Safety", PG: "Point guard", SG: "Shooting guard", SF: "Small forward", PF: "Power forward", C: "Center" };
const BODY = FB ? { ht: 74, wt: 205, arm: 33, hand: "right" as const } : { ht: 76, wt: 190, arm: 80, hand: "right" as const };

// 1 ---------------------------------------------------------------- position and hand
const Start = () => (
  <Phone title="Position" foot={<div style={{ display: "grid", gap: 10 }}><Next>Next: his skills</Next><p style={{ textAlign: "center", fontSize: 14, color: dim }}>In a hurry? <b style={{ color: "var(--foreground)" }}>Start from a style</b></p></div>}>
    <Why>Where he plays sets his job and how tall he can be.</Why>
    <div style={{ position: "relative", height: 318 }}><Man id="s1" {...BODY} h={318} /></div>
    <div style={{ display: "grid", gap: 14, padding: "10px 14px" }}>
      <div style={{ display: "grid", gridTemplateColumns: `repeat(${FB ? 4 : 3}, 1fr)`, gap: 7 }}>{POS.map((p) => <Tick key={p} on={p === t.pos} {...(FB ? {} : { small: WHERE[p]! })}>{p}</Tick>)}</div>
      <div><b style={{ fontSize: 14 }}>Hand</b><div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 7, marginTop: 6 }}><Tick>Left</Tick><Tick on>Right</Tick></div></div>
    </div>
  </Phone>
);

// 2, 3 ------------------------------------------------------------- the two pies
const SKILL = FB ? [36, 12, 32, 20] : [30, 42, 14, 9, 5], PHYS = FB ? [40, 28, 20, 12] : [32, 40, 10, 18];
const CUTS = FB ? [[36, 12, 32, 20], [50, 20, 15, 15], [15, 50, 20, 15], [20, 15, 50, 15], [15, 20, 15, 50], [30, 40, 15, 15], [25, 25, 25, 25], [40, 15, 15, 30]] : [[30, 42, 14, 9, 5], [50, 15, 15, 12, 8], [12, 50, 14, 14, 10], [12, 15, 50, 13, 10], [10, 15, 10, 50, 15], [12, 34, 10, 36, 8], [20, 20, 20, 20, 20], [35, 12, 35, 10, 8]];
const PCUTS = FB ? [[40, 28, 20, 12], [55, 15, 15, 15], [15, 15, 55, 15], [15, 15, 15, 55], [25, 25, 25, 25]] : [[32, 40, 10, 18], [55, 15, 15, 15], [15, 15, 55, 15], [15, 15, 15, 55], [25, 25, 25, 25]];
/** What a slice does to a price: half off at the biggest, half again at the smallest. */
const off = (pct: number, n: number) => { const x = (pct * n) / 100; return x >= 1 ? -Math.round(Math.min(30, (x - 1) * 26)) : Math.round((1 - x) * 40); };
const PieStep = ({ skill }: { skill: boolean }) => {
  const list = skill ? t.pies.skill : t.pies.body, c = skill ? SKILL : PHYS, order = c.map((p, i) => ({ p, i })).sort((a, b) => b.p - a.p);
  return (
    <Phone title={skill ? "Skill pie" : "Physical pie"} right="Undo" foot={<Next>{skill ? "Next: his body's strengths" : "Next: his ratings"}</Next>}>
      <Why>{skill ? "A big slice makes those skills cheaper and earns more badge points there. Nothing gets locked." : "The same for his legs and strength: big slices are cheap to raise, small ones cost more."}</Why>
      <div style={{ display: "grid", placeItems: "center", height: 236 }}><div style={{ width: 226 }}><PieChart slices={list} cut={cut(list, c)} lead={order.slice(0, 2).map((x) => list[x.i]!.k)} label="His pie" /></div></div>
      <div style={{ display: "grid", gap: 5, padding: "8px 14px 0" }}>
        {order.map(({ p, i }, n) => {
          const o = off(p, list.length);
          return (
            <div key={i} style={{ ...row, gap: 9, minHeight: 44, padding: "0 12px", borderRadius: 14, background: soft, fontSize: 15 }}>
              <i style={{ width: 11, height: 11, borderRadius: 6, background: pie(i) }} /><b>{list[i]!.name}</b>
              {n < 2 && skill && <small style={{ fontSize: 12, color: dim }}>{n ? "second skill" : "main skill"}</small>}
              <span style={{ marginLeft: "auto", fontSize: 13, color: o <= 0 ? "var(--success)" : dim }}>{o === 0 ? "Usual price" : o < 0 ? `${-o}% cheaper` : `${o}% dearer`}</span>
              <b style={{ minWidth: 36, textAlign: "right" }}>{p}%</b>
            </div>
          );
        })}
      </div>
      <div style={{ padding: "12px 14px 0" }}>
        <b style={{ fontSize: 14 }}>{skill ? "Other cuts" : "Other cuts"}</b> <small style={{ fontSize: 13, color: dim }}>or drag a slice</small>
        <div style={{ display: "flex", gap: 8, marginTop: 7 }}>
          {(skill ? CUTS : PCUTS).map((x, n) => <div key={n} style={{ flex: "none", width: 66, padding: 8, borderRadius: 16, background: soft, boxShadow: n ? "none" : "inset 0 0 0 2px var(--foreground)" }}><PieChart slices={list} cut={cut(list, x)} lead={[]} label="A cut" /></div>)}
        </div>
      </div>
    </Phone>
  );
};

// 4 ---------------------------------------------------------------- ratings
const R: Record<string, number> = FB
  ? { spd: 91, acc: 88, agi: 84, str: 62, awr: 66, rte: 86, rel: 80, cth: 83, cit: 88, yac: 78, elu: 72, bsc: 64 }
  : { cls: 58, lay: 81, dnk: 87, pst: 38, mid: 84, tp: 90, ft: 88, hnd: 78, swb: 77, pac: 60, vsn: 62, idf: 44, pdf: 70, stl: 61, blk: 52, orb: 45, drb: 50, spd: 86, acc: 86, vrt: 89, str: 50, sta: 80 };
const LO = 35, at = (v: number) => `${((v - LO) / (99 - LO)) * 100}%`, RATE = ["", "Bronze", "Silver", "Gold", "Elite", "Legend"];
interface Row { k: string; badge: string; cost: number; was: number; does: string; opens?: string }
const ROWS: Row[] = FB
  ? [{ k: "spd", badge: "breakaway", cost: 6, was: 9, does: "How fast he runs once he's going" }, { k: "rte", badge: "route", cost: 5, was: 6, does: "How open he gets when he cuts" }, { k: "cit", badge: "contested", cost: 5, was: 7, does: "Catches with a man on him" }, { k: "cth", badge: "hands", cost: 5, was: 4, does: "Catches when he's open" }]
  : [{ k: "tp", badge: "limitless", cost: 5, was: 8, does: "Threes go in more" }, { k: "mid", badge: "middy", cost: 3, was: 4, does: "Pull-ups and jumpers inside the line go in more" }, { k: "dnk", badge: "posterizer", cost: 4, was: 5, does: "Dunks from further out, and over people", opens: "Windmill dunks" }, { k: "idf", badge: "", cost: 4, was: 3, does: "Shots near him at the rim miss more" }];
const Slider = ({ k, badge, cost, was, does, opens }: Row) => {
  const v = R[k]!, max = t.max(k, BODY), one = BADGES.find((b) => b.id === badge), tiers = one ? one.tiers.map((x, n) => ({ v: x.need[k] ?? 0, tier: n + 1 })).filter((m) => m.v) : [];
  const next = tiers.find((m) => m.v > v), i = Math.max(0, t.pies.skill.findIndex((s) => s.attrs.includes(k))), c = t.pies.skill.some((s) => s.attrs.includes(k)) ? pie(i) : "var(--primary)";
  return (
    <div style={{ padding: "6px 12px 7px", borderRadius: 16, background: soft }}>
      <div style={row}><span style={{ fontSize: 15, fontWeight: 650 }}>{t.attrName[k]}</span><b style={{ ...big, marginLeft: 9, fontSize: 30 }}>{v}</b></div>
      <p style={{ marginTop: 1, fontSize: 13, color: dim }}>{does}</p>
      <div style={{ position: "relative", height: 34, marginTop: -3 }}>
        <i style={{ position: "absolute", left: 0, right: 0, top: 21, height: 7, borderRadius: 4, background: more }} />
        <i style={{ position: "absolute", left: at(max), right: 0, top: 21, height: 7, background: "repeating-linear-gradient(135deg, var(--background) 0 3px, transparent 3px 6px)" }} />
        <i style={{ position: "absolute", left: 0, width: at(v), top: 21, height: 7, borderRadius: 4, background: c }} />
        {tiers.map((m) => <span key={m.tier} style={{ position: "absolute", left: at(m.v), top: -1, marginLeft: -12, opacity: m.v <= v ? 1 : 0.55 }}><Gem n={m.tier} s={0.62} /></span>)}
        <i style={{ position: "absolute", left: at(v), top: 14, width: 21, height: 21, marginLeft: -10, borderRadius: 11, background: "var(--foreground)", boxShadow: "0 1px 6px #0008" }} />
      </div>
      <div style={{ ...row, fontSize: 13, color: dim }}>
        <span style={{ color: "var(--foreground)" }}>{opens ? <><b>3 more:</b> {opens}</> : next && one ? <><b>{next.v - v} more:</b> {RATE[next.tier]} {one.name}</> : "No badge here for him"}</span>
        <span style={{ marginLeft: "auto" }}>Next costs <b style={{ color: cost < was ? "var(--success)" : "var(--foreground)" }}>{cost}</b>, usually {was}</span>
      </div>
    </div>
  );
};
const NAME = FB ? "Speedy High-Pointing Route Runner" : "Bouncy High-Flying Sharpshooter";
const Head = ({ id, ovr, name = NAME }: { id: string; ovr: string; name?: string }) => (
  <div style={{ position: "relative", height: 134 }}>
    <Man id={id} {...BODY} h={134} left={196} />
    <div style={{ position: "relative", padding: "2px 0 0 16px", width: 226 }}><p style={{ ...big, fontSize: 54 }}>{ovr}<span style={{ fontSize: 22, color: dim }}> / 95</span></p><h2 style={{ ...big, fontSize: 23, marginTop: 7 }}>{name}</h2></div>
  </div>
);
/** What the last change did, in things he'd notice. */
const Did = ({ up, down, note }: { up: [string, string, string]; down?: [string, string, string]; note?: string }) => (
  <div style={{ padding: "9px 12px", borderRadius: 16, background: "color-mix(in oklab, var(--primary) 16%, var(--background))", fontSize: 14 }}>
    <div style={row}><span>{up[0]}</span><span style={{ marginLeft: "auto", fontVariantNumeric: "tabular-nums" }}>{up[1] && <span style={{ color: dim }}>{up[1]} → </span>}<b style={{ color: "var(--success)" }}>{up[2]}</b></span></div>
    {down && <div style={{ ...row, marginTop: 3 }}><span>{down[0]}</span><span style={{ marginLeft: "auto", fontVariantNumeric: "tabular-nums" }}><span style={{ color: dim }}>{down[1]} → </span><b style={{ color: "var(--destructive)" }}>{down[2]}</b></span></div>}
    {note && <p style={{ marginTop: 3, fontSize: 13, color: dim }}>{note}</p>}
  </div>
);
const Ratings = () => (
  <Phone title="Ratings" right="Undo" foot={<Next>Next: his size</Next>}>
    <Head id="s4" ovr="91" />
    <Why>Spend your points where you want. Your pies set the prices.</Why>
    <div style={{ padding: "0 14px" }}>
      <div style={{ ...row, gap: 10, margin: "0 2px 7px" }}><b style={{ ...big, fontSize: 32, color: "var(--primary)" }}>64</b><span style={{ fontSize: 14 }}>points left</span><span style={{ marginLeft: "auto", display: "grid", placeItems: "center", height: 44, padding: "0 14px", borderRadius: 14, background: soft, fontSize: 14, fontWeight: 650 }}>{FB ? "Receiver" : "Scoring"} ▾</span></div>
      <Did up={FB ? ["Top speed", "17.1 mph", "17.9 mph"] : ["Open threes that go in", "41 of 100", "44 of 100"]} note={FB ? "You just raised speed 88 to 91." : "You just raised three-point 80 to 90."} />
      <div style={{ display: "grid", gap: 5, marginTop: 6, height: 404, overflow: "hidden", maskImage: "linear-gradient(#000 88%, transparent)" }}>{ROWS.map((x) => <Slider key={x.k} {...x} />)}</div>
    </div>
  </Phone>
);

// 5 ---------------------------------------------------------------- body
const WAS = BODY, NOW = FB ? { ht: 76, wt: 222, arm: 34, hand: "right" as const } : { ht: 78, wt: 214, arm: 84, hand: "right" as const };
const moved = Object.keys(R).map((k) => ({ k, a: Math.round(t.max(k, WAS)), b: Math.round(t.max(k, NOW)) })).sort((x, y) => Math.abs(y.b - y.a) - Math.abs(x.b - x.a));
const Limits = ({ up }: { up: boolean }) => (
  <div style={{ padding: "10px 13px", borderRadius: 18, background: soft }}>
    <b style={{ fontSize: 14, color: up ? "var(--success)" : "var(--destructive)" }}>{up ? "Can go higher" : "Can't go as high"}</b>
    {moved.filter((m) => (up ? m.b > m.a : m.b < m.a)).slice(0, 4).map((m) => <div key={m.k} style={{ ...row, marginTop: 6, fontSize: 14 }}><span>{t.attrName[m.k]!.replace("Offensive", "Off.").replace("Defensive", "Def.").replace("Interior", "Inside").replace("Contested catch", "Tough catches")}</span><span style={{ marginLeft: "auto", fontVariantNumeric: "tabular-nums" }}><span style={{ color: dim }}>{m.a}</span> <b>{m.b}</b></span></div>)}
  </div>
);
const Size = ({ n, v, x, was, does }: { n: string; v: string; x: number; was: number; does: string }) => (
  <div>
    <div style={{ ...row, gap: 8, fontSize: 15 }}><b>{n}</b><small style={{ fontSize: 13, color: dim }}>{does}</small><b style={{ marginLeft: "auto" }}>{v}</b></div>
    <div style={{ position: "relative", height: 26 }}>
      <i style={{ position: "absolute", left: 0, right: 0, top: 10, height: 6, borderRadius: 3, background: more }} /><i style={{ position: "absolute", left: `${was}%`, top: 6, width: 3, height: 14, borderRadius: 2, background: dim }} />
      <i style={{ position: "absolute", left: `${x}%`, top: 1, width: 24, height: 24, marginLeft: -12, borderRadius: 12, background: "var(--foreground)" }} />
    </div>
  </div>
);
const Shape = () => (
  <Phone title="Size" right="Undo" foot={<Next>Next: his moves</Next>}>
    <Why>His body is the only thing that limits a rating.</Why>
    <div style={{ position: "relative", height: 252 }}><Man id="s5" {...NOW} h={252} /></div>
    <div style={{ display: "grid", gap: 9, padding: "4px 14px 0" }}>
      <Size n="Height" v={FB ? `6'4"` : `6'6"`} x={FB ? 78 : 84} was={56} does={FB ? "reach against quickness" : "size against quickness"} />
      <Size n="Weight" v={FB ? "222 lb" : "214 lb"} x={FB ? 58 : 40} was={FB ? 36 : 20} does="strength against speed" />
      <Size n={FB ? "Arms" : "Wingspan"} v={FB ? `34"` : `7'0"`} x={78} was={56} does={FB ? "high balls" : "defense against shooting"} />
      <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 6 }}>{["Slim", "Athletic", "Strong", "Heavy"].map((n, i) => <span key={n} style={{ display: "grid", placeItems: "center", height: 44, borderRadius: 14, fontSize: 14, fontWeight: 600, background: soft, boxShadow: i === 1 ? "inset 0 0 0 2px var(--foreground)" : "none" }}>{n}</span>)}</div>
      <p style={{ fontSize: 13, color: dim, textAlign: "center", marginTop: -3 }}>His build is only how he looks.</p>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}><Limits up /><Limits up={false} /></div>
    </div>
  </Phone>
);

// 6 ---------------------------------------------------------------- moves
type Slot = [string, string, [string, string?][]];
const SLOTS: Slot[] = FB
  ? [["Juke", "Makes tacklers miss", [["Dead leg"], ["Quick cut"], ["Hesitation", "18 more elusive"]]], ["Catch", "", [["High point"], ["Two hands"], ["One hand", "3 more catching"]]], ["Spin", "", [["Tight spin"], ["Basic spin"], ["Jump spin", "6 more agility"]]], ["Release", "", [["Speed release"], ["Hand swipe"], ["Double move"]]]]
  : [["Jump shot", "Quicker is harder to block", [["Quick Release"], ["Textbook"], ["Lightning Release", "2 more mid-range"]]], ["Dribbling", "Gets past his man", [["Shifty"], ["Fundamental"], ["Elite Handles", "12 more ball handle"]]], ["Dunks", "", [["Tomahawk"], ["Two-Hand Power", "12 more strength"], ["Windmill", "3 more dunking"]]], ["Lay-ups", "", [["Euro Step"], ["Finger Roll"], ["Reverse", "5 more lay-up"]]]];
const Pick = ({ list }: { list: [string, string?][] }) => (
  <div style={{ display: "flex", gap: 7, marginTop: 6, marginRight: -14, overflow: "hidden" }}>
    {list.map(([m, need], i) => <span key={m} style={{ flex: "none", display: "grid", alignContent: "center", minWidth: 116, height: 56, padding: "0 13px", borderRadius: 16, background: soft, boxShadow: i ? "none" : "inset 0 0 0 2px var(--foreground)", fontSize: 14, fontWeight: 650, color: need ? dim : "var(--foreground)" }}>{m}{need && <small style={{ fontSize: 12, fontWeight: 500 }}>{need}</small>}</span>)}
  </div>
);
const Moves = () => (
  <Phone title="Moves" right="Undo" foot={<Next>Next: his takeovers</Next>}>
    <Head id="s6" ovr="93" />
    <Why>Your ratings open these. Pick the ones he uses.</Why>
    <div style={{ padding: "0 14px" }}>
      {SLOTS.map(([n, w, list], i) => <div key={n} style={{ marginTop: i ? 10 : 0 }}><b style={{ fontSize: 14 }}>{n}</b> {w && <small style={{ fontSize: 13, color: dim }}>{w}</small>}<Pick list={list} /></div>)}
      <div style={{ marginTop: 15, paddingTop: 11, borderTop: `1px solid ${line}` }}><b style={{ fontSize: 14 }}>When he scores</b> <small style={{ fontSize: 13, color: dim }}>only looks, changes nothing</small><Pick list={FB ? [["Spike"], ["Flex"], ["Salute"]] : [["Quiet Now"], ["Three to the Sky"], ["The Shrug"]]} /></div>
    </div>
  </Phone>
);

// 7 ---------------------------------------------------------------- takeovers
const TK: [number, "main" | "alt" | "pure", number][] = FB ? [[0, "main", 3], [2, "main", 3], [2, "alt", 3], [3, "main", 2]] : [[1, "main", 4], [1, "alt", 4], [0, "alt", 3], [0, "main", 3]];
const ab = ([i, w]: (typeof TK)[number]) => { const s = t.pies.skill[i]!; return { i, ...(w === "main" ? s.main : s.alt![w === "alt" ? "main" : "pure"]) }; };
const PickTake = ({ which, a, tier, on }: { which?: string; a: ReturnType<typeof ab>; tier: number; on?: boolean }) => (
  <div style={{ ...row, gap: 12, minHeight: 74, padding: "8px 13px", borderRadius: 18, background: on ? `color-mix(in oklab, ${pie(a.i)} 17%, var(--background))` : soft, boxShadow: on ? `inset 0 0 0 2px ${pie(a.i)}` : "none" }}>
    <span style={{ width: 48, flex: "none" }}><Emblem icon={a.icon} i={a.i} solid={!!on} /></span>
    <span style={{ flex: 1 }}>{which && <small style={{ display: "block", fontSize: 12, color: dim }}>{which}</small>}<b style={{ fontSize: 16 }}>{a.name}</b><small style={{ display: "block", fontSize: 13, lineHeight: 1.3, color: dim }}>{a.note}</small></span>
    <Gem n={tier} s={0.85} />
  </div>
);
const Takes = () => (
  <Phone title="Takeovers" right="Undo" foot={<Next>Next: see him finished</Next>}>
    <Why>Good plays fill them. Tap one when you want it.</Why>
    <div style={{ position: "relative", height: 218 }}>
      <div style={{ position: "absolute", left: "50%", bottom: 0, width: 230, height: 72, transform: "translateX(-50%)", borderRadius: "50%", background: `radial-gradient(closest-side, color-mix(in oklab, ${pie(ab(TK[0]!).i)} 70%, transparent), transparent)` }} />
      <Man id="s7" {...BODY} h={218} />
    </div>
    <div style={{ display: "grid", gap: 7, padding: "10px 14px 0" }}>
      <PickTake which="First" a={ab(TK[0]!)} tier={TK[0]![2]} on /><PickTake which="Second" a={ab(TK[FB ? 1 : 2]!)} tier={TK[FB ? 1 : 2]![2]} on />
      <Did up={[t.effects(ab(TK[0]!).id, TK[0]![2])[0]!.label + ", while it's on", "", t.effects(ab(TK[0]!).id, TK[0]![2])[0]!.v]} />
      <b style={{ fontSize: 14, marginTop: 3 }}>Also open to him</b>
      <PickTake a={ab(TK[FB ? 2 : 1]!)} tier={TK[FB ? 2 : 1]![2]} /><PickTake a={ab(TK[3]!)} tier={TK[3]![2]} />
    </div>
  </Phone>
);

// 8 ---------------------------------------------------------------- against the build he started from
const VS: [string, string, string, boolean][] = FB
  ? [["Top speed", "16.0 mph", "17.9 mph", true], ["Catches with a man on him", "44 of 100", "52 of 100", true], ["Tackles he breaks", "21 of 100", "15 of 100", false]]
  : [["Open threes that go in", "38 of 100", "44 of 100", true], ["Dunks a game", "1.4", "3.1", true], ["Rebounds a game", "6.2", "3.0", false]];
const Versus = () => (
  <Phone title="Compare" foot={<div style={{ display: "grid", gap: 8 }}><Next>Keep this one</Next><button style={{ minHeight: 48, borderRadius: 16, background: more, fontWeight: 650, fontSize: 15 }}>Go back and change him</button></div>}>
    <Why>The three biggest differences in how he'll play.</Why>
    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, padding: "0 14px" }}>
      {[["Where you started", FB ? "Balanced receiver" : "Balanced guard", "88", [25, 25, 25, 25, 25]], ["Now", NAME, "94", SKILL]].map(([w, n, o, c], i) => (
        <div key={i} style={{ position: "relative", height: 330, padding: 12, borderRadius: 20, background: soft, boxShadow: i ? "inset 0 0 0 2px var(--primary)" : "none", overflow: "hidden" }}>
          <small style={{ fontSize: 13, color: dim }}>{w as string}</small>
          <div style={{ ...row, justifyContent: "space-between" }}><p style={{ ...big, fontSize: 48 }}>{o as string}</p><div style={{ width: 50 }}><PieChart slices={t.pies.skill} cut={cut(t.pies.skill, (c as number[]).map((x) => (i ? x : 100 / t.pies.skill.length)))} lead={[]} label="Pie" /></div></div>
          <div style={{ position: "absolute", left: 0, right: 0, top: 88 }}><Man id={`s8${i}`} {...(i ? BODY : { ...BODY, ht: BODY.ht + 1, wt: BODY.wt + 12 })} h={176} /></div>
          <h2 style={{ ...big, position: "absolute", left: 12, right: 8, bottom: 12, fontSize: 21 }}>{n as string}</h2>
        </div>
      ))}
    </div>
    <div style={{ display: "grid", gap: 7, padding: "12px 14px 0" }}>
      {VS.map(([n, a, b, up]) => (
        <div key={n} style={{ padding: "11px 13px", borderRadius: 16, background: soft }}>
          <b style={{ fontSize: 15 }}>{n}</b>
          <div style={{ ...row, marginTop: 3, fontSize: 15, fontVariantNumeric: "tabular-nums" }}><span style={{ color: dim }}>{a}</span><b style={{ marginLeft: "auto", fontSize: 17, color: up ? "var(--success)" : "var(--destructive)" }}>{b}</b></div>
        </div>
      ))}
    </div>
  </Phone>
);

// 9 ---------------------------------------------------------------- finished
const HAS: [string, number][] = FB ? [["Breakaway", 4], ["Mine", 3], ["Route Technician", 3], ["Off the Line", 2]] : [["Posterizer", 3], ["Catch and Shoot", 4], ["Limitless Range", 3], ["Hops", 3]];
const Done = () => (
  <Phone title="Your player" foot={<Next>That's him</Next>}>
    <div style={{ position: "relative", height: 330 }}>
      <Man id="s9" {...BODY} h={330} left={150} />
      <div style={{ position: "relative", width: 205, paddingLeft: 16, paddingTop: 8 }}>
        <p style={{ ...big, fontSize: 84 }}>94</p><h2 style={{ ...big, fontSize: 33, marginTop: 10 }}>{NAME}</h2>
        <p style={{ marginTop: 10, fontSize: 14, color: dim }}>{FB ? `6'2", 205 lb` : `6'4", 190 lb, 6'8" wingspan`}</p>
      </div>
    </div>
    <div style={{ display: "grid", gap: 9, padding: "0 14px" }}>
      <div style={{ ...row, gap: 14, padding: 12, borderRadius: 20, background: soft }}>
        <div style={{ width: 84, flex: "none" }}><PieChart slices={t.pies.skill} cut={cut(t.pies.skill, SKILL)} lead={[]} label="Skills" /></div>
        <div style={{ flex: 1, fontSize: 14, lineHeight: 1.5 }}><small style={{ fontSize: 13, color: dim }}>Main skill</small><br /><b>{t.pies.skill[FB ? 0 : 1]!.name}</b><br /><small style={{ fontSize: 13, color: dim }}>Second skill</small><br /><b>{t.pies.skill[FB ? 2 : 0]!.name}</b></div>
        <div style={{ width: 66, flex: "none" }}><PieChart slices={t.pies.body} cut={cut(t.pies.body, PHYS)} lead={[]} label="Body" /></div>
      </div>
      <p style={{ padding: "0 2px", fontSize: 15, lineHeight: 1.4 }}>{FB ? <><b>Great at</b> getting deep and winning jump balls. <b>Gives up</b> broken tackles.</> : <><b>Great at</b> threes and dunks. <b>Gives up</b> rebounds and inside defense.</>}</p>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
        {[ab(TK[0]!), ab(TK[FB ? 1 : 2]!)].map((a, n) => <div key={n} style={{ ...row, gap: 9, padding: "9px 10px", borderRadius: 18, background: `color-mix(in oklab, ${pie(a.i)} 17%, var(--background))` }}><span style={{ width: 40, flex: "none", transform: "scale(.82)" }}><Emblem icon={a.icon} i={a.i} solid /></span><span><b style={{ display: "block", fontSize: 14 }}>{a.name}</b><small style={{ fontSize: 12, color: dim }}>{n ? "Second takeover" : "First takeover"}</small></span></div>)}
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "7px 8px" }}>{HAS.map(([n, g]) => <span key={n} style={{ ...row, gap: 8, fontSize: 14, fontWeight: 600 }}><Gem n={g} s={0.8} />{n}</span>)}</div>
    </div>
  </Phone>
);
const Label = ({ n, children }: { n: number; children: ReactNode }) => <div style={{ display: "grid", gap: 10 }}><b style={{ color: "#fff", fontSize: 18 }}>{n}</b>{children}</div>;
createRoot(document.getElementById("root")!).render(
  <div className="rebuild gmd" style={{ display: "grid", gridTemplateColumns: "repeat(5, 390px)", gap: 26, padding: 26, width: 2106, background: "#20242c", color: "var(--foreground)" }}>
    {[<Start />, <PieStep skill />, <PieStep skill={false} />, <Ratings />, <Shape />, <Moves />, <Takes />, <Versus />, <Done />].map((x, i) => <Label key={i} n={i + 1}>{x}</Label>)}
  </div>,
);
setTimeout(() => (document.title = "up"), 14000);
