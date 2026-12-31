/**
 * City · the bubbles of Hoops, Gym and Field Street (Coral Street's are in corner.ts). One of these for a walked street: `step` once a picture
 * with where he is and the camera, `hush` when he is elsewhere. Words: src/lib/city/says-streets.ts; the rule of when: says-at.ts.
 */
import { signBoxes } from "./name-signs";
import * as THREE from "three";
import { CHAT_VOICES, type ChatStreet } from "@/lib/city/says-streets";
import { fresh, hear, talking, tapped, type Heard } from "./says-at";
import { around, faceBox, inView, readTime, Speech, split, type Box } from "./speech";

export function chatter() {
  const heard: Record<string, Heard> = {}, bubbles: Record<string, Speech> = {}, shown: Record<string, string> = {};
  const next: Record<string, { line: string; at: number }> = {};
  /** The answer on its way, or showing: from when to when. */
  const backs: Record<string, { from: number; to: number }> = {};
  let clock = 0;
  const v = new THREE.Vector3();
  const hush = () => {
    for (const id of Object.keys(backs)) delete backs[id];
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
      // (Nor on a board that names a street: name-signs.ts.)
      const taken: Box[] = crown && feet ? around(crown, feet) : [], boards = signBoxes(street, screen);
      let busy = talking(Object.values(heard), t);
      for (const who of CHAT_VOICES) {
        const [x, ground, z, size] = who.at, id = who.id;
        if (who.street !== street) {
          bubbles[id]?.hide();
          heard[id] = fresh();
          if (who.back) bubbles[who.back.id]?.hide(), delete backs[id];
          continue;
        }
        const was = heard[id] ?? fresh();
        const top = ground + 6.4 * size, at = screen(x, top - 1.2 * size, z);
        // (Nobody calls out where it cannot be seen: it waits until they are on the screen.)
        const h = (heard[id] = hear(was, Math.hypot(x - me.x, z - me.z), t, busy || !at || !inView(at, W, H)));
        busy ||= h.show === "pass";
        // ── the one they talk with answers, when the call has been read ──
        let answering = false;
        if (who.back) {
          const back = who.back, r = backs[id];
          if (h.show === "none" || h.show === "tap" || (r && t >= r.to)) delete backs[id], bubbles[back.id]?.hide();
          else if (r && t >= r.from) {
            answering = true;
            const [bx, by, bz, bs] = back.at, mouth = screen(bx, by + 6.4 * bs - 1.2 * bs, bz);
            if (!mouth || !inView(mouth, W, H)) bubbles[back.id]?.hide();
            else {
              const b = (bubbles[back.id] ??= new Speech(() => undefined));
              if (shown[back.id] !== String(r.from)) (shown[back.id] = String(r.from)), b.say(back.id, back.name.toUpperCase(), night ? back.night : back.day);
              const head = screen(bx, by + 6.4 * bs, bz)?.[1] ?? mouth[1] - 30;
              taken.push(b.at(mouth, head, screen(bx, by + 6.4 * bs + 3.3, bz)?.[1] ?? 0, [...taken, faceBox(mouth, head)], boards));
            }
          }
        }
        // (While the other answers, the one who called waits: not unheard, and no second bubble.)
        if (answering) {
          bubbles[id]?.hide();
          continue;
        }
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
            const end = t + readTime(first) + (then ? readTime(then) : 0);
            // (The quiet after is counted from the end of the answer.)
            const reply = who.back && h.show === "pass" ? (night ? who.back.night : who.back.day) : null;
            if (reply) backs[id] = { from: end + 0.3, to: end + 0.3 + readTime(reply) };
            heard[id] = { ...heard[id]!, until: Math.max(heard[id]!.until, reply ? backs[id]!.to : end) };
          }
        }
        const more = next[id];
        if (more && t >= more.at) {
          delete next[id];
          b.say(id, name, more.line);
        }
        const head = screen(x, top, z)?.[1] ?? mouth[1] - 30;
        // (A little over their head, as under Coral Street's shop signs: with no such height a bubble by the edge went up into the sky.)
        taken.push(b.at(mouth, head, screen(x, top + 3.3, z)?.[1] ?? 0, [...taken, faceBox(mouth, head)], boards));
      }
    },
  };
}
