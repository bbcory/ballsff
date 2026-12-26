// Test pages only: stands where the arcade stadium does (stage3d.ts asks for "./arcade-stadium") and hands over a Park
// field when the page's address names one (?place=lot | sand | roof), today's arena when it doesn't.
// vite.field.config.ts sends stage3d.ts here; nothing shipped does.
import * as real from "@/components/rebuild/gameday/arcade-stadium";
const place = new URLSearchParams(location.search).get("place");
const park = place ? await import("@/components/park/fields/field-scene") : null;
export const Arena = park ? park.fieldArena(real.Arena, place as never) : real.Arena;
