/**
 * Opens pages of scripts/athlete one after another and waits until each has taken its pictures (places/source/shots).   bun scripts/athlete/snap.ts "looks.html?arcade=1&what=ink&name=x" ...   (through heavy.sh)
 */
import { rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { createServer } from "vite";
const pages = process.argv.slice(2), port = 5297;
const lab = await createServer({ configFile: "scripts/athlete/vite.anim.config.ts", server: { port, strictPort: true }, logLevel: "error" });
await lab.listen();
const dbg = 9800 + Math.floor(Math.random() * 90), dir = `${tmpdir()}/bb-snap-${dbg}`;
const chrome = Bun.spawn([process.env["BROWSER_EXE"] ?? "C:/Program Files/Google/Chrome/Application/chrome.exe", "--headless=new", "--mute-audio", `--remote-debugging-port=${dbg}`, `--user-data-dir=${dir}`, "--no-first-run", "--window-size=1500,1000", "about:blank"], { stdout: "ignore", stderr: "ignore" });
const stop = async (why = "") => {
  if (why) console.log("stopped:", why);
  Bun.spawnSync(["taskkill", "/F", "/T", "/PID", String(chrome.pid)], { stdout: "ignore", stderr: "ignore" });
  await chrome.exited;
  try { rmSync(dir, { recursive: true, force: true, maxRetries: 5 }); } catch { /* still letting go of it */ }
  process.exit(why ? 1 : 0);
};
setTimeout(() => void stop("four minutes are up"), 240000);
for (let i = 0; i < 80; i++) if (await fetch(`http://127.0.0.1:${dbg}/json/version`).then((r) => r.ok, () => false)) break; else await Bun.sleep(200);
for (const page of pages) {
  const t = (await (await fetch(`http://127.0.0.1:${dbg}/json/new?${encodeURIComponent(`http://127.0.0.1:${port}/${page}`)}`, { method: "PUT" })).json()) as { id: string };
  let title = "";
  for (let i = 0; i < 700 && title !== "done"; i++) { await Bun.sleep(250); title = ((await (await fetch(`http://127.0.0.1:${dbg}/json`)).json()) as { id: string; title: string }[]).find((x) => x.id === t.id)?.title ?? ""; }
  console.log(page.slice(0, 90), title);
  await fetch(`http://127.0.0.1:${dbg}/json/close/${t.id}`);
}
await stop();
