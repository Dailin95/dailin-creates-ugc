// Saca solo la pista de audio (AAC) de un .mov/.mp4 y la devuelve como ADTS.
// Así el navegador no tiene que decodificar todo el video (los .mov de iPhone pesan mucho).

type Box = { type: string; start: number; end: number; body: number };

function kids(dv: DataView, start: number, end: number): Box[] {
  const out: Box[] = [];
  let p = start;
  while (p + 8 <= end) {
    let size = dv.getUint32(p);
    const type = String.fromCharCode(dv.getUint8(p + 4), dv.getUint8(p + 5), dv.getUint8(p + 6), dv.getUint8(p + 7));
    let hdr = 8;
    if (size === 1) {
      size = Number(dv.getBigUint64(p + 8));
      hdr = 16;
    } else if (size === 0) size = end - p;
    if (size < hdr || p + size > end) break;
    out.push({ type, start: p, end: p + size, body: p + hdr });
    p += size;
  }
  return out;
}
const find = (dv: DataView, b: Box, type: string, skip = 0) => kids(dv, b.body + skip, b.end).find((k) => k.type === type);

function cc(dv: DataView, p: number) {
  return String.fromCharCode(dv.getUint8(p), dv.getUint8(p + 1), dv.getUint8(p + 2), dv.getUint8(p + 3));
}

function readDesc(dv: DataView, p: number): { tag: number; body: number; len: number } {
  const tag = dv.getUint8(p++);
  let len = 0;
  for (let i = 0; i < 4; i++) {
    const b = dv.getUint8(p++);
    len = (len << 7) | (b & 0x7f);
    if (!(b & 0x80)) break;
  }
  return { tag, body: p, len };
}

/** AudioSpecificConfig dentro de 'esds' (busca el box en cualquier parte de la entrada de audio). */
function findConfig(dv: DataView, from: number, to: number): Uint8Array | null {
  for (let p = from; p + 8 < to; p++) {
    if (cc(dv, p) !== 'esds') continue;
    let q = p + 4 + 4; // tipo + version/flags
    const es = readDesc(dv, q);
    if (es.tag !== 3) continue;
    q = es.body + 3; // ES_ID + flags
    const dc = readDesc(dv, q);
    if (dc.tag !== 4) continue;
    q = dc.body + 13; // objectType, streamType, buffer, bitrates
    const ds = readDesc(dv, q);
    if (ds.tag !== 5) continue;
    return new Uint8Array(dv.buffer, dv.byteOffset + ds.body, ds.len);
  }
  return null;
}

export function extractAdts(buf: ArrayBuffer): ArrayBuffer | null {
  try {
    const dv = new DataView(buf);
    const top = kids(dv, 0, buf.byteLength);
    const moov = top.find((b) => b.type === 'moov');
    if (!moov) return null;
    for (const trak of kids(dv, moov.body, moov.end).filter((b) => b.type === 'trak')) {
      const mdia = find(dv, trak, 'mdia');
      if (!mdia) continue;
      const hdlr = find(dv, mdia, 'hdlr');
      if (!hdlr || cc(dv, hdlr.body + 8) !== 'soun') continue;
      const minf = find(dv, mdia, 'minf');
      const stbl = minf && find(dv, minf, 'stbl');
      if (!stbl) continue;
      const stsd = find(dv, stbl, 'stsd');
      const stsz = find(dv, stbl, 'stsz');
      const stsc = find(dv, stbl, 'stsc');
      const stco = find(dv, stbl, 'stco');
      const co64 = find(dv, stbl, 'co64');
      if (!stsd || !stsz || !stsc || !(stco || co64)) continue;
      if (cc(dv, stsd.body + 12) !== 'mp4a') return null; // no es AAC
      const cfg = findConfig(dv, stsd.body + 8, stsd.end);
      if (!cfg || cfg.length < 2) return null;
      const objType = cfg[0] >> 3;
      const freq = ((cfg[0] & 7) << 1) | (cfg[1] >> 7);
      const chan = (cfg[1] >> 3) & 15;
      if (objType < 1 || objType > 4 || freq > 12 || chan < 1) return null;

      const fixed = dv.getUint32(stsz.body + 4);
      const count = dv.getUint32(stsz.body + 8);
      const sizeOf = (i: number) => (fixed ? fixed : dv.getUint32(stsz.body + 12 + i * 4));
      const nChunks = dv.getUint32((stco ?? co64)!.body + 4);
      const offOf = (i: number) => (stco ? dv.getUint32(stco.body + 8 + i * 4) : Number(dv.getBigUint64(co64!.body + 8 + i * 8)));
      const nStsc = dv.getUint32(stsc.body + 4);

      const out = new Uint8Array(buf.byteLength > 0 ? Math.min(buf.byteLength, count * 7 + sumSizes(count, sizeOf)) : 0);
      let w = 0;
      let sample = 0;
      for (let e = 0; e < nStsc; e++) {
        const first = dv.getUint32(stsc.body + 8 + e * 12);
        const per = dv.getUint32(stsc.body + 12 + e * 12);
        const last = e + 1 < nStsc ? dv.getUint32(stsc.body + 8 + (e + 1) * 12) - 1 : nChunks;
        for (let c = first; c <= last && sample < count; c++) {
          let off = offOf(c - 1);
          for (let s = 0; s < per && sample < count; s++, sample++) {
            const size = sizeOf(sample);
            const len = size + 7;
            out[w++] = 0xff;
            out[w++] = 0xf1;
            out[w++] = ((objType - 1) << 6) | (freq << 2) | (chan >> 2);
            out[w++] = ((chan & 3) << 6) | (len >> 11);
            out[w++] = (len >> 3) & 0xff;
            out[w++] = ((len & 7) << 5) | 0x1f;
            out[w++] = 0xfc;
            out.set(new Uint8Array(buf, off, size), w);
            w += size;
            off += size;
          }
        }
      }
      return out.slice(0, w).buffer;
    }
    return null;
  } catch {
    return null;
  }
}

function sumSizes(count: number, sizeOf: (i: number) => number) {
  let t = 0;
  for (let i = 0; i < count; i++) t += sizeOf(i);
  return t;
}
