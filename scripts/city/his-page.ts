// His own place by itself: /his.html?hour=night (hoops-serve.ts serves it), with the careers on this phone; &empty=1 as if there were none.
import { hisRoom } from "./his-room";
const q = new URLSearchParams(location.search);
await hisRoom(document.body, () => (document.title = "street"), q.get("hour") === "night", q.get("empty") ? [] : undefined);
document.title = "done";
