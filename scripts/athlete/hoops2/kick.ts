// The kick scene, close up: kick.html?k=fg|punt&save=name (frames from just before the kick).
import { Stage } from "@/components/rebuild/gameday/stage3d";
import { kickUnit } from "@/components/rebuild/gameday/kick-unit";
import { loadAthletes } from "@/components/rebuild/athlete/athlete";
const q = new URLSearchParams(location.search), kind = (q.get("k") ?? "fg") as "fg" | "punt", W = 300, H = 230; if (localStorage.getItem("bb-arcade") !== "1") { localStorage.setItem("bb-arcade", "1"); location.reload(); }
(globalThis as any).__KEEP = true; await loadAthletes("nfl"); { const { loadHero } = await import("@/components/rebuild/athlete/hero"); const { want } = await import("@/components/rebuild/athlete/packs"); await Promise.all([loadHero(1, true), loadHero(2, true), want("nfl-kicks"), want("nfl-stances")]); }
const cv = document.getElementById("g") as HTMLCanvasElement, st = new Stage(cv); st.resize(W, H, 1);
const { fake, ball, sim } = kickUnit(kind, Number(q.get("yl") ?? 60)) as any, kit = { oc: "#1d3f8f", oc2: "#f2c230", dc: "#7a1230", ez: "#1d3f8f", ezName: "HOME" } as any;
const o = document.createElement("canvas"), n = 16; o.width = W * 8; o.height = H * 2; const x = o.getContext("2d")!; let clock = 0;
for (let i = 0; i < 60 + n * 4; i++) {
  const t = (i - 60) / 60; if (i === 60) st.play("K", "kick", 0.5);
  if (t > 0.22) { const y0 = kind === "fg" ? -7 : -13, k = (t - 0.22) / 1.9; fake.phase = "air"; ball.y = y0 + 45 * k; ball.z = 44 * k * (1 - k); ball.air = { x0: 20, y0, x1: 20, y1: 40, t: t - 0.22, dur: 1.9, peak: 11, to: "", kind: "lob" }; }
  clock += 1 / 60; st.aim({ fx: 20, fy: kind === "fg" ? -7.5 : -13.8, back: 5, height: 2.6, ahead: 1, flip: false, lift: 0, speed: 20, orbit: Number(q.get("a") ?? 1.1) } as any, 1 / 60, i < 3); st.frame(sim, kit, { clock, shake: 0, toGo: 0, side: "o" } as any, 1 / 60);
  if (i >= 56 && (i - 56) % 4 === 0) { const j = (i - 56) / 4; if (j < n) x.drawImage(cv, (j % 8) * W, Math.floor(j / 8) * H); }
}
cv.style.display = "none"; document.body.append(o);
await fetch(`/shot?name=${q.get("save") ?? "kick"}`, { method: "POST", body: await new Promise<Blob>((ok) => o.toBlob((b) => ok(b!))) }); document.title = "done";
