/** What STORY.md asks of every scene, as a check the tests run. Returns what's wrong, in words. */
import { ROLES, type Cond, type Scene } from "./types";

const PLAIN = new Set(["first", "last", "name", "nick", "num", "town", "team", "season", "opp", "theopp", "oppnick", "score", "ovr", ...ROLES]);
const LAST_ONLY = /\{(opp|theopp|oppnick|score|s:[a-z]+)\}/;
export const BANNED = /\b(bet on|betting|casino|gambl\w*|jackpot|parlay|odds|wager\w*|ESPN|Nike|Adidas|Jordan Brand|Under Armour|Gatorade|Instagram|Twitter|TikTok)\b/i;
export const STOCK = /\b(the grind|hard work pays off|believe in yourself|trust the process|leave it all on the (field|floor|court)|110 percent|next level|sky'?s the limit|dream come true|prove (them|everyone|the doubters) wrong|haters|built different|a testament to|not just .{1,40}, but)\b/i;

/** Lines that are meant to come back, said by someone else years later. */
const CALLBACK = /^(Leave him on read|Say nothing|Sit there till March\.)$/;

const usesLast = (c: Cond): boolean => ("any" in c ? c.any.every(usesLast) : "last" in c);

export function checkScenes(scenes: Scene[]): string[] {
  const out: string[] = [];
  const ids = new Set<string>();
  const lines = new Map<string, string>();
  for (const s of scenes) {
    const say = (m: string) => out.push(`${s.id}: ${m}`);
    if (ids.has(s.id)) say("the id is used twice");
    ids.add(s.id);
    if (!/^(all|nfl|nba)\.[a-z]+\.[a-z0-9-]+$/.test(s.id)) say("the id should look like sport.stage.name");
    if ((s.sport ?? "all") !== s.id.split(".")[0]) say("the id's first part and `sport` don't match");
    if (!s.if.length) say("needs at least one condition");
    if (!s.beats.length) say("has nothing in it");
    if (s.kind === "scene" && !s.place) say("a staged scene needs a place");
    if (["headline", "show"].includes(s.kind) && !s.title) say("needs a title");
    if (["press", "interview"].includes(s.kind) && !s.choices) say("a question needs answers");
    if (s.choices && (s.choices.length < 2 || s.choices.length > 4)) say("two to four answers");
    const texts = [s.title ?? "", ...s.beats.map((b) => b.t), ...(s.choices ?? []).flatMap((c) => [c.t, ...(c.then ?? []).map((b) => b.t)])].filter(Boolean);
    const gameNow = s.if.some(usesLast);
    for (const t of texts) {
      for (const m of t.matchAll(/\{([^}]+)\}/g)) {
        const k = m[1]!;
        if (!/^[vts]:[a-zA-Z.]+$/.test(k) && !PLAIN.has(k.split(".")[0]!)) say(`unknown token {${k}}`);
      }
      if (LAST_ONLY.test(t) && !gameNow) say(`"${t.slice(0, 40)}" talks about his last game but no condition needs one`);
      if (BANNED.test(t)) say(`"${BANNED.exec(t)![0]}" isn't allowed`);
      if (STOCK.test(t)) say(`"${STOCK.exec(t)![0]}" is a stock line`);
      if (t.includes("—")) say("no long dashes in dialogue");
      if (t.length > 330) say(`a beat of ${t.length} characters won't fit a phone (330 at most)`);
      if (t.length > 14 && t !== s.title && !CALLBACK.test(t)) {
        const had = lines.get(t);
        if (had && had !== s.id) say(`repeats a line from ${had}: "${t.slice(0, 50)}"`);
        lines.set(t, s.id);
      }
    }
    for (const c of s.choices ?? []) {
      if (c.t.length > 90) say(`answer "${c.id}" is too long for a button`);
      if (!c.do?.length && !c.then?.length) say(`answer "${c.id}" does nothing`);
    }
  }
  return out;
}
