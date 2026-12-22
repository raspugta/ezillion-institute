import * as THREE from 'three';
import { crumble } from './crumble.js';

/** A mesh that forms out of the powder, and falls back into it. */
export class Solid {
  constructor(geometry, material) {
    geometry.computeBoundingBox();
    const { min, max } = geometry.boundingBox;
    const h = (max.y - min.y).toFixed(4);
    const y0 = min.y.toFixed(4);
    const freq = (4.2 / (max.y - min.y)).toFixed(4);

    this.uniforms = { uFront: { value: 2 }, uSpaceScale: { value: 1 } };
    crumble(material, {
      uniforms: this.uniforms,
      space: 'transformed',
      value: `1.0 - ((vSpace.y - (${y0})) / ${h} * 0.5 + (snoise(vSpace * ${freq}) * 0.5 + 0.5) * 0.4 + (snoise(vSpace * ${freq} * 4.0) * 0.5 + 0.5) * 0.1)`,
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
