// Post Agent render job (runs in GitHub Actions: .github/workflows/post-render.yml).
// 1. Ask the app for ready posts (POST /api/public/hooks/post-render {action:"claim"}).
// 2. Render each: X stills with headless Chrome (social/stills/index.html), TikTok videos with
//    social/templates/render.sh (HyperFrames).
// 3. Upload the file to the one-time upload link and report back ({action:"done"}).
// Env: HQ_URL (the app's address, no trailing slash), HQ_JOB_TOKEN. Local test without the app:
//   node scripts/post-render/run.mjs --local <post.json> <out-file>
import { execFileSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const CHROME = process.env.CHROME_PATH || ["/usr/bin/google-chrome", "/usr/bin/google-chrome-stable", "/usr/bin/chromium", "/usr/bin/chromium-browser"].find((p) => existsSync(p));

const FONTS = {
  "anton.woff2": "node_modules/@fontsource/anton/files/anton-latin-400-normal.woff2",
  "inter.woff2": "node_modules/@fontsource-variable/inter/files/inter-latin-wght-normal.woff2",
  "mono.woff2": "node_modules/@fontsource-variable/jetbrains-mono/files/jetbrains-mono-latin-wght-normal.woff2",
};

function renderStill(post, out) {
  if (!CHROME) throw new Error("Chrome not found");
  const dir = mkdtempSync(join(tmpdir(), "still-"));
  copyFileSync(join(ROOT, "social/stills/index.html"), join(dir, "index.html"));
  mkdirSync(join(dir, "fonts"));
  for (const [name, from] of Object.entries(FONTS)) {
    const src = join(ROOT, "scripts/post-render", from);
    if (!existsSync(src)) throw new Error(`Font missing: ${from} (run npm install in scripts/post-render)`);
    copyFileSync(src, join(dir, "fonts", name));
  }
  writeFileSync(join(dir, "post.js"), `window.__POST__ = ${JSON.stringify(post)};`);
  execFileSync(CHROME, [
    "--headless=new", "--disable-gpu", "--no-sandbox", "--hide-scrollbars", "--force-device-scale-factor=1",
    "--window-size=1080,1350", "--virtual-time-budget=6000", `--screenshot=${out}`, `file://${join(dir, "index.html")}`,
  ], { stdio: "pipe", timeout: 60_000 });
  if (!existsSync(out) || statSync(out).size < 20_000) throw new Error("The screenshot came out empty.");
}

async function renderVideo(post, out) {
  // A finished film: nothing to render, just fetch it.
  if (post.template === "promo-film") {
    const { file } = post.data;
    if (/^https:\/\//.test(file)) {
      const res = await fetch(file);
      if (!res.ok) throw new Error(`Film download failed ${res.status}`);
      writeFileSync(out, Buffer.from(await res.arrayBuffer()));
    } else copyFileSync(join(ROOT, file), out);
    if (statSync(out).size < 100_000) throw new Error("The film came out empty.");
    return;
  }
  const dir = mkdtempSync(join(tmpdir(), "ep-"));
  const ep = join(dir, "episode.json");
  let data = post.data;
  // The app spotlight is the live app being used: record it now, next to the episode file.
  if (post.template === "app-spotlight") {
    const { captureFeature } = await import("./capture.mjs");
    const shots = join(dir, "shots");
    data = { ...data, ...(await captureFeature({ feature: data.feature, sport: data.sport }, shots)), dir: shots };
  }
  writeFileSync(ep, JSON.stringify(data));
  try {
    execFileSync("bash", [join(ROOT, "social/templates/render.sh"), post.template, ep, out], { stdio: ["ignore", "inherit", "pipe"], maxBuffer: 64 * 1024 * 1024, timeout: 15 * 60_000 });
  } catch (e) {
    // Stopped by one of the two checks (lib/layoutcheck.py, lib/videocheck.py): say which fault, not just "command failed".
    const err = String(e.stderr ?? ""), why = err.split("\n").filter((l) => /^(layout|video) check:/.test(l));
    console.error(err.slice(-4000));
    throw new Error(why.length ? why.slice(0, 4).join("; ") : e instanceof Error ? e.message.slice(0, 600) : String(e));
  }
  if (!existsSync(out) || statSync(out).size < 100_000) throw new Error("The video came out empty.");
}

// Auth: the job token if one is set, otherwise GitHub's own signed token for this run (no stored secret needed;
// the app accepts it only from post-render.yml on main). GitHub's tokens last a few minutes, so get a fresh one
// for every call.
const canOidc = () => Boolean(process.env.ACTIONS_ID_TOKEN_REQUEST_URL && process.env.ACTIONS_ID_TOKEN_REQUEST_TOKEN);
async function authHeaders() {
  if (process.env.HQ_JOB_TOKEN) return { "x-job-token": process.env.HQ_JOB_TOKEN };
  const res = await fetch(`${process.env.ACTIONS_ID_TOKEN_REQUEST_URL}&audience=bbsports-post-render`, { headers: { Authorization: `bearer ${process.env.ACTIONS_ID_TOKEN_REQUEST_TOKEN}` } });
  if (!res.ok) throw new Error(`GitHub token ${res.status}`);
  return { Authorization: `Bearer ${(await res.json()).value}` };
}

async function call(body) {
  const res = await fetch(`${process.env.HQ_URL}/api/public/hooks/post-render`, {
    method: "POST", headers: { "Content-Type": "application/json", ...(await authHeaders()) }, body: JSON.stringify(body),
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`App answered ${res.status}: ${text.slice(0, 200)}`);
  return JSON.parse(text);
}

async function upload(url, file, type) {
  const res = await fetch(url, { method: "PUT", headers: { "Content-Type": type, "x-upsert": "true" }, body: readFileSync(file) });
  if (!res.ok) throw new Error(`Upload failed ${res.status}: ${(await res.text()).slice(0, 200)}`);
}

async function main() {
  if (process.argv[2] === "--local") {
    const post = JSON.parse(readFileSync(process.argv[3], "utf8"));
    const out = resolve(process.argv[4]);
    if (post.format === "video") await renderVideo(post, out); else renderStill(post, out);
    console.log(`rendered ${out}`);
    return;
  }
  if (!process.env.HQ_URL || !(process.env.HQ_JOB_TOKEN || canOidc())) { console.log("No HQ_URL, or no job token and no GitHub token; nothing to do."); return; }
  // Keep going until nothing is waiting: the next run may be hours away (GitHub starts this job three to five
  // times a day whatever the timer says). A post that failed here is left for the next run.
  const limit = Number(process.env.RENDER_LIMIT || 4), until = Date.now() + 45 * 60_000, bad = [];
  let failed = 0, done = 0;
  while (Date.now() < until) {
    const { jobs = [] } = await call({ action: "claim", limit, skip: bad.slice(-40) });
    console.log(`${jobs.length} post(s) to render`);
    // (An app version that doesn't know `skip` hands the failed ones straight back: stop there.)
    if (!jobs.some((j) => !bad.includes(j.id))) break;
    for (const job of jobs) {
      const out = join(mkdtempSync(join(tmpdir(), "out-")), job.path.split("/").pop());
      try {
        if (job.format === "video") await renderVideo(job, out); else renderStill(job, out);
        await upload(job.uploadUrl, out, job.format === "video" ? "video/mp4" : "image/png");
        await call({ action: "done", id: job.id, ok: true, path: job.path });
        done++;
        console.log(`done ${job.platform} ${job.template} ${job.id}`);
      } catch (e) {
        failed++;
        bad.push(job.id);
        const msg = e instanceof Error ? e.message : String(e);
        console.error(`failed ${job.id}: ${msg}`);
        const after = await call({ action: "done", id: job.id, ok: false, path: job.path, error: msg.slice(0, 1500) }).catch(() => null);
        // The app wrote a different video in its place: this run makes that one too.
        if (after?.again) bad.pop();
      }
    }
  }
  console.log(`${done} made, ${failed} failed`);
  if (failed) process.exitCode = 1;
}

main().catch((e) => { console.error(e); process.exit(1); });
