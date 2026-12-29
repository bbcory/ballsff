import { useEffect, useState } from "react";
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

export type ConfirmOptions = {
  title: string;
  description?: string | undefined;
  confirmLabel?: string | undefined;
  cancelLabel?: string | undefined;
  destructive?: boolean | undefined;
  /** Staying is the thing to do: that button is the big one, leaving is the quiet one under it. */
  keepBig?: boolean | undefined;
};

type Pending = ConfirmOptions & { resolve: (ok: boolean) => void };

let show: ((p: Pending) => void) | null = null;

/**
 * In-app replacement for window.confirm. The native dialog looks nothing like
 * the app and some WebViews (Median) suppress it, so the button silently did
 * nothing. Resolves false when the host isn't mounted.
 */
export function askConfirm(opts: ConfirmOptions): Promise<boolean> {
  return new Promise((resolve) => {
    if (!show) {
      resolve(false);
      return;
    }
    show({ ...opts, resolve });
  });
}

/** Mounted once in the root layout. */
export function ConfirmHost() {
  const [pending, setPending] = useState<Pending | null>(null);
  useEffect(() => {
    show = (p) =>
      setPending((cur) => {
        cur?.resolve(false);
        return p;
      });
    return () => {
      show = null;
    };
  }, []);
  const close = (ok: boolean) => {
    pending?.resolve(ok);
    setPending(null);
  };
  return (
    <AlertDialog open={pending !== null} onOpenChange={(o) => { if (!o) close(false); }}>
      <AlertDialogContent className={pending?.keepBig ? "bb-leave max-w-[20rem] rounded-xl" : "max-w-[20rem] rounded-xl"}>
        <AlertDialogHeader>
          <AlertDialogTitle>{pending?.title}</AlertDialogTitle>
          {pending?.description ? <AlertDialogDescription>{pending.description}</AlertDialogDescription> : null}
        </AlertDialogHeader>
        <AlertDialogFooter className={pending?.keepBig ? "flex-col gap-2 sm:flex-col sm:space-x-0" : "flex-row justify-end gap-2"}>
          <AlertDialogCancel className={pending?.keepBig ? "bb-leave-keep mt-0 h-12 w-full border-transparent bg-primary text-base font-bold text-primary-foreground hover:bg-primary/90 hover:text-primary-foreground" : "mt-0"} onClick={() => close(false)}>{pending?.cancelLabel ?? "Cancel"}</AlertDialogCancel>
          <AlertDialogAction
            className={pending?.keepBig ? "w-full bg-transparent text-muted-foreground shadow-none hover:bg-surface-2" : pending?.destructive ? "bg-destructive text-destructive-foreground hover:bg-destructive/90" : undefined}
            onClick={() => close(true)}
          >
            {pending?.confirmLabel ?? "Confirm"}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
