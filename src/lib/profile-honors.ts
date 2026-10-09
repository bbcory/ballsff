import { z } from "zod";

export const HONORS = [
  { key: "day-one", name: "Day One", subtitle: "The original circle", description: "Here from the beginning. Recognizes the people who believed in BB Sports before it found its feet.", detail: "A gold sunrise, an engraved 01 and a pair of laurel branches mark an original member.", guidance: "Award to someone you personally recognize as part of the original community. Joining early alone does not automatically award it.", tone: "honor-gold" },
  { key: "test-pilot", name: "Test Pilot", subtitle: "First into the unknown", description: "Helped shape BB Sports by testing new experiences, finding rough edges and sharing thoughtful feedback.", detail: "An ice-blue compass rose and an orbiting star celebrate the people who helped chart the course.", guidance: "Award for meaningful hands-on testing and useful feedback, not simply opening a preview.", tone: "honor-ice" },
  { key: "cornerstone", name: "Cornerstone", subtitle: "Built the community", description: "A steady presence who brings people together and makes this a better place to follow sports.", detail: "A jade keystone, finely etched foundation lines and a central star recognize lasting community impact.", guidance: "Award to a member who welcomes others, keeps a league thriving or consistently strengthens the community.", tone: "honor-jade" },
  { key: "playmaker", name: "Playmaker", subtitle: "Made something happen", description: "Brought an idea, a contribution or a spark that made a real difference to BB Sports.", detail: "A coral lightning bolt cuts through a precision-drawn play diagram, with small nodes marking its impact.", guidance: "Award for a specific contribution that moved the app or community forward.", tone: "honor-coral" },
  { key: "above-and-beyond", name: "Above & Beyond", subtitle: "An exceptional contribution", description: "Special recognition for someone whose generosity, effort or support went well beyond what was asked.", detail: "A pearl eight-point star sits above a pair of rising wings, with a smaller star at its heart.", guidance: "Reserve for a standout contribution you want to personally acknowledge.", tone: "honor-pearl" },
] as const;
export type HonorKey = typeof HONORS[number]["key"];
export const honorKeySchema = z.enum(["day-one", "test-pilot", "cornerstone", "playmaker", "above-and-beyond"]);
export const honorChangeSchema = z.object({ userId: z.string().uuid(), key: honorKeySchema, award: z.boolean(), citation: z.string().trim().max(240).default("") });
export type ProfileHonor = { key: HonorKey; grantedAt: string; citation: string };
export function honorDefinition(key: string) { return HONORS.find(h => h.key === key); }
