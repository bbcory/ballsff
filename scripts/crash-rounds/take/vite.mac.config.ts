// The football film pages (scripts/film), served as they are: the arcade test config with this folder as its root. Copied there for the run.
import { fileURLToPath } from "node:url";
import base from "../gameday/arcade-play.config";
export default { ...(base as object), root: fileURLToPath(new URL(".", import.meta.url)) };
