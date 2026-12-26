/** The packing tried on our own made sounds: packed, unpacked by Windows again, cut by the app's own knife (clips.ts). Is each take where and what it was? */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { make, RATE } from "../../src/components/rebuild/gameday/audio/bodies";
import { cutOut, type Tape } from "../../src/components/rebuild/gameday/audio/clips";
import { find, read } from "./pack";
import { wav } from "./tape";
const dir = process.argv[2]!;
mkdirSync(dir, { recursive: true });
const ids = ["woodHard", "rim", "swish", "whistle", "cheer"] as const;
const takes = ids.map((id) => {
  const o = make(id, 0);
  writeFileSync(`${dir}/${id}.wav`, wav(o));
  return { id, file: `${id}.wav`, from: 0, long: o.length / RATE };
});
writeFileSync(`${dir}/plan.json`, JSON.stringify({ sport: "hoops", takes }));
const r = Bun.spawnSync(["bun", `${import.meta.dir}/pack.ts`, "pack", `${dir}/plan.json`, dir, dir]);
console.log(r.stdout.toString(), r.stderr.toString());
const t = (JSON.parse(readFileSync(`${dir}/tapes.json`, "utf8")) as { hoops: Tape }).hoops;
const all = read(`${dir}/${t.file.split("/").at(-1)}`);
for (const id of ids) {
  const was = cutOut(read(`${dir}/${id}.wav`), 44100, [0, takes.find((x) => x.id === id)!.long]);
  const is = cutOut(all, 44100, t.cuts[id]![0]!);
  // How alike they are, at the shift where they are most alike.
  let best = [0, 0];
  for (let d = -900; d <= 900; d += 1) {
    let [a, b, c] = [0, 0, 0];
    for (let i = 900; i < Math.min(was.length, is.length, 9000) - 900; i += 2) (a += was[i]! * is[i + d]!), (b += was[i]! ** 2), (c += is[i + d]! ** 2);
    const k = a / Math.sqrt(b * c || 1);
    if (k > best[1]!) best = [d, k];
  }
  console.log(`${id}: ${(best[1]! * 100).toFixed(1)}% the same, ${((best[0]! / 44100) * 1000).toFixed(1)} ms off`);
}
console.log("single sounds found on the tape:", find(all).length, "of", ids.length);
