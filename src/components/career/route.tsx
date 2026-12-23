/** Career — the address of one career (/rebuild/cf0, /rebuild/cb1), behind the career switch. */
import { useCareerAccess } from "@/lib/career/access";
import { TestingOnly } from "@/components/rebuild/kit";
import { CareerApp, isView, type CareerView } from "./career-app";
import { readCareerSlot } from "./use-career";

export function CareerRoute({ param, view, go, onExit }: { param: string; view: string | undefined; go: (v: CareerView) => void; onExit: () => void }) {
  const { allowed, loading } = useCareerAccess();
  const at = readCareerSlot(param);
  if (!allowed || !at) return loading ? <div className="min-h-dvh bg-background" /> : <TestingOnly />;
  return <CareerApp key={param} sport={at.sport} slot={at.slot} view={isView(view) ? view : "home"} go={go} onExit={onExit} />;
}
