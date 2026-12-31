/** Your pick in one word, from where the boards had him: the same lines draft.ts's `pickWhy` draws. */
export const pickVerdict = (why: string | undefined): "Value" | "Reach" | "About right" =>
  why?.startsWith("Most boards") ? "Value" : why?.startsWith("Taken at") ? "Reach" : "About right";
