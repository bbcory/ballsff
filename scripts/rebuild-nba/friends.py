"""Walk through a friends league as two people (needs the vite.friends.config.ts dev server). Shots go to /tmp/nb/shots/fr*.png"""
import asyncio
from playwright.async_api import async_playwright
B="http://127.0.0.1:5199"
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path="/usr/bin/google-chrome",args=["--no-sandbox","--no-proxy-server"])
        c=await b.new_context(viewport={"width":390,"height":844},is_mobile=True,has_touch=True); g=await c.new_page()
        errs=[]; g.on("pageerror",lambda e:errs.append(str(e)[:300])); g.on("console",lambda m:errs.append("c:"+m.text[:200]) if m.type=="error" and "Failed to load" not in m.text and "favicon" not in m.text else None)
        n=[0]
        async def shot(label,full=False):
            n[0]+=1; await g.wait_for_timeout(500); await g.screenshot(path=f"/tmp/nb/shots/fr{n[0]:02d}.png",full_page=full)
            t=await g.evaluate("()=>document.body.innerText"); w=await g.evaluate("()=>document.documentElement.scrollWidth")
            print(n[0],label,"w",w,[k for k in("undefined","NaN","[object") if k in t],errs[-1:] ); errs.clear()
        async def who(u,path="/rebuild/f-HOOPS2?tab=hub"):
            await g.evaluate("(u)=>localStorage.setItem('fake-user',u)",u); await g.goto(B+path,wait_until="domcontentloaded"); await g.wait_for_timeout(3500)
        await g.goto(B+"/rebuild?at=franchise&sport=nba",wait_until="networkidle",timeout=180000)
        await g.evaluate("()=>{localStorage.clear();localStorage.setItem('bb-rebuild-app',JSON.stringify({seen:true,toured:true,sport:'nba'}))}"); await who("cory","/rebuild?at=franchise&sport=nba"); await shot("door")
        await g.get_by_role("button",name="Start a league").first.click(); await g.wait_for_timeout(400)
        await g.get_by_placeholder("Name it").fill("Sunday Run"); await g.get_by_text("Boston Celtics").click(); await shot("make")
        await g.locator(".nb-cta",has_text="Start the league").click(); await g.wait_for_timeout(7000); await shot("home as commissioner",True)
        await who("sam"); await shot("join"); await g.get_by_text("Chicago Bulls").click(); await g.wait_for_timeout(200); await g.get_by_text("Take the Bulls").click(); await g.wait_for_timeout(6000); await shot("home as a GM",True)
        await g.get_by_text("I'm ready").click(); await g.wait_for_timeout(1500); await shot("ready")
        # rotation change goes to the server and survives a reload
        await g.goto(B+"/rebuild/f-HOOPS2?tab=team",wait_until="domcontentloaded"); await g.wait_for_timeout(3500); await g.get_by_text("Coach sets the rotation").click(); await g.wait_for_timeout(2500); await g.reload(); await g.wait_for_timeout(3500)
        print("rotation kept:", "You set it" in await g.evaluate("()=>document.body.innerText")); await shot("rotation")
        # offer a trade to the commissioner's team
        ids=await g.evaluate("""async()=>{const d=JSON.parse(localStorage.getItem('fake-friends'));const l=d.l[0];const F=await import('/src/lib/rebuild/nba/friends.ts');const T=await import('/src/lib/rebuild/nba/trade.ts');const s=await F.unpackText(l.save);const ix=(a)=>s.teams.findIndex(t=>t.ab===a);const B=ix('BOS'),C=ix('CHI');for(const x of s.players.filter(p=>p.t===C&&p.c&&!p.c.k))for(const y of s.players.filter(p=>p.t===B&&p.c&&!p.c.k)){const deal={a:C,b:B,give:[x.id],get:[y.id]};if(T.checkDeal(s,deal).ok)return T.dealText(deal)}}""")
        await g.goto(B+f"/rebuild/f-HOOPS2?tab=office&view=trade&deal={ids}",wait_until="domcontentloaded"); await g.wait_for_timeout(3500); await shot("trade to a person",True)
        await g.locator(".nb-cta",has_text="Send the offer").click(); await g.wait_for_timeout(2500); await shot("offer sent")
        await who("cory"); await shot("offer arrives",True)
        await g.get_by_role("button",name="Accept",exact=True).click(); await g.wait_for_timeout(600); await g.get_by_role("button",name="Accept",exact=True).last.click(); await g.wait_for_timeout(3500); await shot("accepted")
        await g.get_by_text("Play a week").click(); await g.wait_for_timeout(6000); await shot("after a week",True)
        # run to the draft
        await g.evaluate("""async()=>{const m=await import('/scripts/rebuild-nba/friends-mock.ts');let v;for(let i=0;i<60;i++){v=await m.friendsPeek({data:{code:'HOOPS2'}});if(v.info.phase==='off')break;await m.friendsAdvance({data:{code:'HOOPS2',kind:'week'}})}}""")
        await who("cory"); await shot("season over",True)
        await g.evaluate("""async()=>{const m=await import('/scripts/rebuild-nba/friends-mock.ts');for(let i=0;i<4;i++){const v=await m.friendsPeek({data:{code:'HOOPS2'}});if(v.info.step==='draft')break;await m.friendsAdvance({data:{code:'HOOPS2',kind:'next'}})}}""")
        await who("cory"); await shot("draft, commissioner"); await who("sam"); await shot("draft, GM",True)
        await g.evaluate("""async()=>{localStorage.setItem('fake-user','cory');const m=await import('/scripts/rebuild-nba/friends-mock.ts');for(let i=0;i<30;i++){const v=await m.friendsPeek({data:{code:'HOOPS2'}});if(v.info.step==='fa')break;await m.friendsAdvance({data:{code:'HOOPS2',kind:v.info.clock===undefined?'next':'skip'}})}}""")
        await who("sam"); await shot("free agency, GM",True); await who("cory"); await shot("free agency, commissioner")
        await g.get_by_label("League settings").click(); await shot("settings")
        await who("cory","/rebuild?at=franchise&sport=nba"); await shot("door with a league")
        await b.close()
asyncio.run(main())
