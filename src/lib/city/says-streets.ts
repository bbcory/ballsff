/**
 * City — the few who say something on Hoops Street, Gym Street and Field Street (Coral Street's are says.ts). The same small rule: a short call as
 * he comes by, a longer line when tapped. Talked like people talk (no sayings, no punchlines), and nothing that depends on a score or a career.
 * `at` is feet on that street: where somebody already stands. Pure.
 */
import { type SaysPair } from "./says";

export type ChatStreet = "hoops" | "gym" | "field";
export interface ChatVoice {
  id: string;
  name: string;
  street: ChatStreet;
  /** x, how high their pavement is, z, and their height against a grown man (a sitter is lower). */
  at: readonly [x: number, y: number, z: number, size: number];
  day: SaysPair;
  night: SaysPair;
  /** Who they are talking with, and what that one says back to the call (one bubble after the other). */
  back?: { id: string; name: string; at: ChatVoice["at"]; day: string; night: string };
}

export const CHAT_VOICES: readonly ChatVoice[] = [
  // Three pairs who stand just off the middle, where one walks past and sees them: they talk to each other.
  {
    id: "chat-benny", name: "Benny", street: "hoops", at: [-4.8, 0, -7, 1],
    day: ["You see that? Off the side of the board!", "I've been trying that shot all week. My shoulder's the only one that's noticed."],
    night: ["You going home or what?", "I told my mom nine. She knows that means ten, she's done this with me before."],
    back: { id: "chat-carl", name: "Carl", at: [-7.4, 0, -6, 1], day: "Sure. And he'll say he meant it.", night: "After this one. Same as the last one." },
  },
  {
    id: "chat-moss", name: "Moss", street: "gym", at: [-5.8, 0, -8.6, 1],
    day: ["Did you bring the tape for my ankle?", "It's fine, it's only sore when I jump. Or walk. Or think about it."],
    night: ["My legs are done. Carry me to the car.", "I'm serious. I ran every one of those and nobody on my team noticed."],
    back: { id: "chat-ray", name: "Ray", at: [-8.4, 0, -7.6, 1], day: "I brought tape. It's the silver kind.", night: "You drove. Carry your own legs." },
  },
  {
    id: "chat-sal", name: "Sal", street: "field", at: [-4.8, 0, 2, 1],
    day: ["Who moved the cones? I just set those out.", "Every week it's something. Last week they were on top of the van."],
    night: ["Is there any food left at the grill?", "I smelled it from the lot and I've been thinking about it for an hour."],
    back: { id: "chat-nico", name: "Nico", at: [-7.4, 0, 3, 1], day: "The little kid. He's building something.", night: "There was. Then your cousin showed up." },
  },
  {
    id: "chat-tess", name: "Tess", street: "hoops", at: [25.7, 0.5, -52, 1],
    day: ["They're short a man in there.", "I'd go in myself, but I did my knee in June and my sister would never let me hear the end of it."],
    night: ["Stay for this one. It's close.", "Sunday Shift's been up all night and they're getting tired. You can see it when they walk back."],
  },
  {
    id: "chat-omar", name: "Omar", street: "hoops", at: [39.8, 0.5, -38, 0.9],
    day: ["You got next? Sit down.", "We've been waiting since noon. Nobody minds, the bench is in the shade and Lou brings the corn out."],
    night: ["Got next? Get in line.", "I keep saying one more game and then home. That was three games ago, so don't tell anybody."],
  },
  {
    id: "chat-nadia", name: "Nadia", street: "hoops", at: [19, 0.5, -148, 0.8],
    day: ["Is that a new board?", "I tried one of those once. I went about ten feet and a man with a hot dog cart still remembers me."],
    night: ["You're out late too, huh?", "I like it when the lights come on down here. You can hear the ball before you can see anybody."],
  },
  {
    id: "chat-pete", name: "Pete", street: "gym", at: [18.8, 0.5, -59.4, 1],
    day: ["Doors are open if you want in.", "It's hot in there and the left rim's soft. I'm not complaining, I love that rim."],
    night: ["They're still running in there.", "Coach said lights out at nine. That was a while ago and I don't think anybody's told him."],
  },
  {
    id: "chat-lena", name: "Lena", street: "gym", at: [14.6, 0.5, -141.4, 0.95],
    day: ["Watch the one in white.", "She hasn't missed from that corner since I got here. I've stopped cheering, I just shake my head."],
    night: ["Listen, you can hear the water.", "My brother's out there. He says he's tired and he can't feel his legs, and he won't come off."],
  },
  {
    id: "chat-gil", name: "Gil", street: "field", at: [-18.4, 0.5, -46.4, 1],
    day: ["You hungry? It's nearly done.", "My mistake was telling people I can cook. Now I'm here every week and I haven't seen a game."],
    night: ["Grab a plate, there's plenty.", "We light it at four and nobody goes home. Somebody always says they will, and then they sit down."],
  },
  {
    id: "chat-rosa", name: "Rosa", street: "field", at: [19.4, 0.5, -27, 1],
    day: ["Are you playing tonight?", "If you are, stretch first. I didn't last time and I walked like my grandpa for a week."],
    night: ["Hear that? That's the Lot.", "They play five on five out there till somebody's ride shows up. Go on, they need people."],
  },
  {
    id: "chat-jo", name: "Jo", street: "field", at: [18, 0.5, -10, 0.85],
    day: ["The kid wants a catch.", "He's asked everybody on the street. Stand about where the paint is and he'll take it from there."],
    night: ["Heads up, he throws hard.", "I told him it's too dark for it. He says he can see fine, and then the ball hit the lamp."],
  },
];
