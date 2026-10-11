import { useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { MessageCircle, LoaderCircle } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/lib/auth";
import { getContactState, requestMessage } from "@/lib/social.functions";
import { openDmThread } from "@/lib/chat-members";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";

export function ContactMember({
  userId,
  name,
  compact = false,
}: {
  userId: string;
  name: string;
  compact?: boolean;
}) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const request = useServerFn(requestMessage);
  const state = useQuery({
    queryKey: ["contact-state", user?.id, userId],
    queryFn: () => getContactState({ data: { userId } }),
    enabled: Boolean(user) && user?.id !== userId,
    staleTime: 15000,
  });
  const [open, setOpen] = useState(false),
    [body, setBody] = useState(""),
    [busy, setBusy] = useState(false);
  if (!user || user.id === userId || state.data?.blocked) return null;
  async function contact() {
    if (!user || busy) return;
    if (!state.data?.allowed) {
      setOpen(true);
      return;
    }
    setBusy(true);
    try {
      const threadId = await openDmThread(user.id, userId);
      if (!threadId) throw new Error("Could not open this conversation.");
      await navigate({ to: "/chat/$threadId", params: { threadId } });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not open messages.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <Button
        variant="outline"
        size={compact ? "icon" : "sm"}
        aria-label={`${state.data?.allowed ? "Message" : "Request message from"} ${name}`}
        title={state.data?.allowed ? "Message" : "Request message"}
        disabled={
          busy ||
          state.isLoading ||
          state.isError ||
          (!state.data?.allowed && state.data?.requested)
        }
        onClick={() => void contact()}
      >
        {busy ? <LoaderCircle className="animate-spin" /> : <MessageCircle />}
        {!compact &&
          (state.data?.allowed
            ? "Message"
            : state.data?.requested
              ? "Request sent"
              : "Request message")}
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Message {name}</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            Send a short introduction. You can chat once they accept.
          </p>
          <Textarea
            aria-label="Your introduction"
            placeholder="Say hello…"
            maxLength={500}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            className="min-h-28"
          />
          <div className="flex items-center justify-between">
            <span className="text-xs tabular-nums text-muted-foreground">{body.length}/500</span>
            <Button
              disabled={busy || !body.trim()}
              onClick={async () => {
                setBusy(true);
                try {
                  await request({ data: { userId, body } });
                  setOpen(false);
                  setBody("");
                  await qc.invalidateQueries({ queryKey: ["contact-state"] });
                  toast.success("Message request sent.");
                } catch (e) {
                  toast.error(e instanceof Error ? e.message : "Could not send request.");
                } finally {
                  setBusy(false);
                }
              }}
            >
              Send introduction
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
