// Reference-cleaned raster is the current install master; keep the earlier
// vector only for the monochrome fallback. No network/signing/native build.
const fs = require('node:fs/promises');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const Jimp = require('jimp-compact');
async function main() {
  const root = path.resolve(__dirname, '..');
  const source = await fs.readFile(path.join(root, 'assets/brand/seaxx-icon.svg'), 'utf8');
  const mark = source.replace(/\s*<path id="brand-background"[^>]+\/>/, '');
  await fs.writeFile(path.join(root, 'assets/brand/seaxx-mark.svg'), mark);
  const silhouette = mark.slice(mark.indexOf('<g id="sea-ribbon-fish"'), mark.lastIndexOf('</g>') + 4).replace(/fill="[^\"]+"/g, match => match.includes('#58C9D5') ? 'fill="#000000"' : 'fill="#FFFFFF"');
  const mono = `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024"><defs><mask id="fish">${silhouette}</mask></defs><path fill="#FFFFFF" mask="url(#fish)" d="M0 0H1024V1024H0Z"/></svg>`;
  const master = await Jimp.read(path.join(root, 'assets/brand/seaxx-icon-reference.png'));
  if (master.bitmap.width !== master.bitmap.height) throw Error('Expected square reference master');
  for (const [target, size] of [['assets/images/icon.png', 1024], ['assets/brand/seaxx-avatar.png', 256], ['assets/images/favicon.png', 64], ['assets/images/splash-icon.png', 512]]) {
    const image = master.clone().resize(size,size).colorType(2);
    await fs.writeFile(path.join(root,target),await image.getBufferAsync(Jimp.MIME_PNG));
    console.log(`${target}: ${size}×${size} reference master`);
  }
  const foreground = new Jimp(1024,1024,0x00000000);
  foreground.composite(master.clone().resize(800,800),112,112).colorType(6);
  await fs.writeFile(path.join(root,'assets/images/android-icon-foreground.png'),await foreground.getBufferAsync(Jimp.MIME_PNG));
  const images = [['assets/images/android-icon-monochrome.png', mono, 1024]];
  for (const [target, svg, size] of images) {
    const result = spawnSync(process.env.SEAXX_RSVG_BIN || 'rsvg-convert', ['-w', String(size), '-h', String(size)], { input: svg, maxBuffer: 10 * 1024 * 1024 });
    if (result.error) throw result.error;
    if (result.status !== 0) throw Error(result.stderr.toString());
    const image = await Jimp.read(result.stdout);
    if (svg === source) image.colorType(2); // App icons have no alpha channel or baked corner mask.
    await fs.writeFile(path.join(root, target), await image.getBufferAsync(Jimp.MIME_PNG));
    console.log(`${target}: ${size}×${size}`);
  }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
