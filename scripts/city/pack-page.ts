// PACK DAY as a page of its own (pack.html): the room, and Back goes back.
import { packDay } from "./pack-room";
packDay(document.body, () => history.back());
document.title = "done";
