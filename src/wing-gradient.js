// Shared material-path coordinates: vertical print, 3 mm joint, then outer curve.
// Both inner and outer curves sample the same angular progress through this profile.
export const WING_GRADIENT = Object.freeze({
  verticalHeight: 2.349,
  joint: .003,
  curveLength: .798,
  totalLength: 3.15,
  stops: Object.freeze([
    Object.freeze({progress: 0, color: '#4f39f6'}),
    Object.freeze({progress: 2.349 / 3.15, color: '#7c86ff'}),
    Object.freeze({progress: 2.352 / 3.15, color: '#7c86ff'}),
    Object.freeze({progress: (2.352 + .798 * (1 - .32857)) / 3.15, color: '#c9cfff'}),
    Object.freeze({progress: 1, color: '#ffffff'})
  ])
});

const channel = (color, offset) => parseInt(color.slice(offset, offset + 2), 16);
const clamp = value => Math.max(0, Math.min(1, value));

export function wingGradientColor(progress, profile = WING_GRADIENT) {
  const value = clamp(progress);
  const stops = profile.stops;
  let upper = 1;
  while (upper < stops.length - 1 && value > stops[upper].progress) upper++;
  const a = stops[upper - 1], b = stops[upper];
  const blend = (value - a.progress) / (b.progress - a.progress);
  const rgb = [1, 3, 5].map(offset => Math.round(channel(a.color, offset) + (channel(b.color, offset) - channel(a.color, offset)) * blend));
  return `rgb(${rgb.join(', ')})`;
}

export function paintWingGradient(ctx, width, height, bottomProgress = 0, topProgress = 1, profile = WING_GRADIENT) {
  const bottom = clamp(bottomProgress), top = clamp(topProgress);
  ctx.save();
  if (Math.abs(top - bottom) < 1e-9) {
    ctx.fillStyle = wingGradientColor(bottom, profile);
  } else {
    // Canvas Y runs downward: gradient offset zero is explicitly at the bottom.
    const gradient = ctx.createLinearGradient(0, height, 0, 0);
    const clipped = [{offset: 0, color: wingGradientColor(bottom, profile)}, {offset: 1, color: wingGradientColor(top, profile)}];
    for (const stop of profile.stops) {
      const offset = (stop.progress - bottom) / (top - bottom);
      if (offset > 0 && offset < 1) clipped.push({offset, color: stop.color});
    }
    clipped.sort((a, b) => a.offset - b.offset);
    for (const stop of clipped) gradient.addColorStop(stop.offset, stop.color);
    ctx.fillStyle = gradient;
  }
  ctx.fillRect(0, 0, width, height);
  ctx.restore();
}
