"""The new layout: main tabs, Levels' Games tab, launch pop-up. Any dev server with VITE_REBUILD_OPEN=1."""
import asyncio
from playwright.async_api import async_playwright
B="http://127.0.0.1:5199"
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path="/usr/bin/google-chrome",args=["--no-sandbox","--no-proxy-server"])
        c=await b.new_context(viewport={"width":390,"height":844},is_mobile=True,has_touch=True); g=await c.new_page(); errs=[]
        g.on("pageerror",lambda e:errs.append(str(e)[:200])); g.on("console",lambda m:errs.append("c:"+m.text[:200]) if m.type=="error" and "Failed to load" not in m.text and "favicon" not in m.text else None)
        async def shot(l,full=False):
            await g.wait_for_timeout(800); await g.screenshot(path=f"/tmp/gd/{l}.png",full_page=full); print(l,g.url[21:],await g.evaluate("()=>[document.documentElement.scrollWidth,innerWidth]"),errs[-1:]); errs.clear()
        async def go(u): await g.goto(B+u,wait_until="domcontentloaded"); await g.wait_for_timeout(2800)
        await g.goto(B+"/live",wait_until="networkidle",timeout=180000); await shot("60-live")
        await g.get_by_role("link",name="Rebuild").click(); await g.wait_for_timeout(2500); await shot("61-rebuild-from-tab")
        await go("/games"); await shot("62-games-moved",True)
        await g.get_by_role("button",name="Unlimited").click(); await shot("63-unlimited",True)
        await g.get_by_role("button",name="Streaks and boards").click(); await shot("64-streaks",True)
        await go("/games/nfl/higher?mode=unlimited"); await shot("65-a-game")
        await go("/games/board"); await shot("66-board")
        await go("/live"); 
        for i in range(5):
            await g.evaluate("()=>window.dispatchEvent(new CustomEvent('bb-rebuild-launch-open'))") if i==0 else await g.get_by_role("button",name="Next").click()
            await shot(f"7{i}-launch")
        await b.close()
asyncio.run(main())
