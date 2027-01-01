import { it } from "vitest";
import { NIGHTS, markNight } from "./zz-grade";
it("ten", () => { for (const n of NIGHTS) console.log(["N", n[0], n[1], markNight(n, 0).grade, markNight(n, 2).grade, markNight(n, 2).play, markNight(n, 2).pts, markNight(n, 2).fga].join("|")); });
