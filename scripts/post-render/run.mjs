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

function renderVideo(post, out) {
  const dir = mkdtempSync(join(tmpdir(), "ep-"));
  const ep = join(dir, "episode.json");
  writeFileSync(ep, JSON.stringify(post.data));
  execFileSync("bash", [join(ROOT, "social/templates/render.sh"), post.template, ep, out], { stdio: "inherit", timeout: 15 * 60_000 });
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
    (post.format === "video" ? renderVideo : renderStill)(post, out);
    console.log(`rendered ${out}`);
    return;
  }
  if (!process.env.HQ_URL || !(process.env.HQ_JOB_TOKEN || canOidc())) { console.log("No HQ_URL, or no job token and no GitHub token; nothing to do."); return; }
  const { jobs = [] } = await call({ action: "claim", limit: Number(process.env.RENDER_LIMIT || 4) });
  console.log(`${jobs.length} post(s) to render`);
  let failed = 0;
  for (const job of jobs) {
    const out = join(mkdtempSync(join(tmpdir(), "out-")), job.path.split("/").pop());
    try {
      (job.format === "video" ? renderVideo : renderStill)(job, out);
      await upload(job.uploadUrl, out, job.format === "video" ? "video/mp4" : "image/png");
      await call({ action: "done", id: job.id, ok: true, path: job.path });
      console.log(`done ${job.platform} ${job.template} ${job.id}`);
    } catch (e) {
      failed++;
      const msg = e instanceof Error ? e.message : String(e);
      console.error(`failed ${job.id}: ${msg}`);
      await call({ action: "done", id: job.id, ok: false, path: job.path, error: msg.slice(0, 1500) }).catch(() => {});
    }
  }
  if (failed) process.exitCode = 1;
}

main().catch((e) => { console.error(e); process.exit(1); });
