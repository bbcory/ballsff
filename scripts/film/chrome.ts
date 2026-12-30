/**
 * A Chrome of our own for the film scripts, in a folder made for this one run: both go when the script ends. A script that is cut off (turn.sh stops one on Windows without a word, and
 * everything it started with it) can't tidy up, so its folder carries its number and the next run takes away those whose script is gone. LIMIT is there so that it seldom comes to that:
 * the script ends itself before the turn does.
 */
import { mkdtempSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

/** Seconds a film script gives itself (a turn is 360). */
export const LIMIT = Number(process.env["SECS"] ?? 330);
/** Only what this file makes: bb-film-chrome-run-<script's number>-xxxxxx, straight in the temp folder. */
const OURS = /^bb-(?:film-chrome|join|check)-run-(\d+)-\w{6}$/;
const runs = (pid: number) => { try { return process.kill(pid, 0); } catch (e) { return (e as { code?: string }).code !== "ESRCH"; } };
const away = (name: string, tries: number) => {
  if (!OURS.test(name)) return;
  // (Chrome lets go of its files a moment after it has ended.)
  for (let i = 0; i < tries; i++) try { return rmSync(join(tmpdir(), name), { recursive: true, force: true }); } catch { Bun.sleepSync(300); }
};
export function openChrome(name: "film-chrome" | "join" | "check", dbg: number, args: string[] = []) {
  for (const f of readdirSync(tmpdir())) if (OURS.test(f) && !runs(Number(OURS.exec(f)![1]))) away(f, 1);
  const folder = mkdtempSync(join(tmpdir(), `bb-${name}-run-${process.pid}-`));
  const chrome = Bun.spawn(["C:/Program Files/Google/Chrome/Application/chrome.exe", "--headless=new", ...args, `--remote-debugging-port=${dbg}`, `--user-data-dir=${folder}`, "--no-first-run", "--mute-audio", "about:blank"], { stdout: "ignore", stderr: "ignore" });
  const close = () => {
    Bun.spawnSync(["taskkill", "/F", "/T", "/PID", String(chrome.pid)], { stdout: "ignore", stderr: "ignore" });
    away(folder.split(/[\\/]/).pop()!, 20);
  };
  return { chrome, folder, close };
}
