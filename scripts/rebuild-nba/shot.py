"""Phone-size screenshots of Rebuild NBA from the local dev server.
usage: shot.py <save-name|-> <label>[@full]=<query>[#AnchorText] ...   (query like "tab=office&view=cap", or a path starting with /)
"""
import sys, json, asyncio
from playwright.async_api import async_playwright
BASE = "http://127.0.0.1:5199"
INJECT = """
async (save) => {
  await new Promise((res, rej) => {
    const req = indexedDB.open('bb-rebuild', 1);
    req.onupgradeneeded = () => { const db = req.result; if (!db.objectStoreNames.contains('saves')) db.createObjectStore('saves'); if (!db.objectStoreNames.contains('meta')) db.createObjectStore('meta'); };
    req.onsuccess = () => { const db = req.result; const tx = db.transaction(['saves','meta'], 'readwrite'); tx.objectStore('saves').put(save, 100);
      const t = save.teams[save.team]; tx.objectStore('meta').put({slot:0, team: save.team, teamName: t.city+' '+t.n, teamAb: t.ab, color: t.c, color2: t.c2, season: save.season, record: '0-0', phase: save.phase, updated: save.updated||Date.now()}, 100);
      tx.oncomplete = () => res(1); tx.onerror = () => rej(tx.error); };
    req.onerror = () => rej(req.error);
  });
}
"""
async def main():
    save_name = sys.argv[1]; jobs = sys.argv[2:]
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox", "--use-angle=swiftshader", "--no-proxy-server"])
        ctx = await b.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=1, is_mobile=True, has_touch=True)
        page = await ctx.new_page()
        errs = []
        page.on("pageerror", lambda e: errs.append(str(e)[:300]))
        page.on("console", lambda m: errs.append("console:" + m.text[:300]) if m.type == "error" and "favicon" not in m.text and "Failed to load resource" not in m.text else None)
        await page.goto(BASE + "/rebuild", wait_until="networkidle", timeout=180000)
        await page.wait_for_timeout(2500)
        await page.evaluate("() => { try { localStorage.setItem('bb-rebuild-app', JSON.stringify({seen: true, toured: true, sport: 'nba'})); } catch {} }")
        if save_name != "-":
            save = json.load(open(f"/tmp/nb/saves/{save_name}.json"))
            await page.evaluate(INJECT, save)
        for job in jobs:
            label, _, query = job.partition("=")
            query, _, anchor = query.partition("#")
            full = label.endswith("@full"); label = label.replace("@full", "")
            url = BASE + (query if query.startswith("/") else "/rebuild/n0?" + query)
            await page.goto(url, wait_until="domcontentloaded", timeout=120000)
            await page.wait_for_timeout(2600)
            if anchor:
                await page.evaluate("""(t) => { const els=[...document.querySelectorAll('h2,h3,div,span,button')].filter(e => e.textContent.trim()===t); const e=els[els.length-1]; if (e) e.scrollIntoView({block:'start'}); }""", anchor)
                await page.wait_for_timeout(400)
            await page.screenshot(path=f"/tmp/nb/shots/{label}.png", full_page=full)
            w = await page.evaluate("() => document.documentElement.scrollWidth")
            txt = await page.evaluate("() => document.body.innerText")
            bad = [k for k in ("undefined", "NaN", "[object") if k in txt]
            print("shot", label, "width", w, "bad", bad, "errors:", errs[-2:] if errs else "none")
        await b.close()
asyncio.run(main())
