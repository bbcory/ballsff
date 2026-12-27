"""Saves on the real screen: overlapping saves land in order, and a refused save gives the moves back."""
import asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        async def run(name, q, script):
            g = await b.new_page(viewport={"width": 390, "height": 844}); g.on("pageerror", lambda e: print("ERR", str(e)[:300]))
            await g.goto("http://127.0.0.1:5198/?" + q, timeout=120000); await g.get_by_text("Player Number1", exact=True).first.wait_for(timeout=60000); await g.wait_for_timeout(1200)
            async def move(a, z):
                await g.evaluate("""(n)=>[...document.querySelectorAll('section button')].find(b=>b.innerText.split('\\n').some(t=>t==='Player Number'+n||t==='P. Number'+n)).click()""", a); await g.wait_for_selector("[role=dialog]")
                await g.evaluate("""(z)=>[...document.querySelectorAll('[role=dialog] li button')].find(b=>b.innerText.split('\\n').some(t=>t.trim()==='Player Number'+z)).click()""", z); await g.wait_for_timeout(120)
            async def save(): await g.get_by_role("button", name="Save lineup").click(); await g.wait_for_timeout(80)
            async def st():
                t = await g.evaluate("document.body.innerText"); s = (await g.evaluate("__seats()")).split(",")
                rows = await g.evaluate("[...document.querySelectorAll('section ul')][0].innerText.split('\\n').filter(x=>x.startsWith('Player')).map(x=>x.slice(13)).slice(0,5).join()")
                i = t.find("unsaved"); return f"screen {rows} | server {','.join(x[1:] for x in s[:5])} | {'UNSAVED ' + t[max(0,i-3):i+15].strip() if i >= 0 else 'saved'} | saves {await g.evaluate('__calls.filter(c=>c.n===`saveTeamLineup`).length')} | toast {await g.evaluate('[...document.querySelectorAll(`[data-sonner-toast]`)].map(x=>x.innerText).join(` / `)')}"
            print("==", name); await script(g, move, save, st); await g.close()
        async def two(g, move, save, st):
            await move("1", "12"); await save(); print("after save 1 tap:", await st())
            await move("3", "11"); await save(); print("after save 2 tap:", await st())
            await g.wait_for_timeout(4500); print("settled:         ", await st())
        await run("two saves on top of each other", "save=1500", two)
        await run("the first is refused, the second is fine", "save=1200&failnth=1", two)
        await run("the first is fine, the second is refused", "save=1200&failnth=2", two)
        async def one(g, move, save, st):
            await move("1", "12"); await save(); print("after tap:", await st()); await g.wait_for_timeout(2500); print("settled:  ", await st())
        await run("refused", "save=800&fail", one)
        await b.close()
asyncio.run(main())
