// Deterministic, metadata-free QA fixture. Does not read photos or contact cloud services.
const { writeFileSync } = require('node:fs');
const { resolve } = require('node:path');
const { deflateSync } = require('node:zlib');

if (!process.argv[2]?.endsWith('.png')) throw new Error('Provide a new .png output path.');
const outputPath = resolve(process.argv[2]);
const width = 600;
const height = 600;
const pixels = Buffer.alloc(height * (1 + width * 4));

function rectangle(x, y, w, h, color) {
  for (let row = y; row < y + h; row++) {
    for (let column = x; column < x + w; column++) {
      const offset = row * (1 + width * 4) + 1 + column * 4;
      pixels.set([...color, 255], offset);
    }
  }
}

rectangle(0, 0, width, height, [248, 250, 253]);
rectangle(40, 40, 520, 520, [18, 107, 255]);
rectangle(40, 40, 64, 64, [255, 240, 184]);
rectangle(496, 496, 64, 64, [255, 107, 94]);

const glyphs = {
  Q: ['01110', '10001', '10001', '10001', '10101', '10010', '01101'],
  A: ['01110', '10001', '10001', '11111', '10001', '10001', '10001'],
};
for (const [index, letter] of [...'QA'].entries()) {
  glyphs[letter].forEach((row, y) => [...row].forEach((pixel, x) => {
    if (pixel === '1') rectangle(156 + index * 168 + x * 24, 196 + y * 24, 24, 24, [255, 255, 255]);
  }));
}
rectangle(156, 406, 288, 8, [215, 233, 255]);

function crc32(buffer) {
  let crc = 0xffffffff;
  for (const byte of buffer) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit++) crc = (crc >>> 1) ^ ((crc & 1) ? 0xedb88320 : 0);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const body = Buffer.concat([Buffer.from(type), data]);
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  const checksum = Buffer.alloc(4);
  checksum.writeUInt32BE(crc32(body));
  return Buffer.concat([length, body, checksum]);
}

const header = Buffer.alloc(13);
header.writeUInt32BE(width, 0);
header.writeUInt32BE(height, 4);
header[8] = 8;
header[9] = 6;
const png = Buffer.concat([
  Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
  chunk('IHDR', header),
  chunk('IDAT', deflateSync(pixels)),
  chunk('IEND', Buffer.alloc(0)),
]);
// Refuse to overwrite an existing file, including a previously generated fixture.
writeFileSync(outputPath, png, { flag: 'wx' });
console.log(`${outputPath} (${width} x ${height}, ${png.length} bytes)`);
