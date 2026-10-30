// Shared, browser-safe labels and rules for the feedback inbox.
export const FEEDBACK_CATEGORIES = [
  { key: "bug", label: "Bug", hint: "What did you tap, and what happened instead?" },
  { key: "feature", label: "Idea", hint: "What would you like the app to do?" },
  { key: "data_scoring", label: "Scores & stats", hint: "Which player, game or score looks wrong?" },
  { key: "ui_experience", label: "Looks & feel", hint: "What felt confusing or hard to use?" },
  { key: "general", label: "Other", hint: "Tell us anything." },
] as const;
export type FeedbackCategory = (typeof FEEDBACK_CATEGORIES)[number]["key"];

export const FEEDBACK_STATUSES = [
  { key: "new", label: "New" },
  { key: "under_review", label: "In review" },
  { key: "planned", label: "Planned" },
  { key: "resolved", label: "Resolved" },
  { key: "dismissed", label: "Dismissed" },
] as const;
export type FeedbackStatus = (typeof FEEDBACK_STATUSES)[number]["key"];

export const FEEDBACK_PRIORITIES = ["low", "medium", "high", "critical"] as const;
export type FeedbackPriority = (typeof FEEDBACK_PRIORITIES)[number];

export const FEEDBACK_MAX = 2000;
export const FEEDBACK_MIN = 3;
export const FEEDBACK_PER_HOUR = 5;

export function categoryLabel(key: string) {
  return FEEDBACK_CATEGORIES.find((c) => c.key === key)?.label ?? "Other";
}
export function statusLabel(key: string) {
  return FEEDBACK_STATUSES.find((s) => s.key === key)?.label ?? key;
}

/** Trimmed message is valid when it fits the length rules the database enforces. */
export function validFeedback(message: string) {
  const m = message.trim();
  return m.length >= FEEDBACK_MIN && m.length <= FEEDBACK_MAX;
}

/** Human device label from a user agent, e.g. "iPhone (app)". */
export function deviceLabel(ua: string) {
  const app = /median|gonative/i.test(ua) ? " (app)" : "";
  if (/iphone/i.test(ua)) return `iPhone${app}`;
  if (/ipad/i.test(ua)) return `iPad${app}`;
  if (/android/i.test(ua)) return `Android${app}`;
  if (/mac os/i.test(ua)) return "Mac";
  if (/windows/i.test(ua)) return "Windows";
  return "Browser";
}
