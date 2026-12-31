/**
 * Is there a stadium already, that has been seen (stage3d.ts borrowStage)? Asked by a screen as it comes: before the 3D is loaded, and
 * before the screen it follows has let go of it.
 * With one there the last picture stays up while the next men are made, as between two downs; a cover is for a field that isn't built.
 */
let kept = false;
export const stageKept = () => kept;
export const keepStage = (on: boolean) => void (kept = on);
