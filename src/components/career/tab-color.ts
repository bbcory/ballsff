/**
 * Each person's own color on the name tab. The same list and the same sum as the City street's bubbles (scripts/city/speech.ts), so
 * somebody is the same color in a story on the street and on these pages. Change both together.
 */
const TABS = ["#d94f3d", "#12807f", "#c0731a", "#5b4aa8", "#2f7a46", "#b23a78", "#2c5f9e", "#8a4b2a"];
export const colorOf = (id: string) => TABS[[...id].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 7) % TABS.length]!;
/** The tab of whoever says a line: by their id where the line has one. */
export const tabOf = (l: { who: string; name?: string; id?: string | undefined }) => ({ "--tab": colorOf(l.id ?? (l.who === "me" ? "you" : (l.name ?? l.who))) }) as React.CSSProperties;
