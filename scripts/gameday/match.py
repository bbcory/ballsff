"""Two people playing each other over the fake backend (vite.gameday.config.ts dev server). Shots in /tmp/gd."""
import asyncio
from playwright.async_api import async_playwright
B="http://127.0.0.1:5199"
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path="/usr/bin/google-chrome",args=["--no-sandbox","--no-proxy-server","--use-gl=swiftshader","--enable-unsafe-swiftshader","--disable-background-timer-throttling","--disable-renderer-backgrounding","--disable-backgrounding-occluded-windows"])
        c=await b.new_context(viewport={"width":390,"height":844},is_mobile=True,has_touch=True)
        async def tab(who):
            g=await c.new_page(); g.errs=[]; g.who=who
            g.on("pageerror",lambda e:g.errs.append(str(e)[:300])); g.on("console",lambda m:g.errs.append("c:"+m.text[:260]) if m.type=="error" and "Failed to load" not in m.text and "favicon" not in m.text else None)
            return g
        a=await tab("cory"); s=await tab("sam")
        async def shot(g,label):
            await g.screenshot(path=f"/tmp/gd/{label}.png"); t=await g.evaluate("()=>document.body.innerText"); print(label,[k for k in("undefined","NaN","[object") if k in t],g.errs[:2]); g.errs.clear()
        world=lambda: a.evaluate("()=>JSON.parse(localStorage.getItem('fake-gameday'))")
        async def home(g,sport): await g.goto(B+f"/rebuild?at=gameday&sport={sport}&as={g.who}",wait_until="domcontentloaded"); await g.wait_for_timeout(2500)
        await a.goto(B+"/rebuild?at=gameday&as=cory",wait_until="networkidle",timeout=180000)
        await a.evaluate("()=>{localStorage.clear();localStorage.setItem('bb-rebuild-app',JSON.stringify({seen:true,toured:true,sport:'nfl',teams:{nfl:6,nba:13}}));localStorage.setItem('bb-gameday-mode','ranked');localStorage.setItem('bb-jumpin-prefs',JSON.stringify({guide:true}));localStorage.setItem('bb-hoop-prefs',JSON.stringify({guide:true}))}")
        async def pair(sport):
            await home(a,sport); await home(s,sport)
            for g in (a,s): await g.get_by_role("button",name="placement game").first.click()
            for _ in range(20):
                await a.wait_for_timeout(500)
                m=(await world())["matches"][-1]
                if m["status"]=="active": return m
            raise SystemExit("never paired")
        # football: a real start, then Sam walks out
        m=await pair("nfl"); print("paired",m["sport"],m["mode"],m["host"],m["guest"])
        await a.wait_for_timeout(1300); await shot(a,"40-intro"); await shot(s,"40b-intro"); await a.wait_for_timeout(9000); await s.wait_for_timeout(500); await shot(a,"41-ball-a"); await shot(s,"42-ball-b")
        await s.get_by_role("button",name="Pause").click(); await s.wait_for_timeout(500); await shot(s,"43-paused"); await s.get_by_role("button",name="Leave game").click(); await s.wait_for_timeout(500); await shot(s,"44-leave-ask")
        await s.get_by_role("button",name="Leave and take the loss").click(); await s.wait_for_timeout(1500); await shot(s,"45-left"); await a.wait_for_timeout(8000); await shot(a,"46-they-left")
        m=(await world())["matches"][-1]; print("quit ->",m["status"],m["why"],m["winner"],m["moves"])
        # football: a finished game both phones agree on
        m=await pair("nfl")
        await a.evaluate("""async(m)=>{const M=await import('/src/lib/rebuild/play/match.ts');const x=M.newMatch(m.seed,M.DEFAULT_RULES);localStorage.setItem('bb-jump-match-'+m.id,JSON.stringify({...x,snap:x.snap+40,score:[21,14],over:true}))}""",m)
        await a.wait_for_timeout(9000); await shot(a,"47-ball-final")
        for g in (a,s):
            for n in ("Done","Leave","Back"):
                bt=g.get_by_role("button",name=n)
                if await bt.count(): await bt.first.click(); break
        await a.wait_for_timeout(3500); await shot(a,"48-result-a"); await shot(s,"49-result-b")
        m=(await world())["matches"][-1]; print("final ->",m["status"],m["why"],m["score"],m["winner"],m["moves"])
        # basketball: last seconds of the fourth, picked up from a save
        m=await pair("nba")
        await a.evaluate("""(m)=>localStorage.setItem('bb-hoop-match-'+m.id,JSON.stringify({n:9000,start:{q:4,left:4,score:[50,44],fouls:[2,3],pf:[[],[]],energy:[[],[]],off:0},box:[[],[]]}))""",m)
        await a.wait_for_timeout(9000); await shot(a,"50-hoop-a"); await shot(s,"51-hoop-b")
        for _ in range(150):
            await a.wait_for_timeout(1000)
            m=(await world())["matches"][-1]
            if m["status"]!="active": break
        print("hoop ->",m["status"],m["why"],m["score"],m["winner"],m["host_beat"],m["guest_beat"]); await a.wait_for_timeout(1500); await shot(a,"52-hoop-final")
        for g in (a,s): await g.get_by_role("button",name="Done").first.click()
        await a.wait_for_timeout(1500); await shot(a,"52b-hoop-result")
        # basketball: Sam's phone dies
        await s.wait_for_timeout(500)
        m=await pair("nba"); await a.wait_for_timeout(8000); await s.close(); await a.wait_for_timeout(33000); await shot(a,"53-they-dropped")
        await a.get_by_role("button",name="Take the win").click(); await a.wait_for_timeout(3000); m=(await world())["matches"][-1]; print("dropped ->",m["status"],m["why"],m["winner"]); await shot(a,"54-took-it")
        await b.close()
asyncio.run(main())
