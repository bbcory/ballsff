/**
 * A trade that can't be made, said plainly (the arcade look; Cory, Dec 29: "I don't know what an apron is"). The rules write their
 * own lines (trade.ts, also for friends leagues on the server); here only the hard ones are turned into what to do about it, with
 * the word that is explained behind the "?" (words.ts). A line that isn't one of these stays as it is.
 */
import type { WordKey } from "../words";

export interface Plain {
  t: string;
  w?: WordKey;
}
const $ = String.raw`(-?\$[\d.]+[MK]?)`;
const RULES: [RegExp, WordKey, (m: RegExpExecArray) => string][] = [
  [new RegExp(String.raw`^The money can't work\. Taking on ${$} would leave you over the second apron`), "nba.apron2", (m) => `Your payroll is too high to add ${m[1]}. You can only swap one player for one who earns the same or less.`],
  [new RegExp(String.raw`^The money can't work\. You'd be over the first apron, so you'd have to send out at least ${$}`), "nba.apron1", (m) => `Your payroll is too high for this: send at least ${m[1]} in salary. No three of your players fit.`],
  [new RegExp(String.raw`^The money can't work\. You'd need to send about ${$}`), "nba.match", (m) => `The salaries don't fit: send about ${m[1]}. No three of your players do it.`],
  [new RegExp(String.raw`^(.+) are locked under the (?:first|second) apron this season and this would put them ${$} over\.`), "nba.hardcap", (m) => `The ${m[1]} have a payroll limit this season, and this puts them ${m[2]} over it.`],
  [new RegExp(String.raw`^(.+) would be over the first apron \(${$}\), so they can't take back more salary than they send\. They send ${$} and take back ${$}: ${$} too much\.`), "nba.apron1", (m) => `The ${m[1]} can't take back more salary than they send. They send ${m[3]} and get ${m[4]}: ${m[5]} too much.`],
  [new RegExp(String.raw`^(.+) would be over the second apron \(${$}\), and teams there can't combine contracts to take back a bigger one\.`), "nba.apron2", (m) => `The ${m[1]} pay too much to add salaries together. They need one player who earns as much as the one they get.`],
  [new RegExp(String.raw`^(.+) are over the cap, so what they take back is tied to what they send: up to ${$} for ${$} going out\. They send ${$} and take back ${$}: ${$} too much\.`), "nba.match", (m) => `The ${m[1]} may take back up to ${m[2]} for the ${m[3]} they send. This is ${m[6]} too much.`],
  // (The same three as they stand by themselves, under each team's sums.)
  [new RegExp(String.raw`^(.+) would be over the first apron \(${$}\), so they can't take back more salary than they send\.$`), "nba.apron1", (m) => `The ${m[1]} can't take back more salary than they send.`],
  [new RegExp(String.raw`^(.+) are over the cap, so what they take back is tied to what they send: up to ${$} for ${$} going out\.$`), "nba.match", (m) => `The ${m[1]} may take back up to ${m[2]} for the ${m[3]} they send.`],
  [new RegExp(String.raw`^(.+) would be locked under the (?:first|second) apron for the rest of the season`), "nba.hardcap", (m) => `This gives the ${m[1]} a payroll limit for the rest of the season.`],
];
export function plainWhy(line: string): Plain {
  for (const [re, w, say] of RULES) {
    const m = re.exec(line);
    if (m) return { t: say(m), w };
  }
  return { t: line };
}
