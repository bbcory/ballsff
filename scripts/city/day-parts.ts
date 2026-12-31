/**
 * City · what a street needs to go through the town's day (town-day.ts): its sky, its ground's light, the light on its people and on the players in full, its glows and the light in
 * the air, the dark under everybody. Each is made once, with both hours in it, and told as the numbers move. `done` after everything is made; it lets go by itself with the street.
 */
import * as THREE from "three";
import { cones, dots, type Keep, type Lamp, type PeopleLight } from "@/components/park/courts/kit";
import { coralSky } from "./coral-sky";
import { DAY, FAR, NIGHT, skyOf, NIGHT_ROAD } from "./town-light";
import { daylight, peopleNow, shadeTint, skyNow, whenDark, type DayLook } from "./town-day";
import { drops, Umbrellas, weather, type Under, mist, dayOf, eveningOf } from "./rain";
// (No walker holds one yet: an umbrella with both arms hanging floats. Back when a hand goes up with it.)
const UMBRELLAS: boolean = false;

type Three = [number, number, number];
/** What falls and the umbrellas, in this street. */
/** What is in the air of a street: the drops and the fog, each only there while there is some. */
export function falling(group: THREE.Object3D, keep: Keep): (t: number) => void {
  const [d, veil] = [drops(keep, daylight.n), mist(keep, daylight.n)];
  group.add(d, veil);
  // (On a rainy evening the drops are drawn for the first pictures, under the loading cover and with nothing to show, so that the graphics chip
  // has them ready and the first drop holds nothing up.)
  let warm = eveningOf(dayOf(new Date())) === "rain" ? 3 : 0;
  const tick = (t: number) => {
    weather.t.value = t;
    d.visible = weather.fall.value > 0 || warm-- > 0;
    veil.visible = weather.fog.value > 0;
  };
  tick(0);
  return tick;
}
export function shower(group: THREE.Group, keep: Keep, max: number, who: () => readonly Under[]): (t: number) => void {
  const [sky, up] = [falling(group, keep), new Umbrellas(max, keep, daylight.n, daylight.tint)];
  if (UMBRELLAS) group.add(up.mesh);
  return (t) => {
    sky(t);
    if (UMBRELLAS) up.tick(t, who);
  };
}
export class Passing {
  private readonly tells: ((l: DayLook) => void)[] = [];
  /** Not drawn while no lamp is on. */
  private readonly late: THREE.Object3D[] = [];
  readonly n = daylight.n;
  constructor(private readonly keep: Keep, private readonly sun: Three, private readonly moon: Three) {}

  tell(f: (l: DayLook) => void): void {
    this.tells.push(f);
  }
  /** The sun by day, the lamp they stand by after dark. */
  people(l: Lamp): PeopleLight {
    const light = { key: new THREE.Vector4(), keyC: new THREE.Color(), shade: new THREE.Color(), rim: new THREE.Color(), haze: new THREE.Color() };
    peopleNow(daylight.look, this.sun, { at: l.at as Three, c: l.c }, light);
    this.tell((d) => peopleNow(d, this.sun, { at: l.at as Three, c: l.c }, light));
    return { ...light, reach: l.r * NIGHT.reach, thick: FAR.thick, fade: [1.5, 2.5], mid: [0, 0, FAR.clear] };
  }
  /** `sort`: whose clouds (sky-clouds.ts). */
  sky(t: { value: number }, sort = 0): THREE.Mesh {
    const look = skyOf(false, this.sun, this.moon), [disc, big] = [{ value: 0 }, { value: 0.99985 }];
    look.orb = [...look.orb];
    this.tell((l) => {
      skyNow(l, this.sun, this.moon, look);
      // (The sun is only looked at while it is low and red.)
      big.value = l.n < 0.5 ? 0.9993 : 0.99985;
      disc.value = (l.n < 0.5 ? 2.2 * l.glow * (1 - l.n * 2) : 2.2 * Math.max(0, (l.n - 0.55) / 0.45)) * Math.max(0, 1 - 1.4 * (l.gray ?? 0));
    });
    return coralSky(look, t, this.keep, disc, big, sort);
  }
  ground() {
    const amb = DAY.shade.clone().add(DAY.top), g = { n: daylight.n, sunC: DAY.groundC.clone(), dayAmb: amb.clone(), nightAmb: NIGHT_ROAD.clone(), moon: new THREE.Vector3(...this.moon).normalize(), moonC: NIGHT.moonC, hazeDay: DAY.haze.clone(), hazeNight: NIGHT.haze, ...FAR };
    // (The low sun lies on the road longest; its long shadows fade before it goes.)
    this.tell((l) => {
      const tint = new THREE.Color(...l.tint);
      g.sunC.copy(DAY.groundC).multiply(tint).multiplyScalar((0.25 + 0.75 * l.sun ** 0.5) * (1 + 0.22 * l.glow) * (1 - 0.85 * (l.gray ?? 0)));
      g.dayAmb.copy(amb).multiply(new THREE.Color(...shadeTint(l))).multiplyScalar(1 + 0.35 * (l.gray ?? 0));
      g.hazeDay.copy(DAY.haze).multiply(tint);
    });
    return g;
  }
  /** Points of light that come on one after the other. */
  glows(list: Parameters<typeof dots>[0], t: { value: number }): THREE.Object3D {
    const o = whenDark(dots(list, this.keep, t));
    this.late.push(o);
    return o;
  }
  /** Light in the air, as strong as there are lamps on. */
  air(list: Parameters<typeof cones>[0], t: { value: number }): THREE.Object3D {
    const c = cones(list, this.keep, t, 0.2), k = (c.material as THREE.ShaderMaterial).uniforms["k"]!;
    this.tell((l) => void (k.value = 0.2 * l.lamps));
    this.late.push(c);
    return c;
  }
  under(dark: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>): void {
    this.tell((l) => void (dark.material.opacity = 0.42 + 0.18 * l.n));
  }
  /** A plain color that goes with the hour. */
  color(c: THREE.Color, day: THREE.ColorRepresentation, night: THREE.ColorRepresentation): void {
    const [a, b] = [new THREE.Color(day), new THREE.Color(night)];
    this.tell((l) => void c.copy(a).multiply(new THREE.Color(...l.tint)).lerp(b, l.n));
  }
  /** Light for the full players: the low sun and the sky, then the nearest lamp and the night. (The sun moves over to the lamp while neither shines.) */
  lights(lamp: Three): [THREE.DirectionalLight, THREE.HemisphereLight, THREE.DirectionalLight] {
    const key = new THREE.DirectionalLight("#ffe2b4", DAY.key), fill = new THREE.HemisphereLight("#cfe0ff", "#b08a6a", 1.25), back = new THREE.DirectionalLight("#ffd6a0", 0.8);
    key.userData["key"] = true;
    back.position.set(8, 6, 12);
    const [sunC, lampC, skyD, skyN, lowD, lowN, backD, backN] = ["#ffe2b4", "#ffc58a", "#cfe0ff", "#5f7fc0", "#b08a6a", "#3a2a30", "#ffd6a0", "#7fa0e0"].map((c) => new THREE.Color(c)) as [THREE.Color, THREE.Color, THREE.Color, THREE.Color, THREE.Color, THREE.Color, THREE.Color, THREE.Color];
    this.tell((l) => {
      const up = l.n < 0.5, tint = new THREE.Color(...l.tint);
      if (up) key.position.set(this.sun[0] * 40, this.sun[1] * 40, this.sun[2] * 40), key.color.copy(sunC).multiply(tint);
      else key.position.set(...lamp), key.color.copy(lampC);
      key.intensity = up ? DAY.key * Math.min(1, (0.5 - l.n) / 0.35) : 2.4 * Math.min(1, (l.n - 0.5) / 0.4);
      fill.color.copy(skyD).multiply(new THREE.Color(...shadeTint(l))).lerp(skyN, l.n);
      fill.groundColor.copy(lowD).multiply(tint).lerp(lowN, l.n);
      fill.intensity = 1.25 - 0.5 * l.n;
      back.color.copy(backD).multiply(tint).lerp(backN, l.n);
      back.intensity = 0.8 + 0.1 * l.n;
    });
    return [key, fill, back];
  }
  /** The shower: what falls, and an umbrella for whoever walks. `tick` once a picture. */
  rain(group: THREE.Group, max: number, who: () => readonly Under[]): (t: number) => void {
    return shower(group, this.keep, max, who);
  }
  done(): void {
    this.tell((l) => {
      for (const o of this.late) o.visible = l.lamps > 0.002;
    });
    const all = (l: DayLook) => this.tells.forEach((f) => f(l));
    daylight.told.add(all);
    this.keep({ dispose: () => void daylight.told.delete(all) });
    all(daylight.look);
  }
}
