"""BB Points and Levels, every tab (needs the vite.gameday.config.ts dev server). Shots in /tmp/gd."""
import asyncio
from playwright.async_api import async_playwright
B="http://127.0.0.1:5199"
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path="/usr/bin/google-chrome",args=["--no-sandbox","--no-proxy-server"])
        for w,h in ((390,844),(320,640)):
            c=await b.new_context(viewport={"width":w,"height":h},is_mobile=True,has_touch=True); g=await c.new_page(); errs=[]
            g.on("pageerror",lambda e:errs.append(str(e)[:300]))
            for name,q in (("today",""),("levels","tab=levels"),("goals","tab=goals"),("board","tab=board"),("earn","tab=earn"),("history","tab=history"),("games","tab=games"),("new","pts=10"),("newlevels","tab=levels&pts=10"),("top","pts=999999"),("toplevels","tab=levels&pts=999999")):
                await g.goto(f"{B}/points?{q}",wait_until="domcontentloaded",timeout=90000); await g.wait_for_timeout(3000 if name=="today" else 1700)
                if name=="board": await g.screenshot(path=f"/tmp/gd/p{w}-board1.png"); await g.get_by_role("button",name="Highest level").click(); await g.wait_for_timeout(500)
                await g.screenshot(path=f"/tmp/gd/p{w}-{name}.png",full_page=name not in("games",))
                t=await g.evaluate("()=>document.body.innerText"); o=await g.evaluate("()=>[document.documentElement.scrollWidth,innerWidth,Math.round(Math.max(...[...document.querySelectorAll('header button, header a')].map(e=>e.getBoundingClientRect().right)))]")
                print(w,name,o,[k for k in("undefined","NaN","[object") if k in t],errs[-2:]); errs.clear()
        await b.close()
asyncio.run(main())
