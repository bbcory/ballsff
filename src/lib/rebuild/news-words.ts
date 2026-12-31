/** Stored headlines, mended where the new look prints them. Old saves' lines read right too; nothing saved changes. */
export const newsWords = (txt: string): string =>
  txt
    .replace(/\b(mcl|acl)\b/g, (m) => m.toUpperCase())
    .replace(/\ba (MCL|ACL)\b/g, "an $1")
    .replace(/\bachilles\b/g, "Achilles")
    .replace(/\bHe gave up ([\d.]+) points a game on a losing team for a shot at a title\./, "He left a losing team, where he was scoring $1 a game, for a shot at a title.");
