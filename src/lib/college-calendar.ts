export interface CollegeCalendarEvent {
  id?: string;
  date?: string;
  season?: { year?: number; type?: number };
  week?: { number?: number };
  status?: { type?: { state?: string; name?: string } };
  competitions?: { date?: string; status?: { type?: { state?: string; name?: string } }; competitors?: { homeAway?: string; team?: { id?: string } }[] }[];
}

/** Feed week IDs are authoritative, including Week Zero; callers supply verified FBS IDs. */
export function collegeCalendarRows(events: CollegeCalendarEvent[], verifiedSchools: ReadonlySet<string>, expectedSeason: number, requestedSeasonType?: number) {
  return events.flatMap((event) => {
    const side = event.competitions?.[0];
    const home = side?.competitors?.find((c) => c.homeAway === "home")?.team?.id;
    const away = side?.competitors?.find((c) => c.homeAway === "away")?.team?.id;
    const week = event.week?.number;
    const year = event.season?.year;
    const date = side?.date ?? event.date;
    // Feed season type: 2 = regular (week 15+ = conference championships), 3 = bowls/playoff (stored as week 16).
    const seasonType = event.season?.type ?? requestedSeasonType;
    if (!event.id || !home || !away || !verifiedSchools.has(home) || !verifiedSchools.has(away) || year !== expectedSeason || (seasonType !== 2 && seasonType !== 3) || typeof week !== "number" || !Number.isInteger(week) || week < 0 || !date || !Number.isFinite(Date.parse(date))) return [];
    const type = event.status?.type ?? side?.status?.type;
    const state = /POSTPONED/.test(type?.name ?? "") ? "postponed" : /CANCELED/.test(type?.name ?? "") ? "canceled" : type?.state;
    if (!state || !["pre", "in", "post", "postponed", "canceled"].includes(state)) return [];
    const periodKind = seasonType === 3 ? "bowl" : week >= 15 ? "championship" : "regular";
    return [{ sport: "ncaaf", game_id: event.id, season: year, week: seasonType === 3 ? 16 : week, period_kind: periodKind, home_school_id: home, away_school_id: away, kickoff: new Date(date).toISOString(), state }];
  });
}