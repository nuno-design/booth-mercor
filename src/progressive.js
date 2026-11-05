import * as THREE from 'three';
import { Pass, FullScreenQuad } from 'three/addons/postprocessing/Pass.js';

// Accumulate linear-light frames with subpixel camera jitter and an area-sampled
// shadow source. This resolves fine edges and soft penumbrae without Monte Carlo grain.
class AccumulationPass extends Pass {
  constructor(){
    super();this.enabled=false;this.samples=0;
    this.history=new THREE.WebGLRenderTarget(1,1,{type:THREE.HalfFloatType,depthBuffer:false});
    this.material=new THREE.ShaderMaterial({
      uniforms:{current:{value:null},history:{value:this.history.texture},weight:{value:1}},
      vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader:'uniform sampler2D current;uniform sampler2D history;uniform float weight;varying vec2 vUv;void main(){vec4 now=texture2D(current,vUv);gl_FragColor=weight>=1.?now:mix(texture2D(history,vUv),now,weight);}',
      depthTest:false,depthWrite:false,blending:THREE.NoBlending,toneMapped:false
    });
    this.copy=new THREE.ShaderMaterial({uniforms:{map:{value:null}},vertexShader:this.material.vertexShader,
      fragmentShader:'uniform sampler2D map;varying vec2 vUv;void main(){gl_FragColor=texture2D(map,vUv);}',depthTest:false,depthWrite:false,blending:THREE.NoBlending,toneMapped:false});
    this.quad=new FullScreenQuad(this.material);this.copyQuad=new FullScreenQuad(this.copy);
  }
  setSize(w,h){this.history.setSize(w,h);this.samples=0;}
  render(renderer,writeBuffer,readBuffer){
    this.material.uniforms.current.value=readBuffer.texture;
    this.material.uniforms.weight.value=1/(this.samples+1);
    renderer.setRenderTarget(writeBuffer);this.quad.render(renderer);
    this.copy.uniforms.map.value=writeBuffer.texture;
    renderer.setRenderTarget(this.history);this.copyQuad.render(renderer);
    this.samples++;
  }
  dispose(){this.history.dispose();this.material.dispose();this.copy.dispose();this.quad.dispose();this.copyQuad.dispose();}
}
const halton=(i,base)=>{let f=1,result=0;for(;i>0;i=Math.floor(i/base)){f/=base;result+=f*(i%base);}return result;};
export function createProgressiveRenderer(renderer,scene,camera,preview){
  const accumulator=new AccumulationPass();
  preview.composer.insertPass(accumulator,preview.composer.passes.length-1);
  const origin=preview.key.position.clone(),size=new THREE.Vector2();
  const reset=()=>{
    accumulator.samples=0;accumulator.enabled=false;camera.clearViewOffset();
    preview.key.position.copy(origin);renderer.shadowMap.needsUpdate=true;
    renderer.domElement.dataset.renderSamples='0';
  };
  return {
    reset,
    render(){
      if(accumulator.samples>=64)return;
      const i=accumulator.samples+1;
      renderer.getDrawingBufferSize(size);
      camera.setViewOffset(size.x,size.y,halton(i,2)-.5,halton(i,3)-.5,size.x,size.y);
      const r=(preview.shadowRadius??1.15)*Math.sqrt(halton(i,5)),a=halton(i,7)*Math.PI*2;
      preview.key.position.copy(origin).add(new THREE.Vector3(Math.cos(a)*r,0,Math.sin(a)*r));
      renderer.shadowMap.needsUpdate=true;accumulator.enabled=true;
      preview.render();accumulator.enabled=false;camera.clearViewOffset();
      renderer.domElement.dataset.renderSamples=String(accumulator.samples);
    },
    dispose(){preview.composer.removePass(accumulator);accumulator.dispose();}
  };
}
