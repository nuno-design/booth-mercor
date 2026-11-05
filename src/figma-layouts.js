// Layout coordinates come from the supplied Figma frames, in panel millimetres.
// SVG exports are kept unchanged under public/brand/figma; see manifest.json.
// The caller supplies the background and a context already scaled to these units.

const ASSET_ROOT = '/brand/figma/';
const ASSET_FILES = Object.freeze({
  A1: { logo: 'a1-stacked-logo.svg', qr: 'a1-qr.svg' },
  A4: { logo: 'a4-stacked-logo.svg', qr: 'a4-qr.svg' },
  B1: { ribbon: 'b1-ribbon.svg', wordmark: 'b1-wordmark.svg', qr: 'b1-qr.svg' },
  B2: { ribbon: 'b2-ribbon.svg', wordmark: 'b2-wordmark.svg', qr: 'b2-qr.svg' },
  C1: { logo: 'c1-lockup.svg' },
  C2: { ribbon: 'b1-ribbon.svg', wordmark: 'b1-wordmark.svg' },
  G: { background: 'g-background.png', logo1: 'g-lockup-1.svg', logo2: 'g-lockup-2.svg' }
});
const B_ASSET_FILES = Object.freeze({
  ...ASSET_FILES,
  B1: { ribbon: 'b1-ribbon.svg', qr: 'b1-qr.svg' },
  B2: { ribbon: 'b2-ribbon.svg', qr: 'b2-qr.svg' },
  C2: { logo: 'c2-lockup.svg' },
  G: { edgeFade: 'g-edge-fade.png', logo1: 'g-lockup-1.svg', logo2: 'g-lockup-2.svg' }
});

const BODY_COPY = Object.freeze({
  B1: {
    original: 'APEX tests whether models models can can do the work professional get paid for: legal, banking, accounting, and software, build with practicing experts.',
    clean: 'APEX tests whether models can do the work professionals get paid for: legal, banking, accounting, and software, built with practicing experts.'
  },
  B2: {
    original: 'Join us as a research scientist or research engineer to build the benchmarks and RL environments that tests models on real professional work.',
    clean: 'Join us as a research scientist or research engineer to build the benchmarks and RL environments that test models on real professional work.'
  }
});

function loadImage(filename, variant) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('Could not load Figma artwork asset: ' + filename));
    image.src = ASSET_ROOT + (variant === 'B' ? 'variant-b/' : '') + filename;
  });
}

export async function loadFigmaAssets(variant = 'A') {
  const entries = await Promise.all(Object.entries(variant === 'B' ? B_ASSET_FILES : ASSET_FILES).map(async ([id, files]) => {
    const images = await Promise.all(Object.entries(files).map(async ([name, filename]) => [name, await loadImage(filename, variant)]));
    return [id, Object.fromEntries(images)];
  }));
  return Object.fromEntries(entries);
}

function configureType(ctx, size, weight = 500, tracking = 0) {
  ctx.font = `${weight} ${size}px "Mercor Inter", Inter, sans-serif`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fontKerning = 'normal';
  const nativeTracking = 'letterSpacing' in ctx;
  if (nativeTracking) ctx.letterSpacing = `${tracking}px`;
  return { size, tracking, nativeTracking };
}

function measure(ctx, value, type) {
  return ctx.measureText(value).width + (type.nativeTracking ? 0 : Math.max(0, value.length - 1) * type.tracking);
}

function baseline(ctx, top, lineHeight, type) {
  // Match CSS line-box leading instead of treating the frame Y as a glyph top.
  const metrics = ctx.measureText('Hg');
  const ascent = metrics.fontBoundingBoxAscent ?? metrics.actualBoundingBoxAscent ?? type.size * .8;
  const descent = metrics.fontBoundingBoxDescent ?? metrics.actualBoundingBoxDescent ?? type.size * .2;
  return top + (lineHeight - ascent - descent) / 2 + ascent;
}

function drawLine(ctx, value, left, top, lineHeight, type) {
  const y = baseline(ctx, top, lineHeight, type);
  if (type.nativeTracking || type.tracking === 0) {
    ctx.fillText(value, left, y);
    return;
  }
  // Fallback for browsers without Canvas letterSpacing. Prefix advances retain
  // pair kerning, while the explicit tracking follows the Figma text settings.
  for (let i = 0; i < value.length; i++) {
    const advance = ctx.measureText(value.slice(0, i + 1)).width - ctx.measureText(value[i]).width;
    ctx.fillText(value[i], left + advance + i * type.tracking, y);
  }
}

function wrap(ctx, value, width, type) {
  const lines = [];
  let line = '';
  for (const word of value.split(/\s+/)) {
    const candidate = line ? line + ' ' + word : word;
    if (line && measure(ctx, candidate, type) > width) {
      lines.push(line);
      line = word;
    } else line = candidate;
  }
  if (line) lines.push(line);
  return lines;
}

/** Draw B1/B2 on a prepared 2480 × 2850 mm background for the selected variant. */
export function drawFigmaWall(ctx, id, assets, { cleanCopy = true, variant = 'A' } = {}) {
  if (!BODY_COPY[id]) throw new Error('Expected Figma wall B1 or B2, received ' + id);
  if (variant === 'B') return drawVariantBWall(ctx, id, assets, cleanCopy);
  const art = assets[id];
  ctx.save();
  ctx.drawImage(art.wordmark, 220, 220, 414.5784302, 66.054184);
  ctx.drawImage(art.ribbon, 2107, 182, 152.9998474, 132.3579559);

  ctx.fillStyle = '#020817';
  const heading = configureType(ctx, 232, 500, -2.32);
  const headingLines = id === 'B1' ? ['Can frontier AI', 'do real work?'] : ['Build the', 'future of AI'];
  headingLines.forEach((line, index) => drawLine(ctx, line, 220, 466 + index * 269.12, 269.12, heading));

  ctx.fillStyle = '#4b5563';
  const body = configureType(ctx, 90, 400);
  const bodyLines = wrap(ctx, BODY_COPY[id][cleanCopy ? 'clean' : 'original'], 2040, body);
  bodyLines.forEach((line, index) => drawLine(ctx, line, 220, 1068.24 + index * 120, 120, body));

  ctx.drawImage(art.qr, 220, 1726, 368.1171875, 368.1171875);
  ctx.fillStyle = '#020817';
  const url = configureType(ctx, 80, 500);
  drawLine(ctx, 'mercor.com/neurips', 220, 2152.1171875, 96, url);
  ctx.restore();
  return { bodyLines };
}

function drawVariantBWall(ctx, id, assets, cleanCopy) {
  const art = assets[id], headingTop = id === 'B1' ? 182 : 200;
  ctx.save();
  ctx.drawImage(art.ribbon, 2111, 216, 153, 133.875);
  const headingFill = ctx.createLinearGradient(220, 0, 220 + (id === 'B1' ? 1603 : 1277), 0);
  headingFill.addColorStop(0, '#ffffff');
  headingFill.addColorStop(1, 'rgba(255,255,255,.72)');
  ctx.fillStyle = headingFill;
  const heading = configureType(ctx, 200, 400, -2);
  const lines = id === 'B1' ? ['Can frontier AI', 'do real work?'] : ['Build the', 'future of AI'];
  lines.forEach((line, index) => drawLine(ctx, line, 220, headingTop + index * 232, 232, heading));
  ctx.fillStyle = '#e5e7eb';
  const body = configureType(ctx, 96, 400);
  const bodyLines = wrap(ctx, BODY_COPY[id][cleanCopy ? 'clean' : 'original'], 2040, body);
  bodyLines.forEach((line, index) => drawLine(ctx, line, 220, headingTop + 528 + index * 120, 120, body));
  ctx.drawImage(art.qr, 220, 1385, 581, 581);
  ctx.fillStyle = '#ffffff';
  drawLine(ctx, 'mercor.com/neurips', 220, 2024, 96, configureType(ctx, 80, 500));
  ctx.restore();
  return { bodyLines };
}

/** Draw either supplied A-frame identity on an existing 985 × 2349 mm gradient. */
export function drawFigmaWing(ctx, assets, id = 'A1', { qrLift = 0, variant = 'A' } = {}) {
  if (!['A1', 'A4'].includes(id)) throw new Error('Expected Figma wing A1 or A4, received ' + id);
  const art = assets[id];
  ctx.save();
  const offset = variant === 'B' ? 20 : 0;
  ctx.drawImage(art.logo, 363, 263.125 + offset, 259.5057678, 236.2216797);
  // A positive lift moves the QR and its URL together to clear physical foliage.
  ctx.drawImage(art.qr, 308.44140625, 650.2060547 + offset - qrLift, 368.1171875, 368.1171875);
  ctx.fillStyle = '#ffffff';
  const url = configureType(ctx, 64, 500);
  const value = 'mercor.com/neurips';
  drawLine(ctx, value, (985 - measure(ctx, value, url)) / 2, 1079.323 + offset - qrLift, 76.8, url);
  ctx.restore();
}

/** Draw the exact horizontal lockup on a 985 × 489 mm fascia background. */
export function drawFigmaFascia(ctx, assets, id = 'C1', { variant = 'A' } = {}) {
  if (!['C1', 'C2'].includes(id)) throw new Error('Expected Figma fascia C1 or C2, received ' + id);
  ctx.save();
  if(variant === 'B') ctx.drawImage(assets[id].logo,191.50595,190.8694,601.494,107.636);
  else if(id==='C2'){
    ctx.drawImage(assets.C2.ribbon,189.5,189.5,127,110);
    ctx.drawImage(assets.C2.wordmark,380,212.5,414.5784302,66.054184);
  }else ctx.drawImage(assets[id].logo,191.503,190.872,601.494,107.636);
  ctx.restore();
}

/** Cover the 15700 × 1000 mm frame with its original Figma background image. */
export function drawFigmaBannerBackground(ctx, assets, width, height) {
  const image = assets.G.background;
  const scale = Math.max(15700 / image.naturalWidth, 1000 / image.naturalHeight);
  const sourceWidth = 15700 / scale, sourceHeight = 1000 / scale;
  ctx.drawImage(image, (image.naturalWidth - sourceWidth) / 2, (image.naturalHeight - sourceHeight) / 2,
    sourceWidth, sourceHeight, 0, 0, width, height);
}

/** Original G overlays: 326 mm top strip and its vertically mirrored bottom. */
export function drawFigmaBannerEdgeFades(ctx, assets, width, height) {
  const image = assets.G.edgeFade;
  const scale = Math.max(15700 / image.naturalWidth, 326 / image.naturalHeight);
  const sourceWidth = 15700 / scale, sourceHeight = 326 / scale;
  const sourceX = (image.naturalWidth - sourceWidth) / 2, sourceY = (image.naturalHeight - sourceHeight) / 2;
  ctx.save();
  ctx.scale(width / 15700, height / 1000);
  ctx.drawImage(image, sourceX, sourceY, sourceWidth, sourceHeight, 0, 0, 15700, 326);
  ctx.translate(0, 1000);
  ctx.scale(1, -1);
  ctx.drawImage(image, sourceX, sourceY, sourceWidth, sourceHeight, 0, 0, 15700, 326);
  ctx.restore();
}

/** Draw the complete 15700 × 1000 mm Figma banner on its existing background. */
export function drawFigmaBanner(ctx, assets) {
  ctx.save();
  const art = assets.G;
  const logoY = 380.3181152, logoWidth = 1276.1450195, logoHeight = 228.3637695;
  ctx.drawImage(art.logo1, 290, logoY, logoWidth, logoHeight);
  ctx.drawImage(art.logo2, 6344.9711914, logoY, logoWidth, logoHeight);
  ctx.drawImage(art.logo2, 11273.9423828, logoY, logoWidth, logoHeight);
  ctx.fillStyle = '#ffffff';
  const type = configureType(ctx, 232, 500, -2.32);
  for (const [left, value] of [
    [2154.0579834, 'APEX: Benchmarks for real world'],
    [8209.0292969, 'Expert data for AI Labs'],
    [13138, 'Build the Future of AI']
  ]) drawLine(ctx, value, left, 360, 269.12, type);
  ctx.restore();
}
