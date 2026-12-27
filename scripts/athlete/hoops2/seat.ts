// His seat before a game (components/career/seat3d.ts) as pictures: hoops2/seat.html?sport=nfl[&bench=1: he doesn't start][&n=10][&w=420&h=240][&gear=1: with everything on][&to=seat]. Saves source/shots/hoops2/<to>.
import { SEAT, SeatScene } from "@/components/career/seat3d";
import type { GameAsk } from "@/lib/career/contract";
localStorage.setItem("bb-arcade", "1");
const q = new URLSearchParams(location.search), num = (k: string, d: number) => Number(q.get(k) ?? d), N = num("n", 10), W = num("w", 420), HH = num("h", 240), nfl = q.get("sport") === "nfl";
const look = { skin: "#8d5a3c", head: "", face: {}, hair: { style: "short", color: "#17120f" }, beard: { style: "none", color: "#17120f" }, brow: { style: 1, color: "#17120f" }, eye: "#3a2718", frame: "", flesh: {}, marks: {}, shape: {}, tattoos: {} };
const ask = { sport: nfl ? "nfl" : "nba", mode: "moments", level: "pro", seed: num("seed", 11), home: true, role: q.has("bench") ? { starter: false, share: num("share", 0.4) } : { starter: true, share: 0.8 }, trust: 60, chem: 60,
  player: { id: "seat-me", sport: nfl ? "nfl" : "nba", first: "Jordan", last: "Rivers", num: "7", body: { ht: nfl ? 74 : 78, wt: nfl ? 215 : 212, hand: "right" }, look, gear: q.has("gear") ? { home: { visor: "mirror", maskColor: "#1b1e26", eyeBlack: "paint", towel: "front", sleeveL: "full", sleeveColor: "#17181c", elbowR: "pad", bicepR: "band", wristR: "thick", bandColor: "#f0b84a", gloves: "receiver", gloveC: "#f0b84a", legSleeveL: "full", legColor: "#17181c", socks: "high", sockC: "#f4f4f2", cleats: "high", shoeC: "#f0b84a", spats: "spats", spatColor: "#ffffff" } } : {} }, us: { name: "Harbor", ab: "HAR", c: "#1f5fae", c2: "#f0b84a", ovr: 80, roster: [] }, them: { name: "Summit", ab: "SUM", c: "#8a1538", c2: "#f4f4f2", ovr: 80, roster: [] } } as unknown as GameAsk;
const cv = document.getElementById("c") as HTMLCanvasElement; cv.style.width = `${W}px`; cv.style.height = `${HH}px`;
const t0 = performance.now(), s = await SeatScene.make(cv, ask), made = performance.now() - t0, cols = num("cols", 2), out = document.createElement("canvas"), g = out.getContext("2d")!;
let line = "", ended = 0; const says: string[] = [];
if (!s) (window as unknown as { said: string }).said = "NO SCENE";
else {
  s.onSay = (l, x, y) => { line = l ?? ""; if (l) says.push(`${l} at ${x.toFixed(2)},${y.toFixed(2)}`); }; s.onEnd = () => ended++;
  out.width = W * cols; out.height = HH * Math.ceil(N / cols); g.font = "14px sans-serif";
  const at = q.has("at") ? q.get("at")!.split(",").map(Number) : Array.from({ length: N }, (_, i) => 0.3 + (i / (N - 1)) * (SEAT.end - 0.5)); let k = 0; s.at = 0;
  for (let f = 0; f < (SEAT.end + 0.2) * 60; f++) { s.step(1 / 60); if (k < at.length && s.at >= at[k]!) { const [x, y] = [(k % cols) * W, Math.floor(k / cols) * HH]; g.drawImage(cv, 0, 0, cv.width, cv.height, x, y, W, HH); g.fillStyle = "#fff"; g.fillText(`${s.at.toFixed(1)} s  ${line}`, x + 6, y + 16); k++; } }
  (window as unknown as { said: string }).said = `made in ${Math.round(made)} ms, ended ${ended}, ${says.join(" | ")}`;
  (window as unknown as { pic: string }).pic = out.toDataURL("image/jpeg", 0.88);
  if (q.has("to")) await fetch(`/shot?name=hoops2/${q.get("to") ?? "seat"}`, { method: "POST", body: await new Promise<Blob>((ok) => out.toBlob((b) => ok(b!))) }); s.dispose();
}
document.title = "done";
