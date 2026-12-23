"""Every Career screen at a phone size: career.py 390x844 [prefix] [nba|nfl]. Dev server with VITE_REBUILD_OPEN=1 VITE_CAREER_OPEN=1 VITE_CAREER_MOCK=1. Shots in /tmp/gd."""
import asyncio,sys
from playwright.async_api import async_playwright
W,H=(int(x) for x in (sys.argv[1] if len(sys.argv)>1 else "390x844").split("x")); T=sys.argv[2] if len(sys.argv)>2 else "c"; SP=sys.argv[3] if len(sys.argv)>3 else "nba"
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path="/usr/bin/google-chrome",args=["--no-sandbox","--no-proxy-server","--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader"])
        c=await b.new_context(viewport={"width":W,"height":H},device_scale_factor=1.5,has_touch=True,is_mobile=True); g=await c.new_page(); errs=[]
        g.on("pageerror",lambda e:errs.append(str(e)[:220])); g.on("console",lambda m:errs.append(m.text[:200]) if m.type=="error" else None)
        u="http://127.0.0.1:5199"
        async def shot(n,wait=500,full=False):
            await g.wait_for_timeout(wait); await g.screenshot(path=f"/tmp/gd/{T}_{n}.png",full_page=full)
            o=await g.evaluate("[document.documentElement.scrollHeight,document.documentElement.scrollWidth]"); print(n,o,"WIDE" if o[1]>W else "",errs[-2:]); errs.clear()
        btn=lambda n,ex=False:g.get_by_role("button",name=n,exact=ex).first
        await g.goto(u+"/privacy",wait_until="domcontentloaded",timeout=120000)
        await g.evaluate(f"()=>{{localStorage.setItem('bb-rebuild-app',JSON.stringify({{seen:true,toured:true,sport:'nfl',teams:{{nfl:6,nba:13}}}}));localStorage.setItem('bb-career-sport','{SP}')}}")
        await g.goto(u+"/rebuild?at=career",wait_until="domcontentloaded",timeout=120000); await shot("front",4000)
        await btn("Create your player").click(); await shot("pos")
        await g.locator(".cr-posgrid button").nth(1 if SP=="nba" else 0).click(); await g.locator(".rx-cta").last.click(); await g.locator(".rx-choice").nth(1).click(); await shot("origin")
        await g.locator(".rx-cta").last.click(); await shot("body",9000)
        await g.locator(".rx-cta").last.click(); await shot("skills")
        await btn("Start from a ready-made").click(); await shot("starters"); await g.locator(".rx-sheet .rx-choice").nth(1).click(); await shot("skills2",700)
        await g.locator(".rx-cta").last.click(); await g.wait_for_timeout(300)
        if await g.locator(".cr-arch").count(): await g.locator(".rx-cta").last.click()
        await shot("look",7000); await btn("Build",True).click(); await shot("look2",1500)
        gear=g.locator(".cr-chips").first.locator("button"); await gear.nth(await gear.count()-1).click(); await shot("look3",1500)
        await g.locator(".rx-cta").last.click()
        for l,v in (("First name","Darius"),("Last name","Holloway"),("Hometown","Morristown"),("Number","4")): await g.get_by_label(l).fill(v)
        await shot("name"); await g.locator(".rx-cta").last.click(); await shot("home",9000)
        await g.locator(".cr-ping").click(); await shot("scene",800); 
        async def through(name,limit=14):
            k=0
            while await g.locator(".cr-story").count() and k<limit:
                kind=await g.evaluate("document.querySelector('.cr-story').firstElementChild.className+(document.querySelector('[data-place]')?.dataset.place??'')")
                if await g.locator(".cr-answers button").count():
                    await shot(f"{name}{k}_ask",300); await g.locator(".cr-answers button").first.click()
                elif await g.locator(".cr-story footer button").count(): await shot(f"{name}{k}_{kind.split(' ')[0]}",300); await g.locator(".cr-story footer button").click()
                elif "phone" in kind: await g.wait_for_timeout(900); continue
                else: await g.locator(".cr-caption").click()
                await g.wait_for_timeout(350); k+=1
        await through("st")
        for i in range(5):
            await g.locator(".cr-next .rx-cta").click(); await g.wait_for_timeout(500)
            if i==0: await shot("pregame")
            await btn("Sim it").click(); await shot(f"after{i}",1100) if i<2 else await g.wait_for_timeout(700)
            await btn("Done",True).click(); await g.wait_for_timeout(600); await through(f"g{i}",24)
        await shot("home2",1500)
        await g.locator(".cr-next .rx-cta").click(); await shot("decide"); await g.locator(".rx-choice").first.click(); await g.wait_for_timeout(700)
        if await btn("Got it").count(): await btn("Got it").click(); await g.wait_for_timeout(400)
        await shot("home3",3000)
        for v in ("Player","Phone","Season","Legacy"):
            await g.locator(".rx-nav-bar button",has_text=v).click(); await shot(v.lower(),4500 if v=="Player" else 900,True)
            if v=="Player":
                for r in ("Skills","Badges","Moves","Look and gear"):
                    await g.locator(".rx-row",has_text=r).first.click(); await shot("p_"+r.split()[0].lower(),5000 if r.startswith("Look") else 500)
                    if r=="Badges": await g.locator(".cr-badges button").first.click(); await shot("p_badge",500); await btn("Close").click(); await g.wait_for_timeout(300)
                    await btn("Back",True).click(); await g.wait_for_timeout(400)
            if v=="Phone":
                if await g.locator(".cr-threads button").count(): await g.locator(".cr-threads button").first.click(); await shot("thread",700); await btn("Back",True).click(); await g.wait_for_timeout(300)
        # on to draft night
        await g.locator(".rx-nav-bar button",has_text="Home").click(); await g.wait_for_timeout(800)
        for i in range(12):
            t=await g.locator(".cr-next h2").inner_text()
            await g.locator(".cr-next .rx-cta").click(); await g.wait_for_timeout(400)
            if t.upper().startswith("WEEK"): await btn("Sim it").click(); await g.wait_for_timeout(500); await btn("Done",True).click()
            elif "STAY" in t.upper(): await g.locator(".rx-choice").nth(1).click()
            elif "DRAFT" in t.upper(): await shot("draft1",1800); await btn("Skip ahead").click(); await shot("draft2",9000); await g.locator(".cr-draft .rx-cta").click(); break
            await g.wait_for_timeout(400)
            while await g.locator(".cr-story").count(): await btn("Skip the story").click(); await g.wait_for_timeout(400)
            if i==4: await g.locator(".rx-nav-bar button",has_text="Season").click(); await shot("proj",800,True); await g.locator(".rx-nav-bar button",has_text="Home").click(); await g.wait_for_timeout(500)
        await shot("pro",3000); await b.close()
asyncio.run(main())
