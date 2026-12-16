/**
 * The GM's Assistant (Agent HQ, Dec 16, 2026; Cory: "if it showed the issue and what the assistant would do to fix it
 * then I'd be willing to have him fix … let me fix multiple things at once"). Pure, tested in tests/agent-assistant.test.ts.
 *
 * For every open flag in the GM's inbox the assistant says one of two things:
 *  - what it will do about it, when that is one of three safe actions (kind):
 *      rerun  : run a stopped or failed job again, through its own endpoint and lease. Only jobs the HQ already lets the
 *               site admin run by hand (the flag carries `run`, which runTarget allowed).
 *      copies : clear the saved fantasy screens of the leagues where My Team and the Lab disagree, then compare again
 *               (the same fix the nightly check makes once a week).
 *      file   : mark it handled, for news that needs nothing changed. Only flags whose key is unique to that one event
 *               (a date, a week, a player, a time): a handled mark lasts 30 days, so filing a flag whose key never
 *               changes would hide the next real problem of that kind too.
 *  - or why it is yours (kind null) and where to go. Anything that rewrites scores, rosters, rankings, odds or what
 *    members see, anything about security, and every code bug stays with Cory.
 * Nothing here acts: the site admin picks which ones, and the server re-reads the HQ and rebuilds these plans before it
 * does any of them (agent-hq-fix.server.ts).
 */
import type { AgentId, HqFlag, HqLink } from "./agent-hq";

export type FixKind = "rerun" | "copies" | "file";

export interface HqFix {
  key: string;
  agent: AgentId;
  title: string;
  /** The flag's own detail line. */
  body: string;
  /** What the assistant will do; null = it is yours. */
  kind: FixKind | null;
  /** In plain words: what it will do (kind set), or why it is yours and what to do (kind null). */
  says: string;
  /** The job a rerun starts. */
  job?: string;
  link?: HqLink;
}

const FILE = (says: string) => ({ kind: "file" as const, says: `${says} I'll file it.` });
const YOURS = (says: string) => ({ kind: null, says });

/** Keys a handled mark would keep hidden for 30 days: never filed. */
const STANDING = new Set(["live-stale", "event-feeds-stale", "rollover-late", "locked-out", "report:economy:oversold"]);

/** The flag's report part: report:<agent>:<rest> → [agent, rest]. */
function reportParts(key: string): [string, string] | null {
  const m = /^report:([a-z]+):(.+)$/.exec(key);
  return m ? [m[1]!, m[2]!] : null;
}

const isDay = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s);

function reportPlan(agent: string, rest: string): { kind: FixKind | null; says: string } {
  const [head] = rest.split(":");
  const tail = rest.slice((head ?? "").length + 1);
  /* any desk that couldn't finish today (agent-desks.server saves failed:<date>): it tries again on its own */
  if (head === "failed" && isDay(tail) && agent !== "content") return FILE("This desk couldn't finish today. It tries again on its next turn by itself, so there's nothing to do now.");
  switch (agent) {
    case "depth": if (head === "starter") return FILE("Depth chart news, not a problem: nothing in the app needs changing."); break;
    case "activity": if (head === "quiet") return FILE("A manager has gone quiet. Nothing to fix in the app; sending them the check-in stays with you."); break;
    case "projgrade": if (head === "behind") return FILE("A note on how close the projections came. Nothing is broken."); break;
    case "pickrace": if (head === "slid") return FILE("News about your pick in the race. Nothing to fix."); break;
    case "ratings": if (head === "new") return FILE("New App Store ratings. Nothing to fix."); break;
    case "playoffs":
      if (head === "start") return FILE("Its commissioner gets the reminder from the Playoff Planner. Nothing to fix in the app.");
      if (head === "off") return YOURS("Switching Playoff Leagues on shows the feature to every member, so that's your call. Use the Playoff League card on a league's home.");
      break;
    case "content":
      if (head === "quiet") return FILE("X and TikTok posting runs through the Post Agent now (Site Admin, Post Agent), so this old reminder can go.");
      if (head === "failed") return FILE("Those were the old content calendar's posts; the Post Agent has replaced it.");
      if (head === "note") return YOURS("What's New is written for members, so it's yours to write. Patch Notes keeps a draft ready in What's New.");
      break;
    case "posts": if (head === "waiting") return FILE("A reminder from the old approval queue. The Post Agent doesn't need approvals."); break;
    case "notes": if (head === "draft") return YOURS("Publishing What's New goes out to every member. Read the draft and tap Publish yourself."); break;
    case "release":
      if (head === "launch") return FILE("A size note about the last push. Nothing to change right now.");
      if (head === "ci") return YOURS("Tests or the type check failed on main. Don't Publish until it's green again; the failing push needs a code fix.");
      break;
    case "rankings": if (head === "empty") return FILE("This board couldn't be built this week. It tries again with Tuesday's weekly run by itself."); break;
    case "economy":
      if (head === "spike" && isDay(tail)) return FILE("BB Points payouts ran high for a day. Nothing changes automatically; if the number looks wrong to you, check Cards before you file it.");
      if (head === "odds") return YOURS("Pull rates have to match the odds members are shown, so changing odds or boosts is your call (Cards, Packs, Admin).");
      if (head === "earner") return YOURS("One account earned an unusual amount. Look at that account's activity in Cards before doing anything.");
      if (head === "negative") return YOURS("A spend went through without enough points. That needs a look in Cards.");
      if (head === "oversold") return YOURS("More copies exist than the print run allows. That needs your decision in Cards.");
      break;
    case "sec": return YOURS(head === "rate-limit" ? "A caller kept hitting a rate limit. Worth a look; nothing changes automatically." : "Security: check you made this grant yourself. Only you should have site admin.");
    case "audit": return YOURS("League records are yours to fix: open the league in Leagues and check the weeks it names.");
    case "speed": return YOURS("A fantasy screen got slower. Finding why needs a look at the code.");
  }
  return YOURS("I don't have a safe fix for this one. Open it and decide.");
}

/** What the assistant would do about one open flag. */
export function assistantPlan(f: HqFlag): HqFix {
  const base = { key: f.key, agent: f.agent, title: f.title, body: f.body, ...(f.link ? { link: f.link } : {}) };
  const k = f.key;
  let plan: { kind: FixKind | null; says: string };
  if (k.startsWith("job-failed:") || k.startsWith("job-late:")) {
    const what = f.title.replace(/ (failed|has stopped)$/, "");
    plan = f.run
      ? { kind: "rerun", says: `Run ${what} again now. Once a run finishes cleanly the flag clears by itself.` }
      : YOURS(`${what} only runs on its own schedule, so it can't be started from here. Its last error is on Health, Background jobs; if it keeps failing it needs a code fix.`);
    return { ...base, ...plan, ...(plan.kind === "rerun" && f.run ? { job: f.run } : {}) };
  }
  if (k.startsWith("projection:")) plan = { kind: "copies", says: "Clear the saved fantasy screens of the leagues where My Team and the Lab disagree (they rebuild the next time someone opens them), then compare the two again." };
  else if (k.startsWith("scoring:")) plan = YOURS("A re-score rewrites league results, so it stays your call. Open Scores vs ESPN, check which side is right, and re-score from there if it's ours.");
  else if (k.startsWith("rollover-step:") || k === "rollover-late") plan = YOURS("The weekly switchover touches every league. Read the error, then start it again from Health, Football week switchover.");
  else if (k === "live-stale" || k === "event-feeds-stale") plan = YOURS("Feeds usually recover by themselves within a few minutes. If this stays up, check Data sources. Filing it would hide the next outage too, so I leave it open.");
  else if (k.startsWith("error-new:") || k.startsWith("error-spike:")) plan = YOURS("A bug in the app's code. Copy the evidence pack from Bug Detective into a Claude chat that can read the code.");
  else if (k === "locked-out") plan = YOURS("Someone is locked out and waiting for you in Feedback.");
  else {
    const r = reportParts(k);
    plan = r ? reportPlan(r[0], r[1]) : YOURS("I don't have a safe fix for this one. Open it and decide.");
  }
  if (plan.kind === "file" && STANDING.has(k)) plan = YOURS("I don't have a safe fix for this one. Open it and decide.");
  return { ...base, ...plan };
}

/** The assistant's whole list, things it can do first, in the GM's inbox order within each half. */
export function assistantList(flags: HqFlag[]): HqFix[] {
  const all = flags.map(assistantPlan);
  return [...all.filter((f) => f.kind), ...all.filter((f) => !f.kind)];
}

/** One line for the HQ ticker after a batch: "Done 5: …. 1 didn't work: …". */
export function fixSummary(results: Array<{ ok: boolean; text: string }>): string {
  const ok = results.filter((r) => r.ok), bad = results.filter((r) => !r.ok);
  const part = (rs: typeof results) => rs.slice(0, 3).map((r) => r.text).join("; ") + (rs.length > 3 ? `; and ${rs.length - 3} more` : "");
  if (!results.length) return "Nothing to do.";
  return [ok.length ? `Done ${ok.length}: ${part(ok)}.` : "", bad.length ? `${bad.length} didn't work: ${part(bad)}.` : ""].filter(Boolean).join(" ");
}
