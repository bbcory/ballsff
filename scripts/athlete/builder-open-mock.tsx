// Drawings only, for Cory (docs/career/builder-open.md): the open builder at phone size, side by side. The pie is the result, not the rule.
// Limits and badge marks are the game's own; the rest is an example. builder-open-mock.html?arcade=1 ; pictures by scripts/career-review/mock.ts open
import "@/styles.css";
import type { CSSProperties, ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { Figure } from "@/components/career/figure";
import { PieChart } from "@/components/career/pie";
import { Emblem } from "@/components/career/takeover";
import { BADGES } from "@/lib/career/nba/engine/badges";
import { TABLES } from "@/lib/career/nba/engine/tables";

const t = TABLES.SG;
const look = { skin: "#8d5a3c", head: "a", face: {}, hair: { style: "twists", color: "#15110f" }, beard: { style: "goatee", color: "#15110f" }, shape: {}, tattoos: {} };
const man = (id: string, ht: number, wt: number, arm = ht + 4) => ({ id, last: "Rivers", num: "7", sport: "nba", body: { ht, wt, arm, hand: "right" }, look, gear: { home: {} } }) as never;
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
const TABS = ["Body", "Ratings", "Moves", "Takeovers"];
const Tabs = ({ on }: { on: number }) => (
  <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 6 }}>
    {TABS.map((n, i) => <span key={n} style={{ display: "grid", placeItems: "center", height: 44, borderRadius: 14, fontSize: 14, fontWeight: 650, background: i === on ? "var(--foreground)" : soft, color: i === on ? "var(--background)" : "var(--foreground)" }}>{n}</span>)}
  </div>
);

// ---------------------------------------------------------------- 1. scratch or a style
const cut = (c: number[]) => Object.fromEntries(t.pies.skill.map((s, k) => [s.k, c[k]!]));
const STYLES = [["Deep shooter", [10, 52, 16, 14, 8]], ["Slasher", [50, 10, 18, 14, 8]], ["Lockdown", [10, 18, 10, 50, 12]]] as [string, number[]][];
const Card = ({ children }: { children: ReactNode }) => <div style={{ position: "relative", height: 326, padding: 16, borderRadius: 24, background: soft, overflow: "hidden" }}>{children}</div>;
const Start = () => (
  <Phone title="Shooting guard" foot={<p style={{ textAlign: "center", fontSize: 14, color: dim, padding: "10px 0" }}>In a hurry? <b style={{ color: "var(--foreground)" }}>Pick a style and play</b></p>}>
    <div style={{ display: "grid", gap: 12, padding: "4px 14px" }}>
      <Card>
        <Man id="open-a" ht={76} wt={190} h={326} left={150} />
        <div style={{ position: "relative", width: 205 }}>
          <h2 style={{ ...big, fontSize: 42 }}>Start from scratch</h2>
          <p style={{ marginTop: 10, fontSize: 15, lineHeight: 1.35 }}>Every rating at the bottom. Every point is yours to spend.</p>
        </div>
        <button className="rx-cta" style={{ position: "absolute", left: 16, bottom: 16, width: 186 }}>Build him</button>
      </Card>
      <Card>
        <h2 style={{ ...big, fontSize: 42 }}>Start from a style</h2>
        <p style={{ marginTop: 8, fontSize: 15 }}>Points already spent. Change anything.</p>
        <div style={{ display: "flex", gap: 8, marginTop: 14 }}>
          {STYLES.map(([n, c]) => (
            <div key={n} style={{ flex: "none", width: 112, padding: 12, borderRadius: 16, background: soft }}>
              <div style={{ width: 70 }}><PieChart slices={t.pies.skill} cut={cut(c)} lead={[]} label={n} /></div>
              <b style={{ display: "block", marginTop: 8, fontSize: 14 }}>{n}</b>
            </div>
          ))}
        </div>
        <button style={{ position: "absolute", left: 16, right: 16, bottom: 16, minHeight: 48, borderRadius: 16, background: more, fontWeight: 650, fontSize: 15 }}>See all 14 styles</button>
      </Card>
    </div>
  </Phone>
);

// ---------------------------------------------------------------- 2. every rating its own slider
const BODY = { ht: 76, wt: 190, arm: 80, hand: "right" as const };
const R: Record<string, number> = { cls: 58, lay: 81, dnk: 87, pst: 38, mid: 84, tp: 90, ft: 88, hnd: 78, swb: 77, pac: 60, vsn: 62, idf: 44, pdf: 70, stl: 61, blk: 52, orb: 45, drb: 50, spd: 86, acc: 86, vrt: 89, str: 50, sta: 80 };
const LO = 35, at = (v: number) => `${((v - LO) / (99 - LO)) * 100}%`;
/** Badges this rating opens by itself, and moves; the game's own marks. */
const marks = (k: string) => BADGES.filter((b) => b.kind === "skill" && Object.keys(b.tiers[0]!.need)[0] === k).flatMap((b) => b.tiers.map((x, i) => ({ v: x.need[k]!, tier: i + 1, n: b.name })));
const RATE = ["", "Bronze", "Silver", "Gold", "Elite", "Legend"];
const SHOW: [string, string, string, number][] = [["tp", "limitless", "8", 1], ["mid", "middy", "4", 1], ["ft", "ftace", "3", 1], ["dnk", "", "5", 0], ["lay", "acrobat", "4", 0]];
const Slider = ({ k, badge, cost, i }: { k: string; badge: string; cost: string; i: number }) => {
  const v = R[k]!, max = t.max(k, BODY), one = BADGES.find((b) => b.id === badge);
  const tiers = one ? one.tiers.map((x, n) => ({ v: x.need[k]!, tier: n + 1 })) : marks(k).filter((m) => m.n === "Posterizer");
  const next = tiers.find((m) => m.v > v);
  const words = k === "dnk" ? <><b>3 more:</b> Windmill dunks</> : next && one ? <><b>{next.v - v} more:</b> {RATE[next.tier]} {one.name}</> : null;
  return (
    <div style={{ padding: "5px 12px 6px", borderRadius: 16, background: soft }}>
      <div style={row}>
        <span style={{ fontSize: 15, fontWeight: 650 }}>{t.attrName[k]}</span>
        <b style={{ ...big, marginLeft: 9, fontSize: 30 }}>{v}</b>
      </div>
      <div style={{ position: "relative", height: 34, marginTop: -5 }}>
        <i style={{ position: "absolute", left: 0, right: 0, top: 21, height: 7, borderRadius: 4, background: more }} />
        <i style={{ position: "absolute", left: at(max), right: 0, top: 21, height: 7, background: "repeating-linear-gradient(135deg, var(--background) 0 3px, transparent 3px 6px)" }} />
        <i style={{ position: "absolute", left: 0, width: at(v), top: 21, height: 7, borderRadius: 4, background: pie(i) }} />
        {tiers.map((m) => <span key={m.tier} style={{ position: "absolute", left: at(m.v), top: -1, marginLeft: -12, opacity: m.v <= v ? 1 : 0.55 }}><Gem n={m.tier} s={0.62} /></span>)}
        <i style={{ position: "absolute", left: at(v), top: 14, width: 21, height: 21, marginLeft: -10, borderRadius: 11, background: "var(--foreground)", boxShadow: "0 1px 6px #0008" }} />
      </div>
      <div style={{ ...row, fontSize: 13, color: dim }}><span style={{ color: "var(--foreground)" }}>{words}</span><span style={{ marginLeft: "auto" }}>Next point costs {cost}</span></div>
    </div>
  );
};
const Head = ({ id, name, ovr }: { id: string; name: string; ovr: string }) => (
  <div style={{ position: "relative", height: 146 }}>
    <Man id={id} ht={76} wt={190} arm={80} h={146} left={170} />
    <div style={{ position: "relative", padding: "6px 0 0 16px", width: 218 }}>
      <p style={{ ...big, fontSize: 58 }}>{ovr}<span style={{ fontSize: 22, color: dim }}> / 95</span></p>
      <h2 style={{ ...big, fontSize: 25, marginTop: 8 }}>{name}</h2>
    </div>
  </div>
);
const Ratings = () => (
  <Phone title="Ratings" right="Undo" foot={<button className="rx-cta">Next: his moves</button>}>
    <Head id="open-b" name="High-flying shooter" ovr="91" />
    <div style={{ padding: "0 14px" }}>
      <Tabs on={1} />
      <div style={{ ...row, gap: 10, margin: "5px 2px 5px" }}>
        <b style={{ ...big, fontSize: 32, color: "var(--primary)" }}>64</b><span style={{ fontSize: 14 }}>points left</span>
        <span style={{ marginLeft: "auto", display: "grid", placeItems: "center", height: 44, padding: "0 14px", borderRadius: 14, background: soft, fontSize: 14, fontWeight: 650 }}>Shooting ▾</span>
      </div>
      <div style={{ display: "grid", gap: 5 }}>{SHOW.map(([k, b, c, i]) => <Slider key={k} k={k} badge={b} cost={c} i={i} />)}</div>
    </div>
  </Phone>
);

// ---------------------------------------------------------------- 3. the body sets the limits
const WAS = { ht: 76, wt: 190, arm: 80, hand: "right" as const }, NOW = { ht: 78, wt: 214, arm: 84, hand: "right" as const };
const moved = Object.keys(R).map((k) => ({ k, a: t.max(k, WAS), b: t.max(k, NOW) })).sort((x, y) => Math.abs(y.b - y.a) - Math.abs(x.b - x.a));
const Limits = ({ up }: { up: boolean }) => (
  <div style={{ padding: "11px 13px", borderRadius: 18, background: soft }}>
    <b style={{ fontSize: 14, color: up ? "var(--success)" : "var(--destructive)" }}>{up ? "Can go higher" : "Can't go as high"}</b>
    {moved.filter((m) => (up ? m.b > m.a : m.b < m.a)).slice(0, 4).map((m) => (
      <div key={m.k} style={{ ...row, marginTop: 7, fontSize: 14 }}><span>{t.attrName[m.k]!.replace("Offensive", "Off.").replace("Defensive", "Def.").replace("Interior", "Inside")}</span><span style={{ marginLeft: "auto", fontVariantNumeric: "tabular-nums" }}><span style={{ color: dim }}>{m.a}</span> <b>{m.b}</b></span></div>
    ))}
  </div>
);
const Size = ({ n, v, x, was }: { n: string; v: string; x: number; was: number }) => (
  <div>
    <div style={{ ...row, fontSize: 15 }}><span>{n}</span><b style={{ marginLeft: "auto" }}>{v}</b></div>
    <div style={{ position: "relative", height: 26 }}>
      <i style={{ position: "absolute", left: 0, right: 0, top: 10, height: 6, borderRadius: 3, background: more }} />
      <i style={{ position: "absolute", left: `${was}%`, top: 6, width: 3, height: 14, borderRadius: 2, background: dim }} />
      <i style={{ position: "absolute", left: `${x}%`, top: 1, width: 24, height: 24, marginLeft: -12, borderRadius: 12, background: "var(--foreground)" }} />
    </div>
  </div>
);
const Shape = () => (
  <Phone title="Body" right="Undo" foot={<button className="rx-cta">Next: his ratings</button>}>
    <div style={{ position: "relative", height: 262 }}><Man id="open-c" ht={78} wt={214} arm={84} h={262} /></div>
    <div style={{ display: "grid", gap: 9, padding: "0 14px" }}>
      <Tabs on={0} />
      <Size n="Height" v={`6'6"`} x={84} was={56} />
      <Size n="Weight" v="214 lb" x={40} was={20} />
      <Size n="Arm length" v={`7'0"`} x={78} was={56} />
      <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 6 }}>{["Slim", "Athletic", "Strong", "Heavy"].map((n, i) => <span key={n} style={{ display: "grid", placeItems: "center", height: 44, borderRadius: 14, fontSize: 14, fontWeight: 600, background: soft, boxShadow: i === 1 ? "inset 0 0 0 2px var(--foreground)" : "none" }}>{n}</span>)}</div>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}><Limits up /><Limits up={false} /></div>
    </div>
  </Phone>
);

// ---------------------------------------------------------------- 4. his own moves
const SLOTS: [string, [string, string?][]][] = [
  ["Jump shot", [["Quick Release"], ["Textbook"], ["Lightning Release", "2 more mid-range"]]],
  ["Dribbling", [["Shifty"], ["Fundamental"], ["Elite Handles", "12 more ball handle"]]],
  ["Dunks", [["Tomahawk"], ["Two-Hand Power", "12 more strength"], ["Windmill", "3 more dunking"]]],
  ["Lay-ups", [["Euro Step"], ["Finger Roll"], ["Reverse", "5 more lay-up"]]],
  ["When he scores", [["Quiet Now"], ["Three to the Sky"], ["The Shrug"]]],
];
const Moves = () => (
  <Phone title="Moves" right="Undo" foot={<button className="rx-cta">Next: his takeovers</button>}>
    <Head id="open-d" name="High-flying shooter" ovr="93" />
    <div style={{ padding: "0 14px" }}>
      <Tabs on={2} />
      {SLOTS.map(([n, list]) => (
        <div key={n} style={{ marginTop: 11 }}>
          <b style={{ fontSize: 14 }}>{n}</b>
          <div style={{ display: "flex", gap: 7, marginTop: 6, marginRight: -14, overflow: "hidden" }}>
            {list.map(([m, need], i) => (
              <span key={m} style={{ flex: "none", display: "grid", alignContent: "center", minWidth: 116, height: 58, padding: "0 13px", borderRadius: 16, background: soft, boxShadow: i ? "none" : "inset 0 0 0 2px var(--foreground)", fontSize: 14, fontWeight: 650, color: need ? dim : "var(--foreground)" }}>
                {m}{need && <small style={{ fontSize: 12, fontWeight: 500 }}>{need}</small>}
              </span>
            ))}
          </div>
        </div>
      ))}
    </div>
  </Phone>
);

// ---------------------------------------------------------------- 5. finished: his own pie, his own name
const share = t.pies.skill.map((s) => s.attrs.reduce((n, k) => n + t.cost(k, Math.round(t.floor(k, BODY)), R[k]!, BODY), 0));
const all = share.reduce((a, b) => a + b, 0), pct = share.map((x) => Math.round((100 * x) / all));
const HAS: [string, number][] = [["Posterizer", 3], ["Catch and Shoot", 4], ["Limitless Range", 3], ["Hops", 3]];
const Done = () => (
  <Phone title="Your player" foot={<button className="rx-cta">That's him</button>}>
    <div style={{ position: "relative", height: 330 }}>
      <Man id="open-e" ht={76} wt={190} arm={80} h={330} left={150} />
      <div style={{ position: "relative", width: 215, paddingLeft: 16, paddingTop: 8 }}>
        <p style={{ ...big, fontSize: 84 }}>94</p>
        <h2 style={{ ...big, fontSize: 34, marginTop: 10 }}>High-flying deep shooter</h2>
        <p style={{ marginTop: 10, fontSize: 14, color: dim }}>6'4", 190 lb, 6'8" arms</p>
      </div>
    </div>
    <div style={{ display: "grid", gap: 9, padding: "0 14px" }}>
      <div style={{ ...row, gap: 16, padding: 14, borderRadius: 20, background: soft }}>
        <div style={{ width: 104, flex: "none" }}><PieChart slices={t.pies.skill} cut={cut(pct)} lead={["sht"]} label="His build" /></div>
        <div style={{ flex: 1 }}>
          {t.pies.skill.map((s, i) => <div key={s.k} style={{ ...row, gap: 8, fontSize: 14, lineHeight: 1.55 }}><i style={{ width: 9, height: 9, borderRadius: 5, background: pie(i) }} />{s.name}<b style={{ marginLeft: "auto" }}>{pct[i]}%</b></div>)}
        </div>
      </div>
      <p style={{ padding: "0 2px", fontSize: 15, lineHeight: 1.4 }}><b>Great at</b> threes and dunks. <b>Gives up</b> rebounds and inside defense.</p>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
        {([["target", 1, "Automatic", "First takeover"], ["flame", 0, "Rim Rocker", "Second takeover"]] as const).map(([, i, n, w]) => (
          <div key={n} style={{ ...row, gap: 9, padding: "9px 10px", borderRadius: 18, background: `color-mix(in oklab, ${pie(i)} 17%, var(--background))` }}>
            <span style={{ width: 40, flex: "none", transform: "scale(.82)" }}><Emblem icon={i ? "target" : t.pies.skill[0]!.alt!.main.icon} i={i} solid /></span>
            <span><b style={{ display: "block", fontSize: 14 }}>{n}</b><small style={{ fontSize: 12, color: dim }}>{w}</small></span>
          </div>
        ))}
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "7px 8px" }}>{HAS.map(([n, g]) => <span key={n} style={{ ...row, gap: 8, fontSize: 14, fontWeight: 600 }}><Gem n={g} s={0.8} />{n}</span>)}</div>
    </div>
  </Phone>
);
createRoot(document.getElementById("root")!).render(<div className="rebuild gmd" style={{ display: "flex", gap: 26, padding: 26, width: 2106, background: "#20242c", color: "var(--foreground)" }}><Start /><Shape /><Ratings /><Moves /><Done /></div>);
setTimeout(() => (document.title = "up"), 12000);
