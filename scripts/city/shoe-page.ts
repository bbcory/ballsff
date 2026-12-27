// THE SHOE WALL as a page of its own (shoe.html). Its "‹ Street" button sends the event "shoe-wall-out", as before.
import { shoeWallRoom } from "./shoe";
localStorage.setItem("bb-arcade", "1");
await shoeWallRoom(document.body, () => undefined);
document.title = "done";
