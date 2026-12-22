"""Phone-size screenshots of Rebuild NHL from a local dev server (VITE_REBUILD_OPEN=1 bunx vite dev --port 5199 --host 127.0.0.1).
usage: nhl-shots.py <save dir> <out dir> <save>:<label>[@full]=<query>[#Button text>Button text] ...
Reports page width, cut-off text, small tap targets and errors for every shot.
"""
import sys, json, asyncio, os
from playwright.async_api import async_playwright
BASE = "http://127.0.0.1:5199"
W = int(os.environ.get("W", "390"))
PUT = """async (save) => { await new Promise((res, rej) => { const q = indexedDB.open('bb-rebuild', 1);
 q.onupgradeneeded = () => { const d = q.result; for (const s of ['saves','meta']) if (!d.objectStoreNames.contains(s)) d.createObjectStore(s); };
 q.onsuccess = () => { const d = q.result; const t = d.transaction(['saves','meta'],'readwrite'); t.objectStore('saves').put(save, 300); const m = save.teams[save.team];
  t.objectStore('meta').put({slot:300, teamName:m.n, teamAb:m.ab, color:m.c, color2:m.c2, season:save.season, when:'2026-27', record:'20-11-3', updated:Date.now()}, 300); t.oncomplete = () => { d.close(); res(1); }; t.onerror = () => rej(t.error); }; q.onerror = () => rej(q.error); }); }"""
CHECK = """() => { const out = []; const vis = (e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
 const root = [...document.querySelectorAll('[role=dialog]')].pop() || document.body;
 for (const e of root.querySelectorAll('*')) { if (!vis(e) || e.closest('.sr-only')) continue; const cs = getComputedStyle(e); const own = [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
  if (own && e.scrollWidth > e.clientWidth + 1 && cs.overflowX !== 'visible' && cs.display !== 'inline' && !e.closest('[data-scroll]')) out.push('cut:' + e.textContent.trim().slice(0, 40));
  if (own && e.getBoundingClientRect().right > innerWidth + 1 && !e.closest('.nh-tabs, .no-scrollbar, .overflow-x-auto')) out.push('off:' + e.textContent.trim().slice(0, 40)); }
 const t = document.body.innerText; for (const k of ['undefined', 'NaN', '[object', 'null']) if (t.includes(k)) out.push('BAD ' + k); return [...new Set(out)].slice(0, 14); }"""

async def main():
    saves, out, jobs = sys.argv[1], sys.argv[2], sys.argv[3:]
    os.makedirs(out, exist_ok=True)
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox", "--no-proxy-server"])
        c = await b.new_context(viewport={"width": W, "height": 844}, is_mobile=True, has_touch=True)
        g = await c.new_page()
        errs = []
        g.on("pageerror", lambda e: errs.append(str(e)[:400]))
        g.on("console", lambda m: errs.append("c:" + m.text[:300]) if m.type == "error" and "Failed to load" not in m.text and "favicon" not in m.text else None)
        await g.goto(BASE + "/rebuild", wait_until="domcontentloaded", timeout=180000)
        await g.wait_for_timeout(4000)
        await g.evaluate("() => localStorage.setItem('bb-rebuild-app', JSON.stringify({seen: true, toured: true, sport: 'nhl'}))")
        for j in jobs:
            head, _, q = j.partition("=")
            sv, _, label = head.partition(":")
            full = label.endswith("@full")
            label = label.replace("@full", "")
            q, _, taps = q.partition("#")
            if sv != "-":
                await g.evaluate(PUT, json.load(open(f"{saves}/{sv}.json")))
            await g.goto(BASE + (q if q.startswith("/") else f"/rebuild/h0?{q}"), wait_until="domcontentloaded", timeout=180000)
            try:
                await g.wait_for_selector(".nh, .nh-sec", timeout=60000)
            except Exception:
                print(label, "never rendered")
            await g.wait_for_timeout(900)
            for t in [x for x in taps.split(">") if x]:
                try:
                    if t.startswith("css:"):
                        await g.locator(t[4:]).first.click(timeout=5000)
                    else:
                        loc = g.get_by_role("button", name=t)
                        await loc.first.click(timeout=5000)
                    await g.wait_for_timeout(900)
                except Exception as e:
                    print("   tap failed:", t, str(e).split("\n")[0][:120])
            bad = await g.evaluate(CHECK)
            w = await g.evaluate("() => document.documentElement.scrollWidth")
            await g.screenshot(path=f"{out}/{label}.png", full_page=full)
            print(label, "" if w <= W else f"WIDE {w}", bad or "", errs[:3] or "")
            errs.clear()
        await b.close()
asyncio.run(main())
