/** Every pack of the catalogue, in the order they are fetched (docs/arcade-packs.md). The files beside this one are written by scripts/athlete/pack.py. */
import nba_handle from "./nba-handle";
import nba_dribble from "./nba-dribble";
import nba_runs from "./nba-runs";
import nba_jumpers from "./nba-jumpers";
import nba_layups from "./nba-layups";
import nba_dunks from "./nba-dunks";
import nba_passes from "./nba-passes";
import nba_defense from "./nba-defense";
import nba_offball from "./nba-offball";
import nba_chase from "./nba-chase";
import nba_reads from "./nba-reads";
import nba_falls from "./nba-falls";
import nba_lobs from "./nba-lobs";
import nba_stars from "./nba-stars";
import nba_cheer from "./nba-cheer";
import nba_pregame from "./nba-pregame";
import nba_street from "./nba-street";
import nfl_stances from "./nfl-stances";
import nfl_quarterback from "./nfl-quarterback";
import nfl_runs from "./nfl-runs";
import nfl_jukes from "./nfl-jukes";
import nfl_jukes2 from "./nfl-jukes2";
import nfl_line from "./nfl-line";
import nfl_tackles from "./nfl-tackles";
import nfl_two from "./nfl-two";
import nfl_knockouts from "./nfl-knockouts";
import nfl_after from "./nfl-after";
import nfl_big from "./nfl-big";
import nfl_bump from "./nfl-bump";
import nfl_contact from "./nfl-contact";
import nfl_defend from "./nfl-defend";
import nfl_fpark from "./nfl-fpark";
import nfl_stars from "./nfl-stars";
import nfl_kicks from "./nfl-kicks";
import nfl_routes from "./nfl-routes";
import nfl_catches from "./nfl-catches";
import nfl_coverage from "./nfl-coverage";
import nfl_cheer from "./nfl-cheer";
import nfl_pregame from "./nfl-pregame";
import nfl_park from "./nfl-park";
import nfl_duel from "./nfl-duel";
import nfl_air from "./nfl-air";
import nfl_land from "./nfl-land";
import nfl_dive from "./nfl-dive";

export interface Pack {
  file: string;
  bytes: number;
  like: Readonly<Record<string, string>>;
}
export const PACKS = {
  "nba-handle": nba_handle as Pack,
  "nba-dribble": nba_dribble as Pack,
  "nba-runs": nba_runs as Pack,
  "nba-jumpers": nba_jumpers as Pack,
  "nba-layups": nba_layups as Pack,
  "nba-dunks": nba_dunks as Pack,
  "nba-passes": nba_passes as Pack,
  "nba-defense": nba_defense as Pack,
  "nba-offball": nba_offball as Pack,
  "nba-chase": nba_chase as Pack,
  "nba-reads": nba_reads as Pack,
  "nba-falls": nba_falls as Pack,
  "nba-lobs": nba_lobs as Pack,
  "nba-stars": nba_stars as Pack,
  "nba-cheer": nba_cheer as Pack,
  "nba-pregame": nba_pregame as Pack,
  "nba-street": nba_street as Pack,
  "nfl-stances": nfl_stances as Pack,
  "nfl-quarterback": nfl_quarterback as Pack,
  "nfl-runs": nfl_runs as Pack,
  "nfl-jukes": nfl_jukes as Pack,
  "nfl-jukes2": nfl_jukes2 as Pack,
  "nfl-line": nfl_line as Pack,
  "nfl-tackles": nfl_tackles as Pack,
  "nfl-two": nfl_two as Pack,
  "nfl-knockouts": nfl_knockouts as Pack,
  "nfl-after": nfl_after as Pack,
  "nfl-big": nfl_big as Pack,
  "nfl-bump": nfl_bump as Pack,
  "nfl-contact": nfl_contact as Pack,
  "nfl-defend": nfl_defend as Pack,
  "nfl-fpark": nfl_fpark as Pack,
  "nfl-stars": nfl_stars as Pack,
  "nfl-kicks": nfl_kicks as Pack,
  "nfl-routes": nfl_routes as Pack,
  "nfl-catches": nfl_catches as Pack,
  "nfl-coverage": nfl_coverage as Pack,
  "nfl-cheer": nfl_cheer as Pack,
  "nfl-pregame": nfl_pregame as Pack,
  "nfl-park": nfl_park as Pack,
  "nfl-duel": nfl_duel as Pack,
  "nfl-air": nfl_air as Pack,
  "nfl-land": nfl_land as Pack,
  "nfl-dive": nfl_dive as Pack,
};
export type PackId = keyof typeof PACKS;
