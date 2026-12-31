/**
 * What a person reads when something fails. Used only where a message is SHOWN (error toasts, the crash screen, form notes): the error itself is
 * never changed, so code that reads it by its words goes on working, and what gets replaced goes to the error log as it was.
 */
export const NOT_SAVED = "That didn't save. Try again.";
export const NOT_CONNECTED = "No connection. Check it and try again.";
export const SIGNED_OUT = "You've been signed out. Sign in again.";

/** Sentences of ours that a member can't use, in words they can. */
const BETTER: [RegExp, string | ((m: RegExpMatchArray) => string)][] = [
  [/^Unauthorized\b.*/, SIGNED_OUT],
  [/^Forbidden\.?$/, "You're not allowed to do that here."],
  [/^(.*?) isn't connected yet\. Add its webhook in Lovable Cloud secrets\.$/, (m) => `${m[1]} isn't connected yet. Ask the site admin to set it up.`],
  [/^The (.*?) webhook was deleted or changed in Discord\..*/, (m) => `Discord stopped accepting posts for ${m[1]}. Tell the site admin.`],
  [/^X isn't connected yet\. Add the four X_ secrets.*/, "X isn't connected. The site admin has to set it up."],
  [/^Permission is on, but this app build could not register the phone\.$/, "Alerts are allowed, but this phone didn't register. Update the app, then turn alerts on again."],
  [/^The phone token was received, but it was not saved to your account\.$/, "This phone didn't get added to your account. Turn alerts off and on."],
  [/^espn_s2 looks too short$/, "That espn_s2 code looks cut off. Copy all of it and paste again."],
  [/^GIPHY \d+$/, "GIFs aren't loading right now. Try again in a minute."],
  [/^ESPN (returned|fantasy) \d{3}\.?$/, "ESPN isn't answering. Try again in a few minutes."],
  [/^ESPN returned (incomplete player|no roster) evidence for scoring period (\d+).*/, (m) => `ESPN's history for week ${m[2]} is incomplete. Nothing was changed. Try the import again later.`],
  [/^ESPN team mappings are incomplete; no rosters changed$/, "Some teams aren't matched to ESPN yet, so no rosters changed. Match them, then sync."],
  [/^(value|market) feed responded \d+$|^empty market feed$/, "Player values didn't update. Try again later."],
  [/^Live game feed unavailable.*/, "Live scores are behind. They'll catch up on their own."],
  [/^Unknown status\.$/, "That didn't go through. Refresh and try again."],
  [/^Unknown player\.$/, "We couldn't find that player. Refresh and try again."],
  [/^Photo upload failed\.$/, "Your photo didn't send. Check your signal and try again."],
  [/^Could not react\.$/, "That reaction didn't go through. Tap again."],
  [/^Could not send report\.$/, "Your report didn't send. Try again."],
  [/^Couldn't save that image\.$/, "The picture didn't save. Try again."],
  [/^Game not found\.?$/, "That game has ended or the code is wrong. Check the code or start a new one."],
];

const NET = /failed to fetch|load failed|networkerror|network request|fetch failed|ECONN|ETIMEDOUT|dynamically imported module|importing a module/i;
/** Database, browser and program words: nobody wrote these for a person. */
const CODE: RegExp[] = [
  /violates|constraint|duplicate key|relation "|column "|row-level|permission denied|syntax error|null value|invalid input syntax|PGRST|schema cache|does not exist|\bJWT\b|deadlock|canceling statement|value too long|foreign key/i,
  /TypeError|ReferenceError|SyntaxError|RangeError|is not a function|cannot (read|access) |is not defined|unexpected (token|end)|\[object |\bundefined\b|\bNaN\b/i,
  /\bat \S+:\d+:\d+|\b\w+\.\w+\(\)|\b(HTTP|status( code)?|responded|returned|Response)\s*:?\s*\d{3}\b|^\d{3}\b|https?:\/\/(?!\S*(bbsports|ballsff))/i,
  // Code_words and CODE_WORDS, other than the two ESPN cookies a person is asked to copy.
  /\b(?!espn_s2\b)[A-Za-z0-9]+(_[A-Za-z0-9]+)+\b/,
];
const code = (s: string) => CODE.some((re) => re.test(s));
/** A block of data in the middle of a message (a failed form check arrives as one). */
const BLOCK = /[[{]\s*(\{|"|\[)[\s\S]*[\]}]/;
const FORM = "Something in that form isn't right. Check it and try again.";

/** The words to show for `said`. `otherwise` stands in for anything only a programmer could read. */
export function shownError(said: string, otherwise: string = NOT_SAVED): string {
  const text = said.trim();
  if (!text) return otherwise;
  for (const [re, better] of BETTER) {
    const m = text.match(re);
    if (m) return typeof better === "string" ? better : better(m);
  }
  if (NET.test(text)) return NOT_CONNECTED;
  if (BLOCK.test(text)) {
    const rest = text.replace(BLOCK, "").trim();
    return rest && !code(rest) ? `${rest} ${FORM}` : FORM;
  }
  if (!code(text)) return said;
  // Keep the sentences written for people ("Your changes are still here…"), drop the ones that aren't.
  const kept: string[] = [];
  let put = false;
  for (const s of text.split(/(?<=[.!?])\s+/)) {
    if (!code(s)) kept.push(s);
    else if (!put) (kept.push(otherwise), (put = true));
  }
  return kept.join(" ");
}
