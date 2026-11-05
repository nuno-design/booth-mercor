// Shared TV graphics from Figma section 5495:144450. Keep the complete charts
// inside the 16:9 screens so axes, footnotes and model names are never cropped.
export const screenArtwork = [
  {id:'TV1',file:'apex-swe-benchmark.png',description:'APEX-SWE Benchmark'},
  {id:'TV2',file:'text-image-degradation.png',description:'Text → Image Degradation by Model'},
  {id:'TV3',file:'model-accuracy-summary.png',description:'Model Accuracy Summary'}
];

let imagesReady;
export function loadScreenImages(){
  if(!imagesReady)imagesReady=Promise.all(screenArtwork.map(({id,file})=>new Promise((resolve,reject)=>{
    const image=new Image();
    image.onload=()=>resolve([id,image]);
    image.onerror=()=>reject(new Error('Could not load TV artwork: '+file));
    image.src='/brand/figma/screens/'+file;
  }))).then(entries=>new Map(entries)).catch(error=>{imagesReady=undefined;throw error;});
  return imagesReady;
}

export function drawScreenImage(ctx,image,width,height){
  const scale=Math.min(width/image.naturalWidth,height/image.naturalHeight);
  const w=image.naturalWidth*scale,h=image.naturalHeight*scale;
  ctx.save();
  ctx.imageSmoothingEnabled=true;
  ctx.imageSmoothingQuality='high';
  ctx.drawImage(image,(width-w)/2,(height-h)/2,w,h);
  ctx.restore();
}
