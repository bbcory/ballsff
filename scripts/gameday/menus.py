"""Every front screen of Rebuild at a phone size: menus.py 390x844 [prefix]. Needs the vite.gameday.config.ts dev server. Shots in /tmp/gd."""
import asyncio,sys
from playwright.async_api import async_playwright
W,H=(int(x) for x in (sys.argv[1] if len(sys.argv)>1 else "390x844").split("x")); T=sys.argv[2] if len(sys.argv)>2 else "m"
SAVES=[(0,dict(slot=0,teamName="Cincinnati Bengals",teamAb="CIN",color="#fb4f14",color2="#000000",season=2026,week=15,record="9-5",updated=9)),(100,dict(slot=0,teamName="Utah Jazz",teamAb="UTAH",color="#3e2680",color2="#79a3dc",season=2027,phase="reg",record="14-15",updated=8)),(300,dict(slot=0,teamName="Carolina Hurricanes",teamAb="CAR",color="#ce1126",color2="#000",season=2026,when="2026-27, Dec 22",record="20-9-4",updated=7))]
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path="/usr/bin/google-chrome",args=["--no-sandbox","--no-proxy-server"])
        c=await b.new_context(viewport={"width":W,"height":H},device_scale_factor=1.5,has_touch=True,is_mobile=True); g=await c.new_page(); errs=[]
        g.on("pageerror",lambda e:errs.append(str(e)[:200])); g.on("console",lambda m:errs.append(m.text[:160]) if m.type=="error" else None)
        u="http://127.0.0.1:5199"; await g.goto(u+"/privacy",wait_until="domcontentloaded",timeout=90000)
        async def shot(n,full=False):
            await g.screenshot(path=f"/tmp/gd/{T}_{n}.png",full_page=full)
            o=await g.evaluate("[document.documentElement.scrollHeight,innerHeight,document.documentElement.scrollWidth]"); print(n,o,"WIDE" if o[2]>W else "",errs[-2:]); errs.clear()
        async def go(q,w=2200): await g.goto(u+"/rebuild"+q,wait_until="domcontentloaded",timeout=90000); await g.wait_for_timeout(w)
        for saves in (False,True):
            await g.evaluate("()=>localStorage.setItem('bb-rebuild-app',JSON.stringify({seen:true,toured:true,sport:'nfl',teams:{nfl:6,nba:13,mlb:3,nhl:4}}))")
            if saves:
                await g.evaluate("""(S)=>new Promise(r=>{const q=indexedDB.open('bb-rebuild',1);q.onupgradeneeded=()=>{for(const n of ['saves','meta'])if(!q.result.objectStoreNames.contains(n))q.result.createObjectStore(n)};q.onsuccess=()=>{const t=q.result.transaction('meta','readwrite');for(const[k,v]of S)t.objectStore('meta').put(v,k);t.oncomplete=()=>{q.result.close();r()}}})""",[list(x) for x in SAVES])
            await go("",4000 if not saves else 2200); await shot("home"+("2" if saves else ""))
            if saves:
                for i in (3,4,5):
                    await g.evaluate("(i)=>{const d=document.querySelector('.rx-deck');d.scrollTo({left:d.children[i].offsetLeft-d.children[0].offsetLeft,behavior:'instant'})}",i); await g.wait_for_timeout(500); await shot(f"card{i}")
        await go("?at=franchise&sport=nfl"); await shot("fr")
        await g.get_by_role("button",name="New franchise").click(); await g.wait_for_timeout(1200); await shot("start")
        await g.get_by_role("button",name="Today").click(); await g.wait_for_timeout(2500); await shot("teams")
        await go("?at=franchise&sport=nba",5000); await shot("fr_nba",True)
        await go("?at=franchise&sport=mlb",3000); await shot("fr_mlb",True)
        await go("?at=gameday&sport=nfl"); await shot("gd")
        await g.get_by_role("button",name="Change").click(); await g.wait_for_timeout(600); await shot("set"); await g.get_by_role("button",name="Close").click(); await g.wait_for_timeout(400)
        for m in ("Online","Ranked","Friend"):
            await g.get_by_role("button",name=m,exact=True).first.click() if m!="Ranked" else await g.locator(".rx-pills button",has_text="Ranked").click()
            await g.wait_for_timeout(400); await shot("gd_"+m.lower())
        await g.get_by_role("button",name="Invite or join a friend").click(); await g.wait_for_timeout(900); await shot("friend")
        await go("?at=gameday&sport=nba"); await shot("gd_nba")
        await g.locator(".rx-side").first.click(); await g.wait_for_timeout(700); await shot("pick")
        await go("?at=ranked&sport=nfl"); await shot("rank")
        await go("?at=you"); await shot("you",True)
        await b.close()
asyncio.run(main())
