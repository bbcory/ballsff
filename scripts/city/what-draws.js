// City · what one picture draws, biggest first, and how much of it lands on less than a pixel or off a screen 874 wide (walk-cost.ts, mode "what").
(async () => {
  const T = window.TOWN.town, r = T.r, was = r.renderBufferDirect, got = [];
  r.renderBufferDirect = function (cam, scene, geometry, material, object, group) {
    if (!scene?.isScene || scene.children.length > 1) got.push({ cam, geometry, material, object, group });
    return was.apply(this, arguments);
  };
  await new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok)));
  await new Promise((ok) => setTimeout(ok, 300));
  r.renderBufferDirect = was;
  // (Two pictures or more came through: keep one of each thing.)
  const seen = new Map();
  for (const d of got) seen.set(d.object.uuid + (d.group?.start ?? "") + d.material.uuid, d);
  const out = [];
  const main = got.reduce((a, d) => (d.cam.isPerspectiveCamera ? d.cam : a), null);
  for (const { cam, geometry: g, material: m, object: o, group } of seen.values()) {
    const p = g.attributes.position, ix = g.index;
    if (!p) continue;
    const n = Math.min(ix ? ix.count : p.count, g.drawRange.count, group?.count ?? Infinity), times = o.isInstancedMesh ? o.count : g.isInstancedBufferGeometry ? g.instanceCount : 1;
    const row = { geo: g.type + JSON.stringify(g.parameters ?? "").slice(0, 90), mat: m.name, col: m.color?.getHexString(), box: null, kind: o.isSkinnedMesh ? "person (skinned)" : o.isInstancedMesh ? "instanced" : g.attributes.aLayer ? "material kit" : g.attributes.aDay ? (g.attributes.uv ? "painted faces" : "flat colour") : m.type, tris: Math.round((n / 3) * times), off: 0, tiny: 0, where: {}, name: "" };
    for (let q = o; q; q = q.parent) if (q.name) row.name = q.name + "/" + row.name;
    if (!o.isSkinnedMesh && !o.isInstancedMesh && !g.isInstancedBufferGeometry && cam === main) {
      const e = o.matrixWorld.elements, v = cam.matrixWorldInverse.elements, pr = cam.projectionMatrix.elements;
      const mul = (a, x, y, z) => [a[0] * x + a[4] * y + a[8] * z + a[12], a[1] * x + a[5] * y + a[9] * z + a[13], a[2] * x + a[6] * y + a[10] * z + a[14], a[3] * x + a[7] * y + a[11] * z + a[15]];
      for (let i = 0; i + 2 < n; i += 3) {
        const s = [], w = [0, 0, 0];
        let behind = 0;
        for (let k = 0; k < 3; k++) {
          const j = ix ? ix.getX(i + k) : i + k;
          const a = mul(e, p.getX(j), p.getY(j), p.getZ(j));
          (w[0] += a[0] / 3), (w[1] += a[1] / 3), (w[2] += a[2] / 3);
          const b = mul(v, a[0], a[1], a[2]), c = mul(pr, b[0], b[1], b[2]);
          if (c[3] <= 0.1) behind++;
          else s.push([(c[0] / c[3]) * 437, (c[1] / c[3]) * 201]);
        }
        const [x, y, z] = w;
        const place = y > 25 ? "above 25 ft" : z < -90 || Math.abs(x) > 45 ? "far town" : x > 18 && z > -12 && z < 10 ? "Lou's" : x < -21 && z > -12 && z < 16 ? "THE SHOE WALL" : y < 0.7 ? "ground" : x < -20 ? "left fronts" : x > 22 ? "right side" : "in the street";
        const at = (row.where[place] ??= [0, 0]);
        at[0]++;
        const gone = behind === 3 || (!behind && (s.every((q) => q[0] < -437) || s.every((q) => q[0] > 437) || s.every((q) => q[1] < -201) || s.every((q) => q[1] > 201)));
        const small = !gone && !behind && Math.abs((s[1][0] - s[0][0]) * (s[2][1] - s[0][1]) - (s[2][0] - s[0][0]) * (s[1][1] - s[0][1])) / 2 < 1;
        if (gone) row.off++;
        if (small) row.tiny++;
        if (gone || small) at[1]++;
      }
    }
    g.computeBoundingBox(); const bb = g.boundingBox.clone().applyMatrix4(o.matrixWorld); row.box = [bb.min.x, bb.max.x, bb.min.y, bb.max.y, bb.min.z, bb.max.z].map(Math.round).join(); row.verts = p.count; row.map = m.map?.image?.width; out.push(row);
  }
  out.sort((a, b) => b.tris - a.tris);
  return JSON.stringify({ calls: seen.size, tris: out.reduce((s, x) => s + x.tris, 0), rows: out });
})()
