import * as THREE from 'three';

const PER_LETTER = 260;

/** The kick of powder under each letter as it lands. */
export class Puffs {
  constructor(letters) {
    const n = letters.length * PER_LETTER;
    const base = new Float32Array(n * 3);
    const dir = new Float32Array(n * 3);
    const colour = new Float32Array(n * 3);
    const info = new Float32Array(n * 2);
    letters.forEach(({ rest, halfW, colour: c }, l) => {
      for (let j = 0; j < PER_LETTER; j++) {
        const i = l * PER_LETTER + j;
        const a = Math.random() * Math.PI * 2;
        const speed = 0.12 + Math.random() ** 2 * 0.75;
        base.set([rest.x + Math.cos(a) * halfW, 0.01, rest.z + Math.sin(a) * 0.16], i * 3);
        dir.set([Math.cos(a) * speed, 0.05 + Math.random() ** 3 * 0.5, Math.sin(a) * speed], i * 3);
        colour.set([c.r, c.g, c.b], i * 3);
        info.set([l, Math.random()], i * 2);
      }
    });
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(base, 3));
    geo.setAttribute('aDir', new THREE.BufferAttribute(dir, 3));
    geo.setAttribute('aColor', new THREE.BufferAttribute(colour, 3));
    geo.setAttribute('aInfo', new THREE.BufferAttribute(info, 2));

    this.uniforms = {
      uAge: { value: letters.map(() => 99) },
      uSize: { value: 26 },
    };
    this.points = new THREE.Points(geo, new THREE.ShaderMaterial({
      uniforms: this.uniforms,
      vertexShader: `
        uniform float uAge[${letters.length}];
        uniform float uSize;
        attribute vec3 aDir;
        attribute vec3 aColor;
        attribute vec2 aInfo;
        varying vec3 vColor;
        void main() {
          float age = uAge[int(aInfo.x)];
          float life = 0.7 + aInfo.y * 0.9;
          float out_ = 1.0 - exp(-4.5 * age);
          vec3 p = position + aDir * out_;
          p.y = max(0.005, p.y - age * age * 0.28);
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          gl_Position = projectionMatrix * mv;
          vColor = aColor * (0.8 + aInfo.y * 0.4);
          gl_PointSize = uSize * (0.5 + aInfo.y) * max(0.0, 1.0 - age / life) / -mv.z;
          if (gl_PointSize < 0.35) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
        }`,
      fragmentShader: `
        varying vec3 vColor;
        void main() {
          if (length(gl_PointCoord - 0.5) > 0.5) discard;
          gl_FragColor = vec4(vColor, 1.0);
          #include <colorspace_fragment>
        }`,
    }));
    this.points.frustumCulled = false;
  }

  hit(i) { this.uniforms.uAge.value[i] = 0; }

  update(dt) {
    const ages = this.uniforms.uAge.value;
    for (let i = 0; i < ages.length; i++) ages[i] += dt;
  }
}
