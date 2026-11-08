# BB Sports

BB Sports (bbsports.app / ballsff.com) is a sports app for web, iPhone and Android (the phone apps are the website wrapped by Median.co). It has:

- **Live scores**: scoreboards, box scores, play-by-play, win probability and BB Score across NFL, college football, NBA, college basketball, MLB, NHL, soccer, UFC, F1, NASCAR, golf and tennis.
- **Fantasy leagues**: redraft, dynasty, keeper, Knockout and daily formats, with draft rooms, waivers/FAAB, 2–4 team trades, custom scoring, ESPN history import, power rankings and league lore.
- **The Lab**: prediction engine, Start/Sit, streaming tools, graphs and a trade calculator.
- **Home (start screen)**: every league as a live race with win chances, one smart card for what needs you (lineup problem, trade, recap, waivers, new card set), an ask bar for Big Baller and a launcher for every section.
- **Ask the Big Baller**: an AI fantasy helper (Anthropic's Claude) that answers from your own roster, scoring and matchup.
- **Player Cards**: NFL and NBA cards that level up from real games, daily free packs with shown odds, Moments, sets that rotate every two weeks.
- **BB Points**: earned free (leagues, live games, daily challenges, Live Picks, Stubs), 30 levels, spent on packs, cards and profile items. No cash value.
- **Status, Stubs, My Day / My Week, Live Picks** and league chat.
- **Creator Center**: private ranking boards, graphics and a content calendar with X auto-posting after admin approval.

The original brief this project started from is in [`docs/original-brief.md`](docs/original-brief.md).

## How it runs

- Built and published with [Lovable](https://lovable.dev/projects/a623f38c-023a-4cbc-ac69-a0069916a8a5). Pressing **Publish** in Lovable deploys it.
- Server code runs on Cloudflare Workers. The database, sign-in and storage are Supabase through Lovable Cloud.
- Database changes live in `drizzle/migrations/` and are applied by Lovable on publish. (`supabase/migrations/` holds a few early migrations and is no longer added to.)
- Scheduled jobs are endpoints under `src/routes/api/public/hooks/`, called by `pg_cron` with a private job token.

Rules for working on the code are in [`CLAUDE.md`](CLAUDE.md) and the `AGENTS.md` files.

## Development

Uses [Bun](https://bun.sh).

```sh
bun install
bun run dev        # local dev server
bun run test       # tests (Vitest)
bun run typecheck  # type check (tsgo)
```

Tests and the type check also run on GitHub for every push (`.github/workflows/ci.yml`). Don't publish when they fail.
