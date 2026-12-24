// Checks a JPEG part by part and rebuilds it with only the picture. Extra details, such as where a photo was
// taken, a hidden small copy, or bytes after the end, are left out, whoever sent the photo.

const TABLES = [0xdb, 0xc4, 0xdd]; // Needed to show the picture
const FRAMES = [0xc0, 0xc1, 0xc2]; // Hold the size; the kinds that phones and browsers make
const isExtra = (marker) => (marker >= 0xe0 && marker <= 0xef) || marker === 0xfe;

/** Returns { width, height, data }, or null if this is not a complete JPEG. */
export function cleanJpeg(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 4 || buffer.readUInt16BE(0) !== 0xffd8) return null;
  const kept = [buffer.subarray(0, 2)];
  const found = new Set();
  let size = null;
  let at = 2;
  while (at + 2 <= buffer.length) {
    if (buffer[at] !== 0xff) return null;
    const marker = buffer[at + 1];
    if (marker === 0xff) { at += 1; continue; } // Padding
    if (marker === 0xd9) {
      if (!size || !found.has(0xdb) || !found.has(0xc4) || !found.has(0xda)) return null;
      kept.push(buffer.subarray(at, at + 2));
      return { ...size, data: Buffer.concat(kept) };
    }
    if (at + 4 > buffer.length) return null;
    let end = at + 2 + buffer.readUInt16BE(at + 2);
    if (end < at + 4 || end > buffer.length) return null;

    if (FRAMES.includes(marker)) {
      if (size || end < at + 9) return null;
      size = { height: buffer.readUInt16BE(at + 5), width: buffer.readUInt16BE(at + 7) };
      if (size.width === 0 || size.height === 0) return null;
    } else if (marker === 0xda) {
      if (!size) return null;
      const start = end;
      // The picture itself runs until the next real marker. FF00 and FFD0 to FFD7 belong to the picture.
      while (end + 1 < buffer.length && !(buffer[end] === 0xff && buffer[end + 1] !== 0 && !(buffer[end + 1] >= 0xd0 && buffer[end + 1] <= 0xd7))) end += 1;
      if (end === start || end + 1 >= buffer.length) return null;
    } else if (!TABLES.includes(marker) && !isExtra(marker)) return null;

    if (!isExtra(marker)) {
      kept.push(buffer.subarray(at, end));
      found.add(marker);
    }
    at = end;
  }
  return null;
}
