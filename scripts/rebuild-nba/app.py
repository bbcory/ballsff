"""Rebuild's front page, walkthrough and tour at phone size. Shots go to /tmp/nb/shots/ap*.png"""
import asyncio, json
from playwright.async_api import async_playwright
B="http://127.0.0.1:5199"
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path="/usr/bin/google-chrome",args=["--no-sandbox","--no-proxy-server"])
        c=await b.new_context(viewport={"width":390,"height":844},is_mobile=True,has_touch=True); g=await c.new_page()
        errs=[]; g.on("pageerror",lambda e:errs.append(str(e)[:300])); g.on("console",lambda m:errs.append("c:"+m.text[:220]) if m.type=="error" and "Failed to load" not in m.text and "favicon" not in m.text else None)
        n=[0]
        async def shot(l,full=False,wait=700):
            n[0]+=1; await g.wait_for_timeout(wait); await g.screenshot(path=f"/tmp/nb/shots/ap{n[0]:02d}.png",full_page=full)
            t=await g.evaluate("()=>document.body.innerText"); w=await g.evaluate("()=>document.documentElement.scrollWidth"); print(n[0],l,"w",w,[k for k in("undefined","NaN","[object") if k in t],errs[-1:]); errs.clear()
        tap=lambda t,**k: g.get_by_role("button",name=t,**k).first.click()
        await g.goto(B+"/rebuild",wait_until="networkidle",timeout=180000); await shot("welcome",wait=2500)
        await tap("Let's go"); await shot("sport"); await g.locator("[role=dialog] .ra-tile",has_text="Basketball").click(); await shot("team")
        await tap("Celtics"); await shot("team picked"); await g.locator(".ra-cta").click(); await shot("style"); await g.locator(".ra-cta").click(); await shot("begin basketball",wait=2500)
        await tap("Opening night"); await shot("team open",wait=1200); await g.locator(".nb-cta").click(); await g.wait_for_timeout(6000); await shot("tour 1")
        for i in range(4): await tap("Next")
        await shot("tour last"); await tap("Get to work"); await shot("franchise after tour")
        for sp,t in(("nfl",None),("mlb",None),("nhl",None)): await g.goto(B+f"/rebuild?at=franchise&sport={sp}",wait_until="domcontentloaded"); await shot("franchise "+sp,wait=3000)
        # a couple more saves so the front page has something to list
        await g.goto(B+"/rebuild?at=franchise&sport=mlb&begin=1",wait_until="domcontentloaded"); await shot("mlb begin",wait=4000)
        await g.evaluate("""async()=>{const d=await new Promise(r=>{const q=indexedDB.open('bb-rebuild',1);q.onsuccess=()=>r(q.result)});const t=d.transaction('meta','readwrite');t.objectStore('meta').put({slot:0,team:0,teamName:'Cincinnati Bengals',teamAb:'CIN',color:'#fb4f14',season:2026,week:12,record:'7-4',updated:5},0);t.objectStore('meta').put({slot:200,teamName:'Cincinnati Reds',teamAb:'CIN',color:'#c6011f',color2:'#000000',season:2027,when:'Jun 14',record:'38-31',updated:4},200);await new Promise(r=>t.oncomplete=r)}""")
        await g.goto(B+"/rebuild",wait_until="domcontentloaded"); await shot("home with saves",True,3000)
        await tap("Jump In",exact=True); await shot("jump nfl",True,3500)
        await g.goto(B+"/rebuild?at=more",wait_until="domcontentloaded"); await shot("more",True,2500)
        await b.close()
        b=await p.chromium.launch(executable_path="/usr/bin/google-chrome",args=["--no-sandbox","--no-proxy-server"])
        c=await b.new_context(viewport={"width":390,"height":844},is_mobile=True,has_touch=True); g=await c.new_page()
        await g.goto(B+"/rebuild",wait_until="networkidle"); await g.wait_for_timeout(1500); await g.get_by_role("button",name="Skip").click(); await g.wait_for_timeout(1500); await g.screenshot(path="/tmp/nb/shots/ap90.png",full_page=True); await g.reload(); await g.wait_for_timeout(2500); print("walkthrough stays gone:", await g.locator("[role=dialog]").count()==0)
        await b.close()
asyncio.run(main())
