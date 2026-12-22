import * as THREE from 'three';
import noise from '../shaders/noise.glsl?raw';
import dissolve from '../shaders/dissolve.glsl?raw';

/**
 * Teaches a built-in three material to crumble. `value` is GLSL that returns
 * the point at which a fragment goes; everything below `uFront` is gone.
 * Works on lit materials and on MeshDepthMaterial, so shadows crumble too.
 */
export function crumble(material, { uniforms, space, value }) {
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uSpaceScale;\nvarying vec3 vSpace;')
      .replace('#include <project_vertex>', `#include <project_vertex>\nvSpace = ${space};`);
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>\nuniform float uFront;\nuniform vec2 uFit;\nvarying vec3 vSpace;\n${noise}\n${dissolve}`
      )
      .replace(
        '#include <clipping_planes_fragment>',
        `#include <clipping_planes_fragment>
        float cv = ${value};
        if (cv < uFront) discard;
        float raw = 1.0 - smoothstep(0.0, 0.035, cv - uFront);`
      )
      // the freshly broken edge is chalky and a touch lighter
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.0), raw * 0.35);')
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 1.0, raw);');
  };
  material.customProgramCacheKey = () => space + value;
  return material;
}

export function crumbleDepth(options) {
  return crumble(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }), options);
}
