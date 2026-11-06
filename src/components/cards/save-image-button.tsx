import { useState } from "react";
import { Download, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";

/** Save a canvas image through the share sheet (phone) or a download (desktop). */
export function SaveImageButton({ make, filename, title, label = "Save image", className = "" }: {
  make: () => Promise<Blob | null>;
  filename: string;
  title: string;
  label?: string;
  className?: string;
}) {
  const [busy, setBusy] = useState(false);
  return (
    <Button
      type="button"
      variant="secondary"
      className={className}
      disabled={busy}
      onClick={async () => {
        setBusy(true);
        try {
          const blob = await make();
          if (!blob) throw new Error("no image");
          const { shareImage } = await import("@/lib/story-card");
          await shareImage(blob, filename, title);
        } catch {
          toast.error("Couldn't make the image. Try again.");
        } finally {
          setBusy(false);
        }
      }}
    >
      {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />} {label}
    </Button>
  );
}

