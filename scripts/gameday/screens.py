"""Every Gameday screen that doesn't need a match (needs the vite.gameday.config.ts dev server). Shots in /tmp/gd."""
import asyncio, sys
from playwright.async_api import async_playwright
B="http://127.0.0.1:5199"
SEED="""()=>{localStorage.clear();localStorage.setItem('bb-rebuild-app',JSON.stringify({seen:true,toured:true,sport:'nfl',teams:{nfl:6,nba:13}}));localStorage.setItem('bb-jumpin-prefs',JSON.stringify({guide:true}))}"""
RANKED="""()=>{const d=new Date().toLocaleDateString('en-CA',{timeZone:'America/New_York'}).slice(0,7);const r=(u,s,x,w,l,g)=>({user_id:u,sport:s,season:d,rating:x,peak:x,games:w+l,need:5,placed:g!==false,wins:w,losses:l,draws:0,streak:1});
const names=['Marcus T','jess','sam','Dre','Big Tone','Kay','Ola','Rico','Nate the Great','Wes'];
const m={matches:[],ranks:[r('cory','nfl',1178,14,9),r('cory','nba',1022,2,1,false),...names.map((n,i)=>r(n,'nfl',1640-i*78,24-i,6+i))],seasons:[],results:[{user_id:'cory',sport:'nfl',season:'2026-11',place:1,rating:1580,wins:31,losses:8,champion:true,points:2000,paid:true},{user_id:'cory',sport:'nba',season:'2026-11',place:12,rating:1105,wins:11,losses:9,champion:false,points:200,paid:true}],paid:[],items:[],told:[],launch:'2026-11',n:3};
const g=(i,mode,guest,score,w,why,mv)=>({id:'g'+i,sport:i%2?'nfl':'nba',code:'AAA'+i,mode,status:'done',host:'cory',guest,host_team:6,guest_team:9,seed:1,seek:1000,season:d,settings:{},score,winner:w,why,rated:!!mv,moves:mv?{cory:mv}:null,created_at:new Date().toISOString(),updated_at:new Date().toISOString()});
m.matches=[g(1,'ranked','jess',[21,14],'cory','final',{from:1160,to:1178,left:0}),g(2,'casual','sam',[44,51],'sam','final'),g(3,'ranked','jess',[7,0],'jess','forfeit',{from:1180,to:1160,left:0}),g(4,'friend','sam',null,null,'void')];
localStorage.setItem('fake-gameday',JSON.stringify(m))}"""
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path="/usr/bin/google-chrome",args=["--no-sandbox","--no-proxy-server"])
        async def person(w=390,h=844):
            c=await b.new_context(viewport={"width":w,"height":h},is_mobile=True,has_touch=True); g=await c.new_page(); g.errs=[]
            g.on("pageerror",lambda e:g.errs.append(str(e)[:300])); g.on("console",lambda m:g.errs.append("c:"+m.text[:260]) if m.type=="error" and "Failed to load" not in m.text and "favicon" not in m.text else None)
            return g
        async def shot(g,label,full=False):
            await g.wait_for_timeout(700); await g.screenshot(path=f"/tmp/gd/{label}.png",full_page=full)
            t=await g.evaluate("()=>document.body.innerText"); w=await g.evaluate("()=>[document.documentElement.scrollWidth,innerWidth]")
            print(label,w,[k for k in("undefined","NaN","[object","null") if k in t],g.errs[-2:]); g.errs.clear()
        g=await person()
        async def go(path): await g.goto(B+path,wait_until="domcontentloaded"); await g.wait_for_timeout(2200)
        await g.goto(B+"/rebuild?at=gameday",wait_until="networkidle",timeout=180000); await g.evaluate(SEED)
        await go("/rebuild"); await shot(g,"00-rebuild-home",True)
        await go("/rebuild?at=gameday"); await shot(g,"01-play-cpu",True)
        await g.get_by_role("button",name="Basketball").click(); await shot(g,"02-play-nba")
        await g.get_by_role("button",name="Online",exact=True).click(); await shot(g,"03-online")
        await g.get_by_role("button",name="Ranked",exact=True).first.click(); await shot(g,"04-ranked-unplaced")
        await go("/rebuild?at=gameday&g=ranked"); await shot(g,"05-rank-new",True)
        await g.evaluate(RANKED)
        await go("/rebuild?at=gameday&sport=nfl"); await shot(g,"06-play-ranked")
        await go("/rebuild?at=gameday&g=ranked&sport=nfl"); await shot(g,"07-rank",True)
        await go("/rebuild?at=gameday&g=you"); await shot(g,"08-you",True)
        await go("/rebuild?at=gameday&g=friends"); await shot(g,"09-friends",True)
        await g.get_by_role("button",name="Get a code").click(); await g.wait_for_timeout(1500); await shot(g,"10-code")
        await go("/rebuild?at=gameday&sport=nfl"); await shot(g,"11-code-waiting")
        await g.get_by_role("button",name="Go back").click(); await g.wait_for_timeout(900); await g.get_by_role("button",name="Close this game").click(); await g.wait_for_timeout(600)
        await g.locator(".gmd-side").last.click(position={"x":60,"y":250}); await shot(g,"12-team-sheet"); await g.get_by_role("button",name="Close",exact=True).click()
        await g.get_by_role("button",name="Find a ranked game").click(); await g.wait_for_timeout(2600); await shot(g,"13-search"); await g.get_by_role("button",name="Stop looking").click(); await shot(g,"14-stopped")
        await g.get_by_role("button",name="How to play").click(); await g.wait_for_timeout(1200); await shot(g,"15-how-nfl")
        await go("/rebuild?at=gameday&sport=nba"); await g.get_by_role("button",name="How to play").click(); await g.wait_for_timeout(1200); await shot(g,"16-how-nba")
        await go("/rebuild?at=gameday&sport=nba"); await g.get_by_role("button",name="Controls").click(); await g.wait_for_timeout(1200); await shot(g,"17-controls-nba")
        await go("/rebuild?at=gameday&sport=nfl"); await g.get_by_role("button",name="Controls").click(); await g.wait_for_timeout(1200); await shot(g,"18-controls-nfl")
        await g.evaluate("()=>localStorage.setItem('fake-out','1')"); await go("/rebuild?at=gameday&g=ranked"); await shot(g,"19-signed-out"); await go("/rebuild/online?code=ABCDE"); await shot(g,"20-invite-signed-out")
        await g.evaluate("()=>{localStorage.removeItem('fake-out');localStorage.setItem('fake-setup','1')}"); await go("/rebuild?at=gameday"); await shot(g,"21-not-set-up")
        s=await person(320,640); await s.goto(B+"/rebuild?at=gameday",wait_until="domcontentloaded"); await s.evaluate(SEED); await s.evaluate(RANKED)
        for t in ("play","ranked","you","friends"): await s.goto(B+f"/rebuild?at=gameday&g={t}",wait_until="domcontentloaded"); await s.wait_for_timeout(2000); await shot(s,f"30-small-{t}",True)
        await b.close()
asyncio.run(main())
