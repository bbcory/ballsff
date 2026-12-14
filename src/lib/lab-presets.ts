/**
 * The Lab's scoring presets. In a file of its own (only a type import) because the public
 * /explore route checks its address against these at launch; lab.ts is big and must only load
 * with the Lab screens.
 */
import type { LabScoring } from "./lab";

export const SCORING_PRESETS: { key: string; label: string; scoring: Omit<LabScoring, "teams"> }[] = [
  { key: "ppr", label: "PPR", scoring: { rec: 1, tePrem: 0, passTd: 4, superflex: false } },
  { key: "half", label: "Half PPR", scoring: { rec: 0.5, tePrem: 0, passTd: 4, superflex: false } },
  { key: "std", label: "Standard", scoring: { rec: 0, tePrem: 0, passTd: 4, superflex: false } },
  { key: "sf", label: "Superflex PPR", scoring: { rec: 1, tePrem: 0, passTd: 4, superflex: true } },
  { key: "tep", label: "TE premium", scoring: { rec: 1, tePrem: 0.5, passTd: 4, superflex: false } },
];
