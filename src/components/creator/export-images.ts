/** Embed already-rendered images so capture never refetches portraits from a CDN. */
export async function embedExportImages(node: HTMLElement): Promise<() => void> {
  const originals: Array<{ image: HTMLImageElement; src: string; srcset: string }> = [];
  const restore = () => {
    for (const { image, src, srcset } of originals) {
      image.src = src;
      if (srcset) image.srcset = srcset;
    }
  };
  try {
    for (const image of node.querySelectorAll("img")) {
      await image.decode();
      if (!image.naturalWidth || !image.naturalHeight) throw new Error("A graphic image has not loaded");
      if (image.currentSrc.startsWith("data:")) continue;
      const canvas = document.createElement("canvas");
      canvas.width = image.naturalWidth;
      canvas.height = image.naturalHeight;
      const context = canvas.getContext("2d");
      if (!context) throw new Error("Image export unavailable");
      context.drawImage(image, 0, 0);
      const embedded = canvas.toDataURL("image/png");
      originals.push({ image, src: image.src, srcset: image.srcset });
      image.removeAttribute("srcset");
      image.src = embedded;
      await image.decode();
    }
    return restore;
  } catch (error) {
    restore();
    throw error;
  }
}