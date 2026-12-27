/**
 * City · what the parent on Coral Street says about the last thing that really happened in the career. Words only, read from a save:
 * nothing here draws, and nothing is written back. No career (or its story switched off): null, and the street is as it was.
 */
import type { CareerSave } from "@/lib/career/contract";

export interface FromHome {
  /** "Mom" or "Dad", as the career has it. */
  name: "Mom" | "Dad";
  /** Called out as he walks by, and said when tapped. */
  pass: string;
  tap: string;
}

type Save = Pick<CareerSave, "facts" | "story" | "storyMode">;
/** The newer story keeps its own people; the friend there has a name of their own. */
type Told = { tale?: { people?: Record<string, { name?: string } | undefined> } };

export function fromHome(save: Save | null | undefined): FromHome | null {
  if (!save || save.storyMode === "off") return null;
  const name = save.story.cast.parent === "Dad" ? "Dad" : "Mom";
  const told = (save as Save & Told).tale?.people;
  const friend = (told?.["tay"]?.name || told?.["friend"]?.name || save.story.cast.friend || "").split(" ")[0] || "Somebody from school";
  const said = (pass: string, tap: string): FromHome => ({ name, pass, tap });

  for (let i = save.facts.length - 1; i >= 0; i--) {
    const f = save.facts[i]!;
    if (f.k === "game.win") return said("Heard you won.", `${friend} came round to tell me. I had it on already. I let ${friend} tell it anyway.`);
    if (f.k === "game.loss") return said("Heard about the game.", `${friend} asked how you are. I said ask you. Eat first.`);
    if (f.k === "commit") {
      const school = /^Signed with (.+)$/.exec(f.t ?? "")?.[1];
      return said("You signed.", `${school ? `${school}. ` : ""}I told the whole yard, and then I told the man who sells the rope.`);
    }
    if (f.k === "draft.pick") return said("Drafted.", `Pick ${f.v}. I wrote it on the lid of the toolbox so I'd stop asking.`);
    if (f.k === "draft.undrafted") return said("Come here.", "No name called. All right. They're allowed to be wrong for a while. Eat.");
    if (f.k === "contract") return said("You signed the papers.", `${friend} wants to know if this means dinner is on you. I said yes.`);
    if (f.k === "trade") return said("They moved you.", "New town. Your shoes stay by my door until you come for them. Call when you land.");
    if (f.k === "cut") return said("I heard.", "They can do that. It doesn't make them right. Come and eat.");
  }
  return said(`${friend} was by.`, "Asked if you still live here. I said on paper.");
}
