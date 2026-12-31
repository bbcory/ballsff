/**
 * City · the bubbles of Hoops, Gym and Field Street (Coral Street's are in corner.ts). One of these for a walked street: `step` once a picture
 * with where he is and the camera, `hush` when he is elsewhere. Words: src/lib/city/says-streets.ts; the rule of when: says-at.ts.
 */
import * as THREE from "three";
import { CHAT_VOICES, type ChatStreet } from "@/lib/city/says-streets";
import { fresh, hear, talking, tapped, type Heard } from "./says-at";
import { around, faceBox, inView, readTime, Speech, split, type Box } from "./speech";

export function chatter() {
  const heard: Record<string, Heard> = {}, bubbles: Record<string, Speech> = {}, shown: Record<string, string> = {};
  const next: Record<string, { line: string; at: number }> = {};
  let clock = 0;
  const v = new THREE.Vector3();
  const hush = () => {
    for (const [id, b] of Object.entries(bubbles)) b.hide(), (heard[id] = fresh()), (shown[id] = "");
  };
  return {
    hush,
    /** `y`: how high the ground is where he stands. */
    step(t: number, street: ChatStreet, night: boolean, me: { x: number; y: number; z: number }, cam: THREE.PerspectiveCamera) {
      clock = t;
      cam.updateMatrixWorld();
      const W = window.innerWidth, H = window.innerHeight;
      const screen = (x: number, y: number, z: number): [number, number] | null => {
        v.set(x, y, z).project(cam);
        return v.z > 1 || v.z < -1 || Math.abs(v.x) > 1.05 || Math.abs(v.y) > 1.05 ? null : [(v.x * 0.5 + 0.5) * W, (0.5 - v.y * 0.5) * H];
      };
      const crown = screen(me.x, me.y + 6.9, me.z), feet = screen(me.x, me.y, me.z);
      const taken: Box[] = crown && feet ? around(crown, feet) : [];
      let busy = talking(Object.values(heard), t);
      for (const who of CHAT_VOICES) {
        const [x, ground, z, size] = who.at, id = who.id;
        if (who.street !== street) {
          bubbles[id]?.hide();
          heard[id] = fresh();
          continue;
        }
        const was = heard[id] ?? fresh();
        const top = ground + 6.4 * size, at = screen(x, top - 1.2 * size, z);
        // (Nobody calls out where it cannot be seen: it waits until they are on the screen.)
        // (These three streets are wide and their talkers stand on the pavements: heard from half again as far, or nobody who walks up the middle ever hears one.)
        const h = (heard[id] = hear(was, Math.hypot(x - me.x, z - me.z) / 1.5, t, busy || !at || !inView(at, W, H)));
        busy ||= h.show === "pass";
        const mouth = h.show === "none" ? null : at;
        if (!mouth || !inView(mouth, W, H)) {
          if (h.show === "pass") heard[id] = { ...h, show: "chip", owes: true };
          bubbles[id]?.hide();
          continue;
        }
        const b = (bubbles[id] ??= new Speech(() => {
          heard[id] = tapped(heard[id] ?? fresh(), clock);
          shown[id] = "";
        }));
        const key = h.show + h.turn, name = who.name.toUpperCase();
        if (shown[id] !== key) {
          shown[id] = key;
          delete next[id];
          if (h.show === "chip") b.say(id, name, null);
          else {
            const [first, then] = split((night ? who.night : who.day)[h.show === "tap" ? 1 : 0]) as [string, string?];
            b.say(id, name, first);
            if (then) next[id] = { line: then, at: t + readTime(first) };
            heard[id] = { ...heard[id]!, until: Math.max(heard[id]!.until, t + readTime(first) + (then ? readTime(then) : 0)) };
          }
        }
        const more = next[id];
        if (more && t >= more.at) {
          delete next[id];
          b.say(id, name, more.line);
        }
        const head = screen(x, top, z)?.[1] ?? mouth[1] - 30;
        // (A little over their head, as under Coral Street's shop signs: with no such height a bubble by the edge went up into the sky.)
        taken.push(b.at(mouth, head, screen(x, top + 3.3, z)?.[1] ?? 0, [...taken, faceBox(mouth, head)]));
      }
    },
  };
}
