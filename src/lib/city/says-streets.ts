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
}

export const CHAT_VOICES: readonly ChatVoice[] = [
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
