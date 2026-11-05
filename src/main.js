import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { CSS2DRenderer, CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { setupRendering, createSurfaceTextures } from './rendering.js';
import './style.css';
import { applyBranding } from './branding.js';
import { createArtwork } from './artwork.js';
import { normalizeVariant, readVariant, saveVariant } from './variants.js';
import { ARENA_SPEC, createExhibitionHall } from './exhibition.js';
import { createAttendees } from './attendees.js';
import { BUILD, CLADDING, quarterArcGeometry } from './construction.js';
import { createPlanters } from './planters.js';

// All geometry uses metres. Source print sizes are independent of approximated frame sizes.
const SPEC = {
  floor: { width: 7, depth: 6, height: .1, provisional: true },
  storage: { width: 1, depth: 2.5, height: BUILD.storageHeight },
  banner: { diameter: 5, height: 1, bottom: 3.8, suspensionProvisional: true },
  counter: { width: 1.156, depth: .516, height: .992 },
  sources: ['NEURS26_STAND 59_MERCOR_V01-3D CLIENT 2.pdf', 'NEURS26_STAND 59_MERCOR_V01-BUILD PANELS.pdf']
};
const host = document.getElementById('viewport');
const lightingToggle=document.getElementById('lighting-toggle');
const variantSelect=document.getElementById('variant-select');
const variantStatus=document.getElementById('variant-status');
let currentVariant=readVariant(),branding=null,variantLoading=false;
variantSelect.value=currentVariant;
let currentLighting='day',lightingInitialized=false;
try{if(localStorage.getItem('mercor-booth-lighting')==='night')currentLighting='night';}catch{}
const scene = new THREE.Scene();
scene.background = new THREE.Color('#f3f4f5');
scene.fog = new THREE.Fog('#f3f4f5', 100, 220);
const camera = new THREE.PerspectiveCamera(36, 1, .05, 240);
const renderer = new THREE.WebGLRenderer({antialias:true, alpha:false,powerPreference:'high-performance'});
renderer.setPixelRatio(Math.min(Math.max(devicePixelRatio,1.5),2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.NeutralToneMapping;
renderer.toneMappingExposure = 1.15;
host.appendChild(renderer.domElement);
const labels = new CSS2DRenderer();
labels.domElement.style.cssText='position:absolute;inset:0;pointer-events:none';
host.appendChild(labels.domElement);
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping=true; controls.dampingFactor=.07;
controls.minDistance=3; controls.maxDistance=48;
controls.maxPolarAngle=Math.PI;
controls.target.set(0,2,0);
let needsRender=true;let progressive=null;let pointerActive=false;let lastInteraction=performance.now();
controls.addEventListener('change',()=>{needsRender=true;lastInteraction=performance.now();progressive?.reset();});
controls.addEventListener('start',()=>{pointerActive=true;});
controls.addEventListener('end',()=>{pointerActive=false;lastInteraction=performance.now();});

const lighting = setupRendering(scene, camera, renderer);
const textures = createSurfaceTextures(renderer);
const material=(color,roughness=.6,metalness=0)=>new THREE.MeshStandardMaterial({color,roughness,metalness});
const white=new THREE.MeshPhysicalMaterial({color:'#eeeeee',roughness:.54,clearcoat:0,clearcoatRoughness:.5});
const frame=material('#aeaeae',.34,1),side=material('#b4b4b4',.38,.85);
frame.bumpMap=textures.brushed;frame.bumpScale=.00012;
const dark=material('#141414',.35);
const jointBacking=material('#4b4b4b',.96);
const steel=new THREE.MeshPhysicalMaterial({color:'#c8c8c8',roughness:.2,metalness:1,anisotropy:.25});
const seat=new THREE.MeshPhysicalMaterial({color:'#eaeaea',roughness:.46,clearcoat:0,clearcoatRoughness:.4});
const fabric=new THREE.MeshPhysicalMaterial({color:'#f0f0f0',roughness:.95,sheen:.2,sheenRoughness:.85,sheenColor:'#f1f1f1'});
fabric.bumpMap=textures.weave;fabric.bumpScale=.0008;
const floorMat=new THREE.MeshPhysicalMaterial({color:'#eeeeee',roughness:.42,metalness:0,clearcoat:0,clearcoatRoughness:.45});
floorMat.bumpMap=textures.vinyl;floorMat.bumpScale=.00018;floorMat.roughnessMap=textures.vinyl;
steel.bumpMap=textures.brushed;steel.bumpScale=.00007;
const booth=new THREE.Group();booth.name='Stand 59';booth.position.y=SPEC.floor.height;scene.add(booth);
const structure=new THREE.Group();structure.name='Structure';booth.add(structure);
const storage=new THREE.Group();storage.name='Storage';structure.add(storage);
const furniture=new THREE.Group();furniture.name='Furniture';booth.add(furniture);
const banner=new THREE.Group();banner.name='Banner';booth.add(banner);
const dimensions=new THREE.Group();dimensions.name='Dimensions';scene.add(dimensions);dimensions.visible=false;
const panels=[];const storageWalls=[];
function box(name,w,h,d,x,y,z,mat=white,parent=structure,rounded=0){const bevel=rounded||Math.min(.0025,w*.08,h*.08,d*.08);const geo=new RoundedBoxGeometry(w,h,d,rounded?3:1,bevel);const m=new THREE.Mesh(geo,mat);m.name=name;m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=true;parent.add(m);return m;}
function cladBox(name,w,h,d,x,y,z,mat,parent,thickness=CLADDING.flat){const mesh=box(name,w,h,d,x,y,z,mat,parent);mesh.userData.claddingThickness=thickness;return mesh;}
function finishWhite(mesh){mesh.userData.brandFinish='white';return mesh;}
function panelGapBacking(mesh){mesh.userData.panelGapBacking=true;return mesh;}
function finishHeaderBlue(mesh){mesh.userData.brandFinish='headerBlue';return mesh;}
function finishWingGradient(mesh){mesh.userData.brandFinish='wingGradient';return mesh;}
function finishArchGradient(mesh,cx,cy){mesh.userData.brandFinish='archGradient';mesh.userData.gradientCenter=[cx,cy];return mesh;}
function cylinder(name,r1,r2,h,x,y,z,mat,parent=structure,segments=48){const m=new THREE.Mesh(new THREE.CylinderGeometry(r1,r2,h,segments),mat);m.name=name;m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=true;parent.add(m);return m;}
function rod(name,a,b,r,mat,parent=structure){const va=new THREE.Vector3(...a),vb=new THREE.Vector3(...b);const m=cylinder(name,r,r,va.distanceTo(vb),0,0,0,mat,parent,20);m.position.copy(va).add(vb).multiplyScalar(.5);m.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),vb.sub(va).normalize());return m;}
function panel(mesh,id,title,size,finish){mesh.userData.panel={id,title,size,finish};panels.push(mesh);return mesh;}
function group(name,parent){const g=new THREE.Group();g.name=name;parent.add(g);return g;}

// The provisional 7 x 6 m platform supports planters against the outer wing faces.
const floorWidth=SPEC.floor.width,floorDepth=SPEC.floor.depth;
box('Platform skirt',floorWidth,.085,floorDepth,0,.0425,0,side,scene);
// Individual laminate panels with 1.4 mm joints and a slight machined bevel.
for(let x=0;x<floorWidth;x++)for(let z=0;z<floorDepth;z++){
  const finish=floorMat.clone();finish.roughness=.42+((x*7+z*3)%5)*.009;
  box('White floor tile '+(x*floorDepth+z+1),.9986,.015,.9986,x-(floorWidth-1)/2,.0925,z-(floorDepth-1)/2,finish,scene,.0006);
}
for(const s of [-1,1]){
  box('Floor perimeter',floorWidth,.008,.018,0,.105,s*(floorDepth/2-.01),frame,scene);
  box('Floor perimeter',.018,.008,floorDepth-.02,s*(floorWidth/2-.01),.105,0,frame,scene);
}
// A bright technology pavilion retains the event scale with an intentionally lighter finish.
const exhibition=createExhibitionHall(scene,textures);
const attendees=createAttendees(scene);

// Storage room: 2.5 x 1 m with separate, inspectable B artwork surfaces.
for(const s of [-1,1]){
  const wall=panelGapBacking(box('Storage side wall '+s,.058,BUILD.storageHeight,2.5,s*.471,BUILD.storageHeight/2,0,white.clone(),storage));storageWalls.push(wall);
  const surface=cladBox('B'+(s<0?'1':'2'),CLADDING.fabric,2.85,2.48,s*(.5+CLADDING.fabric/2),BUILD.storageHeight/2,0,fabric.clone(),storage,CLADDING.fabric);
  panel(surface,s<0?'B1':'B2','Storage side fabric','2,480 × 2,850 mm','Hybrid fabric · digital print');storageWalls.push(surface);
  // Structural posts sit behind the finish rather than appearing as wide surface rails.
  for(const z of [-1.23,1.23])panelGapBacking(box('Storage corner post',.018,BUILD.storageHeight-.006,.035,s*.483,BUILD.storageHeight/2,z,white,storage));
  panelGapBacking(box('Storage upper frame',.026,.045,2.48,s*.472,BUILD.storageHeight-.0255,0,white,storage));
}
const cladDepth=1.25+CLADDING.flat/2;
const frontWall=panelGapBacking(box('Storage front backing',.884,BUILD.storageHeight,.05,0,BUILD.storageHeight/2,1.225,white.clone(),storage));storageWalls.push(frontWall);
panel(cladBox('A5 front artwork',.985,2.349,CLADDING.flat,0,.0075+2.349/2,cladDepth,white.clone(),storage),'A5','Counter backdrop','985 × 2,349 mm','3 mm Foamex · lower 992 mm concealed by counter');storageWalls.push(panels.at(-1));
for(const s of [-1,1]){
  const id=s>0?'C1':'C2';
  panel(cladBox(id+' fascia',.985,.489,CLADDING.flat,0,BUILD.fasciaCenter,s*cladDepth,white.clone(),storage),id,s>0?'Front upper fascia':'Rear upper fascia','985 × 489 mm','3 mm Foamex · digital print');storageWalls.push(panels.at(-1));
}
const rearBackingBottom=BUILD.doorTop-.058;
const rearFascia=panelGapBacking(finishWhite(box('Rear fascia backing',.884,BUILD.storageHeight-rearBackingBottom,.05,0,(BUILD.storageHeight+rearBackingBottom)/2,-1.225,white.clone(),storage)));storageWalls.push(rearFascia);
// Keep the scheduled J/K dimensions; the variant controls the exposed jamb finish.
for(const s of [-1,1]){
  const x=s*(.985/2-.0585/2),y=(BUILD.doorSidesTop+BUILD.doorSidesBottom)/2;
  panelGapBacking(box('Door frame side core',.0585,2.287,.058,x,y,-1.221,frame,storage));
  const id='K'+(s<0?'1':'2');
  storageWalls.push(panel(cladBox(id+' door side',.0585,2.287,CLADDING.flat,x,y,-cladDepth,white.clone(),storage),id,'Door side cladding','58.5 × 2,287 mm','3 mm Foamex · white finish'));
  // 13 mm jamb plus 3 mm opening reveal fits the scheduled 836 mm door infill.
  panelGapBacking(finishWhite(box('Door side jamb',.013,2.287,.052,s*.4275,y,-1.224,white,storage)));
}
panelGapBacking(box('Door frame top core',.985,.058,.058,0,BUILD.doorTop-.029,-1.221,frame,storage));
storageWalls.push(panel(cladBox('J door top',.985,.058,CLADDING.flat,0,BUILD.doorTop-.029,-cladDepth,white.clone(),storage),'J','Door top cladding','985 × 58 mm','3 mm Foamex · white finish'));
for(const y of [BUILD.doorSidesBottom+.00625,BUILD.doorSidesTop-.00625])panelGapBacking(finishWhite(box('Door horizontal jamb',.868,.0125,.052,0,y,-1.224,white,storage)));
const doorGroup=group('Storage door',storage);doorGroup.position.set(-.418,0,-cladDepth);
panelGapBacking(finishWhite(box('Door leaf core',.836,2.256,.035,.418,BUILD.doorInfillBottom+1.128,.019,white,doorGroup)));
const door=panel(cladBox('I door infill',.836,2.256,CLADDING.flat,.418,BUILD.doorInfillBottom+1.128,0,white.clone(),doorGroup),'I','Storage door','836 × 2,256 mm','3 mm Foamex · white finish');storageWalls.push(door);
const handle=rod('Door pull',[.745,.98,-.03],[.745,1.12,-.03],.008,steel,doorGroup);
box('Door latch',.025,.055,.028,.745,1.03,-.028,steel,doorGroup,.003);
// Four shelves along each storage side, eight total; visible in cutaway.
for(const s of [-1,1])for(let n=0;n<4;n++){
  box('Storage shelf '+(s<0?n+1:n+5),.21,.022,1.90,s*.325,.45+n*.46,0,white,storage);
  for(const z of [-.72,.72])box('Shelf bracket',.18,.015,.02,s*.34,.431+n*.46,z,frame,storage);
}

// Portal cladding meets at consistent 3 mm joints. The ~58 mm arc depth is hidden structure.
for(const s of [-1,1]){
  const wing=group(s<0?'Left wing':'Right wing',structure);
  const R=BUILD.outerRadius,r=BUILD.innerRadius,cx=s*BUILD.curveX,cy=BUILD.curveY;
  const x=cx+s*(R+r)/2,depth=.985+2*CLADDING.joint;
  finishWingGradient(box('Wing pillar core',BUILD.frameDepth-2*CLADDING.flat,2.349,depth,x,2.349/2,0,white,wing));
  for(const zside of [-1,1]){
    const id=s<0?(zside>0?'A1':'A4'):(zside>0?'A3':'A2');
    const face=cladBox(id+' pillar artwork',.985,2.349,CLADDING.flat,0,2.349/2,0,white.clone(),wing);
    face.rotation.y=Math.PI/2;face.position.set(x+zside*(BUILD.frameDepth/2-CLADDING.flat/2),2.349/2,0);
    panel(face,id,s<0?'Left wing panel':'Right wing panel','985 × 2,349 mm','3 mm Foamex · digital print');
  }
  const headerX=s*(BUILD.headerStart+BUILD.headerLength/2),soffitY=cy+r;
  // The schedule permits printing F's underside only; the straight outer header stays white.
  box('Wing header',BUILD.headerLength,BUILD.frameDepth-CLADDING.flat,depth,headerX,soffitY+CLADDING.flat+(BUILD.frameDepth-CLADDING.flat)/2,0,white,wing);
  const soffit=cladBox('F'+(s<0?'1':'2')+' ceiling',BUILD.headerLength,CLADDING.flat,.985,headerX,soffitY+CLADDING.flat/2,0,white.clone(),wing);
  panel(soffit,s<0?'F1':'F2','Inner ceiling panel','985 × 1,977 mm','3 mm Foamex · 2 downlight cut-outs');
  const curve=new THREE.Mesh(quarterArcGeometry(r+CLADDING.curved,R-CLADDING.curved,depth,cx,cy,s),white.clone());
  curve.name='Wing curve core';curve.castShadow=true;curve.receiveShadow=true;wing.add(finishArchGradient(curve,cx,cy));
  for(const outer of [true,false]){
    const baseRadius=outer?R:r;
    const shell=new THREE.Mesh(quarterArcGeometry(outer?R-CLADDING.curved:r,outer?R:r+CLADDING.curved,.985,cx,cy,s),white.clone());
    shell.name=(outer?'Outer':'Inner')+' curved cladding';shell.userData.claddingThickness=CLADDING.curved;
    shell.castShadow=true;shell.receiveShadow=true;wing.add(finishArchGradient(shell,cx,cy));
    const radius=baseRadius+(outer?1:-1)*CLADDING.printOffset,vertices=[],uv=[],indices=[];
    for(let i=0;i<=64;i++){
      const a=i/64*Math.PI/2;
      for(const z of [-.4925,.4925]){vertices.push(cx+s*radius*Math.cos(a),cy+radius*Math.sin(a),z);uv.push(z<0?0:1,i/64);}
      if(i<64){const k=i*2;indices.push(k,k+1,k+2,k+1,k+3,k+2);}
    }
    const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));geometry.setIndex(indices);geometry.computeVertexNormals();
    const finish=white.clone();finish.side=THREE.DoubleSide;
    const skin=new THREE.Mesh(geometry,finish);skin.receiveShadow=true;wing.add(skin);
    const id=outer?(s<0?'D1':'D2'):(s<0?'E2':'E1');skin.name=id+' curved print';
    panel(skin,id,outer?'Outer curved panel':'Inner curved panel',outer?'985 × 798 mm':'985 × 707 mm','2 mm Foamex · curved digital print');
  }
  // Keep the 3 mm assembly openings separate from the continuous printed gradient.
  // Matte backing sits 4 mm behind the faces and side edges, leaving a real shadow gap.
  const jointCoreDepth=BUILD.frameDepth-2*CLADDING.jointRecess,jointWidth=.985-2*CLADDING.jointRecess;
  panelGapBacking(box('Wing tangent joint backing',jointCoreDepth,CLADDING.joint,jointWidth,x,2.349+CLADDING.joint/2,0,jointBacking,wing));
  panelGapBacking(box('Wing crown joint backing',CLADDING.joint,jointCoreDepth,jointWidth,s*(BUILD.curveX-CLADDING.joint/2),cy+(R+r)/2,0,jointBacking,wing));
  for(const lx of [.93,1.88]){
    cylinder('Recessed downlight trim',.046,.046,.008,s*lx,soffitY-.004,0,steel,wing);
    cylinder('Recessed downlight',.035,.035,.009,s*lx,soffitY-.010,0,new THREE.MeshStandardMaterial({color:'#ffffff',emissive:'#ffffff',emissiveIntensity:2}),wing);
    const downlight=new THREE.SpotLight('#ffffff',12,3.2,.75,.9,2);
    downlight.name='Recessed light pool';downlight.position.set(s*lx,soffitY-.021,0);
    downlight.target.position.set(s*lx,.05,.06);wing.add(downlight,downlight.target);
  }
}

// Integrated beMatrix cupboard with the fabrication drawing's top size.
const counter=group('Reception counter',structure);
// Match the A5 bottom margin so its scheduled lower 992 mm remains behind the counter.
counter.position.y=.0075;
box('Counter leveling plinth',1.045,.0075,.485,0,-.00375,1.493,white,counter);
box('Counter cabinet',1.045,.985,.485,0,.4925,1.493,white,counter);
const counterTop=box('Counter top',1.156,.007,.516,0,.9885,1.508,white.clone(),counter,.001);
counterTop.userData.claddingThickness=.007;
panel(counterTop,'CT','Countertop artwork','1,156 × 516 mm','7 mm countertop · white finish');
for(const x of [-.524,.524])panel(cladBox('Counter side',CLADDING.flat,.985,.489,x,.4925,1.499,white.clone(),counter),x<0?'H1':'H2','Counter side panel','489 × 985 mm','3 mm Foamex · digital print');
for(const x of [-.26,.26]){box('Counter cupboard door',.504,.886,.016,x,.482,1.744,white,counter);rod('Cupboard handle',[x+(x<0?.18:-.18),.52,1.758],[x+(x<0?.18:-.18),.63,1.758],.0045,steel,counter);}
panelGapBacking(box('Counter centre seam',CLADDING.joint,.9,.003,0,.48,1.755,white,counter));
box('Counter kick',1.02,.055,.45,0,.0275,1.49,side,counter);

function screenTexture(index){const c=document.createElement('canvas');c.width=1024;c.height=576;const x=c.getContext('2d');const gradient=x.createLinearGradient(0,0,1024,576);gradient.addColorStop(0,'#3b423f');gradient.addColorStop(1,'#171d1a');x.fillStyle=gradient;x.fillRect(0,0,1024,576);x.strokeStyle='#5e6a62';x.lineWidth=1;x.strokeRect(35,35,954,506);x.fillStyle='#a9b9a5';x.font='24px Arial';x.fillText('DISPLAY '+String(index).padStart(2,'0'),70,90);x.fillStyle='#d6dfd0';x.font='50px Arial';x.fillText('40″',70,442);x.fillStyle='#7e8e82';x.font='20px Arial';x.fillText('CONTENT TO FOLLOW',70,484);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return t;}
function tv(name,x,y,z,yaw,index){const g=group(name,structure);const w=.886,h=.498;box('Wall bracket',.25,.22,.07,0,0,-.045,dark,g);box('Display bezel',w+.032,h+.032,.043,0,0,0,dark,g,.012);const content=screenTexture(index);const glass=new THREE.MeshPhysicalMaterial({color:'#ffffff',map:content,emissive:'#ffffff',emissiveMap:content,emissiveIntensity:.22,roughness:.16,metalness:.05,clearcoat:1,clearcoatRoughness:.08,envMapIntensity:.65});const display=new THREE.Mesh(new THREE.PlaneGeometry(w,h),glass);display.userData.screenIndex=index;display.position.z=.023;g.add(display);box('Status light',.006,.002,.002,w/2-.018,-h/2-.008,.024,new THREE.MeshStandardMaterial({color:'#a4b78a',emissive:'#a4b78a',emissiveIntensity:.2}),g);g.position.set(x,y,z);g.rotation.y=yaw;return g;}
tv('Display 01 — counter',0,1.76,1.302,0,1);
tv('Display 02 — left wing',-(BUILD.curveX+BUILD.innerRadius-.04),1.78,0,Math.PI/2,2);
tv('Display 03 — right wing',BUILD.curveX+BUILD.innerRadius-.04,1.78,0,-Math.PI/2,3);

// Two high tables and six stools, using representative Volt-package proportions.
// A satin silver finish keeps the broad base legible under the dark hall roof.
const tableMetal=steel.clone();
tableMetal.color.set('#cbd0d4');tableMetal.roughness=.40;tableMetal.metalness=.60;
tableMetal.anisotropy=.15;
function stool(parent,x,z,angle){const g=group('Volt stool',parent);const leg=steel;
  for(const sx of [-1,1])for(const sz of [-1,1]){rod('Stool leg',[sx*.195,.015,sz*.20],[sx*.16,.75,sz*.16],.012,leg,g);cylinder('Rubber foot',.013,.014,.013,sx*.195,.0065,sz*.20,material('#383b3c',.9),g,16);}
  for(const s of [-1,1]){rod('Footrest',[-.185,.30,s*.19],[.185,.30,s*.19],.008,leg,g);rod('Footrest',[s*.185,.30,-.19],[s*.185,.30,.19],.008,leg,g);}
  box('Seat',.40,.035,.39,0,.765,0,seat,g,.035);
  for(const sx of [-1,1])rod('Backrest upright',[sx*.173,.755,-.17],[sx*.173,1.105,-.19],.011,leg,g);
  const back=box('Backrest',.39,.24,.027,0,1.00,-.192,seat,g,.016);back.rotation.x=-.07;
  g.position.set(x,0,z);g.rotation.y=angle;
}
for(const s of [-1,1]){const g=group(s<0?'Meeting area 01':'Meeting area 02',furniture);g.position.set(s*1.70,0,s<0?.04:-.04);
  cylinder('Circular table top',.36,.36,.026,0,1.047,0,white,g,64);
  cylinder('Table pedestal',.027,.035,1.02,0,.524,0,tableMetal,g);
  cylinder('Table base',.235,.26,.035,0,.0175,0,tableMetal,g);
  for(let n=0;n<3;n++){const a=n*Math.PI*2/3+(s<0?.25:Math.PI+.25);const x=Math.sin(a)*.66,z=Math.cos(a)*.66;stool(g,x,z,a+Math.PI);}
}

// Greenery frames the outer wings while leaving the counter and meeting bays accessible.
const planters=createPlanters(furniture);

// Banner G is circular, as both views and the diameter dimension show.
const bannerMat=fabric.clone();bannerMat.side=THREE.DoubleSide;
const ring=new THREE.Mesh(new THREE.CylinderGeometry(2.5,2.5,1,160,1,true),bannerMat);ring.position.y=4.3;ring.name='G — circular fabric banner';ring.castShadow=true;ring.receiveShadow=true;banner.add(ring);
panel(ring,'G','Rigged circular banner','Ø 5,000 × 1,000 mm','Tube & sock fabric · hanging height provisional');
for(const y of [3.805,4.795]){const rim=new THREE.Mesh(new THREE.TorusGeometry(2.498,.006,10,160),fabric);rim.rotation.x=Math.PI/2;rim.position.y=y;banner.add(rim);}
// Fine suspension wires terminate above the banner; rigging layout is illustrative.
for(let i=0;i<4;i++){const a=Math.PI/4+i*Math.PI/2;rod('Suspension cable',[2.4*Math.cos(a),4.8,2.4*Math.sin(a)],[2.4*Math.cos(a),5.28,2.4*Math.sin(a)],.002,frame,banner);}

// Representative suspended spot bars, aligned with the local wall wash lights.
const washHardware=group('Suspended booth lighting',scene);
for(const s of [-1,1]){
  const fixture=group('LED wash bar',washHardware);
  const position=new THREE.Vector3(s*3.8,6.2,s*3);
  fixture.position.copy(position);
  box('Lighting rail',2.3,.055,.06,0,.04,0,frame,fixture,.006);
  for(const dx of [-.8,0,.8]){
    const aim=new THREE.Vector3(0,1.8,0).sub(position.clone().add(new THREE.Vector3(dx,-.1,0))).normalize();
    const can=cylinder('LED spotlight housing',.075,.09,.22,dx,-.10,0,white,fixture,24);
    can.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),aim);
    const lens=new THREE.Mesh(new THREE.CircleGeometry(.067,24),new THREE.MeshStandardMaterial({color:'#ffffff',emissive:'#ffffff',emissiveIntensity:3}));
    lens.position.set(dx,-.10,0).addScaledVector(aim,.112);lens.quaternion.setFromUnitVectors(new THREE.Vector3(0,0,1),aim);fixture.add(lens);
  }
  for(const dx of [-.8,.8])rod('Light suspension',[position.x+dx,6.25,position.z],[position.x+dx,ARENA_SPEC.ceilingHeight,position.z],.0025,frame,washHardware);
}

function dimension(a,b,label,provisional=false){const g=group(label,dimensions);rod('Dimension line',a,b,.005,material('#93a581',.8),g);const p=new THREE.Vector3(...a),q=new THREE.Vector3(...b);const direction=q.clone().sub(p).normalize();const sideVector=Math.abs(direction.y)>.5?new THREE.Vector3(.10,0,0):new THREE.Vector3(0,.10,0);for(const endpoint of [p,q])rod('Dimension tick',endpoint.clone().sub(sideVector).toArray(),endpoint.clone().add(sideVector).toArray(),.006,material('#93a581',.8),g);const el=document.createElement('div');el.className='dimension-label';el.textContent=label;if(provisional){const small=document.createElement('small');small.textContent='assumed';el.appendChild(small);}const object=new CSS2DObject(el);object.position.copy(p).add(q).multiplyScalar(.5);object.position.y+=.12;g.add(object);}
dimension([-floorWidth/2,.17,floorDepth/2+.28],[floorWidth/2,.17,floorDepth/2+.28],floorWidth.toFixed(1)+' m',true);
dimension([floorWidth/2+.3,.17,-floorDepth/2],[floorWidth/2+.3,.17,floorDepth/2],floorDepth.toFixed(1)+' m',true);
dimension([-.73,.25,-1.25],[-.73,.25,1.25],'2.5 m storage');
dimension([-2.5,5.05,0],[2.5,5.05,0],'Ø 5.0 m');
dimension([2.67,3.9,0],[2.67,4.9,0],'1.0 m');

function setLightingTheme(theme,{persist=true}={}){
  const next=theme==='night'?'night':'day';
  if(lightingInitialized&&next===currentLighting)return;
  // Clear the old lighting samples before capturing new hall reflections.
  progressive?.reset();
  exhibition.setTheme(next);lighting.setTheme(next);
  lighting.captureEnvironment([booth]);
  currentLighting=next;lightingInitialized=true;
  document.documentElement.dataset.lighting=next;
  renderer.domElement.dataset.lighting=next;
  const action=next==='night'?'Switch to day lighting':'Switch to night lighting';
  lightingToggle.setAttribute('aria-label',action);lightingToggle.title=action;
  lightingToggle.setAttribute('aria-pressed',String(next==='night'));
  document.querySelector('meta[name="theme-color"]').content=next==='night'?'#181a1d':'#f3f4f5';
  if(persist){try{localStorage.setItem('mercor-booth-lighting',next);}catch{}}
  needsRender=true;lastInteraction=performance.now();renderer.shadowMap.needsUpdate=true;
}
// Capture the surrounding hall without reflecting the booth back onto itself.
setLightingTheme(currentLighting,{persist:false});
lightingToggle.addEventListener('click',()=>setLightingTheme(currentLighting==='night'?'day':'night'));

const overheads=[];structure.traverse(o=>{if(o.isMesh&&(o.name==='Wing header'||o.name==='Wing curve core'||o.name.includes('curved cladding')||o.name==='Wing crown joint'||o.name.includes('curved print')||o.name.includes('ceiling')||o.name.includes('Recessed')||o.name==='Header edge rail'))overheads.push(o);});
const presets={overview:{position:[8.0,2.35,10.7],target:[0,2.5,0],label:'01 — Perspective'},front:{position:[0,4.0,14.5],target:[0,2.22,0],label:'02 — Front elevation'},back:{position:[-8,6.1,-10.6],target:[0,1.9,0],label:'03 — Rear perspective'},plan:{position:[0,16,.001],target:[0,0,0],label:'04 — Plan · overheads hidden'},eye:{position:[4.7,1.72,6.3],target:[0,1.65,0],label:'05 — Visitor perspective'}};
function setView(name){
  const v=presets[name];
  banner.visible=name!=='plan';overheads.forEach(m=>m.visible=name!=='plan');
  renderer.shadowMap.needsUpdate=true;controls.enableDamping=false;
  camera.position.set(...v.position);controls.target.set(...v.target);controls.update();controls.enableDamping=true;
  needsRender=true;
}
setView('overview');
function resize(){
  const w=host.clientWidth,h=host.clientHeight;
  camera.aspect=w/h;
  // Preserve horizontal framing, with margin around the platform on portrait screens.
  const fit=camera.aspect<1?camera.aspect*.9:1;
  camera.fov=THREE.MathUtils.radToDeg(2*Math.atan(Math.tan(THREE.MathUtils.degToRad(36)/2)/fit));
  camera.updateProjectionMatrix();renderer.setPixelRatio(Math.min(2,Math.max(1,Math.sqrt(4200000/(w*h)))));renderer.setSize(w,h);lighting.resize(w,h);labels.setSize(w,h);progressive?.reset();needsRender=true;
}
new ResizeObserver(resize).observe(host);resize();
let frames=0;
function render(now){
  requestAnimationFrame(render);
  if(document.hidden)return;
  // Allow low, upward-looking views of the inner soffits without entering the floor.
  const cameraFloor=SPEC.floor.height+.35;
  const orbitDistance=camera.position.distanceTo(controls.target);
  const roofClearance=Math.max(.2,ARENA_SPEC.ceilingHeight-.8-controls.target.y);
  controls.minPolarAngle=Math.acos(Math.min(1,roofClearance/orbitDistance));
  controls.maxPolarAngle=Math.acos(THREE.MathUtils.clamp((cameraFloor-controls.target.y)/orbitDistance,-1,1));
  const moving=controls.update();
  // A zoom or pan can change the orbit radius during update; protect that frame too.
  if(camera.position.y<cameraFloor){camera.position.y=cameraFloor;camera.lookAt(controls.target);}
  const refining=progressive&&!pointerActive&&!moving&&now-lastInteraction>350;
  if(refining){progressive.render();labels.render(scene,camera);needsRender=false;}
  else if(needsRender||moving||frames<3){needsRender=false;lighting.render();labels.render(scene,camera);}
  if(++frames===3)document.getElementById('loading').classList.add('done');
}
requestAnimationFrame(render);
// Scene references remain available for later model and artwork edits.
window.boothReview={spec:SPEC,scene,camera,controls,panels,groups:{banner,furniture,storage,dimensions,planters,exhibition:exhibition.group,attendees},setView,renderer,lighting,setVariant,get variant(){return currentVariant;},get artwork(){return branding?.artwork;}};
window.addEventListener('error',event=>{const e=document.getElementById('scene-error');e.textContent='The 3D view could not load. '+event.message;e.hidden=false;});
async function setVariant(value,{persist=true}={}){
  const next=normalizeVariant(value);
  if(variantLoading||branding&&next===currentVariant)return;
  variantLoading=true;variantSelect.disabled=true;host.setAttribute('aria-busy','true');
  variantStatus.textContent='Loading Variant '+next+'…';
  try{
    // Prepare assets before touching the visible scene so a failed load can be retried.
    const artwork=await createArtwork({variant:next});
    progressive?.reset();
    branding?.dispose();
    branding=await applyBranding({panels,banner,scene,renderer,variant:next,artwork,invalidate:()=>{needsRender=true;renderer.shadowMap.needsUpdate=true;}});
    currentVariant=next;variantSelect.value=next;
    document.documentElement.dataset.variant=next;renderer.domElement.dataset.variant=next;
    host.setAttribute('aria-label','Interactive Mercor booth, Variant '+next+'. Drag to orbit, scroll to zoom, and right-drag to pan.');
    if(persist)saveVariant(next);
    lastInteraction=performance.now();
    document.getElementById('scene-error').hidden=true;
    variantStatus.textContent='Variant '+next+' loaded.';
  }catch(error){
    variantSelect.value=currentVariant;
    const message='Variant '+next+' could not load. '+error.message;
    document.getElementById('scene-error').textContent=message;document.getElementById('scene-error').hidden=false;
    variantStatus.textContent=message;console.error(error);
  }finally{
    variantLoading=false;variantSelect.disabled=false;host.setAttribute('aria-busy','false');
  }
}
variantSelect.addEventListener('change',()=>setVariant(variantSelect.value));
setVariant(currentVariant,{persist:false})
  .then(async()=>{
    try{
      const {createProgressiveRenderer}=await import('./progressive.js');
      progressive=createProgressiveRenderer(renderer,scene,camera,lighting);
      renderer.domElement.dataset.renderMode='supersampled';
    }catch(error){
      renderer.domElement.dataset.renderMode='raster';console.warn('Refinement unavailable; using high-resolution preview.',error);
    }
    lightingToggle.disabled=false;
  });
