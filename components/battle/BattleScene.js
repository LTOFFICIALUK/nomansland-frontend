import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';

// World layout: bulls hold the west (-x), bears hold the east (+x).
// Price up pushes the front east. A round ends at either end zone.
const HALF = 46; // end zones at +/- HALF
const BASE = 60; // spawn depth behind each end zone
const DEPTH = 26; // half-width of the battle lane (z)
export const COLORS = { bull: 0x35e08a, bear: 0xff4d5e, front: 0xf2b84b };

export const PRESETS = {
  dusk: { label: 'Dusk', sky: [0x05060a, 0x2a1622, 0x7a3b2a], fog: 0x1a1016, fogD: 0.0105, hemi: [0x9a7a88, 0x1a140e, 0.9], sun: [0xffb080, 3.2], sunPos: [-60, 26, -40], ground: [0x2a241d, 0x4d4132] },
  night: { label: 'Night', sky: [0x010205, 0x050b18, 0x0d1a2e], fog: 0x05080f, fogD: 0.0125, hemi: [0x4a5c88, 0x080808, 0.6], sun: [0x9fc0ff, 1.7], sunPos: [40, 60, -30], ground: [0x16181c, 0x2a2f36] },
  dawn: { label: 'Dawn', sky: [0x0a0c14, 0x3a3346, 0xc98a6a], fog: 0x2a2228, fogD: 0.0095, hemi: [0x9a8aa0, 0x15110c, 0.7], sun: [0xffc59a, 2.2], sunPos: [70, 22, -50], ground: [0x2e281f, 0x564833] },
  storm: { label: 'Storm', sky: [0x020304, 0x101418, 0x262c30], fog: 0x0e1214, fogD: 0.016, hemi: [0x5d6b70, 0x070707, 0.5], sun: [0xbfd0d8, 1.3], sunPos: [-20, 70, 30], ground: [0x1c1e20, 0x353a3d] },
};

function rand(a, b) { return a + Math.random() * (b - a); }

// --- value noise for terrain ---
function hash(x, y) { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); }
function noise(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
function fbm(x, y) { let s = 0, a = 0.5, f = 1; for (let i = 0; i < 5; i++) { s += a * noise(x * f, y * f); f *= 2.03; a *= 0.5; } return s; }

const CRATERS = Array.from({ length: 38 }, () => [rand(-HALF - 10, HALF + 10), rand(-DEPTH, DEPTH), rand(1.6, 4.2)]);
export function heightAt(x, z) {
  let h = (fbm(x * 0.035 + 10, z * 0.035) - 0.5) * 3.2;
  h += (fbm(x * 0.12, z * 0.12 + 5) - 0.5) * 0.6;
  for (const [cx, cz, r] of CRATERS) {
    const d = Math.hypot(x - cx, z - cz) / r;
    if (d < 1.35) h += d < 1 ? -0.9 * (1 - d * d) : 0.35 * Math.sin((d - 1) / 0.35 * Math.PI);
  }
  // raised berms near each end zone
  const ez = Math.abs(Math.abs(x) - HALF);
  if (ez < 3) h += (1 - ez / 3) * 1.1;
  return h;
}

function softSprite() {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.35, 'rgba(255,255,255,0.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

function skyTexture(cols) {
  const c = document.createElement('canvas'); c.width = 4; c.height = 256;
  const g = c.getContext('2d');
  const gr = g.createLinearGradient(0, 0, 0, 256);
  const hex = (n) => '#' + n.toString(16).padStart(6, '0');
  gr.addColorStop(0, hex(cols[0])); gr.addColorStop(0.62, hex(cols[1])); gr.addColorStop(1, hex(cols[2]));
  g.fillStyle = gr; g.fillRect(0, 0, 4, 256);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

function soldierGeo() {
  const body = new THREE.CapsuleGeometry(0.28, 0.75, 3, 8); body.translate(0, 0.66, 0);
  const head = new THREE.SphereGeometry(0.22, 10, 8); head.translate(0, 1.42, 0);
  const helmet = new THREE.SphereGeometry(0.27, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2); helmet.translate(0, 1.47, 0);
  const pack = new THREE.BoxGeometry(0.34, 0.42, 0.26); pack.translate(-0.24, 0.85, 0);
  const rifle = new THREE.BoxGeometry(0.9, 0.07, 0.07); rifle.translate(0.38, 0.9, 0.18);
  return mergeGeometries([body, head, helmet, pack, rifle].map((g) => g.toNonIndexed()));
}

function tankGeo() {
  const hull = new THREE.BoxGeometry(3.0, 0.8, 1.9); hull.translate(0, 0.75, 0);
  const skirt = new THREE.BoxGeometry(3.3, 0.55, 2.2); skirt.translate(0, 0.38, 0);
  const turret = new THREE.CylinderGeometry(0.72, 0.85, 0.6, 10); turret.translate(-0.15, 1.42, 0);
  const barrel = new THREE.CylinderGeometry(0.1, 0.12, 2.2, 8); barrel.rotateZ(Math.PI / 2); barrel.translate(1.65, 1.48, 0);
  const hatch = new THREE.CylinderGeometry(0.25, 0.25, 0.14, 8); hatch.translate(-0.35, 1.78, 0.2);
  return mergeGeometries([hull, skirt, turret, barrel, hatch].map((g) => g.toNonIndexed()));
}

function aircraftGeo(kind) {
  if (kind === 'helicopter') {
    const body = new THREE.CapsuleGeometry(0.7, 2.2, 4, 10); body.rotateZ(Math.PI / 2);
    const tail = new THREE.BoxGeometry(3.2, 0.25, 0.25); tail.translate(-2.4, 0.25, 0);
    const fin = new THREE.BoxGeometry(0.5, 1, 0.1); fin.translate(-3.9, 0.6, 0);
    const rotor = new THREE.BoxGeometry(6.5, 0.05, 0.3); rotor.translate(0, 1.0, 0);
    const rotor2 = new THREE.BoxGeometry(0.3, 0.05, 6.5); rotor2.translate(0, 1.0, 0);
    const skid = new THREE.BoxGeometry(2.6, 0.08, 0.08); const s1 = skid.clone().translate(0, -0.9, 0.55); const s2 = skid.translate(0, -0.9, -0.55);
    return mergeGeometries([body, tail, fin, rotor, rotor2, s1, s2].map((g) => g.toNonIndexed()));
  }
  const fus = new THREE.ConeGeometry(0.55, 5.2, 10); fus.rotateZ(-Math.PI / 2);
  const wing = new THREE.BoxGeometry(1.6, 0.08, 6.4); wing.translate(-0.4, 0, 0);
  const tailw = new THREE.BoxGeometry(0.8, 0.06, 2.4); tailw.translate(-2.2, 0.1, 0);
  const fin = new THREE.BoxGeometry(0.9, 1.1, 0.08); fin.translate(-2.2, 0.55, 0);
  const scale = kind === 'bomber' ? 1.7 : 1;
  const g = mergeGeometries([fus, wing, tailw, fin].map((x) => x.toNonIndexed()));
  g.scale(scale, scale, scale);
  return g;
}

const MAX = { infantry: 320, tank: 48 };

export class BattleScene {
  constructor(container, opts = {}) {
    this.container = container;
    this.interactive = !!opts.interactive;
    this.mobile = !!opts.mobile;
    this.onShake = opts.onShake;
    this.sound = opts.sound || null;
    this.front = 0; this.frontTarget = 0;
    this.units = { bull: [], bear: [] };
    this.air = []; this.fx = []; this.tracers = [];
    this.clock = new THREE.Clock();
    this.shake = 0;
    this.pointer = { x: 0, y: 0 };
    this.pan = { x: 0, z: 0, zoom: 1 };
    this.keys = new Set();
    this.visible = true;
    this.activity = 0; // recent trade intensity, drives gunfire

    const w = container.clientWidth || 800, h = container.clientHeight || 500;
    const r = this.renderer = new THREE.WebGLRenderer({ antialias: !this.mobile, powerPreference: 'high-performance', alpha: false });
    r.setPixelRatio(Math.min(window.devicePixelRatio || 1, this.mobile ? 1.25 : 1.75));
    r.setSize(w, h);
    r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.3;
    r.outputColorSpace = THREE.SRGBColorSpace;
    r.shadowMap.enabled = !this.mobile; r.shadowMap.type = THREE.PCFSoftShadowMap;
    r.domElement.style.display = 'block';
    container.appendChild(r.domElement);

    const scene = this.scene = new THREE.Scene();
    const cam = this.camera = new THREE.PerspectiveCamera(this.mobile ? 52 : 38, w / h, 0.5, 600);
    this.camBase = new THREE.Vector3(0, this.mobile ? 34 : 23, this.mobile ? 78 : 60);
    cam.position.copy(this.camBase); cam.lookAt(0, 0, 0);

    this.sprite = softSprite();
    this.hemi = new THREE.HemisphereLight(0xffffff, 0x111111, 0.5); scene.add(this.hemi);
    const sun = this.sun = new THREE.DirectionalLight(0xffffff, 2);
    sun.castShadow = !this.mobile;
    sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, { left: -80, right: 80, top: 50, bottom: -50, near: 1, far: 260 });
    sun.shadow.bias = -0.0004;
    scene.add(sun); scene.add(sun.target);

    this.buildTerrain();
    this.buildMarkers();
    this.buildArmies();
    this.buildAtmosphere();
    this.buildFxPools();
    this.setPreset(opts.preset || 'dusk');

    if (!this.mobile) {
      this.composer = new EffectComposer(r);
      this.composer.addPass(new RenderPass(scene, cam));
      this.bloom = new UnrealBloomPass(new THREE.Vector2(w, h), 0.85, 0.55, 0.82);
      this.composer.addPass(this.bloom);
      this.composer.addPass(new OutputPass());
    }

    this.bind();
    this.loop = this.loop.bind(this);
    this.raf = requestAnimationFrame(this.loop);
  }

  // ---------------- construction ----------------
  buildTerrain() {
    const g = new THREE.PlaneGeometry(260, 150, 200, 110);
    g.rotateX(-Math.PI / 2);
    const pos = g.attributes.position;
    const col = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), z = pos.getZ(i);
      const y = heightAt(x, z);
      pos.setY(i, y);
      const t = THREE.MathUtils.clamp(0.5 + y * 0.18 + (hash(x * 3.1, z * 2.7) - 0.5) * 0.12, 0, 1);
      col[i * 3] = t; col[i * 3 + 1] = t; col[i * 3 + 2] = t;
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.computeVertexNormals();
    this.groundMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.96, metalness: 0.02, color: 0x2b241c });
    this.groundMat.onBeforeCompile = (sh) => {
      sh.uniforms.uLow = { value: new THREE.Color(0x15120f) };
      sh.uniforms.uHigh = { value: new THREE.Color(0x2b241c) };
      this.groundUniforms = sh.uniforms;
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform vec3 uLow; uniform vec3 uHigh;')
        .replace('#include <color_fragment>', '#include <color_fragment>\n diffuseColor.rgb = mix(uLow, uHigh, vColor.r);');
    };
    const mesh = new THREE.Mesh(g, this.groundMat);
    mesh.receiveShadow = true;
    this.scene.add(mesh);

    // debris: rocks and broken posts scattered across the field
    const rock = new THREE.DodecahedronGeometry(0.6, 0);
    const rocks = new THREE.InstancedMesh(rock, new THREE.MeshStandardMaterial({ color: 0x2a2622, roughness: 1 }), 160);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3();
    for (let i = 0; i < 160; i++) {
      const x = rand(-110, 110), z = rand(-60, 40);
      p.set(x, heightAt(x, z) + 0.1, z); q.setFromEuler(new THREE.Euler(rand(0, 3), rand(0, 3), rand(0, 3)));
      const k = rand(0.3, 1.5); s.set(k, k * rand(0.5, 1), k);
      rocks.setMatrixAt(i, m.compose(p, q, s));
    }
    rocks.castShadow = true; rocks.receiveShadow = true;
    this.scene.add(rocks);

    const post = new THREE.CylinderGeometry(0.07, 0.09, 1.3, 5); post.translate(0, 0.65, 0);
    const posts = new THREE.InstancedMesh(post, new THREE.MeshStandardMaterial({ color: 0x3a2f24, roughness: 1 }), 90);
    for (let i = 0; i < 90; i++) {
      const x = rand(-HALF + 4, HALF - 4), z = rand(-DEPTH, DEPTH);
      p.set(x, heightAt(x, z), z); q.setFromEuler(new THREE.Euler(rand(-0.4, 0.4), 0, rand(-0.4, 0.4)));
      posts.setMatrixAt(i, m.compose(p, q, s.set(1, rand(0.6, 1.3), 1)));
    }
    posts.castShadow = true;
    this.scene.add(posts);
  }

  buildMarkers() {
    const mk = (side) => {
      const grp = new THREE.Group();
      const color = side === 'bull' ? COLORS.bull : COLORS.bear;
      const x = side === 'bull' ? -HALF : HALF;
      for (const z of [-DEPTH, 0, DEPTH]) {
        const tower = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.6, 7, 8), new THREE.MeshStandardMaterial({ color: 0x1a1a1c, roughness: 0.7, metalness: 0.4 }));
        tower.position.set(x, heightAt(x, z) + 3.5, z); tower.castShadow = true; grp.add(tower);
        const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.55, 12, 10), new THREE.MeshBasicMaterial({ color }));
        lamp.position.set(x, heightAt(x, z) + 7.4, z); grp.add(lamp);
        const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.sprite, color, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending }));
        glow.scale.set(7, 7, 1); glow.position.copy(lamp.position); grp.add(glow);
      }
      // end-zone line on the ground
      const line = new THREE.Mesh(new THREE.PlaneGeometry(0.5, DEPTH * 2 + 8), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending }));
      line.rotation.x = -Math.PI / 2; line.position.set(x, 1.3, 0); grp.add(line);
      const light = new THREE.PointLight(color, 40, 40, 2); light.position.set(x, 8, 0); grp.add(light);
      this.scene.add(grp);
    };
    mk('bull'); mk('bear');

    // the front: a glowing seam with a haze wall
    const seamMat = new THREE.MeshBasicMaterial({ color: COLORS.front, transparent: true, opacity: 0.9, depthWrite: false, blending: THREE.AdditiveBlending });
    this.seam = new THREE.Mesh(new THREE.PlaneGeometry(0.35, DEPTH * 2 + 6), seamMat);
    this.seam.rotation.x = -Math.PI / 2;
    this.scene.add(this.seam);
    const wallMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      uniforms: { uTime: { value: 0 }, uColor: { value: new THREE.Color(COLORS.front) } },
      vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
      fragmentShader: `varying vec2 vUv; uniform float uTime; uniform vec3 uColor;
        float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
        float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
        void main(){ float fade=pow(1.0-vUv.y,2.2)*smoothstep(0.0,0.08,vUv.x)*smoothstep(1.0,0.92,vUv.x);
          float k=n(vec2(vUv.x*18.0,vUv.y*4.0-uTime*0.6))*0.6+n(vec2(vUv.x*40.0+uTime*0.3,vUv.y*9.0))*0.4;
          gl_FragColor=vec4(uColor*(0.55+k*0.8), fade*0.42*(0.6+k)); }`,
    });
    this.wallMat = wallMat;
    this.wall = new THREE.Mesh(new THREE.PlaneGeometry(DEPTH * 2 + 6, 9), wallMat);
    this.wall.rotation.y = Math.PI / 2;
    this.scene.add(this.wall);
    this.haze = [];
    for (let i = 0; i < 14; i++) {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.sprite, color: COLORS.front, transparent: true, opacity: 0.16, depthWrite: false, blending: THREE.AdditiveBlending }));
      const z = -DEPTH + (i / 13) * DEPTH * 2;
      sp.userData = { z, ph: Math.random() * 6.28, k: rand(7, 12) };
      sp.scale.set(sp.userData.k, sp.userData.k * 0.8, 1);
      this.scene.add(sp); this.haze.push(sp);
    }
    this.frontLight = new THREE.PointLight(COLORS.front, 60, 34, 2);
    this.scene.add(this.frontLight);
  }

  buildArmies() {
    const sGeo = soldierGeo(), tGeo = tankGeo();
    const mat = (c) => new THREE.MeshStandardMaterial({ color: new THREE.Color(c).lerp(new THREE.Color(0x2c2f2a), 0.45), roughness: 0.72, metalness: 0.18, emissive: c, emissiveIntensity: 0.32 });
    const dark = (c) => new THREE.Color(c).lerp(new THREE.Color(0x23251f), 0.62).getHex();
    this.mesh = {
      bull: { infantry: new THREE.InstancedMesh(sGeo, mat(COLORS.bull), MAX.infantry), tank: new THREE.InstancedMesh(tGeo, mat(dark(COLORS.bull)), MAX.tank) },
      bear: { infantry: new THREE.InstancedMesh(sGeo, mat(COLORS.bear), MAX.infantry), tank: new THREE.InstancedMesh(tGeo, mat(dark(COLORS.bear)), MAX.tank) },
    };
    for (const side of ['bull', 'bear']) for (const k of ['infantry', 'tank']) {
      const im = this.mesh[side][k]; im.count = 0; im.castShadow = true; im.frustumCulled = false;
      im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      this.scene.add(im);
    }
    this.airGeo = { helicopter: aircraftGeo('helicopter'), jet: aircraftGeo('jet'), bomber: aircraftGeo('bomber') };
  }

  buildAtmosphere() {
    // drifting smoke and embers
    const n = this.mobile ? 160 : 360;
    const g = new THREE.BufferGeometry();
    const p = new Float32Array(n * 3), v = new Float32Array(n);
    for (let i = 0; i < n; i++) { p[i * 3] = rand(-90, 90); p[i * 3 + 1] = rand(0.5, 14); p[i * 3 + 2] = rand(-DEPTH - 20, DEPTH + 10); v[i] = rand(0.2, 1); }
    g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('seed', new THREE.BufferAttribute(v, 1));
    this.smoke = new THREE.Points(g, new THREE.PointsMaterial({ map: this.sprite, size: 7, color: 0x6a6460, transparent: true, opacity: 0.16, depthWrite: false, sizeAttenuation: true }));
    this.scene.add(this.smoke);
    const eg = new THREE.BufferGeometry(); const en = this.mobile ? 80 : 200; const ep = new Float32Array(en * 3);
    for (let i = 0; i < en; i++) { ep[i * 3] = rand(-50, 50); ep[i * 3 + 1] = rand(0, 18); ep[i * 3 + 2] = rand(-DEPTH, DEPTH); }
    eg.setAttribute('position', new THREE.BufferAttribute(ep, 3));
    this.embers = new THREE.Points(eg, new THREE.PointsMaterial({ map: this.sprite, size: 0.55, color: 0xffa24a, transparent: true, opacity: 0.85, depthWrite: false, blending: THREE.AdditiveBlending }));
    this.scene.add(this.embers);
  }

  buildFxPools() {
    this.flashGeo = new THREE.SphereGeometry(1, 16, 12);
    this.ringGeo = new THREE.RingGeometry(0.8, 1, 40); this.ringGeo.rotateX(-Math.PI / 2);
    this.lights = Array.from({ length: this.mobile ? 2 : 5 }, () => { const l = new THREE.PointLight(0xffa050, 0, 40, 2); this.scene.add(l); return { l, t: 0, life: 1 }; });
    // particle pool for blasts
    const N = this.mobile ? 900 : 2200;
    this.pN = N; this.pi = 0;
    this.pPos = new Float32Array(N * 3); this.pVel = new Float32Array(N * 3); this.pLife = new Float32Array(N); this.pMax = new Float32Array(N); this.pCol = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) this.pPos[i * 3 + 1] = -999;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pPos, 3));
    g.setAttribute('color', new THREE.BufferAttribute(this.pCol, 3));
    this.particles = new THREE.Points(g, new THREE.PointsMaterial({ map: this.sprite, size: 1.6, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    this.particles.frustumCulled = false;
    this.scene.add(this.particles);
    // tracer fire
    const TN = 80;
    this.tPos = new Float32Array(TN * 6); this.tCol = new Float32Array(TN * 6); this.tData = Array.from({ length: TN }, () => ({ life: 0 }));
    const tg = new THREE.BufferGeometry();
    tg.setAttribute('position', new THREE.BufferAttribute(this.tPos, 3)); tg.setAttribute('color', new THREE.BufferAttribute(this.tCol, 3));
    this.tracerLines = new THREE.LineSegments(tg, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false }));
    this.tracerLines.frustumCulled = false;
    this.scene.add(this.tracerLines);
  }

  setPreset(name) {
    const p = PRESETS[name] || PRESETS.dusk;
    this.preset = name;
    if (this.scene.background?.dispose) this.scene.background.dispose();
    this.scene.background = skyTexture(p.sky);
    this.scene.fog = new THREE.FogExp2(p.fog, p.fogD);
    this.hemi.color.setHex(p.hemi[0]); this.hemi.groundColor.setHex(p.hemi[1]); this.hemi.intensity = p.hemi[2];
    this.sun.color.setHex(p.sun[0]); this.sun.intensity = p.sun[1]; this.sun.position.set(...p.sunPos);
    if (this.groundUniforms) { this.groundUniforms.uLow.value.setHex(p.ground[0]); this.groundUniforms.uHigh.value.setHex(p.ground[1]); }
    else this.pendingGround = p.ground;
  }

  // Market-cap markers painted on the ground across the field.
  setTicks(ticks) {
    const key = ticks.map((t) => t.text).join('|');
    if (key === this.tickKey) return;
    this.tickKey = key;
    if (this.tickGroup) { this.tickGroup.traverse((o) => { o.geometry?.dispose?.(); o.material?.map?.dispose?.(); o.material?.dispose?.(); }); this.scene.remove(this.tickGroup); }
    const g = this.tickGroup = new THREE.Group();
    for (const t of ticks) {
      const x = t.f * HALF;
      const c = document.createElement('canvas'); c.width = 512; c.height = 128;
      const ctx = c.getContext('2d');
      ctx.font = `700 ${t.major ? 64 : 52}px "JetBrains Mono", ui-monospace, monospace`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillStyle = t.color || 'rgba(244,239,230,0.85)';
      ctx.fillText(t.text, 256, 64);
      const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
      const w = t.major ? 17 : 13;
      const label = new THREE.Mesh(new THREE.PlaneGeometry(w, w / 4), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, opacity: t.major ? 1 : 0.75 }));
      label.rotation.x = -Math.PI / 5;
      label.position.set(x, heightAt(x, -DEPTH - 6) + 2.4, -DEPTH - 6);
      g.add(label);
      const line = new THREE.Mesh(new THREE.PlaneGeometry(0.14, DEPTH * 2 + 4), new THREE.MeshBasicMaterial({ color: t.color ? new THREE.Color(t.color) : 0xf4efe6, transparent: true, opacity: t.major ? 0.35 : 0.12, depthWrite: false }));
      line.rotation.x = -Math.PI / 2; line.position.set(x, 1.05, 0);
      g.add(line);
    }
    this.scene.add(g);
  }

  // ---------------- game API ----------------
  setFront(f, instant = false) {
    this.frontTarget = THREE.MathUtils.clamp(f || 0, -1, 1);
    if (instant) this.front = this.frontTarget;
  }

  frontX() { return this.front * HALF; }

  spawn(side, kind, opts = {}) {
    const list = this.units[side];
    const sign = side === 'bull' ? -1 : 1;
    const count = list.filter((u) => u.kind === kind).length;
    if (count >= MAX[kind]) { const i = list.findIndex((u) => u.kind === kind && !u.dying); if (i >= 0) list[i].dying = 0.001; }
    const z = opts.z ?? rand(-DEPTH + 1.5, DEPTH - 1.5);
    const startX = opts.instant ? this.frontX() + sign * rand(3, 22) : sign * (BASE + rand(0, 10));
    list.push({
      kind, side, x: startX, z, z0: z,
      depth: kind === 'tank' ? rand(6, 16) : rand(1.2, 12) + (opts.rankBoost || 0),
      speed: kind === 'tank' ? rand(5, 7) : rand(7, 10.5),
      phase: rand(0, 6.28), born: this.t || 0, life: opts.life ?? 900, scale: opts.instant ? 1 : 0.01, dying: 0, you: !!opts.you,
      tag: opts.tag ? this.makeTag(opts.tag, side) : null,
    });
  }

  makeTag(text, side) {
    const live = [...this.units.bull, ...this.units.bear].filter((u) => u.tag && !u.dying);
    if (live.length >= 14) { const old = live.sort((a, b) => a.born - b.born)[0]; this.dropTag(old); }
    const c = document.createElement('canvas'); c.width = 512; c.height = 112;
    const g = c.getContext('2d');
    const col = side === 'bull' ? '#35e08a' : '#ff4d5e';
    g.font = '700 50px "Barlow Semi Condensed", system-ui, sans-serif';
    const label = text.length > 16 ? text.slice(0, 15) + '.' : text;
    const w = Math.min(500, g.measureText(label).width + 56);
    const x0 = (512 - w) / 2;
    g.fillStyle = 'rgba(8,8,8,0.82)'; g.strokeStyle = col; g.lineWidth = 5;
    g.beginPath(); g.roundRect(x0, 16, w, 72, 36); g.fill(); g.stroke();
    g.fillStyle = '#f4efe6'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(label, 256, 54);
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, depthTest: false }));
    sp.scale.set(6.4, 1.4, 1); sp.renderOrder = 10;
    this.scene.add(sp);
    return sp;
  }

  dropTag(u) { if (!u.tag) return; this.scene.remove(u.tag); u.tag.material.map.dispose(); u.tag.material.dispose(); u.tag = null; }

  // a trade arrives: deploy forces scaled by its USD size
  deploy(trade, opts = {}) {
    const side = trade.side === 'buy' ? 'bull' : 'bear';
    const usd = trade.usd || 0;
    const life = opts.life;
    const base = { instant: opts.instant, life, you: trade.you };
    const unit = trade.unit || 'infantry';
    if (trade.kol) {
      this.spawn(side, 'tank', { ...base, tag: trade.kol.name, rankBoost: -2 });
      for (let i = 0; i < 3; i++) this.spawn(side, 'infantry', base);
      if (!opts.instant && (unit === 'helicopter' || unit === 'jet' || unit === 'bomber')) this.airStrike(side, unit, usd);
    } else if (unit === 'infantry') {
      const n = Math.max(1, Math.min(6, Math.ceil(usd / 45)));
      const z = rand(-DEPTH + 3, DEPTH - 3);
      for (let i = 0; i < n; i++) this.spawn(side, 'infantry', { ...base, z: z + rand(-2.2, 2.2), you: trade.you && i === 0 });
    } else {
      this.spawn(side, 'tank', base);
      const n = unit === 'tank' ? 2 : 4;
      for (let i = 0; i < n; i++) this.spawn(side, 'infantry', base);
      if (!opts.instant && unit !== 'tank') this.airStrike(side, unit, usd);
    }
    if (!opts.instant) { this.activity = Math.min(1, this.activity + 0.08 + Math.min(0.3, usd / 20000)); this.sound?.shot(); }
  }

  airStrike(side, kind, usd = 0) {
    const sign = side === 'bull' ? -1 : 1;
    const color = side === 'bull' ? COLORS.bull : COLORS.bear;
    const mesh = new THREE.Mesh(this.airGeo[kind], new THREE.MeshStandardMaterial({ color: 0x1c1d20, metalness: 0.6, roughness: 0.4, emissive: color, emissiveIntensity: 0.25 }));
    const z = rand(-DEPTH + 4, DEPTH - 4);
    const tx = this.frontX() - sign * rand(4, 16); // over enemy lines
    const alt = kind === 'helicopter' ? 11 : kind === 'jet' ? 16 : 22;
    mesh.position.set(sign * (BASE + 30), alt, z + rand(-8, 8));
    if (sign > 0) mesh.rotation.y = Math.PI;
    mesh.castShadow = true;
    const trail = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.sprite, color, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false }));
    trail.scale.set(4, 4, 1);
    mesh.add(trail); trail.position.set(-2.8, 0, 0);
    this.scene.add(mesh);
    this.air.push({ mesh, kind, side, sign, tx, z, alt, speed: kind === 'helicopter' ? 26 : kind === 'jet' ? 70 : 42, dropped: 0, drops: kind === 'bomber' ? 6 : kind === 'helicopter' ? 3 : 1, usd });
  }

  explode(x, z, power = 1, side = null) {
    const y = heightAt(x, z) + 0.6;
    const flash = new THREE.Mesh(this.flashGeo, new THREE.MeshBasicMaterial({ color: 0xffd9a0, transparent: true, opacity: 1, blending: THREE.AdditiveBlending, depthWrite: false }));
    flash.position.set(x, y, z); this.scene.add(flash);
    const ring = new THREE.Mesh(this.ringGeo, new THREE.MeshBasicMaterial({ color: 0xffb36a, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    ring.position.set(x, y - 0.4, z); this.scene.add(ring);
    this.fx.push({ flash, ring, t: 0, life: 0.9 + power * 0.4, power });
    const L = this.lights.reduce((a, b) => (a.t / a.life > b.t / b.life ? a : b));
    L.l.position.set(x, y + 3, z); L.l.intensity = 260 * power; L.l.color.setHex(0xffa24f); L.t = 0; L.life = 0.7 + power * 0.3;
    // fire and smoke particles
    const n = Math.round((this.mobile ? 26 : 60) * power);
    for (let i = 0; i < n; i++) {
      const k = this.pi = (this.pi + 1) % this.pN;
      this.pPos[k * 3] = x; this.pPos[k * 3 + 1] = y; this.pPos[k * 3 + 2] = z;
      const a = rand(0, 6.28), s = rand(2, 11) * (0.6 + power * 0.4);
      this.pVel[k * 3] = Math.cos(a) * s * 0.6; this.pVel[k * 3 + 1] = rand(4, 14) * (0.7 + power * 0.3); this.pVel[k * 3 + 2] = Math.sin(a) * s * 0.6;
      this.pMax[k] = this.pLife[k] = rand(0.6, 1.6);
      const hot = Math.random() < 0.6;
      this.pCol[k * 3] = 1; this.pCol[k * 3 + 1] = hot ? rand(0.45, 0.75) : 0.35; this.pCol[k * 3 + 2] = hot ? 0.15 : 0.3;
    }
    // casualties on the receiving side near the blast
    if (side) {
      const victims = side === 'bull' ? this.units.bear : this.units.bull;
      for (const u of victims) if (!u.dying && Math.hypot(u.x - x, u.z - z) < 3.2 * power) u.dying = 0.001;
    }
    this.shake = Math.min(1.4, this.shake + 0.25 * power);
    this.onShake?.(power);
    this.sound?.boom(power);
  }

  victory(side) {
    // the losing army falls back, the field resets around the new price
    const loser = side === 'bull' ? 'bear' : 'bull';
    for (const u of this.units[loser]) if (!u.dying) u.dying = 0.001;
    const s = side === 'bull' ? 1 : -1; // blasts land in the beaten army's half
    for (let i = 0; i < 7; i++) setTimeout(() => this.explode(s * rand(HALF * 0.45, HALF * 0.95), rand(-DEPTH, DEPTH), 1.3, side), i * 140);
    setTimeout(() => this.setFront(0), 1600);
  }

  bigStrike(side = 'bull') { this.airStrike(side, 'bomber', 50_000); }

  clear() {
    for (const s of ['bull', 'bear']) { for (const u of this.units[s]) this.dropTag(u); this.units[s] = []; }
  }

  // ---------------- runtime ----------------
  bind() {
    const el = this.renderer.domElement;
    this.onMove = (e) => {
      const r = el.getBoundingClientRect();
      this.pointer.x = ((e.clientX - r.left) / r.width) * 2 - 1;
      this.pointer.y = ((e.clientY - r.top) / r.height) * 2 - 1;
    };
    window.addEventListener('pointermove', this.onMove, { passive: true });
    if (this.interactive) {
      this.onKey = (e) => { if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(e.key.toLowerCase()) && !/input|textarea/i.test(document.activeElement?.tagName || '')) { if (e.type === 'keydown') this.keys.add(e.key.toLowerCase()); else this.keys.delete(e.key.toLowerCase()); } };
      window.addEventListener('keydown', this.onKey); window.addEventListener('keyup', this.onKey);
      this.onWheel = (e) => { if (!e.ctrlKey && !this.wheelArmed) return; e.preventDefault(); this.pan.zoom = THREE.MathUtils.clamp(this.pan.zoom * (1 + e.deltaY * 0.001), 0.55, 1.35); };
      el.addEventListener('wheel', this.onWheel, { passive: false });
      el.addEventListener('pointerenter', () => { this.wheelArmed = true; });
      el.addEventListener('pointerleave', () => { this.wheelArmed = false; });
      let drag = null;
      el.addEventListener('pointerdown', (e) => { drag = { x: e.clientX, y: e.clientY, px: this.pan.x, pz: this.pan.z }; });
      window.addEventListener('pointerup', () => { drag = null; });
      el.addEventListener('pointermove', (e) => { if (!drag || e.pointerType === 'touch') return; this.pan.x = THREE.MathUtils.clamp(drag.px - (e.clientX - drag.x) * 0.08, -60, 60); this.pan.z = THREE.MathUtils.clamp(drag.pz - (e.clientY - drag.y) * 0.08, -30, 30); });
    }
    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(this.container);
    this.io = new IntersectionObserver(([e]) => { this.visible = e.isIntersecting; if (this.visible && !this.raf) { this.clock.getDelta(); this.raf = requestAnimationFrame(this.loop); } }, { threshold: 0.01 });
    this.io.observe(this.container);
  }

  resize() {
    const w = this.container.clientWidth, h = this.container.clientHeight;
    if (!w || !h) return;
    this.camera.aspect = w / h; this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.composer?.setSize(w, h);
  }

  updateUnits(dt) {
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3(), e = new THREE.Euler();
    const fx = this.frontX();
    for (const side of ['bull', 'bear']) {
      const sign = side === 'bull' ? -1 : 1;
      const list = this.units[side];
      let ni = 0, nt = 0;
      const inf = this.mesh[side].infantry, tank = this.mesh[side].tank;
      for (let i = list.length - 1; i >= 0; i--) {
        const u = list[i];
        if (this.t - u.born > u.life && !u.dying) u.dying = 0.001;
        if (u.dying) { u.dying += dt; if (u.dying > 1.2) { this.dropTag(u); list.splice(i, 1); continue; } }
        const tx = fx + sign * u.depth;
        const dx = tx - u.x;
        const moving = Math.abs(dx) > 0.4;
        if (moving) u.x += Math.sign(dx) * Math.min(Math.abs(dx), u.speed * dt);
        u.z = u.z0 + Math.sin(this.t * 0.4 + u.phase) * 0.6;
        u.scale = Math.min(1, u.scale + dt * 2.5);
        const sc = u.dying ? Math.max(0, 1 - u.dying / 1.2) * u.scale : u.scale;
        const y = heightAt(u.x, u.z);
        if (u.kind === 'infantry') {
          if (ni >= MAX.infantry) continue;
          const bob = moving ? Math.abs(Math.sin(this.t * 12 + u.phase)) * 0.16 : Math.sin(this.t * 2 + u.phase) * 0.03;
          const face = sign < 0 ? 0 : Math.PI;
          e.set(u.dying ? u.dying * 1.2 : moving ? 0.12 : 0, face, 0);
          q.setFromEuler(e);
          const k = sc * (u.you ? 1.5 : 1);
          inf.setMatrixAt(ni++, m.compose(p.set(u.x, y + bob, u.z), q, s.set(k, k, k)));
        } else {
          if (nt >= MAX.tank) continue;
          e.set(0, sign < 0 ? 0 : Math.PI, Math.sin(this.t * 3 + u.phase) * (moving ? 0.02 : 0.005));
          q.setFromEuler(e);
          tank.setMatrixAt(nt++, m.compose(p.set(u.x, y, u.z), q, s.set(sc, sc, sc)));
          if (u.tag) { u.tag.position.set(u.x, y + 4.2, u.z); u.tag.material.opacity = sc; }
        }
      }
      inf.count = ni; tank.count = nt;
      inf.instanceMatrix.needsUpdate = true; tank.instanceMatrix.needsUpdate = true;
    }
  }

  updateTracers(dt) {
    // gunfire across the front, rate follows recent activity
    const rate = 1.5 + this.activity * 22;
    this.tAcc = (this.tAcc || 0) + dt * rate;
    const bulls = this.units.bull, bears = this.units.bear;
    while (this.tAcc > 1 && bulls.length && bears.length) {
      this.tAcc -= 1;
      const fromBull = Math.random() < 0.5;
      const a = (fromBull ? bulls : bears)[Math.floor(Math.random() * Math.min(30, (fromBull ? bulls : bears).length))];
      const b = (fromBull ? bears : bulls)[Math.floor(Math.random() * Math.min(30, (fromBull ? bears : bulls).length))];
      const slot = this.tData.findIndex((d) => d.life <= 0);
      if (slot < 0 || !a || !b) break;
      this.tData[slot] = { life: 0.18, ax: a.x, ay: heightAt(a.x, a.z) + 1, az: a.z, bx: b.x, by: heightAt(b.x, b.z) + 1, bz: b.z, c: fromBull ? COLORS.bull : COLORS.bear, k: 0 };
    }
    if (!bulls.length || !bears.length) this.tAcc = 0;
    const col = new THREE.Color();
    for (let i = 0; i < this.tData.length; i++) {
      const d = this.tData[i];
      const o = i * 6;
      if (d.life <= 0) { this.tPos.fill(0, o, o + 6); continue; }
      d.life -= dt; d.k = Math.min(1, d.k + dt * 7);
      const k0 = Math.max(0, d.k - 0.25), k1 = d.k;
      this.tPos[o] = d.ax + (d.bx - d.ax) * k0; this.tPos[o + 1] = d.ay + (d.by - d.ay) * k0; this.tPos[o + 2] = d.az + (d.bz - d.az) * k0;
      this.tPos[o + 3] = d.ax + (d.bx - d.ax) * k1; this.tPos[o + 4] = d.ay + (d.by - d.ay) * k1; this.tPos[o + 5] = d.az + (d.bz - d.az) * k1;
      col.setHex(d.c).lerp(new THREE.Color(0xfff2c0), 0.4);
      for (let j = 0; j < 2; j++) { this.tCol[o + j * 3] = col.r * 2; this.tCol[o + j * 3 + 1] = col.g * 2; this.tCol[o + j * 3 + 2] = col.b * 2; }
    }
    this.tracerLines.geometry.attributes.position.needsUpdate = true;
    this.tracerLines.geometry.attributes.color.needsUpdate = true;
  }

  updateAir(dt) {
    for (let i = this.air.length - 1; i >= 0; i--) {
      const a = this.air[i];
      a.mesh.position.x += -a.sign * a.speed * dt;
      if (a.kind === 'helicopter') a.mesh.position.y = a.alt + Math.sin(this.t * 3) * 0.3;
      const passed = a.sign < 0 ? a.mesh.position.x > a.tx - 6 : a.mesh.position.x < a.tx + 6;
      if (passed && a.dropped < a.drops) {
        a.cool = (a.cool || 0) - dt;
        if (a.cool <= 0) {
          a.dropped++; a.cool = a.kind === 'bomber' ? 0.12 : 0.35;
          const power = a.kind === 'bomber' ? 1.4 : a.kind === 'jet' ? 1.6 : 0.9;
          this.explode(a.mesh.position.x + rand(-2, 2) - a.sign * 3, a.z + rand(-4, 4), power, a.side);
        }
      }
      if (Math.abs(a.mesh.position.x) > BASE + 50 && a.dropped >= a.drops) {
        this.scene.remove(a.mesh); a.mesh.material.dispose(); this.air.splice(i, 1);
      }
    }
  }

  updateFx(dt) {
    for (let i = this.fx.length - 1; i >= 0; i--) {
      const f = this.fx[i]; f.t += dt;
      const k = f.t / f.life;
      f.flash.scale.setScalar(0.5 + k * 4.5 * f.power); f.flash.material.opacity = Math.max(0, 1 - k * 2.2);
      f.ring.scale.setScalar(1 + k * 14 * f.power); f.ring.material.opacity = Math.max(0, 0.9 * (1 - k));
      if (k >= 1) { this.scene.remove(f.flash); this.scene.remove(f.ring); f.flash.material.dispose(); f.ring.material.dispose(); this.fx.splice(i, 1); }
    }
    for (const L of this.lights) { L.t += dt; L.l.intensity = Math.max(0, L.l.intensity * (1 - dt * 5)); }
    for (let i = 0; i < this.pN; i++) {
      if (this.pLife[i] <= 0) continue;
      this.pLife[i] -= dt;
      const o = i * 3;
      this.pVel[o + 1] -= 9 * dt; this.pVel[o] *= 0.985; this.pVel[o + 2] *= 0.985;
      this.pPos[o] += this.pVel[o] * dt; this.pPos[o + 1] = Math.max(heightAt(this.pPos[o], this.pPos[o + 2]), this.pPos[o + 1] + this.pVel[o + 1] * dt); this.pPos[o + 2] += this.pVel[o + 2] * dt;
      const k = Math.max(0, this.pLife[i] / this.pMax[i]);
      this.pCol[o] *= 0.985; this.pCol[o + 1] *= 0.97; this.pCol[o + 2] *= 0.97;
      if (k <= 0) this.pPos[o + 1] = -999;
    }
    this.particles.geometry.attributes.position.needsUpdate = true;
    this.particles.geometry.attributes.color.needsUpdate = true;
  }

  updateAtmos(dt) {
    const p = this.smoke.geometry.attributes.position;
    for (let i = 0; i < p.count; i++) { let x = p.getX(i) + dt * 1.2; if (x > 95) x = -95; p.setX(i, x); }
    p.needsUpdate = true;
    const e = this.embers.geometry.attributes.position;
    const fx = this.frontX();
    for (let i = 0; i < e.count; i++) {
      let y = e.getY(i) + dt * (1.2 + (i % 5) * 0.3);
      if (y > 18) { y = 0; e.setX(i, fx + rand(-14, 14)); e.setZ(i, rand(-DEPTH, DEPTH)); }
      e.setY(i, y);
    }
    e.needsUpdate = true;
  }

  loop() {
    this.raf = null;
    if (!this.visible || this.paused) return;
    const dt = Math.min(0.05, this.clock.getDelta());
    this.t = (this.t || 0) + dt;
    if (this.pendingGround && this.groundUniforms) { this.groundUniforms.uLow.value.setHex(this.pendingGround[0]); this.groundUniforms.uHigh.value.setHex(this.pendingGround[1]); this.pendingGround = null; }

    this.front += (this.frontTarget - this.front) * Math.min(1, dt * 1.6);
    const fx = this.frontX();
    this.seam.position.set(fx, 1.25, 0);
    this.wall.position.set(fx, 4.3, 0);
    this.frontLight.position.set(fx, 5, 0);
    this.frontLight.intensity = 50 + this.activity * 120 + Math.sin(this.t * 7) * 8;
    this.wallMat.uniforms.uTime.value = this.t;
    for (const sp of this.haze) { sp.position.set(fx + Math.sin(this.t * 0.7 + sp.userData.ph) * 1.2, 2.6 + Math.sin(this.t + sp.userData.ph) * 0.5, sp.userData.z); sp.material.opacity = 0.1 + this.activity * 0.18 + Math.sin(this.t * 2 + sp.userData.ph) * 0.03; }
    this.activity *= 1 - dt * 0.35;

    this.updateUnits(dt);
    this.updateTracers(dt);
    this.updateAir(dt);
    this.updateFx(dt);
    this.updateAtmos(dt);

    // camera: mouse parallax + pan + shake
    if (this.keys.size) {
      const v = 40 * dt;
      if (this.keys.has('a') || this.keys.has('arrowleft')) this.pan.x -= v;
      if (this.keys.has('d') || this.keys.has('arrowright')) this.pan.x += v;
      if (this.keys.has('w') || this.keys.has('arrowup')) this.pan.z -= v;
      if (this.keys.has('s') || this.keys.has('arrowdown')) this.pan.z += v;
      this.pan.x = THREE.MathUtils.clamp(this.pan.x, -60, 60); this.pan.z = THREE.MathUtils.clamp(this.pan.z, -30, 30);
    }
    this.shake *= 1 - dt * 3.5;
    const cam = this.camera;
    const follow = fx * (this.mobile ? 0.85 : 0.35);
    const tx = this.camBase.x * this.pan.zoom + this.pan.x + follow + this.pointer.x * 6;
    const ty = this.camBase.y * this.pan.zoom - this.pointer.y * 3;
    const tz = this.camBase.z * this.pan.zoom + this.pan.z;
    cam.position.x += (tx - cam.position.x) * Math.min(1, dt * 2.2);
    cam.position.y += (ty - cam.position.y) * Math.min(1, dt * 2.2);
    cam.position.z += (tz - cam.position.z) * Math.min(1, dt * 2.2);
    const sh = this.shake * 0.6;
    cam.lookAt(this.pan.x + follow + (Math.random() - 0.5) * sh, -2 + (Math.random() - 0.5) * sh, this.pan.z * 0.6 - 8 + (Math.random() - 0.5) * sh);
    this.sun.target.position.set(fx, 0, 0);
    this.sun.position.x = PRESETS[this.preset].sunPos[0] + fx;

    if (this.composer) this.composer.render(); else this.renderer.render(this.scene, cam);
    this.raf = requestAnimationFrame(this.loop);
  }

  renderOnce() { if (this.composer) this.composer.render(); else this.renderer.render(this.scene, this.camera); }

  dispose() {
    cancelAnimationFrame(this.raf); this.raf = null;
    window.removeEventListener('pointermove', this.onMove);
    if (this.onKey) { window.removeEventListener('keydown', this.onKey); window.removeEventListener('keyup', this.onKey); }
    this.ro?.disconnect(); this.io?.disconnect();
    this.scene.traverse((o) => { o.geometry?.dispose?.(); if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => { m.map?.dispose?.(); m.dispose?.(); }); });
    this.composer?.dispose?.();
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }
}
