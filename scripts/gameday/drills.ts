// One played through each drill in the real app: bun scripts/gameday/drills.ts [nfl|nba]. Needs modes-server.sh. Pictures go to $OUT.
import { browser, sleep } from "./drive";
import { BALL_BOT, press, report, scene, start } from "./modes";

const HOOP = (await import("node:fs").then((f) => /const HOOP_BOT = `([\s\S]*?)`;\r?\n/.exec(f.readFileSync("scripts/gameday/modes.ts", "utf8"))![1]!)).replace("s.clock<240", "s.clock<240||s.gclock<330");
const only = process.argv[2], W = Number(process.env["DRILL_W"] ?? 390);
const b = await browser();
try {
  for (const [sport, name] of [["nfl", "Two-minute drill"], ["nba", "Last shot"]] as const) {
    if (only && only !== sport) continue;
    const g = await b.page(`drill-${sport}`);
    for (const w of [320, 390]) {
      await g.size(w, w === 320 ? 690 : 844);
      await start(g);
      await g.go(`/rebuild?at=gameday&sport=${sport}`, 8000);
      if (process.env["ROWS"]) console.log(sport, w, "drill switch text:", await g.eval(`JSON.stringify([document.querySelector(".rx-quiet")?.getAttribute("data-four"), document.querySelector(".rx-quiet")?.innerText, localStorage.getItem("bb-arcade"), location.search])`));
      await g.eval(`document.querySelector('.rx-quiet')?.scrollIntoView({block:'end'})`);
      await sleep(400);
      await g.shot(`${sport}-row-${w}`);
      console.log(sport, w, "row:", await g.eval(`JSON.stringify([...document.querySelectorAll('.rx-quiet button')].map((x)=>{const r=x.getBoundingClientRect();return [x.innerText.trim(),Math.round(r.x),Math.round(r.y),Math.round(r.width),getComputedStyle(x).fontSize]}))`));
    }
    if (process.env["ROWS"]) continue;
    await g.size(W, W === 320 ? 690 : 844);
    await start(g);
    await g.go(`/rebuild?at=gameday&sport=${sport}`, 6000);
    await press(g, name);
    if (!(await scene(g, sport))) continue;
    await sleep(2500);
    await g.shot(`${sport}-${W}-start`);
    console.log(sport, "starts:", (await g.text()).replace(/\n+/g, " | ").slice(0, 220));
    await g.eval(sport === "nfl" ? BALL_BOT : HOOP);
    const end = sport === "nfl" ? `[...document.querySelectorAll('button')].some((x)=>x.innerText.trim()==='Again')` : `/Made it on the|Try \\d of 3|Three tries/.test(document.body.innerText) && [...document.querySelectorAll('button')].some((x)=>/^(Next|Again|New one)$/.test(x.innerText.trim()))`;
    for (let n = 0; n < (sport === "nfl" ? 1 : 4); n++) {
      const done = await g.until(end, 150000, 300);
      if (sport === "nfl") await g.eval("clearInterval(window.__bot)");
      await sleep(800);
      await g.shot(`${sport}-${W}-end-${n + 1}`);
      console.log(sport, done ? "ended:" : "DID NOT END:", (await g.text()).replace(/\n+/g, " | ").slice(0, 500));
      if (!done) break;
      // The card's own button: Next, then Again.
      await g.eval(`[...document.querySelectorAll('button')].find((x)=>/^(Next|Again|New one)$/.test(x.innerText.trim()))?.click()`);
      await sleep(3000);
      await g.shot(`${sport}-${W}-after-${n + 1}`);
      console.log(sport, "after:", (await g.text()).replace(/\n+/g, " | ").slice(0, 160));
    }
    await report(g, `${name}`);
  }
} finally {
  await b.close();
}
process.exit(0);
