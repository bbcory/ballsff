import { useState } from "react";
import { toast } from "sonner";

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { REPORT_REASONS, submitReport } from "@/lib/moderation";

export type ReportTarget = {
  messageId: string;
  userId: string;
  displayName: string;
  body: string;
  leagueId?: string | null;
  kind?: "chat" | "dm";
};

export function ReportDialog({
  target,
  onClose,
  onBlock,
}: {
  target: ReportTarget | null;
  onClose: () => void;
  onBlock?: (userId: string) => void;
}) {
  const [reason, setReason] = useState<string>(REPORT_REASONS[0]);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);

  const send = async () => {
    if (!target) return;
    setBusy(true);
    try {
      await submitReport({
        leagueId: target.leagueId ?? null,
        messageId: target.messageId,
        messageKind: target.kind ?? "chat",
        reportedUserId: target.userId,
        bodySnapshot: target.body,
        reason,
        note,
      });
      toast.success("Report sent. Your commissioner will review it.");
      onClose();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Couldn't send that report.");
    }
    setBusy(false);
  };

  return (
    <Dialog open={Boolean(target)} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>Report message</DialogTitle>
          <DialogDescription>
            {target ? `From ${target.displayName}. Reports are reviewed within 24 hours.` : ""}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-2">
          {REPORT_REASONS.map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => setReason(r)}
              className={`flex w-full items-center justify-between rounded-xl border px-3 py-2 text-left text-sm ${
                reason === r ? "border-primary bg-primary/10" : "border-border bg-surface-1"
              }`}
            >
              {r}
            </button>
          ))}
          <textarea
            value={note}
            onChange={(e) => setNote(e.target.value)}
            maxLength={500}
            rows={2}
            placeholder="Anything else we should know? (optional)"
            className="w-full rounded-xl border border-border bg-surface-1 px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground"
          />
        </div>

        <div className="mt-2 flex flex-col gap-2">
          <Button disabled={busy} onClick={() => void send()}>
            {busy ? "Sending…" : "Send report"}
          </Button>
          {onBlock && target && (
            <Button
              variant="outline"
              onClick={() => {
                onBlock(target.userId);
                onClose();
              }}
            >
              Also block {target.displayName}
            </Button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
