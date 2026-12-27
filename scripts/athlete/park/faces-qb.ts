// The faces of TWO ON TWO's four quarterbacks, as they look on the field, 144 px each: public/park/qb/<id>.webp (faces-qb.sh). Again whenever one's look or clothes change.
import { PASSER_OUTFITS } from "@/components/park/clothes/football-outfits";
import { openStage } from "@/components/park/menu/squad-stage-view";
import { PASSERS } from "@/lib/park/football/lot-looks";
if (localStorage.getItem("bb-arcade") !== "1") { localStorage.setItem("bb-arcade", "1"); location.reload(); }
const cv = document.createElement("canvas"); cv.style.cssText = "position:fixed;left:-999px;width:448px;height:448px"; document.body.append(cv);
const st = await openStage(cv, 0), all = document.getElementById("all")!; let n = 0;
for (const p of PASSERS) {
  const src = await st.shot({ id: `qb-${p.id}`, ht: 74, wt: 205, num: p.j, outfit: PASSER_OUTFITS[p.id], look: { skin: p.skin, hero: p.hero } } as never, "head", 0.35);
  if (!src) { console.log("NOTHING", p.id); continue; }
  const im = new Image(); im.src = src; await im.decode();
  const c = document.createElement("canvas"); c.width = c.height = 144; const g = c.getContext("2d")!; g.imageSmoothingQuality = "high"; g.drawImage(im, 0, 0, 144, 144);
  const b = await new Promise<Blob>((ok) => c.toBlob((x) => ok(x!), "image/webp", 0.86)); await fetch(`/shot?name=park-qb/${p.id}`, { method: "POST", body: b }).catch(() => undefined); n++;
  all.append(c);
}
console.log(`FACES ${n}`); document.title = "done";
