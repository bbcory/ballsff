import { DUES_LABELS, type DuesStatus } from "@/lib/league-types";

const TONE: Record<DuesStatus, string> = {
  paid: "border-success/40 bg-success/10 text-success",
  unpaid: "border-destructive/40 bg-destructive/10 text-destructive",
  commish: "border-warning/40 bg-warning/10 text-warning",
};

export function DuesBadge({ status }: { status: DuesStatus }) {
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-widest ${TONE[status] ?? TONE.unpaid}`}
    >
      {DUES_LABELS[status] ?? "Unpaid"}
    </span>
  );
}
