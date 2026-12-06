import { deflateSync } from "node:zlib";

// Colored, translucent test frames; independent of private exercise assets.
export function spriteSheet(frameWidth = 543, frameHeight = 724, frameCount = 4) {
  function chunk(type, data) {
    const name = Buffer.from(type);
    const bytes = Buffer.concat([name, data]);
    let crc = 0xffffffff;
    for (const byte of bytes) {
      crc ^= byte;
      for (let bit = 0; bit < 8; bit++) crc = (crc >>> 1) ^ ((crc & 1) ? 0xedb88320 : 0);
    }
    const header = Buffer.alloc(4);
    header.writeUInt32BE(data.length);
    const checksum = Buffer.alloc(4);
    checksum.writeUInt32BE((crc ^ 0xffffffff) >>> 0);
    return Buffer.concat([header, bytes, checksum]);
  }
  const width = frameWidth * frameCount;
  const row = Buffer.alloc(width * 4 + 1);
  const colors = [[255, 0, 0, 128], [0, 255, 0, 128], [0, 0, 255, 128], [255, 255, 0, 128]];
  for (let x = 0; x < width; x++) row.set(colors[Math.floor(x / frameWidth) % colors.length], 1 + x * 4);
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(frameHeight, 4);
  header[8] = 8;
  header[9] = 6;
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", header),
    chunk("IDAT", deflateSync(Buffer.concat(Array.from({ length: frameHeight }, () => row)))),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}
