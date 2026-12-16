// Builds the Agent HQ 3D page (Site Admin → /admin/hq) from the parts in ./src.
//
//   node scripts/agent-hq/build.mjs
//       writes built/page.html (next to this file), the copy the app shows. It carries two placeholders the screen
//       fills in when it opens the page (components/admin/agent-hq-frame.tsx): __HQ_THREE__ (the address of
//       the 3D library file) and /*__HQ_FONTS__*/ (the app's own font rules). It makes no request
//       to any other site and shows no sample activity: it waits for real data from the screen.
//
//   node scripts/agent-hq/build.mjs --preview out.html
//       writes a stand-alone copy that runs on sample activity (and says so), for looking at the
//       3D view outside the app. It loads its fonts and the 3D library from public CDNs.
//
// Never edit built/page.html by hand: change the parts in ./src and run this again
// (tests/agent-hq-page.test.ts fails when the built copy is behind its parts).
// These files live outside the app's src folder on purpose: the stylesheet build reads every file
// under src for class names, and it must never read a 3D page or a library file.
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const PARTS = ["head.html", "a_data.js", "b_engine.js", "c_rooms.js", "b2_land.js", "b3_life.js", "d_agents.js", "d2_field.js", "e_view.js", "f_ui.js"];
export const BUILT = join(here, "built", "page.html");

/** The stand-alone page: every part joined, after checking that its script at least parses. */
export function previewPage() {
  const page = PARTS.map((p) => readFileSync(join(here, "src", p), "utf8")).join("");
  new Function(page.slice(page.lastIndexOf("<script>") + 8, page.lastIndexOf("</script>")));
  return page;
}

function swap(text, from, to) {
  if (!text.includes(from)) throw new Error(`build: expected to find ${JSON.stringify(from.slice(0, 60))}`);
  return text.replace(from, to);
}

/** The copy the app frames: no outside addresses, placeholders for the library and the fonts, live data only. */
export function appPage() {
  let app = previewPage();
  app = app.replace(/<meta name="claude:search"[^>]*>\n/, "");
  app = swap(app, "<title>BB Sports front office</title>", "<title>Agent HQ</title>");
  app = swap(app, '<link rel="preconnect" href="https://fonts.googleapis.com">\n', "");
  app = swap(app, '<link href="https://fonts.googleapis.com/css2?family=Bebas+Neue&family=Barlow:wght@400;500;600;700&display=swap" rel="stylesheet">', "<style>/*__HQ_FONTS__*/</style>");
  app = swap(app, '<script src="https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js"></script>', '<script src="__HQ_THREE__"></script>');
  app = swap(app, "<body>", '<body data-full="1" data-app="1">');
  if (/https?:\/\//.test(app)) throw new Error("build: the app copy must not name any outside address");
  return app;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const previewAt = process.argv.indexOf("--preview");
  if (previewAt > 0) {
    const out = process.argv[previewAt + 1];
    if (!out) throw new Error("build: --preview needs a file name");
    const page = previewPage();
    writeFileSync(out, page);
    console.log(`preview → ${out} (${Math.round(page.length / 1024)} KB)`);
  } else {
    const app = appPage();
    writeFileSync(BUILT, app);
    console.log(`app → scripts/agent-hq/built/page.html (${Math.round(app.length / 1024)} KB)`);
  }
}
