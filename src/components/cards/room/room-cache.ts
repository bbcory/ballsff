/**
 * One Card Room for the whole app. Building the room (every surface is painted
 * in code) is the slow part, so it's built once and kept: Cards Home shows it,
 * a pack or box opening borrows it full screen and hands it back, and leaving
 * Cards keeps it warm for a few minutes before it's thrown away.
 *
 * Owners stack: the newest owner has the room; when it lets go, the room goes
 * back to the one before (Cards Home under a pack opening, a box under the
 * pack it's opening).
 */
import { RoomHub, type RoomData, type RoomOptions } from "./room-hub";

interface Owner { root: HTMLElement; opts: RoomOptions }

let hub: RoomHub | null = null;
let key = "";
const owners: Owner[] = [];
let drop: ReturnType<typeof setTimeout> | null = null;
/** How long an unused room is kept. */
const KEEP_MS = 5 * 60 * 1000;

function cancelDrop() { if (drop) { clearTimeout(drop); drop = null; } }
function scheduleDrop() {
  cancelDrop();
  drop = setTimeout(() => { if (!owners.length && hub) { hub.destroy(); hub = null; key = ""; } }, KEEP_MS);
}

/**
 * Show the room in `root`. `k` names whose room this is (user + set); a room built for someone else
 * is thrown away first. Pass `anyRoom` to take whatever room is already built (an opening doesn't
 * care whose decor it is, only that it's quick).
 */
export function acquireRoom(k: string, data: RoomData, root: HTMLElement, opts: RoomOptions, anyRoom = false): RoomHub {
  cancelDrop();
  if (hub && key !== k && !anyRoom && !owners.length) { hub.destroy(); hub = null; }
  if (!hub) {
    hub = new RoomHub(root, data, opts);
    key = k;
  } else {
    if (owners.length) hub.detach();
    hub.attach(root, opts);
    if (key === k) hub.update(data);
  }
  owners.push({ root, opts });
  return hub;
}

/** Give the room back: it returns to the previous owner, or waits a while to be reused. */
export function releaseRoom(h: RoomHub, root: HTMLElement) {
  if (h !== hub) { h.destroy(); return; }
  const i = owners.findIndex((o) => o.root === root);
  if (i < 0) return;
  const top = i === owners.length - 1;
  owners.splice(i, 1);
  if (!top) return;
  hub.detach();
  const prev = owners[owners.length - 1];
  if (prev) hub.attach(prev.root, prev.opts);
  else scheduleDrop();
}

/** Start building the room off screen while nothing needs it yet (Cards screens call this). */
export function prewarmRoom(k: string, data: RoomData) {
  if (hub || typeof document === "undefined") return;
  const box = document.createElement("div");
  box.style.cssText = "position:fixed;left:0;top:0;width:390px;height:700px;visibility:hidden;pointer-events:none";
  document.body.appendChild(box);
  try {
    hub = new RoomHub(box, data, { onStation: () => undefined });
    key = k;
    hub.detach();
    scheduleDrop();
  } catch {
    hub = null;
  } finally {
    box.remove();
  }
}

/** True when a room is built or being built (an opening can start without waiting long). */
export function roomWarm(): boolean { return hub != null; }
