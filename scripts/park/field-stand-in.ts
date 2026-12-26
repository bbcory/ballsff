// Test pages only: stands where the arcade stadium does (stage3d.ts asks for "./arcade-stadium") and hands over a Park
// field when the page's address names one (?place=lot | sand | roof), today's arena when it doesn't.
//   len, wid = the field the place is built round, in yards (today's game still plays on 100 by 40); lite=1 the lighter build;
//   fence=0 leaves the Lot's fence out, cars=1 parks its two cars on the field (today's men run through them).
// vite.field.config.ts sends stage3d.ts here; nothing shipped does.
import * as real from "@/components/rebuild/gameday/arcade-stadium";
const q = new URLSearchParams(location.search);
const place = q.get("place");
const park = place ? await import("@/components/park/fields/field-scene") : null;
if (park) await (await import("@/components/park/courts/kit")).letters();
export const Arena = park
  ? park.fieldArena(
      real.Arena,
      place as never,
      { len: Number(q.get("len") ?? 100), wid: Number(q.get("wid") ?? 40) },
      q.get("lite") === "1",
      { fence: q.get("fence") !== "0", cars: q.get("cars") === "1" },
    )
  : real.Arena;
