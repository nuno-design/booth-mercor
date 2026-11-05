import { WING_GRADIENT, paintWingGradient } from './wing-gradient.js';
import { loadFigmaAssets, drawFigmaWall, drawFigmaWing, drawFigmaFascia, drawFigmaBanner, drawFigmaBannerBackground, drawFigmaBannerEdgeFades } from './figma-layouts.js';
import { B_NAVY, B_CURVE_GRADIENT, paintVariantBGradient, paintVariantBBannerGradient } from './variant-b.js';
import { screenArtwork, loadScreenImages, drawScreenImage } from './screen-artwork.js';

// Figma sections A (5495:5194) and B (5495:8981), in millimetres at print scale.
export const INK='#020817', INDIGO='#4f39f6', LAVENDER='#7c86ff', PAPER='#ffffff';
const MID_INDIGO='#615fff';
let fontReady;
function loadArtworkFont(){
  if(!fontReady)fontReady=new FontFace('Mercor Inter','url(/brand/inter.woff2)',{weight:'100 900'}).load()
    .then(face=>{document.fonts.add(face);return face;})
    .catch(error=>{fontReady=undefined;throw error;});
  return fontReady;
}
export const artworkDescriptions={
  B1:'APEX · Can frontier AI do real work?',B2:'Build the future of AI · Research careers',
  A1:'Plain gradient · inner screen surround',A2:'Plain gradient · inner screen surround',
  A3:'Mercor · NeurIPS QR · Figma A4',A4:'Mercor · NeurIPS QR · Figma A1',A5:'Plain gradient · counter backdrop',
  C1:'Mercor · front identity',C2:'Mercor · rear identity',
  D1:'Pale-indigo outer curve',D2:'Pale-indigo outer curve',E1:'Pale-indigo inner curve',E2:'Pale-indigo inner curve',F1:'White inner ceiling',F2:'White inner ceiling',
  I:'White door leaf',J:'White door top',K1:'White left door surround',K2:'White right door surround',
  H1:'Indigo gradient · counter side',H2:'Indigo gradient · counter side',CT:'White counter top',G:'Mercor · three messages around the full circumference',
  ...Object.fromEntries(screenArtwork.map(({id,description})=>[id,description]))
};

export function getArtworkDescriptions(variant = 'A') {
  if (variant !== 'B') return artworkDescriptions;
  return {...artworkDescriptions,
    D1:'Navy-to-white outer curve',D2:'Navy-to-white outer curve',E1:'Navy-to-white inner curve',E2:'Navy-to-white inner curve',
    I:'Navy-to-white door leaf',J:'Navy door top',K1:'Navy-to-white left door surround',K2:'Navy-to-white right door surround',
    H1:'White counter side',H2:'White counter side',CT:'White counter top'
  };
}

export async function createArtwork({variant = 'A'} = {}){
  const isB = variant === 'B', descriptions = getArtworkDescriptions(variant);
  const [,assets,screenImages]=await Promise.all([loadArtworkFont(),loadFigmaAssets(variant),loadScreenImages()]);
  const arts=new Map();
  function sheet(id,w,h,bg=PAPER,limit=4096){
    const c=document.createElement('canvas'),scale=Math.min(2,limit/Math.max(w,h));
    c.width=Math.round(w*scale);c.height=Math.round(h*scale);
    const x=c.getContext('2d');x.scale(c.width/w,c.height/h);x.fillStyle=bg;x.fillRect(0,0,w,h);
    arts.set(id,{id,canvas:c,width:w,height:h,description:descriptions[id]});return x;
  }
  function gradient(ctx,w,h,top,bottom){
    const fill=ctx.createLinearGradient(0,0,0,h);fill.addColorStop(0,top);fill.addColorStop(1,bottom);
    ctx.fillStyle=fill;ctx.fillRect(0,0,w,h);
  }

  for(const id of ['B1','B2']){
    const ctx=sheet(id,2480,2850);
    if(isB)paintVariantBGradient(ctx,2480,2850);
    drawFigmaWall(ctx,id,assets,{cleanCopy:true,variant});
  }

  // The viewer's legacy IDs differ from the drawing. User approved mapping by
  // physical face: the two QR designs face outward; TV-facing panels stay plain.
  for(const id of ['A1','A2','A3','A4']){
    const ctx=sheet(id,985,2349);
    if(isB)paintVariantBGradient(ctx,985,2349);
    else paintWingGradient(ctx,985,2349,0,WING_GRADIENT.verticalHeight/WING_GRADIENT.totalLength);
    if(id==='A3'||id==='A4'){
      // Match the revised Figma A1 logo and QR positions on both outward faces.
      drawFigmaWing(ctx,assets,id==='A4'?'A1':'A4',{qrLift:0,variant});
    }
  }
  if(isB)paintVariantBGradient(sheet('A5',985,2349),985,2349);
  else gradient(sheet('A5',985,2349),985,2349,LAVENDER,INDIGO);
  for(const id of ['C1','C2'])drawFigmaFascia(sheet(id,985,489,isB?B_NAVY:id==='C1'?LAVENDER:PAPER),assets,id,{variant});
  for(const id of ['D1','D2','E1','E2','F1','F2']){
    const height=id.startsWith('D')?798:id.startsWith('E')?707:1977;
    const ctx=sheet(id,985,height,PAPER,2048);
    if(!id.startsWith('F')){
      if(isB)paintVariantBGradient(ctx,985,height,B_CURVE_GRADIENT,true);
      else paintWingGradient(ctx,985,height,(WING_GRADIENT.verticalHeight+WING_GRADIENT.joint)/WING_GRADIENT.totalLength,1);
    }
  }
  // Figma K frames are rounded to 59 mm and shorter than the fabrication
  // schedule. Each variant's finish is fitted to the existing measured trim.
  for(const [id,w,h] of [['I',836,2256],['J',985,58],['K1',58.5,2287],['K2',58.5,2287]]){
    const ctx=sheet(id,w,h,isB&&id==='J'?B_NAVY:PAPER);
    if(isB&&id!=='J')paintVariantBGradient(ctx,w,h);
  }
  for(const id of ['H1','H2']){
    const ctx=sheet(id,489,985);
    if(!isB)gradient(ctx,489,985,MID_INDIGO,INDIGO);
  }
  sheet('CT',1156,516,PAPER);

  const circumference=Math.PI*5000;
  const banner=sheet('G',circumference,1000,INDIGO,16384);
  const paintBannerBackground=(ctx,width,height)=>{
    if(isB){
      paintVariantBBannerGradient(ctx,width,height);
      drawFigmaBannerEdgeFades(ctx,assets,width,height);
    }else drawFigmaBannerBackground(ctx,assets,width,height);
  };
  paintBannerBackground(banner,circumference,1000);
  // Keep a clean background for the ring interior and matching edge samples.
  const backgroundCanvas=document.createElement('canvas');backgroundCanvas.width=4096;backgroundCanvas.height=261;
  paintBannerBackground(backgroundCanvas.getContext('2d'),backgroundCanvas.width,backgroundCanvas.height);
  arts.get('G').backgroundCanvas=backgroundCanvas;
  banner.save();banner.scale(circumference/15700,1);drawFigmaBanner(banner,assets);banner.restore();

  for(const {id} of screenArtwork)
    drawScreenImage(sheet(id,1920,1080,PAPER,3840),screenImages.get(id),1920,1080);
  return arts;
}
