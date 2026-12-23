"""Plays a real career by tapping what's on screen: career-real.py 390x844 prefix nfl|nba [steps]. Shots in /tmp/gd, one for each new kind of screen, and how long each step took."""
import asyncio,sys,time,re
from playwright.async_api import async_playwright
W,H=(int(x) for x in sys.argv[1].split("x")); T=sys.argv[2]; SP=sys.argv[3]; N=int(sys.argv[4]) if len(sys.argv)>4 else 60
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path="/usr/bin/google-chrome",args=["--no-sandbox","--no-proxy-server","--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader"])
        c=await b.new_context(viewport={"width":W,"height":H},device_scale_factor=1.5,has_touch=True,is_mobile=True); g=await c.new_page(); g.set_default_timeout(9000)
        g.on("pageerror",lambda e:print("ERR",str(e)[:300],flush=True))
        seen={}; n=0
        async def shot(k,most=1):
            nonlocal n
            seen[k]=seen.get(k,0)+1
            if seen[k]<=most: n+=1; await g.wait_for_timeout(500); await g.screenshot(path=f"/tmp/gd/{T}_{n:02d}_{re.sub(r'[^a-z0-9]+','-',k.lower())[:28]}.png")
        u="http://127.0.0.1:5199"; await g.goto(u+"/privacy",wait_until="domcontentloaded",timeout=120000)
        await g.evaluate(f"()=>{{localStorage.setItem('bb-rebuild-app',JSON.stringify({{seen:true,toured:true,sport:'nfl',teams:{{}}}}));localStorage.setItem('bb-career-sport','{SP}');localStorage.setItem('bb-career-toured','1')}}")
        await g.goto(u+"/rebuild?at=career",wait_until="domcontentloaded",timeout=120000)
        cta=g.locator(".rx-cta").last
        await g.get_by_role("button",name="Create your player").click(timeout=60000)
        await g.locator(".cr-posgrid button").nth(1).click(); await cta.click(); await g.locator(".rx-choice").nth(0).click(); await cta.click(); await g.wait_for_timeout(1500); await cta.click()
        await shot("skills"); await cta.click(); await g.wait_for_timeout(300)
        if await g.locator(".cr-arch").count(): await cta.click()
        await g.wait_for_timeout(1500); await shot("look"); gear=g.locator(".cr-chips").first.locator("button")
        for i in range(5,await gear.count()): await gear.nth(i).click(); await shot("gear"+str(i))
        await cta.click()
        f=g.locator("input")
        for i,v in enumerate(["Darius","Holloway"]): await f.nth(i).fill(v)
        for i in range(await f.count()):
            if not await f.nth(i).input_value(): await f.nth(i).fill("4" if (await f.nth(i).get_attribute("inputmode"))=="numeric" else "Morristown")
        await cta.click(); await g.wait_for_timeout(5000); await shot("home")
        for k in range(N):
            t0=time.time()
            try:
                if await g.locator(".cr-story").count():
                    kind=await g.locator(".cr-story > *").first.get_attribute("class")
                    for _ in range(40):
                        if not await g.locator(".cr-story").count(): break
                        if await g.locator(".cr-answers button").count(): await shot("ask "+kind); await g.locator(".cr-answers button").first.click()
                        elif await g.locator(".cr-story footer button").count(): await g.locator(".cr-story footer button").first.click()
                        elif await g.locator(".cr-caption").count(): await g.locator(".cr-caption").click()
                        await g.wait_for_timeout(350)
                    continue
                sh=g.locator(".rx-sheet")
                if await sh.count(): print("  note:",(await sh.inner_text()).replace("\n"," | ")[:200],flush=True); await shot("note"); await sh.get_by_role("button",name="Got it").click(); await g.wait_for_timeout(400); continue
                if await g.locator(".cr-draft").count():
                    await shot("draft night"); 
                    s=g.get_by_role("button",name="Skip ahead")
                    if await s.count(): await s.click(); await g.wait_for_timeout(6000); await shot("draft call")
                    await g.locator(".cr-draft .rx-cta").click(); await g.wait_for_timeout(800); continue
                pg=g.locator(".rx-page")
                if await pg.count():
                    ti=await pg.last.get_attribute("aria-label")
                    if await pg.get_by_role("button",name="Sim it").count(): await shot("pregame"); await pg.get_by_role("button",name="Sim it").click(); await g.wait_for_timeout(1200); await shot("after",2); await g.get_by_role("button",name="Done").click(timeout=20000)
                    elif await pg.get_by_role("button",name="Skip it for").count(): await shot("drill"); await pg.get_by_role("button",name="Skip it for").click()
                    elif await pg.locator(".rx-choice:not([disabled])").count():
                        o=pg.locator(".rx-choice:not([disabled])"); await shot("pick "+(ti or ""),1); await o.first.click()
                    elif await g.get_by_role("button",name="Done").count(): await g.get_by_role("button",name="Done").click()
                    else: await shot("stuck",3); print("STUCK",ti); break
                    await g.wait_for_timeout(300)
                    for _ in range(100):
                        if not await g.locator(".cr-busy").count(): break
                        await g.wait_for_timeout(100)
                    d=time.time()-t0
                    if d>2.5: print(f"  slow {d:.1f}s {ti}",flush=True)
                    await g.wait_for_timeout(400); continue
                ping=g.locator(".cr-ping")
                if await ping.count(): await ping.click(); await g.wait_for_timeout(500); continue
                head=await g.locator(".rx-head").inner_text(); h=await g.locator(".cr-next h2").inner_text()
                print(k,head.replace("\n"," | "),"->",h,"ovr",await g.locator(".cr-stall-ovr b").inner_text(),flush=True)
                if "career" in h.lower() and "that" in h.lower(): await shot("end"); break
                also=g.locator(".cr-also button",has_text="Skip ahead")
                if await also.count() and k%3==0: await also.first.click()
                else: await g.locator(".cr-next .rx-cta").click()
                await g.wait_for_timeout(400)
                for _ in range(200):
                    if not await g.locator(".cr-busy").count(): break
                    await g.wait_for_timeout(100)
                if time.time()-t0>2.5: print(f"  slow {time.time()-t0:.1f}s",h,flush=True)
            except Exception as e: await shot("error",3); print("EXC",str(e)[:300],flush=True); break
        for v in ("Home","Player","Season","Phone","Legacy"):
            try: await g.locator(".rx-nav-bar button",has_text=v).click(); await g.wait_for_timeout(3000 if v in("Player","Home") else 600); await shot("tab "+v)
            except Exception: pass
        await b.close()
asyncio.run(main())
