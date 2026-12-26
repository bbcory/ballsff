// Park and arena: a phone remembered as slow still gets a floor. Such a phone takes all its steps down before its first
// picture, and once that left the floor, its lines and the players unpainted (one flat color) from the second game on.
// Opens the court test page with the lowest step remembered and counts the colors on the floor: one color is the fault.
//   bun --bun node_modules/vite/bin/vite.js --config scripts/park/vite.park.config.ts     (the page's server, first)
//   bun scripts/park/slow-phone.ts            exit 1 if a floor has fewer than FEWEST colors
// Start the server anew for this: on a busy PC it has gone on serving a file as it was before it was changed.
// Measured Dec 26: whole floors 35 to 79 colors (Cage 63, Shore 41, gym 67, arena 79, classic arena 35); with the fault
// 4 to 15 (what is left is the haze, the rings under the players and their blob shadows).
const FEWEST = 25;
const CASES = [
  "place=cage&arcade=1",
  "place=shore&arcade=1",
  "place=gym&arcade=1",
  "arcade=1",
  "arcade=0",
];
let bad = 0;
for (const c of CASES) {
  const p = Bun.spawnSync(
    [
      "bun",
      "scripts/park/hold.ts",
      "1",
      `http://127.0.0.1:5333/court.html?${c}&was=3&noshot=1&at=2`,
      "lab.colors()",
    ],
    { env: { ...process.env, LIMIT: "170" }, stdout: "pipe", stderr: "ignore" },
  );
  const said = p.stdout.toString().trim().split("\n").pop() ?? "";
  const n = Number(said);
  const ok = Number.isFinite(n) && n >= FEWEST;
  if (!ok) bad++;
  console.log(`${ok ? "ok  " : "FAIL"} ${c.padEnd(22)} colors on the floor: ${said}`);
}
process.exit(bad ? 1 : 0);
