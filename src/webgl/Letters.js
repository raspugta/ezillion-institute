import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { crumble, crumbleDepth } from './crumble.js';
import { LETTER_COLOURS } from '../stages.js';

const GRAVITY = 26;          // word units / s²
const DROP = 5.5;            // start height above rest, word units
const RESTITUTION = 0.34;
const STAGGER = 0.17;
const FIRST = 0.35;

/**
 * E · Z · I · L · L · I · O · N — dropped one by one, bounced, settled,
 * then crumbled left to right by `dissolve`, the same front the dust shader reads.
 */
export class Letters {
  constructor(gltfScene, { onImpact } = {}) {
    this.group = new THREE.Group();
    this.onImpact = onImpact;
    this.time = 0;
    this.started = false;

    this.uniforms = { uFront: { value: -0.15 }, uSpaceScale: { value: 1 } };
    const options = {
      uniforms: this.uniforms,
      space: '(modelMatrix * vec4(transformed, 1.0)).xyz / uSpaceScale',
      value: 'dissolveValue(vSpace)',
    };
    const depth = crumbleDepth(options);

    const meshes = [];
    gltfScene.traverse((o) => o.isMesh && meshes.push(o));
    meshes.sort((a, b) => a.name.localeCompare(b.name));

    this.items = meshes.map((mesh, i) => {
      mesh.material = crumble(new THREE.MeshPhysicalMaterial({
        color: LETTER_COLOURS[i], roughness: 0.42, clearcoat: 0.6, clearcoatRoughness: 0.25,
      }), options);
      mesh.customDepthMaterial = depth;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.geometry.computeBoundingBox();
      const bb = mesh.geometry.boundingBox;
      this.group.add(mesh);
      const rnd = (a) => (Math.random() - 0.5) * 2 * a;
      return {
        mesh,
        rest: mesh.position.clone(),
        halfH: (bb.max.y - bb.min.y) / 2,
        halfW: (bb.max.x - bb.min.x) / 2,
        colour: new THREE.Color(LETTER_COLOURS[i]),
        start: FIRST + i * STAGGER + (i === 0 ? 0 : rnd(0.03)),
        rot: new THREE.Vector3(),
        rotVel: new THREE.Vector3(),
      };
    });
    this.drop();
    this.started = false;
  }

  setScale(s) {
    this.group.scale.setScalar(s);
    this.uniforms.uSpaceScale.value = s;
  }

  /** Every letter surface in word space — where the dust is born. */
  mergedGeometry() {
    const geos = this.items.map(({ mesh, rest }) => {
      const g = mesh.geometry.clone();
      g.applyMatrix4(new THREE.Matrix4().makeTranslation(rest.x, rest.y, rest.z));
      for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
      return g;
    });
    return mergeGeometries(geos);
  }

  /** Lift everything out of frame and let it fall, one letter at a time. */
  drop() {
    this.started = true;
    this.time = 0;
    const rnd = (a) => (Math.random() - 0.5) * 2 * a;
    for (const it of this.items) {
      Object.assign(it, { y: DROP + rnd(0.6), vy: 0, landed: false, settled: false, squash: 0, squashVel: 0 });
      it.rot.set(rnd(0.5), rnd(0.7), rnd(0.35));
      it.rotVel.set(rnd(2), rnd(2.5), rnd(1.5));
      it.mesh.visible = false;
    }
  }

  /** Drop everything instantly into place (skip / reduced motion). */
  settleAll() {
    this.started = true;
    this.time = 99;
    for (const it of this.items) {
      Object.assign(it, { y: 0, vy: 0, landed: true, settled: true, squash: 0, squashVel: 0 });
      it.rot.set(0, 0, 0);
      it.rotVel.set(0, 0, 0);
    }
  }

  /** Poke a standing letter: it jumps, lands, kicks up powder. */
  hop(i) {
    const it = this.items[i];
    if (!it.settled) return;
    it.settled = false;
    it.vy = 6.2;
    it.rotVel.set((Math.random() - 0.5) * 5, (Math.random() - 0.5) * 9, (Math.random() - 0.5) * 5);
  }

  update(dt, dissolve) {
    this.uniforms.uFront.value = dissolve;
    this.group.visible = dissolve < 1.1;
    if (!this.started || !this.group.visible) return;

    this.time += dt;
    const steps = 4;
    const h = dt / steps;

    for (const [index, it] of this.items.entries()) {
      if (this.time < it.start) continue;
      it.mesh.visible = true;

      for (let s = 0; s < steps; s++) {
        if (!it.settled) {
          it.vy -= GRAVITY * h;
          it.y += it.vy * h;
          if (it.y <= 0) {
            it.y = 0;
            const speed = -it.vy;
            if (speed > 1.4) {
              it.vy = speed * RESTITUTION;
              it.squashVel -= speed * 0.09;
              if (!it.landed) it.rotVel.multiplyScalar(0.2);
              it.landed = true;
              this.onImpact?.(speed, index);
            } else {
              it.vy = 0;
              it.settled = true;
            }
          }
        }

        if (it.landed) {
          // critically-damped-ish spring back to upright
          it.rotVel.addScaledVector(it.rot, -160 * h).multiplyScalar(1 - 16 * h);
        }
        it.rot.addScaledVector(it.rotVel, h);

        it.squashVel += (-420 * it.squash - 18 * it.squashVel) * h;
        it.squash += it.squashVel * h;
      }

      const sq = THREE.MathUtils.clamp(it.squash, -0.25, 0.25);
      it.mesh.scale.set(1 - sq * 0.5, 1 + sq, 1 - sq * 0.5);
      it.mesh.position.set(it.rest.x, it.rest.y + it.y + it.halfH * sq, it.rest.z);
      it.mesh.rotation.set(it.rot.x, it.rot.y, it.rot.z);
    }
  }
}
