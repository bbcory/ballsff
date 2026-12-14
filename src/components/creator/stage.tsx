import { APP_FONT_FACES, fontFaceCss, fontUrl } from "@/lib/app-fonts";
import { PlayerPhoto } from "./player-photo";
import { BrandLogo } from "@/components/brand-logo";
import { GraphicSurface, SocialContent } from "./graphic-surface";
import { useEffect, useRef, useState, type MutableRefObject, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Download, Maximize, X, Eye, EyeOff, RotateCcw, SlidersHorizontal } from "lucide-react";
import { toast } from "sonner";
import { saveImageToPhotos } from "@/lib/median-native";
import { embedExportImages } from "./export-images";
import { DiscordPostButton } from "./discord-post";
export type GraphicFormat = "story" | "portrait" | "square";
/** Final export size per format (1080 wide). */
export const FORMAT_HEIGHT: Record<GraphicFormat, number> = { story: 1920, portrait: 1350, square: 1080 };
export const FORMAT_LABEL: Record<GraphicFormat, string> = { story: "Story · 9:16", portrait: "Feed · 4:5", square: "Square · 1:1" };
const FORMAT_CLASS: Record<GraphicFormat, string> = { story: "creator-story", portrait: "creator-portrait", square: "creator-square" };
let embeddedFonts: Promise<string> | undefined;
function creatorFonts() {
  embeddedFonts ??= (async () => {
    // The app's own font files (lib/app-fonts.ts), same families and weights the export always embedded.
    const wanted = APP_FONT_FACES.filter((f) => (f.family === "Barlow" || f.family === "Bebas Neue" || f.family === "JetBrains Mono"));
    const css = fontFaceCss(fontUrl, wanted);
    const urls = [...new Set(wanted.map((f) => fontUrl(f.file)))];
    let result = css;
    for (const url of urls) { const blob = await (await fetch(url)).blob(); const data = await new Promise<string>((resolve,reject) => { const reader=new FileReader(); reader.onload=() => resolve(String(reader.result)); reader.onerror=reject; reader.readAsDataURL(blob); }); result=result.split(url).join(data); }
    return result;
  })();
  return embeddedFonts;
}
import type { LabPlayer } from "@/lib/lab";
/** iPhone/iPad (including iPadOS reporting as Mac) need warm-up renders before images paint. */
function needsWarmup() { return typeof navigator !== "undefined" && (/iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.userAgent.includes("Mac") && navigator.maxTouchPoints > 1)); }
import { Button } from "@/components/ui/button";

export function BroadcastPlayer({ player, metric = "week", label, onChoose, selected = false }: { player: LabPlayer; metric?: "week" | "value" | "perWeek"; label?: string | undefined; onChoose?: (() => void) | undefined; selected?: boolean }) {
  const content = <><div className="flex items-center justify-between gap-2 border-b border-border pb-2"><span className="text-xs font-bold uppercase text-lab">{player.pos} · {player.team}</span><span className={`text-xs font-bold uppercase ${selected ? "text-dynasty" : "text-muted-foreground"}`}>{selected ? "The pick" : label ?? "Player spotlight"}</span></div><div className="mt-3 flex items-end gap-3"><PlayerPhoto player={player} className="h-32 w-20 shrink-0 sm:h-44 sm:w-36" /><div className="min-w-0 flex-1 pb-2"><h3 className="break-words font-display text-3xl leading-none sm:text-4xl">{player.name}</h3><p className="mt-2 text-xs text-muted-foreground">{player.opp ? `vs ${player.opp}` : "No matchup listed"}{player.injury ? ` · ${player.injury}` : ""}</p></div><div className="shrink-0 pb-2 text-right"><p className="font-display text-5xl text-dynasty">{player[metric].toFixed(1)}</p><p className="text-[10px] uppercase text-muted-foreground">{metric === "week" ? "Projected" : metric === "value" ? "Value / 99" : "ROS / week"}</p></div></div><div className="mt-3 grid grid-cols-3 gap-2 border-t border-border pt-3">{[["Floor",player.floor],["Ceiling",player.ceiling],["Season PPG",player.ppg]].map(([name,value]) => <div key={String(name)}><span className="block font-mono text-lg">{Number(value).toFixed(1)}</span><span className="block text-[10px] uppercase text-muted-foreground">{name}</span></div>)}</div><div className="mt-3 flex flex-wrap justify-between gap-2 text-xs text-muted-foreground"><span>{player.games} recorded games</span><span>ROS value {player.value}/99</span></div>{player.why?.[0] && <p className="mt-3 border-l-2 border-lab pl-2 text-xs text-muted-foreground">{player.why[0]}</p>}</>;
  const classes = `creator-player mb-3 w-full min-w-0 rounded-lg border p-3 text-left ${selected ? "border-dynasty bg-surface-2" : "border-border bg-surface"}`;
  return onChoose ? <Button variant="ghost" aria-label={`Choose ${player.name}`} aria-pressed={selected} onClick={onChoose} className={`${classes} block h-auto whitespace-normal hover:bg-surface-2`}>{content}</Button> : <div className={classes}>{content}</div>;
}

export function CreatorStage({ title, kicker, caption, children, verdict, footer, controls, revealKey, promotion, qr = false, social = false, safe = true, formatValue, onFormatChange, actions, renderRef, onShared, look = "metal", prepare, fitRef }: { /** Runs before every export (layout fitting). */ prepare?: () => Promise<void>; /** Exposes the too-full check to the builder. */ fitRef?: MutableRefObject<(() => boolean) | null>; look?: string; actions?: ReactNode; title: string; kicker: string; caption?: string; children: ReactNode; verdict?: string | null; footer?: string; controls?: ReactNode; revealKey?: string; promotion?: string; qr?: boolean; social?: boolean; safe?: boolean; formatValue?: GraphicFormat; onFormatChange?: (format: GraphicFormat) => void; /** Lets a builder render this stage itself (Save all slides). */ renderRef?: MutableRefObject<(() => Promise<Blob | null>) | null>; /** Called after a successful save to device or post to Discord. */ onShared?: () => void }) {
  const [localFormat, setLocalFormat] = useState<GraphicFormat>("story");
  const format = formatValue ?? localFormat;
  const setFormat = (value: GraphicFormat) => { setLocalFormat(value); onFormatChange?.(value); };
  const [qrImage, setQrImage] = useState<string>();
  useEffect(() => {
    if (!qr) { setQrImage(undefined); return; }
    let active = true;
    import("qrcode").then((module) => module.default.toDataURL("https://bbsports.app", { width: 160, margin: 1, errorCorrectionLevel: "M" })).then((image) => { if (active) setQrImage(image); }).catch(() => { if (active) toast.error("Couldn’t load app QR code"); });
    return () => { active = false; };
  }, [qr]);
  const [full, setFull] = useState(false), [exporting, setExporting] = useState(false);
  const [clean, setClean] = useState(false), [tools, setTools] = useState(false), [revealed, setRevealed] = useState(false), [replay, setReplay] = useState(0);
  useEffect(() => { setRevealed(false); }, [revealKey, verdict]);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!full) return;
    const previous = document.body.style.overflow; document.body.style.overflow = "hidden";
    const close = (e: KeyboardEvent) => { if (e.key === "Escape") { if (clean) setClean(false); else setFull(false); } };
    window.addEventListener("keydown", close);
    return () => { document.body.style.overflow = previous; window.removeEventListener("keydown",close); };
  },[full, clean]);
  /** Render the graphic to its final 1080-wide PNG. Shared by Download and Post to Discord so both send the same image. Null = already explained to the user. */
  /** True when the details don't fit the graphic at the smallest readable size. */
  function tooFull() {
    const node = ref.current; if (!node || !social) return false;
    const content = node.querySelector<HTMLElement>(".social-content");
    const detailsBottom = content?.querySelector<HTMLElement>(".social-content-inner")?.getBoundingClientRect().bottom;
    return node.scrollHeight > node.clientHeight + 2 || Boolean(content && detailsBottom !== undefined && detailsBottom > content.getBoundingClientRect().bottom + 2) || Boolean(node.querySelector(".social-content [role='status']"));
  }
  if (fitRef) fitRef.current = tooFull;
  async function renderPng(): Promise<Blob | null> {
    // The builder switches to a more compact layout first when the post doesn't fit.
    if (prepare) await prepare();
    const node = ref.current; if (!node) return null;
    let restoreImages: (() => void) | undefined;
    try {
      await document.fonts.ready;
      restoreImages = await embedExportImages(node);
      if (qr && !qrImage) throw new Error("QR code is still loading");
      const content = node.querySelector<HTMLElement>(".social-content");
      const details = content?.querySelector<HTMLElement>(".social-content-inner");
      const detailsBottom = details?.getBoundingClientRect().bottom;
      if (social && (node.scrollHeight > node.clientHeight + 2 || (content && detailsBottom !== undefined && detailsBottom > content.getBoundingClientRect().bottom + 2))) { toast.error("This post is too full. Shorten your notes or use fewer players."); return null; }
      const { toBlob } = await import("html-to-image");
      // iOS Safari often paints embedded images only after a warm-up render; prime it there only (other browsers don't need it).
      const exportOptions = { width: node.offsetWidth, height: node.scrollHeight, pixelRatio: 1080 / node.offsetWidth, cacheBust: false, fontEmbedCSS: await creatorFonts(), style: { margin: "0px", marginInline: "0px", maxWidth: "none", width: `${node.offsetWidth}px` }, filter: (el: Node) => !(el instanceof HTMLElement && el.dataset["noexport"] === "true") };
      if (needsWarmup()) { await toBlob(node, exportOptions).catch(() => null); await toBlob(node, exportOptions).catch(() => null); }
      const blob = await toBlob(node, exportOptions);
      restoreImages();
      restoreImages = undefined;
      if (!blob) throw new Error("Export failed");
      const image = await createImageBitmap(blob);
      const canvas = document.createElement("canvas"); canvas.width=1080; canvas.height=FORMAT_HEIGHT[format];
      const ctx=canvas.getContext("2d"); if (!ctx) throw new Error("Export unavailable");
      ctx.fillStyle=getComputedStyle(node).backgroundColor; ctx.fillRect(0,0,canvas.width,canvas.height);
      const scale=Math.min(canvas.width/image.width,canvas.height/image.height);
      ctx.drawImage(image,(canvas.width-image.width*scale)/2,(canvas.height-image.height*scale)/2,image.width*scale,image.height*scale); image.close();
      const finalBlob=await new Promise<Blob|null>((resolve) => canvas.toBlob(resolve,"image/png")); if (!finalBlob) throw new Error("Export failed");
      return finalBlob;
    } catch (error) { console.error("Creator graphic export failed", error); toast.error("Couldn't export this graphic with all its images. Please try again."); return null; } finally { restoreImages?.(); }
  }
  async function download() {
    setExporting(true);
    try {
      const finalBlob = await renderPng(); if (!finalBlob) return;
      const filename=`bb-sports-${format}-${Date.now()}.png`;
      try { if (await saveImageToPhotos(finalBlob)) { toast.success("Saved to your camera roll"); onShared?.(); return; } } catch { /* fall back to browser save */ }
      const file = new File([finalBlob], filename, { type: "image/png" });
      if (navigator.share && (!navigator.canShare || navigator.canShare({ files: [file] }))) {
        try { await navigator.share({ files: [file], title: "BB Sports graphic" }); onShared?.(); return; } catch (e) { if (e instanceof Error && e.name === "AbortError") return; /* fall back */ }
      }
      const url = URL.createObjectURL(finalBlob); const link = document.createElement("a"); link.href=url; link.download=filename; link.click(); URL.revokeObjectURL(url);
      toast.success("Graphic downloaded"); onShared?.();
    } catch (error) { console.error("Creator graphic save failed", error); toast.error("Couldn't save this graphic. Please try again."); } finally { setExporting(false); }
  }
  async function renderForPost() { setExporting(true); try { return await renderPng(); } finally { setExporting(false); } }
  if (renderRef) renderRef.current = renderPng;
  const graphic = <div ref={ref} className={`creator-graphic ${FORMAT_CLASS[format]} ${social ? `social-graphic look-${look} ${safe ? "social-safe" : ""}` : ""} mx-auto flex w-full max-w-[600px] flex-col border border-border bg-background p-4 sm:p-6`}><header className="flex items-center justify-between gap-2 border-b-2 border-lab pb-3"><div className="flex min-w-0 items-center gap-2"><BrandLogo className="h-12 w-12 shrink-0" /><div><span className="block font-display text-2xl">BB <span className="cg-word-gold">SPORTS</span></span><span className="block text-[9px] font-bold uppercase text-lab">Scores · Fantasy · The Lab</span></div></div><span className="font-mono text-[10px] font-semibold text-dynasty">bbsports.app</span></header><p className="social-kicker mt-5 text-xs font-bold uppercase text-dynasty">{kicker}</p><h2 className="social-title mt-2 break-words text-4xl leading-none">{title}</h2>{verdict && revealed && <div key={replay} className="creator-stamp my-3 border-y-2 border-dynasty py-4 text-center font-display text-4xl text-dynasty">{verdict}</div>}{caption && <p className="social-caption mt-3 whitespace-pre-wrap break-words text-sm text-muted-foreground">{caption}</p>}{social ? <SocialContent>{children}</SocialContent> : <div className="social-content my-4 min-h-0 flex-1">{children}</div>}<footer className="mt-auto border-t border-border pt-3">{promotion && <div className="social-promotion mb-2 flex items-center gap-3"><div className="min-w-0 flex-1"><p className="font-display text-xl text-foreground">{promotion}</p><p className="mt-1 font-mono text-sm font-bold text-lab">bbsports.app</p></div>{qr && qrImage && <img decoding="async" src={qrImage} alt="Scan to open BB Sports" className="h-14 w-14 shrink-0 rounded-sm" />}</div>}<p className="text-[10px] text-muted-foreground">{footer ?? "BB Sports projections · Public scoring"}</p></footer></div>;
  const toolbar = <div data-noexport="true" className="flex flex-wrap items-center gap-2 border-b border-border bg-background py-2">
    <select aria-label="Graphic format" value={format} onChange={(e) => setFormat(e.target.value as GraphicFormat)} className="h-9 min-w-0 rounded-md border border-border bg-surface px-2 text-sm">{(Object.keys(FORMAT_LABEL) as GraphicFormat[]).map((f) => <option key={f} value={f}>{FORMAT_LABEL[f]}</option>)}</select>
    <Button variant="outline" size="icon" title="Download PNG / Save to Photos" aria-label="Download PNG" disabled={exporting} onClick={() => void download()}><Download className="h-4 w-4" /></Button>
    {verdict && <><Button size="sm" variant={revealed ? "outline" : "default"} onClick={() => { setRevealed(!revealed); setReplay((n) => n + 1); }}>{revealed ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}{revealed ? "Hide verdict" : "Reveal verdict"}</Button>{revealed && <Button size="icon" variant="ghost" aria-label="Replay verdict" title="Replay verdict" onClick={() => setReplay((n) => n + 1)}><RotateCcw className="h-4 w-4" /></Button>}</>}
    {controls && <Button size="icon" variant={tools ? "secondary" : "ghost"} aria-label="Presentation controls" title="Presentation controls" aria-pressed={tools} onClick={() => setTools(!tools)}><SlidersHorizontal className="h-4 w-4" /></Button>}
    {full ? <><Button variant="ghost" size="icon" title="Clean view" aria-label="Clean view" onClick={() => setClean(true)}><EyeOff className="h-4 w-4" /></Button><Button variant="ghost" size="icon" aria-label="Close presentation" onClick={() => { setFull(false); setClean(false); }}><X className="h-4 w-4" /></Button></> : <Button variant="outline" size="sm" onClick={() => { setFull(true); setClean(false); }}><Maximize className="h-4 w-4" />Present</Button>}
    {tools && controls && <div className="w-full space-y-2 border-t border-border pt-3">{controls}</div>}
  </div>;
  const actionBar = <div data-noexport="true" className="sticky bottom-0 z-10 mx-auto flex max-w-[600px] flex-wrap gap-2 border-t border-border bg-background py-3"><Button disabled={exporting} onClick={() => void download()}><Download className="h-4 w-4" />{exporting ? "Exporting…" : "Download PNG"}</Button><DiscordPostButton render={renderForPost} title={title} caption={caption} disabled={exporting} onPosted={onShared} />{actions}</div>;
  const surface = social ? <GraphicSurface format={format}>{graphic}</GraphicSurface> : graphic;
  return <>{!full && <>{toolbar}{surface}{actionBar}</>}{full && createPortal(<div className="creator-presentation fixed inset-0 z-[100] overflow-y-auto bg-background px-3 pb-[max(1rem,var(--safe-bottom))] pt-[max(0.5rem,var(--safe-top))]" role="dialog" aria-modal="true" aria-label="Creator presentation">
    {!clean && <div className="sticky top-0 z-20 mx-auto mb-3 w-full max-w-[900px]">{toolbar}</div>}
    {clean && <Button variant="ghost" size="icon" className="fixed right-2 top-[max(0.5rem,var(--safe-top))] z-30" aria-label="Show presentation controls" title="Show presentation controls" onClick={() => setClean(false)}><SlidersHorizontal className="h-4 w-4" /></Button>}
    {surface}{!clean && actionBar}
  </div>,document.body)}</>;
}

export function CreatorPlayerDetail({ player, onClose }: { player: LabPlayer | undefined; onClose: () => void }) {
  if (!player) return null;
  return <div className="fixed inset-0 z-[130] overflow-y-auto bg-background px-4 pb-[max(1rem,var(--safe-bottom))] pt-[max(1rem,var(--safe-top))]" role="dialog" aria-modal="true" aria-label={`${player.name} player detail`}><div className="mx-auto max-w-[600px]"><div className="sticky top-0 z-10 mb-3 flex justify-end bg-background"><Button variant="ghost" size="icon" aria-label="Back to presentation" onClick={onClose}><X /></Button></div><BroadcastPlayer player={player} /><div className="grid grid-cols-2 gap-4 border-y border-border py-4"><div><p className="text-xs text-muted-foreground">ROS / week</p><p className="font-mono text-2xl text-lab">{player.perWeek.toFixed(1)}</p></div><div><p className="text-xs text-muted-foreground">Playoff points</p><p className="font-mono text-2xl text-dynasty">{player.playoffTotal.toFixed(1)}</p></div></div>{player.why?.map((why, i) => <p key={i} className="mt-4 border-l-2 border-lab pl-3 text-sm">{why}</p>)}<div className="mt-5 divide-y divide-border">{player.playoff.map((w) => <div key={w.week} className="flex justify-between py-3 text-sm"><span>W{w.week} · {w.opp ?? "BYE"}</span><span className="font-mono">{w.proj.toFixed(1)} pts</span></div>)}</div></div></div>;
}
