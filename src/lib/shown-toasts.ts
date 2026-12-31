/** Every error toast goes through `shownError`, in this one place. What it replaces is put in the error log as it was. */
import { toast } from "sonner";
import { reportClientError } from "./client-error-report";
import { shownError } from "./shown-error";

export function said(message: unknown, otherwise?: string): unknown {
  if (typeof message !== "string") return message;
  // (In the game rooms a missing game is nearly always a wrong code.)
  const room = /^Game not found\.?$/.test(message.trim()) && typeof location !== "undefined" && location.pathname.startsWith("/games");
  const shown = room ? "That game has ended or the code is wrong. Check the code or start a new one." : shownError(message, otherwise);
  if (shown !== message) reportClientError(message, { boundary: "shown" });
  return shown;
}

export const onAdmin = () => typeof location !== "undefined" && location.pathname.startsWith("/admin");

type Show = typeof toast.error;
const wrap =
  (show: Show): Show =>
  (message, data) => {
    const shown = said(message) as typeof message;
    // (On the admin pages the real words stay, small, underneath.)
    if (shown !== message && typeof message === "string" && onAdmin()) return show(shown, { ...data, description: message });
    return show(shown, typeof data?.description === "string" && !onAdmin() ? { ...data, description: said(data.description) as string } : data);
  };

toast.error = wrap(toast.error);
toast.warning = wrap(toast.warning) as typeof toast.warning;
