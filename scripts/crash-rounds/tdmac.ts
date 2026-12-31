// A touchdown with its group dance on the Mac, sideways and upright: frames without pictures, then one go of each with them.
//   PW=<playwright> bun tdmac.ts <port> <out>
import { mkdirSync, readFileSync } from "node:fs";
const { webkit } = await import(process.env["PW"]!);
const [port, out] = process.argv.slice(2);
mkdirSync(out!, { recursive: true });
const HOOK = readFileSync(`${import.meta.dir}/td/td-now.js`, "utf8");
const SIZES = { sideways: { width: 844, height: 390 }, upright: { width: 390, height: 844 } } as const;
for (const how of ["sideways", "upright"] as const)
  for (const n of [1, 2, 3, 4]) {
    const pictures = n === 4;
    const b = await webkit.launch({ headless: true });
    try {
      const c = await b.newContext({ viewport: SIZES[how], hasTouch: true, isMobile: true, deviceScaleFactor: 3 });
      await c.route("**/*", (r: any) => { const u = new URL(r.request().url()); return u.hostname === "127.0.0.1" || u.protocol === "data:" || u.protocol === "blob:" ? r.continue() : r.abort(); });
      const p = await c.newPage(), errs: string[] = [];
      p.on("pageerror", (e: any) => errs.push(e.message.slice(0, 160)));
      await p.goto(`http://127.0.0.1:${port}/td.html`, { timeout: 240000 });
      await p.waitForTimeout(15000);
      await p.evaluate(HOOK);
      let done = false, pics = 0;
      const going = (p.evaluate(() => (window as any).tdNow(180000).then((r: unknown) => JSON.stringify(r))) as Promise<string>).then((r) => ((done = true), r));
      while (pictures && !done) {
        await p.waitForTimeout(700);
        const scored = await p.evaluate(() => { const s = (window as any).tdStage?.(); return !!s?.sim?.result?.td; }).catch(() => false);
        if (scored && pics < 6) await p.screenshot({ path: `${out}/${how}-${++pics}.png`, scale: "css", timeout: 60000 }).catch(() => undefined);
      }
      console.log(`SUMMARY tdmac ${how} ${n}${pictures ? " (with pictures: frame times do not count)" : ""}: ${await going}${errs.length ? " ERR " + errs[0] : ""}`);
    } catch (e: any) { console.log(`SUMMARY tdmac ${how} ${n} FAILED ${String(e.message).slice(0, 250)}`); }
    finally { await b.close().catch(() => undefined); }
  }
process.exit(0);
