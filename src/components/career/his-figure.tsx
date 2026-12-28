/** Your own player where he lives (the home screen, his page): with how his career is going on his face. */
import { useMemo } from "react";
import { Figure } from "./figure";
import { howHeFeels } from "./how-he-feels";
import type { TabProps } from "./player-tab";

export function HisFigure({ kit, save, colors, page = false, className }: Pick<TabProps, "kit" | "save"> & { colors: { c: string; c2: string; word: string }; /** From the waist up, on his page. */ page?: boolean; className: string }) {
  const p = save.player;
  const feeling = useMemo(() => howHeFeels(kit.world.now(save.world, p).stage === "retired" ? [] : kit.world.season(save.world, p).schedule, p.wear), [kit, save.world, p]);
  return <Figure player={p} colors={colors} {...(page ? { shot: "body" as const } : {})} lives={page ? "page" : "home"} feeling={feeling} className={className} />;
}
