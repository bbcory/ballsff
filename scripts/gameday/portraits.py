"""Saves Gameday's team pictures (portrait.ts) to public/gameday. Needs any dev server on 5199. Run again if a team's colors change."""
import asyncio,base64,io,os,sys
from PIL import Image
from playwright.async_api import async_playwright
OUT=os.path.join(os.path.dirname(__file__),"../../public/gameday")
async def main():
    os.makedirs(OUT,exist_ok=True)
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path="/usr/bin/google-chrome",args=["--no-sandbox","--no-proxy-server","--use-gl=swiftshader","--enable-unsafe-swiftshader"])
        g=await b.new_page(); g.on("pageerror",lambda e:print(e))
        await g.goto("http://127.0.0.1:5199/privacy",wait_until="networkidle",timeout=90000)
        abs_=await g.evaluate("async()=>{const m=await import('/src/lib/rebuild/app-teams.ts');return Object.fromEntries(Object.entries(m.APP_TEAMS).map(([k,v])=>[k,v.map(t=>t.ab)]))}")
        jobs=[("helmet",i,d,f"nfl-{a.lower()}-{'r' if d>0 else 'l'}") for i,a in [*enumerate(abs_["nfl"]),(99,"x")] for d in (1,-1)]+[(k,i,1,f"{s}-{a.lower()}") for s,k in (("nba","ball"),("mlb","baseball"),("nhl","puck")) for i,a in [*enumerate(abs_[s]),(99,"x")]]
        jobs+=[("trophy",0,1,"trophy")]+[("rank",t,n,f"rank-{t}-{n}") for t in ("bronze","silver","gold","platinum","diamond") for n in (1,2,3)]+[("rank","none",0,"rank-none"),("rank","elite",0,"rank-elite")]
        jobs+=[("crest",t,0,f"level-{t}") for t in ("rookie","starter","pro","allstar","mvp","legend","halloffame","icon","immortal","titan","mythic","eternal","goat")]+[("coin",0,0,"coin")]
        for n,(k,i,d,name) in enumerate(j for j in jobs if len(sys.argv)<2 or j[3].startswith(tuple(sys.argv[1:]))):
            u=await g.evaluate("async([k,i,d])=>{await document.fonts.load('800 60px '+getComputedStyle(document.documentElement).getPropertyValue('--font-display'));const m=await import('/scripts/gameday/portrait.ts');return m[k](i,d,1000)}",[k,i,d])
            m=Image.open(io.BytesIO(base64.b64decode(u.split(",")[1]))).convert("RGBA")
            # Crests and the trophy fill the picture: trim, then back to a square.
            if k in ("rank","trophy"):
                m=m.crop(m.getbbox()); w=max(m.size); q=Image.new("RGBA",(w+16,w+16)); q.paste(m,((w+16-m.width)//2,(w+16-m.height)//2)); m=q
            # Level crests keep their middle in the middle: the number goes there.
            if k in ("crest","coin"):
                b0=m.getbbox(); w=max(500-b0[0],500-b0[1],b0[2]-500,b0[3]-500)+8; m=m.crop((500-w,500-w,500+w,500+w))
            m=m.resize((640,640),Image.LANCZOS)
            m.save(f"{OUT}/{name}.webp",quality=80,method=6)
            # A small one for lists and pickers.
            m.resize((180,180),Image.LANCZOS).save(f"{OUT}/{name}-s.webp",quality=82,method=6)
            # Textures pile up on the page: start fresh now and then.
            if n%12==11: await g.reload(wait_until="networkidle")
        await b.close()
asyncio.run(main())
