# Live score speed: where each sport stands and your options

## Where things stand today
The app already pulls MLB, NHL and NBA from each league's own official live feed, with ESPN as backup. Open game screens refresh about every 3 seconds, and the scoreboard about every 4 seconds.

| Sport | Source now | Delay behind the TV | Can it get faster? |
|---|---|---|---|
| MLB | MLB's official feed | about 3–6 sec | Already near the limit. This is the same feed MLB's own app uses. |
| NHL | NHL's official feed | about 3–8 sec | Already near the limit. |
| NBA | NBA's official feed | about 4–10 sec | Mostly at the limit. Your check against Real will confirm it. |
| NFL | ESPN | about 15–30 sec | Yes, but only with a paid source. The NFL has no free official live feed. |
| College football | ESPN | about 15–30 sec | Yes, but only with a paid source. |
| College basketball | ESPN | about 15–30 sec | Yes, but only with a paid source. |
| Soccer | ESPN | about 15–40 sec | Somewhat. Free options are limited; paid sources are faster. |

Keep in mind that streaming TV usually runs 20–45 seconds behind the actual game. So "instant" means close to what fans see on the official league apps.

## Options to make it faster

### Option 1: Free tuning (no cost)
- Push score changes straight to open screens instead of waiting for the next 3–4 second refresh. This saves 1–3 seconds on every sport.
- Give the game you're watching its own quicker refresh. This works for NFL and college too, but those still can't beat ESPN's own delay.
- Gain: small. MLB, NHL and NBA get a bit snappier; NFL stays about the same.

### Option 2: Paid real-time source for NFL (and college if you want)
- **SportsDataIO**: the most affordable real-time tier, roughly $100–600/month per sport. Typically about 5–10 seconds behind live.
- **Sportradar**: the official NFL data partner, used by the big apps (Real likely uses it or something similar). It's the fastest at about 2–5 seconds, but it's enterprise pricing, often $1,000+/month, and requires a contract.
- **Genius Sports**: the official source for some leagues. Enterprise pricing only.
- **API-Sports / MySportsFeeds**: cheaper ($20–100/month), but their live updates are often no faster than ESPN, so they're not worth it for speed alone.
- Gain: NFL drops from about 20 seconds behind to about 5–10.

### Option 3: Paid soccer source
- API-Football (about $20–40/month) or Sportmonks for faster goal and card updates.
- Gain: moderate.

## Recommendation
1. Do Option 1 now (free).
2. Test SportsDataIO's free trial on NFL for one Sunday and measure the real difference before you pay for anything.
3. Skip Sportradar unless the app grows enough to justify a contract.

## Technical details
- The current setup lives in `fast-live.server.ts` and `live-situation.server.ts`: the official MLB, NHL and NBA feeds, with ESPN as backup.
- Option 1: realtime row updates applied directly to the cached scoreboard, plus a per-game priority pull that stays inside the one-quick-pass job rule.
- Option 2: a new adapter that matches games by ESPN ID or feed ID (never by name) and falls back to ESPN. The API key is stored as a private setting.
- The prices above are typical published ranges and need to be confirmed with each provider.
