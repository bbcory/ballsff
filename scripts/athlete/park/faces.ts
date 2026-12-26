// The faces of today's man: the forty of the eight football teams as they look on the field, in their own clothes, 144 px each.
// Makes public/park/men/<id>.webp (faces.sh). Again whenever a man's look or clothes change.
import { footballOutfits } from "@/components/park/clothes/football-outfits";
import { SQUAD_NOW } from "@/components/park/clothes/park-outfits";
import { openStage } from "@/components/park/menu/squad-stage-view";
import { footballCrew } from "@/lib/park/football/brain/men";
import { FOOTBALL_TEAMS } from "@/lib/park/football/teams";
import { footballLook } from "@/lib/rebuild/play/looks";
if (localStorage.getItem("bb-arcade") !== "1") { localStorage.setItem("bb-arcade", "1"); location.reload(); }
const cv = document.createElement("canvas"); cv.style.cssText = "position:fixed;left:-999px;width:448px;height:448px"; document.body.append(cv);
const st = await openStage(cv, 0), all = document.getElementById("all")!; let n = 0;
// (&only=Signal,Deadbolt: just these, for whoever blinked.)
const only = new URLSearchParams(location.search).get("only")?.split(",");
const half = new URLSearchParams(location.search).get("half");
for (const t of half === null ? FOOTBALL_TEAMS : FOOTBALL_TEAMS.slice(Number(half) * 4, Number(half) * 4 + 4)) {
  const worn = footballOutfits(t.id, [], SQUAD_NOW["you"]!, "nobody");
  for (const p of footballCrew(t, 5)) {
    if (only && !only.includes(p.n)) continue;
    const look = footballLook(p), src = await st.shot({ id: p.id, ht: p.ht, wt: p.wt, num: p.j, outfit: worn[p.id], look: { skin: look.skin, hero: look.hero } } as never, "head", 0.35);
    if (!src || !worn[p.id]) { console.log("NOTHING", p.id); continue; }
    const im = new Image(); im.src = src; await im.decode();
    const c = document.createElement("canvas"); c.width = c.height = 144; const g = c.getContext("2d")!; g.imageSmoothingQuality = "high"; g.drawImage(im, 0, 0, 144, 144);
    const b = await new Promise<Blob>((ok) => c.toBlob((x) => ok(x!), "image/webp", 0.86)); await fetch(`/shot?name=park-men/${p.id}`, { method: "POST", body: b }); n++;
    const d = document.createElement("div"); d.append(c, document.createElement("br"), `${p.n}`); all.append(d);
  }
}
console.log(`FACES ${n}`); document.title = "done";
