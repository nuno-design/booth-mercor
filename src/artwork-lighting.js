// Neutral diffuse bounce for Variant B's pale inks and white paint. The hall's
// low indirect light otherwise turns white vertical surfaces gray. Using the
// least-bright linear RGB channel leaves the navy and saturated purple alone.
// Direct lighting, fabric texture, shadows and contact occlusion still apply.
export function preservePaperWhites(material) {
  material.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <lights_fragment_maps>',
      `#include <lights_fragment_maps>
      float paperWhite = smoothstep(0.15, 0.92, min(diffuseColor.r, min(diffuseColor.g, diffuseColor.b)));
      irradiance += vec3(2.0 * paperWhite);`
    );
  };
  material.customProgramCacheKey = () => 'mercor-variant-b-paper-whites-v1';
  material.userData.paperWhiteFill = true;
  return material;
}
