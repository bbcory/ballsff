// Drawings only, for Cory: Park's menu at phone size, upright and sideways, in the order somebody meets it. Nothing here is in the app.
// The players are the game's own, photographed by wear.html?mug=... first. park/menu.html ; picture by shoot.ts.
import "@/styles.css";
import type { CSSProperties, ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { useState } from "react";
import { PLACES, type PlaceKey, placeOf, Scene as Painted } from "./places";

const big: CSSProperties = { fontFamily: "var(--font-display)", fontWeight: 400, lineHeight: 0.88, margin: 0, textTransform: "uppercase" };
const glass: CSSProperties = { background: "rgb(8 9 16 / .62)", boxShadow: "inset 0 0 0 1px rgb(255 255 255 / .14)", color: "#fff" };
/** The real place, photographed empty by the courts chat, where there is a picture of it; until then, paint. */
function Scene(p: Parameters<typeof Painted>[0]) {
  const [real, set] = useState(false), d = placeOf(p.k).dark, wide = p.w > p.h, tile = p.soft === false;
  // (In the upright pictures the court starts at 0.64 of the height: made bigger until it starts where the drawing wants it and still fills the screen.)
  const f = p.floor ?? 0.6, k = tile || wide ? 1 : f < 0.5 ? 1.12 : Math.max(1, (1 - f) / 0.36), size = { width: `${k * 100}%`, height: `${k * 100}%`, top: tile || wide ? 0 : `${(f - 0.64 * k) * 100}%` };
  return <>{!real && <Painted {...p} />}<img src={`/pic/${tile ? `tile-${p.k}` : `place-${p.k}-${wide ? "wide" : "up"}`}.png`} alt="" onLoad={() => set(true)} style={{ position: "absolute", left: "50%", transform: "translateX(-50%)", ...size, objectFit: "cover", objectPosition: tile && !wide ? "57% 50%" : "50% 50%", display: real ? "block" : "none" }} />{real && !tile && <span style={{ position: "absolute", inset: 0, background: wide ? `linear-gradient(${d}f2 8%, ${d}66 42%, transparent 60%, ${d}b0)` : `linear-gradient(${d}e6, ${d}99 22%, transparent 42%, transparent 68%, ${d}ee 90%)` }} />}</>;
}
const dim = "rgb(255 255 255 / .74)";
/** A man, feet on `y`, `h` tall on the screen. The photographs are 900 by 1200 with him about three quarters of the height. */
const Man = ({ who, x, y, h, dark = 0, flip }: { who: string; x: number; y: number; h: number; dark?: number; flip?: boolean }) => {
  const H = h / 0.765;
  return <>
    <span style={{ position: "absolute", left: x - h * 0.24, top: y - h * 0.05, width: h * 0.48, height: h * 0.09, borderRadius: "50%", background: "radial-gradient(closest-side, rgb(0 0 0 / .6), transparent)" }} />
    <img src={`/pic/m-${who}.png`} alt="" style={{ position: "absolute", left: x - H * 0.375, top: y - H * 0.885, width: H * 0.75, height: H, transform: flip ? "scaleX(-1)" : undefined, filter: dark ? `brightness(${1 - dark})` : undefined }} />
  </>;
};
const Phone = ({ w = 390, h = 844, children }: { w?: number; h?: number; children: ReactNode }) => <div style={{ position: "relative", width: w, height: h, overflow: "hidden", borderRadius: 34, background: "#0a0c14", color: "#fff", boxShadow: "0 0 0 7px #05060a, 0 0 0 8px rgb(255 255 255 / .2), 0 24px 50px rgb(0 0 0 / .5)" }}>{children}</div>;
const At = ({ children, ...s }: CSSProperties & { children?: ReactNode }) => <div style={{ position: "absolute", ...s }}>{children}</div>;
const Back = ({ x = 16, y = 52 }: { x?: number; y?: number }) => <At left={x} top={y} width={48} height={48} borderRadius={24} display="grid" placeItems="center" fontSize={26} {...glass}>‹</At>;
const Pill = ({ c, children }: { c?: string; children: ReactNode }) => <p style={{ display: "inline-block", margin: "7px 0 0", padding: "7px 14px", borderRadius: 14, fontSize: 16, fontWeight: 650, lineHeight: 1.15, ...glass, ...(c ? { color: c } : {}) }}>{children}</p>;
const Go = ({ k, children, sub, h = 68, w }: { k: PlaceKey; children: ReactNode; sub?: string; h?: number; w?: number | string }) => { const p = placeOf(k); return <div style={{ display: "grid", placeItems: "center", alignContent: "center", width: w ?? "100%", height: h, borderRadius: 22, background: p.c, color: p.on, boxShadow: "inset 0 2px 0 rgb(255 255 255 / .45), 0 6px 0 rgb(0 0 0 / .35)" }}><b style={{ ...big, fontSize: h > 60 ? 34 : 28, paddingTop: 4 }}>{children}</b>{sub && <small style={{ fontSize: 14, fontWeight: 600, marginTop: 2 }}>{sub}</small>}</div>; };
const Btn = ({ children, on, h = 56, style }: { children: ReactNode; on?: string; h?: number; style?: CSSProperties }) => <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 8, height: h, borderRadius: 18, fontSize: 17, fontWeight: 650, ...glass, ...(on ? { boxShadow: `inset 0 0 0 3px ${on}` } : {}), ...style }}>{children}</div>;
const Later = ({ h = 56, style }: { h?: number; style?: CSSProperties }) => <div style={{ display: "grid", placeItems: "center", alignContent: "center", height: h, borderRadius: 18, fontSize: 16, fontWeight: 650, lineHeight: 1.05, color: "rgb(255 255 255 / .78)", border: "2px dashed rgb(255 255 255 / .5)", background: "rgb(8 9 16 / .35)", ...style }}>Walk around<small style={{ fontSize: 12, fontWeight: 500 }}>comes later</small></div>;
const Name = ({ x, y, children, sub, c }: { x: number; y: number; children: ReactNode; sub?: string; c?: string }) => <div style={{ position: "absolute", left: x, top: y, transform: "translateX(-50%)", padding: "6px 13px", borderRadius: 13, textAlign: "center", whiteSpace: "nowrap", fontSize: 16, fontWeight: 700, lineHeight: 1.1, ...glass, ...(c ? { background: c, color: "#0b0c12", boxShadow: "none" } : {}) }}>{children}{sub && <small style={{ display: "block", fontSize: 13, fontWeight: 500, opacity: 0.85 }}>{sub}</small>}</div>;
const Spot = ({ x, y, h, c }: { x: number; y: number; h: number; c: string }) => <div style={{ position: "absolute", left: x - h * 0.2, top: y - h * 0.92, width: h * 0.4, height: h * 0.94, borderRadius: h * 0.2, border: `3px dashed ${c}`, background: "rgb(8 9 16 / .3)", display: "grid", placeItems: "center", alignContent: "center", textAlign: "center", fontWeight: 700, fontSize: 17, lineHeight: 1.1 }}><span style={{ fontSize: 48, lineHeight: 0.8, color: c }}>+</span><span style={{ marginTop: 10 }}>Invite<br />a friend</span></div>;

// ── 1 and 3: home ───────────────────────────────────────────────────────────
const Home = ({ k, next, sub }: { k: PlaceKey; next: string; sub: string }) => { const p = placeOf(k); return (
  <Phone>
    <Scene k={k} w={390} h={844} floor={0.6} />
    <Back /><At left={0} right={0} top={64} textAlign="center" fontSize={16} fontWeight={650}>Park</At>
    <At left={20} right={20} top={114} textAlign="center"><h1 style={{ ...big, fontSize: 82, color: "#fff", textShadow: "0 4px 0 rgb(0 0 0 / .35)" }}>{p.name}</h1><Pill c={p.c}>{p.who}</Pill></At>
    <Man who={k === "cage" ? "slim-i_hips" : "slim-e_point"} x={80} y={596} h={306} /><Man who="big-i_tall" x={308} y={598} h={318} />
    <Man who="you-i_hips" x={194} y={634} h={396} />
    <Name x={66} y={604}>Dre</Name><Name x={324} y={604}>Big Mo</Name><Name x={194} y={640} c={p.c}>You</Name>
    <At left={16} right={16} bottom={26} display="grid" gap={12}><Go k={k} sub={sub}>{next}</Go><div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1.12fr", gap: 8 }}><Btn>Places</Btn><Btn>Closet</Btn><Later /></div></At>
  </Phone>
); };
// ── 2: the places ───────────────────────────────────────────────────────────
const Tile = ({ k, w, h, on, note }: { k: PlaceKey; w: number; h: number; on?: boolean; note?: string }) => { const p = placeOf(k); return (
  <div style={{ position: "relative", width: w, height: h, overflow: "hidden", borderRadius: 22, boxShadow: on ? `0 0 0 4px ${p.c}` : "none" }}>
    <Scene k={k} w={w} h={h} floor={0.8} soft={false} />
    <At left={0} top={0} bottom={0} right={0} background={w > 300 ? `linear-gradient(90deg, ${p.dark} 20%, ${p.dark}cc 52%, transparent 92%)` : `linear-gradient(0deg, ${p.dark} 36%, ${p.dark}aa 58%, transparent)`} />
    <At left={w > 300 ? 16 : 13} right={10} bottom={13}><h2 style={{ ...big, fontSize: w > 300 ? 42 : 31, color: p.c }}>{p.name}</h2><p style={{ margin: "3px 0 0", fontSize: 16, fontWeight: 700, lineHeight: 1.15 }}>{p.who}</p><p style={{ margin: "2px 0 0", fontSize: 14, lineHeight: 1.25, color: "rgb(255 255 255 / .85)", maxWidth: 250 }}>{note ?? p.how}</p></At>
  </div>
); };
const Places = () => <Phone><Back /><At left={0} right={0} top={57}><h1 style={{ ...big, fontSize: 40, textAlign: "center" }}>Where to?</h1></At><At left={16} top={114} display="grid" gap={11}>{PLACES.map((p, i) => <Tile key={p.k} k={p.k} w={358} h={131} on={!i} />)}</At></Phone>;
// ── 4: inviting ─────────────────────────────────────────────────────────────
const Face = ({ who, s = 52 }: { who: string; s?: number }) => <span style={{ position: "relative", flex: "none", width: s, height: s, borderRadius: s / 2, overflow: "hidden", background: "rgb(255 255 255 / .14)" }}><img src={`/pic/m-${who}.png`} alt="" style={{ position: "absolute", width: s * 1.42, left: -s * 0.21, top: -s * 0.36 }} /></span>;
const FRIENDS: [string, string, string, string][] = [["slim-i_tall-head", "Dre", "In your squad", "in"], ["big-i_tall-head", "Big Mo", "On now", "ask"], ["tall-i_tall-head", "Tommy K", "Playing in The Old Gym", "ask"], ["n3-i_tall-head", "Jules", "Was on 2 hours ago", "ping"]];
const Rows = ({ k, n = 4, gap = 8, h = 72 }: { k: PlaceKey; n?: number; gap?: number; h?: number }) => <div style={{ display: "grid", gap }}>{FRIENDS.slice(0, n).map(([f, a, b, s]) => <div key={a} style={{ display: "flex", alignItems: "center", gap: 12, height: h, padding: "0 10px 0 12px", borderRadius: 20, background: "rgb(255 255 255 / .09)" }}><Face who={f} /><span style={{ flex: 1, minWidth: 0 }}><b style={{ display: "block", fontSize: 18 }}>{a}</b><small style={{ fontSize: 14, color: s === "ping" ? dim : s === "in" ? placeOf(k).c : "#7ee6a4" }}>{b}</small></span>{s === "in" ? <b style={{ fontSize: 16, color: placeOf(k).c, paddingRight: 12 }}>✓ In</b> : <span style={{ display: "grid", placeItems: "center", width: 92, height: 50, borderRadius: 16, fontSize: 17, fontWeight: 700, ...(s === "ask" ? { background: placeOf(k).c, color: placeOf(k).on } : { background: "rgb(255 255 255 / .13)" }) }}>{s === "ask" ? "Invite" : "Notify"}</span>}</div>)}</div>;
const Invite = () => <Phone><Scene k="cage" w={390} h={844} floor={0.42} bare /><Back /><Man who="slim-i_hips" x={88} y={384} h={232} /><Man who="you-i_hips" x={196} y={396} h={262} /><Spot x={312} y={384} h={214} c="#ff8a3c" />
  <At left={0} right={0} bottom={0} height={448} padding="22px 16px 26px" borderRadius="30px 30px 0 0" background="#12111d"><h2 style={{ ...big, fontSize: 40 }}>Fill your squad</h2><p style={{ margin: "5px 0 14px", fontSize: 16, color: dim }}>One spot left. The computer takes it if nobody does.</p><Rows k="cage" n={4} gap={7} /></At></Phone>;
// ── 5: waiting together ─────────────────────────────────────────────────────
const Wait = () => <Phone><Scene k="cage" w={390} h={844} floor={0.6} bare /><Back /><At left={0} right={0} top={114} textAlign="center"><h1 style={{ ...big, fontSize: 60 }}>Get ready</h1><Pill>1 of 3 is ready</Pill></At>
  <Man who="slim-e_clap" x={74} y={606} h={330} /><Man who="you-i_shake" x={195} y={634} h={382} /><Man who="big-i_bent" x={318} y={606} h={330} dark={0.42} />
  <Name x={72} y={618} c="#7ee6a4">Dre is ready</Name><Name x={318} y={618}>Getting ready</Name>
  <At left={16} right={16} bottom={26} display="grid" gap={12}><Go k="cage" sub="Starts by itself when all three are ready">I'm ready</Go><div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}><Btn>Talk</Btn><Btn>Change clothes</Btn></div></At></Phone>;
// ── 6: which computer team ──────────────────────────────────────────────────
const TEAMS: [string, string, "won" | "now" | "next"][] = [["Sunday Shift", "You beat them 21 to 12", "won"], ["Rim Rattlers", "Your next game", "now"], ["Deep End", "Beat the Rim Rattlers first", "next"]];
const Trait = ({ t, c, children }: { t: string; c: string; children: ReactNode }) => <div style={{ flex: 1, padding: "12px 14px", borderRadius: 18, background: "rgb(8 9 16 / .7)", boxShadow: `inset 0 0 0 2px ${c}55` }}><b style={{ fontSize: 14, color: c }}>{t}</b><p style={{ margin: "3px 0 0", fontSize: 16, fontWeight: 600, lineHeight: 1.2 }}>{children}</p></div>;
const Steps = () => <div style={{ display: "flex", justifyContent: "center", gap: 8 }}>{TEAMS.map(([n, , s]) => <span key={n} style={{ display: "grid", placeItems: "center", height: 44, padding: "0 11px", borderRadius: 15, fontSize: 15, whiteSpace: "nowrap", fontWeight: 700, background: s === "now" ? "#ff8a3c" : "rgb(8 9 16 / .66)", color: s === "now" ? "#1c0f06" : s === "won" ? "#7ee6a4" : "rgb(255 255 255 / .62)" }}>{s === "won" ? `✓ ${n}` : n}</span>)}</div>;
const Rival = () => <Phone><Scene k="cage" w={390} h={844} floor={0.56} bare /><Back />
  <At left={0} right={0} top={108} textAlign="center"><h1 style={{ ...big, fontSize: 70 }}>Rim Rattlers</h1><Pill c="#ff8a3c">Should be close. Your first real test.</Pill></At>
  <Man who="rattlers0-i_bent" x={76} y={548} h={280} /><Man who="rattlers1-i_hips" x={314} y={548} h={312} /><Man who="rattlers2-i_tall" x={195} y={566} h={352} />
  <At left={16} right={16} bottom={26} display="grid" gap={12}><Steps /><div style={{ display: "flex", gap: 9 }}><Trait t="Watch out for" c="#ff7a6b">Quick and above the rim. They drive and dunk.</Trait><Trait t="Beat them" c="#7ee6a4">None of them can shoot. Stay off them.</Trait></div><Go k="cage" sub="Win and their shirt is yours">Play them</Go></At></Phone>;
// ── 7: after a game ─────────────────────────────────────────────────────────
const Prize = ({ s = 104 }: { s?: number }) => <div style={{ display: "flex", alignItems: "center", gap: 14, padding: 10, borderRadius: 22, ...glass }}><span style={{ position: "relative", flex: "none", width: s, height: s, borderRadius: 16, overflow: "hidden", background: "radial-gradient(circle at 50% 35%, #4a4560, #1b1928)" }}><img src="/pic/m-t1-i_hips-top.png" alt="" style={{ position: "absolute", width: s * 1.1, left: -s * 0.05, top: -s * 0.18 }} /></span><span style={{ flex: 1 }}><b style={{ display: "block", fontSize: 19, lineHeight: 1.15 }}>Two more games for the black hoodie</b><span style={{ display: "flex", gap: 6, marginTop: 11 }}>{[1, 1, 1, 0, 0].map((v, i) => <i key={i} style={{ flex: 1, height: 11, borderRadius: 6, background: v ? "#ff8a3c" : "rgb(255 255 255 / .2)" }} />)}</span></span></div>;
const End = () => <Phone><Scene k="cage" w={390} h={844} floor={0.55} bare /><At left={0} right={0} top={58} textAlign="center"><p style={{ ...big, fontSize: 40, color: "#ff8a3c" }}>You beat the Rim Rattlers</p><p style={{ ...big, fontSize: 124, marginTop: 6, textShadow: "0 5px 0 rgb(0 0 0 / .4)" }}>21<span style={{ opacity: 0.5, fontSize: 84 }}> 17</span></p><Pill>Your best yet: 11 points, 4 assists</Pill></At>
  <Man who="slim-e_fist" x={76} y={520} h={236} /><Man who="big-e_clap" x={318} y={522} h={262} /><Man who="you-e_flex" x={196} y={538} h={284} />
  <At left={16} right={16} bottom={26} display="grid" gap={12}><Prize /><Go k="cage" sub="Next up: Deep End">Next game</Go><div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}><Btn h={52}>Play them again</Btn><Btn h={52}>Done</Btn></div></At></Phone>;
// ── 8: the closet ───────────────────────────────────────────────────────────
const TOPS: [string, string?][] = [["t0"], ["t3"], ["t2"], ["t5"], ["t1", "2 more games"], ["t4", "Win 3 on The Stage"]];
const Shelf = ({ n = 6, s, cols = 3 }: { n?: number; s: number; cols?: number }) => <div style={{ display: "grid", gridTemplateColumns: `repeat(${cols}, ${s}px)`, gap: 9 }}>{TOPS.slice(0, n).map(([t, need], i) => <span key={t} style={{ position: "relative", height: s * 0.95, borderRadius: 18, overflow: "hidden", background: "radial-gradient(circle at 50% 35%, #4a5068, #1c2030)", boxShadow: i ? "none" : "0 0 0 4px #ff8a3c" }}><img src={`/pic/m-${t}-i_hips-top.png`} alt="" style={{ position: "absolute", width: s * 1.12, left: -s * 0.06, top: -s * 0.2, filter: need ? "brightness(.45)" : undefined }} />{need && <b style={{ position: "absolute", left: 4, right: 4, bottom: 6, textAlign: "center", fontSize: 13, lineHeight: 1.1 }}>{need}</b>}</span>)}</div>;
const Tabs = ({ h = 48 }: { h?: number }) => <div style={{ display: "grid", gridTemplateColumns: "repeat(5, 1fr)", gap: 6 }}>{["Tops", "Pants", "Hats", "Shoes", "Extras"].map((t, i) => <span key={t} style={{ display: "grid", placeItems: "center", height: h, borderRadius: 15, fontSize: 15, fontWeight: 700, background: i ? "rgb(255 255 255 / .1)" : "#fff", color: i ? "#fff" : "#0b0c12" }}>{t}</span>)}</div>;
const Colors = () => <div style={{ display: "flex", gap: 9 }}>{["#f0b429", "#c2452d", "#3f5fd6", "#2f6b4f", "#6d4bb8", "#e9e5da", "#1c1f27"].map((c, i) => <i key={c} style={{ flex: 1, height: 44, borderRadius: 14, background: c, boxShadow: i ? "inset 0 0 0 1px rgb(255 255 255 / .22)" : "0 0 0 3px #12141f, 0 0 0 6px #fff" }} />)}</div>;
const room = "radial-gradient(90% 60% at 50% 38%, #59607c, #262b3c 62%, #161925)";
const Closet = () => <Phone><At inset={0} background={room} /><At left={0} right={0} top={398} height={90} background="linear-gradient(#3a3f55, #161925)" /><Back /><At right={16} top={52} height={48} padding="0 18px" display="grid" placeItems="center" borderRadius={24} fontSize={16} fontWeight={700} {...glass}>Undo</At><At left={0} right={0} top={57}><h1 style={{ ...big, fontSize: 40, textAlign: "center" }}>Closet</h1></At>
  <Man who="you-i_tall" x={195} y={434} h={318} />
  <At left={0} right={0} bottom={0} height={392} padding="16px 16px 0" borderRadius="28px 28px 0 0" background="#12141f"><div style={{ display: "grid", gap: 13 }}><Tabs /><Shelf s={113} /><Colors /></div></At></Phone>;

// ── sideways ────────────────────────────────────────────────────────────────
const L = { w: 844, h: 390 };
const HomeW = () => <Phone {...L}><Scene k="cage" {...L} floor={0.68} /><Back x={26} y={18} />
  <At left={90} top={20}><h1 style={{ ...big, fontSize: 60 }}>The Cage</h1><Pill c="#ff8a3c">Your squad against the computer</Pill></At>
  <Man who="slim-i_hips" x={262} y={346} h={214} /><Man who="big-i_tall" x={470} y={346} h={226} /><Man who="you-i_hips" x={366} y={364} h={262} /><Name x={256} y={344}>Dre</Name><Name x={474} y={344}>Big Mo</Name>
  <At right={26} bottom={24} width={270} display="grid" gap={10}><Go k="cage" sub="First to 21, about 8 minutes">Play</Go><div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}><Btn h={50}>Places</Btn><Btn h={50}>Closet</Btn></div><Later h={50} /></At></Phone>;
const PlacesW = () => <Phone {...L}><Back x={26} y={18} /><At left={90} top={26}><h1 style={{ ...big, fontSize: 40 }}>Where to?</h1></At><At left={26} top={82} display="flex" gap={10}>{PLACES.map((p, i) => <Tile key={p.k} k={p.k} w={150} h={286} on={!i} />)}</At></Phone>;
const InviteW = () => <Phone {...L}><Scene k="cage" {...L} floor={0.68} bare /><Back x={26} y={18} /><Man who="slim-i_hips" x={122} y={350} h={236} /><Man who="you-i_hips" x={232} y={362} h={264} /><Spot x={348} y={350} h={222} c="#ff8a3c" />
  <At right={0} top={0} bottom={0} width={404} padding="20px 26px 0 18px" background="#12111d"><h2 style={{ ...big, fontSize: 36 }}>Fill your squad</h2><p style={{ margin: "3px 0 10px", fontSize: 15, color: dim }}>The computer takes any spot left empty.</p><Rows k="cage" n={4} gap={6} h={65} /></At></Phone>;
const RivalW = () => <Phone {...L}><Scene k="cage" {...L} floor={0.68} bare /><At inset={0} background="linear-gradient(270deg, rgb(13 11 28 / .9) 38%, transparent 62%)" /><Back x={26} y={18} /><Man who="rattlers0-i_bent" x={112} y={348} h={212} /><Man who="rattlers1-i_hips" x={330} y={348} h={240} /><Man who="rattlers2-i_tall" x={220} y={364} h={278} />
  <At right={26} top={18} bottom={20} width={404} display="grid" alignContent="space-between"><div><h1 style={{ ...big, fontSize: 58 }}>Rim Rattlers</h1><p style={{ margin: "2px 0 0", fontSize: 16, fontWeight: 650, color: "#ff8a3c" }}>Should be close. Your first real test.</p></div><div style={{ display: "flex", gap: 9 }}><Trait t="Watch out for" c="#ff7a6b">Quick and above the rim. They drive and dunk.</Trait><Trait t="Beat them" c="#7ee6a4">None of them can shoot. Stay off them.</Trait></div><Steps /><Go k="cage" h={64} sub="Win and their shirt is yours">Play them</Go></At></Phone>;
const EndW = () => <Phone {...L}><Scene k="cage" {...L} floor={0.68} bare /><At inset={0} background="linear-gradient(270deg, rgb(13 11 28 / .9) 38%, transparent 62%)" /><Man who="slim-e_fist" x={112} y={344} h={222} /><Man who="big-e_clap" x={334} y={348} h={246} /><Man who="you-e_flex" x={222} y={362} h={278} />
  <At right={26} top={16} bottom={20} width={384} display="grid" alignContent="space-between"><div style={{ display: "flex", alignItems: "end", gap: 14 }}><p style={{ ...big, fontSize: 96 }}>21<span style={{ opacity: 0.5, fontSize: 62 }}> 17</span></p><p style={{ ...big, fontSize: 30, color: "#ff8a3c", paddingBottom: 8 }}>You beat the<br />Rim Rattlers<span style={{ display: "block", fontFamily: "Barlow", fontSize: 15, fontWeight: 650, lineHeight: 1.2, textTransform: "none", color: "#fff", marginTop: 5 }}>11 points, 4 assists</span></p></div><Prize s={84} /><Go k="cage" h={64} sub="Next up: Deep End">Next game</Go><div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}><Btn h={48}>Play them again</Btn><Btn h={48}>Done</Btn></div></At></Phone>;
const ClosetW = () => <Phone {...L}><At inset={0} background={room} /><At left={0} width={420} bottom={0} height={66} background="linear-gradient(#3a3f55, #161925)" /><Back x={26} y={18} /><At left={90} top={26}><h1 style={{ ...big, fontSize: 40 }}>Closet</h1></At><Man who="you-i_tall" x={214} y={362} h={300} />
  <At right={0} top={0} bottom={0} width={430} padding="16px 26px 0 18px" background="#12141f"><div style={{ display: "grid", gap: 12 }}><Tabs h={46} /><Shelf s={122} /><Colors /></div></At></Phone>;

const Shot = ({ n, t, w, children, x }: { n: number; t: string; x: string; w: number; children: ReactNode }) => <figure style={{ margin: 0, width: w }}>{children}<figcaption style={{ marginTop: 20, fontSize: 21, lineHeight: 1.3, color: "#c9cedd" }}><b style={{ ...big, fontSize: 34, color: "#fff", marginRight: 10 }}>{n}. {t}</b><br />{x}</figcaption></figure>;
const only = new URLSearchParams(location.search).get("only");
const UP: [string, string, ReactNode][] = [
  ["Home", "You and your squad, in your own clothes. One big button plays.", <Home k="cage" next="Play" sub="First to 21, about 8 minutes" />],
  ["Places", "Tap Places. Each one says who you play and how.", <Places />],
  ["Another place", "Pick The Shore and everything changes: light, colors, court.", <Home k="park" next="Find a game" sub="Winner stays. First to 21" />],
  ["Invite", "Tap the empty spot. Friends who are on come first.", <Invite />],
  ["Waiting together", "You see who is ready. The game starts by itself.", <Wait />],
  ["Pick a computer team", "What they're good at, what beats them, what you win.", <Rival />],
  ["After the game", "The score, one thing you're close to, and the next game.", <End />],
  ["Closet", "Tap it, he wears it. Locked things say how to get them.", <Closet />],
];
const WIDE: [string, string, ReactNode][] = [["Home, sideways", "The same things, moved beside him.", <HomeW />], ["Places, sideways", "", <PlacesW />], ["Invite, sideways", "", <InviteW />], ["Pick a computer team, sideways", "", <RivalW />], ["After the game, sideways", "", <EndW />], ["Closet, sideways", "", <ClosetW />]];
createRoot(document.getElementById("root")!).render(
  <div className="rebuild gmd" style={{ width: 1850, padding: "50px 50px 40px", background: "#1b1f2b", color: "#fff" }}>
    {only !== "wide" && <><h1 style={{ ...big, fontSize: 84 }}>Park: the menu</h1><p style={{ margin: "8px 0 40px", fontSize: 25, color: "#c9cedd" }}>Drawings. Nothing is built. The places, names and people are made up. The teams are the ones in the game.</p>
    <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 390px)", justifyContent: "space-between", rowGap: 52 }}>{UP.map(([t, x, el], i) => <Shot key={t} n={i + 1} t={t} x={x} w={390}>{el}</Shot>)}</div></>}
    {only !== "up" && <div style={{ display: "grid", gridTemplateColumns: "repeat(2, 844px)", justifyContent: "space-between", rowGap: 40, marginTop: 56 }}>{WIDE.map(([t, x, el], i) => <Shot key={t} n={i + 9} t={t} x={x} w={844}>{el}</Shot>)}</div>}
  </div>,
);
void document.fonts.ready.then(async () => { await Promise.all([...document.images].map((i) => i.decode().catch(() => console.log("no picture", i.src)))); setTimeout(() => (document.title = "done"), 600); });
