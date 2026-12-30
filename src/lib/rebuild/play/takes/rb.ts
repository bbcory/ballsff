/** The runner's takeovers (running back). None has a rule of its own yet: add the name to the type, its id, its line and its rule. */
import type { TakeRule } from "./rule";

export type RbTake = never;

export const RB_IDS: Record<string, RbTake> = {};
export const RB_LINES: Record<RbTake, string> = {};
export const RB_RULES: Record<RbTake, TakeRule> = {};
