import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Static conference visitors, in metres. Each named child can be moved independently.
// Clothing is deliberately quiet so the booth remains the focus of the scene.
export function createAttendees(scene) {
  const attendees = new THREE.Group();
  attendees.name = 'Conference attendees';
  const materials = new Map();
  const finish = (color, roughness = .9) => {
    const key = `${color}:${roughness}`;
    if (!materials.has(key)) materials.set(key, new THREE.MeshStandardMaterial({color, roughness}));
    return materials.get(key);
  };
  const clothing = ['#343d4c', '#66676b', '#d1d0cd', '#454b50', '#777b80'];
  const trousers = ['#303338', '#43464c', '#535a62', '#454440'];
  const complexions = ['#ba8063', '#d5a385', '#845b46', '#af795c', '#e0b79a'];
  const hairColors = ['#302a25', '#4a3a2e', '#8b8278', '#262526'];
  const shoes = finish('#27292c', .8);
  const badge = finish('#e6e6e4', .65);
  const strap = finish('#555965');
  const sphere = new THREE.SphereGeometry(1, 14, 10);
  const badgeGeometry = new THREE.BoxGeometry(.055, .074, .003);
  const hairGeometry = makeHair();
  hairGeometry.userData.shared = true;

  function ellipsoid(person, name, position, scale, material, rotation = null) {
    const mesh = new THREE.Mesh(sphere, material);
    mesh.name = name;
    mesh.position.set(...position);
    mesh.scale.set(...scale);
    if (rotation) mesh.rotation.set(...rotation);
    person.add(mesh);
    return mesh;
  }

  function bodyPart(person, name, sections, material) {
    const mesh = new THREE.Mesh(loft(sections), material);
    mesh.name = name;
    person.add(mesh);
    return mesh;
  }

  function limb(person, name, points, widths, depths, material) {
    const path = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p)), false, 'centripetal');
    const sections = [];
    for (let i = 0; i <= 8; i++) {
      const t = i / 8;
      const point = path.getPoint(t);
      const segment = Math.min(widths.length - 2, Math.floor(t * (widths.length - 1)));
      const blend = t * (widths.length - 1) - segment;
      sections.push({center:point.toArray(), tangent:path.getTangent(t),
        width:THREE.MathUtils.lerp(widths[segment], widths[segment + 1], blend),
        depth:THREE.MathUtils.lerp(depths[segment], depths[segment + 1], blend)});
    }
    return bodyPart(person, name, sections, material);
  }

  const arrangements = [
    {name:'West conversation 1', x:-15, z:-10, yaw:-1.88, height:1.76, pose:'talk', look:-.1, palette:0},
    {name:'West conversation 2', x:-16.6, z:-10.5, yaw:1.27, height:1.67, pose:'listen', look:.12, palette:1},
    {name:'East conversation 1', x:12, z:-13, yaw:2.08, height:1.82, pose:'gesture', look:.08, palette:2},
    {name:'East conversation 2', x:12.9, z:-13.5, yaw:-1.06, height:1.70, pose:'listen', look:-.08, palette:3},
    {name:'Front aisle visitor', x:-12, z:35, yaw:.4, height:1.72, pose:'walk', look:0, palette:4},
    {name:'Rear east visitor', x:26, z:-26, yaw:-.8, height:1.84, pose:'walk', look:.12, palette:0},
    {name:'West aisle conversation 1', x:-24, z:6, yaw:-1.11, height:1.65, pose:'talk', look:0, palette:3},
    {name:'West aisle conversation 2', x:-25.2, z:6.6, yaw:2.03, height:1.78, pose:'listen', look:-.12, palette:2},
    {name:'East aisle visitor', x:30, z:10, yaw:-.35, height:1.74, pose:'walk', look:-.08, palette:1},
    {name:'Distant visitor', x:7, z:34, yaw:2.65, height:1.69, pose:'walk', look:0, palette:4},
  ];

  for (const [index, spec] of arrangements.entries()) {
    const person = new THREE.Group();
    person.name = spec.name;
    person.userData = {attendee:true, height:spec.height, pose:spec.pose};
    const shirt = finish(clothing[spec.palette]);
    const pants = finish(trousers[index % trousers.length]);
    const skin = finish(complexions[index % complexions.length], .8);
    const hair = finish(hairColors[index % hairColors.length]);
    const ring = (y, width, depth, z = 0) => ({center:[0, y, z], width, depth});

    // The shoulder and waist sections produce a cloth silhouette, with no exposed joints.
    bodyPart(person, 'Shirt', [
      ring(.89,.173,.106), ring(.95,.177,.109), ring(1.06,.165,.108),
      ring(1.23,.199,.117), ring(1.34,.218,.106), ring(1.40,.192,.089),
      ring(1.445,.106,.064), ring(1.46,.060,.052)
    ], shirt);
    bodyPart(person, 'Trouser seat', [ring(.78,.155,.098),ring(.83,.18,.106),ring(.95,.17,.106)], pants);
    ellipsoid(person, 'Neck', [0,1.475,0], [.043,.068,.044], skin);

    // An oval head and a restrained hair cap suggest a person without stylized facial features.
    const head = new THREE.Group();
    head.position.set(0,1.613,0);
    head.rotation.y = spec.look;
    head.rotation.z = spec.pose === 'listen' ? -.035 : .015;
    person.add(head);
    ellipsoid(head, 'Head', [0,0,0], [.079,.119,.086], skin);
    const hairMesh = new THREE.Mesh(hairGeometry, hair);
    hairMesh.name = 'Hair'; head.add(hairMesh);
    ellipsoid(head, 'Left ear', [-.078,-.011,0], [.012,.023,.015], skin);
    ellipsoid(head, 'Right ear', [.078,-.011,0], [.012,.023,.015], skin);

    for (const side of [-1, 1]) {
      const walking = spec.pose === 'walk';
      const ankleZ = walking ? side * .20 : side * .026;
      const kneeZ = walking ? side * .10 + .025 : .018;
      limb(person, 'Trouser leg', [[side*.091,.86,0],[side*.105,.49,kneeZ],[side*.113,.095,ankleZ]],
        [.096,.077,.053], [.096,.076,.058], pants);
      ellipsoid(person, 'Shoe', [side*.113,.044,ankleZ+.035], [.058,.043,.126], shoes,
        [0,side*.075,walking?side*.015:0]);

      let elbow = [side*.251,1.105,.02];
      let wrist = [side*.245,.925,.04];
      if (walking) {
        elbow = [side*.247,1.12,-side*.055];
        wrist = [side*.255,.945,-side*.125];
      } else if (spec.pose === 'talk' && side === -1) {
        elbow = [-.285,1.13,.052]; wrist = [-.172,1.145,.235];
      } else if (spec.pose === 'gesture' && side === 1) {
        elbow = [.28,1.11,.052]; wrist = [.352,1.18,.233];
      } else if (spec.pose === 'listen' && side === 1) {
        elbow = [.248,1.12,.025]; wrist = [.17,1.015,.142];
      }
      limb(person, 'Sleeve', [[side*.205,1.358,0], elbow, wrist], [.074,.059,.039], [.076,.060,.04], shirt);
      const handDirection = new THREE.Vector3(...wrist).sub(new THREE.Vector3(...elbow)).normalize();
      const handPosition = new THREE.Vector3(...wrist).addScaledVector(handDirection,.044);
      const hand = ellipsoid(person, 'Hand', handPosition.toArray(), [.033,.064,.025], skin);
      hand.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),handDirection);
    }

    // Two fine fabric straps and a small blank badge read as conference attire at aisle distance.
    for (const side of [-1,1]) {
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(side*.048,1.445,.052),
        new THREE.Vector3(side*.052,1.31,.116),
        new THREE.Vector3(side*.012,1.196,.121)
      ]);
      const ribbon = new THREE.Mesh(new THREE.TubeGeometry(curve,6,.003,3,false),strap);
      ribbon.name = 'Lanyard'; person.add(ribbon);
    }
    const pass = new THREE.Mesh(badgeGeometry,badge);
    pass.name='Conference badge'; pass.position.set(0,1.166,.121); person.add(pass);

    mergePerson(person);
    person.scale.setScalar(spec.height / 1.737);
    person.rotation.y = spec.yaw;
    person.position.set(spec.x,0,spec.z);
    attendees.add(person);
  }

  // These shared source geometries have been baked into the material batches.
  sphere.dispose(); badgeGeometry.dispose(); hairGeometry.dispose();
  if (scene) scene.add(attendees);
  return attendees;
}

function loft(sections, segments = 12) {
  const vertices=[], indices=[];
  const forward=new THREE.Vector3(0,0,1);
  for (const section of sections) {
    const tangent = section.tangent?.clone().normalize() || new THREE.Vector3(0,1,0);
    const sideways = new THREE.Vector3().crossVectors(tangent,forward).normalize();
    if (sideways.lengthSq() < .01) sideways.set(1,0,0);
    const depthAxis = new THREE.Vector3().crossVectors(sideways,tangent).normalize();
    const center = new THREE.Vector3(...section.center);
    for (let j=0;j<segments;j++) {
      const angle=j/segments*Math.PI*2;
      const point=center.clone().addScaledVector(sideways,Math.cos(angle)*section.width)
        .addScaledVector(depthAxis,Math.sin(angle)*section.depth);
      vertices.push(point.x,point.y,point.z);
    }
  }
  for (let i=0;i<sections.length-1;i++) for (let j=0;j<segments;j++) {
    const a=i*segments+j,b=i*segments+(j+1)%segments,c=a+segments,d=b+segments;
    indices.push(a,c,b,b,c,d);
  }
  const bottom=vertices.length/3; vertices.push(...sections[0].center);
  const top=vertices.length/3; vertices.push(...sections.at(-1).center);
  for (let j=0;j<segments;j++) {
    indices.push(bottom,j,(j+1)%segments);
    const last=(sections.length-1)*segments;
    indices.push(top,last+(j+1)%segments,last+j);
  }
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
  geometry.setIndex(indices); geometry.computeVertexNormals();
  return geometry;
}

function makeHair() {
  const vertices=[],indices=[],segments=16,rings=7;
  for(let i=0;i<=rings;i++) for(let j=0;j<=segments;j++) {
    const a=j/segments*Math.PI*2;
    const front=(Math.sin(a)+1)/2;
    const hairline=THREE.MathUtils.lerp(1.94,1.23,front);
    const theta=.035+i/rings*hairline;
    vertices.push(Math.cos(a)*Math.sin(theta)*.082,Math.cos(theta)*.122+.002,Math.sin(a)*Math.sin(theta)*.089);
    if(i<rings&&j<segments) {const k=i*(segments+1)+j;indices.push(k,k+1,k+segments+1,k+1,k+segments+2,k+segments+1);}
  }
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
  geometry.setIndex(indices); geometry.computeVertexNormals(); return geometry;
}

function mergePerson(person) {
  person.updateMatrixWorld(true);
  const batches=new Map(),temporary=[],owned=new Set();
  person.traverse(part=>{
    if(!part.isMesh)return;
    const geometry=part.geometry.clone().applyMatrix4(part.matrixWorld).toNonIndexed();
    for(const attribute of Object.keys(geometry.attributes)) if(!['position','normal'].includes(attribute))geometry.deleteAttribute(attribute);
    if(!batches.has(part.material))batches.set(part.material,[]);
    batches.get(part.material).push(geometry); temporary.push(geometry);
    // These are per-person geometries; shared head/hand/shoe/badge sources are disposed once by the caller.
    if(!part.geometry.userData.shared&&(part.geometry.type==='BufferGeometry'||part.geometry.type==='TubeGeometry'))owned.add(part.geometry);
  });
  person.clear();
  for(const [material,geometries] of batches) {
    const mesh=new THREE.Mesh(mergeGeometries(geometries,false),material);
    mesh.name='Attendee material batch'; mesh.castShadow=true; mesh.receiveShadow=true; person.add(mesh);
  }
  temporary.forEach(geometry=>geometry.dispose());
  owned.forEach(geometry=>geometry.dispose());
}
