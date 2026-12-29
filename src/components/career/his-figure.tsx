/** Your own player where he lives (the home screen, his page): with how his career is going on his face. */
import { useMemo } from "react";
import { type AfterGame, isAfterGame } from "./after-game";
import { Figure } from "./figure";
import { type Feeling, howHeFeels } from "./how-he-feels";
import type { TabProps } from "./player-tab";

const AFTER: Record<"up" | "down", Feeling> = { up: { rest: ["smile", 0.9], hello: ["smile", 1], tired: 0 }, down: { rest: ["sad", 0.75], hello: ["sad", 0.4], tired: 0.5 } };

export function HisFigure({ kit, save, colors, page = false, mood, className }: Pick<TabProps, "kit" | "save"> & { colors: { c: string; c2: string; word: string }; /** From the waist up, on his page. */ page?: boolean; /** Just off the floor: what the game did to him. */ mood?: "up" | "down" | AfterGame | undefined; className: string }) {
  const p = save.player;
  const feeling = useMemo(() => howHeFeels(kit.world.now(save.world, p).stage === "retired" ? [] : kit.world.season(save.world, p).schedule, p.wear), [kit, save.world, p]);
  return <Figure player={p} colors={colors} {...(page ? { shot: "body" as const } : {})} lives={page ? "page" : "home"} feeling={mood ? AFTER[mood === "up" || mood === "bigWin" || mood === "win" ? "up" : "down"] : feeling} after={mood && isAfterGame(mood) ? mood : null} className={className} />;
}
