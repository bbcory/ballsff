/** A new career's first moment in the City: the parent calls from the doorway, then says one thing at the door. The words are Career testing's. */
export const arriveWords = (parent: string | undefined): { who: string; first: string; line: string } =>
  parent === "Mom"
    ? { who: "Mom", first: "Is that you out there? Come here a second.", line: "Hey, you! Go stretch your legs, but you're eating after." }
    : { who: "Dad", first: "Hey, that you? Hang on, I'm coming out.", line: "Hey. You eat yet? No? Then don't stay out too long." };
