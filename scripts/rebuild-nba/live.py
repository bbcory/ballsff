"""Drive a live game in a phone-size browser: live.py <save> <coach|watch>. Shots land in /tmp/nb/shots/live-*.png"""
import sys, json, asyncio, re, pathlib
from playwright.async_api import async_playwright
src = (pathlib.Path(__file__).parent / "shot.py").read_text(); INJECT = re.search(r'INJECT = """(.*?)"""', src, re.S).group(1)
async def main():
    name, mode = sys.argv[1], sys.argv[2]
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox", "--use-angle=swiftshader", "--no-proxy-server"])
        ctx = await b.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2, is_mobile=True, has_touch=True)
        page = await ctx.new_page(); errs = []
        page.on("pageerror", lambda e: errs.append(str(e)[:300]))
        page.on("console", lambda m: errs.append("console:" + m.text[:300]) if m.type == "error" and "Failed to load resource" not in m.text else None)
        B = "http://127.0.0.1:5199"
        await page.goto(B + "/rebuild", wait_until="networkidle", timeout=180000); await page.wait_for_timeout(2000)
        await page.evaluate(INJECT, json.load(open(f"/tmp/nb/saves/{name}.json")))
        await page.goto(B + "/rebuild/n0?tab=hub&" + ("call=full" if mode == "coach" else "watch=live"), wait_until="domcontentloaded", timeout=120000); await page.wait_for_timeout(5000)
        async def shot(k):
            await page.screenshot(path=f"/tmp/nb/shots/live-{k}.png"); w = await page.evaluate("() => document.documentElement.scrollWidth"); t = await page.evaluate("() => document.body.innerText"); print(k, "width", w, [x for x in ("undefined", "NaN") if x in t], errs[-2:] or "no errors")
        async def tap(t):
            await page.get_by_role("button", name=t, exact=False).last.click(timeout=6000); await page.wait_for_timeout(350)
        await shot("0start"); await tap("Tip it off"); await page.wait_for_timeout(6500); await shot("1play"); await tap("Stop")
        if mode == "coach":
            await page.locator(".fixed.inset-0.z-50 .nb-pos").nth(1).click(); await page.wait_for_timeout(300); await page.evaluate("() => document.querySelector('.overflow-y-auto.overscroll-contain').scrollTo(0, 210)"); await page.wait_for_timeout(200); await shot("2swap")
            await tap("Close")
        await page.evaluate("() => document.querySelector('.overflow-y-auto.overscroll-contain').scrollTo(0, 0)")
        await tap("Skip ahead"); await tap("Last five minutes"); await shot("3late")
        await tap("Box score"); await shot("4box")
        if mode == "coach":
            for _ in range(14):
                await tap("Skip ahead"); await tap("Until I'm needed"); t = await page.evaluate("() => document.body.innerText")
                if "Winning time" in t or "Win\n" in t or "Loss\n" in t: break
            await shot("5clutch")
            if "Winning time" in t:
                await tap("Play on"); 
                for _ in range(20):
                    await page.wait_for_timeout(1200); t = await page.evaluate("() => document.body.innerText")
                    if "Call the play" in t: break
                await shot("6call")
                await tap("Let them play") if "Call the play" in t else None
                await page.wait_for_timeout(1500)
                if "Stop" in await page.evaluate("() => document.body.innerText"): await tap("Stop")
        t = await page.evaluate("() => document.body.innerText")
        if "Back to Home" not in t:
            if "Call the play" in t: await tap("Let them play"); await page.wait_for_timeout(800); await tap("Stop")
            await tap("Skip ahead"); await tap("The final")
        await page.wait_for_timeout(1200); await shot("7final"); await tap("Back to Home"); await page.wait_for_timeout(1500); await shot("8home")
        await b.close()
asyncio.run(main())
