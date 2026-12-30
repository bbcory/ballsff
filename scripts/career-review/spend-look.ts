/** What "Spend them for me" buys: every ready-made pie at each football position, his body ratings beside what is usual there.   bun scripts/career-review/spend-look.ts [QB,WR...] */
import { SPEND } from "@/lib/career/fair";
import { blankBuild } from "@/lib/career/math";
import { openOverall, openRest, scratch, usual } from "@/lib/career/open";
import { pieOf } from "@/lib/career/pie";
import { tables } from "@/lib/career/nfl/engine/tables";
/* eslint-disable @typescript-eslint/no-explicit-any */
const T = tables() as any;
for (const pos of (process.argv[2] ?? "QB,RB,WR,TE,EDGE,LB,CB,S").split(",")) {
  const t = T[pos], u = usual(t), legs = t.pies.body.flatMap((s: any) => s.attrs) as string[];
  console.log(`== ${pos}: usual ${legs.map((k) => `${k} ${u[k]!.toFixed(0)}`).join(" ")}`);
  for (const skill of t.pies.sets.skill) {
    const pie = pieOf(t, skill, t.pies.sets.body[0]), b = scratch(t, blankBuild(t).body, pie);
    const line = [false, true].map((on) => {
      SPEND.honest = on;
      const x = openRest(t, b), own = t.pies.skill.map((s: any) => `${s.k} ${(s.attrs.reduce((n: number, k: string) => n + x.ceil[k]!, 0) / s.attrs.length).toFixed(0)}`);
      return `${on ? "NEW" : "now"} ${openOverall(t, x.ceil)} | ${own.join(" ")} | ${legs.map((k) => `${k} ${x.ceil[k]}`).join(" ")}`;
    });
    console.log(` ${skill.join("/")}  ${line[0]}\n ${" ".repeat(skill.join("/").length)}  ${line[1]}`);
  }
}
