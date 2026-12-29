/** The worker behind off-page.ts: loads the sport, runs the one step, hands back what it brought. */
import { forceArcade } from "@/lib/rebuild/arcade";
import { act } from "./core";
import { loadKit } from "./kit";
import type { Asked, Said } from "./off-page";
import { startAt } from "./start-at";

const say = (said: Said) => (self as unknown as { postMessage(m: Said): void }).postMessage(said);

self.onmessage = async (e: MessageEvent<Asked>) => {
  const { job, arcade } = e.data;
  // (A worker has no page to read the look from: it is told, before the stories load.)
  forceArcade(arcade);
  let kit: Awaited<ReturnType<typeof loadKit>> = null;
  try {
    kit = await loadKit(job.sport);
  } catch {
    kit = null;
  }
  if (!kit) return say({ ok: false, message: "The league didn't load.", broken: true });
  try {
    const out = job.kind === "act" ? act(kit, job.save, job.todo, job.input, { show: job.show }) : startAt(kit, job.save, job.where);
    say({ ok: true, out });
  } catch (err) {
    say({ ok: false, message: err instanceof Error ? err.message : "That didn't work. Try again.", broken: false });
  }
};
