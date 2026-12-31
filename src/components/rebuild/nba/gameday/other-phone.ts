/**
 * Is another person's phone in this basketball game? Ask here and nowhere else. An `online` object does not mean so: franchise, career, drills
 * and Park alone hand the court one too and say `alone`. Nor does `career`: that is the game's own buttons, which a Park game with a friend has.
 */
export const otherPhone = (online: { alone: boolean } | null | undefined): boolean => !!online && !online.alone;
