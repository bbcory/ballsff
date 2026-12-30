/**
 * City · what somebody out walking has with them: a hand in a pocket, a pack, a phone. One answer for the plain figure (figures.ts) and the
 * same person in full when you come near (near-far.ts), so nothing appears or goes as they're swapped.
 */
export const carried = (id: string): { pocket: boolean; pack: boolean; phone: boolean; bag: boolean } => {
  const n = [...id].reduce((t, c) => (t * 31 + c.charCodeAt(0)) % 997, 7);
  // (Coral's walkers came out with no phone among them by their names: the student has one, in place of her pack.)
  const phone = n % 4 === 2 || id === "student";
  const pack = !phone && n % 4 === 0;
  // (Two in five of the others come from the shops, a paper bag in the hand.)
  const bag = !phone && !pack && n % 5 < 2;
  return { pocket: n % 3 === 0 && !bag, pack, phone, bag };
};
