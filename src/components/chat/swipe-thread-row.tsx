import { useRef, useState, type ReactNode } from "react";
import { Trash2 } from "lucide-react";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

const REVEAL = 84;

/** Swipe right to reveal a delete action; deleting hides the chat for you only after a confirmation. */
export function SwipeThreadRow({
  title,
  onOpen,
  onDelete,
  children,
}: {
  title: string;
  onOpen: () => void;
  onDelete: () => Promise<void> | void;
  children: ReactNode;
}) {
  const [dx, setDx] = useState(0);
  const [confirm, setConfirm] = useState(false);
  const start = useRef<{ x: number; y: number; base: number } | null>(null);
  const moved = useRef(false);
  const horizontal = useRef<boolean | null>(null);

  return (
    <div className="relative overflow-hidden">
      <button
        type="button"
        aria-label={`Delete chat with ${title}`}
        onClick={() => setConfirm(true)}
        className="absolute inset-y-0 left-0 flex items-center justify-center bg-destructive text-destructive-foreground"
        style={{ width: REVEAL }}
      >
        <Trash2 className="h-5 w-5" />
      </button>
      <div
        role="button"
        tabIndex={0}
        onKeyDown={(e) => { if (e.key === "Enter") onOpen(); }}
        onTouchStart={(e) => {
          const t = e.touches[0]!;
          start.current = { x: t.clientX, y: t.clientY, base: dx };
          moved.current = false;
          horizontal.current = null;
        }}
        onTouchMove={(e) => {
          const s = start.current;
          if (!s) return;
          const t = e.touches[0]!;
          const ddx = t.clientX - s.x;
          const ddy = t.clientY - s.y;
          if (horizontal.current === null && (Math.abs(ddx) > 8 || Math.abs(ddy) > 8)) horizontal.current = Math.abs(ddx) > Math.abs(ddy);
          if (!horizontal.current) return;
          moved.current = true;
          setDx(Math.max(0, Math.min(REVEAL + 20, s.base + ddx)));
        }}
        onTouchEnd={() => {
          start.current = null;
          setDx((v) => (v > REVEAL / 2 ? REVEAL : 0));
        }}
        onClick={() => {
          if (moved.current) return;
          if (dx > 0) { setDx(0); return; }
          onOpen();
        }}
        className="relative flex w-full cursor-pointer items-center gap-3 bg-background px-1 py-2.5 text-left transition-transform duration-150 active:bg-surface-1"
        style={{ transform: `translateX(${dx}px)` }}
      >
        {children}
      </div>

      <AlertDialog open={confirm} onOpenChange={(o) => { setConfirm(o); if (!o) setDx(0); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this chat?</AlertDialogTitle>
            <AlertDialogDescription>
              The conversation with {title} disappears from your list. They keep their copy, and a new message will bring it back.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={() => void onDelete()} className="bg-destructive text-destructive-foreground">Delete</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
