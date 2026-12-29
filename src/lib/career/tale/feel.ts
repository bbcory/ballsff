/**
 * What a face shows while something is said: the line's own mood where it has one, otherwise a small, careful reading of the words.
 * Nothing at all is better than the wrong face, so a line that could be read two ways is left alone.
 */
export const FEELS = ["smile", "laugh", "worry", "annoyed", "surprised", "sad", "thinking"] as const;
export type Feel = (typeof FEELS)[number];

/** The face itself, as the head's paint reads it (athlete/arcade.ts). All zero and ones: the face he was made with. */
export interface FaceNow {
  /** Corners of the mouth, down -1 to up 1. */
  mouth: number;
  /** How far it is open, 0 to 1. */
  open: number;
  /** Inner ends of the brows: up 1 (worry, sorrow), down -1 (annoyed). */
  inner: number;
  /** The whole brow, up 1 or down -1. */
  lift: number;
  /** How far the eyes are open, over and under: 1 as usual. */
  over: number;
  under: number;
}
export const PLAIN_FACE: FaceNow = { mouth: 0, open: 0, inner: 0, lift: 0, over: 1, under: 1 };
const FACE: Record<Feel, FaceNow> = {
  smile: { mouth: 1, open: 0.55, inner: 0.1, lift: 0.3, over: 1, under: 0.62 },
  laugh: { mouth: 1, open: 1, inner: 0.15, lift: 0.6, over: 0.72, under: 0.4 },
  worry: { mouth: -0.35, open: 0.12, inner: 1, lift: 0.2, over: 1.08, under: 1 },
  annoyed: { mouth: -0.55, open: 0, inner: -1, lift: -0.55, over: 0.72, under: 0.85 },
  surprised: { mouth: 0, open: 0.8, inner: 0.15, lift: 1, over: 1.3, under: 1.12 },
  sad: { mouth: -0.95, open: 0, inner: 0.85, lift: -0.15, over: 0.68, under: 1 },
  thinking: { mouth: 0, open: 0, inner: -0.25, lift: -0.1, over: 0.8, under: 1 },
};

/** A feeling and how much of it, as one word ("smile:5" = half a smile): what a still picture is kept under. */
export type Show = `${Feel}:${number}`;
export function faceOfShow(s: string | null | undefined): FaceNow {
  const [feel, tenths] = (s ?? "").split(":");
  const f = FACE[feel as Feel];
  if (!f) return PLAIN_FACE;
  const k = Number(tenths) / 10;
  const mix = (key: keyof FaceNow) => PLAIN_FACE[key] + (f[key] - PLAIN_FACE[key]) * k;
  return { mouth: mix("mouth"), open: mix("open"), inner: mix("inner"), lift: mix("lift"), over: mix("over"), under: mix("under") };
}

/** The moods the stories write down. One that isn't here (serious, say) is read from the words instead. */
const MOODS: Readonly<Record<string, Feel>> = { easy: "smile", proud: "smile", nod: "smile", brave: "smile", laugh: "laugh", tense: "worry", hiding: "worry", cold: "annoyed", hurt: "sad", worst: "sad" };

/** Words that turn a kind phrase into something else. */
const NOT = /\b(no|not|never|nothing|don't|doesn't|didn't|isn't|wasn't|ain't|won't|can't)\b/i;
const READ: readonly (readonly [Feel, RegExp, boolean?])[] = [
  ["thinking", /^(hm+m\b|hmm*[,.]|let me think\b|give me a (second|minute) to think|I don't know yet\b|I'd have to think)/i],
  ["laugh", /\b(ha ha|haha+|that's (so )?funny|I'm dying(?! to)|stop, you're killing me)\b/i],
  ["surprised", /^(wait, what|what\?!|no way\b|are you serious\?|you're kidding|hold on, what|oh my (god|gosh))|\?!/i],
  ["sad", /\b(I miss (him|her|you|it|them|home|dad|mom|(my|our) (dad|mom|mother|father|old man|grandma|grandpa|brother|sister|family|friends?))|passed away|died|funeral|I cried|I'm so sorry|they (cut|released) me|it's over)\b/i],
  ["annoyed", /\b(are you kidding me|don't you (ever|dare)|I'm not happy|I'm (so )?sick of|knock it off|cut it out|who did this|annoying)\b/i],
  ["worry", /\b(I'm (worried|scared|nervous)|I get (so |too )?nervous|please don't tell|what if (they|he|she|it|I)\b|are you (ok|okay|all right|hurt)\b|I don't trust|something's wrong|bad news)\b/i],
  ["smile", /^(oh, )?(hello|hi|hey)\b[^.?]*!|\b(congratulations|congrats|I'm (so )?proud of you|I'm so happy|good news|thank you|thanks|I love (it|this|that|you)|that's (great|wonderful|beautiful)|great news|we did it|you made it)\b/i, true],
];

/** The feeling of one line. Null: leave the face as it is. */
export function feelOf(text: string, mood?: string | null): Feel | null {
  const said = mood ? MOODS[mood] : undefined;
  if (said) return said;
  const t = text.replace(/[’‘]/g, "'");
  for (const [feel, re, needsPlain] of READ) {
    const m = re.exec(t);
    if (!m) continue;
    // (The kind words, but not in "no thanks" or "I'm not proud of you".)
    if (needsPlain && NOT.test(t.slice(Math.max(0, m.index - 24), m.index))) continue;
    return feel;
  }
  return null;
}

/** What somebody who is listening shows: less of it, and never a laugh or a scowl of their own. Somebody else thinking gets nothing back. */
const BACK: Readonly<Partial<Record<Feel, Show>>> = { smile: "smile:5", laugh: "smile:8", worry: "worry:5", annoyed: "worry:5", surprised: "surprised:4", sad: "sad:5" };

/** The face of one person while this line is up. `speaking`: it is his own line. */
export function showOf(line: { t: string; mood?: string | null | undefined; who?: string | undefined } | null | undefined, speaking: boolean): Show | null {
  // (The narrator is nobody in the picture: nobody pulls a face at it.)
  if (!line || line.who === "narrator") return null;
  const f = feelOf(line.t, line.mood);
  return f ? (speaking ? `${f}:10` : (BACK[f] ?? null)) : null;
}
