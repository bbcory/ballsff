/**
 * Rebuild's hard words, per league (Cory, Dec 29: explained, but only for who wants it). Each one says what it is and what can be
 * done, in a line each; the page hands in the line about his own team, with its number. Every line says what THIS game's rules do
 * (lib/rebuild's rule files), not what the real league does.
 */
export interface Word {
  /** The word itself, as the sheet's title. */
  t: string;
  what: string;
  can: string;
}

const w = (t: string, what: string, can: string): Word => ({ t, what, can });

export const WORDS = {
  // ── basketball (nba/cba.ts, nba/office.ts) ──
  "nba.cap": w("Salary cap", "A line for your total pay. You may go over it, mostly to keep your own players.", "Under it, sign anyone into the room you have. Over it, use exceptions or minimum deals."),
  "nba.floor": w("Salary floor", "The least a team may pay: 90% of the cap, by opening night.", "Add salary. A team still short pays the gap to the league."),
  "nba.tax": w("Luxury tax", "Over this line every dollar costs extra, more the further over. Three years in four raises the rates.", "Trade salary away to shrink the bill, or let your owner pay it."),
  "nba.apron1": w("First apron", "A line above the tax. Over it, a trade can't bring back more salary than you send out.", "Get under it to trade freely and use the full mid-level."),
  "nba.apron2": w("Second apron", "The highest line. Over it: no mid-level, no combining salaries in trades, and a far-off first-round pick is frozen.", "Trade or let go of salary to get back under it."),
  "nba.hardcap": w("Locked under an apron", "Some moves mean you may not cross an apron again this season, however you try.", "Stay under that line. It resets next season."),
  "nba.exception": w("Exceptions", "Set amounts that let a team over the cap still sign somebody.", "Pick one when you make an offer. Each has its own most money and years."),
  "nba.mle": w("Mid-level exception", "The main way to add a free agent when you're over the cap. Full: up to four years.", "Use it on one or more players until the money runs out. Using the full one locks you under the first apron."),
  "nba.taxmle": w("Taxpayer mid-level", "A smaller mid-level, two years at most, for teams near or over the tax.", "Using it locks you under the second apron this season."),
  "nba.roommle": w("Room mid-level", "A mid-level for a team that used its cap room first. Three years at most.", "Sign one more player after your room is gone."),
  "nba.bae": w("Bi-annual exception", "A small exception a team can use every other season, two years at most.", "Using it locks you under the first apron this season."),
  "nba.bird": w("Bird rights", "Your right to go over the cap to keep your own player. It grows with his years on your team.", "Three years: up to his maximum. Two: up to 175% of his pay or the average pay. One: a 20% raise."),
  "nba.room": w("Cap room", "What is left under the cap.", "Spend it on any free agent, or take back more salary than you send in a trade."),
  "nba.dead": w("Dead money", "Pay you still owe a player you let go. It counts against the cap.", "Wait it out. Stretching it makes each year smaller and lasts longer."),
  "nba.stretch": w("Stretch", "Spread what you still owe a released player over twice the years left, plus one.", "Smaller cost each year, for more years."),
  "nba.twoway": w("Two-way deal", "An extra slot for a young player who splits time with your G League team: 50 NBA games at most.", "It costs no cap. To play him in the playoffs, give him a standard deal."),
  "nba.option": w("Options", "One more year that only one side decides: team option is yours, player option is his.", "Pick up a team option to keep him, or decline it and he's free."),
  "nba.qo": w("Qualifying offer", "A one-year offer that makes him a restricted free agent.", "Make it to keep the right to match any offer he gets."),
  "nba.rfa": w("Restricted free agent", "He can talk to other teams, but you may match what he signs.", "Match the offer and keep him, or let him go."),
  "nba.sheet": w("Offer sheet", "Another team's contract that your restricted free agent has signed.", "Match it and he stays on those terms. Don't, and he leaves."),
  "nba.extension": w("Extension", "Years added to a contract before it ends.", "Offer one when a deal is in its last two seasons. Then nobody else can bid."),
  "nba.rookie": w("Rookie contract", "A first-round pick signs for a set amount: two sure years, then two team options.", "After year four, make the qualifying offer to keep the right to match."),
  "nba.match": w("Matching salaries", "Over the cap, what you take back in a trade is limited by what you send out.", "Add one of your players to the trade so the money fits."),
  "nba.stepien": w("First-round picks rule", "You may not be without a first-round pick two drafts in a row.", "Trade a different year's pick, or a second-rounder."),
  "nba.ntc": w("No-trade clause", "He can't be traded unless he agrees.", "He'll agree for some teams, above all contenders."),
  "nba.max": w("Maximum salary", "The most one player can be paid: 25%, 30% or 35% of the cap, by his years in the league.", "Only his own team can offer some of the biggest ones."),

  // ── football (contracts.ts, office.ts, market.ts) ──
  "nfl.cap": w("Salary cap", "The most your whole team can cost this season. You may not go over it.", "Cut, restructure or trade players to make space."),
  "nfl.caphit": w("Cap hit", "What a player counts against the cap this season: salary plus this year's share of his bonus.", "Restructure to lower it now, or release him."),
  "nfl.dead": w("Dead money", "Money that still counts after a player is gone: bonus not yet counted and guaranteed pay.", "Check it before you cut. A June 1 release pushes part to next year."),
  "nfl.guaranteed": w("Guaranteed money", "Pay he gets even if you cut him.", "Less guaranteed makes him easier to cut, and harder to sign."),
  "nfl.restructure": w("Restructure", "Turns this year's salary into bonus that counts over later years.", "More space now, more cost later, more dead money if you cut him."),
  "nfl.june1": w("June 1 release", "A way to cut that leaves only this year's share now and the rest next year.", "You get two a year."),
  "nfl.tag": w("Franchise tag", "One year, fully guaranteed, and he can't leave.", "One franchise or transition tag a year, for a player whose deal is up."),
  "nfl.transition": w("Transition tag", "One year. Other teams may offer him a deal and you may match it.", "It shares your one tag a year."),
  "nfl.tender": w("Tender", "A one-year offer that keeps a young player whose deal is up.", "Third-year players: match any offer, or take a 2nd-round pick. Younger: he can't talk to others."),
  "nfl.fifth": w("Fifth-year option", "One more year on a first-round pick's rookie deal, at a set price.", "Pick it up before his last year, or let him walk after it."),
  "nfl.sheet": w("Offer sheet", "Another team's contract that your tendered player has signed.", "Match it to keep him, or let him go."),
  "nfl.waivers": w("Waivers", "A released player other teams may claim before he's free. Worst record picks first.", "Put in a claim if you want him and have the space."),
  "nfl.ps": w("Practice squad", "Up to 17 extra players who practice but don't play. No more than 6 with 3+ seasons.", "Call one up when somebody gets hurt."),
  "nfl.ir": w("Injured reserve", "A list for long injuries that frees a roster spot. He sits 4 games at least.", "Activate him later. A team can bring back 8 a season."),
  "nfl.holdout": w("Holdout", "A player who won't play until he has a new deal.", "Pay him, promise him an extension and keep it, or wait."),

  // ── baseball (mlb/rules.ts, roster.ts, offseason.ts) ──
  "mlb.forty": w("40-man roster", "The 40 players protected as yours. Only they can be called to the big leagues.", "To add one when it's full, take another off."),
  "mlb.options": w("Option years", "Seasons in which you may send a player down without losing him. Three of them, five trips a season.", "Send him down while he has one. After that, he must clear waivers."),
  "mlb.dfa": w("Designated for assignment", "He's off the 40-man. You have 7 days to trade him.", "Otherwise he goes on waivers, or is released."),
  "mlb.waivers": w("Waivers", "Other clubs may claim him. Worst record claims first.", "If nobody does, you can send him to the minors."),
  "mlb.service": w("Service time", "Days in the big leagues. 172 days make a year.", "Three years: arbitration. Six: free agency."),
  "mlb.arb": w("Arbitration", "A raise each winter for a player with 3 to 6 years, set by what his play has earned.", "Offer him a contract or he becomes a free agent. An extension ends it."),
  "mlb.super2": w("Super Two", "A player just short of 3 years who gets arbitration early, from having the most days.", "Treat him like any arbitration player."),
  "mlb.tender": w("Tender", "Offering an arbitration player a contract for next season.", "Not tendering him makes him a free agent and costs nothing."),
  "mlb.qo": w("Qualifying offer", "A one-year offer at the average of the top 125 salaries.", "If he says no and leaves, you get a draft pick and his new club loses one."),
  "mlb.option": w("Club and player options", "One more year that one side decides: a club option is yours, a player option is his.", "Pick yours up to keep him, or pay the buyout and let him go."),
  "mlb.rule5": w("Rule 5 draft", "Other clubs may take your older minor leaguers who aren't on the 40-man.", "Protect the ones you want. A player you take must stay on your active roster all season."),
  "mlb.tax": w("Luxury tax", "No salary cap. A bill on payroll over the line, bigger every year in a row you stay over.", "Get under the line for one season to start the rates again."),
  "mlb.ntc": w("No-trade clause", "He can't be traded unless he agrees. Ten years in, five with you, gives him that right too.", "Ask him, or keep him."),
  "mlb.il": w("Injured list", "Time off the roster for an injury: at least 10 days for hitters, 15 for pitchers, 60 for long ones.", "The 60-day list also frees a 40-man spot."),

  // ── hockey (nhl/rules.ts RULE_TEXT) ──
  "nhl.cap": w("Salary cap", "A hard line: your roster, injured players and dead money fit under it every day.", "Send down, trade or buy out to make room."),
  "nhl.floor": w("Salary floor", "The least a team may spend.", "Sign or trade for salary."),
  "nhl.waivers": w("Waivers", "Sent down, he goes here first: the other teams get a day to claim him, worst record first.", "Young players are exempt. Otherwise, risk it or keep him up."),
  "nhl.ir": w("Injured reserve", "A list for players out a week or more. It opens a roster spot.", "His cap hit still counts."),
  "nhl.ltir": w("Long-term injured reserve", "For players out 24 days or more. You may go over the cap by his cap hit.", "Use the room, but fit under again when he's back."),
  "nhl.retain": w("Kept pay", "You keep paying part of a traded player, up to half.", "It makes him easier to trade. Three such deals at most."),
  "nhl.buyout": w("Buyout", "Ends a contract: you pay two-thirds of what's left (a third under age 26) over twice the years.", "Offseason only."),
  "nhl.elc": w("Entry-level deal", "A young player's first contract, with capped pay: one to three years by age.", "Nothing to do but sign him."),
  "nhl.rfa": w("Restricted free agent", "You keep his rights with a qualifying offer.", "Another team's offer sheet: match it, or take draft picks."),
  "nhl.ufa": w("Unrestricted free agent", "He can sign anywhere: from age 27 or after 7 NHL seasons.", "Offer the best deal."),
  "nhl.qo": w("Qualifying offer", "The one-year offer that keeps your right to a restricted free agent.", "Make it before July 1."),
  "nhl.sheet": w("Offer sheet", "Another team's contract for a restricted free agent. It costs them draft picks.", "Match it to keep him, or take the picks."),
  "nhl.arb": w("Arbitration", "A neutral party sets a one or two year deal.", "Take it, or walk away from a big one and he's a free agent."),
  "nhl.nmc": w("No-move and no-trade", "No-move: not traded, waived or sent down unless he agrees. No-trade: not traded.", "Ask him. Some only refuse a list of teams."),
  // ── words on a player's page (traits.ts, nba/dev.ts, nba/extras.ts) ──
  "nfl.trait": w("Development trait", "How fast he grows: Standard, Riser, Blue-Chip or Cornerstone.", "Play him. The read firms up as he gets starts for you."),
  "nfl.cornerstone": w("Cornerstone", "The top trait: fastest growth, two more years at his peak, a signature ability and then Spotlight.", "Start him and keep him. Very few players have it."),
  "nba.trait": w("Development trait", "How fast he improves: Standard, Riser, Blue-Chip or Cornerstone.", "Play him. The read firms up as he plays for you."),
  "nba.cornerstone": w("Cornerstone", "The top trait: the fastest growth, the highest peak and the longest prime.", "Build around him. Very few players have it."),
  "nba.buyoutmkt": w("Buyout market", "After the trade deadline, some teams let veterans go early. Any team may then sign them.", "Sign one before the playoff eligibility deadline if you have a spot."),
  "nba.protect": w("Keeping a high pick", "If your pick lands in the top spots you chose, you keep it and they get your second-rounder instead.", "Tap the button to choose: top 4, 10 or 14, or none."),
} as const satisfies Record<string, Word>;

export type WordKey = keyof typeof WORDS;

/** The switch in Settings, kept on this phone. On until he turns it off. */
const KEY = "bb-hard-words";
const CHANGED = "bb-hard-words-changed";
export function hardWordsOn(): boolean {
  try {
    return localStorage.getItem(KEY) !== "0";
  } catch {
    return true;
  }
}
export function setHardWords(on: boolean) {
  try {
    localStorage.setItem(KEY, on ? "1" : "0");
  } catch {
    // Kept for this visit only.
  }
  window.dispatchEvent(new Event(CHANGED));
}
export function watchHardWords(tell: () => void): () => void {
  window.addEventListener(CHANGED, tell);
  return () => window.removeEventListener(CHANGED, tell);
}
