// Old beside new, from what film.ts saved: cut.html?c=jumper,layup saves the joined frames to shots/film/cut/.
// &sheet=1 lays 12 moments of each out as one picture instead (shots/film/sheet-<c>).
const q = new URLSearchParams(location.search), names = (q.get("c") ?? "jumper").split(","), sheet = q.has("sheet");
const SAY: Record<string, string> = { stand: "Standing", run: "Walk, run, cut, stop", guard: "Defensive stance", slide: "Defensive slide", dribble: "Dribble", cross: "Crossover, between the legs, behind the back", spin: "Spin move", jumper: "Jump shot", ft: "Free throw", layup: "Layup", dunk: "Dunk", dunk2: "Two-hand dunk", pass: "Pass", catch: "Catch" };
const dir = "/@fs/C:/Users/User/Desktop/BB Players/animations/source/shots/film";
const img = async (p: string) => { const r = await fetch(`${dir}/${p}.png`); return r.ok && r.headers.get("content-type")?.includes("image") ? createImageBitmap(await r.blob()) : null; };
const cv = document.getElementById("c") as HTMLCanvasElement, g = cv.getContext("2d")!;
const save = async (name: string) => { const b = await new Promise<Blob>((ok) => cv.toBlob((x) => ok(x!))); await fetch(`/shot?name=film/${name}`, { method: "POST", body: b }); };
const [W, H, T] = [560, 520, 56]; let n = 0;
for (const c of names) {
  const f: [ImageBitmap | null, ImageBitmap | null][] = [];
  for (let i = 0; ; i++) { const p = String(i).padStart(4, "0"), a = await Promise.all([img(`old/${c}/${p}`), img(`new/${c}/${p}`)]); if (!a[0] || !a[1]) break; f.push(a); }
  if (sheet) {
    const k = Number(q.get("k") ?? 12), w = 168, h = 156, a = Number(q.get("f") ?? 0), b = Number(q.get("t") ?? 1); cv.width = w * k; cv.height = h * 2;
    for (let i = 0; i < k; i++) { const x = f[Math.floor((a + ((b - a) * i) / (k - 1)) * (f.length - 1))]!; x.forEach((m, j) => g.drawImage(m!, 60, 40, 440, 440 * (h / w), i * w, j * h, w, h)); }
    await save(`sheet-${c}`); continue;
  }
  cv.width = W * 2 + 4; cv.height = H + T;
  const hold = f.length < 100 ? 2 : 1;
  for (let r = 0; r < hold; r++) for (const [a, b] of f) {
    g.fillStyle = "#14161a"; g.fillRect(0, 0, cv.width, cv.height); g.drawImage(a!, 0, T); g.drawImage(b!, W + 4, T);
    g.font = "600 24px system-ui"; g.textBaseline = "middle"; g.fillStyle = "#9aa1ab"; g.textAlign = "left"; g.fillText("Before", 18, T / 2); g.fillStyle = "#ffffff"; g.textAlign = "right"; g.fillText("Now", cv.width - 18, T / 2); g.textAlign = "center"; g.fillText(SAY[c] ?? c, cv.width / 2, T / 2);
    await save(`cut/${String(n++).padStart(5, "0")}`);
  }
}
document.title = `done ${n}`;
