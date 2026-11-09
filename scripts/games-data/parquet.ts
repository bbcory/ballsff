/**
 * Minimal Parquet reader for the games-data build (flat schemas only).
 * Supports PLAIN and dictionary encodings, data pages v1 and v2, and
 * uncompressed / gzip / zstd codecs — enough for the sportsleader-data files.
 * Build-time only: never imported by the app.
 */
import { gunzipSync } from "node:zlib";

type TVal = number | bigint | boolean | Uint8Array | TStruct | TVal[];
interface TStruct {
  [field: number]: TVal;
}

class Compact {
  pos: number;
  constructor(
    private buf: Uint8Array,
    pos = 0,
  ) {
    this.pos = pos;
  }
  byte() {
    return this.buf[this.pos++]!;
  }
  varint(): number {
    let shift = 0;
    let out = 0;
    for (;;) {
      const b = this.byte();
      out += (b & 0x7f) * 2 ** shift;
      if (!(b & 0x80)) return out;
      shift += 7;
    }
  }
  varbig(): bigint {
    let shift = 0n;
    let out = 0n;
    for (;;) {
      const b = this.byte();
      out |= BigInt(b & 0x7f) << shift;
      if (!(b & 0x80)) return out;
      shift += 7n;
    }
  }
  zig(): number {
    const v = this.varint();
    return v % 2 === 0 ? v / 2 : -(v + 1) / 2;
  }
  zigBig(): bigint {
    const v = this.varbig();
    return (v >> 1n) ^ -(v & 1n);
  }
  value(type: number): TVal {
    switch (type) {
      case 1:
        return true;
      case 2:
        return false;
      case 3:
        return this.byte();
      case 4:
      case 5:
        return this.zig();
      case 6:
        return this.zigBig();
      case 7: {
        const v = new DataView(this.buf.buffer, this.buf.byteOffset + this.pos, 8).getFloat64(0, true);
        this.pos += 8;
        return v;
      }
      case 8: {
        const n = this.varint();
        const v = this.buf.subarray(this.pos, this.pos + n);
        this.pos += n;
        return v;
      }
      case 9:
      case 10: {
        const h = this.byte();
        let size = h >> 4;
        if (size === 15) size = this.varint();
        const et = h & 15;
        const out: TVal[] = [];
        for (let i = 0; i < size; i++) out.push(et === 1 || et === 2 ? this.byte() === 1 : this.value(et));
        return out;
      }
      case 11: {
        const size = this.varint();
        if (size === 0) return [];
        const kv = this.byte();
        const out: TVal[] = [];
        for (let i = 0; i < size; i++) out.push([this.value(kv >> 4), this.value(kv & 15)]);
        return out;
      }
      case 12:
        return this.struct();
      default:
        throw new Error(`parquet: unknown thrift type ${type}`);
    }
  }
  struct(): TStruct {
    const out: TStruct = {};
    let last = 0;
    for (;;) {
      const h = this.byte();
      if (h === 0) return out;
      const type = h & 15;
      const delta = h >> 4;
      const id = delta ? last + delta : this.zig();
      last = id;
      out[id] = this.value(type);
    }
  }
}

const num = (v: TVal | undefined) => (typeof v === "bigint" ? Number(v) : typeof v === "number" ? v : 0);
const text = new TextDecoder();

function decompress(codec: number, data: Uint8Array, size: number): Uint8Array {
  if (codec === 0) return data;
  if (codec === 2) return gunzipSync(data);
  if (codec === 6) return Bun.zstdDecompressSync(data);
  throw new Error(`parquet: codec ${codec} not supported`);
}

/** RLE / bit-packed hybrid. */
function hybrid(buf: Uint8Array, start: number, end: number, bitWidth: number, count: number): number[] {
  const r = new Compact(buf, start);
  const out: number[] = [];
  const bytes = Math.ceil(bitWidth / 8);
  while (out.length < count && r.pos < end) {
    const h = r.varint();
    if (h & 1) {
      const n = (h >> 1) * 8;
      let bit = 0;
      const base = r.pos;
      for (let i = 0; i < n; i++) {
        let v = 0;
        for (let b = 0; b < bitWidth; b++, bit++) if (buf[base + (bit >> 3)]! & (1 << (bit & 7))) v |= 1 << b;
        out.push(v);
      }
      r.pos = base + (n * bitWidth) / 8;
    } else {
      let v = 0;
      for (let b = 0; b < bytes; b++) v |= r.byte() << (8 * b);
      for (let i = h >> 1; i > 0; i--) out.push(v);
    }
  }
  out.length = Math.min(out.length, count);
  return out;
}

type Cell = number | string | boolean | null;

function plain(buf: Uint8Array, pos: number, type: number, count: number, typeLen: number): Cell[] {
  const dv = new DataView(buf.buffer, buf.byteOffset);
  const out: Cell[] = [];
  for (let i = 0; i < count; i++) {
    switch (type) {
      case 0:
        out.push(!!(buf[pos + (i >> 3)]! & (1 << (i & 7))));
        break;
      case 1:
        out.push(dv.getInt32(pos, true));
        pos += 4;
        break;
      case 2:
        out.push(Number(dv.getBigInt64(pos, true)));
        pos += 8;
        break;
      case 4:
        out.push(dv.getFloat32(pos, true));
        pos += 4;
        break;
      case 5:
        out.push(dv.getFloat64(pos, true));
        pos += 8;
        break;
      case 6: {
        const n = dv.getInt32(pos, true);
        out.push(text.decode(buf.subarray(pos + 4, pos + 4 + n)));
        pos += 4 + n;
        break;
      }
      case 7:
        out.push(text.decode(buf.subarray(pos, pos + typeLen)));
        pos += typeLen;
        break;
      default:
        throw new Error(`parquet: physical type ${type} not supported`);
    }
  }
  return out;
}

/** Reads a flat Parquet file into row objects. */
export function readParquet(file: Uint8Array): Record<string, Cell>[] {
  const len = new DataView(file.buffer, file.byteOffset).getInt32(file.length - 8, true);
  const meta = new Compact(file, file.length - 8 - len).struct();
  const schema = (meta[2] as TStruct[]).slice(1);
  const cols = schema.map((s) => ({ name: text.decode(s[4] as Uint8Array), type: num(s[1]), typeLen: num(s[2]), optional: num(s[3]) === 1, date: num(s[6]) === 6 }));
  const rows: Record<string, Cell>[] = [];
  for (const rg of meta[4] as TStruct[]) {
    const nRows = num(rg[3]);
    const base = rows.length;
    for (let i = 0; i < nRows; i++) rows.push({});
    (rg[1] as TStruct[]).forEach((cc, ci) => {
      const md = cc[3] as TStruct;
      const col = cols[ci]!;
      const codec = num(md[4]);
      const total = num(md[5]);
      let pos = md[11] !== undefined ? num(md[11]) : num(md[9]);
      let dict: Cell[] = [];
      let got = 0;
      while (got < total) {
        const r = new Compact(file, pos);
        const ph = r.struct();
        const csize = num(ph[3]);
        const usize = num(ph[2]);
        const body = file.subarray(r.pos, r.pos + csize);
        pos = r.pos + csize;
        const ptype = num(ph[1]);
        if (ptype === 2) {
          const dh = ph[7] as TStruct;
          dict = plain(decompress(codec, body, usize), 0, col.type, num(dh[1]), col.typeLen);
          continue;
        }
        let data: Uint8Array;
        let p = 0;
        let defs: number[] | null = null;
        let nVals: number;
        let enc: number;
        if (ptype === 0) {
          const dh = ph[5] as TStruct;
          nVals = num(dh[1]);
          enc = num(dh[2]);
          data = decompress(codec, body, usize);
          if (col.optional) {
            const dl = new DataView(data.buffer, data.byteOffset).getInt32(0, true);
            defs = hybrid(data, 4, 4 + dl, 1, nVals);
            p = 4 + dl;
          }
        } else if (ptype === 3) {
          const dh = ph[8] as TStruct;
          nVals = num(dh[1]);
          enc = num(dh[4]);
          const dlen = num(dh[5]);
          const rlen = num(dh[6]);
          if (col.optional) defs = hybrid(body, rlen, rlen + dlen, 1, nVals);
          const rest = body.subarray(rlen + dlen);
          data = dh[7] === false ? rest : decompress(codec, rest, usize - rlen - dlen);
        } else continue;
        const present = defs ? defs.reduce((a, d) => a + d, 0) : nVals;
        let vals: Cell[];
        if (enc === 0) vals = plain(data, p, col.type, present, col.typeLen);
        else if (enc === 2 || enc === 8) {
          const bw = data[p]!;
          vals = hybrid(data, p + 1, data.length, bw, present).map((k) => dict[k] ?? null);
        } else throw new Error(`parquet: encoding ${enc} not supported (${col.name})`);
        let vi = 0;
        for (let i = 0; i < nVals; i++) {
          let v: Cell = defs && !defs[i] ? null : (vals[vi++] ?? null);
          if (col.date && typeof v === "number") v = new Date(v * 86400000).toISOString().slice(0, 10);
          rows[base + got + i]![col.name] = v;
        }
        got += nVals;
      }
    });
  }
  return rows;
}
