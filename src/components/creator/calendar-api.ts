import type { MutableRefObject } from "react";

/** What a builder hands the content calendar's editor: its exporter and the post as it stands. */
export interface CalendarApi { render: () => Promise<Blob | null>; config: unknown }
export type CalendarApiRef = MutableRefObject<CalendarApi | null>;
