import * as THREE from 'three';
import { crumble } from './crumble.js';

/** A mesh that forms out of the powder, and falls back into it. */
export class Solid {
  constructor(geometry, material) {
    geometry.computeBoundingBox();
    const { min, max } = geometry.boundingBox;

    // uFit is (lowest y, height): sizes go in as numbers, not as GLSL, so every
    // object shares one compiled shader
    this.uniforms = {
      uFront: { value: 2 }, uSpaceScale: { value: 1 },
      uFit: { value: new THREE.Vector2(min.y, max.y - min.y) },
    };
    crumble(material, {
      uniforms: this.uniforms,
      space: 'transformed',
      value: `1.0 - ((vSpace.y - uFit.x) / uFit.y * 0.5 + (snoise(vSpace * 4.2 / uFit.y) * 0.5 + 0.5) * 0.4 + (snoise(vSpace * 16.8 / uFit.y) * 0.5 + 0.5) * 0.1)`,
    });

    this.geometry = geometry;
    this.mesh = new THREE.Mesh(geometry, material);
    this.mesh.matrixAutoUpdate = false;
    this.mesh.visible = false;
  }

  update(solid, matrix) {
    this.mesh.visible = solid > 0.001;
    this.uniforms.uFront.value = 1.05 - solid * 1.2;
    this.mesh.matrix.copy(matrix);
    this.mesh.matrixWorldNeedsUpdate = true;
  }
}
