/**
 * City · numbers worked out once and kept by the app's own window, for as long as the app is open. The town's page is thrown away every
 * time he leaves it (lib/park/town.ts), and coming back worked them all out again. Only plain bytes, and every one a copy made with the
 * holding window's own makings: anything of this page's held there would keep the whole dead page. An update of the app loads it anew,
 * so nothing here is ever of an older code. Without a window around it, or a strange one: worked out each time, as before.
 */
type Holder = { Map: MapConstructor; Uint8Array: Uint8ArrayConstructor; Array: ArrayConstructor; BB_KEPT?: Map<string, Uint8Array[]> };

export function kept(key: string, make: () => Uint8Array[], win: { parent?: unknown } = globalThis as { parent?: unknown }): Uint8Array[] {
  let store: Map<string, Uint8Array[]> | null = null, holder: Holder | null = null;
  try {
    holder = win.parent && win.parent !== win ? (win.parent as Holder) : null;
    if (holder) store = holder.BB_KEPT ??= new holder.Map<string, Uint8Array[]>();
  } catch {
    store = null;
  }
  const had = store?.get(key);
  if (had) return had.map((a) => new Uint8Array(a));
  const made = make();
  if (store && holder) {
    const copies = new holder.Array<Uint8Array>();
    for (const a of made) {
      const c = new holder.Uint8Array(a.length);
      c.set(a);
      copies.push(c);
    }
    store.set(key, copies);
  }
  return made;
}
