/**
 * Who can go on IR, and what happens when a player on IR gets healthy (Dec 11, 2026). Pure, tested
 * in tests/ir-rules.test.ts. The league's choice is stored on waiver_json (WaiverRules.ir_rule,
 * WaiverRules.ir_healthy_lock) and every IR check reads it through here: lineup.server setLineup,
 * roster-bundle (add + IR in one move), the My Team screen, and basketball's IR (hoops.server).
 *
 *   ir_rule          "ir_only"       IR, PUP, NFI or suspended
 *                    "out" (default) also Out (the app's rule before this setting existed)
 *                    "doubtful"      also Doubtful
 *                    "questionable"  also Questionable
 *   ir_healthy_lock  When a player sitting on IR is no longer eligible (he got healthier), his team
 *                    can't add players or place claims until he's moved off IR or dropped. Off by
 *                    default. Trades and lineup moves are never blocked.
 */
export type IrRule = "ir_only" | "out" | "doubtful" | "questionable";
export const DEFAULT_IR_RULE: IrRule = "out";

const LEVEL: Record<IrRule, number> = { ir_only: 0, out: 1, doubtful: 2, questionable: 3 };

/** How serious an injury status is: 0 = IR-type, 1 = out, 2 = doubtful, 3 = questionable, null = healthy or unknown. */
export function statusLevel(status: string | null | undefined): number | null {
  const s = String(status ?? "").trim().toUpperCase().replace(/[^A-Z]/g, "");
  if (!s) return null;
  if (/^(IR|IRR|INJUREDRESERVE|PUP|NFI|SUS|SUSP|SUSPENDED|IL|IL\d+|DAYIL)$/.test(s) || /^IL\d+$/.test(s)) return 0;
  if (s === "O" || s === "OUT") return 1;
  if (s === "D" || s === "DOUBTFUL") return 2;
  if (s === "Q" || s === "QUESTIONABLE" || s === "DAYTODAY" || s === "DTD") return 3;
  return null;
}

export const normalizeIrRule = (v: unknown): IrRule => (v === "ir_only" || v === "doubtful" || v === "questionable" || v === "out" ? v : DEFAULT_IR_RULE);

/** Whether a player with this status can sit on IR under the league's rule. */
export function irEligible(status: string | null | undefined, rule: unknown = DEFAULT_IR_RULE): boolean {
  const lvl = statusLevel(status);
  return lvl != null && lvl <= LEVEL[normalizeIrRule(rule)];
}

/** The rule in words, finishing "He has to be listed …". */
export function irRuleWords(rule: unknown): string {
  switch (normalizeIrRule(rule)) {
    case "ir_only": return "on IR, PUP, NFI or suspended";
    case "doubtful": return "Doubtful, Out, IR, PUP or suspended";
    case "questionable": return "with any injury designation (Questionable or worse)";
    default: return "Out, IR, PUP or suspended";
  }
}

export const IR_RULE_OPTIONS: { value: IrRule; label: string; hint: string }[] = [
  { value: "ir_only", label: "IR only", hint: "Only players on the NFL's IR, PUP or NFI lists, or suspended." },
  { value: "out", label: "Out or worse", hint: "Also players ruled Out for this week. The most common setting." },
  { value: "doubtful", label: "Doubtful or worse", hint: "Also players listed Doubtful." },
  { value: "questionable", label: "Any injury tag", hint: "Anyone with an injury designation, even Questionable." },
];

/** Players sitting on IR who no longer qualify, from (id, name, status) rows. */
export function healthyOnIr<T extends { id: string; status: string | null | undefined }>(onIr: T[], rule: unknown): T[] {
  return onIr.filter((p) => !irEligible(p.status, rule));
}

/** The message when the healthy-IR lock blocks an add. */
export function healthyIrMessage(names: string[], rule: unknown): string {
  const who = names.length === 1 ? names[0]! : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
  return `${who} ${names.length === 1 ? "is" : "are"} on IR but no longer ${names.length === 1 ? "qualifies" : "qualify"} (players on IR have to be listed ${irRuleWords(rule)}). Move ${names.length === 1 ? "him" : "them"} off IR or drop ${names.length === 1 ? "him" : "them"} before adding a player.`;
}
