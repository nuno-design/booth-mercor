import * as THREE from 'three';
import { createArtwork, INDIGO, LAVENDER, PAPER } from './artwork.js';
import { CLADDING, inwardCylinderGeometry } from './construction.js';
import { B_NAVY, paintVariantBGradient } from './variant-b.js';
import { preservePaperWhites } from './artwork-lighting.js';

export async function applyBranding({panels,banner,scene,renderer,invalidate,variant='A',artwork:preparedArtwork}){
  const artwork=preparedArtwork||await createArtwork({variant}),isB=variant==='B';
  const originals=[],overlays=[];
  const ownedTextures=new Set(),originalUVs=new Map();
  const HEADER_BLUE='#615fff';
  const PANEL_GAP_CHARCOAL='#242428';
  const returnTextures=new Map();
  let bannerInteriorTexture;
  const textureFor=id=>{const t=new THREE.CanvasTexture(artwork.get(id).canvas);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=Math.min(16,renderer.capabilities.getMaxAnisotropy());ownedTextures.add(t);return t;};
  function setUV(mesh,uv){if(!originalUVs.has(mesh))originalUVs.set(mesh,mesh.geometry.getAttribute('uv'));mesh.geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));}
  function replace(mesh,material){
    if(isB&&(mesh.userData.panel||mesh.userData.planterBody||['wingGradient','archGradient'].includes(mesh.userData.brandFinish)))preservePaperWhites(material);
    originals.push({mesh,base:mesh.material,branded:material});mesh.material=material;
  }
  function solidReturn(mesh,color){const mat=mesh.material.clone();mat.color.set(color);mat.map=null;mat.roughness=.78;replace(mesh,mat);}
  function darkPanelGap(mesh){
    const mat=mesh.material.clone();mat.color.set(PANEL_GAP_CHARCOAL);mat.map=null;
    mat.roughness=.96;mat.metalness=0;
    if('clearcoat' in mat)mat.clearcoat=0;
    if('sheen' in mat)mat.sheen=0;
    replace(mesh,mat);
  }
  function twoColorReturn(mesh,size,top,bottom=INDIGO,axis='y'){
    const key=top+':'+bottom;
    if(!returnTextures.has(key)){
      const canvas=document.createElement('canvas');canvas.width=2;canvas.height=2048;
      const context=canvas.getContext('2d'),gradient=context.createLinearGradient(0,0,0,2048);
      gradient.addColorStop(0,top);gradient.addColorStop(1,bottom);context.fillStyle=gradient;context.fillRect(0,0,2,2048);
      const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;returnTextures.set(key,texture);ownedTextures.add(texture);
    }
    const positions=mesh.geometry.attributes.position,uv=[];
    for(let i=0;i<positions.count;i++){
      const value=axis==='z'?positions.getZ(i):positions.getY(i);
      uv.push(.5,THREE.MathUtils.clamp((value+size/2)/size,0,1));
    }
    setUV(mesh,uv);
    const mat=mesh.material.clone();mat.color.set(PAPER);mat.map=returnTextures.get(key);mat.vertexColors=false;mat.roughness=.78;replace(mesh,mat);
  }
  function variantBReturn(mesh,height){
    if(!returnTextures.has('B')){
      const canvas=document.createElement('canvas');canvas.width=2;canvas.height=2048;
      paintVariantBGradient(canvas.getContext('2d'),2,2048);
      const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;
      returnTextures.set('B',texture);ownedTextures.add(texture);
    }
    const positions=mesh.geometry.attributes.position,uv=[];
    for(let i=0;i<positions.count;i++)uv.push(.5,THREE.MathUtils.clamp(positions.getY(i)/height+.5,0,1));
    setUV(mesh,uv);
    const mat=mesh.material.clone();mat.color.set(PAPER);mat.map=returnTextures.get('B');mat.roughness=.78;replace(mesh,mat);
  }
  function plane(surface,w,h,position,yaw=0){
    const mat=surface.material.clone();mat.color.set('#ffffff');mat.map=textureFor(surface.userData.panel.id);mat.side=THREE.FrontSide;mat.roughness=.78;mat.clearcoat=0;
    if(isB)preservePaperWhites(mat);
    // Keep ink layers stable on millimetre-thick cladding at distant orbit views.
    mat.polygonOffset=true;mat.polygonOffsetFactor=-1;mat.polygonOffsetUnits=-2;
    const face=new THREE.Mesh(new THREE.PlaneGeometry(w,h),mat);face.name=surface.userData.panel.id+' printed face';
    face.position.set(...position);face.rotation.y=yaw;face.receiveShadow=true;face.userData.panel=surface.userData.panel;surface.add(face);overlays.push(face);
    return face;
  }
  for(const surface of panels){
    const id=surface.userData.panel.id;surface.userData.panel.artwork=artwork.get(id).description;
    const faceOffset=(surface.userData.claddingThickness||CLADDING.flat)/2+CLADDING.printOffset;
    if(['A1','A2','A3','A4'].includes(id))solidReturn(surface,PAPER);
    else if(id==='A5'){if(isB)variantBReturn(surface,2.349);else twoColorReturn(surface,2.349,LAVENDER);}
    else if(id==='CT'){const edge=surface.material.clone();edge.color.set(PAPER);edge.map=null;edge.roughness=.78;replace(surface,edge);}
    else if(id==='H1'||id==='H2'){if(isB)solidReturn(surface,PAPER);else twoColorReturn(surface,.985,HEADER_BLUE);}
    else if(id==='C1'||id==='C2'){const edge=surface.material.clone();edge.color.set(isB?B_NAVY:id==='C1'?LAVENDER:PAPER);edge.roughness=.78;replace(surface,edge);}
    if(id==='CT'){
      // Plane +Y corresponds to canvas top; after rotation it points to the counter's back (-Z).
      const face=plane(surface,1.156,.516,[0,faceOffset,0]);face.rotation.x=-Math.PI/2;
    }
    else if(id[0]==='B'){
      const face=plane(surface,2.48,2.85,[id==='B1'?-faceOffset:faceOffset,0,0],id==='B1'?-Math.PI/2:Math.PI/2);
      if(isB)darkPanelGap(surface);
      // Keep the overhead key's rectangular portal shadow off the washed fabric artwork.
      // Physical lighting, fabric shading and contact occlusion still apply.
      face.receiveShadow=false;
    }
    else if(id[0]==='A'){
      const back=['A2','A4'].includes(id);plane(surface,.985,2.349,[0,0,(back?-1:1)*faceOffset],back?Math.PI:0);
    }else if(id[0]==='C')plane(surface,.985,.489,[0,0,id==='C1'?faceOffset:-faceOffset],id==='C1'?0:Math.PI);
    else if(id[0]==='H')plane(surface,.489,.985,[id==='H1'?-faceOffset:faceOffset,0,0],id==='H1'?-Math.PI/2:Math.PI/2);
    else if(id[0]==='F'){
      // F1/F2 are inner ceiling prints, not wraps around the outer roof or exposed edges.
      const face=plane(surface,.985,1.977,[0,-faceOffset,0]);
      face.rotation.set(Math.PI/2,0,Math.PI/2);
    }
    else if(['D','E'].includes(id[0])){const mat=surface.material.clone();mat.color.set(PAPER);mat.map=textureFor(id);mat.roughness=.78;mat.polygonOffset=true;mat.polygonOffsetFactor=-1;mat.polygonOffsetUnits=-2;replace(surface,mat);}
    else if(['I','J','K'].includes(id[0])){
      if(isB){
        const {width,height}=artwork.get(id);
        if(id==='J')solidReturn(surface,B_NAVY);else variantBReturn(surface,height/1000);
        plane(surface,width/1000,height/1000,[0,0,-faceOffset],Math.PI);
      }else{const mat=surface.material.clone();mat.color.set(PAPER);mat.map=null;mat.roughness=.78;replace(surface,mat);}
    }
    else if(id==='G'){
      const outer=surface.material.clone();outer.color.set('#fff');outer.map=textureFor('G');outer.map.wrapS=THREE.RepeatWrapping;outer.map.offset.x=.08;outer.side=THREE.FrontSide;replace(surface,outer);
      const innerCanvas=artwork.get('G').backgroundCanvas;
      const innerTexture=new THREE.CanvasTexture(innerCanvas);innerTexture.colorSpace=THREE.SRGBColorSpace;
      innerTexture.wrapS=THREE.RepeatWrapping;innerTexture.offset.x=outer.map.offset.x;innerTexture.anisotropy=outer.map.anisotropy;
      bannerInteriorTexture=innerTexture;
      ownedTextures.add(innerTexture);
      const inner=new THREE.Mesh(inwardCylinderGeometry(2.499,1),surface.material.clone());inner.material.map=innerTexture;inner.material.color.set(PAPER);inner.material.side=THREE.FrontSide;inner.name='Plain gradient banner interior';surface.add(inner);overlays.push(inner);
      if(isB)preservePaperWhites(inner.material);
    }
  }
  const bannerRims=banner.children.filter(m=>m.geometry?.type==='TorusGeometry');
  const rimMiddle=(Math.min(...bannerRims.map(m=>m.position.y))+Math.max(...bannerRims.map(m=>m.position.y)))/2;
  bannerRims.forEach(m=>{
    const mat=m.material.clone(),top=m.position.y>rimMiddle;
    // Torus angle starts at +X; the cylinder texture starts at +Z. Keep U
    // continuous through the seam and sample the matching top/bottom row.
    const sourceUV=m.geometry.getAttribute('uv'),uv=[];
    for(let i=0;i<sourceUV.count;i++)uv.push(.25-sourceUV.getX(i),top?1:0);
    setUV(m,uv);mat.map=bannerInteriorTexture;mat.color.set(PAPER);
    if(isB)preservePaperWhites(mat);
    replace(m,mat);
  });
  scene.traverse(m=>{
    if(isB&&m.userData.panelGapBacking){darkPanelGap(m);return;}
    if(isB&&m.userData.planterBody){const mat=m.material.clone();mat.color.set(PAPER);replace(m,mat);}
    const color={indigo:INDIGO,white:PAPER,headerBlue:HEADER_BLUE}[m.userData.brandFinish];
    if(color){const mat=m.material.clone();mat.color.set(color);mat.map=null;mat.roughness=.78;replace(m,mat);}
  });
  scene.traverse(m=>{
    // Side returns are unprinted structure in both artwork variants.
    if(['wingGradient','archGradient'].includes(m.userData.brandFinish))solidReturn(m,PAPER);
  });
  scene.traverse(m=>{if(m.userData.screenIndex){const mat=m.material.clone();mat.map=textureFor('TV'+m.userData.screenIndex);mat.emissiveMap=mat.map;mat.emissiveIntensity=.5;mat.roughness=.24;mat.clearcoat=.1;replace(m,mat);}});
  function setEnabled(enabled){overlays.forEach(m=>m.visible=enabled);originals.forEach(({mesh,base,branded})=>mesh.material=enabled?branded:base);invalidate();}
  function dispose(){
    for(const overlay of overlays){overlay.removeFromParent();overlay.geometry.dispose();overlay.material.dispose();}
    for(const {mesh,base,branded} of originals){mesh.material=base;branded.dispose();}
    for(const texture of ownedTextures)texture.dispose();
    for(const [mesh,uv] of originalUVs){if(uv)mesh.geometry.setAttribute('uv',uv);else mesh.geometry.deleteAttribute('uv');}
  }
  setEnabled(true);
  return {artwork,setEnabled,dispose};
}
