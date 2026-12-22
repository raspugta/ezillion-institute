import * as THREE from 'three';
import { MeshSurfaceSampler } from 'three/examples/jsm/math/MeshSurfaceSampler.js';
import noise from '../shaders/noise.glsl?raw';
import dissolve from '../shaders/dissolve.glsl?raw';
import vert from '../shaders/dust.vert?raw';
import frag from '../shaders/dust.frag?raw';
import { SPIRAL, DUNE, WORD, STAGE_COUNT } from '../stages.js';

const TEX_WIDTH = 512;
const LOOSE_SHARE = 0.004;

const gauss = () => Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(2 * Math.PI * Math.random());

/** One powder system for the whole page. `surfaces` is a list of [stage, geometry, has two tones]. */
export class Dust {
  constructor({ count, letterGeometry, letters, surfaces }) {
    const rows = Math.ceil(count / TEX_WIDTH);
    const data = new Float32Array(TEX_WIDTH * rows * STAGE_COUNT * 4);
    const put = (stage, i, x, y, z, tone = 0) => {
      const o = (stage * rows * TEX_WIDTH + i) * 4;
      data[o] = x; data[o + 1] = y; data[o + 2] = z; data[o + 3] = tone;
    };
    const p = new THREE.Vector3();
    const uv = new THREE.Vector2();
    const sample = (geometry, fn) => {
      const sampler = new MeshSurfaceSampler(new THREE.Mesh(geometry)).build();
      for (let i = 0; i < count; i++) { sampler.sample(p, undefined, undefined, uv); fn(i, p, uv.x); }
    };

    const letter = new Float32Array(count * 3);
    const colour = new Float32Array(count * 3);
    const rand = new Float32Array(count * 4);

    sample(letterGeometry, (i, s) => {
      letter.set([s.x, s.y, s.z], i * 3);
      put(WORD, i, s.x, s.y, s.z);
      const owner = letters.find((l) => Math.abs(s.x - l.rest.x) <= l.halfW + 0.02) ?? letters[0];
      colour.set([owner.colour.r, owner.colour.g, owner.colour.b], i * 3);
    });
    for (const [stage, geometry, toned] of surfaces) {
      sample(geometry, (i, s, tone) => put(stage, i, s.x, s.y, s.z, toned ? tone : 0));
    }

    const ARMS = 4;
    for (let i = 0; i < count; i++) {
      const loose = Math.random() < LOOSE_SHARE;
      rand.set([Math.random(), Math.random(), Math.random(), loose ? 1 : 0], i * 4);

      if (loose) {
        put(SPIRAL, i, (Math.random() - 0.5) * 16, (Math.random() - 0.5) * 8 + 0.4, Math.random() * -7 + 2.5);
      } else {
        const r = Math.random() ** 1.6 * 4.4 + 0.08;
        // same colour, same arm: the letters stay readable as streaks of pigment
        const arm = Math.floor(((letter[i * 3] / 4.274 + 0.5) * 8) % ARMS);
        const a = (arm / ARMS) * Math.PI * 2 + r * 1.05 + gauss() * 0.2;
        const spread = 0.05 + r * 0.075;
        put(SPIRAL, i, Math.cos(a) * r + gauss() * spread, gauss() * (0.1 + 0.32 * Math.exp(-r)), Math.sin(a) * r + gauss() * spread);
      }

      // a low drift of powder along the bottom of the screen; x is -1…1, y is height
      const x = THREE.MathUtils.clamp(letter[i * 3] / 2.137 + gauss() * 0.07, -1.15, 1.15) * 1.08;
      const z = (Math.random() - 0.5) * 2;
      const crest = 0.62 + 0.24 * Math.sin(x * 3.3 + 2.4) + 0.1 * Math.sin(x * 8.3 + z) - Math.abs(z) * 0.3;
      put(DUNE, i, x, Math.max(0, crest) * Math.random() ** 0.35 + Math.abs(gauss()) * 0.012, z);
    }

    const shapes = new THREE.DataTexture(data, TEX_WIDTH, rows * STAGE_COUNT, THREE.RGBAFormat, THREE.FloatType);
    shapes.needsUpdate = true;

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(letter, 3));
    geo.setAttribute('aColor', new THREE.BufferAttribute(colour, 3));
    geo.setAttribute('aRand', new THREE.BufferAttribute(rand, 4));

    const v = (value) => ({ value });
    this.uniforms = {
      uShapes: v(shapes), uRows: v(rows),
      uFrom: v(0), uTo: v(0), uBlend: v(0),
      uFromMatrix: v(new THREE.Matrix4()), uToMatrix: v(new THREE.Matrix4()),
      uFromTint: v(new THREE.Vector4()), uToTint: v(new THREE.Vector4()),
      uFromAccent: v(new THREE.Color()), uToAccent: v(new THREE.Color()),
      uSolid: v(0), uTime: v(0), uDissolve: v(-0.15), uWordScale: v(1), uSize: v(26),
      uBurst: v(0), uBurstCentre: v(new THREE.Vector3()),
      uMouse: v(new THREE.Vector3(99, 99, 0)), uMouseStrength: v(0),
    };
    const inline = (s) => s.replace('#include <noise>', noise).replace('#include <dissolve>', dissolve);
    this.points = new THREE.Points(geo, new THREE.ShaderMaterial({
      uniforms: this.uniforms, vertexShader: inline(vert), fragmentShader: frag,
    }));
    this.points.frustumCulled = false;
  }
}
