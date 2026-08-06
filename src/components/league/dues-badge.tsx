import { DUES_LABELS, type DuesStatus } from "@/lib/league-types";

const TONE: Record<DuesStatus, string> = {
  paid: "border-emerald-500/40 bg-emerald-500/10 text-emerald-300",
  unpaid: "border-red-500/40 bg-red-500/10 text-red-300",
  commish: "border-amber-500/40 bg-amber-500/10 text-amber-300",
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
