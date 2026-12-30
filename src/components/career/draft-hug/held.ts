/**
 * Draft night: whether the button to go on is held back. It stands the moment his name is read unless a hug is still to come; then it waits until the
 * hug is done with (seen, skipped, or given up, which HugNight does after ten seconds at the most, or at once when the two can't be made).
 */
export const held = (nameRead: boolean, wantsHug: boolean, hugDone: boolean) => nameRead && wantsHug && !hugDone;
