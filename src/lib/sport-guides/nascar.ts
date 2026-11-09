import type { SportGuide } from "./types";

const guide: SportGuide = {
  sport: "nascar",
  title: "NASCAR, explained",
  tagline: "Forty cars, inches apart, for 400 miles — and the last ten laps can undo all of it.",
  minutes: 5,
  quick: [
    "About 40 drivers, mostly on oval tracks, for anywhere from 300 to 600 miles.",
    "Races are split into **three stages**. The top 10 at the end of the first two stages earn bonus points.",
    "Cars **draft** — run nose to tail — to go faster than they could alone.",
    "**Cautions** (yellow flags) bunch the field up, so a big lead can disappear in a lap.",
    "The season ends with a playoff for the championship.",
  ],
  sections: [
    {
      id: "race",
      title: "How a race works",
      body: [
        "Most tracks are ovals: short tracks (under a mile), intermediate tracks (around 1.5 miles), and big **superspeedways** like Daytona and Talladega. There are a few road courses too.",
        "A race is split into **three stages**. The end of each of the first two is like a mini-finish: the top 10 get extra points, then everyone pits and they restart.",
        "Winning the race is worth the most points, and a win usually locks a driver into the playoff.",
      ],
      visual: "race-track",
    },
    {
      id: "drafting",
      title: "Drafting and the big one",
      body: [
        "Two cars nose to tail cut through the air faster than one. Lines of cars working together pass cars running alone.",
        "At Daytona and Talladega, the whole field runs in tight packs at nearly 200 mph. One small mistake causes a huge crash fans call **\"the big one\"**.",
      ],
      players: [
        { name: "Denny Hamlin", note: "A master of the draft — three Daytona 500 wins." },
        { name: "Kyle Larson", note: "Can drive anything; he runs the high line inches from the wall where others won't." },
      ],
    },
    {
      id: "pits",
      title: "Pit stops and strategy",
      body: [
        "A pit stop for four tires and fuel takes about **10 to 12 seconds**. Teams can take two tires to save time, or just fuel.",
        "Strategy is about timing: pit during a caution and you lose almost nothing; pit under green and you lose a lap.",
        "Near the end, a team might stretch fuel to stay out while everyone else pits — sometimes it wins the race, sometimes the car runs dry on the last lap.",
      ],
    },
    {
      id: "flags",
      title: "Flags and finishes",
      body: [
        "**Green:** go. **Yellow:** caution, slow down behind the pace car, no passing. **Red:** race stopped. **White:** one lap to go. **Checkered:** finish.",
        "If there's a caution near the end, the race goes into **overtime**: a restart with two laps to go (green, white, checkered), so races finish under green when possible.",
      ],
    },
    {
      id: "season",
      title: "The season and the playoff",
      body: [
        "The season runs from February (the Daytona 500, the biggest race of the year) to November.",
        "The last part of the season is a playoff for the top drivers in points and race winners. The format has changed over the years; our standings show who's in and where they stand.",
      ],
    },
  ],
  glossary: [
    { term: "Stage", plain: "One of three segments of a race. The top 10 at the end of stages 1 and 2 earn bonus points." },
    { term: "Caution", plain: "A yellow flag period: the field slows behind the pace car." },
    { term: "Draft", plain: "Running nose to tail to cut through the air faster." },
    { term: "Lucky dog", plain: "The first car a lap down when a caution comes out gets its lap back." },
    { term: "Lapped", plain: "A car the leader has passed a full lap ahead of." },
    { term: "Pole", plain: "First place on the starting grid." },
  ],
  onScreen: [
    { label: "Lap 212/267", plain: "212 laps done of 267." },
    { label: "Stage 2", plain: "The race is in its second stage." },
    { label: "-1 lap", plain: "This driver is a lap behind the leader." },
  ],
};

export default guide;
