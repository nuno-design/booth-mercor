import * as THREE from 'three';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ARENA_SPEC } from './exhibition.js';

export function setupRendering(scene, camera, renderer) {
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;
  // Neutral tone mapping preserves saturated brand inks under exhibition lighting.
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.0;
  scene.background = new THREE.Color('#f3f4f5');
  // Only the far end of the hall falls into a slight atmospheric fade.
  scene.fog = new THREE.Fog('#f3f4f5', 100, 220);
  RectAreaLightUniformsLib.init();
  const ceilingLights = new THREE.Group();
  ceilingLights.name = 'Exhibition hall lighting';
  scene.add(ceilingLights);
  const hallPanels=[],clerestories=[],boothWashes=[];
  const area = (name, color, intensity, width, height, position, target) => {
    const light = new THREE.RectAreaLight(color, intensity, width, height);
    light.name = name;
    light.position.set(...position);
    light.lookAt(...target);
    ceilingLights.add(light);
    return light;
  };
  // Six broad sources light the day ceiling panels; at night they provide only
  // weak bounced fill beneath the individual high-bay downlights.
  // White wall and floor bounce is represented by the diffuse fill and hall capture.
  for(const x of [-9,9])for(const z of [-18,0,18])
    hallPanels.push(area('Luminous ceiling panel', '#ffffff', 4.4, 10, 7, [x,ARENA_SPEC.lightHeight-.02,z], [x,0,z]));
  clerestories.push(area('Left clerestory daylight', '#ffffff', 3.0, 48, 10, [-ARENA_SPEC.width/2+.3,12.5,0], [0,5,0]));
  clerestories.push(area('Right clerestory daylight', '#ffffff', 3.0, 48, 10, [ARENA_SPEC.width/2-.3,12.5,0], [0,5,0]));
  // Local rented wash fixtures illuminate the printed walls without tinting them.
  boothWashes.push(area('Front booth wash', '#ffffff', 14, 2.2, .7, [3.8,6.2,3], [0,1.8,0]));
  boothWashes.push(area('Rear booth wash', '#ffffff', 14, 2.2, .7, [-3.8,6.2,-3], [0,1.8,0]));
  const key = new THREE.DirectionalLight('#ffffff', .8);
  key.name = 'Overhead hall shadow';
  key.position.set(-9, ARENA_SPEC.lightHeight-.02, 0);
  key.target.position.set(0, 0, 0);
  key.castShadow = true;
  key.shadow.mapSize.set(4096, 4096);
  Object.assign(key.shadow.camera, {left:-13, right:13, top:13, bottom:-13, near:.5, far:90});
  key.shadow.radius = 3;
  key.shadow.blurSamples = 16;
  key.shadow.normalBias = .001;
  key.shadow.bias = -.00005;
  ceilingLights.add(key, key.target);
  const hemisphere=new THREE.HemisphereLight('#ffffff','#eeeeee',1.4);
  ceilingLights.add(hemisphere);
  const nightHighBays=new THREE.Group();
  nightHighBays.name='Night exhibition high-bay lights';
  nightHighBays.visible=false;ceilingLights.add(nightHighBays);
  // The central fixture banks produce overlapping pools on the aisles. Only the
  // shared overhead key casts shadows, avoiding nine additional shadow passes.
  for(const x of [-18,0,18])for(const z of [-18,0,18]){
    const light=new THREE.SpotLight('#fff8ef',700,60,.70,.6,2);
    light.name='Night high-bay downlight';light.position.set(x,16.35,z);
    light.target.position.set(x,0,z);nightHighBays.add(light,light.target);
  }

  const themes={
    day:{background:'#f3f4f5',fog:'#f3f4f5',ceiling:3.4,ceilingWidth:10,ceilingHeight:7,ceilingColor:'#ffffff',clerestory:3,clerestoryColor:'#ffffff',wash:8,key:.65,hemisphere:.75,sky:'#ffffff',ground:'#d6d9dc',environment:.18,exposure:.95},
    night:{background:'#111213',fog:'#25272a',ceiling:.12,ceilingWidth:10,ceilingHeight:7,ceilingColor:'#fff8ef',clerestory:0,clerestoryColor:'#ffffff',wash:42,key:.4,hemisphere:.5,sky:'#ffffff',ground:'#555555',environment:.18,exposure:1}
  };
  let theme='day';
  function setTheme(nextTheme){
    if(nextTheme!=='day'&&nextTheme!=='night')throw new TypeError('Scene theme must be day or night');
    theme=nextTheme;
    const values=themes[theme];
    renderer.toneMappingExposure=values.exposure;
    nightHighBays.visible=theme==='night';
    scene.background.set(values.background);scene.fog.color.set(values.fog);
    for(const light of hallPanels){
      light.intensity=values.ceiling;light.color.set(values.ceilingColor);
      light.width=values.ceilingWidth;light.height=values.ceilingHeight;
    }
    for(const light of clerestories){light.intensity=values.clerestory;light.color.set(values.clerestoryColor);}
    for(const light of boothWashes)light.intensity=values.wash;
    key.intensity=values.key; // Keep its position fixed for the progressive shadow sampler.
    hemisphere.intensity=values.hemisphere;hemisphere.color.set(values.sky);hemisphere.groundColor.set(values.ground);
    scene.environmentIntensity=values.environment;
    renderer.shadowMap.needsUpdate=true;
    return theme;
  }

  let environment;
  function captureEnvironment(excluded=[]){
    // Keep the last valid reflection cube until all six replacement faces render.
    // A failed capture must not leave the booth hidden, disable shadows, or strand
    // the renderer on a cube face (CubeCamera has no failure-path restoration).
    const visibility=new Map([...new Set(excluded)].map(object=>[object,object.visible]));
    const previousEnvironment=environment,previousTexture=scene.environment;
    const previousIntensity=scene.environmentIntensity;
    const renderState={
      target:renderer.getRenderTarget(),face:renderer.getActiveCubeFace(),mipmap:renderer.getActiveMipmapLevel(),
      shadowEnabled:renderer.shadowMap.enabled,shadowNeedsUpdate:renderer.shadowMap.needsUpdate,xrEnabled:renderer.xr.enabled
    };
    const replacement=new THREE.WebGLCubeRenderTarget(256,{type:THREE.HalfFloatType});
    const capture=new THREE.CubeCamera(.15,220,replacement);capture.position.set(0,2.2,0);
    let completed=false;
    try{
      for(const object of visibility.keys())object.visible=false;
      scene.environment=null;renderer.shadowMap.enabled=false;
      capture.update(renderer,scene);
      scene.environment=replacement.texture;
      scene.environmentIntensity=themes[theme].environment;
      environment=replacement;completed=true;
    }finally{
      if(!completed){scene.environment=previousTexture;scene.environmentIntensity=previousIntensity;}
      for(const [object,wasVisible] of visibility)object.visible=wasVisible;
      renderer.shadowMap.enabled=renderState.shadowEnabled;
      renderer.shadowMap.needsUpdate=completed?true:renderState.shadowNeedsUpdate;
      renderer.xr.enabled=renderState.xrEnabled;
      renderer.setRenderTarget(renderState.target,renderState.face,renderState.mipmap);
      if(!completed)replacement.dispose();
    }
    previousEnvironment?.dispose();
    return replacement.texture;
  }

  // Multisampling + contact occlusion keep thin furniture legs crisp and grounded.
  const target = new THREE.WebGLRenderTarget(1, 1, {type:THREE.HalfFloatType, samples:4});
  const composer = new EffectComposer(renderer, target);
  composer.addPass(new RenderPass(scene, camera));
  const ao = new GTAOPass(scene, camera, 1, 1, undefined,
    {radius:.30, distanceExponent:1.2, thickness:.12, distanceFallOff:1.2, scale:1.05, samples:32},
    {radius:5, lumaPhi:8, depthPhi:3, normalPhi:5, samples:16});
  ao.blendIntensity = .65;
  composer.addPass(ao);
  composer.addPass(new OutputPass());
  return { composer, ao, key, captureEnvironment, setTheme, get theme(){return theme;}, shadowRadius:3.5,
    resize(width, height) { composer.setPixelRatio(renderer.getPixelRatio());composer.setSize(width, height); },
    render() { composer.render(); }
  };
}

export function createSurfaceTextures(renderer) {
  let seed = 13042;
  const random = () => ((seed = (1664525 * seed + 1013904223) >>> 0) / 4294967296);
  const texture = (draw, repeat, color = false) => {
    const c = document.createElement('canvas'); c.width = c.height = 512;
    const context = c.getContext('2d');
    const image = context.createImageData(512, 512);
    for (let y=0;y<512;y++) for (let x=0;x<512;x++) {
      const value = draw(x, y, random()); const i = (y*512+x)*4;
      image.data[i]=image.data[i+1]=image.data[i+2]=value; image.data[i+3]=255;
    }
    context.putImageData(image,0,0);
    const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;
    t.repeat.set(...repeat);t.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
    if(color)t.colorSpace=THREE.SRGBColorSpace;
    return t;
  };
  return {
    weave: texture((x,y,r)=>128+20*Math.sin(x*Math.PI*.5)*Math.sin(y*Math.PI*.5)+r*12,[16,16]),
    vinyl: texture((x,y,r)=>160+(r-.5)*20,[6,6]),
    carpet: texture((x,y,r)=>168+(r-.5)*48+Math.sin(x*2.3)*5,[240,240],true),
    brushed: texture((x,y,r)=>150+14*Math.sin(x*.8)+(r-.5)*15,[3,1])
  };
}
