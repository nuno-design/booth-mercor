import * as THREE from 'three';

// Bright, representative technology-event pavilion; not a venue or exhibitor-plan reconstruction.
// The architecture expands around life-size stands; furniture retains its scale.
export const ARENA_SPEC = Object.freeze({width:128,depth:108,ceilingHeight:18,lightHeight:17.65});
export const HALL_LIGHT_POSITIONS = [-45, -27, -9, 9, 27, 45]
  .flatMap(x => [-36, -18, 0, 18, 36].map(z => [x, ARENA_SPEC.lightHeight, z]));
// Compact high-bay luminaires under the night hall's exposed structure.
export const NIGHT_LIGHT_POSITIONS = Array.from({length:13},(_,i)=>-54+i*9)
  .flatMap(x=>Array.from({length:11},(_,i)=>[x,16.35,-45+i*9]));
// [x, z, orientation] — generous avenues keep all fifteen unbranded neighbors separate.
export const NEIGHBOR_STANDS = [
  [-20,-16,0], [0,-26,0], [20,-18,0], [-42,-20,Math.PI/2], [42,-22,-Math.PI/2],
  [-22,-44,0], [0,-46,0], [22,-44,0], [-42,24,Math.PI/2], [42,26,-Math.PI/2],
  [-24,4,Math.PI/2], [24,2,-Math.PI/2],
  [-22,42,Math.PI], [0,44,Math.PI], [22,42,Math.PI]
];

export function createExhibitionHall(scene, textures) {
  const {width,depth,ceilingHeight} = ARENA_SPEC;
  const halfWidth=width/2, halfDepth=depth/2;
  const group = new THREE.Group();
  group.name = 'Bright technology exhibition pavilion';
  scene.add(group);
  const dayRoof=new THREE.Group(),nightRoof=new THREE.Group();
  dayRoof.name='Day pavilion ceiling';nightRoof.name='Night exhibition roof and high-bay lighting';
  nightRoof.visible=false;group.add(dayRoof,nightRoof);
  let batchParent=group;
  const standard = (color, roughness = .78, metalness = 0) =>
    new THREE.MeshStandardMaterial({ color, roughness, metalness });
  const palette = {
    floor: standard('#d8dadc', .42), wall: standard('#f5f5f5', .63), upper: standard('#fafafa', .7),
    wallJoint: standard('#e2e2e2', .65), roof: standard('#f7f7f7', .75), steel: standard('#c7cccf', .45, .38),
    aluminum: standard('#d4d8db', .32, .55), white: standard('#f5f6f5', .56), dark: standard('#354047', .5),
    door: standard('#efefef', .55), counter: standard('#f4f4f3', .45), stool: standard('#bec5c7', .58),
    lighting: new THREE.MeshStandardMaterial({ color:'#ffffff', emissive:'#ffffff', emissiveIntensity:2.3, roughness:.55 }),
    screen: new THREE.MeshStandardMaterial({ color:'#343638', emissive:'#c7c9cb', emissiveIntensity:.12, roughness:.26 }),
    trim: standard('#d7dadd', .5), glass: new THREE.MeshStandardMaterial({ color:'#ffffff', emissive:'#ffffff', emissiveIntensity:.8, roughness:.35, metalness:0 })
  };
  const floorBump = (textures.vinyl || textures.carpet).clone();
  floorBump.repeat.set(width, depth); floorBump.needsUpdate = true;
  palette.floor.bumpMap = floorBump; palette.floor.bumpScale = .00006;
  const nightCarpetBump=(textures.carpet||textures.vinyl).clone();
  nightCarpetBump.repeat.set(width*1.2,depth*1.2);nightCarpetBump.needsUpdate=true;
  const unitBox = new THREE.BoxGeometry(1, 1, 1);
  const unitCylinder = new THREE.CylinderGeometry(1, 1, 1, 20);
  const batches = new Map();
  const dummy = new THREE.Object3D();
  const up = new THREE.Vector3(0, 1, 0);
  const batch = (geometry, material, position, scale, quaternion, cast = false) => {
    const key = `${batchParent.uuid}:${geometry.uuid}:${material.uuid}:${cast}`;
    if (!batches.has(key)) batches.set(key, { geometry, material, cast, parent:batchParent, matrices:[] });
    dummy.position.set(...position); dummy.scale.set(...scale);
    dummy.quaternion.copy(quaternion || new THREE.Quaternion()); dummy.updateMatrix();
    batches.get(key).matrices.push(dummy.matrix.clone());
  };
  const yawQuaternion = a => new THREE.Quaternion().setFromAxisAngle(up, a);
  const box = (w,h,d,x,y,z,mat,yaw=0,cast=false) =>
    batch(unitBox,mat,[x,y,z],[w,h,d],yawQuaternion(yaw),cast);
  const rod = (a,b,r,mat=palette.steel,cast=false) => {
    const start=new THREE.Vector3(...a), end=new THREE.Vector3(...b), direction=end.clone().sub(start);
    batch(unitCylinder,mat,start.clone().add(end).multiplyScalar(.5).toArray(),[r,direction.length(),r],new THREE.Quaternion().setFromUnitVectors(up,direction.normalize()),cast);
  };
  const cylinder=(r,h,x,y,z,mat,cast=false)=>batch(unitCylinder,mat,[x,y,z],[r,h,r],null,cast);
  const plane = (w,h,x,y,z,mat,yaw=0) => {
    const mesh=new THREE.Mesh(new THREE.PlaneGeometry(w,h),mat);
    mesh.position.set(x,y,z);mesh.rotation.y=yaw;mesh.receiveShadow=true;group.add(mesh);return mesh;
  };
  const canvasMaterial = (width,height,draw) => {
    const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;
    const context=canvas.getContext('2d');draw(context,width,height);
    const map=new THREE.CanvasTexture(canvas);map.colorSpace=THREE.SRGBColorSpace;map.anisotropy=8;
    return new THREE.MeshStandardMaterial({color:'#ffffff',map,roughness:.86});
  };

  const floor=new THREE.Mesh(new THREE.PlaneGeometry(width,depth),palette.floor);
  floor.name='Pale satin exhibition floor';floor.rotation.x=-Math.PI/2;floor.position.y=-.012;
  floor.receiveShadow=true;group.add(floor);
  // Almost invisible expansion joints give the seamless resin floor a credible scale.
  const seam=standard('#d4d6d8',.56);
  for(let x=-60;x<=60;x+=6)box(.002,.0003,depth,x,-.0117,0,seam);
  for(let z=-48;z<=48;z+=6)box(width,.0003,.002,0,-.0117,z,seam);

  // Full-height white walls and eighteen-metre clerestory modules enclose the larger arena.
  for(const z of [-halfDepth,halfDepth]){
    box(width,6,.28,0,3,z,palette.wall);
    box(width,12.2,.28,0,12.1,z,palette.upper);
    for(let x=-54;x<=54;x+=18){
      box(.012,ceilingHeight,.018,x,ceilingHeight/2,z+(z<0?.155:-.155),palette.wallJoint);
      box(16.7,4.0,.035,x,14.0,z+(z<0?.18:-.18),palette.glass);
      for(const y of [11.97,16.03])box(16.78,.045,.055,x,y,z+(z<0?.20:-.20),palette.white);
    }
  }
  for(const x of [-halfWidth,halfWidth]){
    box(.28,6,depth,x,3,0,palette.wall);
    box(.28,12.2,depth,x,12.1,0,palette.upper);
    for(let z=-45;z<=45;z+=18){
      box(.018,ceilingHeight,.012,x+(x<0?.155:-.155),ceilingHeight/2,z,palette.wallJoint);
      box(.035,4.0,16.7,x+(x<0?.18:-.18),14.0,z,palette.glass);
      for(const y of [11.97,16.03])box(.055,.045,16.78,x+(x<0?.20:-.20),y,z,palette.white);
    }
  }
  const exit=canvasMaterial(512,128,(ctx,w,h)=>{
    ctx.fillStyle='#335c50';ctx.fillRect(0,0,w,h);ctx.fillStyle='#f6faf6';ctx.font='500 66px Arial';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText('←  EXIT',w/2,h/2);
  });
  for(const z of [-halfDepth+.19,halfDepth-.19])for(const x of [-46,-14,32]){
    const yaw=z<0?0:Math.PI;
    box(2.55,2.95,.10,x,1.475,z,palette.steel);
    box(2.4,2.85,.12,x,1.435,z+(z<0?.06:-.06),palette.door);
    box(.018,2.83,.135,x,1.43,z+(z<0?.07:-.07),palette.steel);
    for(const s of [-1,1])box(.83,.035,.06,x+s*.61,1.08,z+(z<0?.15:-.15),palette.aluminum);
    plane(.85,.21,x,3.17,z+(z<0?.13:-.13),exit,yaw);
  }
  // Flush service portals blend into the lower wall, with a restrained aluminum reveal.
  for(const x of [-halfWidth+.2,halfWidth-.2])for(const z of [-34,34]){
    box(.06,3.4,4.2,x,1.7,z,palette.wallJoint);
    box(.08,3.34,4.14,x+(x<0?.018:-.018),1.7,z,palette.door);
    box(.10,3.32,.012,x+(x<0?.03:-.03),1.7,z,palette.wallJoint);
    for(const s of [-1,1])box(.12,.035,.76,x+(x<0?.06:-.06),1.10,z+s*.68,palette.aluminum);
  }

  // A continuous white soffit replaces exposed industrial latticework. Broad, shallow
  // light wells leave generous white margins, like a contemporary technology pavilion.
  batchParent=dayRoof;
  box(width,.18,depth,0,ceilingHeight+.09,0,palette.roof);
  for(const x of [-54,-36,-18,0,18,36,54])box(.035,.055,depth,x,ceilingHeight-.0275,0,palette.white);
  for(const z of [-45,-27,-9,9,27,45])box(width,.055,.035,0,ceilingHeight-.0275,z,palette.white);
  for(const [x,y,z] of HALL_LIGHT_POSITIONS){
    box(10.28,.23,7.28,x,y+.14,z,palette.white);
    box(10.10,.025,7.10,x,y+.010,z,palette.wallJoint);
    box(10.00,.025,7.00,x,y,z,palette.lighting);
  }
  // Night uses a separate exposed structure: a dark deck, substantial white
  // load-bearing beams, restrained services and many small individual luminaires.
  // Keeping these batches separate preserves the original day roof exactly.
  batchParent=nightRoof;
  const nightDeck=standard('#181a1d',.91);
  const nightServices=standard('#303338',.68,.30);
  const nightBeam=standard('#e9e9e6',.67);
  const highBayHousing=standard('#3b3d40',.5,.45);
  const highBayLens=new THREE.MeshStandardMaterial({color:'#fffaf2',emissive:'#fff4e3',emissiveIntensity:7,roughness:.5});
  box(width,.18,depth,0,ceilingHeight+.09,0,nightDeck);
  // Fine ribs in the roof deck are visible between the deep white beams.
  for(let x=-63;x<=63;x+=1.8)box(.055,.09,depth,x,17.935,0,nightServices);
  for(const z of [-45,-27,-9,9,27,45]){
    box(width,1.30,.78,0,17.20,z,nightBeam);
    box(width,.14,1.10,0,16.62,z,nightBeam);
    box(width,.10,1.10,0,17.80,z,nightBeam);
  }
  for(const x of [-54,-36,-18,0,18,36,54]){
    box(.70,1.18,depth,x,17.26,0,nightBeam);
    box(1.02,.13,depth,x,16.735,0,nightBeam);
    box(1.02,.10,depth,x,17.80,0,nightBeam);
  }
  // Dark service trusses and cable trays sit above the bright beam undersides.
  for(const z of [-36,0,36]){
    for(const y of [17.45,17.85])box(width,.055,.055,0,y,z,nightServices);
    for(let x=-63;x<63;x+=4.5){
      const rise=Math.round((x+63)/4.5)%2===0;
      rod([x,rise?17.45:17.85,z],[x+4.5,rise?17.85:17.45,z],.016,nightServices);
    }
  }
  for(const x of [-45,-9,27]){
    box(.34,.08,depth-2,x,17.54,0,nightServices);
    for(const side of [-1,1])box(.025,.16,depth-2,x+side*.17,17.57,0,nightServices);
    rod([x+.72,17.60,-halfDepth+1],[x+.72,17.60,halfDepth-1],.12,nightServices);
  }
  for(const [x,y,z] of NIGHT_LIGHT_POSITIONS){
    cylinder(.27,.20,x,y+.12,z,highBayHousing);
    cylinder(.245,.028,x,y+.016,z,palette.aluminum);
    cylinder(.225,.014,x,y,z,highBayLens);
    rod([x,y+.22,z],[x,17.91,z],.009,nightServices);
  }
  // A single batched optical glow softens the high-bay pinpoints without adding
  // luminous geometry or washing the surrounding roof in broad floating orbs.
  const haloCanvas=document.createElement('canvas');haloCanvas.width=haloCanvas.height=128;
  const haloContext=haloCanvas.getContext('2d');
  const haloGradient=haloContext.createRadialGradient(64,64,0,64,64,64);
  for(const [offset,alpha] of [[0,1],[.06,.9],[.16,.30],[.34,.065],[.62,.012],[1,0]])
    haloGradient.addColorStop(offset,`rgba(255,255,255,${alpha})`);
  haloContext.fillStyle=haloGradient;haloContext.fillRect(0,0,128,128);
  const haloTexture=new THREE.CanvasTexture(haloCanvas);haloTexture.colorSpace=THREE.SRGBColorSpace;
  const haloGeometry=new THREE.BufferGeometry();
  haloGeometry.setAttribute('position',new THREE.Float32BufferAttribute(NIGHT_LIGHT_POSITIONS.flatMap(([x,y,z])=>[x,y-.025,z]),3));
  const haloMaterial=new THREE.PointsMaterial({
    color:'#fff6e6',map:haloTexture,size:1.2,sizeAttenuation:true,opacity:.28,
    transparent:true,blending:THREE.AdditiveBlending,depthWrite:false,depthTest:true,toneMapped:false
  });
  const halos=new THREE.Points(haloGeometry,haloMaterial);halos.name='Subtle high-bay optical glow';nightRoof.add(halos);
  batchParent=group;
  // Fine banner wires disappear into the clean soffit above the booth.
  for(let n=0;n<4;n++){
    const a=Math.PI/4+n*Math.PI/2,x=Math.cos(a)*2.4,z=Math.sin(a)*2.4;
    rod([x,5.38,z],[x,ceilingHeight-.01,z],.0025,palette.aluminum);
  }

  const signage=canvasMaterial(1536,384,(ctx,w,h)=>{
    ctx.fillStyle='#f4f5f5';ctx.fillRect(0,0,w,h);ctx.fillStyle='#56636a';ctx.font='500 106px Arial';ctx.fillText('EXHIBITION',95,158);
    ctx.fillStyle='#8b969b';ctx.font='400 47px Arial';ctx.fillText('RESEARCH   /   COMMUNITY   /   IDEAS',100,270);
    ctx.font='400 120px Arial';ctx.fillStyle='#56636a';ctx.fillText('→',1260,205);
  });
  for(const [x,z,yaw] of [[-22,-32,0],[40,16,-Math.PI/2],[-40,18,Math.PI/2]]){
    box(4.5,1.125,.10,x,9.6,z,palette.white,yaw);
    plane(4.46,1.10,x+Math.sin(yaw)*.056,9.6,z+Math.cos(yaw)*.056,signage,yaw);
    for(const s of [-1,1])rod([x+Math.cos(yaw)*s*1.8,10.17,z-Math.sin(yaw)*s*1.8],[x+Math.cos(yaw)*s*1.8,ceilingHeight-.01,z-Math.sin(yaw)*s*1.8],.007,palette.aluminum);
  }

  // Neighboring stands are plain architectural context: no copy, graphics or identity colors.
  const neighborCarpet=standard('#e5e6e7',.65);
  function stand(px,pz,yaw,serial){
    const c=Math.cos(yaw),s=Math.sin(yaw);
    const world=(x,z)=>[px+c*x+s*z,pz-s*x+c*z];
    const b=(w,h,d,x,y,z,mat=palette.white,cast=false)=>{const [wx,wz]=world(x,z);box(w,h,d,wx,y,wz,mat,yaw,cast);};
    const r=(a,b,rad,mat)=>{const [ax,az]=world(a[0],a[2]),[bx,bz]=world(b[0],b[2]);rod([ax,a[1],az],[bx,b[1],bz],rad,mat);};
    const cy=(rad,h,x,y,z,mat)=>{const [wx,wz]=world(x,z);cylinder(rad,h,wx,y,wz,mat);};
    const w=serial%3===0?5.8:5.4,d=4.6;
    b(w,.045,d,0,.012,0,neighborCarpet);
    b(w,2.85,.10,0,1.465,-d/2+.06,palette.white,true);
    b(.09,2.85,2.5,-w/2+.04,1.465,-1.02,palette.white,true);
    // Seam strips, perimeter posts and a shallow fascia create real build depth.
    for(const x of [-w/2,0,w/2])b(.035,2.9,.14,x,1.47,-d/2+.07,palette.aluminum);
    b(w+.05,.43,.23,0,2.90,-d/2+.08,palette.white);
    b(.10,2.9,.10,-w/2,1.47,1.18,palette.aluminum);
    b(.11,.10,3.5,-w/2,2.88,-.52,palette.aluminum);
    // Plain reception cabinet and a shadowed plinth.
    b(1.38,.96,.59,-1.30,.515,1.26,palette.counter,true);
    b(1.47,.045,.68,-1.30,1.017,1.26,palette.white,true);
    b(1.30,.09,.52,-1.30,.08,1.26,palette.dark);
    b(.31,.014,.24,-1.42,1.047,1.23,palette.dark);
    b(.29,.20,.018,-1.42,1.16,1.14,palette.steel);
    // Display housing and blank neutral screen.
    b(1.18,.69,.065,1.22,1.82,-2.165,palette.dark);
    b(1.10,.61,.008,1.22,1.82,-2.127,palette.screen);
    // Round meeting table and two compact stools.
    cy(.38,.035,1.26,1.025,.50,palette.white);
    cy(.035,.96,1.26,.53,.50,palette.aluminum);
    cy(.23,.025,1.26,.058,.50,palette.aluminum);
    for(const a of [.15,Math.PI+.2]){
      const x=1.26+Math.sin(a)*.68,z=.50+Math.cos(a)*.68;
      cy(.19,.047,x,.77,z,palette.stool);
      for(const sx of [-1,1])for(const sz of [-1,1])r([x+sx*.14,.05,z+sz*.14],[x+sx*.11,.75,z+sz*.11],.012,palette.aluminum);
      r([x-.14,.32,z+.14],[x+.14,.32,z+.14],.009,palette.aluminum);
      b(.38,.22,.028,x,1.0,z-.17,palette.stool);
      for(const sx of [-1,1])r([x+sx*.15,.77,z-.14],[x+sx*.15,1.10,z-.17],.009,palette.aluminum);
    }
    // Three projecting wall lights bring recognizable exhibition hardware to the silhouettes.
    for(const x of [-1.8,0,1.8]){
      r([x,2.92,-2.20],[x,3.13,-1.82],.013,palette.steel);
      b(.23,.055,.13,x,3.13,-1.80,palette.dark);
      b(.19,.009,.10,x,3.098,-1.80,palette.lighting);
    }
    if(serial%3===0){
      b(.64,2.38,.28,w/2-.43,1.23,1.52,palette.white);
    }
  }
  NEIGHBOR_STANDS.forEach(([x,z,yaw],serial)=>stand(x,z,yaw,serial));

  for(const {geometry,material,cast,parent,matrices} of batches.values()){
    const mesh=new THREE.InstancedMesh(geometry,material,matrices.length);
    matrices.forEach((matrix,i)=>mesh.setMatrixAt(i,matrix));mesh.instanceMatrix.needsUpdate=true;
    mesh.castShadow=cast;mesh.receiveShadow=true;mesh.name='Batched exhibition architecture';mesh.computeBoundingSphere();parent.add(mesh);
  }
  group.userData.representative=true;
  group.userData.neighborCount=NEIGHBOR_STANDS.length;
  group.userData.arena=ARENA_SPEC;
  let theme='day';
  function setTheme(nextTheme){
    if(nextTheme!=='day'&&nextTheme!=='night')throw new TypeError('Scene theme must be day or night');
    theme=nextTheme;
    const night=theme==='night';
    dayRoof.visible=!night;nightRoof.visible=night;
    // The evening event reference uses charcoal aisle carpet. Booth platforms and
    // printed materials remain untouched; the pale satin hall floor restores by day.
    palette.floor.color.set(night?'#343638':'#d8dadc');
    palette.floor.roughness=night?.95:.42;
    palette.floor.bumpMap=night?nightCarpetBump:floorBump;
    palette.floor.bumpScale=night?.0009:.00006;
    seam.color.set(night?'#333537':'#d4d6d8');seam.roughness=night?.98:.56;
    palette.glass.color.set(night?'#20242a':'#ffffff');
    palette.glass.emissive.set(night?'#30363d':'#ffffff');
    palette.glass.emissiveIntensity=night?.035:.8;
    palette.lighting.emissiveIntensity=night?4.2:2.3;
    palette.screen.emissiveIntensity=night?.32:.12;
    group.userData.theme=theme;
    return theme;
  }
  group.userData.theme=theme;
  return {group,reflectionPosition:new THREE.Vector3(0,2,0),lightPositions:HALL_LIGHT_POSITIONS,nightLightPositions:NIGHT_LIGHT_POSITIONS,setTheme,get theme(){return theme;}};
}
