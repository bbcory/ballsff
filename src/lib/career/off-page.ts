/**
 * Career · the few steps that take seconds (football builds a whole league for his draft) run off the page, in a worker of their
 * own, so the page stays alive meanwhile. The worker runs the same code, so the same career comes back. Where a phone can't
 * start the worker, the step runs on the page as it always did.
 */
import { arcadeOn } from "@/lib/rebuild/arcade";
import type { CareerSave, CareerSport } from "./contract";
import type { StartWhere } from "./start-at";

export type Job =
  | { kind: "act"; sport: CareerSport; save: CareerSave<unknown>; todo: string; input?: { option?: string; score?: number } | undefined; show: boolean }
  | { kind: "start"; sport: CareerSport; save: CareerSave<unknown>; where: StartWhere };

export type Asked = { job: Job; arcade: boolean };
export type Said = { ok: true; out: unknown } | { ok: false; message: string; broken: boolean };

const SLOW = new Set(["c:declare", "c:next", "pre:league", "pre:draft"]);
/** Is this one of the steps that holds a page for seconds? (Skip ahead: only as a pro, and more than a week of it.) */
export const holdsThePage = (sport: CareerSport, todo: string, stage?: string, option?: string): boolean =>
  sport === "nfl" && (SLOW.has(todo) || (todo === "skip" && stage === "pro" && option !== "week"));

export function offPage<T>(job: Job, here: () => T): Promise<T> {
  /** On the page after all: a frame first, so the waiting sign is up. */
  const onPage = () => new Promise<T>((ok, no) => setTimeout(() => {
    try {
      ok(here());
    } catch (e) {
      no(e);
    }
  }, 60));
  let worker: Worker;
  try {
    worker = new Worker(new URL("./off-page.worker.ts", import.meta.url), { type: "module" });
  } catch {
    return onPage();
  }
  return new Promise<T>((ok, no) => {
    const done = (then: () => void) => {
      worker.terminate();
      then();
    };
    worker.onmessage = (e: MessageEvent<Said>) => {
      const said = e.data;
      if (said.ok) done(() => ok(said.out as T));
      else if (said.broken) done(() => void onPage().then(ok, no));
      else done(() => no(new Error(said.message)));
    };
    worker.onerror = () => done(() => void onPage().then(ok, no));
    worker.postMessage({ job, arcade: arcadeOn() } satisfies Asked);
  });
}
