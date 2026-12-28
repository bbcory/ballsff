import { colorOf } from "@/lib/city/tab-colors";

/** The tab of whoever says a line: by their id where the line has one. */
export const tabOf = (l: { who: string; name?: string; id?: string | undefined }) => ({ "--tab": colorOf(l.id ?? (l.who === "me" ? "you" : (l.name ?? l.who))) }) as React.CSSProperties;
