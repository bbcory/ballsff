/**
 * The Post Agent's no-AI writer (Dec 16, 2026; Cory: "is there any way to do it without?").
 * Pure, tested in tests/post-agent.test.ts. Builds every written field for every template from the
 * post's own facts, with several wordings per line so the feed doesn't repeat itself. Used when
 * Claude is unavailable (no credit, cap reached, request failed) or its draft fails the fact check
 * twice. Every number comes from the facts, so the output passes checkPost by construction (tested).
 */
import { LIMITS, type PostTemplate } from "./post-agent";

type Facts = Record<string, unknown>;
type Pick = <T>(xs: readonly T[]) => T;

/** Deterministic picker: same post, same wording. */
function picker(seed: number): Pick {
  let a = (seed >>> 0) || 1;
  return <T>(xs: readonly T[]) => {
    a = (Math.imul(a ^ (a >>> 15), 2246822507) + 0x9e3779b9) >>> 0;
    return xs[a % xs.length]!;
  };
}

/** Cut at a word boundary to fit a limit (never mid-number). */
export function fit(text: string, max: number) {
  const t = text.replace(/\s+/g, " ").trim();
  if (t.length <= max) return t;
  const cut = t.slice(0, max + 1).replace(/\s+\S*$/, "").replace(/[\s,;:·-]+$/, "");
  return cut.length >= 8 ? cut : t.slice(0, max);
}

const last = (name: unknown) => String(name ?? "").replace(/\s+(Jr\.?|Sr\.?|II|III|IV)$/i, "").trim().split(/\s+/).at(-1) ?? "";
const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : null);
const obj = (v: unknown) => (v && typeof v === "object" ? (v as Facts) : {});
const arr = (v: unknown) => (Array.isArray(v) ? (v as Facts[]) : []);

/* ------------------------------------------------------------------ X */

function take(f: Facts, p: Pick) {
  const pl = obj(f["player"]);
  const name = String(pl["name"] ?? ""), ln = last(name), pos = String(pl["pos"] ?? "");
  const ppg = num(pl["ppg"]), l3 = num(pl["last3"]), rank = num(pl["posRank"]), proj = num(pl["thisWeekProj"]);
  const call = String(f["call"] ?? "breakout");
  const up = l3 !== null && ppg !== null && l3 > ppg;
  const fullForm = l3 !== null && ppg !== null ? (up ? `${l3} a game over his last 3, up from ${ppg} on the season.` : `${l3} a game over his last 3, down from ${ppg} on the season.`) : ppg !== null ? `${ppg} points a game so far.` : "";
  // Only quote recent form when it backs the call: a breakout is rising, a buy-low has dipped, a sell-high is either.
  const season = ppg !== null ? `${ppg} points a game so far.` : "";
  const form = call === "breakout" ? (up ? fullForm : season) : call === "buy_low" ? (up ? season : fullForm) : fullForm;
  const rankBit = rank ? ` ${pos}${rank} this week.` : "";
  if (call === "sell_high") {
    return {
      hook: p(["Enjoy it. Then sell it.", "This is the top. Act like it.", "Cash out before your league catches on", "Peak value. Don't get greedy.", "The window to sell is right now"]),
      take: fit(`${form}${rankBit} Somebody in your league is paying full price. Let them.`, LIMITS.take["take"]!),
      stamp: p(["SELL NOW", "SELL HIGH", "CASH OUT"]),
      caption: fit(`${name} ${p(["is a sell-high", "is at peak value", "should be on the trade block"])}. ${form} ${p(["Who's buying?", "Selling or riding it out?", "Would you move him?"])} #FantasyFootball`, LIMITS.take["caption"]!),
    };
  }
  if (call === "buy_low") {
    return {
      hook: p(["The panic sellers are wrong", "Buy him while it's cheap", "His owner is nervous. Use that.", "Don't let the box score fool you", "Discount rack, starter upside"]),
      take: fit(`${form}${rankBit} The role is still there. Offer less than he's worth and see who blinks.`, LIMITS.take["take"]!),
      stamp: p(["BUY LOW", "BUY THE DIP", "GO GET HIM"]),
      caption: fit(`${name} ${p(["is a buy-low", "is cheaper than he should be", "is the buy of the week"])}. ${form} ${p(["Who's making the offer?", "Buying or staying away?", "Would you trade for him?"])} #FantasyFootball`, LIMITS.take["caption"]!),
    };
  }
  return {
    hook: p(["Get him before your league does", "The breakout is already happening", "Last chance to get in early", "Your league is sleeping on this", "This role is about to pay off"]),
    take: fit(`${form}${proj !== null ? ` Projected ${proj} this week.` : ""}${rankBit} The arrow is pointing up.`, LIMITS.take["take"]!),
    stamp: p(["BREAKOUT", "HE'S HIM", "RISING"]),
    caption: fit(`${name} ${p(["is breaking out", "is trending the right way", "is the name to grab"])}. ${form} ${p([`Who has ${ln}?`, "Buying the breakout?", "Too late or just in time?"])} #FantasyFootball`, LIMITS.take["caption"]!),
  };
}

const LIST_HOOK: Record<string, readonly string[]> = {
  "Final lineup calls": ["Set your lineup with these", "Start them. Thank us later.", "Last calls before kickoff"],
  "Weekend winners": ["Who carried your team this weekend", "The weekend's biggest winners", "These guys showed up"],
  "Waiver priorities": ["Burn your claim on these guys", "Your waiver list, sorted", "Claim them before your league does"],
  "Buy-low targets": ["Buy them before the bounce", "Cheap now, not for long", "Your buy-low shopping list"],
  "Smash spots": ["Matchups you have to start", "These matchups are a gift", "Fire them up this week"],
  "Sit them this week": ["Bench them this week", "Tough spots. Sit them.", "Don't trust these matchups"],
  "Sneaky plays": ["Sneaky plays your league is missing", "Deep plays with real upside", "Under the radar this week"],
};

function list(f: Facts, p: Pick) {
  const topic = String(f["topic"] ?? "");
  const players = arr(f["players"]);
  const recap = topic === "Weekend winners";
  const lines = players.map((pl) => {
    const note = typeof pl["note"] === "string" ? pl["note"].trim() : "";
    const ppg = num(pl["ppg"]), proj = num(pl["thisWeekProj"]), lw = num(pl["lastWeekPoints"]), opp = pl["opponent"] ? String(pl["opponent"]) : "";
    if (note) return fit(note, LIMITS.list["lines"]!);
    if (recap && lw !== null) return fit(p([`Dropped ${lw} on your opponent.`, `${lw} points. That's a week-winner.`, `Put up ${lw}. No notes.`]), LIMITS.list["lines"]!);
    if (proj !== null) return fit(`${p(["Projected", "Our number:", "Projects for"])} ${proj}${opp ? ` vs ${opp}` : ""}${ppg !== null ? `, ${ppg} a game so far` : ""}.`, LIMITS.list["lines"]!);
    return fit(ppg !== null ? `${ppg} points a game so far.` : "On the radar this week.", LIMITS.list["lines"]!);
  });
  const names = players.map((pl) => String(pl["name"] ?? "")).filter(Boolean);
  return {
    hook: p(LIST_HOOK[topic] ?? ["This week's list"]),
    lines,
    caption: fit(`${topic}: ${names.join(", ")}. ${p(["Who are you adding?", "Who did we miss?", "Agree or disagree?"])} #FantasyFootball`, LIMITS.list["caption"]!),
  };
}

function trade(f: Facts, p: Pick) {
  const give = arr(f["youGive"]).map((x) => String(x["name"] ?? "")), get = arr(f["youGet"]).map((x) => String(x["name"] ?? ""));
  const gv = num(f["giveValue"]) ?? 0, rv = num(f["getValue"]) ?? 0, v = String(f["verdict"] ?? "FAIR");
  const g = give.map(last).join(" + "), r = get.map(last).join(" + ");
  const call = v === "FLEECE" ? p(["Hang up the phone.", "Decline. Then block the number.", "That's a robbery. Say no."])
    : v === "STEAL" ? p(["Hit accept before he changes his mind.", "Accept it. Fast.", "Smash that accept button."])
    : p(["Coin flip. Pick the guy you trust.", "Fair deal. Take the one you need.", "Even money. Your call."]);
  return {
    call,
    why: fit(`Trade value: ${g} ${gv}, ${r} ${rv}.`, LIMITS.trade["why"]!),
    caption: fit(`You give ${give.join(" + ")}. You get ${get.join(" + ")}. ${v === "FLEECE" ? "We say no." : v === "STEAL" ? "We say yes." : "We say it's close."} ${p(["Would you do it?", "Accept or decline?", "Fleece or fair?"])} #FantasyFootball`, LIMITS.trade["caption"]!),
  };
}

function moment(f: Facts, p: Pick) {
  const name = String(f["player"] ?? ""), headline = String(f["headline"] ?? ""), why = String(f["why"] ?? ""), result = String(f["result"] ?? ""), bb = num(f["bbScore"]);
  return {
    hook: p(["Somebody stop him", "That's not normal", "He was on another planet", "Box score looks fake", "Remember this one"]),
    caption: fit(`${name}: ${headline}. ${why ? `${why}. ` : ""}${result ? `${result}. ` : ""}${bb !== null ? `BB Score ${bb}. ` : ""}${p(["Where does this rank?", "Best game of the year?", "Did you start him?"])} #${String(f["sport"] ?? "NFL").replace(/[^A-Za-z]/g, "") || "NFL"}`, LIMITS.moment["caption"]!),
  };
}

/* ------------------------------------------------------------------ TikTok */

const TT = "#fantasyfootball #nfl #bbsports";

function fleece(f: Facts, p: Pick) {
  const get = obj(f["youGet"]), give = obj(f["youGive"]);
  const gv = num(f["giveValue"]) ?? 0, rv = num(f["getValue"]) ?? 0, v = String(f["verdict"] ?? "FAIR");
  const call = v === "FLEECE" ? `DECLINE. ${last(give["name"])} is worth more.` : v === "STEAL" ? `ACCEPT. ${last(get["name"])} wins it.` : "YOUR CALL. It's that close.";
  return {
    call: fit(call, LIMITS["fleece-or-fair"]["call"]!),
    why: fit(`Trade value: ${last(get["name"])} ${rv}, ${last(give["name"])} ${gv}.`, LIMITS["fleece-or-fair"]["why"]!),
    caption: fit(`${get["name"]} for ${give["name"]}. ${p(["Accept or decline? Comment before the verdict.", "Would you take it? Be honest.", "Fleece or fair? Drop your answer."])} ${TT}`, LIMITS["fleece-or-fair"]["caption"]!),
  };
}

function blindRank(f: Facts, p: Pick) {
  const placed = arr(f["placed"]);
  const taken = new Set<number>();
  const reactions = placed.map((x, i) => {
    const slot = num(x["slot"]) ?? 0;
    taken.add(slot);
    if (i === placed.length - 1) return `ONLY #${slot} LEFT`;
    if (slot === 1) return p(["Easy. He's my #1.", "Top spot. No debate.", "Gotta be #1."]);
    if (slot === 5) return p(["Bottom spot. Sorry.", "#5. Next.", "Last place for now."]);
    return p([`#${slot} feels right.`, `Putting him #${slot}.`, `#${slot}. Moving on.`]);
  });
  const pos = String(f["position"] ?? "");
  return {
    reactions: reactions.map((r) => fit(r, LIMITS["blind-rank"]["reactions"]!)),
    caption: fit(`Blind ranking ${pos}s with no take-backs. ${p(["How would you rank them?", "Did I mess it up?", "Your order in the comments."])} ${TT}`, LIMITS["blind-rank"]["caption"]!),
  };
}

function bracket(f: Facts, p: Pick) {
  const games = arr(f["games"]);
  const champ = String(f["champion"] ?? ""), pos = String(f["position"] ?? "");
  const final = games.at(-1);
  const finalLine = final ? `${last(final["winner"])} took the final ${Math.max(num(final["aPoints"]) ?? 0, num(final["bPoints"]) ?? 0)} to ${Math.min(num(final["aPoints"]) ?? 0, num(final["bPoints"]) ?? 0)}.` : "";
  return {
    caption: fit(`Random week bracket, ${pos} edition. ${champ} wins it. ${finalLine} ${p(["Who would you have picked?", "Rigged or legit?", "Run it back?"])} ${TT}`, LIMITS["random-week-bracket"]["caption"]!),
  };
}

function guess(f: Facts, p: Pick) {
  const pos = String(f["pos"] ?? "player");
  return {
    caption: fit(`${p(["Name him before clue 3.", "How fast can you get him?", "Got him on clue 1? Prove it."])} A ${pos} having a real season. ${p(["Comment your guess.", "Answer in the comments.", "Drop your guess below."])} ${TT}`, LIMITS["guess-the-player"]["caption"]!),
  };
}

function perfect(f: Facts, p: Pick) {
  const picks = arr(f["picks"]).slice(0, 2).map((x) => `${x["player"]} (${x["from"]})`);
  return {
    // Never the record: the caption shows before the video ends, so it would give the ending away (Cory, Dec 16).
    caption: fit(`${p(["Eight random real team-seasons. Can this roster go 17-0?", "Random roster, real seasons. 17-0 or bust?", "Can a roster built from random team-seasons run the table?"])} Built around ${picks.join(" and ")}. ${p(["Watch to the end.", "Guess the record before it lands.", "Call the final record in the comments."])} ${p(["Think you can draft better? Try it in BB Sports Games.", "Your turn. Perfect Season is free in BB Sports Games.", "Can you go 17-0? Play it free in BB Sports Games."])} ${TT}`, LIMITS["perfect-season"]["caption"]!),
  };
}

/* ----------------------------------------------------- TikTok batch 2 (tiktok-templates-2) */

const cap = (t: PostTemplate, text: string) => fit(text, LIMITS[t]["caption"]!);
const tail = (p: Pick, xs: readonly string[]) => `${p(xs)} ${TT}`;

function birthdayPicks(f: Facts, p: Pick) {
  const best = obj(f["best"]), worst = obj(f["worst"]);
  const what = f["mode"] === "digit" ? "phone's last digit" : f["mode"] === "month" ? "birth month" : "birthday";
  const nba = f["league"] === "NBA";
  const pos = nba ? "NBA starter" : String(f["position"] ?? "player");
  return {
    caption: cap("birthday-picks", `Your ${what} picks your ${pos}. Best draw: ${best["name"]}. Worst: ${worst["name"]}. ${p(["What did you get?", "Drop your number and who you got.", `Comment your ${what}.`])} ${nba ? "#fantasybasketball #nba #bbsports" : TT}`),
  };
}

const SHOCK_PUNCH: Record<string, readonly string[]> = {
  "player-vs-room": ["One guy. Two whole rooms.", "Read that again.", "Two rooms. Still not close."],
  "backup-beats-star": ["The backup ate.", "Check the waiver wire.", "Star in name only lately."],
  "late-vs-early": ["Different player now.", "Late-season glow up.", "Who flipped the switch?"],
  "te-vs-room": ["The TE is the WR1.", "Whole room. Outscored.", "Tight end did it alone."],
};

function statShock(f: Facts, p: Pick) {
  const kind = String(f["kind"] ?? "");
  const who = String(f["player"] ?? f["backup"] ?? "");
  const lead = kind === "backup-beats-star" ? `${f["backup"]} outscored ${f["star"]} over the last 4 weeks.`
    : kind === "late-vs-early" ? `${who}'s last 3 games beat his whole start to the season.`
    : kind === "te-vs-room" ? `${who} outscored his own team's entire WR room.`
    : `${who} outscored two entire position rooms by himself.`;
  return {
    punch: fit(p(SHOCK_PUNCH[kind] ?? ["Not a typo."]), LIMITS["stat-shock"]["punch"]!),
    caption: cap("stat-shock", `${lead} ${tail(p, ["Explain this one.", "Somebody explain this.", "How is this real?"])}`),
  };
}

function sim10000(f: Facts, p: Pick) {
  const away = String(f["away"] ?? ""), home = String(f["home"] ?? "");
  const aw = num(f["awayWinPct"]) ?? 0, hw = num(f["homeWinPct"]) ?? 0;
  const fav = hw >= aw ? home : away, favPct = Math.max(aw, hw);
  const star = obj(arr(f["players"])[0]);
  return {
    caption: cap("sim-10000", `We played ${away} at ${home} 10,000 times. The ${fav} won ${favPct}% of them.${star["name"] ? ` ${star["name"]} led the way.` : ""} ${tail(p, ["Does the sim have it right?", "Agree or nah?", "Who wins the real one?"])}`),
  };
}

function perfectLineup(f: Facts, p: Pick) {
  const w = num(f["week"]), beaters = arr(f["beaters"]).map((b) => String(b["name"] ?? "")).filter(Boolean);
  const best = num(f["bestTotal"]), worst = num(f["worstTotal"]);
  return {
    caption: cap("perfect-lineup", `Week ${w}'s perfect lineup scored ${best}. The worst lineup of projected starters scored ${worst}. ${beaters.join(" and ")} beat that whole lineup ${beaters.length > 1 ? "together" : "alone"}. ${tail(p, ["How close was yours?", "Did you start any of them?", "Post your score."])}`),
  };
}

function statByStat(f: Facts, p: Pick) {
  const a = obj(f["playerA"]), b = obj(f["playerB"]);
  const blind = f["kind"] === "blind";
  return {
    caption: cap("stat-by-stat", blind
      ? `Two players, line by line, names hidden. ${tail(p, ["Who would you take before the reveal?", "Pick A or B before the end.", "Guess them both?"])}`
      : `${a["name"]} vs ${b["name"]}, stat by stat. ${tail(p, ["Who are you taking?", "Is it closer than you thought?", "Pick one."])}`),
  };
}

function pointsReplay(f: Facts, p: Pick) {
  return {
    caption: cap("points-replay", `${f["player"]}'s Week ${f["week"]} rebuilt touch by touch. ${f["points"]} PPR points against ${f["opponent"]}. ${tail(p, ["Did you start him?", "Where were you when this happened?", "Best game of the week?"])}`),
  };
}

function wouldYouRather(f: Facts, p: Pick) {
  const dyn = f["format"] === "dynasty";
  return {
    caption: cap("would-you-rather", `Would you rather, ${dyn ? "dynasty" : "rest of season"} edition. You get 3 seconds a round. ${tail(p, ["Count your right answers.", "How many did you get?", "Which one got you?"])}`),
  };
}

function power12(f: Facts, p: Pick) {
  const riser = obj(f["riser"]), faller = obj(f["faller"]);
  const top = obj(arr(f["top10"])[0]);
  const what = f["kind"] === "defense" ? "easiest defenses to score on" : "best fantasy offenses";
  return {
    caption: cap("power-12", `The ${what}, last 3 weeks. ${top["team"]} on top. ${riser["team"]} climbed the most, ${faller["team"]} fell the hardest. ${tail(p, ["Who's too high?", "Who did we miss?", "Agree with number 1?"])}`),
  };
}

function goNuclear(f: Facts, p: Pick) {
  const ps = arr(f["players"]);
  const one = obj(ps.find((x) => x["rank"] === 1) ?? ps.at(-1));
  return {
    caption: cap("go-nuclear", `5 mid-tier players set up for a big Week ${f["week"]}. Number 1: ${one["name"]}. ${tail(p, ["Who's your sleeper?", "Who are you starting?", "Who did we miss?"])}`),
  };
}

function oddOneOut(f: Facts, p: Pick) {
  const n = arr(f["rounds"]).length;
  return {
    caption: cap("odd-one-out", `${n} rounds. Four players, one doesn't belong. ${tail(p, ["How many did you get?", "Answer before the reveal.", "Comment your score."])}`),
  };
}

const WRITERS: Record<PostTemplate, (f: Facts, p: Pick) => Record<string, unknown>> = {
  take, list, trade, moment,
  "fleece-or-fair": fleece, "blind-rank": blindRank, "random-week-bracket": bracket, "guess-the-player": guess, "perfect-season": perfect,
  "birthday-picks": birthdayPicks, "stat-shock": statShock, "sim-10000": sim10000, "perfect-lineup": perfectLineup, "stat-by-stat": statByStat,
  "points-replay": pointsReplay, "would-you-rather": wouldYouRather, "power-12": power12, "go-nuclear": goNuclear, "odd-one-out": oddOneOut,
};

/** Write a post without AI. Same output shape the AI writer returns for that template. */
export function writeWithoutAi(template: PostTemplate, facts: Facts, seed: number): Record<string, unknown> {
  return WRITERS[template](facts, picker(seed));
}
