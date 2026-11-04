# BB sports

Build a private fantasy football league companion web app for a closed group of friends. This is not a full fantasy platform with live scoring or waivers. It is a clean, modern companion site that sits alongside our main league platform (Sleeper/ESPN/Yahoo). The main goals are visibility, organization, and making draft pick trading actually usable.

Core Purpose

A private dashboard for our league that shows:

•  Current rosters

•  Exact draft pick ownership (current + future years)

•  Weekly power rankings

•  League history

•  Simple trade tools

•  Player rankings (that I can manually update)

Only league members should be able to access it.

Access & Roles

•  Simple private access (password or invite-only links is fine for now)

•  Two roles:

	•  Commissioner: Can edit power rankings, league history, player rankings, and manage trades/rosters/picks

	•  Member: Can view everything and propose trades

•  Dark mode by default. Clean, modern, sports-app aesthetic. Not childish or overly flashy. Prefer sharp cards, good spacing, readable typography, and subtle accents (deep navy/black backgrounds with clean white/gray text and maybe one accent color).

Main Sections / Pages

1. Dashboard / Home

•  Quick overview of the current week’s power rankings

•  Recent trades or important updates

•  Shortcut cards to Rosters, Draft Picks, and Power Rankings

2. Rosters

•  List of all teams

•  Click into any team to see their full current roster

•  Easy for the commissioner to update/edit rosters when trades happen

3. Draft Picks (very important)

•  Clear view of every owned draft pick for the current year and future years

•  Show both original owner and current owner of each pick

•  Ability to filter by year or by team

•  When a trade involving picks is logged, the ownership should update automatically

•  This section needs to make it extremely obvious who owns whose picks so people can trade future picks without confusion

4. Power Rankings

•  Weekly power rankings that the commissioner can edit

•  Ability to create a new week’s rankings

•  Show previous weeks so people can see movement

•  Simple and clean ranking list (1–12 or however many teams) with optional short notes/comments from the commissioner

5. League History

•  Section where I can manually add historical info (past champions, notable moments, all-time records, funny stories, etc.)

•  Should feel like a living archive rather than a boring list

•  Support for text + simple formatting

6. Trade Center

•  Simple trade machine / trade log

•  Ability to propose a trade (players + draft picks)

•  View pending and completed trades

•  When a trade is approved/accepted by the commissioner, it should update the affected rosters and draft pick ownership

7. Player Rankings

•  A place where I can paste/upload or manually enter player rankings from external sources

•  Should be filterable or searchable

•  Not the main focus, but useful to have

Important Data Behavior

•  Draft pick ownership must be reliable and clear (this is one of the main reasons for the app)

•  Trades should properly move both players and picks

•  Power rankings should be easy for me to update every week without friction

•  Everything should feel fast and simple on both desktop and mobile

Design Preferences

•  Dark mode default

•  Clean, modern, slightly premium sports feel

•  Good hierarchy and spacing

•  Avoid clutter

•  Mobile-friendly (a lot of people will check this on their phone)

Extra things that would be good to include

•  Ability for the commissioner to leave short notes or announcements

•  Simple search/filter where it makes sense (especially on picks and rosters)

•  Make it easy to add more features later (the structure should not be rigid)

•  Version history or at least a clear way to see previous power rankings weeks

Start by building a solid foundation with authentication, the main navigation, and the core data models for Teams, Rosters, Draft Picks, Power Rankings, Trades, and League History. Make the Draft Picks and Power Rankings sections particularly polished.

This project was built with [Lovable](https://lovable.dev).

**Live app**: https://ballsff.lovable.app

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/a623f38c-023a-4cbc-ac69-a0069916a8a5).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
