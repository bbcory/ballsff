// Before and after, side by side: every picture both folders have.   PW=<playwright> bun pairs.ts <before> <after> <out>
import { mkdirSync, readdirSync, existsSync } from "node:fs";
const { webkit } = await import(process.env["PW"]!);
const [a, b, out] = process.argv.slice(2);
mkdirSync(out!, { recursive: true });
const br = await webkit.launch({ headless: true }), p = await br.newPage({ viewport: { width: 820, height: 900 } });
for (const f of readdirSync(a!).filter((f) => f.endsWith(".png") && existsSync(`${b}/${f}`))) {
  const [x, y] = await Promise.all([a, b].map(async (d) => Buffer.from(await Bun.file(`${d}/${f}`).arrayBuffer()).toString("base64")));
  await p.setContent(`<body style="margin:0;background:#f0f;display:flex;gap:16px;align-items:flex-start">${[x, y].map((s, i) => `<div style="position:relative"><img style="width:402px;display:block" src="data:image/png;base64,${s}"><b style="position:absolute;left:0;top:0;background:#000;color:#ff0;font:14px sans-serif">${i ? "AFTER" : "BEFORE"} ${f}</b></div>`).join("")}</body>`);
  await p.evaluate(async () => { await Promise.all([...document.images].map((i) => i.decode())); });
  await p.screenshot({ path: `${out}/${f}`, fullPage: true });
}
await br.close(); process.exit(0);
