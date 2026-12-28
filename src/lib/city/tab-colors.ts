/**
 * The one table of who has which color on their name tab: over their head in the City's street, in a story told in the street, and on the
 * career's own story pages. A person goes by several ids ("city-lou", "lou"; "city-dad", "parent"): they are one row here.
 */
export const TABS = ["#d94f3d", "#12807f", "#c0731a", "#5b4aa8", "#2f7a46", "#b23a78", "#2c5f9e", "#8a4b2a"] as const;

export const PEOPLE: Readonly<Record<string, string>> = {
  lou: "#8a4b2a",
  parent: "#2f7a46", // (Dad, or Mom: always green.)
  junie: "#2f7a46",
  pell: "#d94f3d",
  barber: "#8a4b2a",
  drip: "#d94f3d",
  busker: "#5b4aa8",
  amos: "#5b4aa8",
  renata: "#2c5f9e",
  moe: "#d94f3d",
  dee: "#12807f",
  you: "#d94f3d",
};
const ALSO: Readonly<Record<string, string>> = { dad: "parent", mom: "parent", me: "you" };

/** The person behind an id or a name. */
export const personOf = (id: string): string => {
  const k = id.toLowerCase().replace(/^(city|tale)-/, "");
  return ALSO[k] ?? k;
};
/** (Somebody without a row has a color that is theirs by their id.) */
export const colorOf = (id: string): string => {
  const k = personOf(id);
  return PEOPLE[k] ?? TABS[[...k].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 7) % TABS.length]!;
};
