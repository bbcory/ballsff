/**
 * Built-in sports injury guide. Plain-language explanations are written from
 * public sports-medicine references (Physiopedia, MedlinePlus, AAOS OrthoInfo).
 * Recovery numbers are not stored here: real history comes from injury_stints and the
 * typical reference ranges live in injury-outlook.ts.
 */
import type { SportKey } from "./sports-config";

export type BodyRegion =
  | "head" | "neck" | "shoulder" | "upper_arm" | "elbow" | "forearm_wrist" | "hand"
  | "chest" | "abdomen" | "upper_back" | "lower_back" | "hip_groin" | "glute"
  | "quad" | "hamstring" | "knee" | "shin" | "calf" | "achilles" | "ankle" | "foot";

export type SportFamily = "football" | "basketball" | "baseball" | "hockey";

export const REGION_LABEL: Record<BodyRegion, string> = {
  head: "Head", neck: "Neck", shoulder: "Shoulder", upper_arm: "Upper arm", elbow: "Elbow",
  forearm_wrist: "Forearm & wrist", hand: "Hand & fingers", chest: "Chest & ribs",
  abdomen: "Core & abdomen", upper_back: "Upper back", lower_back: "Lower back",
  hip_groin: "Hip & groin", glute: "Glutes", quad: "Quad", hamstring: "Hamstring",
  knee: "Knee", shin: "Shin & lower leg", calf: "Calf", achilles: "Achilles", ankle: "Ankle", foot: "Foot & toes",
};

export const REGIONS = Object.keys(REGION_LABEL) as BodyRegion[];

export interface InjuryEntry {
  key: string;
  name: string;
  region: BodyRegion;
  /** Related injuries count as close matches for similar cases. */
  related?: string[];
  what: string;
  how: string;
  effects: Partial<Record<SportFamily, string>>;
  sources: string[];
  /** Specific phrases in the report text (checked before the general body part). */
  match: RegExp;
  /** General body-part entries are used only when nothing specific matches. */
  general?: boolean;
}

const P = "Physiopedia";
const M = "MedlinePlus (NLM)";
const A = "AAOS OrthoInfo";

export const INJURIES: InjuryEntry[] = [
  // Head & neck
  { key: "concussion", name: "Concussion", region: "head", match: /concuss|\bhead\b(?!\s+(?:coach|trainer|start))/i, sources: [P, M],
    what: "A brain injury caused by a blow or jolt that shakes the brain inside the skull. It affects how the brain works for a while, even when scans look normal.",
    how: "Helmet-to-helmet hits, falls where the head hits the ground, elbows to the head, or a hard whiplash motion.",
    effects: { football: "Players must clear a step-by-step return protocol before contact. Early on, reaction time, vision and decision speed can be slower.", basketball: "Must clear a return protocol. Symptoms like light sensitivity and fogginess can affect shooting rhythm and reads.", baseball: "Tracking pitches and fly balls can be affected. Catchers are hit most often by foul tips.", hockey: "Must clear a return protocol. Repeat concussions often mean longer absences." } },
  { key: "neck", name: "Neck injury", region: "neck", general: true, match: /neck|stinger|burner|cervical/i, sources: [P, A],
    what: "A strain, sprain or nerve 'stinger' in the neck. A stinger is a short burst of burning pain or weakness down one arm.",
    how: "Tackling with the head down, a sudden whip of the neck, or the shoulder being forced down while the head turns away.",
    effects: { football: "Contact is limited until arm strength comes back. Repeat stingers get checked more closely.", basketball: "Less range to look and react. It's usually short-term.", baseball: "Can limit head rotation in the swing and while tracking pitches.", hockey: "Checking and board play are uncomfortable. Players are watched for nerve symptoms." } },

  // Shoulder & arm
  { key: "ac_sprain", name: "Shoulder separation (AC joint)", region: "shoulder", related: ["shoulder"], match: /\bac\b|a\.c\.|separat|acromioclav/i, sources: [A, P],
    what: "A sprain of the ligaments where the collarbone meets the top of the shoulder blade. Worse grades leave a visible bump.",
    how: "Landing directly on the point of the shoulder, or being driven into the ground or the boards.",
    effects: { football: "Pain when absorbing hits and throwing. A QB's throwing shoulder is much more limiting than his non-throwing one.", basketball: "Makes finishing through contact and rebounding harder.", baseball: "Throwing and the swing follow-through can be painful.", hockey: "Common from board hits. Shooting and taking checks are limited." } },
  { key: "shoulder_instability", name: "Shoulder dislocation / labrum tear", region: "shoulder", related: ["shoulder", "ac_sprain"], match: /disloc|subluxat|labrum|labral|\bslap\b/i, sources: [A, P],
    what: "The ball of the upper arm slips partly or fully out of its socket, often tearing the labrum, the cartilage rim that keeps the joint stable.",
    how: "The arm is forced back and outward, as in an arm tackle, a fall on an outstretched arm, or a block.",
    effects: { football: "Defenders and linemen may play in a brace. The shoulder can slip out again, and surgery often ends the season.", basketball: "Reaching and blocking shots can make it slip out again.", baseball: "A throwing-arm labrum problem is serious for pitchers. Velocity and command can drop.", hockey: "Players may play in a harness. The risk of it slipping out again stays high." } },
  { key: "rotator_cuff", name: "Rotator cuff strain / tear", region: "shoulder", related: ["shoulder", "shoulder_instability"], match: /rotator|cuff/i, sources: [A, M],
    what: "An injury to the four small muscles and tendons that hold the shoulder in place and turn the arm.",
    how: "Repeated overhead throwing, or a sudden pull on the arm.",
    effects: { football: "QBs can lose zip and deep-ball accuracy.", basketball: "Shooting range and lifting the arm overhead are affected.", baseball: "A major concern for pitchers: lower velocity and long recoveries.", hockey: "Shooting power and the ability to fight off checks drop." } },
  { key: "shoulder", name: "Shoulder injury", region: "shoulder", general: true, match: /shoulder/i, sources: [A, M],
    what: "A general shoulder injury: a sprain, strain or bruise of the joint and the muscles around it.",
    how: "Falls, collisions or overuse from throwing.",
    effects: { football: "Limits throwing, tackling and blocking power, depending on which arm.", basketball: "Can limit shooting and finishing through contact.", baseball: "A throwing-arm shoulder issue usually means rest, and pitchers are most affected.", hockey: "Limits shooting and absorbing checks." } },
  { key: "biceps", name: "Biceps / triceps strain or tear", region: "upper_arm", match: /bicep|tricep|\bpecs?\b|pector|upper arm/i, sources: [A, P],
    what: "A strain or tear of a large upper-arm or chest muscle, or of the tendon that attaches it. Full tendon tears usually need surgery.",
    how: "Pushing or catching a heavy load suddenly, like a lineman getting a punch blocked or a player bench-pressing.",
    effects: { football: "Linemen lose punch and grip strength. Full tears usually end the season.", basketball: "Rare. It limits finishing and rebounding.", baseball: "Throwing and swing power drop.", hockey: "Limits board battles and shot power." } },
  { key: "ucl", name: "Elbow UCL (Tommy John)", region: "elbow", related: ["elbow"], match: /\bucl\b|ulnar collateral|tommy john/i, sources: [A, P],
    what: "A sprain or tear of the ligament on the inner elbow that keeps the joint stable when throwing.",
    how: "The repeated stress of throwing hard, or one violent throw.",
    effects: { baseball: "Pitchers often need reconstruction surgery and a long rehab. Velocity and command take time to return. Hitters return much sooner.", football: "QBs may lose accuracy and arm strength.", basketball: "Rare and usually handled without surgery.", hockey: "Rare." } },
  { key: "elbow", name: "Elbow injury", region: "elbow", general: true, match: /elbow/i, sources: [A, M],
    what: "A general elbow problem: a sprain, bone bruise, bursitis or inflammation.",
    how: "Falls on the arm, hyperextension, or overuse from throwing.",
    effects: { football: "QBs lose throwing accuracy. Linemen lose locking-out strength.", basketball: "Can change shooting mechanics.", baseball: "Throwing-arm elbow trouble is watched closely in pitchers.", hockey: "Shooting and stick handling suffer." } },
  { key: "wrist", name: "Wrist injury", region: "forearm_wrist", general: true, related: ["hand"], match: /wrist|forearm|scaphoid/i, sources: [A, M],
    what: "A sprain, fracture or tendon problem in the wrist or forearm. A scaphoid fracture (a small wrist bone) heals slowly.",
    how: "Falling on an outstretched hand, getting hit by a pitch, or a slash from a stick.",
    effects: { football: "Catching and ball security suffer. Linemen may play in a cast.", basketball: "Shooting touch and ball handling drop. The shooting hand matters most.", baseball: "Hurts bat speed and power. The hamate bone, at the base of the palm, is a common break for hitters.", hockey: "Shots lose power, as a lot of it comes from the wrists." } },
  { key: "hand", name: "Hand / finger / thumb injury", region: "hand", general: true, match: /\bhands?\b|finger|thumb|hamate|knuckle|metacarp/i, sources: [A, M],
    what: "A break, sprain or dislocation in the hand, a finger or the thumb.",
    how: "Jamming a finger on the ball, getting a hand caught in a jersey or facemask, or getting hit by a pitch.",
    effects: { football: "Players often play in a club cast. Receivers and QBs are affected the most.", basketball: "Players often play taped up. Shooting touch can drop on the shooting hand.", baseball: "The bottom hand on the bat matters most. A hamate fracture saps power for weeks.", hockey: "Stick grip and shooting are limited." } },

  // Trunk
  { key: "ribs", name: "Rib injury", region: "chest", match: /\bribs?\b|chest|sternum|pectoral/i, sources: [M, P],
    what: "A bruise, cartilage injury or fracture of the ribs.",
    how: "Direct hits from helmets, knees or the boards.",
    effects: { football: "Breathing and twisting hurt. QBs and receivers often play with a flak jacket.", basketball: "Contact and deep breaths are painful, and endurance drops.", baseball: "Swinging and throwing require rotation, which hurts.", hockey: "Common from checks. Players often play padded." } },
  { key: "oblique", name: "Oblique / abdominal strain", region: "abdomen", related: ["sports_hernia"], match: /oblique|abdom|\bcore\b(?!\s+muscle)|side strain/i, sources: [P],
    what: "A strain of the muscles along the sides and front of the stomach that rotate and brace the trunk.",
    how: "Explosive twisting, like a swing, a throw or a hard cut.",
    effects: { baseball: "Very common in hitters and pitchers. Swinging and throwing are badly limited, and setbacks are common.", football: "Throwing and change of direction are limited.", basketball: "Jumping and twisting are limited.", hockey: "Shooting and skating stride are limited." } },
  { key: "back", name: "Back injury", region: "lower_back", general: true, related: ["upper_back"], match: /^back\b|(?:lower|upper|mid)[- ]?back|\bback (?:spasm|strain|tightness|soreness|stiffness|injury|surgery|issue|bruise|contusion)|spine|spinal|lumbar|\bdis[ck]s?\b|herniated dis|vertebr/i, sources: [P, M],
    what: "A strain, spasm, disc problem or joint irritation in the back.",
    how: "Heavy contact, awkward landings, or the repeated bending and twisting of the sport.",
    effects: { football: "Linemen and QBs struggle with power and turning. Disc problems can linger.", basketball: "Bending, jumping and getting low on defense are painful. It often comes back.", baseball: "Rotation in the swing and delivery is affected.", hockey: "The bent-over skating stance makes back trouble hard to play through." } },

  // Hip & thigh
  { key: "sports_hernia", name: "Sports hernia / core muscle injury", region: "hip_groin", related: ["groin", "oblique"], match: /sports hernia|core muscle|athletic pubalgia|\bhernia\b/i, sources: [A, P],
    what: "A tear where the lower stomach muscles meet the groin. Despite the name, it isn't a true hernia.",
    how: "Repeated cutting, twisting and kicking. It builds up over time.",
    effects: { football: "Players often play through it until the offseason, then have surgery. It saps burst.", basketball: "Lateral quickness and explosion drop.", hockey: "Common because of the skating stride. It often needs surgery.", baseball: "Running and rotation are limited." } },
  { key: "hip_flexor", name: "Hip flexor strain", region: "hip_groin", related: ["groin"], match: /hip flexor|psoas/i, sources: [P],
    what: "A strain of the muscles at the front of the hip that lift the knee.",
    how: "Sprinting, kicking, or a sudden burst forward.",
    effects: { football: "Burst off the line and top speed drop. It's common in skill players and kickers.", basketball: "Running and jumping are limited.", hockey: "Stride power drops.", baseball: "Running the bases and pitchers' leg drive are affected." } },
  { key: "groin", name: "Groin / adductor strain", region: "hip_groin", related: ["sports_hernia", "hip_flexor"], match: /groin|adductor/i, sources: [P, M],
    what: "A strain of the inner-thigh muscles that pull the legs together.",
    how: "Quick side-to-side cuts, splits, kicking or the skating stride.",
    effects: { football: "Cutting and change of direction suffer. It can linger for weeks.", basketball: "Defensive sliding is limited.", hockey: "Very common, especially for goalies, and it often comes back.", baseball: "Running and fielding range are limited." } },
  { key: "hip", name: "Hip injury", region: "hip_groin", general: true, match: /\bhips?\b|pelvi|hip pointer/i, sources: [A, M],
    what: "A general hip problem: a bruise ('hip pointer'), a strain or a joint irritation.",
    how: "Direct hits to the side of the hip, or twisting under load.",
    effects: { football: "Speed and cutting drop. A hip pointer is painful but often short.", basketball: "Lateral movement is limited.", hockey: "Stride and goalie movement are limited.", baseball: "Rotation and running are limited." } },
  { key: "glute", name: "Glute strain", region: "glute", match: /glute|buttock/i, sources: [P],
    what: "A strain of the big hip muscles that power sprinting and jumping.",
    how: "Explosive acceleration or jumping.",
    effects: { football: "Burst and top speed drop.", basketball: "Jumping and first step are limited.", hockey: "Stride power drops.", baseball: "Running and lower-body power are limited." } },
  { key: "quad", name: "Quad strain / thigh bruise", region: "quad", match: /quad|thigh|femur/i, sources: [P, M],
    what: "A strain of the front-thigh muscles, or a deep bruise from a direct hit (a 'charley horse').",
    how: "Kicking and sprinting (a strain), or a knee or helmet to the thigh (a bruise).",
    effects: { football: "Kickers and skill players lose power and speed. Deep bruises can stiffen the leg.", basketball: "Jumping and landing are painful.", hockey: "Stride power drops.", baseball: "Running and the leg drive in hitting are limited." } },
  { key: "hamstring", name: "Hamstring strain", region: "hamstring", match: /hamstring/i, sources: [P, M],
    what: "A strain of the muscles at the back of the thigh. Ranges from a mild pull to a full tear.",
    how: "Top-speed sprinting, when the muscle is stretched and working at the same time.",
    effects: { football: "Speed players and receivers are hit hardest. Re-injury is common if they come back too fast. Expect a lighter workload at first.", basketball: "Players lose their first step and speed in transition.", baseball: "Base stealing and running out hits are limited. Teams are cautious with these.", hockey: "Skating acceleration drops." } },

  // Knee
  { key: "acl", name: "ACL tear", region: "knee", related: ["knee", "meniscus", "mcl"], match: /\bacl\b|anterior cruciate/i, sources: [A, P],
    what: "A tear of the ligament in the middle of the knee that keeps the shin from sliding forward and controls twisting.",
    how: "Planting and cutting, landing awkwardly, or a hit to the knee. It's often non-contact.",
    effects: { football: "Usually ends the season. Players often need about a year and can be a step slower in their first season back.", basketball: "Usually ends the season. Explosiveness can take more than a full season to come back.", baseball: "A long absence. Fielders and runners are affected the most.", hockey: "Usually ends the season. Skating power returns slowly." } },
  { key: "mcl", name: "MCL sprain", region: "knee", related: ["knee", "acl"], match: /\bmcl\b|medial collateral/i, sources: [A, P],
    what: "A sprain of the ligament on the inner side of the knee. Most heal without surgery.",
    how: "A hit to the outside of the knee that pushes it inward, often in a pile-up.",
    effects: { football: "Linemen may play in a brace. Cutting is the last thing to come back.", basketball: "Lateral movement and landing are limited.", hockey: "Common from knee-on-knee hits. Stride push-off is limited.", baseball: "Running and fielding are limited." } },
  { key: "meniscus", name: "Meniscus tear", region: "knee", related: ["knee", "acl"], match: /menisc|cartilage/i, sources: [A, P],
    what: "A tear of one of the two rubbery C-shaped cushions in the knee.",
    how: "Twisting on a planted foot, or deep squatting under load.",
    effects: { football: "Trimming the tear out means a short absence. Repairing it takes much longer.", basketball: "Swelling can come and go, and back-to-backs get harder.", baseball: "Catchers are at the most risk from squatting.", hockey: "Stride and goalie butterfly movements are limited." } },
  { key: "patellar", name: "Patellar tendon / kneecap injury", region: "knee", related: ["knee"], match: /patell|kneecap|jumper'?s knee/i, sources: [A, P],
    what: "Irritation or a tear of the tendon below the kneecap, or a kneecap that slips out of place.",
    how: "Repeated jumping and landing, or a sudden forceful push.",
    effects: { football: "Full tears usually end the season and take a long time to come back from.", basketball: "'Jumper's knee' is common and limits explosiveness. Full tears are serious.", baseball: "Running and squatting are limited.", hockey: "Stride power drops." } },
  { key: "knee", name: "Knee injury", region: "knee", general: true, match: /knee/i, sources: [A, M],
    what: "A general knee injury: a sprain, bone bruise or swelling. Doctors often run more tests to find out exactly what it is.",
    how: "Twisting, collisions or hard landings.",
    effects: { football: "Cutting and speed drop. Players often get limited practices before returning.", basketball: "Teams often manage minutes and rest players on back-to-backs.", baseball: "Running and fielding are limited.", hockey: "Skating stride is limited." } },

  // Lower leg & foot
  { key: "fracture_leg", name: "Lower-leg fracture", region: "shin", match: /fibula|tibia|leg fracture|broken leg|\bleg\b|shin/i, sources: [A, M],
    what: "A break in one of the two lower-leg bones. The fibula, the thinner outer bone, heals faster than the tibia.",
    how: "Being rolled up on in a pile, a direct hit, or a bad twist.",
    effects: { football: "Usually several weeks or more. A tibia fracture often ends the season.", basketball: "A long absence, and conditioning has to be rebuilt.", baseball: "A long absence, especially for runners and catchers.", hockey: "Often from blocked shots. Players can return in protective gear once healed." } },
  { key: "calf", name: "Calf strain", region: "calf", related: ["achilles"], match: /calf|gastroc|soleus/i, sources: [P],
    what: "A strain of the muscles at the back of the lower leg.",
    how: "Pushing off explosively or sprinting, especially when fatigued.",
    effects: { football: "Push-off speed and cutting drop. It sometimes signals the Achilles is under strain.", basketball: "Very common. Jumping and first step are limited, and teams ease players back.", baseball: "Running is limited.", hockey: "Stride push-off is limited." } },
  { key: "achilles", name: "Achilles injury", region: "achilles", related: ["calf"], match: /achilles/i, sources: [A, P],
    what: "Irritation or a tear of the large tendon connecting the calf to the heel. A full rupture is one of the most serious leg injuries.",
    how: "A sudden explosive push-off, often feeling like 'being kicked' from behind.",
    effects: { football: "A full rupture usually ends the season, with recovery measured in many months. Burst can be lower the next year.", basketball: "A full rupture is one of the toughest injuries to come back from. Explosiveness often drops.", baseball: "A long absence.", hockey: "A long absence. Skating power returns slowly." } },
  { key: "high_ankle", name: "High ankle sprain", region: "ankle", related: ["ankle"], match: /high[- ]?ankle|syndesm|tightrope/i, sources: [A, P],
    what: "A sprain of the ligaments above the ankle that tie the two lower-leg bones together. It's slower to heal than a regular ankle sprain.",
    how: "The foot twists outward while planted, often when someone falls on the leg.",
    effects: { football: "Cutting and pushing off are badly limited. Severe cases get a 'tightrope' surgery to return sooner.", basketball: "Lateral movement is limited, with a slow return.", baseball: "Running is limited.", hockey: "Skating push-off is limited." } },
  { key: "ankle", name: "Ankle sprain", region: "ankle", general: true, related: ["high_ankle"], match: /ankle/i, sources: [A, M],
    what: "A sprain of the ligaments on the outside of the ankle, the most common sports injury. Ranges from mild to complete tears.",
    how: "Rolling the foot inward, like landing on someone's foot or planting awkwardly.",
    effects: { football: "Mild ones often cost little time. Cutting and acceleration are the last to come back.", basketball: "Very common from landing on feet. Players often play taped with less burst.", baseball: "Running and fielding range are limited.", hockey: "Less affected thanks to the stiff skate boot, but push-off still drops." } },
  { key: "lisfranc", name: "Lisfranc (midfoot) injury", region: "foot", related: ["foot"], match: /lisfranc|midfoot/i, sources: [A, P],
    what: "An injury to the bones and ligaments in the middle of the foot. It's often serious, and surgery is common.",
    how: "Weight landing on a foot pointed down, or a twisting fall on the forefoot.",
    effects: { football: "Usually a long absence, and players can lose speed afterward.", basketball: "A long absence that limits push-off.", baseball: "A long absence.", hockey: "A long absence." } },
  { key: "turf_toe", name: "Turf toe", region: "foot", related: ["foot"], match: /turf toe|big toe|\btoe\b/i, sources: [A, P],
    what: "A sprain at the base of the big toe from the toe being bent too far back.",
    how: "Pushing off on hard or artificial turf with the heel lifted.",
    effects: { football: "Push-off and cutting are painful. It can drag on for weeks.", basketball: "Jumping and first step are limited.", baseball: "Running is limited.", hockey: "Less common." } },
  { key: "plantar", name: "Plantar fascia / heel injury", region: "foot", related: ["foot"], match: /plantar|\bheels?\b|\barch\b/i, sources: [A, M],
    what: "Irritation or a tear of the thick band along the bottom of the foot.",
    how: "Repeated running and jumping, or a sudden push-off.",
    effects: { football: "Speed and cutting drop.", basketball: "Common from jumping. It can linger for weeks.", baseball: "Running is limited.", hockey: "Less common." } },
  { key: "foot", name: "Foot injury", region: "foot", general: true, match: /\bfoot\b|\bfeet\b|\btoes?\b|metatars|jones fracture/i, sources: [A, M],
    what: "A general foot injury: a sprain, a stress reaction or a fracture. A 'Jones' fracture, on the outer edge of the foot, heals slowly.",
    how: "Being stepped on, repeated running stress, or twisting.",
    effects: { football: "Speed and cutting drop.", basketball: "Running and jumping are limited.", baseball: "Running is limited, and a foul ball off the foot is common.", hockey: "Blocked shots off the foot are common." } },
];

const BY_KEY = new Map(INJURIES.map((i) => [i.key, i]));
export function injuryByKey(key: string | null | undefined) {
  return key ? BY_KEY.get(key) ?? null : null;
}

export function injuriesInRegion(region: BodyRegion) {
  return INJURIES.filter((i) => i.region === region);
}

/**
 * Map the feed's body part plus comment to one library entry. Specific matches
 * in the comment win, then specific in the body part, then general entries.
 * Null when nothing reliable matches (illness, rest, personal, etc.).
 */
export function matchInjury(reason: string | null | undefined, detail?: string | null): InjuryEntry | null {
  const r = (reason ?? "").trim();
  // Report prose often says "head coach" or "came back"; those words never name an injury.
  const d = (detail ?? "").trim().replace(/\bhead (?:coach|trainer)\b/gi, " ");
  if (!r && !d) return null;
  if (/^(illness|personal|rest|not injury|undisclosed|other|suspension|league)/i.test(r) && !d) return null;
  const specific = INJURIES.filter((i) => !i.general);
  const general = INJURIES.filter((i) => i.general);
  // 1. The report's own injury field (e.g. "Left Knee Sprain") is the most reliable source.
  const ownSpecific = r ? specific.find((i) => i.match.test(r)) : undefined;
  if (ownSpecific) return ownSpecific;
  const ownGeneral = r ? general.find((i) => i.match.test(r)) : undefined;
  // 2. The comment can sharpen that body part ("Knee" + "torn ACL"), but never move it elsewhere.
  const proseSpecific = d ? specific.filter((i) => i.match.test(d)) : [];
  if (ownGeneral) {
    return proseSpecific.find((i) => i.region === ownGeneral.region || (ownGeneral.related ?? []).includes(i.key)) ?? ownGeneral;
  }
  // 3. No usable injury field: fall back to the comment alone.
  if (proseSpecific[0]) return proseSpecific[0];
  return d ? general.find((i) => i.match.test(d)) ?? null : null;
}

export function sportFamily(sport: SportKey): SportFamily | null {
  if (sport === "nfl" || sport === "ncaaf") return "football";
  if (sport === "nba" || sport === "wnba" || sport === "ncaam" || sport === "ncaaw") return "basketball";
  if (sport === "mlb") return "baseball";
  if (sport === "nhl") return "hockey";
  return null;
}
