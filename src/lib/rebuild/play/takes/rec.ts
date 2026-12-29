/** The receiver's takeovers (wide receiver, tight end). None has a rule of its own yet: add the name to the type, its id, its line and its rule. */
import type { TakeRule } from "./rule";

export type RecTake = never;

export const REC_IDS: Record<string, RecTake> = {};
export const REC_LINES: Record<RecTake, string> = {};
export const REC_RULES: Record<RecTake, TakeRule> = {};
