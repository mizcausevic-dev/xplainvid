// A plain, uncompressed ZIP file: enough to hand over several finished videos in one download.
const TABLE = Uint32Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
export function crc32(bytes) { let c = 0xffffffff; for (let i = 0; i < bytes.length; i++) c = TABLE[(c ^ bytes[i]) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; }

/** zip([{ name, blob }]) resolves to a Blob. Files are stored as they are; MP4 and PNG do not get smaller anyway. */
export async function zip(files) {
  const body = [], index = []; let at = 0;
  const head = (sig, size, set) => { const b = new Uint8Array(size), v = new DataView(b.buffer); v.setUint32(0, sig, true); set(v); return b; };
  for (const f of files) {
    const name = new TextEncoder().encode(f.name), crc = crc32(new Uint8Array(await f.blob.arrayBuffer())), n = f.blob.size, offset = at;
    // both headers share these fields, 2 bytes apart: version, UTF-8 names, stored, 1 January 1980, sum, sizes, name length
    const shared = (v, o) => { v.setUint16(o, 20, true); v.setUint16(o + 2, 0x0800, true); v.setUint16(o + 8, 0x0021, true); v.setUint32(o + 10, crc, true); v.setUint32(o + 14, n, true); v.setUint32(o + 18, n, true); v.setUint16(o + 22, name.length, true); };
    body.push(head(0x04034b50, 30, (v) => shared(v, 4)), name, f.blob); at += 30 + name.length + n;
    index.push(head(0x02014b50, 46, (v) => { v.setUint16(4, 20, true); shared(v, 6); v.setUint32(42, offset, true); }), name);
  }
  const size = index.reduce((a, b) => a + b.length, 0);
  return new Blob([...body, ...index, head(0x06054b50, 22, (v) => { v.setUint16(8, files.length, true); v.setUint16(10, files.length, true); v.setUint32(12, size, true); v.setUint32(16, at, true); })], { type: 'application/zip' });
}
