/**
 * Rebuild NBA — plugs the season's extra daily steps into the calendar (events.ts keeps a list
 * so the modules don't have to import each other in a circle). Import this once before
 * simming: the save hook and the tests do.
 */
import { addDailyStep } from "./events";
import { dailyTrades } from "./trade";
import { dailyPeople } from "./people";
import { dailyScouting } from "./draft";
import { dailyLeague } from "./extras";
import { dailyStory } from "./story";

addDailyStep(dailyTrades);
addDailyStep(dailyPeople);
addDailyStep(dailyScouting);
addDailyStep(dailyLeague);
addDailyStep(dailyStory);

export const NBA_WIRED = true;
