# Puts window.lab (kit, save, the career's own steps) on the career test page. Run from the app's folder, before the build.
open("scripts/athlete/career.tsx", "a", encoding="utf-8").write('\nObject.assign(window, { lab: { kit, save, core: await import("@/lib/career/core"), startAt: (await import("@/lib/career/start-at")).startAt, offPage: (await import("@/lib/career/off-page")).offPage } });\n')
