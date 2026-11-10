import type { MutableRefObject } from "react";
import type { CaptionFacts } from "@/lib/content-plan";

/** What a builder hands the content calendar's editor: its exporter, the post as it stands, and what the post shows (for its caption). */
/** renderSlides: every carousel slide in posting order (builders without slides leave it out and the single render is used). */
export interface CalendarApi { render: () => Promise<Blob | null>; renderSlides?: () => Promise<Blob[] | null>; config: unknown; facts?: CaptionFacts }
export type CalendarApiRef = MutableRefObject<CalendarApi | null>;
