import { readFile, writeFile } from 'node:fs/promises';

// Official Mercor SVGs include a presentation background and generous margins.
// Remove only that root rectangle, crop to the artwork, and preserve every logo
// path, gradient, opacity and clip path. Bounds include a 0.2-unit antialias pad.
const logos = [
  ['mercor-logotype-white.svg', 'mercor-lockup-white.svg', [120.231074, 99.763179, 749.609443, 143.117479]],
  ['mercor-logotype-black.svg', 'mercor-lockup-color.svg', [119.799868, 99.800287, 750.040649, 143.400138]]
];
for (const [source, target, bounds] of logos) {
  const original = await readFile(new URL(`../public/brand/${source}`, import.meta.url), 'utf8');
  const [x, y, width, height] = bounds;
  const svg = original
    .replace(/(<svg[^>]*>)\s*<rect\b[^>]*\/>/, '$1')
    .replace(/<svg[^>]*>/, `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="${x} ${y} ${width} ${height}" fill="none">`);
  await writeFile(new URL(`../public/brand/${target}`, import.meta.url), svg);
}
