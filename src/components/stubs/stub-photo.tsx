/** One photo per stub: add, view, replace, remove. Private to you (signed link). */
import { useEffect, useRef, useState } from "react";
import { Camera, Trash2 } from "lucide-react";
import { toast } from "sonner";

import { supabase } from "@/integrations/supabase/client";
import { setStubPhoto } from "@/lib/stubs.functions";

async function shrink(file: File, max = 1600): Promise<Blob> {
  const bmp = await createImageBitmap(file);
  const s = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const c = document.createElement("canvas");
  c.width = Math.round(bmp.width * s); c.height = Math.round(bmp.height * s);
  c.getContext("2d")?.drawImage(bmp, 0, 0, c.width, c.height);
  bmp.close();
  return await new Promise<Blob>((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error("Could not read that photo"))), "image/jpeg", 0.85));
}

export function StubPhoto({ stubId, userId, path, onChange }: { stubId: string; userId: string; path: string | null; onChange: () => void }) {
  const [url, setUrl] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const file = useRef<HTMLInputElement | null>(null);
  useEffect(() => {
    let on = true;
    if (!path) { setUrl(null); return; }
    void supabase.storage.from("stub-photos").createSignedUrl(path, 3600).then(({ data }) => { if (on) setUrl(data?.signedUrl ?? null); });
    return () => { on = false; };
  }, [path]);
  const pick = async (f: File) => {
    setBusy(true);
    try {
      const blob = await shrink(f);
      const p = `${userId}/${stubId}-${Date.now()}.jpg`;
      const { error } = await supabase.storage.from("stub-photos").upload(p, blob, { contentType: "image/jpeg" });
      if (error) throw new Error("Photo upload failed.");
      await setStubPhoto({ data: { id: stubId, path: p } });
      onChange();
    } catch (e) { toast.error(e instanceof Error ? e.message : "Couldn't add that photo."); }
    finally { setBusy(false); }
  };
  const remove = async () => {
    setBusy(true);
    try { await setStubPhoto({ data: { id: stubId, path: null } }); onChange(); }
    catch (e) { toast.error(e instanceof Error ? e.message : "Couldn't remove it."); }
    finally { setBusy(false); }
  };
  return (
    <section className="mt-3 overflow-hidden rounded-xl border border-border bg-surface-1">
      <input ref={file} type="file" accept="image/*" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) void pick(f); e.target.value = ""; }} />
      {url ? (
        <div className="relative">
          <img decoding="async" src={url} alt="Your photo from the game" className="max-h-96 w-full object-cover" />
          <div className="absolute right-2 top-2 flex gap-1.5">
            <button type="button" disabled={busy} onClick={() => file.current?.click()} className="flex h-8 items-center gap-1 rounded-full bg-background/80 px-2.5 text-[11px] font-semibold"><Camera className="h-3.5 w-3.5" />Replace</button>
            <button type="button" disabled={busy} onClick={() => void remove()} aria-label="Remove photo" className="flex h-8 w-8 items-center justify-center rounded-full bg-background/80"><Trash2 className="h-3.5 w-3.5" /></button>
          </div>
        </div>
      ) : (
        <button type="button" disabled={busy} onClick={() => file.current?.click()} className="flex w-full items-center justify-center gap-2 px-3 py-4 text-[13px] font-semibold text-muted-foreground">
          <Camera className="h-4 w-4" />{busy ? "Uploading…" : "Add a photo from the game"}
        </button>
      )}
    </section>
  );
}
