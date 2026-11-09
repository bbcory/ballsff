import type { MutableRefObject } from "react";
import type { CaptionFacts } from "@/lib/content-plan";

/** What a builder hands the content calendar's editor: its exporter, the post as it stands, and what the post shows (for its caption). */
export interface CalendarApi { render: () => Promise<Blob | null>; config: unknown; facts?: CaptionFacts }
export type CalendarApiRef = MutableRefObject<CalendarApi | null>;
