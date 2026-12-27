// Stances and standing dribbles side by side, from the front and from the side: hoops2/habit.html?ids=gd_high,o_low&save=sheets/habit
import { Show } from "../phone/moves";
import { loadAthletes } from "@/components/rebuild/athlete/athlete";
import { loadHero } from "@/components/rebuild/athlete/hero";
import { want } from "@/components/rebuild/athlete/packs";
localStorage.setItem("bb-arcade", "1");
const q = new URLSearchParams(location.search), ids = (q.get("ids") ?? "gd_high").split(","), [w, h, cols] = [170, 190, 10];
await Promise.all([loadAthletes("nba"), loadHero(1), loadHero(2), ...["defense", "handle", "street", "dribble", "cheer", "offball", "reads", "feel"].map((p) => want(`nba-${p}` as never))]);
const cv = document.getElementById("c") as HTMLCanvasElement, out = Object.assign(document.createElement("canvas"), { width: w * cols, height: h * ids.length }), x = out.getContext("2d")!;
ids.forEach((id, row) => {
  const s = new Show(cv, "nba", id, 1, false) as any; s.r.setPixelRatio(1); s.r.setSize(w, h, false); let c = 0;
  for (let i = 0; i < 150; i++) {
    s.frame(1 / 60); if (i < 20 || (i - 20) % 12 || c >= cols) continue;
    const side = c >= cols / 2; s.cam.aspect = w / h; s.cam.position.set(side ? 19 : 4, 4.6, side ? 3 : 19); s.cam.lookAt(0, 3.1, 0); s.cam.updateProjectionMatrix(); s.r.render(s.scene, s.cam);
    x.drawImage(cv, c * w, row * h, w, h); x.fillStyle = "#fff"; x.font = "13px sans-serif"; if (c === 0) x.fillText(id, 4, row * h + 14); c++;
  }
  s.end();
});
await fetch(`/shot?name=${q.get("save") ?? "sheets/habit"}`, { method: "POST", body: await new Promise<Blob>((ok) => out.toBlob((b) => ok(b!))) }); document.title = "done";
