import * as THREE from 'three';

// Drawing dimensions are in metres. Joint width and fabric thickness are review assumptions.
export const CLADDING = Object.freeze({flat:.003,curved:.002,fabric:.001,joint:.003,jointRecess:.004,printOffset:.00015});
const outerRadius=.798/(Math.PI/2),innerRadius=.707/(Math.PI/2);
const storageHeight=2.349+CLADDING.joint+.489+2*.0075;
const fasciaBottom=.0075+2.349+CLADDING.joint;
const doorTop=fasciaBottom-CLADDING.joint;
const doorSidesTop=doorTop-.058-CLADDING.joint;
const headerStart=.5+CLADDING.fabric+CLADDING.joint;
export const BUILD = Object.freeze({
  storageHeight,fasciaBottom,fasciaCenter:fasciaBottom+.489/2,
  doorTop,doorSidesTop,doorSidesBottom:doorSidesTop-2.287,
  doorInfillBottom:doorSidesTop-2.287+(2.287-2.256)/2,
  outerRadius,innerRadius,frameDepth:outerRadius-innerRadius,
  curveX:headerStart+1.977+CLADDING.joint,
  curveY:2.349+CLADDING.joint,
  headerStart,
  headerLength:1.977
});

// Real inward-facing triangles remain visible to front-face-only depth/normal
// passes, including GTAO, instead of relying on a BackSide display material.
export function inwardCylinderGeometry(radius,height,segments=160){
  const geometry=new THREE.CylinderGeometry(radius,radius,height,segments,1,true);
  const indices=geometry.index.array,normals=geometry.getAttribute('normal');
  for(let i=0;i<indices.length;i+=3){
    const second=indices[i+1];indices[i+1]=indices[i+2];indices[i+2]=second;
  }
  for(let i=0;i<normals.count;i++)normals.setXYZ(i,-normals.getX(i),-normals.getY(i),-normals.getZ(i));
  return geometry;
}

// A closed quarter-annulus gives both the frame and the thin curved Foamex real edge thickness.
export function quarterArcGeometry(inner,outer,width,cx,cy,side){
  const shape=new THREE.Shape();
  for(let i=0;i<=64;i++){
    const a=i/64*Math.PI/2,x=cx+side*outer*Math.cos(a),y=cy+outer*Math.sin(a);
    i===0?shape.moveTo(x,y):shape.lineTo(x,y);
  }
  for(let i=64;i>=0;i--){const a=i/64*Math.PI/2;shape.lineTo(cx+side*inner*Math.cos(a),cy+inner*Math.sin(a));}
  shape.closePath();
  const geometry=new THREE.ExtrudeGeometry(shape,{depth:width,bevelEnabled:false,curveSegments:64});
  geometry.translate(0,0,-width/2);
  return geometry;
}
