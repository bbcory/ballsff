// The City with a friend in the app's own screen, two browser windows as phones, the real service on test channels. Run it through turn.sh.
//   bun scripts/city/friends-app.ts <built folder> <pictures folder>     ONLYBUILD=1 builds; RUN=button | memory | gate | streets | lot | say | four
import { writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";
import { buildTown, serveTown } from "./town-build";

const [out = "", shots = tmpdir()] = process.argv.slice(2);
if (process.env["ONLYBUILD"]) {
  await buildTown(out, "./friends-app.html", fileURLToPath(new URL("../..", import.meta.url)), "./friends-app-auth.ts");
  process.exit(0);
}
const RUN = process.env["RUN"] ?? "button";
const PORT = 5474;
const { stop } = serveTown(out, PORT);
const CHROME = process.env["CHROME"] ?? "C:/Program Files/Google/Chrome/Application/chrome.exe";

async function phone(who: number, ask: string) {
  const DBG = 9730 + who, PROFILE = `${tmpdir()}/friends-app-${Date.now()}-${who}`;
  const chrome = Bun.spawn([CHROME, "--headless=new", "--use-angle=d3d11", "--ignore-gpu-blocklist", "--hide-scrollbars", "--mute-audio", "--disable-background-timer-throttling", "--disable-renderer-backgrounding", `--remote-debugging-port=${DBG}`, `--user-data-dir=${PROFILE}`, "about:blank"], { stdout: "ignore", stderr: "ignore" });
  process.on("exit", () => chrome.kill());
  for (let i = 0; i < 300 && !(await fetch(`http://127.0.0.1:${DBG}/json/version`).then((r) => r.ok, () => false)); i++) await Bun.sleep(200);
  const tab = (await (await fetch(`http://127.0.0.1:${DBG}/json/new?about:blank`, { method: "PUT" })).json()) as { webSocketDebuggerUrl: string };
  const ws = new WebSocket(tab.webSocketDebuggerUrl);
  await new Promise((ok) => (ws.onopen = ok));
  let id = 0;
  const waits = new Map<number, (m: any) => void>(), errors: string[] = [];
  ws.onmessage = (e) => {
    const m = JSON.parse(String(e.data));
    if (m.id) waits.get(m.id)?.(m.result ?? m.error);
    else if (m.method === "Runtime.exceptionThrown") errors.push(String(m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text).slice(0, 300));
    else if (m.method === "Inspector.targetCrashed") errors.push("PAGE CRASHED");
  };
  const call = (method: string, params: object = {}) => new Promise<any>((ok) => (waits.set(++id, ok), ws.send(JSON.stringify({ id, method, params }))));
  const js = async (expression: string) => (await call("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true }))?.result?.value;
  await call("Runtime.enable"); await call("Page.enable"); await call("Inspector.enable");
  await call("Emulation.setDeviceMetricsOverride", { width: 844, height: 390, deviceScaleFactor: 2, mobile: true });
  await call("Page.addScriptToEvaluateOnNewDocument", { source: `localStorage.setItem("bb-arcade","1")` });
  await call("Page.navigate", { url: `http://127.0.0.1:${PORT}/friends-app.html?who=${who}&${ask}` });
  const IN = `document.querySelector("iframe")?.contentWindow`;
  const until = async (what: string, expression: string, seconds = 60) => {
    for (let i = 0; i < seconds * 4; i++) {
      if (await js(expression)) return true;
      await Bun.sleep(250);
    }
    console.log(`phone ${who}: never saw ${what}`);
    return false;
  };
  const button = (words: string) => `[...document.querySelectorAll("button")].find((b) => b.textContent.trim().startsWith(${JSON.stringify(words)}) && !b.disabled && b.offsetParent)`;
  return {
    js, call, errors, until, button,
    /** The town stands and he can walk. */
    town: () => until("the town", `${IN}?.document.title === "done" || !!${IN}?.TOWN?.town?.you`, 90),
    press: async (words: string, seconds = 30) => (await until(`"${words}"`, `!!${button(words)}`, seconds)) && (await js(`${button(words)}.click(), 1`)),
    says: () => js(`document.body.innerText.replace(/\\s+/g, " ").slice(0, 400)`),
    type: (value: string) => js(`(() => { const i = document.querySelector('input[aria-label="Friend\\'s code"]'); Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(i, ${JSON.stringify(value)}); i.dispatchEvent(new Event("input", { bubbles: true })); return 1; })()`),
    async walk(k: string, ms: number) {
      await js(`${IN}.dispatchEvent(new KeyboardEvent("keydown", { key: "${k}" })), 1`);
      await Bun.sleep(ms);
      await js(`${IN}.dispatchEvent(new KeyboardEvent("keyup", { key: "${k}" })), 1`);
    },
    async shot(name: string) {
      const s = await call("Page.captureScreenshot", { format: "jpeg", quality: 80 });
      writeFileSync(`${shots}/${name}.jpg`, Buffer.from(s.data, "base64"));
    },
    /** MB of the page's own memory after a clear-out, and what the town holds on the graphics chip. */
    async memory() {
      await call("HeapProfiler.collectGarbage"); await call("HeapProfiler.collectGarbage");
      const { usedSize } = await call("Runtime.getHeapUsage");
      const held = await js(`JSON.stringify(${IN}?.TOWN?.town?.r?.info.memory ?? null)`);
      return `${(usedSize / 1048576).toFixed(1)} MB ${held}`;
    },
    async close() {
      chrome.kill(); await chrome.exited;
      try { rmSync(PROFILE, { recursive: true, force: true, maxRetries: 10 }); } catch { /* still held */ }
    },
  };
}
type Phone = Awaited<ReturnType<typeof phone>>;
const seesFriendButton = `!![...document.querySelectorAll("button")].find((b) => b.textContent.trim() === "Friend")`;
/** One makes a code, the other types it. */
async function meet(a: Phone, b: Phone) {
  await a.press("Friend"); await a.press("Make a code");
  await a.until("the code", `/Code: [A-Z0-9]{5}/.test(document.body.innerText)`);
  const code = String(await a.js(`document.body.innerText.match(/Code: ([A-Z0-9]{5})/)[1]`));
  await b.press("Friend"); await b.type(code); await b.press("Join");
  await a.until("two in the room", `document.body.innerText.includes("Test 2")`);
  await a.press("With a friend"); await b.press("With a friend");
  return code;
}

if (RUN === "button") {
  for (const [name, ask] of [["admin", "on=1&admin=1"], ["nobody", "on=1"], ["switch off", "admin=1"], ["tester, line off", "on=1&tester=1"], ["tester, line on", "on=1&testers=1&tester=1"]] as const) {
    const a = await phone(1, ask);
    await a.town(); await Bun.sleep(1500);
    console.log(`${name}: Friend button ${(await a.js(seesFriendButton)) ? "SHOWN" : "not there"}`, a.errors.slice(0, 2));
    if (name === "admin") { await a.press("Friend"); await Bun.sleep(400); await a.shot("app-button"); }
    await a.close();
  }
} else if (RUN === "four") {
  // One real window and three simulated friends.
  const a = await phone(1, "on=1&admin=1");
  await a.town(); await Bun.sleep(3000);
  await a.press("Friend"); await a.press("Make a code");
  await a.until("the code", `/Code: [A-Z0-9]{5}/.test(document.body.innerText)`);
  const code = String(await a.js(`document.body.innerText.match(/Code: ([A-Z0-9]{5})/)[1]`));
  await a.js(`window.SIM("${code}", 3), 1`);
  await a.until("four in the room", `document.body.innerText.includes("Sim 4")`);
  await Bun.sleep(1000); await a.shot("four-list");
  await a.press("With a friend");
  await a.js(`document.querySelector("iframe").src = "/park-town.html?at=cage", 1`); await Bun.sleep(2000); await a.town(); await Bun.sleep(12000);
  await a.shot("four-street");
  console.log("at the gate:", await a.says());
  await a.press("Go in together"); await Bun.sleep(15000);
  await a.shot("four-room");
  console.log("room:", await a.js(`document.body.innerText.replace(/\\s+/g, " ").slice(0, 900)`), a.errors.slice(0, 3));
  await a.close();
} else {
  const a = await phone(1, "on=1&admin=1"), b = await phone(2, "on=1&admin=1");
  await a.town(); await b.town(); await Bun.sleep(4000);
  if (RUN === "memory") {
    console.log("alone:", await a.memory());
    const code = await meet(a, b);
    for (let n = 1; n <= 5; n++) {
      if (n > 1) { if (!(await b.js(`!!document.querySelector("form input")`))) await b.press("Friend"); await b.type(code); await b.press("Join"); await b.until("in", `document.body.innerText.includes("Code: ")`); await b.press("With a friend"); }
      await Bun.sleep(5000);
      console.log(`${n} with a friend:`, await a.memory());
      if (n === 5) await a.shot("app-memory-with");
      await b.press("With a friend"); await b.press("Leave");
      await Bun.sleep(4000);
      console.log(`${n} friend gone:  `, await a.memory());
    }
  } else if (RUN === "say") {
    await meet(a, b);
    await Bun.sleep(10000);
    // (One of them a few steps on, so that each has the other in front or beside.)
    await b.walk("ArrowUp", 900); await Bun.sleep(2500);
    await a.press("Say"); await a.shot("say-list");
    // (The one in front says it: the one behind reads it over their head.)
    await b.press("Say"); await b.press("Nice"); await Bun.sleep(600);
    await a.shot("say-nice-a"); await b.shot("say-nice-b");
    await Bun.sleep(3500);
    await a.press("Wave"); await Bun.sleep(900);
    await a.shot("say-wave-a"); await b.shot("say-wave-b");
    await a.press("With a friend"); await Bun.sleep(400); await a.shot("say-panel");
    await a.press("Invite"); await Bun.sleep(2500); await a.shot("say-invite");
    console.log("invite says:", await a.says());
    await a.press("Hide"); await Bun.sleep(1200); await a.shot("say-hidden");
    await a.press("Show"); await Bun.sleep(1200); await a.shot("say-shown");
    await a.press("Remove"); await Bun.sleep(3000);
    await a.shot("say-removed-a");
    await b.press("Friend"); await Bun.sleep(400); await b.shot("say-removed-b");
    console.log("a:", await a.says()); console.log("b:", await b.says());
  } else if (RUN === "streets") {
    await meet(a, b);
    await Bun.sleep(6000);
    const at = (p: Phone) => p.js(`document.querySelector("iframe").contentWindow.TOWN.town.at`);
    const goes = async (p: Phone, to: string) => { await p.js(`document.querySelector("iframe").src = "/park-town.html?${to}", 1`); await Bun.sleep(1500); await p.town(); };
    // Over the top of Coral Street on foot, both (the crossing holds them till the street stands).
    for (let i = 0; i < 40 && ((await at(a)) !== "field" || (await at(b)) !== "field"); i++) await Promise.all([a, b].map(async (p) => ((await at(p)) === "field" ? 0 : p.walk("ArrowDown", 700))));
    console.log("walked over:", await at(a), await at(b));
    await b.walk("ArrowRight", 500); await Bun.sleep(5000);
    await a.shot("st-field-a"); await b.shot("st-field-b");
    for (const p of [a, b]) await goes(p, "place=gym");
    await Bun.sleep(9000);
    await a.shot("st-gym-a"); await b.shot("st-gym-b");
    await goes(b, "at=cage"); await Bun.sleep(9000);
    // (One on Gym Street, one on Hoops Street: neither is drawn for the other.)
    await a.shot("st-apart-a"); await b.shot("st-apart-b");
  } else if (RUN === "lot") {
    await meet(a, b);
    for (const p of [a, b]) await p.js(`document.querySelector("iframe").src = "/park-town.html?place=field&at=lot", 1`);
    await Bun.sleep(1500); await a.town(); await b.town();
    // (The town is walked before it is whole: the friend comes with the rest of it, some seconds later on a busy PC.)
    const both = (p: Phone, what: string) => p.until(what, `!!${p.button("Go in together")} && !${p.button("Go in together")}.disabled`, 90);
    await both(a, "both at the gate, a"); await both(b, "both at the gate, b");
    await a.shot("lot-gate-a"); await b.shot("lot-gate-b");
    await a.press("Go in together");
    console.log("b is asked:", await b.press("Join", 12) !== false);
    await Bun.sleep(9000);
    const tap = (p: Phone, what: string) => p.js(`(() => { const x = [...document.querySelectorAll("button")].find((e) => e.getClientRects().length && ((e.getAttribute("aria-label") ?? "") === ${JSON.stringify(what)} || e.textContent.trim() === ${JSON.stringify(what)})); x?.click(); return !!x; })()`);
    await a.shot("lot-room-a"); await b.shot("lot-room-b");
    console.log("ready:", await tap(b, "I'm ready")); await Bun.sleep(1500);
    console.log("play:", await tap(a, "Play")); await Bun.sleep(20000);
    await a.shot("lot-game-a"); await b.shot("lot-game-b");
    for (const p of [a, b]) { console.log("leave game:", await tap(p, "Leave")); await Bun.sleep(3000); }
    for (const p of [b, a]) { console.log("back:", await tap(p, "Back")); await Bun.sleep(3000); }
    await a.town(); await b.town();
    await both(a, "back at the gate with the friend, a"); await both(b, "back at the gate with the friend, b");
    await a.shot("lot-back-a"); await b.shot("lot-back-b");
    console.log("back a:", await a.says()); console.log("back b:", await b.says());
  } else {
    await meet(a, b);
    for (const p of [a, b]) await p.js(`document.querySelector("iframe").src = "/park-town.html?at=cage", 1`);
    await a.town(); await b.town();
    await a.until("Go in together", `!!${a.button("Go in together")}`, 60);
    // (A friend takes a few seconds to be made.)
    await Bun.sleep(8000);
    await a.shot("gate-a"); await b.shot("gate-b");
    console.log("gate a:", await a.says()); console.log("gate b:", await b.says());
    await a.press("Go in together");
    await b.shot("gate-b-asked");
    console.log("b is asked:", await b.press("Join", 12) !== false);
    await Bun.sleep(7000);
    await a.shot("room-a"); await b.shot("room-b");
    console.log("room a:", await a.says()); console.log("room b:", await b.says());
    // (The room's own Back asks first; then its Leave.)
    for (const p of [b, a]) {
      await p.js(`document.querySelector(".rx-page [data-back-arrow]")?.click(), 1`);
      await Bun.sleep(700);
      console.log("leaving:", await p.js(`(() => { const x = [...document.querySelectorAll(".rx-page button")].find((e) => /^(Leave|Close the game)/.test(e.textContent.trim())); x?.click(); return x ? x.textContent.trim() : null; })()`));
      await Bun.sleep(1500);
    }
    await Bun.sleep(2000);
    await a.town(); await b.town(); await Bun.sleep(8000);
    await Bun.sleep(8000);
    await a.shot("back-a"); await b.shot("back-b");
    console.log("back a:", await a.says()); console.log("back b:", await b.says());
  }
  console.log("errors:", a.errors.slice(0, 4), b.errors.slice(0, 4));
  await a.close(); await b.close();
}
stop();
process.exit(0);
