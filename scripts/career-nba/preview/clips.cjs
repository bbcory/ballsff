// Career · Basketball: a sheet of frames for each animation set, to look at before it counts as done.
//   node scripts/career-nba/preview/clips.cjs <out dir> [real=0|1] [set ...]
// Needs the local-only lab mount (see lab.tsx) and the dev server on 5199. Then: python3 sheet.py <out dir>
const { chromium } = require("playwright");
const fs = require("fs");
const ALL = ["jumper.set", "jumper.standard", "jumper.quick", "jumper.lightning", "dunk.one", "dunk.two", "dunk.tomahawk", "dunk.windmill", "layup.glass", "layup.fingerroll", "layup.floater", "layup.euro", "layup.reverse", "handles.basic", "handles.elite", "post.plain", "post.fade", "pass.chest", "pass.onehand", "pass.nolook", "pass.behind", "celebrate.flex", "celebrate.three", "celebrate.pump", "celebrate.shrug", "celebrate.quiet", "celebrate.point", "celebrate.salute", "celebrate.rock"];
(async () => {
  const out = process.argv[2] || "/tmp/clips";
  const real = process.argv[3] || "0";
  const sets = process.argv.slice(4).length ? process.argv.slice(4) : ALL;
  fs.mkdirSync(out, { recursive: true });
  const b = await chromium.launch({ args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
  for (const set of sets) {
    const p = await b.newPage({ viewport: { width: 520, height: 420 } });
    p.on("pageerror", (e) => console.log("PAGEERR", set, e.message.slice(0, 160)));
    await p.goto(`http://127.0.0.1:5199/rebuild#lab=${set}&real=${real}`, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => !!window.__lab, null, { timeout: 90000 });
    // Run to the moment the move starts, then a frame every three steps.
    let st = null;
    const slot = set.split(".")[0];
    const startOn = (s) => (slot === "pass" ? s.last === "pass" : slot === "handles" ? s.last === "move" : slot === "celebrate" ? s.last === "make" : s.act === "shoot");
    for (let i = 0; i < 700; i++) {
      st = await p.evaluate(() => window.__lab.advance(1, false));
      if (startOn(st)) break;
    }
    const frames = slot === "celebrate" ? 14 : 16;
    const step = slot === "celebrate" ? 7 : slot === "pass" ? 2 : 3;
    const info = [];
    for (let f = 0; f < frames; f++) {
      await p.screenshot({ path: `${out}/${set}-${String(f).padStart(2, "0")}.png` });
      st = await p.evaluate((k) => window.__lab.advance(k), step);
      if (f === 2) info.push(JSON.stringify(st));
    }
    console.log(set, info.join(" "));
    await p.close();
  }
  await b.close();
})();
