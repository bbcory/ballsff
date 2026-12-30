/** The defense's takeovers. None has a rule of its own yet: add the name to the type, its id, its line and its rule. */
import type { TakeRule } from "./rule";

export type DefTake = never;

export const DEF_IDS: Record<string, DefTake> = {};
export const DEF_LINES: Record<DefTake, string> = {};
export const DEF_RULES: Record<DefTake, TakeRule> = {};
