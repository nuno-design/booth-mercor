import { WING_GRADIENT } from './wing-gradient.js';

// Figma section 5495:8981. Stops are measured from the top of each flat print.
export const B_NAVY = '#11094c';
export const B_GRADIENT = Object.freeze([
  { offset: .038, color: '#090038' },
  { offset: .24406, color: '#3631b0' },
  { offset: .54975, color: '#5d5df7' },
  { offset: .80796, color: '#bcbcfa' },
  { offset: 1, color: '#fbfbff' }
]);
export const B_CURVE_GRADIENT = Object.freeze([
  { offset: 0, color: '#090038' },
  { offset: .27174, color: '#3631b0' },
  { offset: .56624, color: '#5d5df7' },
  { offset: .81499, color: '#bcbcfa' },
  { offset: 1, color: '#fbfbff' }
]);
export const B_BANNER_GRADIENT = Object.freeze([
  // G frame 5495:9137: positions along the nearly horizontal CSS gradient.
  { offset: 0, color: '#090038' },
  { offset: .24929, color: '#565af6' },
  { offset: .50587, color: '#090038' },
  { offset: .75776, color: '#565af6' },
  { offset: 1.0116, color: '#090038' }
]);
export const B_BANNER_ANGLE = 89.60505023945544;

export function paintVariantBBannerGradient(ctx,width,height){
  // Match Figma's CSS gradient line in its 15700 × 1000 source frame, then
  // fit it to the ring. The final stop extends beyond 100%; Canvas requires
  // extending the line and normalizing the stops to keep them in [0, 1].
  const sourceWidth=15700,sourceHeight=1000,angle=B_BANNER_ANGLE*Math.PI/180;
  const dx=Math.sin(angle),dy=-Math.cos(angle);
  const length=Math.abs(sourceWidth*dx)+Math.abs(sourceHeight*dy);
  const x0=sourceWidth/2-dx*length/2,y0=sourceHeight/2-dy*length/2;
  const last=B_BANNER_GRADIENT.at(-1).offset;
  const fill=ctx.createLinearGradient(x0*width/sourceWidth,y0*height/sourceHeight,
    (x0+dx*length*last)*width/sourceWidth,(y0+dy*length*last)*height/sourceHeight);
  for(const {offset,color} of B_BANNER_GRADIENT)fill.addColorStop(offset/last,color);
  ctx.fillStyle=fill;ctx.fillRect(0,0,width,height);
}

const { verticalHeight, joint, curveLength, totalLength } = WING_GRADIENT;
export const B_WING_GRADIENT = Object.freeze({
  ...WING_GRADIENT,
  stops: [
    ...[...B_GRADIENT].reverse().map(({ offset, color }) => ({ progress: (1 - offset) * verticalHeight / totalLength, color })),
    { progress: verticalHeight / totalLength, color: '#090038' },
    ...B_CURVE_GRADIENT.map(({ offset, color }) => ({ progress: (verticalHeight + joint + offset * curveLength) / totalLength, color }))
  ]
});

export function paintVariantBGradient(ctx, width, height, stops = B_GRADIENT, reverse = false) {
  const fill = ctx.createLinearGradient(0, reverse ? height : 0, 0, reverse ? 0 : height);
  for (const { offset, color } of stops) fill.addColorStop(offset, color);
  ctx.fillStyle = fill;
  ctx.fillRect(0, 0, width, height);
}
