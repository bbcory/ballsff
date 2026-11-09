import type { SportGuide } from "./types";

const guide: SportGuide = {
  sport: "ufc",
  title: "UFC, explained",
  tagline: "Two fighters, five-minute rounds, and three ways it can end.",
  minutes: 5,
  quick: [
    "Two fighters in the cage (the **Octagon**). Strikes, kicks, takedowns and submissions are all allowed.",
    "Most fights are **3 rounds of 5 minutes**. Title fights and main events are **5 rounds**.",
    "Win by **knockout**, by **submission** (the other fighter taps out), or by the **judges' decision** if it goes the distance.",
    "Judges score each round **10–9** for the fighter who won it.",
    "Fighters compete in weight classes, from flyweight (125 lb) to heavyweight.",
  ],
  sections: [
    {
      id: "endings",
      title: "How a fight ends",
      body: [
        "**KO / TKO.** A knockout is when a fighter is knocked unconscious. A TKO is when the referee stops it because one fighter can't defend himself, or a doctor stops it for a cut.",
        "**Submission.** A choke or a joint lock forces a fighter to tap the mat or his opponent (or go to sleep). Rear-naked choke, guillotine and armbar are the ones you'll hear most.",
        "**Decision.** If it goes the full distance, three judges' scorecards decide. **Unanimous** (all three agree), **split** (two to one), or **majority** (two pick the same winner, one scores a draw).",
        "Rarer endings: disqualification for repeated illegal blows, or a no contest if an accidental foul ends it early.",
      ],
      players: [
        { name: "Alex Pereira", note: "A former kickboxing champion whose left hook ends fights in one shot." },
        { name: "Ilia Topuria", note: "Calm, precise boxing with knockout power in both hands." },
      ],
    },
    {
      id: "judging",
      title: "How judges score a round",
      body: [
        "Each judge gives the round winner **10** and the loser **9** or less. A dominant round — knockdowns, near-finishes — can be **10–8**.",
        "They look first at **effective striking and grappling** (who did more damage), then **aggression**, then **cage control**.",
        "Add each judge's rounds up. In a three-rounder, winning two rounds 10–9 and losing one gives a 29–28 card.",
      ],
      visual: "octagon-scorecard",
    },
    {
      id: "styles",
      title: "Styles: striking vs grappling",
      body: [
        "**Strikers** want to stand: boxing, kickboxing, Muay Thai (elbows and knees). Their best weapon is distance and timing.",
        "**Wrestlers** want to take you down and control you on the mat, landing punches from on top (**ground and pound**).",
        "**Jiu-jitsu** specialists are dangerous on their back, hunting for chokes and locks.",
        "The best fighters blend all three. Most fights come down to whether the striker can keep it standing.",
      ],
      players: [
        { name: "Islam Makhachev", note: "Wrestles you to the mat and stays there — his opponents spend whole rounds trying to get back up." },
      ],
    },
    {
      id: "card",
      title: "How a fight night works",
      body: [
        "A UFC event has 10 to 14 fights. The **prelims** come first; the **main card** has the bigger names, ending with the **main event**.",
        "Fighters **weigh in** the day before. Missing weight costs them part of their pay, and title fights are off if the champion misses.",
        "Champions defend their belts. Rankings in each division decide who's next in line.",
      ],
      inApp: "Our UFC screens show the card in order, round-by-round results and how each fight ended.",
    },
    {
      id: "rules",
      title: "Things you can't do",
      body: [
        "No strikes to the back of the head, groin strikes, eye pokes, or headbutts.",
        "No kicks or knees to the head of a **grounded** opponent (one with a knee or hand down).",
        "Grabbing the fence or the shorts is a foul too. The ref will warn first, then take points.",
      ],
    },
  ],
  glossary: [
    { term: "Octagon", plain: "The eight-sided cage." },
    { term: "Tap out", plain: "Tapping the opponent or the mat to give up." },
    { term: "Takedown", plain: "Bringing the opponent to the ground." },
    { term: "Ground and pound", plain: "Punching from on top of a grounded opponent." },
    { term: "Southpaw", plain: "A left-handed stance — right foot forward." },
    { term: "Pound for pound", plain: "The best fighters regardless of weight class." },
    { term: "Main event", plain: "The last and biggest fight of the night, usually five rounds." },
  ],
  onScreen: [
    { label: "R2 3:41", plain: "Ended (or now in) round 2, at 3:41 of the round." },
    { label: "KO/TKO", plain: "Won by knockout or referee stoppage." },
    { label: "SUB", plain: "Won by submission." },
    { label: "U-DEC / S-DEC", plain: "Unanimous or split decision." },
  ],
};

export default guide;
