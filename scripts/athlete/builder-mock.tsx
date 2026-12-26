// Drawings only, for the builder plan (docs/career/builder-plan.md): the new first, build and takeover screens at phone size, side by side.
// Nothing here is in the app. builder-mock.html?arcade=1 ; pictures by scripts/career-review/mock.ts
import "@/styles.css";
import type { CSSProperties, ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { Figure } from "@/components/career/figure";
import { PieChart } from "@/components/career/pie";
import { Emblem } from "@/components/career/takeover";
import { TABLES } from "@/lib/career/nba/engine/tables";

const t = TABLES.SG;
const look = { skin: "#8d5a3c", head: "a", face: {}, hair: { style: "twists", color: "#15110f" }, beard: { style: "goatee", color: "#15110f" }, shape: {}, tattoos: {} };
const man = (id: string, ht: number, wt: number) => ({ id, last: "Rivers", num: "7", sport: "nba", body: { ht, wt, arm: ht + 4, hand: "right" }, look, gear: { home: {} } }) as never;
const COLORS = { c: "#22201d", c2: "#d9b45b", word: "CAREER" };
const dim = "var(--muted-foreground)", line = "color-mix(in oklab, var(--foreground) 9%, transparent)", soft = "color-mix(in oklab, var(--foreground) 6%, transparent)";
const big: CSSProperties = { fontFamily: "var(--font-display)", fontWeight: 400, lineHeight: 0.9, margin: 0 };
const pie = (i: number) => `var(--pie-${i + 1})`;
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
const Chip = ({ children, on }: { children: ReactNode; on?: boolean }) => <span style={{ flex: "none", padding: "11px 14px", borderRadius: 14, fontSize: 14, fontWeight: 650, background: on ? "var(--foreground)" : soft, color: on ? "var(--background)" : "var(--foreground)" }}>{children}</span>;

/** 1. Pick a style: he's a finished player already. */
const STYLES = [
  { n: "Sharpshooter", w: "Hits threes from anywhere", c: [10, 50, 15, 15, 10], i: 1, up: "Shooting", down: "Rebounding" },
  { n: "Slasher", w: "Drives and dunks on people", c: [50, 10, 15, 15, 10], i: 0, up: "Finishing", down: "Shooting" },
  { n: "Lockdown", w: "Shuts down their best scorer", c: [10, 15, 10, 50, 15], i: 3, up: "Defense", down: "Playmaking" },
];
const cut = (c: number[]) => Object.fromEntries(t.pies.skill.map((s, k) => [s.k, c[k]!]));
const First = () => (
  <Phone title="Shooting guard" right="1 of 3" foot={<div style={{ display: "grid", gap: 8 }}><button className="rx-cta">Play as this player</button><button style={{ minHeight: 48, borderRadius: 16, background: soft, fontWeight: 650, fontSize: 15 }}>Change the build first</button></div>}>
    <div style={{ position: "relative", height: 372 }}>
      <div style={{ position: "absolute", inset: 0, display: "flex" }}><Figure player={man("mock-a", 77, 198)} colors={COLORS} className="h-full w-full flex-1" /></div>
      <div style={{ position: "absolute", left: 18, top: 10 }}>
        <p style={{ ...big, fontSize: 76 }}>95</p>
        <p style={{ fontSize: 13, color: dim, marginTop: 4 }}>best he can be<br />before he earns more</p>
      </div>
    </div>
    <div style={{ padding: "0 14px" }}>
      <h2 style={{ ...big, fontSize: 40 }}>Sharpshooter</h2>
      <p style={{ fontSize: 15, marginTop: 6 }}><b style={{ color: pie(1) }}>Great</b> shooting. <b style={{ color: dim }}>Gives up</b> rebounding and drives.</p>
      <div style={{ display: "flex", gap: 10, marginTop: 14 }}>
        {STYLES.map((s, k) => (
          <div key={s.n} style={{ flex: "none", width: 150, padding: 12, borderRadius: 18, background: soft, boxShadow: k ? "none" : `inset 0 0 0 2px ${pie(1)}` }}>
            <div style={{ width: 54 }}><PieChart slices={t.pies.skill} cut={cut(s.c)} lead={[t.pies.skill[s.i]!.k]} label={s.n} /></div>
            <b style={{ display: "block", marginTop: 8, fontSize: 15 }}>{s.n}</b>
            <span style={{ fontSize: 13, color: dim, lineHeight: 1.25, display: "block" }}>{s.w}</span>
          </div>
        ))}
      </div>
    </div>
  </Phone>
);

/** 2. The build: bars that push each other down, his man in view the whole time. */
const NOW = [15, 40, 25, 15, 5], TOPS = [84, 97, 90, 85, 62], WORDS = ["Good", "Elite", "Great", "Good", "Weak"];
const Main = () => (
  <Phone title="Your build" right="2 of 3" foot={<button className="rx-cta">Next: name and look</button>}>
    <div style={{ position: "relative", height: 292 }}>
      <div style={{ position: "absolute", inset: 0, display: "flex" }}><Figure player={man("mock-b", 77, 205)} colors={COLORS} className="h-full w-full flex-1" /></div>
      <div style={{ position: "absolute", left: 16, top: 6, width: 130 }}>
        <p style={{ ...big, fontSize: 62 }}>94<span style={{ fontSize: 24, color: dim }}> / 95</span></p>
        <h2 style={{ ...big, fontSize: 25, marginTop: 8 }}>Sharpshooting playmaker</h2>
      </div>
      <div style={{ position: "absolute", right: 12, top: 8, display: "grid", gap: 6, justifyItems: "end" }}>
        <small style={{ fontSize: 12, color: dim }}>Moves he'll have</small>
        {["Step-back three", "Hesi pull-up", "No-look pass"].map((m) => <span key={m} style={{ padding: "7px 10px", borderRadius: 11, background: "color-mix(in oklab, var(--background) 72%, transparent)", boxShadow: `inset 0 0 0 1px ${line}`, fontSize: 13, fontWeight: 600 }}>{m}</span>)}
        <span style={{ fontSize: 13, fontWeight: 650, color: pie(1) }}>▶ Watch</span>
      </div>
    </div>
    <div style={{ padding: "0 14px" }}>
      <div style={{ display: "flex", gap: 7 }}><Chip on>Skills</Chip><Chip>Body</Chip><Chip>Fine tune</Chip><Chip>Takeover</Chip></div>
      <div style={{ display: "grid", gap: 6, marginTop: 10 }}>
        {t.pies.skill.map((s, i) => (
          <div key={s.k} style={{ display: "grid", gridTemplateColumns: "44px 1fr 44px", alignItems: "center", gap: 8 }}>
            <span style={{ display: "grid", placeItems: "center", height: 48, borderRadius: 14, background: soft, fontSize: 22 }}>−</span>
            <div style={{ position: "relative", height: 48, borderRadius: 14, overflow: "hidden", background: soft }}>
              <span style={{ display: "flex", alignItems: "center", height: 36, padding: "0 12px", fontSize: 15, fontWeight: 650 }}>{s.name}<small style={{ marginLeft: "auto", marginRight: 10, fontSize: 13, fontWeight: 500, color: dim }}>{WORDS[i]}</small><b style={{ ...big, fontSize: 27 }}>{TOPS[i]}</b></span>
              <i style={{ position: "absolute", left: 0, bottom: 0, height: 11, width: `${Math.min(100, NOW[i]! * 2)}%`, background: pie(i), borderRadius: "0 6px 6px 0" }} />
              {i === 0 && <i style={{ position: "absolute", bottom: 0, height: 11, left: "30%", width: "10%", background: "repeating-linear-gradient(135deg, transparent 0 4px, color-mix(in oklab, var(--foreground) 45%, transparent) 4px 6px)" }} />}
            </div>
            <span style={{ display: "grid", placeItems: "center", height: 48, borderRadius: 14, background: soft, fontSize: 22 }}>+</span>
          </div>
        ))}
      </div>
      <p style={{ marginTop: 10, fontSize: 14 }}><b style={{ color: pie(1) }}>Shooting up 5,</b> <span style={{ color: dim }}>so finishing came down 5.</span> <b style={{ float: "right" }}>Undo</b></p>
      <p style={{ marginTop: 8, padding: "10px 12px", borderRadius: 14, background: soft, fontSize: 14, lineHeight: 1.35 }}><b>Great at</b> threes off the catch and setting people up. <b>Gives up</b> rebounds and post play.</p>
    </div>
  </Phone>
);

/** 3. The takeover: seen on him, one tap to choose, what it does in one line, and its second stage. */
const PICK = [{ n: "Automatic", icon: "target", w: "Every jumper is easier to hit", on: true }, { n: "Tough Shot Maker", icon: "swords", w: "A hand in his face doesn't matter" }, { n: "Dime Time", icon: "gem", w: "His passes become open shots", i: 2 }];
const Take = () => (
  <Phone title="Your takeover" right="2 of 3" foot={<button className="rx-cta">Take Automatic</button>}>
    <div style={{ position: "relative", height: 330 }}>
      <div style={{ position: "absolute", left: "50%", bottom: 2, width: 250, height: 92, transform: "translateX(-50%)", borderRadius: "50%", background: `radial-gradient(closest-side, color-mix(in oklab, ${pie(1)} 75%, transparent), transparent)` }} />
      <div style={{ position: "absolute", left: "50%", bottom: 6, width: 0, transform: "scale(3.4, 1.35)", transformOrigin: "0 100%" }}><div style={{ marginLeft: -24, width: 48 }}><Emblem icon="target" i={1} solid /></div></div>
      <div style={{ position: "absolute", inset: 0, display: "flex" }}><Figure player={man("mock-c", 77, 205)} colors={COLORS} className="h-full w-full flex-1" /></div>
      <span style={{ position: "absolute", right: 14, bottom: 16, padding: "11px 14px", borderRadius: 14, background: "color-mix(in oklab, var(--background) 70%, transparent)", boxShadow: `inset 0 0 0 1px ${line}`, fontSize: 14, fontWeight: 650 }}>▶ See it in a game</span>
    </div>
    <div style={{ padding: "8px 14px 0" }}>
      <h2 style={{ ...big, fontSize: 38, color: pie(1) }}>Automatic</h2>
      <p style={{ marginTop: 5, fontSize: 15 }}>Fill it with threes and jumpers. Tap when you want it.</p>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, marginTop: 10 }}>
        {[["On", "3 trips", "Jumpers go in more"], ["Full power", "Keep it going", "Range from anywhere"]].map(([a, b, c], k) => (
          <div key={a} style={{ padding: "10px 12px", borderRadius: 16, background: k ? `color-mix(in oklab, ${pie(1)} 24%, var(--background))` : soft }}>
            <b style={{ fontSize: 15 }}>{a}</b> <small style={{ fontSize: 12, color: dim }}>{b}</small>
            <span style={{ display: "block", fontSize: 14, marginTop: 2 }}>{c}</span>
          </div>
        ))}
      </div>
      <div style={{ display: "grid", gap: 6, marginTop: 10 }}>
        {PICK.map((p) => (
          <div key={p.n} style={{ display: "flex", alignItems: "center", gap: 10, minHeight: 58, padding: "6px 12px", borderRadius: 16, background: soft, boxShadow: p.on ? `inset 0 0 0 2px ${pie(1)}` : "none" }}>
            <span style={{ flex: "none", width: 50 }}><Emblem icon={p.icon} i={p.i ?? 1} solid /></span>
            <span><b style={{ display: "block", fontSize: 15 }}>{p.n}</b><small style={{ fontSize: 13, color: dim }}>{p.w}</small></span>
          </div>
        ))}
      </div>
    </div>
  </Phone>
);
createRoot(document.getElementById("root")!).render(<div className="rebuild gmd" style={{ display: "flex", gap: 26, padding: 26, width: 1274, background: "#20242c", color: "var(--foreground)" }}><First /><Main /><Take /></div>);
setTimeout(() => (document.title = "up"), 9000);
