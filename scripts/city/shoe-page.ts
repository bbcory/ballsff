// THE SHOE WALL as a page of its own (shoe.html): the room, and Street goes back.
import { shoeStore } from "./shoe";
localStorage.setItem("bb-arcade", "1");
await shoeStore(document.body, () => history.back());
document.title = "done";
