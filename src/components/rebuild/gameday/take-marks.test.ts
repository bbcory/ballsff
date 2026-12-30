import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { stageWord } from "./arcade-hud";
import { LASTS, left, TakeMarks } from "./take-marks";

/* eslint-disable @typescript-eslint/no-explicit-any */
const twin = () => { const mat = new THREE.MeshBasicMaterial(), mesh = new THREE.Group(); mesh.add(new THREE.Mesh(new THREE.BoxGeometry(), mat)); return { mesh, mat }; };
const camera = new THREE.PerspectiveCamera();
const sim = (what: string) => ({ o: { take: { by: "me", what } }, carrier: () => ({ id: "me" }), result: null, drag: null, drive: null, ball: { air: null }, mightLand: () => null, phase: "run", t: 0, takeMemo: { "out:x": 1 }, qb: { id: "qb" }, ents: [{ id: "x", side: "d", x: 1, y: 1 }], byId: new Map([["me", { x: 0, y: 0 }]]) }) as any;
const him = (t: number, y = 1.4) => ({ x: t * 6, y, z: -t * 8, face: 0.6 });
/** He runs for a while; `at` = said then. How many things are up at each moment. */
const run = (what: string, ev: string, at = 0.5, secs = 2.5, drag = 0) => {
  const m = new TakeMarks(20, twin), s = sim(what), up: number[] = [];
  let said = false;
  for (let t = 0; t < secs; t += 1 / 60) {
    if (!said && t >= at) (said = true), m.said(s, ev, () => ({ x: 1, y: 1.4, z: -6 }));
    s.drag = said && t < at + drag ? {} : null;
    m.tick(s, him(t), camera, 1 / 60);
    up.push(m.group.children.filter((x) => x.visible).length);
  }
  return { m, up, at: (t: number) => up[Math.floor(t * 60)]! };
};
describe("the runner's takeovers, one picture each", () => {
  it("each comes with its own word, fills its moment, and is gone about half a second later", () => {
    for (const [what, ev, lasts] of [["wreck", "pile:me", LASTS.wave], ["frenzy", "frenzy", LASTS.twin], ["reel", "hurdle", LASTS.wings], ["bully", "shove:me:x", LASTS.shove], ["reroute", "shove:me:x", LASTS.shove],
      ["ankles", "beat:juke:me:x", LASTS.cracks], ["cutback", "cutback", LASTS.burn], ["angry", "pancake:x", LASTS.star], ["armor", "broken", LASTS.shield], ["extra", "wide:me:x", LASTS.wall], ["screen", "catch:hands:me", LASTS.run], ["slot", "shook:me:x", LASTS.knot], ["caller", "call:me", LASTS.call]] as const) {
      const r = run(what, ev);
      expect([what, r.at(0.4), r.at(0.7) > 0, r.at(0.5 + lasts + 0.1)]).toEqual([what, 0, true, 0]);
    }
  });
  it("the stage hears who was beaten when it is the takeover's own move, and only then", () => {
    const t = (what: string) => ({ by: "me", what });
    expect(stageWord("beat:juke:me:x:2", t("ankles"))).toBe("beat:juke:me:x:2");
    expect(stageWord("beat:power:me:x:1", t("dozer"))).toBe("beat:power:me:x:1");
    for (const [e, what] of [["beat:spin:me:x:2", "ankles"], ["beat:juke:other:x:2", "ankles"], ["beat:juke:me:x:2", "reel"]] as const) expect(stageWord(e, t(what))).toBe("ankles");
    expect(stageWord("beat:juke:me:x:2")).toBe("ankles");
  });
  it("Bulldozer: earth flies, and is gone within a second", () => {
    const r = run("dozer", "beat:power:me:x");
    expect([r.at(0.4), r.at(0.7), r.at(1.5)]).toEqual([0, 1, 0]);
  });
  it("never two at once: the next one takes the place of the last", () => {
    for (const [what, ev] of [["wreck", "pile:me"], ["frenzy", "frenzy"], ["reel", "hurdle"], ["ankles", "beat:juke:me:x"], ["armor", "broken"], ["bully", "shove:me:x"]] as const) {
      const m = new TakeMarks(20, twin), s = sim(what), up = () => m.group.children.filter((x) => x.visible).length;
      for (let i = 0; i < 40; i++) m.tick(s, him(i / 60), camera, 1 / 60);
      m.said(s, ev, () => ({ x: 1, y: 1.4, z: -6 }));
      m.tick(s, him(0.7), camera, 1 / 60);
      const one = up();
      for (let i = 0; i < 6; i++) m.tick(s, him(0.7 + i / 60), camera, 1 / 60);
      m.said(s, ev, () => ({ x: 2, y: 1.4, z: -7 }));
      m.tick(s, him(0.8), camera, 1 / 60);
      expect([what, up()]).toEqual([what, one]);
    }
  });
  it("Freight Train: dirt flies as long as he drags him, and the furrow stays a moment", () => {
    const r = run("freight", "drag:me:x", 0.5, 4, 0.8);
    expect([r.at(0.4), r.at(0.9) >= 2, r.at(1.6) >= 1, r.at(3.8)]).toEqual([0, true, true, 0]);
  });
  it("Sees Everything: light where the ball would come down, before it is thrown, and none when he looks at nobody", () => {
    const m = new TakeMarks(20, twin), s = sim("sees"), up = () => m.group.children.filter((x) => x.visible).length;
    for (let i = 0; i < 30; i++) m.tick(s, him(0), camera, 1 / 60);
    expect(up()).toBe(0);
    s.mightLand = () => [30, 12];
    for (let i = 0; i < 30; i++) m.tick(s, him(0), camera, 1 / 60);
    const beam = m.group.children.find((x) => x.visible)!;
    expect([up(), Math.round(beam.position.x), Math.round(beam.position.z)]).toEqual([1, 10, -12]);
    s.mightLand = () => null;
    for (let i = 0; i < 30; i++) m.tick(s, him(0), camera, 1 / 60);
    expect(up()).toBe(0);
  });
  it("the corner's: each at its own moment, once, and gone within a second", () => {
    const seen = (what: string, go: (s: any, m: TakeMarks) => void, before: (s: any) => void = () => undefined) => {
      const man = { id: "x", side: "o", x: 3, y: 1 }, me = { id: "me", side: "d", x: 0, y: 0, man: "x" }, m = new TakeMarks(20, twin, undefined, () => ({ x: 1, y: 1.4, z: -6 })), s = sim(what), up = () => m.group.children.filter((x) => x.visible).length;
      Object.assign(s, { phase: "live", t: 1, ents: [me, man], byId: new Map([["me", me], ["x", man]]), ball: { air: null, x: 1, y: 1 } });
      before(s);
      for (let i = 0; i < 20; i++) m.tick(s, him(i / 60), camera, 1 / 60);
      const was = up();
      go(s, m);
      for (let i = 0; i < 8; i++) m.tick(s, him(0.4 + i / 60), camera, 1 / 60);
      const then = up();
      for (let i = 0; i < 70; i++) m.tick(s, him(0.5 + i / 60), camera, 1 / 60);
      return [was, then, up()];
    };
    const air = (s: any) => (s.ball.air = { to: "x", x1: 3, y1: 9 });
    expect(seen("island", air)).toEqual([0, 1, 0]);
    expect(seen("erased", (s) => (s.t = 1), (s) => (s.t = 0.2))).toEqual([0, 1, 0]);
    expect(seen("bait", (s) => (s.byId.get("x").x = 4), (s) => (s.byId.get("x").x = 1))).toEqual([0, 1, 0]);
    expect(seen("leap", (s, m) => m.said(s, "jumpgo:me"))).toEqual([0, 1, 0]);
    expect(seen("street", (s, m) => ((s.result = { by: "me", kind: "inc" }), m.said(s, "inc")))).toEqual([0, 1, 0]);
    expect(seen("street", (s, m) => ((s.result = { by: "other", kind: "inc" }), m.said(s, "inc")))).toEqual([0, 0, 0]);
    expect(seen("takeaway", (s, m) => m.said(s, "fumble"))).toEqual([0, 1, 0]);
    expect(seen("pickartist", (s, m) => m.said(s, "convoy:me"))).toEqual([0, 1, 0]);
  });
  it("the edge rusher's: each with its own word or moment, and gone within a second", () => {
    const seen = (what: string, phase: string, ev: string, set: (s: any) => void = () => undefined) => {
      const e = (id: string, side: string, role: string, x: number, y: number) => ({ id, side, role, x, y, sx: x, vx: 0, vy: 0, pose: "rush" }), me = e("me", "d", "DL1", 3, 1), qb = e("qb", "o", "QB", 0, -4), ol = e("ol", "o", "OL5", 3, 0.4), two = e("two", "o", "OL4", 9, 0), wr = e("wr", "o", "WR1", 8, 8), te = e("te", "o", "TE", 5, 8);
      const all = [me, qb, ol, two, wr, te], m = new TakeMarks(20, twin, undefined, () => ({ x: 1, y: 1.4, z: -6 })), s = sim(what), up = () => m.group.children.filter((x) => x.visible).length;
      Object.assign(s, { phase, t: 1, qb, ents: all, byId: new Map(all.map((x) => [x.id, x])), ball: { air: null, x: 0, y: -4, held: "qb" }, jumpTo: "wr", carrier: () => null });
      for (let i = 0; i < 20; i++) m.tick(s, him(i / 60), camera, 1 / 60);
      const was = up();
      m.said(s, ev);
      s.t = 1.4;
      set(s);
      for (let i = 0; i < 6; i++) m.tick(s, him(0.4 + i / 60), camera, 1 / 60);
      const then = up();
      for (let i = 0; i < 70; i++) m.tick(s, him(0.5 + i / 60), camera, 1 / 60);
      return [was, then, up()];
    };
    const meets = (s: any) => (s.byId.get("two").x = 3.5), yes = [0, 1, 0], no = [0, 0, 0];
    expect(seen("wrecker", "live", "won:me:0")).toEqual(yes);
    const runs = (s: any) => (s.byId.get("me").vy = -7);
    expect([seen("corner", "live", "won:me:2", runs), seen("corner", "live", "won:me:1", runs), seen("corner", "live", "won:me:2")]).toEqual([yes, no, no]);
    expect([seen("untouchable", "live", "won:me:1", meets), seen("untouchable", "live", "won:me:1")]).toEqual([yes, no]);
    expect([seen("unblockable", "live", "won:me:1", meets), seen("unblockable", "live", "stuffed:me", meets)]).toEqual([yes, no]);
    expect(seen("collapse", "live", "won:me:0")).toEqual(yes);
    expect([seen("stuffer", "run", "won:me:1"), seen("stuffer", "live", "won:me:1")]).toEqual([yes, no]);
    expect([seen("neverquits", "live", "stuffed:me"), seen("neverquits", "live", "stuffed:other")]).toEqual([yes, no]);
    expect(seen("noyards", "run", "-", (s) => (s.carrier = () => ({ side: "o", x: 4, y: 0, vx: 4 })))).toEqual(yes);
    expect(seen("fresh", "run", "-", (s) => ((s.carrier = () => ({ side: "o", x: 4, y: 9, vx: 0 })), (s.byId.get("me").vy = 8)))).toEqual(yes);
    expect(seen("droprob", "live", "-", (s) => (s.byId.get("me").pose = "cover"))).toEqual(yes);
    expect(seen("ninth", "live", "jumpgo:me")).toEqual(yes);
  });
  it("the linebacker's and the safety's: each at its own moment, and gone within a second", () => {
    const seen = (what: string, ev: string, set: (s: any, me: any) => void) => {
      const me = { id: "me", side: "d", role: "LB1", x: 3, y: 4, sx: 3, vx: 0, vy: 0, pose: "cover" }, wr = { ...me, id: "wr", side: "o", role: "WR1", y: 18 }, qb = { ...me, id: "qb", side: "o", role: "QB", y: -4 }, m = new TakeMarks(20, twin, undefined, () => ({ x: 1, y: 1.4, z: -6 })), s = sim(what), up = () => m.group.children.filter((x) => x.visible).length;
      Object.assign(s, { phase: "pre", t: 0, qb, takeMemo: {}, ents: [me, wr, qb], byId: new Map([["me", me], ["wr", wr], ["qb", qb]]), ball: { air: null, x: 3, y: 4 }, carrier: () => null });
      for (let i = 0; i < 20; i++) m.tick(s, him(i / 60), camera, 1 / 60);
      const was = up();
      set(s, me);
      m.said(s, ev);
      for (let i = 0; i < 6; i++) m.tick(s, him(0.4 + i / 60), camera, 1 / 60);
      const then = up();
      for (let i = 0; i < 70; i++) m.tick(s, him(0.5 + i / 60), camera, 1 / 60);
      return [was, then, up()];
    };
    const yes = [0, 1, 0], no = [0, 0, 0], live = (s: any, t: number) => ((s.phase = "live"), (s.t = t));
    expect([seen("greenlight", "-", (s, me) => (live(s, 0.2), (me.vy = -4))), seen("greenlight", "-", (s) => live(s, 0.2))]).toEqual([yes, no]);
    expect(seen("freerunner", "-", (s) => (live(s, 1), (s.takeMemo.slipped = 1)))).toEqual(yes);
    expect([seen("robber", "-", (s) => live(s, 1)), seen("robber", "-", (s, me) => (live(s, 1), (me.vx = 5)))]).toEqual([yes, no]);
    const run = (s: any, y: number) => ((s.phase = "run"), (s.t = 1), (s.carrier = () => ({ side: "o", x: 3, y, vx: 0 })));
    expect([seen("wall", "-", (s) => run(s, 1)), seen("wall", "-", (s) => run(s, 9))]).toEqual([yes, no]);
    const sack = (s: any) => (live(s, 2), Object.assign(s.byId.get("qb"), { x: 3, y: 3.5 }));
    expect([seen("jars", "fumble", sack), seen("jars", "fumble", (s) => live(s, 2))]).toEqual([yes, no]);
    expect(seen("nofly", "scares:me:wr", (s) => live(s, 2))).toEqual(yes);
    expect([seen("everywhere", "swat", (s) => (s.ball.air = { to: "wr", x1: 5, y1: 8 })), seen("everywhere", "swat", () => undefined)]).toEqual([yes, no]);
    expect(seen("lightsout", "lights:me", (s) => live(s, 2))).toEqual(yes);
    expect(seen("jars", "rattled:me", (s) => live(s, 2))).toEqual(yes);
  });
  it("the big ones are smaller on a screen held sideways, where the camera is close", () => {
    const size = (aspect: number) => {
      const m = new TakeMarks(20, twin), s = sim("angry"), eye = new THREE.PerspectiveCamera(50, aspect);
      for (let i = 0; i < 20; i++) m.tick(s, him(i / 60), eye, 1 / 60);
      m.said(s, "pancake:x", () => ({ x: 1, y: 1.4, z: -6 }));
      for (let i = 0; i < 10; i++) m.tick(s, him(0.4), eye, 1 / 60);
      return m.group.children.find((x) => x.visible)!.scale.x;
    };
    expect(size(2.1) / size(0.46)).toBeCloseTo(0.66, 2);
  });
  it("nobody else's word brings one, and another down starts empty", () => {
    expect(Math.max(...run("ankles", "hurdle").up, ...run("wreck", "frenzy").up)).toBe(0);
    const r = run("wreck", "pile:me", 0.5, 0.6);
    r.m.clear();
    expect(r.m.group.children.filter((x) => x.visible).length).toBe(0);
  });
  it("all of it first, then it goes", () => expect([left(0, 1), left(0.45, 1), left(0.9, 1) < 0.3, left(1, 1)]).toEqual([1, 1, true, 0]));
});
