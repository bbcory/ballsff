/**
 * Career — the scenes that were here before the new story (career/story, the worlds' scenes*.ts), for the screen the new story has (tale-view.tsx): line by
 * line, whoever speaks close, the answers clear of the faces. Only another shape of the same thing: the words, the answers, their ids and their order are the
 * scene's own, and an answer goes back the way it always did. Texts, the team chat, the feed and the papers stay what they are (story-view.tsx).
 */
import type { CareerSave } from "@/lib/career/contract";
import type { Played } from "@/lib/career/story/types";
import type { Said, TaleShow } from "@/lib/career/tale/engine";

/** Told as a talk, in the arcade look. */
export const TALKS: ReadonlySet<Played["kind"]> = new Set(["scene", "call", "show", "press", "interview"]);

type Save = Pick<CareerSave, "player" | "tale">;
/**
 * Who that is among the people the new story has made (career/tale/who.ts), or an id of his own: the same one every time, another for another name. The
 * rival and the friend are the story's own only where they carry its names; a career from before it has others, and they have faces of their own.
 */
export function idOf(who: string, name: string, save: Save): string {
  if (who === "hsCoach") return "coach.hs";
  if (who === "rival" || who === "friend") {
    const nba = save.player.sport === "nba", id = who === "rival" ? (nba ? "bell" : "tull") : nba ? "tay" : "friend", his = save.tale?.people[id]?.name;
    const same = !!his && (his === name || his.split(" ").at(-1) === name.split(" ").at(-1) || his.split(" ")[0] === name.split(" ")[0]);
    return same ? id : `${who}:${name || "somebody"}`;
  }
  if (["teammate", "mentor", "rookie", "anon"].includes(who)) return `${who}:${name || "somebody"}`;
  return who;
}
type Beat = Played["beats"][number];
const say = (b: Beat, save: Save): Said => (b.who === "me" || b.who === "narrator" ? ({ who: b.who, name: b.name, t: b.t } as Said) : { who: "anon", name: b.name, t: b.t, id: idOf(b.who, b.name, save) });

export function asTalk(p: Played, save: Save): TaleShow {
  const beats = p.beats.map((b) => say(b, save));
  // (An answer that is something he does is told first, as it was.)
  const choices = p.choices?.map((c) => ({ id: c.id, t: c.t, then: [...(c.act ? [{ who: "narrator", name: "", t: c.act } as Said] : []), ...(c.then ?? []).map((b) => say(b, save))] }));
  const speaks = [...beats, ...(choices ?? []).flatMap((c) => c.then)].flatMap((b) => (b.who === "anon" && b.id ? [b.id] : []));
  const mic = p.kind === "press" || p.kind === "interview";
  const place = (p.kind === "call" || p.kind === "show" ? p.kind : (p.place ?? (mic ? "press" : undefined))) as TaleShow["place"];
  const { beats: _b, choices: _c, place: _p, ...rest } = p;
  return { ...rest, ...(place ? { place } : {}), beats, ...(choices ? { choices } : {}), tale: { kind: "talk", thread: "", with: [...new Set(speaks)], ...(p.kind === "call" ? { apart: "call" as const } : p.kind === "show" ? { apart: "show" as const } : {}) } };
}
