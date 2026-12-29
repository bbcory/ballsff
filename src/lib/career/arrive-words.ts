/** What the parent says at the door, the first moment of a new career in the City (scripts/city/arrive.ts). The words are Career testing's. */
export const arriveWords = (parent: string | undefined): { who: string; line: string } => ({
  who: parent === "Mom" ? "Mom" : "Dad",
  line: parent === "Mom" ? "Hey, you! Go stretch your legs, but you're eating after." : "Hey. You eat yet? No? Then don't stay out too long.",
});
