"""Times lineup edits on the real screen at phone speed (CPU slowed 4x). Usage: time.py LABEL [query]"""
import asyncio, sys
from playwright.async_api import async_playwright
LABEL = sys.argv[1]; Q = sys.argv[2] if len(sys.argv) > 2 else ""
JS_WAIT = """(async ([sel, gone]) => { const t0 = performance.now(); for (;;) { const el = [...document.querySelectorAll(sel)][0];
  const ok = gone ? !el && getComputedStyle(document.body).pointerEvents !== 'none' : Boolean(el) && el.getAnimations().every((a) => a.playState !== 'running');
  if (ok) return performance.now() - t0; if (performance.now() - t0 > 8000) return -1; await new Promise(requestAnimationFrame); } })"""
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        c = await b.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2, has_touch=True, is_mobile=True)
        g = await c.new_page()
        g.on("pageerror", lambda e: print("ERR", str(e)[:300]))
        await g.goto("http://127.0.0.1:5198/?" + Q, wait_until="domcontentloaded", timeout=120000)
        await g.get_by_text("Player Number1", exact=True).first.wait_for(timeout=90000)
        await g.wait_for_timeout(2500)
        s = await c.new_cdp_session(g); await s.send("Emulation.setCPUThrottlingRate", {"rate": 4})
        opens, moves, frees = [], [], []
        for a, z in [("1", "12"), ("12", "1"), ("3", "11"), ("11", "3"), ("2", "14")]:
            # tap the player: until his options are up and still
            r = await g.evaluate("""async (n) => { const b = [...document.querySelectorAll('section button')].find((b) => b.innerText.split('\\n').some((t) => t === 'Player Number' + n || t === 'P. Number' + n));
              const t0 = performance.now(); b.click();
              for (;;) { const d = document.querySelector('[role=dialog]'); if (d && d.getAnimations().every((a) => a.playState !== 'running')) return performance.now() - t0; if (performance.now() - t0 > 8000) return -1; await new Promise(requestAnimationFrame); } }""", a)
            opens.append(r)
            r = await g.evaluate("""async ([n, z]) => { const d = document.querySelector('[role=dialog]'); const o = [...d.querySelectorAll('li button')].find((b) => b.innerText.split('\\n').some((t) => t.trim() === 'Player Number' + z)); if (!o) return [-2, -2, d.innerText.slice(0, 400)];
              const list = () => [...document.querySelectorAll('section ul')].map((u) => u.textContent).join('|'); const was = list();
              const t0 = performance.now(); o.click(); let shown = 0;
              for (;;) { const now = performance.now() - t0; if (!shown && list() !== was) shown = now;
                if (shown && !document.querySelector('[role=dialog]') && getComputedStyle(document.body).pointerEvents !== 'none') return [shown, now]; if (now > 8000) return [shown, -1]; await new Promise(requestAnimationFrame); } }""", [a, z])
            moves.append(r[0]); frees.append(r[1])
            if r[0] == -2: print(r[2])
        r = await g.evaluate("""async () => { const b = [...document.querySelectorAll('button')].find((b) => b.innerText.trim().toUpperCase() === 'SAVE LINEUP'); if (!b) return -3; const t0 = performance.now(); b.click();
          for (;;) { if (![...document.querySelectorAll('button')].some((b) => /save lineup|saving/i.test(b.innerText))) return performance.now() - t0; if (performance.now() - t0 > 9000) return -1; await new Promise(requestAnimationFrame); } }""")
        await g.wait_for_timeout(2500); await g.screenshot(path=f"/tmp/lineup-{LABEL}.png")
        f = lambda x: " ".join(str(round(v)) for v in x)
        print(f"{LABEL}: tap a player -> options ready {f(opens)} ms | pick a move -> shows {f(moves)} ms, can tap again {f(frees)} ms | Save tapped -> done {round(r)} ms | saves sent {await g.evaluate('__calls.filter(c=>c.n===`saveTeamLineup`).length')}")
        await b.close()
asyncio.run(main())
