/**
 * Writes src/components/career/glyphs.ts: the outlines of the icons Career's abilities use, taken from lucide (ISC
 * license) and turned into plain path strings, so the same icon can be drawn as SVG in a menu and on a canvas for the
 * ground under a player. Run it again after adding an icon to an ability: node scripts/career-glyphs.mjs
 */
import { readFileSync, writeFileSync } from "node:fs";
const names = new Set();
for (const f of ["src/lib/career/nfl/engine/slices.ts", "src/lib/career/nba/engine/slices.ts"]) {
  const s = readFileSync(f, "utf8");
  for (const m of s.matchAll(/icon: "([a-z0-9-]+)"/g)) names.add(m[1]);
  for (const m of s.matchAll(/\["(?=[A-Z])(?:[^"\\]|\\.)*", "([a-z0-9-]+)", "(?:[^"\\]|\\.)*", (?:"\w+"|\[)/g)) names.add(m[1]);
  for (const m of s.matchAll(/EDGE_ICON[^{]*\{([^}]*)\}/g)) for (const x of m[1].matchAll(/"([a-z0-9-]+)"/g)) names.add(x[1]);
}
const n = Number;
const path = ([tag, a]) => {
  // (A path may open with a relative move, which only means the same thing when it comes first.)
  if (tag === "path") return a.d.replace(/^m\s*(-?[\d.]+)[\s,]*(-?[\d.]+)\s*(?=(\S)?)/, (_, x, y, next) => `M${x} ${y}${next && /[-\d.]/.test(next) ? "l" : ""}`);
  if (tag === "circle") return `M${n(a.cx) - n(a.r)} ${a.cy}a${a.r} ${a.r} 0 1 0 ${2 * a.r} 0a${a.r} ${a.r} 0 1 0 ${-2 * a.r} 0`;
  if (tag === "ellipse") return `M${n(a.cx) - n(a.rx)} ${a.cy}a${a.rx} ${a.ry} 0 1 0 ${2 * a.rx} 0a${a.rx} ${a.ry} 0 1 0 ${-2 * a.rx} 0`;
  if (tag === "line") return `M${a.x1} ${a.y1}L${a.x2} ${a.y2}`;
  if (tag === "polyline" || tag === "polygon") return `M${a.points.trim().split(/[\s,]+/).reduce((o, v, i) => o + (i ? (i % 2 ? " " : "L") : "") + v, "")}${tag === "polygon" ? "Z" : ""}`;
  if (tag === "rect") {
    const [x, y, w, h] = [n(a.x ?? 0), n(a.y ?? 0), n(a.width), n(a.height)];
    const r = n(a.rx ?? a.ry ?? 0);
    return `M${x + r} ${y}h${w - 2 * r}a${r} ${r} 0 0 1 ${r} ${r}v${h - 2 * r}a${r} ${r} 0 0 1 ${-r} ${r}h${-(w - 2 * r)}a${r} ${r} 0 0 1 ${-r} ${-r}v${-(h - 2 * r)}a${r} ${r} 0 0 1 ${r} ${-r}z`;
  }
  throw new Error(`No path for <${tag}>`);
};
const out = [];
for (const name of [...names].sort()) {
  const { __iconNode } = await import(`../node_modules/lucide-react/dist/esm/icons/${name}.js`);
  out.push(`  ${JSON.stringify(name)}: ${JSON.stringify(__iconNode.map(path).join(""))},`);
}
writeFileSync("src/components/career/glyphs.ts", `/** Icon outlines for Career's abilities, on a 24 by 24 grid. From lucide (ISC license, lucide.dev/license). Written by scripts/career-glyphs.mjs. */\nexport const GLYPHS: Record<string, string> = {\n${out.join("\n")}\n};\n`);
console.log(out.length, "icons");
