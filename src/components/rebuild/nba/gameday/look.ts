/** Rebuild NBA · Gameday — which picture the game draws (settings). Kept apart from picture.ts so the settings screen never loads the 3D code. */
const KEY = "bb-hoop-look";
let picked: boolean | null = null;
export function newPicture(): boolean {
  if (picked !== null) return picked;
  try {
    return (picked = localStorage.getItem(KEY) === "new");
  } catch {
    return (picked = false);
  }
}
export function setNewPicture(on: boolean) {
  picked = on;
  try {
    localStorage.setItem(KEY, on ? "new" : "classic");
  } catch {
    /* private mode */
  }
}
