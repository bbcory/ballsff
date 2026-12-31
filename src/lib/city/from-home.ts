/**
 * City · what the parent on Coral Street says about the last thing that really happened in the career. Words only, read from a save:
 * nothing here draws, and nothing is written back. No career (or its story switched off): null, and the street is as it was.
 */
import type { CareerSave } from "@/lib/career/contract";
import { cityKnows, stale } from "./city-knows";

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

  const knows = cityKnows();
  for (let i = save.facts.length - 1; i >= 0; i--) {
    const f = save.facts[i]!;
    // (345: last season's news is not said as today's. Being done is the one thing that stays.)
    if (knows && stale(save.facts, f)) break;
    if (knows && f.k === "retire") return said("You're done, huh.", "Okay. Come by Sunday and tell me all of it, start to end. I've got nowhere to be.");
    if (knows && f.k === "title") return said("You won the whole thing!", `I was yelling before it was over. ${friend} says I scared the dog next door.`);
    if (knows && f.k === "award") return said("I saw the trophy.", "Where are you putting it? I already cleared a spot, just in case.");
    if (knows && f.k === "injury") return said("How's it feeling?", "Don't tell me it's fine. Tell me what the doctor said, and then we'll eat.");
    if (knows && f.k === "benched") return said("Heard you're sitting.", "That's hard, I know it is. Keep showing up. You want to talk, or you want food?");
    if (knows && f.k === "starter") return said("You're starting!", `I told ${friend} before you could, sorry. I couldn't hold it.`);
    if (knows && f.k === "freeagent") return said("Any calls yet?", "Somebody's going to call. You've got a bed here till they do.");
    if (knows && f.k === "team") return said("You found a team.", "Good. Text me when you get there, and find somewhere decent to eat.");
    if (f.k === "game.win") return said("Heard you won.", `${friend} came running over to tell me. I had it on already, but I let ${friend} tell it anyway.`);
    if (f.k === "game.loss") return said("Heard about the game.", `${friend} asked how you're doing. I said go ask. You eat anything yet?`);
    if (f.k === "commit") {
      const school = /^Signed with (.+)$/.exec(f.t ?? "")?.[1];
      return said("You signed.", `${school ? `${school}. ` : ""}I told everybody at the yard, and then I told the guy who sells us rope.`);
    }
    if (f.k === "draft.pick") return said("Drafted.", `Pick ${f.v}! I wrote it inside my toolbox lid, so I can quit asking people.`);
    if (f.k === "draft.undrafted") return said("Come here.", "They didn't call you. Okay. They're allowed to be wrong for a while. Sit and eat something.");
    if (f.k === "contract") return said("You signed the papers.", `${friend} wants to know if you're buying dinner now. I already said yes, sorry.`);
    if (f.k === "trade") return said("They moved you.", "Okay, new town. Your shoes stay by my door till you come get them. Call me when you land.");
    if (f.k === "cut") return said("I heard.", "They're allowed to do that. Doesn't make 'em right. Come home and eat.");
  }
  return said(`${friend} was by.`, "They asked if you still live here. I said, well, on paper.");
}
