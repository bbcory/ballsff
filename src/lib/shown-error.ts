/**
 * What a person reads when something fails. Used only where a message is SHOWN (error toasts, the crash screen, form notes): the error itself is
 * never changed, so code that reads it by its words goes on working, and what gets replaced goes to the error log as it was.
 */
export const NOT_SAVED = "That didn't save. Try again.";
export const NOT_CONNECTED = "No connection. Check it and try again.";
export const SIGNED_OUT = "You've been signed out. Sign in again.";
export const NOT_LOADED = "That didn't load. Try again.";

/**
 * Codes that mean a fixed reason (trying again wouldn't help): said in the words the card screens already use (cards.functions.ts,
 * packs.functions.ts), and a test holds them to those.
 */
export const REASONS: Record<string, string> = {
  CLOSED: "This drop has closed.",
  NOT_OPEN: "This drop isn't open yet.",
  ALREADY_CLAIMED: "You already claimed a copy.",
  OWNERS_ONLY: "Card owners get the first hour. It opens to everyone soon.",
  NO_MOMENT: "That Moment doesn't exist.",
  NO_ACTIVE_SET: "No set is live right now. The next one is on the way.",
  NO_GAMES: "No games this season yet. Packs open after the first games are final.",
  NO_FREE_PACK: "You've opened today's free pack. A new one is ready tomorrow.",
  PACK_LIMIT: "You've hit today's limit for this pack type. More tomorrow.",
  TOTAL_PACK_LIMIT: "You've hit today's total pack limit. More tomorrow.",
  BAD_PACK_TYPE: "Free and Vault packs are Regular packs only.",
  BAD_PACK_TARGET: "Pick a team or player first.",
  PACK_TYPE_OFF: "That pack type is turned off right now.",
  GIFTS_NOT_READY: "Gift packs aren't ready yet.",
  NO_GIFT_PACK: "That gift pack isn't yours or doesn't exist anymore.",
  GIFT_PACK_USED: "That gift pack was already opened.",
  PICK_GIFT_SPORT: "Pick NBA, NFL Offense or NFL Defense first.",
  GIFT_NEEDS_TARGET: "Pick the team or player for this pack.",
  PACK_TYPES_NOT_READY: "Team and Player packs are still being set up on the server. Try again in a few minutes.",
  NOT_ENOUGH_GAMES: "Not enough card-worthy games this season for that pack yet.",
  NEED_PLAYER_CARD_FOR_PACK: "Get his Player Card first to open his Player pack.",
  NOT_ENOUGH_SET_POINTS: "Not enough Set Points yet. Recycle spares to add Set Points.",
  NOT_IN_SET: "That game isn't from this season.",
  NO_MULTIPLIER: "That Multiplier Card doesn't exist.",
  MULTIPLIER_USED: "That Multiplier Card is already used.",
  NO_CARD: "You need his Player Card first.",
  WRONG_SPORT: "Multipliers only work on Player Cards from the same sport.",
  NO_SLOT: "Every Multiplier slot on this card is full. Higher tiers add slots.",
  NO_VAULT_PACK: "You don't have that Vault pack.",
  BOOSTS_NOT_READY: "Boosts aren't set up yet.",
  BB_V2_NOT_READY: "That isn't set up yet.",
};

/** Sentences of ours that a member can't use, in words they can. */
const BETTER: [RegExp, string | ((m: RegExpMatchArray) => string)][] = [
  // What only the site admin can do something about; on the admin pages the real words show underneath (shown-toasts.ts).
  [/^Gift packs\b.*\bAsk Lovable\b.*/, "Gift packs aren't ready yet."],
  [/\bAsk Lovable to\b|^[A-Z][A-Z0-9_]*_(KEY|TOKEN|SECRET|URL)\b.*(isn't set|is not set|is not configured|isn't configured)/, "That isn't set up yet. Tell the site admin."],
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
  [/^Game not found\.?$/, "We couldn't find that game."],
  [/^That trade does not exist\.$/, "That trade isn't there anymore."],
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
const READING = /^(Couldn't|Could not|Unable to|Failed to) (read|load|reach|fetch|get)\b/;
const FORM = "Something in that form isn't right. Check it and try again.";

/** The words to show for `said`. `otherwise` stands in for anything only a programmer could read. */
export function shownError(said: string, otherwise: string = NOT_SAVED): string {
  const text = said.trim();
  if (!text) return otherwise;
  if (Object.hasOwn(REASONS, text)) return REASONS[text]!;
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
  // "Couldn't save the order: <database words>" keeps what was written for people, and says whether it was reading or saving.
  const led = text.match(/^((?:Couldn't|Could not|Unable to|Failed to|Upload|Live game write)[^:]*):\s+([\s\S]+)$/);
  if (led && !code(led[1]!)) {
    const rest = led[2]!.split(/(?<=[.!?])\s+/).filter((s) => !code(s));
    const head = READING.test(led[1]!) ? NOT_LOADED : `${led[1]}. Try again.`;
    return [head, ...rest].join(" ");
  }
  // Keep the sentences written for people ("Your changes are still here…"), drop the ones that aren't.
  const kept: string[] = [];
  let put = false;
  for (const s of text.split(/(?<=[.!?])\s+/)) {
    if (!code(s)) kept.push(s);
    else if (!put) (kept.push(otherwise), (put = true));
  }
  return kept.join(" ");
}
