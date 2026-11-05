import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { BUILD } from './construction.js';

const BOX_WIDTH = .985, BOX_DEPTH = .450, BOX_HEIGHT = .750, WALL_CLEARANCE = .010;
const PLANTER_X = BUILD.curveX + BUILD.outerRadius + WALL_CLEARANCE + BOX_DEPTH / 2;
export const PLANTER_SPEC = Object.freeze({
  width: BOX_WIDTH,
  depth: BOX_DEPTH,
  height: BOX_HEIGHT,
  rimThickness: .012,
  soilHeight: BOX_HEIGHT - .035,
  footHeight: .014,
  foliageHeight: .25,
  canopyWidth: 1.03,
  canopyDepth: .50,
  canopyBackOverhang: .008,
  wallClearance: WALL_CLEARANCE,
  orientation: 'Width follows the 985 mm wing face; local back (-Z) faces the wing',
  positions: Object.freeze([Object.freeze([-PLANTER_X, 0]), Object.freeze([PLANTER_X, 0])]),
  rotationsY: Object.freeze([-Math.PI / 2, Math.PI / 2])
});
const LEAF_CAMBER = .013;
const CANOPY_BOUNDS = Object.freeze({
  minX: -PLANTER_SPEC.canopyWidth / 2,
  maxX: PLANTER_SPEC.canopyWidth / 2,
  minZ: -BOX_DEPTH / 2 - PLANTER_SPEC.canopyBackOverhang,
  maxZ: -BOX_DEPTH / 2 - PLANTER_SPEC.canopyBackOverhang + PLANTER_SPEC.canopyDepth,
  maxY: BOX_HEIGHT + PLANTER_SPEC.foliageHeight
});

const UP = new THREE.Vector3(0, 1, 0);
const GREEN = ['#587332', '#45632e', '#6b813a', '#38582d', '#728741'];
const seededRandom = initial => {
  let state = initial >>> 0;
  return () => ((state = (1664525 * state + 1013904223) >>> 0) / 4294967296);
};

function mergedMesh(name, geometries, material, parent, castShadow = true) {
  const geometry = mergeGeometries(geometries, false);
  for (const source of geometries) source.dispose();
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = name;
  mesh.castShadow = castShadow;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function boxGeometry(width, height, depth, x, y, z, bevel = .0018) {
  const geometry = new RoundedBoxGeometry(width, height, depth, 1, bevel);
  geometry.translate(x, y, z);
  return geometry;
}

function leafGeometry(curve, width, phase, color, random) {
  const longitudinal = 20, across = 6;
  const positions = [], colors = [], indices = [];
  const base = new THREE.Color(color);
  const offset = (random() - .5) * .12;
  const twisted = (random() - .5) * .42;
  const side = new THREE.Vector3(), normal = new THREE.Vector3();
  for (let i = 0; i <= longitudinal; i++) {
    const t = i / longitudinal;
    const center = curve.getPoint(t), tangent = curve.getTangent(t).normalize();
    side.crossVectors(UP, tangent).normalize();
    if (side.lengthSq() < .01) side.set(Math.cos(phase), 0, -Math.sin(phase));
    side.applyAxisAngle(tangent, twisted * Math.sin(t * Math.PI));
    normal.crossVectors(tangent, side).normalize();
    // Broad, rounded shoulders and a short pointed tip give a heart-shaped blade.
    // The wide basal lobes overlap neighboring leaves and hide the planting bed.
    const silhouette = Math.pow(Math.max(0, Math.sin(Math.PI * Math.pow(t, .72))), .58) * (1 - .18 * t);
    const halfWidth = Math.max(.0007 * (1 - t), width * .5 * silhouette);
    for (let j = 0; j <= across; j++) {
      const u = j / across * 2 - 1;
      const asymmetry = 1 + offset * u + .028 * Math.sin(t * Math.PI * 3 + phase) * Math.abs(u);
      const camber = LEAF_CAMBER * Math.sin(Math.PI * t) * (1 - u * u);
      const edgeRipple = .0024 * Math.sin(t * Math.PI * 5 + phase) * Math.pow(Math.abs(u), 3) * Math.sin(Math.PI * t);
      const point = center.clone().addScaledVector(side, u * halfWidth * asymmetry).addScaledVector(normal, camber + edgeRipple);
      positions.push(point.x, point.y, point.z);
      const ridge = Math.exp(-u * u * 12);
      const shade = .91 + ridge * .11 + .055 * Math.sin(Math.PI * t);
      colors.push(base.r * shade, base.g * shade, base.b * shade);
      if (i < longitudinal && j < across) {
        const a = i * (across + 1) + j, b = a + across + 1;
        indices.push(a, b, a + 1, a + 1, b, b + 1);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  // Reposition the whole blade, rather than clipping its edges, to clear the wing
  // and keep natural leaf silhouettes around the shallow planter. Move its curve
  // with it so the petiole and midrib still meet the leaf accurately.
  geometry.computeBoundingBox();
  const bounds=geometry.boundingBox;
  const fit=(min,max,low,high)=>min<low?low-min:max>high?high-max:0;
  const correction=new THREE.Vector3(
    fit(bounds.min.x,bounds.max.x,CANOPY_BOUNDS.minX,CANOPY_BOUNDS.maxX),
    Math.min(0,CANOPY_BOUNDS.maxY-bounds.max.y),
    fit(bounds.min.z,bounds.max.z,CANOPY_BOUNDS.minZ,CANOPY_BOUNDS.maxZ)
  );
  geometry.translate(correction.x,correction.y,correction.z);
  for(const point of [curve.v0,curve.v1,curve.v2,curve.v3])point.add(correction);
  geometry.computeVertexNormals();
  return geometry;
}

function soilGeometry(random) {
  const width = PLANTER_SPEC.width - PLANTER_SPEC.rimThickness * 2 - .002;
  const depth = PLANTER_SPEC.depth - PLANTER_SPEC.rimThickness * 2 - .002;
  const geometry = new THREE.PlaneGeometry(width, depth, 32, 16);
  geometry.rotateX(-Math.PI / 2);
  const positions = geometry.attributes.position;
  for (let i = 0; i < positions.count; i++) positions.setY(i, PLANTER_SPEC.soilHeight + (random() - .5) * .004);
  geometry.computeVertexNormals();
  return geometry;
}

function plant(parent, seed, materials) {
  const random = seededRandom(seed);
  const { width, depth, height, rimThickness: rim, footHeight } = PLANTER_SPEC;
  const bodyHeight = height - footHeight;
  const bodyCenter = footHeight + bodyHeight / 2;
  // Four separate thin walls leave a genuine recessed, open top. Softened edges catch light.
  const walls = [
    boxGeometry(width, bodyHeight, rim, 0, bodyCenter, (depth - rim) / 2),
    boxGeometry(width, bodyHeight, rim, 0, bodyCenter, -(depth - rim) / 2),
    boxGeometry(rim, bodyHeight, depth - rim * 2, (width - rim) / 2, bodyCenter, 0),
    boxGeometry(rim, bodyHeight, depth - rim * 2, -(width - rim) / 2, bodyCenter, 0),
    boxGeometry(width - rim * 2, .018, depth - rim * 2, 0, footHeight + .009, 0)
  ];
  const box=mergedMesh('Planter with open inset top', walls, materials.box, parent);
  box.userData.planterBody=true;
  const feet = [];
  const footX=width/2-.065, footZ=depth/2-.065;
  for (const x of [-footX, footX]) for (const z of [-footZ, footZ])
    feet.push(boxGeometry(.045, footHeight, .045, x, footHeight / 2, z, .001));
  mergedMesh('Recessed planter feet', feet, materials.feet, parent);
  const soil = new THREE.Mesh(soilGeometry(random), materials.soil);
  soil.name = 'Recessed dark planting soil';
  soil.receiveShadow = true;
  parent.add(soil);

  const leaves = [], stems = [];
  // Four interlocking broad-leaf specimens create a low, continuous canopy. The
  // lower layer spreads across the full opening; upper leaves vary its silhouette.
  const clusters = [[-.36,.025],[-.12,-.035],[.12,.035],[.36,-.025]];
  clusters.forEach(([clusterX,clusterZ], clusterIndex) => {
    const angularOffset = random() * Math.PI * 2;
    for (let i = 0; i < 19; i++) {
      const tier = i < 10 ? 0 : i < 16 ? 1 : 2;
      const tierIndex = tier === 0 ? i : tier === 1 ? i - 10 : i - 16;
      const count = tier === 0 ? 10 : tier === 1 ? 6 : 3;
      const angle = angularOffset + tierIndex / count * Math.PI * 2 + tier * .44 + (random() - .5) * .34;
      const direction = new THREE.Vector3(Math.sin(angle), 0, Math.cos(angle));
      const lateral = new THREE.Vector3(Math.cos(angle), 0, -Math.sin(angle));
      const startRadius = .012 + random() * .018;
      const startHeight = height + (tier === 0 ? .025 + random() * .026 : tier === 1 ? .075 + random() * .030 : .115 + random() * .025);
      const endRadius = tier === 0 ? .23 + random() * .045 : tier === 1 ? .18 + random() * .055 : .10 + random() * .055;
      const endHeight = height + (tier === 0 ? .012 + random() * .040 : tier === 1 ? .105 + random() * .045 : .205 + random() * .025);
      const leafWidth = tier === 0 ? .19 + random() * .045 : tier === 1 ? .175 + random() * .04 : .14 + random() * .035;
      const origin = new THREE.Vector3(clusterX, 0, clusterZ);
      const start = origin.clone().addScaledVector(direction, startRadius);start.y = startHeight;
      const end = origin.clone().addScaledVector(direction, endRadius).addScaledVector(lateral, (random() - .5) * .025);end.y = endHeight;
      const control1 = start.clone().addScaledVector(direction, .07);control1.y += tier === 0 ? .065 : .06;
      const control2 = end.clone().addScaledVector(direction, -.055);control2.y += tier === 0 ? .075 : tier === 1 ? .055 : .012;
      const blade = new THREE.CubicBezierCurve3(start, control1, control2, end);
      leaves.push(leafGeometry(blade, leafWidth, angle, GREEN[(i + clusterIndex + Math.floor(random() * GREEN.length)) % GREEN.length], random));

      const root = new THREE.Vector3(clusterX+(random()-.5)*.042, PLANTER_SPEC.soilHeight-.004, clusterZ+(random()-.5)*.042);
      const petiole1=root.clone().addScaledVector(direction,.012);petiole1.y+=.025;
      const petiole2=start.clone().addScaledVector(direction,-.018);petiole2.y-=.018;
      const petiole=new THREE.CubicBezierCurve3(root,petiole1,petiole2,start);
      stems.push(new THREE.TubeGeometry(petiole,8,tier===2?.0016:.0021,5,false));
      // Subtle ribs follow the cupped blade, with the same bounds as the leaf surface.
      const ribPoints=[];
      for(let n=0;n<=14;n++){
        const t=n/14*.91,point=blade.getPoint(t),tangent=blade.getTangent(t).normalize();
        const side=new THREE.Vector3().crossVectors(UP,tangent).normalize();
        const normal=new THREE.Vector3().crossVectors(tangent,side).normalize();
        point.addScaledVector(normal,LEAF_CAMBER*Math.sin(Math.PI*t)+.0005);
        point.x=THREE.MathUtils.clamp(point.x,CANOPY_BOUNDS.minX+.001,CANOPY_BOUNDS.maxX-.001);
        point.z=THREE.MathUtils.clamp(point.z,CANOPY_BOUNDS.minZ+.001,CANOPY_BOUNDS.maxZ-.001);
        point.y=Math.min(point.y,CANOPY_BOUNDS.maxY-.001);
        ribPoints.push(point);
      }
      stems.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(ribPoints),16,.0005,4,false));
    }
  });
  mergedMesh('Overlapping heart-shaped broad leaves', leaves, materials.leaf, parent);
  mergedMesh('Natural stems and leaf midribs', stems, materials.stem, parent);
}

export function createPlanters(parent, { positions = PLANTER_SPEC.positions, rotationsY = PLANTER_SPEC.rotationsY } = {}) {
  const group = new THREE.Group();
  group.name = 'Mercor side planters';
  parent.add(group);
  const materials = {
    box: new THREE.MeshStandardMaterial({ color: '#4f39f6', roughness: .57, metalness: 0 }),
    feet: new THREE.MeshStandardMaterial({ color: '#25252b', roughness: .88 }),
    soil: new THREE.MeshStandardMaterial({ color: '#27251f', roughness: 1 }),
    stem: new THREE.MeshStandardMaterial({ color: '#627c3a', roughness: .61 }),
    leaf: new THREE.MeshPhysicalMaterial({
      color: '#ffffff', vertexColors: true, side: THREE.DoubleSide,
      roughness: .50, metalness: 0, clearcoat: .09, clearcoatRoughness: .48
    })
  };
  positions.forEach(([x, z], index) => {
    const specimen = new THREE.Group();
    specimen.name = `Planter ${index + 1}`;
    specimen.position.set(x, 0, z);
    specimen.rotation.y=rotationsY[index]??(x<0?-Math.PI/2:Math.PI/2);
    group.add(specimen);
    plant(specimen, 52471 + index * 8317, materials);
  });
  group.userData.specification = PLANTER_SPEC;
  return group;
}
