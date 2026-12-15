// Bundle report for the speed pass (docs/speed-pass-log.md). Run after `vite build`.
// Prints: total JS/CSS (raw + gzip), the startup chunk and everything it statically pulls in,
// every chunk over 50 KB, and (when source maps exist) the heaviest dependencies and where they land.
import { appendFileSync, readdirSync, readFileSync, statSync, existsSync } from "node:fs";
import { join, basename } from "node:path";
import { gzipSync } from "node:zlib";

const walk = (dir, out = []) => {
  for (const name of readdirSync(dir)) {
    if (name === "node_modules" || name === ".git") continue;
    const p = join(dir, name);
    const s = statSync(p);
    if (s.isDirectory()) walk(p, out);
    else out.push(p);
  }
  return out;
};
const roots = [".output", "dist", ".vercel", "build"].filter((d) => existsSync(d));
const all = roots.flatMap((r) => walk(r));
// The client build: the assets folder with the most .js files that is served publicly.
const byDir = new Map();
for (const f of all) if (/\/assets\/[^/]+\.(js|css)$/.test(f)) { const d = f.slice(0, f.lastIndexOf("/")); byDir.set(d, (byDir.get(d) ?? 0) + 1); }
const dirs = [...byDir].sort((a, b) => (/public|client/.test(b[0]) ? 1 : 0) - (/public|client/.test(a[0]) ? 1 : 0) || b[1] - a[1]);
console.log("asset folders:", dirs.map(([d, n]) => `${d} (${n})`).join(", ") || "none found");
if (!dirs.length) { console.log("files seen:", all.slice(0, 40).join("\n")); process.exit(0); }
const dir = dirs[0][0];
const kb = (n) => (n / 1024).toFixed(1).padStart(8) + " KB";
const files = readdirSync(dir).filter((f) => /\.(js|css)$/.test(f)).map((f) => {
  const buf = readFileSync(join(dir, f));
  return { f, raw: buf.length, gz: gzipSync(buf).length, text: f.endsWith(".js") ? buf.toString("utf8") : "" , css: f.endsWith(".css") };
});
const js = files.filter((x) => !x.css), css = files.filter((x) => x.css);
const sum = (xs, k) => xs.reduce((n, x) => n + x[k], 0);
console.log(`\nCLIENT FOLDER ${dir}`);
console.log(`JS  ${js.length} files  raw ${kb(sum(js, "raw"))}  gzip ${kb(sum(js, "gz"))}`);
console.log(`CSS ${css.length} files  raw ${kb(sum(css, "raw"))}  gzip ${kb(sum(css, "gz"))}`);
for (const c of css.sort((a, b) => b.raw - a.raw).slice(0, 12)) console.log(`  css ${c.f.padEnd(44)} raw ${kb(c.raw)} gzip ${kb(c.gz)}`);

// Static import graph (what a chunk pulls in before it can run).
const byName = new Map(js.map((x) => [x.f, x]));
const staticDeps = (x) => {
  const out = new Set();
  const re = /(?:from|import)\s*"\.\/([^"]+\.js)"/g;
  let m;
  while ((m = re.exec(x.text))) if (byName.has(m[1])) out.add(m[1]);
  return out;
};
const dynDeps = (x) => {
  const out = new Set();
  const re = /import\(\s*"\.\/([^"]+\.js)"\s*\)/g;
  let m;
  while ((m = re.exec(x.text))) if (byName.has(m[1])) out.add(m[1]);
  return out;
};
const closure = (start) => {
  const seen = new Set();
  const stack = [...start];
  while (stack.length) { const n = stack.pop(); if (seen.has(n)) continue; seen.add(n); for (const d of staticDeps(byName.get(n))) stack.push(d); }
  return seen;
};
const entry = js.find((x) => /hydrateRoot|StartClient/.test(x.text) && /^(main|index|client|entry)/.test(x.f)) ?? js.find((x) => /hydrateRoot/.test(x.text)) ?? js.sort((a, b) => b.raw - a.raw)[0];
const size = (set) => ({ n: set.size, raw: [...set].reduce((n, f) => n + byName.get(f).raw, 0), gz: [...set].reduce((n, f) => n + byName.get(f).gz, 0) });
const ec = closure([entry.f]);
const es = size(ec);
console.log(`\nSTARTUP: entry ${entry.f} raw ${kb(entry.raw)} gzip ${kb(entry.gz)}`);
console.log(`entry + everything it statically imports: ${es.n} files raw ${kb(es.raw)} gzip ${kb(es.gz)}`);
// For the Agent HQ's Release Checker (bundle-report.yml posts it on main).
if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `startup_bytes=${es.raw}\n`);
for (const f of [...ec].sort((a, b) => byName.get(b).raw - byName.get(a).raw).slice(0, 25)) console.log(`  ${f.padEnd(48)} raw ${kb(byName.get(f).raw)} gzip ${kb(byName.get(f).gz)}`);

// Route chunks: the root route and shells load right after the entry.
const named = (re) => js.filter((x) => re.test(x.f));
for (const [label, re] of [["root route (__root)", /^__root/], ["league shell (_league)", /^_league[-.]/], ["league home (index)", /^index[-.]/], ["start", /^start[-.]/], ["live shell", /^live[-.]/]]) {
  for (const x of named(re).slice(0, 3)) { const c = closure([x.f]); const extra = new Set([...c].filter((f) => !ec.has(f))); const s = size(extra); console.log(`ROUTE ${label}: ${x.f} adds ${s.n} files raw ${kb(s.raw)} gzip ${kb(s.gz)} beyond the entry`); for (const f of [...extra].sort((a, b) => byName.get(b).raw - byName.get(a).raw).slice(0, 8)) console.log(`    ${f.padEnd(46)} raw ${kb(byName.get(f).raw)}`); }
}

console.log(`\nCHUNKS OVER 50 KB (raw):`);
for (const x of js.filter((x) => x.raw > 50 * 1024).sort((a, b) => b.raw - a.raw)) console.log(`  ${x.f.padEnd(48)} raw ${kb(x.raw)} gzip ${kb(x.gz)} ${ec.has(x.f) ? "[STARTUP]" : ""}`);

// Signature strings: which chunks hold the big libraries / sections, and is any of it in startup?
const sig = { "three.js": /WebGLRenderer|THREE\.|BufferGeometry/, recharts: /recharts|ResponsiveContainer/, firebase: /firebase|FirebaseError/, "dnd-kit": /DndContext|useSortable/, supabase: /supabase|PostgrestClient|GoTrue/, "framer/motion": /framer-motion|motionValue/, zod: /ZodError/, "radix": /@radix-ui|RovingFocus/ };
console.log(`\nLIBRARY SIGNATURES (chunk · in startup?):`);
for (const [name, re] of Object.entries(sig)) { const hits = js.filter((x) => re.test(x.text)).sort((a, b) => b.raw - a.raw).slice(0, 5); console.log(`  ${name}: ${hits.map((x) => `${x.f} ${(x.raw / 1024).toFixed(0)}KB${ec.has(x.f) ? " [STARTUP]" : ""}`).join(" · ") || "not found"}`); }

// Source maps (if the build wrote them): bytes of original source per package, and per chunk.
const maps = readdirSync(dir).filter((f) => f.endsWith(".js.map"));
if (maps.length) {
  const pkgTotal = new Map(), pkgChunks = new Map(), startupPkg = new Map(), appStartup = new Map();
  for (const m of maps) {
    let map; try { map = JSON.parse(readFileSync(join(dir, m), "utf8")); } catch { continue; }
    const chunk = basename(m, ".map");
    (map.sources ?? []).forEach((src, i) => {
      const len = (map.sourcesContent?.[i] ?? "").length;
      const nm = src.lastIndexOf("node_modules/");
      if (nm >= 0) {
        const rest = src.slice(nm + 13).split("/");
        const pkg = rest[0].startsWith("@") ? `${rest[0]}/${rest[1]}` : rest[0];
        pkgTotal.set(pkg, (pkgTotal.get(pkg) ?? 0) + len);
        const pc = pkgChunks.get(pkg) ?? new Map(); pc.set(chunk, (pc.get(chunk) ?? 0) + len); pkgChunks.set(pkg, pc);
        if (ec.has(chunk)) startupPkg.set(pkg, (startupPkg.get(pkg) ?? 0) + len);
      } else if (ec.has(chunk)) {
        const key = src.replace(/^(\.\.\/)+/, "").split("/").slice(0, 3).join("/");
        appStartup.set(key, (appStartup.get(key) ?? 0) + len);
      }
    });
  }
  const top = (m, n) => [...m].sort((a, b) => b[1] - a[1]).slice(0, n);
  console.log(`\n15 HEAVIEST DEPENDENCIES (original source size) and the chunks they land in:`);
  for (const [pkg, len] of top(pkgTotal, 15)) console.log(`  ${pkg.padEnd(34)} ${kb(len)}  ${top(pkgChunks.get(pkg), 3).map(([c, l]) => `${c} ${(l / 1024).toFixed(0)}KB${ec.has(c) ? " [STARTUP]" : ""}`).join(" · ")}`);
  console.log(`\nDEPENDENCIES IN THE STARTUP CODE (original source size):`);
  for (const [pkg, len] of top(startupPkg, 20)) console.log(`  ${pkg.padEnd(34)} ${kb(len)}`);
  console.log(`\nAPP SOURCE IN THE STARTUP CODE (by folder, original source size):`);
  for (const [k, len] of top(appStartup, 40)) console.log(`  ${k.padEnd(48)} ${kb(len)}`);
} else console.log("\n(no source maps in this build: dependency sizes not available)");

// Why is a chunk in the startup code? Shortest chain of static imports from the entry.
const chain = (target) => {
  const prev = new Map([[entry.f, null]]);
  const queue = [entry.f];
  while (queue.length) { const n = queue.shift(); if (n === target) break; for (const d of staticDeps(byName.get(n))) if (!prev.has(d)) { prev.set(d, n); queue.push(d); } }
  if (!prev.has(target)) return null;
  const out = []; for (let n = target; n; n = prev.get(n)) out.unshift(n);
  return out;
};
console.log(`\nWHY EACH BIG STARTUP CHUNK LOADS (import chain from the entry):`);
for (const f of [...ec].filter((f) => f !== entry.f).sort((a, b) => byName.get(b).raw - byName.get(a).raw).slice(0, 30)) console.log(`  ${(byName.get(f).raw / 1024).toFixed(0).padStart(4)}KB ${chain(f)?.join(" > ")}`);
if (maps.length) {
  const perFile = new Map();
  for (const m of maps) {
    const chunk = basename(m, ".map"); if (!ec.has(chunk)) continue;
    let map; try { map = JSON.parse(readFileSync(join(dir, m), "utf8")); } catch { continue; }
    (map.sources ?? []).forEach((src, i) => { if (src.includes("node_modules/")) return; const k = src.replace(/^(\.\.\/)+/, ""); const len = (map.sourcesContent?.[i] ?? "").length; const cur = perFile.get(k) ?? { len: 0, chunks: new Set() }; cur.len += len; cur.chunks.add(chunk); perFile.set(k, cur); });
  }
  console.log(`\nAPP FILES IN THE STARTUP CODE (top 90 by original source size · chunk):`);
  for (const [k, v] of [...perFile].sort((a, b) => b[1].len - a[1].len).slice(0, 90)) console.log(`  ${(v.len / 1024).toFixed(0).padStart(4)}KB ${k.padEnd(60)} ${[...v.chunks].slice(0, 2).join(", ")}`);
  console.log(`startup app files: ${perFile.size}, total ${(([...perFile.values()].reduce((n, v) => n + v.len, 0)) / 1024).toFixed(0)} KB of source`);
}

// Which source file inside one startup chunk imports a file that lives in another startup chunk?
// (Module level: this is what to change to get a chunk out of the startup code.)
if (maps.length) {
  const modsOf = new Map(); // chunk -> [{path, text}]
  for (const m of maps) {
    const chunk = basename(m, ".map"); if (!ec.has(chunk)) continue;
    let map; try { map = JSON.parse(readFileSync(join(dir, m), "utf8")); } catch { continue; }
    modsOf.set(chunk, (map.sources ?? []).map((src, i) => ({ path: src.replace(/^(\.\.\/)+/, "").split("?")[0], q: src.includes("?") ? src.slice(src.indexOf("?")) : "", text: map.sourcesContent?.[i] ?? "" })).filter((x) => !x.path.includes("node_modules/")));
  }
  const strip = (p) => p.replace(/\.(tsx?|jsx?)$/, "").replace(/\/index$/, "");
  const owner = new Map(); for (const [chunk, mods] of modsOf) for (const x of mods) if (!owner.has(strip(x.path))) owner.set(strip(x.path), chunk);
  const importsOf = (x) => {
    const out = [];
    const re = /(?:^|\n)\s*(?:import|export)\s+(?!type\b)(?:[^"';]*?\sfrom\s+)?["']([^"']+)["']/g;
    let m;
    while ((m = re.exec(x.text))) {
      const spec = m[1];
      let target = null;
      if (spec.startsWith("@/")) target = "src/" + spec.slice(2);
      else if (spec.startsWith(".")) { const parts = x.path.split("/").slice(0, -1); for (const seg of spec.split("/")) { if (seg === "..") parts.pop(); else if (seg !== ".") parts.push(seg); } target = parts.join("/"); }
      if (target) out.push(strip(target.split("?")[0]));
    }
    return out;
  };
  console.log(`\nWHICH FILE PULLS EACH STARTUP CHUNK IN (file in chunk A imports file in chunk B):`);
  const seenPairs = new Set();
  const big = [...ec].filter((f) => f !== entry.f).sort((a, b) => byName.get(b).raw - byName.get(a).raw).slice(0, 40);
  for (const target of big) {
    const hits = [];
    for (const [chunk, mods] of modsOf) {
      if (chunk === target) continue;
      for (const x of mods) for (const t of importsOf(x)) if (owner.get(t) === target) { const k = `${x.path}${x.q}>${t}`; if (!seenPairs.has(k)) { seenPairs.add(k); hits.push(`${x.path}${x.q} [${chunk.slice(0, 22)}] -> ${t.replace("src/", "")}`); } }
    }
    console.log(`  ${(byName.get(target).raw / 1024).toFixed(0).padStart(4)}KB ${target}`);
    for (const h of hits.slice(0, 7)) console.log(`         ${h}`);
  }
}

// The league shell chunk: what source is in it, and what it imports directly.
for (const x of named(/^_league[-.]/).slice(0, 1)) {
  console.log(`\nLEAGUE SHELL CHUNK ${x.f}: direct imports outside the startup code`);
  for (const d of [...staticDeps(x)].filter((d) => !ec.has(d)).sort((a, b) => size(closure([b])).raw - size(closure([a])).raw).slice(0, 25)) {
    const c = new Set([...closure([d])].filter((f) => !ec.has(f)));
    console.log(`  ${d.padEnd(44)} own ${kb(byName.get(d).raw)} · brings ${c.size} files ${kb(size(c).raw)}`);
  }
  try {
    const map = JSON.parse(readFileSync(join(dir, x.f + ".map"), "utf8"));
    const rows = (map.sources ?? []).map((src, i) => [src.replace(/^(\.\.\/)+/, ""), (map.sourcesContent?.[i] ?? "").length]).filter((r) => !r[0].includes("node_modules/")).sort((a, b) => b[1] - a[1]).slice(0, 30);
    console.log(`  source files inside it:`);
    for (const [src, n] of rows) console.log(`    ${(n / 1024).toFixed(0).padStart(4)}KB ${src}`);
  } catch { /* no map */ }
}

// Dynamic fan-out from the entry closure (what gets fetched next).
const dyn = new Set(); for (const f of ec) for (const d of dynDeps(byName.get(f))) if (!ec.has(d)) dyn.add(d);
console.log(`\nLazy chunks reachable from startup code: ${dyn.size} of ${js.length} files`);
