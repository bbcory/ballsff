/** Career: his saved look, as what the new player model draws. Old saves have fewer parts; what's missing gets the plain one. */
import type { HeroLook } from "@/components/rebuild/athlete/hero-look";
import type { CareerLook } from "./contract";

export function heroLook(l: CareerLook): HeroLook {
  const out: HeroLook = { head: l.head || "a", face: l.face, hair: l.hair, beard: l.beard, ink: l.tattoos, brow: l.brow ?? { style: 11 }, marks: l.marks ?? {} };
  if (l.eye) out.eye = l.eye;
  if (l.frame) out.frame = l.frame;
  if (l.flesh) out.flesh = l.flesh;
  return out;
}
