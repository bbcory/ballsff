/**
 * Makes the old careers the tests open (src/lib/career/old/careers.br): run by hand, with a checkout of an OLDER version of the app to make them on.
 *   bun scripts/career/old-careers.ts make <older checkout> <out.json> <plain|open> [nba|nfl] [first seed] [only these, a comma between]     every stage and situation of both sports, saved by that version
 *   bun scripts/career/old-careers.ts pack <out.br> <name=file.json[#only,these]> ... real names swapped for made-up ones, all in one small file
 * plain: a player from the builder of before the arcade look. open: the open builder's, and minutes that follow how he plays (the arcade look).
 */
import { readFileSync, writeFileSync } from "node:fs";
import { brotliCompressSync, constants } from "node:zlib";

const [what, ...args] = process.argv.slice(2);
/** How long one sport may take. (Football's seasons are the slow ones.) */
const LIMIT = 205e3;
const HERE = `${import.meta.dir}/../..`;
/* eslint-disable @typescript-eslint/no-explicit-any -- it drives code of another version, whose types aren't here */

async function make(root: string, out: string, kind: string, only?: string, from = 11, need?: string) {
  const L = `${root}/src/lib/`, read = (f: string) => JSON.parse(readFileSync(`${root}/public/rebuild-data/${f}`, "utf8"));
  const C = await import(`${L}career/core.ts`);
  const got: Record<string, unknown> = {};
  for (const sport of only ? [only] : ["nba", "nfl"]) {
    const E = await import(`${L}career/${sport}/engine/index.ts`), W = await import(`${L}career/${sport}/world/index.ts`), S = await import(`${L}career/story/index.ts`);
    if (sport === "nba") (await import(`${L}career/nba/world/league.ts`)).givePack(read("nba.v1.json"));
    else await new Promise((r) => setTimeout(r, 400)), (await import(`${L}career/nfl/world/world.ts`)).setPack(read("nfl.v7.json"));
    const k: any = { engine: E.engine, world: W.world, scenes: await S.loadScenes(sport, W.world.scenes) };
    const want = need ? need.split(",") : ["school", "college", "draft", "rookie", "traded", "benched", "hurt", "star", "skipped", "retired"];
    const keep = (tag: string, s: any) => {
      const name = `${sport} ${tag}`;
      if (!want.includes(tag) || got[name]) return;
      got[name] = JSON.parse(JSON.stringify(s));
      console.log(`  ${name}: ${s.player.pos}, ${k.world.now(s.world, s.player).when}, ${C.ovrOf(k, s.player)} overall, ${(JSON.stringify(s).length / 1e6).toFixed(1)} MB`);
    };
    const all = () => want.every((t) => got[`${sport} ${t}`]);
    const t0 = Date.now();
    for (let seed = from; seed < from + 90 && !all() && Date.now() - t0 < LIMIT; seed += 7) {
      const spots = sport === "nba" ? ["PG", "SF", "C"] : ["QB", "WR", "CB", "RB", "LB"], pos = spots[seed % spots.length]!, t = k.engine.tables[pos];
      let build: any = structuredClone(t.starters[seed % t.starters.length].build);
      if (kind === "open") {
        const O = await import(`${L}career/open.ts`), P = await import(`${L}career/pie.ts`);
        const body = { ...build.body, hand: "right" };
        build = O.openBody(t, O.scratch(t, body, P.pieOf(t, t.pies.sets.skill[0], t.pies.sets.body.at(-1))), body);
        build = O.spendFor(t, build, O.rolesOf(t)[0]);
        const two = O.twoOf(O.takeovers(t, build.ceil), []).map((x: any) => x.ability.id);
        build = { ...build, pie: { ...build.pie, ...(two[0] ? { main: two[0] } : {}), ...(two[1] ? { also: two[1] } : {}) } };
      }
      const look = { skin: "#8d5524", head: "a", face: {}, hair: { style: "short", color: "#14100e" }, beard: { style: "none", color: "#14100e" }, shape: {}, tattoos: {} };
      let s = C.newCareer(k, sport, 0, { first: "Old", last: `Timer ${pos}`, num: "12", town: "Gary", origin: k.world.origins[seed % k.world.origins.length].id, build, look, gear: {} }, 2026, seed, 1);
      const earn = kind === "open" ? { earn: true } : undefined;
      // A gifted one, an ordinary one, and one who has to wait for his turn.
      const gift = [26, 6, -9][((seed - from) / 7) % 3]!;
      s.player = { ...s.player, now: Object.fromEntries(Object.entries(s.player.now).map(([a, v]: any) => [a, Math.max(25, Math.min(s.player.ceil[a] ?? 99, v + gift))])) };
      let pros = 0, was = "", trades = 0;
      for (let i = 0; i < 1500 && !all() && Date.now() - t0 < LIMIT; i++) {
        const now = k.world.now(s.world, s.player), facts = s.facts.slice(-14).map((f: any) => f.k);
        const first0 = now.todos[0];
        if (now.stage === "hs" && i > 6) keep("school", s);
        if (now.stage === "college" && s.facts.filter((f: any) => f.k.startsWith("game.")).length > 14) keep("college", s);
        if (now.stage === "predraft") keep("draft", s);
        if (now.stage === "pro") {
          if (was !== "pro") pros = 0;
          if (++pros === 5) keep("rookie", s);
          const moved = s.facts.filter((f: any) => f.k === "trade").length;
          if (moved > trades) keep("traded", s);
          trades = moved;
          if (facts.includes("benched") || facts.includes("bench.long") || (first0?.kind === "game" && C.askFor(k, s, first0.id, "sim").role.starter === false && pros > 5)) keep("benched", s);
          if (facts.includes("injury")) keep("hurt", s);
          if (facts.includes("allstar") || facts.includes("mvp") || C.ovrOf(k, s.player) >= 88) keep("star", s);
        }
        if (now.stage === "retired") { keep("retired", s); break; }
        was = now.stage;
        while (s.story.queue[0]) s = C.reply(k, s, s.story.queue[0].id, s.story.queue[0].choices?.[i % 2 ? 0 : (s.story.queue[0].choices?.length ?? 1) - 1]?.id);
        const todos = now.todos, first = todos[0];
        if (!first) break;
        const skip = todos.find((x: any) => x.id === "skip"), late = now.stage === "pro" && pros > (sport === "nba" ? 40 : 12) && pros % 5 !== 0;
        // Years go by quickly once the first one has been lived.
        if (skip && (late || (now.stage === "college" && i % 9 === 8))) {
          s = C.act(k, s, "skip", { option: skip.options.at(-1).id }).save;
          if (now.stage === "pro") keep("skipped", s);
          continue;
        }
        const t1 = todos.find((x: any) => x.options?.some((o: any) => /trade|retire/.test(o.id) && !o.locked)) ?? first;
        if (first.kind === "game" && t1 === first) { s = C.simGame(k, s, first.id, earn).save; continue; }
        const o = t1.options?.filter((x: any) => !x.locked) ?? [];
        const pick = o.find((x: any) => x.id === "declare") ?? ((need || got[`${sport} skipped`]) && pros > (need ? 45 : sport === "nba" ? 140 : 60) ? o.find((x: any) => x.id === "retire") : undefined) ?? (seed % 3 ? o.find((x: any) => x.id === "trade") : undefined) ?? o.find((x: any) => !/retire/.test(x.id)) ?? o[0];
        s = C.act(k, s, t1.id, { ...(pick ? { option: pick.id } : {}), ...(t1.kind === "drill" || t1.kind === "combine" ? { score: 65 } : {}) }).save;
      }
    }
    console.log(`${sport}: missing ${want.filter((t) => !got[`${sport} ${t}`]).join(", ") || "nothing"} (${Math.round((Date.now() - t0) / 1000)} s)`);
  }
  writeFileSync(out, JSON.stringify(got));
}

async function pack(out: string, files: string[]) {
  const { madeName } = await import(`${HERE}/src/lib/career/nba/world/people.ts`), { makeRng } = await import(`${HERE}/src/lib/games/rng.ts`);
  const names = new Set<string>();
  const walk = (x: unknown) => {
    if (Array.isArray(x)) x.forEach(walk);
    else if (x && typeof x === "object") for (const [k, v] of Object.entries(x)) if (k === "n" && typeof v === "string" && / /.test(v)) names.add(v); else walk(v);
  };
  const data = (f: string) => JSON.parse(readFileSync(`${HERE}/public/rebuild-data/${f}`, "utf8"));
  const [a, b] = [data("nba.v1.json"), data("nfl.v7.json")];
  walk({ p: a.players, c: a.coaches, d: a.draft, q: b.players, e: b.draft });
  const rng = makeRng(1), fresh = (): string => {
    const n = madeName(rng);
    return names.has(n) ? fresh() : n;
  };
  const other = new Map([...names].map((n) => [n, fresh()]));
  const saves: Record<string, unknown> = {};
  for (const f of files) {
    const [name, rest] = f.split("=") as [string, string], [path, only] = rest.split("#") as [string, string?];
    for (const [k, v] of Object.entries(JSON.parse(readFileSync(path, "utf8")))) if (!only || only.split(",").includes(k.split(" ")[1]!)) saves[`${name}: ${k}`] ??= v;
  }
  let text = JSON.stringify(saves), n = 0;
  text = text.replace(/[A-Z][\w.'’-]*(?: (?:[A-Z][\w.'’-]*|da|de|den|van|von|Jr\.)){1,4}/g, (m) => {
    if (other.has(m)) return n++, other.get(m)!;
    // (A name with something before or behind it: "Traded for Joe Man Friday".)
    const w = m.split(" ");
    for (let a = 0; a < w.length; a++) for (let b = w.length; b > a + 1; b--) if (other.has(w.slice(a, b).join(" "))) return n++, [...w.slice(0, a), other.get(w.slice(a, b).join(" "))!, ...w.slice(b)].join(" ");
    return m;
  });
  for (const x of names) if (text.includes(`"${x}"`)) text = text.replaceAll(x, other.get(x)!), n++;
  const br = brotliCompressSync(Buffer.from(text), { params: { [constants.BROTLI_PARAM_QUALITY]: 11, [constants.BROTLI_PARAM_LARGE_WINDOW]: 1, [constants.BROTLI_PARAM_LGWIN]: 27, [constants.BROTLI_PARAM_SIZE_HINT]: text.length } });
  writeFileSync(out, br);
  const left = [...names].filter((x) => text.includes(`"${x}"`));
  console.log(`${Object.keys(saves).length} careers, ${(text.length / 1e6).toFixed(1)} MB as text, ${(br.length / 1e6).toFixed(2)} MB packed; ${n} real names swapped, ${left.length} left${left.length ? `: ${left.slice(0, 8).join(", ")}` : ""}`);
}
if (what === "make") await make(args[0]!, args[1]!, args[2] ?? "plain", args[3], Number(args[4] ?? 11), args[5]);
else if (what === "pack") await pack(args[0]!, args.slice(1));
else console.log("make or pack");
