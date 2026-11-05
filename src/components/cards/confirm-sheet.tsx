import { useCallback, useRef, useState, type ReactNode } from "react";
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

interface Ask { title: string; body: string; confirm: string }

/**
 * In-app confirm, used instead of window.confirm. The native pop-up takes focus
 * away from the page inside the app wrapper, which can trigger a reload and
 * kick people out mid-purchase.
 */
export function useConfirm(): [ReactNode, (ask: Ask) => Promise<boolean>] {
  const [ask, setAsk] = useState<Ask | null>(null);
  const resolver = useRef<((ok: boolean) => void) | null>(null);

  const confirm = useCallback((next: Ask) => new Promise<boolean>((resolve) => {
    resolver.current = resolve;
    setAsk(next);
  }), []);

  const finish = (ok: boolean) => {
    resolver.current?.(ok);
    resolver.current = null;
    setAsk(null);
  };

  const node = (
    <AlertDialog open={Boolean(ask)} onOpenChange={(open) => { if (!open) finish(false); }}>
      <AlertDialogContent className="max-w-sm">
        <AlertDialogHeader>
          <AlertDialogTitle>{ask?.title}</AlertDialogTitle>
          <AlertDialogDescription>{ask?.body}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel onClick={() => finish(false)}>Not now</AlertDialogCancel>
          <AlertDialogAction onClick={() => finish(true)}>{ask?.confirm}</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
  return [node, confirm];
}
