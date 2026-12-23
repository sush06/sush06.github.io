/* Real-time 3D enchanted forest for the hero (Three.js, loaded on demand).
 *
 * Techniques: recursive (fractal) trees, displaced terrain, procedural bark /
 * moss / ground / leaf / mist textures, alpha-masked foliage and mist, particle
 * systems (fireflies, pollen sparkles, falling leaves), volumetric light
 * shafts, emissive materials + bloom, soft shadows + baked vertex AO, a planar
 * reflecting pond with a flowing-water distortion, and a wind field in the
 * canopy and grass.
 *
 * Runs only on wider screens with WebGL2 and no reduced-motion preference.
 * Otherwise (or on any error) the 2D canvas scene in forest-hero.js stays. */

const hero = document.querySelector('.hero');

function canRun() {
  if (!hero) return false;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return false;
  if (window.innerWidth < 720) return false;
  if (navigator.connection && navigator.connection.saveData) return false;
  try {
    return !!document.createElement('canvas').getContext('webgl2');
  } catch {
    return false;
  }
}

if (canRun()) {
  try {
    await start();
  } catch (err) {
    console.warn('3D forest unavailable; keeping the 2D scene.', err);
  }
}

async function start() {
  const [THREE, { EffectComposer }, { RenderPass }, { UnrealBloomPass }, { OutputPass }, { Reflector }, { mergeGeometries }] =
    await Promise.all([
      import('three'),
      import('three/addons/postprocessing/EffectComposer.js'),
      import('three/addons/postprocessing/RenderPass.js'),
      import('three/addons/postprocessing/UnrealBloomPass.js'),
      import('three/addons/postprocessing/OutputPass.js'),
      import('three/addons/objects/Reflector.js'),
      import('three/addons/utils/BufferGeometryUtils.js'),
    ]);

  const cores = navigator.hardwareConcurrency || 4;
  const HIGH = cores > 4 && window.devicePixelRatio <= 2;
  const Q = {
    dpr: Math.min(window.devicePixelRatio || 1, HIGH ? 1.5 : 1),
    shadow: HIGH ? 2048 : 1024,
    trees: HIGH ? 34 : 22,
    flies: HIGH ? 90 : 55,
    pollen: HIGH ? 260 : 140,
    grass: HIGH ? 1400 : 800, // sparse; ferns and moss carry the floor
    ferns: HIGH ? 320 : 190,
  };

  /* ---------- helpers ---------- */
  function rng(seed) {
    return () => {
      seed = (seed + 0x6d2b79f5) | 0;
      let v = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      v = (v + Math.imul(v ^ (v >>> 7), 61 | v)) ^ v;
      return ((v ^ (v >>> 14)) >>> 0) / 4294967296;
    };
  }
  const R = rng(20261223);

  function hash2(x, y) {
    let h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263)) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
  }
  // Value noise; with a period it tiles seamlessly (used for textures).
  function vnoise(x, y, p = 0) {
    const xi = Math.floor(x), yi = Math.floor(y);
    const xf = x - xi, yf = y - yi;
    const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
    const w = (a) => (p ? ((a % p) + p) % p : a);
    const a = hash2(w(xi), w(yi)), b = hash2(w(xi + 1), w(yi));
    const c = hash2(w(xi), w(yi + 1)), d = hash2(w(xi + 1), w(yi + 1));
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  }
  function fbm(x, y, oct = 4, p = 0) {
    let s = 0, amp = 0.5, f = 1, norm = 0;
    for (let i = 0; i < oct; i++) {
      s += amp * vnoise(x * f, y * f, p ? p * f : 0);
      norm += amp;
      f *= 2;
      amp *= 0.5;
    }
    return s / norm;
  }
  const smooth = (a, b, x) => {
    const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
    return t * t * (3 - 2 * t);
  };

  function canvasTexture(w, h, paint, { repeat = [1, 1], color = true } = {}) {
    const cv = document.createElement('canvas');
    cv.width = w;
    cv.height = h;
    const c = cv.getContext('2d');
    paint(c, w, h);
    const tex = new THREE.CanvasTexture(cv);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeat[0], repeat[1]);
    if (color) tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    return tex;
  }
  function noiseImage(c, w, h, fn) {
    const img = c.createImageData(w, h);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const [r, g, b, a = 255] = fn(x, y);
        const i = (y * w + x) * 4;
        img.data[i] = r;
        img.data[i + 1] = g;
        img.data[i + 2] = b;
        img.data[i + 3] = a;
      }
    }
    c.putImageData(img, 0, 0);
  }

  /* ---------- procedural textures ---------- */
  const barkTex = canvasTexture(128, 256, (c, w, h) => noiseImage(c, w, h, (x, y) => {
    const ridges = fbm(x / 6, y / 48, 4);
    const fine = vnoise(x / 2, y / 6);
    const moss = smooth(0.58, 0.72, fbm(x / 24 + 40, y / 24, 3));
    const v = 0.35 + ridges * 0.55 + fine * 0.12;
    const r = 58 * v, g = 44 * v, b = 32 * v;
    return [r + (46 - r) * moss, g + (86 - g) * moss, b + (52 - b) * moss];
  }), { repeat: [1, 2] });
  const barkBump = canvasTexture(128, 256, (c, w, h) => noiseImage(c, w, h, (x, y) => {
    const v = fbm(x / 5, y / 40, 4) * 255;
    return [v, v, v];
  }), { repeat: [1, 2], color: false });

  const groundTex = canvasTexture(512, 512, (c, w, h) => noiseImage(c, w, h, (x, y) => {
    const P = 8; // tiles seamlessly
    const n = fbm((x / w) * P, (y / h) * P, 5, P);
    const leaf = vnoise((x / w) * 64, (y / h) * 64, 64);
    const moss = smooth(0.36, 0.56, n);
    const dirt = [40, 34, 25], green = [30, 70, 44];
    const k = 0.75 + leaf * 0.4;
    return [0, 1, 2].map((i) => (dirt[i] + (green[i] - dirt[i]) * moss) * k);
  }), { repeat: [18, 18] });

  const leafTex = canvasTexture(256, 256, (c, w, h) => {
    const r = rng(7);
    for (let i = 0; i < 90; i++) {
      const a = r() * Math.PI * 2, d = Math.sqrt(r()) * w * 0.38;
      const x = w / 2 + Math.cos(a) * d, y = h / 2 + Math.sin(a) * d;
      const s = 10 + r() * 16;
      const g = 70 + r() * 70;
      c.fillStyle = `rgb(${28 + r() * 30},${g + 12},${44 + r() * 30})`;
      c.save();
      c.translate(x, y);
      c.rotate(r() * Math.PI);
      c.beginPath();
      c.ellipse(0, 0, s, s * 0.45, 0, 0, Math.PI * 2);
      c.fill();
      c.restore();
    }
  });

  const mistTex = canvasTexture(256, 128, (c, w, h) => noiseImage(c, w, h, (x, y) => {
    const n = fbm((x / w) * 4, (y / h) * 2, 4, 4);
    const fadeY = Math.sin((y / h) * Math.PI);
    const a = smooth(0.25, 0.95, n) * fadeY * fadeY * 255;
    return [62, 104, 102, a]; // deep, desaturated teal mist
  }));

  // Soft, wide falloff for an atmospheric moon halo.
  const haloTex = canvasTexture(256, 256, (c, w) => {
    const g = c.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
    for (let i = 0; i <= 12; i++) {
      const k = i / 12;
      g.addColorStop(k, `rgba(255,238,205,${(Math.exp(-k * k * 5.5) - Math.exp(-5.5)) / (1 - Math.exp(-5.5))})`);
    }
    c.fillStyle = g;
    c.fillRect(0, 0, w, w);
  });
  const moonTex = canvasTexture(256, 256, (c, w) => {
    const g = c.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
    g.addColorStop(0, 'rgba(255,251,238,1)');
    g.addColorStop(0.1, 'rgba(255,247,226,0.95)');
    g.addColorStop(0.16, 'rgba(255,240,210,0.45)');
    g.addColorStop(0.32, 'rgba(255,232,195,0.12)');
    g.addColorStop(0.6, 'rgba(255,228,190,0.03)');
    g.addColorStop(1, 'rgba(255,228,190,0)');
    c.fillStyle = g;
    c.fillRect(0, 0, w, w);
  });

  const glowTex = canvasTexture(128, 128, (c, w) => {
    const g = c.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.25, 'rgba(255,240,200,0.45)');
    g.addColorStop(1, 'rgba(255,240,200,0)');
    c.fillStyle = g;
    c.fillRect(0, 0, w, w);
  });

  /* ---------- renderer, scene, camera ---------- */
  const canvas = document.createElement('canvas');
  canvas.className = 'forest3d';
  canvas.setAttribute('aria-hidden', 'true');
  hero.prepend(canvas);

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Q.dpr);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  const FOG = new THREE.Color('#123030'); // blue-hour teal // sunlit green haze
  scene.background = FOG.clone();
  scene.fog = new THREE.FogExp2(FOG, 0.036);

  const camera = new THREE.PerspectiveCamera(55, 1, 0.1, 140);
  const CAM_BASE = new THREE.Vector3(0, 2.3, 9);
  const LOOK_BASE = new THREE.Vector3(0.8, 1.9, -6);
  camera.position.copy(CAM_BASE);

  const uniforms = { uTime: { value: 0 } };

  /* ---------- lights ---------- */
  scene.add(new THREE.HemisphereLight('#5c8c88', '#08110d', 1.0));
  const sun = new THREE.DirectionalLight('#ffc978', 2.9); // warm amber
  sun.position.set(10, 20, -18);
  sun.target.position.set(0, 0, -3);
  sun.castShadow = true;
  sun.shadow.mapSize.set(Q.shadow, Q.shadow);
  Object.assign(sun.shadow.camera, { left: -24, right: 24, top: 24, bottom: -24, near: 2, far: 70 });
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.03;
  sun.shadow.radius = 5;
  scene.add(sun, sun.target);
  const rim = new THREE.DirectionalLight('#5fa39d', 0.45);
  rim.position.set(-8, 6, 12);
  scene.add(rim);

  /* ---------- terrain with displacement ---------- */
  const CLEAR = new THREE.Vector2(0.5, -4);
  const POND = new THREE.Vector2(3.2, 0.6);
  const POND_R = 1.8;
  function groundH(x, z) {
    let h = (fbm(x * 0.06 + 10, z * 0.06 + 10, 4) - 0.5) * 2.4;
    const dc = Math.hypot(x - CLEAR.x, z - CLEAR.y);
    h *= 0.2 + 0.8 * smooth(3, 14, dc); // flat clearing
    h += smooth(14, 60, -z) * 5 * fbm(x * 0.03, z * 0.03, 3); // hills behind
    h += smooth(16, 40, Math.abs(x)) * 2.5 * fbm(x * 0.05 + 3, z * 0.05, 3);
    const dp = Math.hypot(x - POND.x, z - POND.y);
    const bowl = 1 - smooth(POND_R * 0.75, POND_R * 1.6, dp);
    return h * (1 - bowl) - 0.4 * bowl;
  }
  const groundGeo = new THREE.PlaneGeometry(140, 140, 240, 240);
  groundGeo.rotateX(-Math.PI / 2);
  {
    const pos = groundGeo.attributes.position;
    const col = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), z = pos.getZ(i);
      pos.setY(i, groundH(x, z));
      // Large-scale tint breaks up texture repetition.
      const big = fbm(x * 0.02 + 50, z * 0.02 + 50, 3);
      const t = 0.7 + big * 0.6;
      col[i * 3] = t * 0.95;
      col[i * 3 + 1] = t * (0.95 + big * 0.2);
      col[i * 3 + 2] = t * 0.9;
    }
    groundGeo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    groundGeo.computeVertexNormals();
  }
  const ground = new THREE.Mesh(groundGeo, new THREE.MeshStandardMaterial({
    map: groundTex, vertexColors: true, roughness: 0.95, metalness: 0,
  }));
  ground.receiveShadow = true;
  scene.add(ground);

  /* ---------- fractal trees ---------- */
  const UP = new THREE.Vector3(0, 1, 0);
  const barkParts = [];
  const leafMatrices = [];
  const tmpQ = new THREE.Quaternion();
  const tmpM = new THREE.Matrix4();

  function segment(a, b, r0, r1, radial) {
    const len = a.distanceTo(b);
    const g = new THREE.CylinderGeometry(r1, r0, len, radial, 1, true);
    g.translate(0, len / 2, 0);
    tmpQ.setFromUnitVectors(UP, b.clone().sub(a).normalize());
    g.applyQuaternion(tmpQ);
    g.translate(a.x, a.y, a.z);
    // Baked ambient occlusion: darker toward the forest floor.
    const p = g.attributes.position;
    const col = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) {
      const ao = 0.35 + 0.65 * smooth(-0.2, 2.6, p.getY(i));
      col[i * 3] = col[i * 3 + 1] = col[i * 3 + 2] = ao;
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    return g;
  }

  function tree(x, z, height, depth, radial, lean) {
    const base = new THREE.Vector3(x, groundH(x, z) - 0.2, z);
    const r = rng(Math.floor(x * 1000 + z * 7));
    // A branch is a gently curving chain of segments, so limbs read as
    // organic rather than angular. Fine twigs stay single segments.
    function limb(p, dir, len, r0, r1, steps, rad) {
      let at = p.clone(), dd = dir.clone();
      const bendAxis = new THREE.Vector3(r() - 0.5, r() * 0.3, r() - 0.5).normalize();
      const bend = (r() - 0.5) * 0.5;
      for (let i = 0; i < steps; i++) {
        const k0 = i / steps, k1 = (i + 1) / steps;
        const next = at.clone().addScaledVector(dd, len / steps);
        // Start each piece slightly inside the previous one (or the parent) to hide seams.
        const from = at.clone().addScaledVector(dd, -r0 * 0.35);
        barkParts.push(segment(from, next, r0 + (r1 - r0) * k0, r0 + (r1 - r0) * k1, rad));
        at = next;
        dd.applyAxisAngle(bendAxis, bend / steps).lerp(UP, 0.06).normalize();
      }
      return { end: at, dir: dd };
    }
    function branch(p, dir, len, rad, d) {
      const steps = d >= 5 ? 3 : d >= 3 ? 2 : 1;
      const { end, dir: outDir } = limb(p, dir, len, rad, rad * 0.72, steps, d > 2 ? radial : Math.max(4, radial - 2));
      dir = outDir;
      if (d === 0) {
        for (let k = 0; k < 2; k++) {
          const s = 1.1 + r() * 1.3;
          tmpQ.setFromEuler(new THREE.Euler(r() * Math.PI, r() * Math.PI, r() * Math.PI));
          tmpM.compose(end.clone().add(new THREE.Vector3((r() - 0.5) * 0.6, (r() - 0.5) * 0.4, (r() - 0.5) * 0.6)), tmpQ, new THREE.Vector3(s, s, s));
          leafMatrices.push(tmpM.clone());
        }
        return;
      }
      const kids = r() < 0.3 ? 3 : 2;
      for (let k = 0; k < kids; k++) {
        const axis = new THREE.Vector3(r() - 0.5, 0, r() - 0.5).normalize();
        axis.applyAxisAngle(dir, (k / kids) * Math.PI * 2);
        const nd = dir.clone().applyAxisAngle(axis.normalize(), 0.3 + r() * 0.35);
        nd.lerp(UP, 0.18).normalize();
        branch(end, nd, len * (0.7 + r() * 0.14), rad * 0.72, d - 1);
      }
    }
    // Trunk in two bent pieces, then the crown.
    const d0 = new THREE.Vector3(lean.x, 1, lean.y).normalize();
    // Root flare, then a slightly curving trunk.
    const flareTop = base.clone().addScaledVector(d0, height * 0.05);
    barkParts.push(segment(base, flareTop, height * 0.085, height * 0.05, radial));
    const trunk = limb(flareTop, d0, height * 0.2, height * 0.05, height * 0.04, 3, radial);
    branch(trunk.end, trunk.dir, height * 0.2, height * 0.04, depth);
  }

  {
    const placed = [];
    const ok = (x, z) => {
      if (Math.hypot(x - POND.x, z - POND.y) < POND_R + 1.2) return false;
      if (z > -12 && z < 11 && Math.abs(x - 0.6) < 3.4 + (z < -6 ? 1.5 : 0)) return false; // view corridor
      if (Math.hypot(x - CLEAR.x, z - CLEAR.y) < 5) return false;
      return placed.every(([px, pz]) => Math.hypot(px - x, pz - z) > 2.2);
    };
    // Framing trees close to the camera.
    const framing = [[-4.6, 4.2, 9.5], [-6.5, -1.5, 10.5], [7.2, 3.6, 9], [8.5, -3, 10]];
    for (const [x, z, h] of framing) {
      placed.push([x, z]);
      tree(x, z, h, 7, 9, new THREE.Vector2(x < 0 ? 0.06 : -0.06, 0));
    }
    let guard = 0;
    while (placed.length < Q.trees + framing.length && guard++ < 4000) {
      const a = R() * Math.PI * 2, d = 6 + Math.pow(R(), 0.8) * 30;
      const x = CLEAR.x + Math.cos(a) * d, z = CLEAR.y + Math.sin(a) * d * 0.9;
      if (z > 8 || !ok(x, z)) continue;
      placed.push([x, z]);
      const dist = Math.hypot(x - CAM_BASE.x, z - CAM_BASE.z);
      const depth = dist < 14 ? 7 : dist < 24 ? 6 : 5; // LOD by distance
      const radial = dist < 14 ? 8 : dist < 24 ? 6 : 5;
      tree(x, z, 7 + R() * 5, depth, radial, new THREE.Vector2((R() - 0.5) * 0.12, (R() - 0.5) * 0.12));
    }
  }

  const barkGeo = mergeGeometries(barkParts, false);
  barkParts.forEach((g) => g.dispose());
  const trunks = new THREE.Mesh(barkGeo, new THREE.MeshStandardMaterial({
    map: barkTex, bumpMap: barkBump, bumpScale: 2.5, vertexColors: true, roughness: 1,
  }));
  trunks.castShadow = true;
  trunks.receiveShadow = true;
  scene.add(trunks);

  // Wind: a smooth flow field over world position bends foliage and grass.
  const WIND_GLSL = /* glsl */`
    vec2 windFlow(vec2 p, float t) {
      return vec2(
        sin(p.x * 0.35 + t * 1.3) + 0.5 * sin(p.y * 0.9 + t * 2.1),
        cos(p.y * 0.30 + t * 1.1) + 0.5 * cos(p.x * 0.7 - t * 1.7)
      );
    }`;
  function addWind(material, amount, heightAttr) {
    material.onBeforeCompile = (sh) => {
      sh.uniforms.uTime = uniforms.uTime;
      sh.vertexShader = `uniform float uTime;\n${WIND_GLSL}\n` + sh.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        #ifdef USE_INSTANCING
          vec3 wpos = (instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
        #else
          vec3 wpos = position;
        #endif
        vec2 wf = windFlow(wpos.xz, uTime);
        float bend = ${heightAttr};
        transformed.xz += wf * ${amount.toFixed(3)} * bend;`
      );
    };
  }

  const leafMat = new THREE.MeshStandardMaterial({
    map: leafTex, alphaTest: 0.5, alphaToCoverage: true, side: THREE.DoubleSide, roughness: 0.85,
    emissive: new THREE.Color('#0d2418'),
  });
  addWind(leafMat, 0.09, 'position.y + 0.5');
  const leaves = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), leafMat, leafMatrices.length);
  leafMatrices.forEach((m, i) => leaves.setMatrixAt(i, m));
  leaves.castShadow = true;
  leaves.receiveShadow = true;
  leaves.customDepthMaterial = new THREE.MeshDepthMaterial({
    depthPacking: THREE.RGBADepthPacking, map: leafTex, alphaTest: 0.5,
  });
  scene.add(leaves);

  /* ---------- grass ---------- */
  {
    const blade = new THREE.BufferGeometry();
    {
      const segs = 4, pos = [], colr = [], idx = [];
      const baseC = new THREE.Color('#0a1710'), tipC = new THREE.Color('#2f5a40');
      for (let i = 0; i <= segs; i++) {
        const k = i / segs, w = 0.028 * (1 - k * 0.92), y = 0.4 * k, zc = 0.06 * k * k;
        pos.push(-w, y, zc, w, y, zc);
        const c = baseC.clone().lerp(tipC, Math.pow(k, 0.8));
        colr.push(c.r, c.g, c.b, c.r, c.g, c.b);
        if (i < segs) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
      }
      blade.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      blade.setAttribute('color', new THREE.Float32BufferAttribute(colr, 3));
      blade.setIndex(idx);
      blade.computeVertexNormals();
    }
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 1 });
    addWind(mat, 0.08, 'position.y * position.y * 6.0');
    const grass = new THREE.InstancedMesh(blade, mat, Q.grass);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3();
    let n = 0;
    while (n < Q.grass) {
      const x = (R() - 0.5) * 22, z = -10 + R() * 15.5;
      if (Math.hypot(x - POND.x, z - POND.y) < POND_R + 0.1) continue;
      // Keep the line of sight from the camera to the pond mostly open.
      const sightX = POND.x * (9 - z) / (9 - POND.y);
      if (z > POND.y && Math.abs(x - sightX) < 1.6 && R() < 0.85) continue;
      const h = 0.3 + R() * (z > 3 ? 0.3 : 0.5);
      q.setFromEuler(new THREE.Euler((R() - 0.5) * 0.4, R() * Math.PI, (R() - 0.5) * 0.4));
      s.set(1, h, 1);
      m.compose(new THREE.Vector3(x, groundH(x, z) - 0.02, z), q, s);
      grass.setMatrixAt(n++, m);
    }
    grass.receiveShadow = true;
    scene.add(grass);
  }

  /* ---------- ferns (alpha-masked fronds) ---------- */
  {
    const fernTex = canvasTexture(128, 256, (c, w, h) => {
      const r = rng(31);
      c.strokeStyle = '#24452f';
      c.lineWidth = 3;
      c.beginPath();
      c.moveTo(w / 2, h);
      c.lineTo(w / 2, 4);
      c.stroke();
      // Pairs of leaflets that shrink toward the tip.
      for (let y = h - 14; y > 8; y -= 9) {
        const k = 1 - y / h; // 0 at the base, 1 at the tip
        const len = (w / 2 - 6) * Math.sin(Math.PI * (0.18 + 0.82 * k)) * (1 - k * 0.55);
        for (const side of [-1, 1]) {
          const g = 78 + r() * 50;
          c.fillStyle = `rgb(${26 + r() * 18},${g},${46 + r() * 22})`;
          c.save();
          c.translate(w / 2, y);
          c.rotate(side * (Math.PI / 2 - 0.35));
          c.beginPath();
          c.ellipse(0, -len / 2, 4.2, len / 2, 0, 0, Math.PI * 2);
          c.fill();
          c.restore();
        }
      }
    });
    // One fern: seven arching fronds around a centre.
    const pos = [], uv = [], idx = [];
    const FRONDS = 7, SEG = 6;
    for (let f = 0; f < FRONDS; f++) {
      const a = (f / FRONDS) * Math.PI * 2 + R() * 0.4;
      const reach = 0.75 + R() * 0.35, lift = 0.5 + R() * 0.25;
      const dx = Math.cos(a), dz = Math.sin(a);
      const base = pos.length / 3;
      for (let i = 0; i <= SEG; i++) {
        const k = i / SEG;
        const out = reach * k, y = lift * Math.sin(k * Math.PI * 0.8) - 0.12 * k * k;
        const w = 0.17 * Math.pow(1 - k, 0.5) + 0.015;
        // Width runs across the frond, perpendicular to its direction.
        pos.push(dx * out - dz * w, y, dz * out + dx * w, dx * out + dz * w, y, dz * out - dx * w);
        uv.push(0, k, 1, k);
        if (i < SEG) { const q = base + i * 2; idx.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); }
      }
    }
    const fernGeo = new THREE.BufferGeometry();
    fernGeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    fernGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    fernGeo.setIndex(idx);
    fernGeo.computeVertexNormals();
    const fernMat = new THREE.MeshStandardMaterial({
      map: fernTex, alphaTest: 0.5, alphaToCoverage: true, side: THREE.DoubleSide,
      roughness: 0.9, emissive: '#061510',
    });
    addWind(fernMat, 0.05, 'position.y * 1.4');
    const ferns = new THREE.InstancedMesh(fernGeo, fernMat, Q.ferns);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion();
    let n = 0, guard = 0;
    while (n < Q.ferns && guard++ < 20000) {
      const x = (R() - 0.5) * 26, z = -14 + R() * 20;
      if (Math.hypot(x - POND.x, z - POND.y) < POND_R + 0.35) continue;
      const sightX = POND.x * (9 - z) / (9 - POND.y);
      if (z > POND.y && Math.abs(x - sightX) < 1.8) continue; // keep the pond in view
      if (z > 5 && Math.abs(x) < 2.5) continue; // nothing right in front of the lens
      const sc = 0.45 + R() * 0.6;
      q.setFromEuler(new THREE.Euler(0, R() * Math.PI * 2, 0));
      m.compose(new THREE.Vector3(x, groundH(x, z) - 0.04, z), q, new THREE.Vector3(sc, sc, sc));
      ferns.setMatrixAt(n++, m);
    }
    ferns.count = n;
    ferns.receiveShadow = true;
    scene.add(ferns);
  }

  /* ---------- glowing mushrooms ---------- */
  const glowCaps = [];
  {
    const stemGeo = new THREE.CylinderGeometry(0.025, 0.04, 1, 8);
    stemGeo.translate(0, 0.5, 0);
    const capGeo = new THREE.SphereGeometry(1, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2);
    const stemMat = new THREE.MeshStandardMaterial({ color: '#b9cbbf', emissive: '#2c5a4f', emissiveIntensity: 0.25, roughness: 0.7 });
    const capMat = new THREE.MeshStandardMaterial({ color: '#8fd9c4', emissive: '#3cc9a6', emissiveIntensity: 0.55, roughness: 0.5 });
    // Kept on the scenery side so they do not glow behind the text.
    const clusters = [[4.6, 0.4], [1.7, -3.2], [6.4, -2.4], [5.4, 2.9], [-4.5, -9.5], [3.4, -6.5]];
    clusters.forEach(([cx, cz], ci) => {
      const n = 3 + Math.floor(R() * 3);
      for (let i = 0; i < n; i++) {
        const x = cx + (R() - 0.5) * 0.7, z = cz + (R() - 0.5) * 0.7;
        const y = groundH(x, z);
        const h = 0.12 + R() * 0.22, cr = 0.06 + R() * 0.08;
        const stem = new THREE.Mesh(stemGeo, stemMat);
        stem.position.set(x, y, z);
        stem.scale.set(1, h, 1);
        const cap = new THREE.Mesh(capGeo, capMat);
        cap.position.set(x, y + h, z);
        cap.scale.set(cr, cr * 0.6, cr);
        scene.add(stem, cap);
      }
      if (ci < 3) { // a few real lights; the rest glow through bloom only
        const light = new THREE.PointLight('#5ff0d0', 0.3, 3, 2);
        light.position.set(cx, groundH(cx, cz) + 0.35, cz);
        scene.add(light);
        glowCaps.push(light);
      }
    });
  }

  /* ---------- reflecting pond with flowing water ---------- */
  const pondShader = {
    name: 'PondShader',
    uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null }, uTime: { value: 0 } },
    vertexShader: /* glsl */`
      uniform mat4 textureMatrix;
      varying vec4 vUv;
      varying vec2 vLocal;
      #include <common>
      #include <logdepthbuf_pars_vertex>
      void main() {
        vUv = textureMatrix * vec4(position, 1.0);
        vLocal = position.xy;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        #include <logdepthbuf_vertex>
      }`,
    fragmentShader: /* glsl */`
      uniform vec3 color;
      uniform sampler2D tDiffuse;
      uniform float uTime;
      varying vec4 vUv;
      varying vec2 vLocal;
      #include <logdepthbuf_pars_fragment>
      void main() {
        #include <logdepthbuf_fragment>
        // Flow field: slow drift plus small travelling ripples.
        vec2 flow = vec2(sin(vLocal.y * 3.1 + uTime * 0.7), cos(vLocal.x * 3.4 + uTime * 0.55)) * 0.005;
        flow += vec2(sin((vLocal.x + vLocal.y) * 9.0 - uTime * 1.8), cos((vLocal.x - vLocal.y) * 8.0 - uTime * 1.4)) * 0.0016;
        vec4 uv = vUv;
        uv.xy += flow * uv.w;
        vec3 refl = texture2DProj(tDiffuse, uv).rgb;
        float r = length(vLocal) / ${POND_R.toFixed(2)};
        float edge = smoothstep(0.7, 1.0, r);
        vec3 deep = vec3(0.02, 0.07, 0.065);
        gl_FragColor = vec4(mix(refl * color, deep, 0.2 + edge * 0.55), 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  };
  const pond = new Reflector(new THREE.CircleGeometry(POND_R, 64), {
    shader: pondShader,
    color: '#a9c9c0',
    textureWidth: Math.round(window.innerWidth * Q.dpr * 0.6),
    textureHeight: Math.round(window.innerHeight * Q.dpr * 0.6),
    multisample: HIGH ? 4 : 2,
  });
  pond.rotation.x = -Math.PI / 2;
  pond.position.set(POND.x, -0.12, POND.y);
  scene.add(pond);
  {
    // Rim stones.
    const stoneGeo = new THREE.DodecahedronGeometry(1, 0);
    const stoneMat = new THREE.MeshStandardMaterial({ color: '#4a5a50', roughness: 0.9, flatShading: true });
    const n = 26;
    const stones = new THREE.InstancedMesh(stoneGeo, stoneMat, n);
    const m = new THREE.Matrix4();
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + R() * 0.1;
      const rr = POND_R + 0.05 + R() * 0.15;
      const x = POND.x + Math.cos(a) * rr, z = POND.y + Math.sin(a) * rr;
      const s = 0.05 + R() * 0.08;
      m.compose(new THREE.Vector3(x, -0.08 + s * 0.3, z),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(R() * 3, R() * 3, R() * 3)),
        new THREE.Vector3(s * 1.3, s * 0.7, s));
      stones.setMatrixAt(i, m);
    }
    stones.castShadow = stones.receiveShadow = true;
    scene.add(stones);
  }

  /* ---------- volumetric light shafts ---------- */
  const shaftMat = new THREE.ShaderMaterial({
    uniforms: { uTime: uniforms.uTime, uColor: { value: new THREE.Color('#ffd592') } },
    vertexShader: /* glsl */`
      varying vec3 vN; varying vec3 vView; varying float vH;
      void main() {
        vH = uv.y;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vView = normalize(-mv.xyz);
        vN = normalize(normalMatrix * normal);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */`
      uniform float uTime; uniform vec3 uColor;
      varying vec3 vN; varying vec3 vView; varying float vH;
      void main() {
        float core = pow(abs(dot(vN, vView)), 3.0);
        float along = smoothstep(0.0, 0.55, vH) * (1.0 - 0.6 * vH);
        float flicker = 0.8 + 0.2 * sin(uTime * 0.35 + vH * 3.0);
        gl_FragColor = vec4(uColor * core * along * flicker * 0.2, 1.0);
      }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
  });
  {
    const src = new THREE.Vector3(9, 22, -20);
    const targets = [[-0.5, -4], [1.8, -2.5], [0.2, -7], [3.2, -5], [-2.2, -2], [1.0, 0.5]];
    for (const [tx, tz] of targets) {
      const to = new THREE.Vector3(tx, groundH(tx, tz), tz);
      const len = src.distanceTo(to);
      const g = new THREE.CylinderGeometry(0.35 + R() * 0.3, 1.4 + R() * 1.4, len, 28, 1, true);
      g.translate(0, -len / 2, 0); // top at the origin, uv.y = 1 at the top
      const mesh = new THREE.Mesh(g, shaftMat);
      mesh.position.copy(src);
      mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), to.clone().sub(src).normalize());
      scene.add(mesh);
    }
    // Moon: a wide, faint halo in the haze, then a soft core.
    const moonAt = new THREE.Vector3(14, 24, -45);
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({
      map: haloTex, color: '#e6b86c', blending: THREE.AdditiveBlending, depthWrite: false, fog: false, opacity: 0.26,
    }));
    halo.position.copy(moonAt);
    halo.scale.set(90, 90, 1);
    const core = new THREE.Sprite(new THREE.SpriteMaterial({
      map: moonTex, color: '#ffe6b8', blending: THREE.AdditiveBlending, depthWrite: false, fog: false, opacity: 0.85,
    }));
    core.position.copy(moonAt);
    core.scale.set(34, 34, 1);
    scene.add(halo, core);
  }

  /* ---------- mist layers (alpha-masked) ---------- */
  const mists = [];
  for (const [z, y, op, speed] of [[-3, 0.6, 0.12, 0.004], [-7, 1.5, 0.1, -0.003], [-11, 1.1, 0.16, 0.0025], [-15, 2.6, 0.12, -0.002], [-20, 1.9, 0.2, 0.0018], [3, 0.35, 0.07, -0.005]]) {
    const tex = mistTex.clone();
    tex.needsUpdate = true;
    tex.repeat.set(2, 1);
    const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: op, depthWrite: false });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(70, 4 + R() * 3), mat);
    mesh.position.set(0, y, z);
    scene.add(mesh);
    mists.push({ tex, speed });
  }

  /* ---------- particles ---------- */
  function points(count, init, vertex, fragment, extra = {}) {
    const geo = new THREE.BufferGeometry();
    const pos = new Float32Array(count * 3), seed = new Float32Array(count * 4);
    for (let i = 0; i < count; i++) {
      init(pos, i);
      for (let k = 0; k < 4; k++) seed[i * 4 + k] = R();
    }
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 4));
    const mat = new THREE.ShaderMaterial({
      uniforms: { uTime: uniforms.uTime, uPR: { value: Q.dpr }, ...extra },
      vertexShader: vertex, fragmentShader: fragment,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    });
    const p = new THREE.Points(geo, mat);
    p.frustumCulled = false;
    scene.add(p);
    return mat;
  }

  const mouseWorld = { value: new THREE.Vector3(0, -100, 0) };
  points(Q.flies, (p, i) => {
    // Mostly on the scenery side (screen right), away from the text.
    p[i * 3] = R() < 0.82 ? 0.5 + R() * 10 : -10 + R() * 10;
    p[i * 3 + 1] = 0.3 + R() * 3.2;
    p[i * 3 + 2] = -16 + R() * 18;
  }, /* glsl */`
    uniform float uTime; uniform float uPR; uniform vec3 uMouse;
    attribute vec4 aSeed; varying float vBlink;
    void main() {
      vec3 p = position;
      float t = uTime * (0.07 + aSeed.x * 0.12);
      p += vec3(sin(t + aSeed.y * 6.28) * 1.1, sin(t * 1.4 + aSeed.z * 6.28) * 0.35, cos(t * 0.9 + aSeed.w * 6.28) * 1.1);
      vec3 d = uMouse - p;
      float pull = smoothstep(2.4, 0.0, length(d)) * 0.6;
      vec3 swirl = normalize(cross(d + vec3(1e-3), vec3(0.0, 1.0, 0.0)));
      p += d * pull * 0.45 + swirl * pull * 0.9;
      vec4 mv = modelViewMatrix * vec4(p, 1.0);
      gl_Position = projectionMatrix * mv;
      vBlink = pow(0.5 + 0.5 * sin(uTime * (0.35 + aSeed.y * 0.8) + aSeed.x * 40.0), 3.0);
      gl_PointSize = (60.0 + aSeed.z * 50.0) * uPR * (0.35 + vBlink * 0.65) / -mv.z;
    }`, /* glsl */`
    varying float vBlink;
    void main() {
      float r = length(gl_PointCoord - 0.5);
      float a = smoothstep(0.5, 0.0, r); a *= a;
      // Warm firefly glow (#F4DCA0) with a pale core.
      vec3 col = mix(vec3(0.957, 0.863, 0.627), vec3(1.0, 0.97, 0.88), smoothstep(0.15, 0.0, r));
      gl_FragColor = vec4(col * a * (0.08 + vBlink * 1.5), 1.0);
    }`, { uMouse: mouseWorld });

  points(Q.pollen, (p, i) => {
    p[i * 3] = (R() - 0.5) * 26;
    p[i * 3 + 1] = R() * 9;
    p[i * 3 + 2] = -18 + R() * 24;
  }, /* glsl */`
    uniform float uTime; uniform float uPR;
    attribute vec4 aSeed; varying float vA;
    void main() {
      vec3 p = position;
      p.y = mod(p.y + uTime * (0.04 + aSeed.x * 0.08), 9.0);
      p.x += sin(uTime * 0.3 + aSeed.y * 6.28) * 0.6;
      p.z += cos(uTime * 0.25 + aSeed.z * 6.28) * 0.6;
      vec4 mv = modelViewMatrix * vec4(p, 1.0);
      gl_Position = projectionMatrix * mv;
      vA = (0.25 + 0.75 * pow(0.5 + 0.5 * sin(uTime * 2.0 + aSeed.w * 50.0), 4.0)) * smoothstep(0.0, 1.0, p.y) * smoothstep(9.0, 6.0, p.y);
      gl_PointSize = (16.0 + aSeed.w * 20.0) * uPR / -mv.z;
    }`, /* glsl */`
    varying float vA;
    void main() {
      float r = length(gl_PointCoord - 0.5);
      float a = smoothstep(0.5, 0.0, r);
      gl_FragColor = vec4(vec3(1.0, 0.9, 0.65) * a * vA * 0.55, 1.0);
    }`);

  const falling = [];
  const leafShape = new THREE.Shape();
  leafShape.moveTo(0, -0.06);
  leafShape.quadraticCurveTo(0.045, -0.01, 0, 0.065);
  leafShape.quadraticCurveTo(-0.045, -0.01, 0, -0.06);
  const FALL_N = 22;
  const fallMesh = new THREE.InstancedMesh(
    new THREE.ShapeGeometry(leafShape, 6),
    new THREE.MeshStandardMaterial({
      color: '#ffffff', side: THREE.DoubleSide, roughness: 0.75,
      emissive: '#2a2210', emissiveIntensity: 0.6, // never reads as a black cut-out
    }),
    FALL_N,
  );
  {
    const tones = ['#a8873f', '#8f9a45', '#b0703a', '#7f8f4a'];
    for (let i = 0; i < FALL_N; i++) fallMesh.setColorAt(i, new THREE.Color(tones[i % tones.length]));
  }
  for (let i = 0; i < FALL_N; i++) {
    falling.push({
      p: new THREE.Vector3((R() - 0.5) * 16, R() * 8, -10 + R() * 16),
      r: new THREE.Euler(R() * 6, R() * 6, R() * 6),
      spin: new THREE.Vector3(R() - 0.5, R() - 0.5, R() - 0.5).multiplyScalar(2),
      v: 0.25 + R() * 0.35, ph: R() * 6.28,
    });
  }
  fallMesh.castShadow = true;
  scene.add(fallMesh);

  /* ---------- post-processing: bloom ---------- */
  // Multisampled target: smooth grass, branch and leaf edges.
  const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(1, 1, {
    type: THREE.HalfFloatType, samples: HIGH ? 4 : 2,
  }));
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.6, 0.85, 0.78);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());

  /* ---------- sizing, input, loop ---------- */
  let W = 0, H = 0;
  function resize() {
    W = hero.clientWidth;
    H = hero.clientHeight;
    if (!W || !H) return;
    renderer.setSize(W, H, false);
    composer.setPixelRatio(renderer.getPixelRatio());
    composer.setSize(W, H);
    camera.aspect = W / H;
    camera.updateProjectionMatrix();
  }
  resize();
  new ResizeObserver(resize).observe(hero);

  const pointer = new THREE.Vector2(0, 0), look = new THREE.Vector2(0, 0);
  const ray = new THREE.Raycaster();
  const mousePlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 1); // z = -1
  let pointerIn = false;
  window.addEventListener('pointermove', (e) => {
    const r = hero.getBoundingClientRect();
    pointerIn = e.clientY >= r.top && e.clientY <= r.bottom;
    pointer.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
  }, { passive: true });
  document.addEventListener('pointerleave', () => { pointerIn = false; });

  let running = false, visible = true, raf = 0, frames = 0, slowFrames = 0, last = performance.now();
  const clock = new THREE.Clock();
  const lookTarget = new THREE.Vector3();
  const hit = new THREE.Vector3();

  function frame(now) {
    raf = 0;
    const dt = Math.min(0.05, clock.getDelta());
    const t = clock.elapsedTime;
    uniforms.uTime.value = t;
    pond.material.uniforms.uTime.value = t;
    for (const m of mists) m.tex.offset.x += m.speed * dt * 10;
    for (const l of glowCaps) l.intensity = 1.1 + 0.4 * Math.sin(t * 1.3 + l.position.x);

    falling.forEach((f, i) => {
      f.p.y -= f.v * dt;
      f.p.x += Math.sin(t * 0.8 + f.ph) * 0.3 * dt + 0.08 * dt;
      f.r.x += f.spin.x * dt; f.r.y += f.spin.y * dt; f.r.z += f.spin.z * dt;
      if (f.p.y < groundH(f.p.x, f.p.z)) { f.p.y = 7 + R() * 2; f.p.x = (R() - 0.5) * 16; }
      tmpM.compose(f.p, tmpQ.setFromEuler(f.r), new THREE.Vector3(1, 1, 1));
      fallMesh.setMatrixAt(i, tmpM);
    });
    fallMesh.instanceMatrix.needsUpdate = true;

    // Camera: gentle free look + scroll moves you into the forest.
    look.lerp(pointer, 0.04);
    const s = Math.min(1, Math.max(0, window.scrollY / Math.max(1, H)));
    camera.position.set(
      CAM_BASE.x + Math.sin(t * 0.06) * 0.45 + look.x * 0.14, // slow cinematic drift
      CAM_BASE.y + Math.sin(t * 0.08) * 0.1 + s * 0.6,
      CAM_BASE.z + Math.cos(t * 0.05) * 0.35 - s * 3.2,
    );
    lookTarget.set(LOOK_BASE.x + Math.sin(t * 0.045) * 0.35 + look.x * 0.6, LOOK_BASE.y + look.y * 0.3, LOOK_BASE.z - s * 3);
    lookTarget.y += s * 0.5;
    camera.lookAt(lookTarget);

    if (pointerIn) {
      ray.setFromCamera(pointer, camera);
      if (ray.ray.intersectPlane(mousePlane, hit)) mouseWorld.value.lerp(hit, 0.2);
    } else {
      mouseWorld.value.set(0, -100, 0);
    }

    composer.render(dt);

    // Adaptive quality: drop resolution if frames are consistently slow.
    const ft = now - last;
    last = now;
    if (++frames > 30 && frames < 400) {
      slowFrames = ft > 34 ? slowFrames + 1 : Math.max(0, slowFrames - 1);
      if (slowFrames > 40 && renderer.getPixelRatio() > 0.75) {
        renderer.setPixelRatio(Math.max(0.75, renderer.getPixelRatio() - 0.25));
        resize();
        slowFrames = 0;
      }
    }
    if (frames === 2) reveal();
    if (running) raf = requestAnimationFrame(frame);
  }

  function sync() {
    const should = visible && !document.hidden;
    if (should && !running) {
      running = true;
      clock.getDelta();
      last = performance.now();
      raf = requestAnimationFrame(frame);
    } else if (!should && running) {
      running = false;
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
    }
  }
  new IntersectionObserver((entries) => {
    visible = entries[0].isIntersecting;
    sync();
  }).observe(hero);
  document.addEventListener('visibilitychange', sync);

  // Cross-fade from the 2D scene, then stop it.
  function reveal() {
    hero.classList.add('is-3d');
    canvas.classList.add('is-ready');
    const flat = document.getElementById('forest');
    if (flat) {
      flat.style.opacity = '0';
      setTimeout(() => {
        if (window.forest2d) window.forest2d.destroy();
        flat.remove();
      }, 1600);
    }
  }

  sync();
}
