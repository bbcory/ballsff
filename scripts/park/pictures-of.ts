// Takes the pictures out of what a run on GitHub printed (cage-men-shot.ts without a folder): bun scripts/park/pictures-of.ts <out.txt> <folder> [front of the names] [ending]
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
const [file, folder, front = "", end = "jpg"] = process.argv.slice(2);
mkdirSync(folder!, { recursive: true });
let [name, b64, n] = ["", "", 0];
for (const l of readFileSync(file!, "utf8").split(/\r?\n/)) {
  if (l.startsWith("PICTURE ")) [name, b64] = [l.slice(8), ""];
  else if (l === "END" && name) (writeFileSync(`${folder}/${front}${name}.${end}`, Buffer.from(b64, "base64")), n++, (name = ""));
  else if (name) b64 += l;
}
console.log(`${n} pictures`);
