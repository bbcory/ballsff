/**
 * Rebuild NBA · Gameday — the takeovers' own pictures, made before they are needed. Whatever is drawn for the first time has to be built first, and a phone
 * stands still for that: so the ones his takeover will show are made with the rest of the court, and then drawn once each where nobody sees it (clear as
 * glass), one a picture. Nothing looks any different.
 */
import * as THREE from "three";
import { rockLine } from "@/lib/rebuild/nba/play/takeovers/finishing";
import { LIVE, OWN, type OwnId, type Sight } from "@/lib/rebuild/nba/play/takeovers/base";
import { SHOT } from "@/lib/rebuild/nba/play/shot";
import type { Ent, HoopSim } from "@/lib/rebuild/nba/play/sim";

/** Which of the fifteen the man on this phone can turn on tonight: the first, and the one that comes after it. */
export function hisOwn(sim: HoopSim): { ids: OwnId[]; pl: Ent["pl"] } | null {
  const c = sim.career;
  const pl = c?.tap && sim.arc ? sim.rosters[c.team].find((p) => p.id === c.id) : undefined;
  if (!pl?.cx) return null;
  const ids = [pl.cx.sig, pl.cx.also?.sig].filter((id): id is OwnId => !!id && id in OWN && LIVE.has(OWN[id as OwnId].kind));
  return ids.length ? { ids, pl } : null;
}
const pic = (p: Extract<Sight, { k: "pic" }>["pic"], hit = false): Sight => ({ k: "pic", pic: p, e: 0, x: 25, y: 20, at: 0.1, ...(hit ? { hit: true as const } : {}) });
/** Everything one of them ever puts on the screen, as the rules would say it (play/takeovers `sights`). */
export function shows(id: OwnId, pl: Ent["pl"]): Sight[] {
  const spot: Sight = { k: "spot", x: 25, y: 20, r: 1 };
  const hand: Sight = { k: "man", e: 0, how: "hand" };
  switch (id) {
    case "sig.downhill": return [{ k: "trail", e: 0, of: "feet" }];
    case "hot.fin": {
      const r = rockLine({ pl } as Ent);
      return r ? [{ k: "line", r, at: 0 }] : [];
    }
    case "pure.fin": return [{ k: "shock", x: 25, y: 20, at: 0.1 }];
    case "sig.zone": return [spot];
    case "hot.sht": return [];
    case "pure.sht": return [{ k: "zone", r: SHOT.deepFrom, at: 0 }];
    case "sig.maestro": return [hand, { k: "comet", x: 25, y: 5, at: 0 }];
    case "hot.ply": return [{ k: "fall", e: 0, at: 0 }];
    case "pure.ply": return [{ k: "man", e: 0, how: "glow", from: 1 }];
    case "sig.lockin": return [pic("wall")];
    case "hot.def": return [spot, pic("hand", true)];
    case "pure.def": return [pic("streak")];
    case "sig.glass": return [{ k: "ring", glass: true, x: 25, y: 20, r: 3, sure: false, at: 0 }];
    case "hot.reb": return [pic("back")];
    case "pure.reb": return [pic("burst"), hand];
  }
}

type Thing = THREE.Object3D & { material: THREE.Material };
/** Draws each of them once, one a picture, before anybody sees it. */
export class FirstDraw {
  private left: Thing[] = [];
  private now: { m: Thing; opacity: number; culled: boolean } | null = null;
  add(group: Iterable<THREE.Object3D>) {
    for (const m of group) if ("material" in m) this.left.push(m as Thing);
  }
  /** Before anything is shown: the last one is as it was. */
  rest() {
    if (!this.now) return;
    const { m, opacity, culled } = this.now;
    this.now = null;
    m.visible = false;
    m.material.opacity = opacity;
    m.frustumCulled = culled;
  }
  /** Just before the picture is drawn. (One that is being shown already needs nothing.) */
  next() {
    let m = this.left.shift();
    while (m?.visible) m = this.left.shift();
    if (!m) return;
    this.now = { m, opacity: m.material.opacity, culled: m.frustumCulled };
    m.visible = true;
    m.material.opacity = 0;
    m.frustumCulled = false;
  }
  get done() {
    return !this.now && !this.left.length;
  }
}
