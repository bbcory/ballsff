/**
 * The graph names the Lab's Graphs screen accepts in its address. In a file of its own, with no
 * imports, because the route checks its address against this list at launch and the full graph
 * maths (lab-graphs.ts) must only load with the screen. tests/lab-graph-keys.test.ts fails if this
 * list and GRAPH_METRICS ever disagree, so add a new graph in both places.
 */
export const GRAPH_METRIC_KEYS: readonly string[] = [
  "targets",
  "airYards",
  "opportunity",
  "targetShare",
  "airShare",
  "snap",
  "routes",
  "redzone",
  "deep",
  "endZone",
  "unrealized",
  "expected",
  "separation",
  "yprr",
  "adot",
  "yac",
  "drops",
  "contested",
  "slot",
  "outside",
  "carries",
  "goalLine",
  "carryShare",
  "ypc",
  "hvt",
  "deepThrows",
  "scrambles",
  "attempts",
  "qbRuns",
  "pressure",
  "floor",
  "consistency",
  "boom",
];
