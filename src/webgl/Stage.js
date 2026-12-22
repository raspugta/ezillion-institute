import * as THREE from 'three';
import { HDRLoader } from 'three/examples/jsm/loaders/HDRLoader.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { Letters } from './Letters.js';
import { Dust } from './Dust.js';
import { Puffs } from './Puffs.js';
import { Solid } from './Solid.js';
import { programs } from '../content.js';
import { stages, BUST, FIRST_PROGRAM, DUNE, WORD, STAGE_COUNT } from '../stages.js';

const { smoothstep, lerp, clamp, degToRad } = THREE.MathUtils;
const DIST = 10;
const EYE = 0.4;

// resting pose of each course object: x tilt, y turn, size
const POSES = {
  network: [0.15, 0.3], bubble: [0.1, -0.42], gamepad: [0.3, -0.35], robot: [0.1, -0.42], pencil: [0.1, 0.35],
  clapper: [0.12, -0.5], stack: [0.42, 0.6, 0.88], lock: [0.12, -0.45],
};

/**
 * Renderer, camera and actors. The page writes two numbers, `state.dissolve`
 * (the intro) and `state.stage` (the scroll), and everything here follows.
 */
export class Stage {
  constructor(canvas, { onProgress, calm = false } = {}) {
    this.calm = calm;
    this.small = matchMedia('(max-width: 820px)').matches;

    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
    this.renderer.setClearColor(0x000000, 0); // the backdrop is CSS, underneath
    this.renderer.toneMapping = THREE.NeutralToneMapping; // keeps saturated pigment saturated
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(32, 1, 0.1, 80);

    this.state = { dissolve: -0.15, stage: 0 };
    this.pointer = new THREE.Vector2();
    this.pointerSmooth = new THREE.Vector2();
    this.pointerSeen = false;
    this.pointerForce = 0;
    this.shake = 0;
    this.burstAge = 99;
    this.time = 0;
    this.matrices = Array.from({ length: STAGE_COUNT }, () => new THREE.Matrix4());
    this.tints = stages.map(({ tint, tintAmount = 0 }) => {
      const c = new THREE.Color(tint ?? '#ffffff');
      return new THREE.Vector4(c.r, c.g, c.b, tintAmount);
    });
    this.accents = stages.map(({ accent, tint }) => new THREE.Color(accent ?? tint ?? '#ffffff'));
    this.raycaster = new THREE.Raycaster();

    this.manager = new THREE.LoadingManager();
    this.manager.onProgress = (_, loaded, total) => onProgress?.(loaded / total);
    this.clock = new THREE.Clock();
    this._lights();
  }

  _lights() {
    const key = new THREE.DirectionalLight('#ffffff', 2.4);
    key.position.set(-3.5, 8, 5);
    key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048);
    Object.assign(key.shadow.camera, { left: -7, right: 7, top: 5, bottom: -4, near: 1, far: 24 });
    key.shadow.radius = 5;
    key.shadow.bias = -0.0004;
    key.shadow.normalBias = 0.02;
    this.key = key;
    this.scene.add(key);

    // even fill, so the undersides stay in colour instead of going grey
    this.fill = new THREE.AmbientLight('#ffffff', 1.1);
    this.scene.add(this.fill);

    // coloured rims, only for the marble
    this.rims = [['#2f5bff', 3.4, 1.2, -1.6], ['#35d3ff', -3.2, 2.4, -1.4]].map(([c, x, y, z]) => {
      const l = new THREE.PointLight(c, 0, 12, 1.5);
      l.userData = { x, y, z };
      this.scene.add(l);
      return l;
    });

    this.floor = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.ShadowMaterial({ color: '#06123a' }));
    this.floor.rotation.x = -Math.PI / 2;
    this.floor.receiveShadow = true;
    this.scene.add(this.floor);
  }

  async load() {
    const gltf = new GLTFLoader(this.manager);
    const url = (p) => `${import.meta.env.BASE_URL}assets/${p}`;
    const [hdr, letters, bust, objects] = await Promise.all([
      new HDRLoader(this.manager).loadAsync(url('hdri/studio_small_09.hdr')),
      gltf.loadAsync(url('models/letters.glb')),
      gltf.loadAsync(url('models/bust/marble_bust_01_1k.gltf')),
      gltf.loadAsync(url('models/objects.glb')),
    ]);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromEquirectangular(hdr).texture;
    this.scene.environmentIntensity = 0.7;
    hdr.dispose();
    pmrem.dispose();

    this.letters = new Letters(letters.scene, {
      onImpact: (speed, i) => {
        if (!this.calm) this.shake = Math.min(this.shake + speed * 0.005, 0.09);
        if (speed > 5) this.puffs.hit(i);
      },
    });
    this.puffs = new Puffs(this.letters.items);
    this.letters.group.add(this.puffs.points);
    this.scene.add(this.letters.group);

    // stage index → solid object
    this.solids = new Map();
    this.solids.set(BUST, this._bust(bust.scene));
    programs.forEach((p, i) => {
      const { geometry } = objects.scene.getObjectByName(p.mesh);
      // each part is marked main (0) or accent (1) in the U of its UVs
      const tone = geometry.attributes.uv;
      const pair = [new THREE.Color(p.object), new THREE.Color(p.accent)];
      const colour = new THREE.BufferAttribute(new Float32Array(tone.count * 3), 3);
      for (let v = 0; v < tone.count; v++) pair[Math.round(tone.getX(v))].toArray(colour.array, v * 3);
      geometry.setAttribute('color', colour);
      const material = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.38, clearcoat: 0.7, clearcoatRoughness: 0.2 });
      this.solids.set(FIRST_PROGRAM + i, new Solid(geometry, material));
    });
    for (const s of this.solids.values()) this.scene.add(s.mesh);

    this.dust = new Dust({
      count: this.small ? 38000 : 90000,
      letterGeometry: this.letters.mergedGeometry(),
      letters: this.letters.items,
      surfaces: [...this.solids].map(([stage, s]) => [stage, s.geometry, stage !== BUST]),
    });
    this.scene.add(this.dust.points);
    this.resize();

    // draw every actor once, so nothing compiles or uploads mid-scroll
    for (const s of this.solids.values()) s.mesh.visible = true;
    await this.renderer.compileAsync(this.scene, this.camera);
    this.renderer.render(this.scene, this.camera);
    this.renderer.clear();
  }

  _bust(scene) {
    let src;
    scene.updateWorldMatrix(true, true);
    scene.traverse((o) => { if (o.isMesh) src ??= o; });
    const g = src.geometry.clone().applyMatrix4(src.matrixWorld);
    g.computeBoundingBox();
    const c = g.boundingBox.getCenter(new THREE.Vector3());
    const h = g.boundingBox.max.y - g.boundingBox.min.y;
    g.translate(-c.x, -c.y, -c.z).scale(1 / h, 1 / h, 1 / h);
    src.material.side = THREE.FrontSide;
    src.material.color.set('#c9dcff').multiplyScalar(2.7); // the scan is brown and weathered; bring it to a cool, pale marble
    return new Solid(g, src.material);
  }

  resize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    const ratio = Math.min(devicePixelRatio, this.small ? 2 : 1.75);
    this.renderer.setPixelRatio(ratio);
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();

    const visH = 2 * DIST * Math.tan(degToRad(this.camera.fov / 2));
    this.view = { w: visH * this.camera.aspect, h: visH, portrait: w / h < 0.9 };
    if (!this.dust) return;

    this.wordScale = Math.min((this.view.w * 0.84) / 4.274, 2.3);
    this.letters.setScale(this.wordScale);
    this.dust.uniforms.uWordScale.value = this.wordScale;
    // grains keep the same apparent size at any resolution
    const grain = 26 * ratio * clamp(h / 900, 0.8, 1.5);
    this.dust.uniforms.uSize.value = grain;
    this.puffs.uniforms.uSize.value = grain;
  }

  setPointer(x, y) {
    this.pointer.set(x, y);
    if (this.pointerForce < 0.01) this.pointerSmooth.set(x, y);
    this.pointerSeen = true;
  }

  /** A finger left the glass: let the powder close up again. */
  releasePointer() {
    this.pointerSeen = false;
    this.pointer.set(0, 0);
  }

  /** Is this point (-1…1) on the object now standing? */
  overObject(x, y) {
    const i = Math.round(this.state.stage);
    if (!this.solids?.has(i) || Math.abs(this.state.stage - i) > 0.1) return false;
    const { portrait } = this.view;
    const dx = (x - (this.focus.x * 2 - 1)) * this.camera.aspect;
    const dy = y - (1 - this.focus.y * 2);
    return Math.hypot(dx, dy) < (portrait ? 0.42 : 0.78);
  }

  /** Blow the standing object into powder; it forms again by itself. */
  burst() {
    if (this.burstAge > 0.9) this.burstAge = 0;
  }

  /** Where the current object sits on screen, 0…1: the colour floods open from here. */
  get focus() {
    return this.view.portrait ? { x: 0.5, y: 0.3 } : { x: 0.71, y: 0.5 };
  }

  _pose(stage, t) {
    const { w, h, portrait } = this.view;
    const x = (this.focus.x - 0.5) * w;
    const y = EYE + (0.5 - this.focus.y) * h;
    const away = this.state.stage - stage;
    const px = this.pointerSmooth.x;
    const py = this.pointerSmooth.y;
    const e = new THREE.Euler();
    const pos = new THREE.Vector3(x, y, 0);
    const scale = new THREE.Vector3();

    if (stage === 0) {
      e.set(0.92, 0, -0.3);
      pos.set(portrait ? 0 : w * 0.2, EYE + h * (portrait ? 0.17 : 0.15), -1.5);
      scale.setScalar(portrait ? 0.56 : 0.86);
    } else if (stage === BUST) {
      e.set(-py * 0.1, (portrait ? 0 : -0.35) + px * 0.45 + away * 1.6, 0);
      scale.setScalar(portrait ? h * 0.46 : h * 0.86);
      if (!portrait) pos.y -= h * 0.03;
    } else if (stage < DUNE) {
      const [rx, ry, size = 1] = POSES[programs[stage - FIRST_PROGRAM].mesh] ?? [0.12, -0.3];
      const sway = this.calm ? 0 : Math.sin(t * 0.5 + stage) * 0.16;
      e.set(rx - py * 0.25, ry + sway + px * 0.4 + away * 2.4, 0);
      pos.y += this.calm ? 0 : Math.sin(t * 0.8 + stage) * 0.06;
      scale.setScalar(size * (portrait ? Math.min(w * 0.36, h * 0.21) : Math.min(h * 0.36, w * 0.23)));
    } else if (stage === DUNE) {
      pos.set(0, EYE - h * 0.5 - 0.12, 0);
      scale.set(w * 0.5, h * (portrait ? 0.08 : 0.125), 0.9);
    } else {
      pos.set(0, 0, 0);
      scale.setScalar(this.wordScale);
    }
    return this.matrices[stage].compose(pos, new THREE.Quaternion().setFromEuler(e), scale);
  }

  tick() {
    const dt = Math.min(this.clock.getDelta(), 1 / 30);
    this.time += this.calm ? dt * 0.25 : dt;
    const t = this.time;
    const { stage, dissolve } = this.state;

    this.pointerSmooth.lerp(this.pointer, 1 - Math.pow(0.002, dt));

    // 1 while standing in front of the letters (intro and finale), 0 in between
    const intro = 1 - smoothstep(dissolve, 0.3, 1.9);
    const finale = smoothstep(stage, DUNE + 0.35, WORD);
    const atWord = Math.max(intro, finale);

    const finaleSolid = smoothstep(stage, WORD - 0.22, WORD - 0.01);
    this.letters.update(dt, stage > DUNE ? 1.1 - finaleSolid * 1.25 : dissolve);
    this.puffs.update(dt);

    this.shake *= Math.pow(0.004, dt);
    const jitter = () => (Math.random() - 0.5) * this.shake;
    const s = this.wordScale;
    const lookY = lerp(EYE, 0.38 * s, atWord);
    this.camera.position.set(
      this.pointerSmooth.x * 0.35 + jitter(),
      lerp(EYE, 0.38 * s + 1.5, atWord) + this.pointerSmooth.y * 0.2 + jitter(),
      DIST
    );
    this.camera.lookAt(0, lookY, 0);
    this.camera.updateMatrixWorld();

    this.floor.material.opacity = 0.34 * Math.max(1 - smoothstep(dissolve, 0.5, 1.1), finaleSolid);
    this.floor.visible = this.floor.material.opacity > 0.005;

    // --- powder -------------------------------------------------------------
    const from = clamp(Math.floor(stage), 0, STAGE_COUNT - 2);
    const blend = stage - from;
    const u = this.dust.uniforms;
    u.uFrom.value = from;
    u.uTo.value = from + 1;
    u.uBlend.value = blend;
    u.uFromMatrix.value = this._pose(from, t);
    u.uToMatrix.value = this._pose(from + 1, t);
    u.uFromTint.value = this.tints[from];
    u.uToTint.value = this.tints[from + 1];
    u.uFromAccent.value = this.accents[from];
    u.uToAccent.value = this.accents[from + 1];
    u.uTime.value = t;
    u.uDissolve.value = dissolve;

    // a quick push out, then a slow gather
    this.burstAge += dt;
    const b = this.burstAge;
    const burst = b < 0.14 ? smoothstep(b, 0, 0.14) : (1 - smoothstep(b, 0.14, 1.7)) ** 1.5;
    u.uBurst.value = burst;
    u.uBurstCentre.value.setFromMatrixPosition(this.matrices[Math.round(stage)]);

    let solidMax = finaleSolid;
    for (const [i, solid] of this.solids) {
      const amount = (1 - smoothstep(Math.abs(stage - i), 0.02, 0.24)) * (1 - smoothstep(burst, 0.02, 0.3));
      if (i === from || i === from + 1) solid.update(amount, this.matrices[i]);
      else solid.mesh.visible = false;
      solidMax = Math.max(solidMax, amount);
    }
    u.uSolid.value = smoothstep(solidMax, 0.55, 1);

    const onBust = 1 - smoothstep(Math.abs(stage - BUST), 0.1, 0.6);
    this.key.intensity = lerp(2.4, 1.9, onBust);
    this.fill.intensity = lerp(1.1, 0, onBust);
    this.scene.environmentIntensity = lerp(0.7, 0.3, onBust);
    const bx = (this.focus.x - 0.5) * this.view.w;
    for (const l of this.rims) {
      l.position.set(bx + l.userData.x, EYE + l.userData.y, l.userData.z);
      l.intensity = 46 * onBust;
    }

    // --- cursor ---------------------------------------------------------------
    this.raycaster.setFromCamera(this.pointerSmooth, this.camera);
    const { origin, direction } = this.raycaster.ray;
    u.uMouse.value.copy(origin).addScaledVector(direction, -origin.z / direction.z);
    this.pointerForce += ((this.pointerSeen ? 1 : 0) - this.pointerForce) * (1 - Math.pow(0.01, dt));
    u.uMouseStrength.value = this.pointerForce * (1 - intro);

    if (finaleSolid > 0.98 && this.pointerSeen) {
      this.raycaster.setFromCamera(this.pointer, this.camera);
      const hit = this.raycaster.intersectObjects(this.letters.items.map((it) => it.mesh), false)[0];
      const i = hit ? this.letters.items.findIndex((it) => it.mesh === hit.object) : -1;
      if (i !== -1 && i !== this.hovered) this.letters.hop(i);
      this.hovered = i;
    }

    this.renderer.render(this.scene, this.camera);
  }
}
