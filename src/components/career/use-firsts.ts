/** Career — asks for the BB Points of a first when a career reaches it, and says so. Quiet when signed out or offline: it asks again next time. */
import { useEffect, useRef } from "react";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import type { CareerSave } from "@/lib/career/contract";
import { CAREER_PAY, firstsOf } from "@/lib/career/pay";
import { careerFirsts } from "@/lib/career/pay.functions";
import { useAuth } from "@/lib/auth";

export function useFirsts(save: CareerSave | null | undefined) {
  const { user } = useAuth();
  const ask = useServerFn(careerFirsts);
  const asked = useRef<string>("");
  const sport = save?.sport;
  const have = save ? firstsOf(save.facts).join(",") : "";
  useEffect(() => {
    if (!user || !sport || !have) return;
    const key = `bb-career-paid:${user.id}:${sport}`;
    let done: string[] = [];
    try {
      done = JSON.parse(localStorage.getItem(key) ?? "[]") as string[];
    } catch {
      /* private mode: the server knows what was paid */
    }
    const due = have.split(",").filter((k) => !done.includes(k));
    // Once for each new set: a refused one waits for the next first or the next visit.
    if (!due.length || asked.current === due.join()) return;
    asked.current = due.join();
    void ask({ data: { sport, keys: due as never } }).then(
      (r) => {
        for (const p of r.paid) toast(`+${p.amount} BB Points: ${CAREER_PAY.find((x) => x.k === p.k)!.name}`);
        try {
          if (r.settled.length) localStorage.setItem(key, JSON.stringify([...new Set([...done, ...r.settled])]));
        } catch {
          /* same */
        }
      },
      () => undefined,
    );
  }, [user, sport, have, ask]);
}
