# Outside data sources — terms review checklist

Written November 4, 2026 as part of the audit fixes (finding L3). This is a list of things to check, not legal advice. The app works today. The risk is that a provider cuts access or objects once the app earns money.

| Provider | What the app uses it for | Where in code | Risk | What to check / do |
|---|---|---|---|---|
| ESPN (site.api / fantasy APIs) | Live scores, play-by-play, box scores, news, team rosters, ESPN league history import | `espn-http.server.ts`, `sports-scores.server.ts`, `news.server.ts`, `espn*.server.ts` | Highest. These endpoints are undocumented and unofficial. Some requests send a browser-like user agent. ESPN can block them without warning. | Plan for a licensed scores feed (e.g. Sportradar, SportsDataIO, Stats Perform) before monetizing. Keep the "data delayed" labels working so an outage is visible. |
| ESPN login cookies (SWID / espn_s2) | Importing a private ESPN league's history | `league_espn_credentials` table, `espn-history.server.ts` | Storing another service's login cookies. The privacy policy now says so. | Keep them in the locked table only. Consider deleting them right after a successful import. |
| Sleeper | NFL player list, projections, weekly stats | `sleeper.server.ts` | Public API with fair-use limits. No commercial license is stated. | Read Sleeper's API terms. Keep request volume low (it already caches). |
| PFF (api.pff.com) | Advanced player grades in the Lab | `pff.server.ts` | PFF data is licensed. Showing it on public Lab pages may break their terms. | Confirm your PFF subscription allows display in an app. If not, limit it to admin-only views. |
| The Odds API | Spreads / totals shown on game cards | `odds.server.ts` | Paid tiers have commercial terms. Also watch the no-betting-language rule. | Check your plan's terms. Keep the display free of betting language. |
| Open-Meteo | Game-day weather | `weather.server.ts`, `lab-intel.server.ts`, `event-sports.server.ts` | The free tier is for non-commercial use only. | Switch to their paid commercial plan (or another provider) before the app earns money. |
| GIPHY | GIF search in chat | `gif.functions.ts` | Their terms require "Powered by GIPHY" attribution. | Confirm the GIF picker shows the attribution. |
| Google News RSS | Headline links | `news.server.ts` | Not an official API; meant for personal readers. | Link only (no full article text), or move to a licensed news feed. |
| Bluesky public API | Reporter posts in news | `bluesky-news.server.ts` | Open public API. Low risk. | Keep links back to the original posts. |

Also outstanding (Cory's decisions, not code):
- Predict stays hidden (simulated-gambling App Store rating). The server now honors the switch too.
- Google Play listing: Cory is handling it; update `src/lib/app-links.ts` when it's live.
