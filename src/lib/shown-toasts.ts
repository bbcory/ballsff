/** Every error toast goes through `shownError`, in this one place. What it replaces is put in the error log as it was. */
import { toast } from "sonner";
import { reportClientError } from "./client-error-report";
import { shownError } from "./shown-error";

export function said(message: unknown, otherwise?: string): unknown {
  if (typeof message !== "string") return message;
  const shown = shownError(message, otherwise);
  if (shown !== message) reportClientError(message, { boundary: "shown" });
  return shown;
}

type Show = typeof toast.error;
const wrap =
  (show: Show): Show =>
  (message, data) =>
    show(said(message) as typeof message, typeof data?.description === "string" ? { ...data, description: said(data.description) as string } : data);

toast.error = wrap(toast.error);
toast.warning = wrap(toast.warning) as typeof toast.warning;
