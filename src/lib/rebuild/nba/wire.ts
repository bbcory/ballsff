/**
 * Rebuild NBA — plugs the season's extra daily steps into the calendar (events.ts keeps a list
 * so the modules don't have to import each other in a circle). Import this once before
 * simming: the save hook and the tests do.
 */
import { addDailyStep, addSeatStep } from "./events";
import { dailyTrades, seatTrades } from "./trade";
import { dailyPeople, seatPeople } from "./people";
import { dailyScouting, seatScouting } from "./draft";
import { dailyLeague } from "./extras";
import { dailyStory } from "./story";

addDailyStep(dailyTrades);
addDailyStep(dailyPeople);
addDailyStep(seatPeople);
addDailyStep(dailyScouting);
addDailyStep(dailyLeague);
addDailyStep(dailyStory);
addSeatStep(seatPeople);
addSeatStep(seatTrades);
addSeatStep(seatScouting);

export const NBA_WIRED = true;
