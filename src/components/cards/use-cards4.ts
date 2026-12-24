/** Whether this person sees Cards 4 (lib/cards4.ts). Redraws when they sign in or out, or flip the Look Lab button. */
import { useEffect, useState } from "react";
import { useAuth } from "@/lib/auth";
import { cards4On, onCards4, setCards4Admin } from "@/lib/cards4";

export function useCards4(): boolean {
  const { isSiteAdmin } = useAuth();
  const [on, setOn] = useState(() => cards4On());
  useEffect(() => {
    setCards4Admin(isSiteAdmin);
    const read = () => setOn(cards4On());
    read();
    return onCards4(read);
  }, [isSiteAdmin]);
  return on;
}
