/**
 * Career · Basketball world — what he can wear. The option lists the creator screen shows; gear-look.ts and
 * src/components/career/nba/world/gear3d.ts turn the picks into what the player model draws. Everything is open from the start except what a career opens up.
 */
import type { GearSlot } from "../../contract";

const o = (list: string) => list.split("|").map((x) => {
  const [id, name, locked] = x.split(":");
  return { id: id!, name: name!, ...(locked ? { locked } : {}) };
});
const SIDES = "none:None|left:Left|right:Right|both:Both";
const pick = (k: string, name: string, group: string, list: string): GearSlot => ({ k, name, group, kind: "pick", options: o(list) });
const color = (k: string, name: string, group: string): GearSlot => ({ k, name, group, kind: "color" });

export const GEAR: GearSlot[] = [
  pick("band", "Headband", "Head", "none:None|thin:Thin|wide:Wide|tie:Tied, tails out|low:Low on the brow|gold:Gold band:Win an MVP or a national player of the year award"),
  color("bandC", "Headband color", "Head"),
  pick("goggles", "Goggles", "Head", "none:None|clear:Clear|tint:Tinted"),
  color("gogglesC", "Goggle frame", "Head"),
  pick("guard", "Mouthguard", "Head", "none:None|in:In|hang:Hanging out"),
  color("guardC", "Mouthguard color", "Head"),
  pick("sleeveL", "Left arm sleeve", "Arms", "none:None|full:Full|half:Half|shooter:Shooter, elbow to wrist"),
  pick("sleeveR", "Right arm sleeve", "Arms", "none:None|full:Full|half:Half|shooter:Shooter, elbow to wrist"),
  color("sleeveC", "Sleeve color", "Arms"),
  pick("wrist", "Wristbands", "Arms", SIDES),
  pick("wide", "Wristband size", "Arms", "one:Single|two:Doubled up"),
  pick("elbow", "Elbow bands", "Arms", SIDES),
  color("wristC", "Band color", "Arms"),
  pick("tape", "Finger tape", "Arms", "none:None|two:Two fingers, shooting hand|four:Four fingers, both hands|wrist:Wrist tape"),
  color("tapeC", "Tape color", "Arms"),
  pick("under", "Undershirt", "Uniform", "none:None|short:Short sleeves|tank:Tank"),
  color("underC", "Undershirt color", "Uniform"),
  pick("jersey", "Jersey", "Uniform", "tuck:Tucked in|out:Out|half:Half tucked"),
  pick("shorts", "Shorts length", "Uniform", "short:Above the knee|mid:At the knee|long:Long"),
  pick("fit", "Shorts fit", "Uniform", "slim:Slim|reg:Regular|baggy:Baggy"),
  pick("tights", "Tights", "Legs", "none:None|full:Full length|three:Three-quarter|left:Left leg only|right:Right leg only"),
  color("tightsC", "Tights color", "Legs"),
  pick("knee", "Knee sleeves", "Legs", SIDES),
  pick("kneeK", "Knee sleeve type", "Legs", "plain:Plain|pad:Padded|brace:Brace"),
  pick("calf", "Calf sleeves", "Legs", SIDES),
  color("legC", "Sleeve and pad color", "Legs"),
  pick("sock", "Sock height", "Feet", "no:No-show|ankle:Ankle|crew:Crew|high:Knee-high"),
  color("sockC", "Sock color", "Feet"),
  pick("cut", "Shoe cut", "Feet", "low:Low|mid:Mid|high:High"),
  color("shoeC", "Shoe upper", "Feet"),
  color("soleC", "Shoe sole", "Feet"),
  color("trimC", "Shoe trim", "Feet"),
];
export const GEAR_DEFAULT: Record<string, string> = { band: "none", bandC: "#f4f4f2", goggles: "none", gogglesC: "#15171c", guard: "none", guardC: "#f4f4f2", sleeveL: "none", sleeveR: "none", sleeveC: "#15171c", wrist: "none", wide: "one", elbow: "none", wristC: "#f4f4f2", tape: "none", tapeC: "#f4f4f2", under: "none", underC: "#15171c", jersey: "tuck", shorts: "mid", fit: "reg", tights: "none", tightsC: "#15171c", knee: "none", kneeK: "plain", calf: "none", legC: "#15171c", sock: "crew", sockC: "#f4f4f2", cut: "mid", shoeC: "#f4f4f2", soleC: "#f4f4f2", trimC: "#15171c" };
