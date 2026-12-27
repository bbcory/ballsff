// FRESH CUTS as a page of its own (cuts.html): the room, and Out goes back.
import { freshCuts } from "./cuts";
void freshCuts(document.body, () => history.back());
