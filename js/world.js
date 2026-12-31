/* ==========================================================================
   Diane et les Portes Magiques — moteur de décor
   Terrain sculpté, pelouse animée, arbres procéduraux, eau, ciel, nuages.
   Tout est fusionné par île (peu d'appels de dessin) pour rester fluide sur tablette.
   ========================================================================== */
var WORLD = (() => {
'use strict';
/* ---------- hasard reproductible + bruit ---------- */
let SEED = 1;
const srand = s => { SEED = (Math.abs(Math.floor(s)) % 2147483646) + 1; };
const R = () => (SEED = SEED * 16807 % 2147483647, (SEED - 1) / 2147483646);
const rr = (a, b) => a + (b - a) * R();
const pk = a => a[Math.floor(R() * a.length)];
const cl = (v, a, b) => v < a ? a : v > b ? b : v;
const sst = (a, b, x) => { const t = cl((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const lerp = (a, b, t) => a + (b - a) * t;
const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
function vnoise(x, y) { const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy, ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
  return lerp(lerp(hash(ix, iy), hash(ix + 1, iy), ux), lerp(hash(ix, iy + 1), hash(ix + 1, iy + 1), ux), uy); }
const fbm = (x, y, o = 4) => { let s = 0, a = .5, f = 1; for (let i = 0; i < o; i++) { s += a * vnoise(x * f, y * f); f *= 2.03; a *= .5; } return s / (1 - Math.pow(.5, o)); };
const C = h => new THREE.Color(h);
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const QUAL = { grass: 1, pr: 1 };
const own = m => { m.userData.own = true; return m; };

/* ---------- uniformes partagés (vent, temps, joueur) ---------- */
const U = { uTime: { value: 0 }, uPlayer: { value: new THREE.Vector3(0, 0, 0) }, uWind: { value: 1 } };

/* vent dans le vertex shader : attribut aWind = souplesse (0 pied → 1 bout) */
const WIND_HEAD = `
attribute float aWind;
uniform float uTime; uniform float uWind; uniform vec3 uPlayer;
varying vec3 vWPos;
vec3 windOffset(vec3 wp, float w){
  float t = uTime;
  float g = sin(t*1.3 + wp.x*.35 + wp.z*.21)*.6 + sin(t*2.7 + wp.x*.9 - wp.z*.7)*.25 + sin(t*5.1 + wp.x*2.3 + wp.z*1.9)*.08;
  vec3 o = vec3(g*.9, 0., g*.45 + sin(t*1.9 + wp.x*.5)*.25) * w * uWind * .16;
  return o;
}
`;
function windify(m, opts = {}) {
  const grass = !!opts.grass;
  m.onBeforeCompile = sh => {
    sh.uniforms.uTime = U.uTime; sh.uniforms.uWind = U.uWind; sh.uniforms.uPlayer = U.uPlayer;
    sh.vertexShader = WIND_HEAD + sh.vertexShader.replace('#include <project_vertex>', `
      vec4 wp0 = modelMatrix * vec4(transformed, 1.0);
      vec3 wo = windOffset(wp0.xyz, aWind ${grass ? '* 2.2' : ''});
      ${grass ? `vec2 dp = wp0.xz - uPlayer.xz; float dl = length(dp); float push = (1. - smoothstep(.2, 1.15, dl)) * aWind;
      wo.xz += normalize(dp + vec2(.0001)) * push * .55; wo.y -= push * .22;` : ''}
      wp0.xyz += wo; vWPos = wp0.xyz;
      vec4 mvPosition = viewMatrix * wp0;
      gl_Position = projectionMatrix * mvPosition;`);
    if (opts.frag) sh.fragmentShader = opts.frag(sh.fragmentShader);
  };
  m.customProgramCacheKey = () => 'wind' + (grass ? 'g' : '') + (opts.key || '');
  return m;
}
/* matériau d'ombre portée qui suit le vent et découpe les feuilles */
function windDepth(map, alphaTest) {
  const d = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: map || null, alphaTest: alphaTest || 0 });
  d.onBeforeCompile = sh => {
    sh.uniforms.uTime = U.uTime; sh.uniforms.uWind = U.uWind; sh.uniforms.uPlayer = U.uPlayer;
    sh.vertexShader = WIND_HEAD + sh.vertexShader.replace('#include <project_vertex>', `
      vec4 wp0 = modelMatrix * vec4(transformed, 1.0); wp0.xyz += windOffset(wp0.xyz, aWind); vWPos = wp0.xyz;
      vec4 mvPosition = viewMatrix * wp0; gl_Position = projectionMatrix * mvPosition;`);
  };
  d.customProgramCacheKey = () => 'wdepth' + (map ? 'm' : '');
  return d;
}

/* ---------- textures dessinées ---------- */
function cvs(w, h, f) { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); f(x, w, h); const t = new THREE.CanvasTexture(c); t.anisotropy = 4; return t; }
const TEX = {};
/* atlas de feuillages 4x2 cases de 256px : 0 feuilles larges, 1 aiguilles, 2 fronde de palmier, 3 fleurs de cerisier,
   4 lianes de saule, 5 érable, 6 fougère/bambou, 7 fleur */
function leafAtlas() {
  if (TEX.leaf) return TEX.leaf;
  TEX.leaf = cvs(1024, 512, (x) => {
    x.clearRect(0, 0, 1024, 512);
    const cell = (i, f) => { x.save(); x.translate((i % 4) * 256, Math.floor(i / 4) * 256); x.beginPath(); x.rect(0, 0, 256, 256); x.clip(); f(); x.restore(); };
    const leaf = (cx, cy, L, W, a, col, vein) => { x.save(); x.translate(cx, cy); x.rotate(a); x.beginPath(); x.moveTo(0, 0); x.quadraticCurveTo(W, -L * .45, 0, -L); x.quadraticCurveTo(-W, -L * .45, 0, 0); x.fillStyle = col; x.fill();
      if (vein) { x.strokeStyle = 'rgba(255,255,255,.28)'; x.lineWidth = 1.4; x.beginPath(); x.moveTo(0, -2); x.lineTo(0, -L * .9); x.stroke(); } x.restore(); };
    const g = v => `rgb(${v},${v},${v})`;
    srand(7);
    const blob = (n, rad, v) => { for (let i = 0; i < n; i++) { const a = rr(0, 6.28), r = Math.sqrt(R()) * rad; x.fillStyle = g(v + Math.floor(rr(-10, 10))); x.beginPath(); x.arc(128 + Math.cos(a) * r, 130 + Math.sin(a) * r * .9, rr(28, 40), 0, 7); x.fill(); } };
    cell(0, () => { blob(14, 55, 175); for (let i = 0; i < 60; i++) { const a = rr(0, 6.28), r = Math.sqrt(R()) * 95; const cx = 128 + Math.cos(a) * r, cy = 132 + Math.sin(a) * r * .9; leaf(cx, cy + 20, rr(40, 56), rr(16, 22), Math.atan2(cy - 128, cx - 128) + 1.57 + rr(-.6, .6), g(Math.floor(rr(200, 255) - r * .25)), true); } });
    cell(1, () => { blob(12, 55, 170); for (let i = 0; i < 170; i++) { const a = rr(0, 6.28), r = Math.sqrt(R()) * 100, cx = 128 + Math.cos(a) * r, cy = 128 + Math.sin(a) * r; x.strokeStyle = g(Math.floor(rr(195, 255) - r * .25)); x.lineWidth = rr(4, 6); x.lineCap = 'round'; const aa = Math.atan2(cy - 128, cx - 128) + rr(-.5, .5), L = rr(22, 36); x.beginPath(); x.moveTo(cx, cy); x.lineTo(cx + Math.cos(aa) * L, cy + Math.sin(aa) * L); x.stroke(); } });
    cell(2, () => { x.strokeStyle = g(170); x.lineWidth = 6; x.beginPath(); x.moveTo(128, 256); x.lineTo(128, 0); x.stroke(); for (let i = 0; i < 26; i++) { const y = 250 - i * 9.6, L = 105 * Math.sin(Math.PI * (.12 + .88 * i / 26)) + 10; [-1, 1].forEach(s => leaf(128, y, L, 9, s * 1.05 + s * i * .006, g(Math.floor(rr(170, 250))), false)); } });
    cell(3, () => { blob(13, 58, 200); x.globalCompositeOperation='source-atop'; x.fillStyle='#ffb3d1'; x.fillRect(0,0,256,256); x.globalCompositeOperation='source-over'; 
      for (let i = 0; i < 48; i++) { const a = rr(0, 6.28), r = Math.sqrt(R()) * 95, cx = 128 + Math.cos(a) * r, cy = 128 + Math.sin(a) * r * .92, s = rr(13, 19), pc = pk(['#ffd1e3', '#ffc0d8', '#ffe6f0', '#ffb3cf', '#fff4f8']);
        for (let p = 0; p < 5; p++) { x.save(); x.translate(cx, cy); x.rotate(p / 5 * 6.28 + a); x.beginPath(); x.ellipse(0, -s * .55, s * .42, s * .6, 0, 0, 7); x.fillStyle = pc; x.fill(); x.restore(); }
        x.fillStyle = '#ff7aa8'; x.beginPath(); x.arc(cx, cy, s * .22, 0, 7); x.fill(); } });
    cell(4, () => { for (let k = 0; k < 7; k++) { const sx = 24 + k * 34 + rr(-6, 6); x.strokeStyle = g(160); x.lineWidth = 2; x.beginPath(); x.moveTo(sx, 0); x.lineTo(sx + rr(-6, 6), 256); x.stroke();
        for (let i = 0; i < 18; i++) { const y = 6 + i * 14; [-1, 1].forEach(s => leaf(sx + s * 2, y, rr(18, 26), 5, s * 2.6, g(Math.floor(rr(170, 255))), false)); } } });
    cell(5, () => { blob(10, 50, 180); for (let i = 0; i < 30; i++) { const a = rr(0, 6.28), r = Math.sqrt(R()) * 88, cx = 128 + Math.cos(a) * r, cy = 128 + Math.sin(a) * r, s = rr(22, 32), v = Math.floor(rr(200, 255));
        x.save(); x.translate(cx, cy); x.rotate(rr(0, 6.28)); x.fillStyle = g(v); x.beginPath(); for (let p = 0; p < 10; p++) { const ang = p / 10 * 6.28, rad = p % 2 ? s * .45 : s; x.lineTo(Math.cos(ang) * rad, Math.sin(ang) * rad); } x.closePath(); x.fill(); x.restore(); } });
    cell(6, () => { for (let k = 0; k < 9; k++) { const a = -1.1 + k * .28; x.save(); x.translate(128, 250); x.rotate(a); for (let i = 0; i < 14; i++) [-1, 1].forEach(s => leaf(0, -i * 15, rr(26, 34) * (1 - i / 18), 7, s * 1.2, g(Math.floor(rr(160, 245))), false)); x.restore(); } });
    cell(7, () => { const cx = 128, cy = 128; for (let p = 0; p < 8; p++) { x.save(); x.translate(cx, cy); x.rotate(p / 8 * 6.28); x.beginPath(); x.ellipse(0, -58, 34, 62, 0, 0, 7); x.fillStyle = g(p % 2 ? 235 : 255); x.fill(); x.restore(); }
      x.fillStyle = '#ffd23f'; x.beginPath(); x.arc(cx, cy, 30, 0, 7); x.fill(); x.fillStyle = 'rgba(200,120,0,.5)'; for (let i = 0; i < 20; i++) { x.beginPath(); x.arc(cx + rr(-18, 18), cy + rr(-18, 18), 3, 0, 7); x.fill(); } });
  });
  TEX.leaf.flipY = true; return TEX.leaf;
}
const CELL = { broad: 0, needle: 1, palm: 2, blossom: 3, willow: 4, maple: 5, fern: 6, flower: 7 };
function cellUV(c) { const u0 = (c % 4) / 4, v1 = 1 - Math.floor(c / 4) / 2; return [u0 + .004, v1 - .5 + .004, u0 + .25 - .004, v1 - .004]; }

/* petit grain de détail du sol, répété */
function detailTex() {
  if (TEX.detail) return TEX.detail;
  TEX.detail = cvs(256, 256, (x, w, h) => { const d = x.createImageData(w, h); for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const n = fbm(i / 18, j / 18, 3) * .55 + fbm(i / 4.2, j / 4.2, 2) * .45; const v = Math.floor(150 + n * 105), k = (j * w + i) * 4; d.data[k] = d.data[k + 1] = d.data[k + 2] = v; d.data[k + 3] = 255; }
    x.putImageData(d, 0, 0); });
  TEX.detail.wrapS = TEX.detail.wrapT = THREE.RepeatWrapping; return TEX.detail;
}
/* nuage doux (sprite) */
function cloudTex(dark) {
  const k = dark ? 'cloudD' : 'cloud'; if (TEX[k]) return TEX[k];
  TEX[k] = cvs(256, 256, (x) => { srand(11); for (let i = 0; i < 26; i++) { const a = rr(0, 6.28), r = Math.sqrt(R()) * 62, cx = 128 + Math.cos(a) * r * 1.2, cy = 140 + Math.sin(a) * r * .55, s = rr(34, 62) * (1 - r / 140);
      const g = x.createRadialGradient(cx, cy - s * .35, s * .1, cx, cy, s); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.55, 'rgba(238,240,250,.9)'); g.addColorStop(.85, 'rgba(205,210,230,.5)'); g.addColorStop(1, 'rgba(200,205,230,0)');
      x.fillStyle = g; x.beginPath(); x.arc(cx, cy, s, 0, 7); x.fill(); } });
  return TEX[k];
}
function glowTexW() { if (TEX.glow) return TEX.glow; TEX.glow = cvs(64, 64, x => { const g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.3, 'rgba(255,255,255,.6)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); }); return TEX.glow; }

/* ---------- matériaux partagés ---------- */
const MAT = {};
function M() {
  if (MAT.solid) return MAT;
  MAT.solid = windify(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .86, metalness: 0 }), { key: 's' });
  MAT.solidD = windDepth();
  MAT.shiny = windify(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .32, metalness: .35 }), { key: 'sh' });
  MAT.leaf = windify(new THREE.MeshStandardMaterial({ vertexColors: true, map: leafAtlas(), alphaTest: .45, side: THREE.DoubleSide, roughness: .78 }), { key: 'l' });
  MAT.leafD = windDepth(leafAtlas(), .45);
  MAT.grass = windify(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), { grass: true, key: 'g' });
  MAT.glow = windify(new THREE.MeshBasicMaterial({ vertexColors: true }), { key: 'gl' });
  return MAT;
}

/* ---------- constructeur de géométrie fusionnée ---------- */
class GB {
  constructor() { this.p = []; this.n = []; this.c = []; this.u = []; this.w = []; this.i = []; }
  get count() { return this.p.length / 3; }
  vert(p, n, c, u, v, w) { this.p.push(p.x, p.y, p.z); this.n.push(n.x, n.y, n.z); this.c.push(c.r, c.g, c.b); this.u.push(u, v); this.w.push(w || 0); return this.count - 1; }
  tri(a, b, c) { this.i.push(a, b, c); }
  /* géométrie three.js existante, transformée, d'une couleur (ou fonction de couleur) */
  geo(g, m, col, wind) {
    const gg = g.index ? g : g; const pos = gg.attributes.position, nor = gg.attributes.normal, uv = gg.attributes.uv; const base = this.count;
    const nm = new THREE.Matrix3().getNormalMatrix(m), p = V(0, 0, 0), n = V(0, 0, 0), cc = new THREE.Color();
    for (let k = 0; k < pos.count; k++) {
      p.fromBufferAttribute(pos, k); const lp = p.clone(); p.applyMatrix4(m); n.fromBufferAttribute(nor, k).applyMatrix3(nm).normalize();
      const c = typeof col === 'function' ? col(lp, p, cc) : col; const w = typeof wind === 'function' ? wind(lp, p) : (wind || 0);
      this.vert(p, n, c, uv ? uv.getX(k) : 0, uv ? uv.getY(k) : 0, w);
    }
    if (gg.index) { const ix = gg.index.array; for (let k = 0; k < ix.length; k++) this.i.push(base + ix[k]); }
    else for (let k = 0; k < pos.count; k++) this.i.push(base + k);
    return this;
  }
  /* tube effilé le long d'une suite de points ; radii par point ; couleur(t, angle) */
  tube(pts, radii, sides, col, wind, cap) {
    const n = pts.length, base = this.count; let prevN = null;
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1), d = (i < n - 1 ? pts[i + 1].clone().sub(pts[i]) : pts[i].clone().sub(pts[i - 1])).normalize();
      let nx = prevN ? prevN.clone().sub(d.clone().multiplyScalar(prevN.dot(d))) : (Math.abs(d.y) < .95 ? V(0, 1, 0).cross(d) : V(1, 0, 0).cross(d));
      nx.normalize(); prevN = nx; const bx = d.clone().cross(nx).normalize();
      for (let s = 0; s <= sides; s++) {
        const a = s / sides * Math.PI * 2, dir = nx.clone().multiplyScalar(Math.cos(a)).add(bx.clone().multiplyScalar(Math.sin(a)));
        const p = pts[i].clone().add(dir.clone().multiplyScalar(radii[i]));
        const c = typeof col === 'function' ? col(t, a, p) : col; const w = typeof wind === 'function' ? wind(t, p) : (wind || 0);
        this.vert(p, dir, c, s / sides, t, w);
      }
    }
    for (let i = 0; i < n - 1; i++) for (let s = 0; s < sides; s++) { const a = base + i * (sides + 1) + s, b = a + sides + 1; this.tri(a, b, a + 1); this.tri(a + 1, b, b + 1); }
    if (cap) { const c = typeof col === 'function' ? col(1, 0, pts[n - 1]) : col; const w = typeof wind === 'function' ? wind(1, pts[n - 1]) : (wind || 0); const d = pts[n - 1].clone().sub(pts[n - 2]).normalize();
      const ci = this.vert(pts[n - 1].clone().add(d.multiplyScalar(radii[n - 1] * .6)), d, c, .5, 1, w); const ro = base + (n - 1) * (sides + 1); for (let s = 0; s < sides; s++) this.tri(ro + s, ci, ro + s + 1); }
    return this;
  }
  /* carte de feuillage : centre, taille, orientation (quaternion), cellule d'atlas, couleur, normale « volume » */
  card(c, w, h, q, cell, col, wind, nrm, anchorBottom) {
    const [u0, v0, u1, v1] = cellUV(cell), ax = V(1, 0, 0).applyQuaternion(q).multiplyScalar(w / 2), ay = V(0, 1, 0).applyQuaternion(q).multiplyScalar(h / 2);
    const ctr = anchorBottom ? c.clone().add(ay) : c, n = nrm || V(0, 0, 1).applyQuaternion(q), base = this.count;
    const ws = Array.isArray(wind) ? wind : [wind, wind, wind, wind];
    this.vert(ctr.clone().sub(ax).sub(ay), n, col, u0, v0, ws[0]); this.vert(ctr.clone().add(ax).sub(ay), n, col, u1, v0, ws[1]);
    this.vert(ctr.clone().add(ax).add(ay), n, col, u1, v1, ws[2]); this.vert(ctr.clone().sub(ax).add(ay), n, col, u0, v1, ws[3]);
    this.tri(base, base + 1, base + 2); this.tri(base, base + 2, base + 3); return this;
  }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2));
    g.setAttribute('aWind', new THREE.Float32BufferAttribute(this.w, 1));
    g.setIndex(this.count > 65535 ? new THREE.Uint32BufferAttribute(this.i, 1) : new THREE.Uint16BufferAttribute(this.i, 1));
    g.computeBoundingSphere(); return g;
  }
}
/* lot de géométries d'une île : solide, feuillage, lumineux, brillant */
class Batch {
  constructor() { this.solid = new GB(); this.leaf = new GB(); this.glow = new GB(); this.shiny = new GB(); }
  /* décale en hauteur tout ce que fn ajoute (relief, îlots) */
  atY(dy, fn) { const gs = [this.solid, this.leaf, this.glow, this.shiny], n0 = gs.map(g => g.count); fn(); if (dy) gs.forEach((g, k) => { for (let i = n0[k]; i < g.count; i++) g.p[i * 3 + 1] += dy; }); }
  meshes(parent, opt = {}) {
    const m = M(), out = [];
    const add = (gb, mat, depth, cast) => { if (!gb.count) return; const me = new THREE.Mesh(gb.build(), mat); me.castShadow = cast; me.receiveShadow = true; if (depth) me.customDepthMaterial = depth; me.userData.worldGeo = true; parent.add(me); out.push(me); };
    add(this.solid, m.solid, m.solidD, opt.cast !== false); add(this.shiny, m.shiny, m.solidD, opt.cast !== false);
    add(this.leaf, m.leaf, m.leafD, opt.cast !== false); add(this.glow, m.glow, null, false);
    return out;
  }
}
const _m4 = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _s = V(1, 1, 1);
const mtx = (x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy, sz) => _m4.compose(V(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz)), _s.set(sx, sy === undefined ? sx : sy, sz === undefined ? sx : sz)).clone();
const GEO = {};
const geoC = (k, f) => GEO[k] || (GEO[k] = f());
const quatLook = (dir, up) => { const m = new THREE.Matrix4().lookAt(V(0, 0, 0), dir, up || V(0, 1, 0)); return new THREE.Quaternion().setFromRotationMatrix(m); };
const randQ = () => new THREE.Quaternion().setFromEuler(new THREE.Euler(rr(0, 6.28), rr(0, 6.28), rr(0, 6.28)));
const jit = (c, a) => { const h = {}; c.getHSL(h); return new THREE.Color().setHSL(h.h + rr(-a, a) * .08, cl(h.s + rr(-a, a) * .2, 0, 1), cl(h.l + rr(-a, a) * .22, 0, 1)); };

/* ruban (frondes, lianes, brins) : largeur perpendiculaire à 'side' */
GB.prototype.strip = function (pts, widths, side, cell, col, wind, nrm) {
  const [u0, v0, u1, v1] = cellUV(cell), n = pts.length, base = this.count;
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1), sd = (typeof side === 'function' ? side(t, i) : side).clone().normalize().multiplyScalar(widths[i] / 2);
    const d = (i < n - 1 ? pts[i + 1].clone().sub(pts[i]) : pts[i].clone().sub(pts[i - 1])).normalize();
    const nn = nrm ? (typeof nrm === 'function' ? nrm(t) : nrm) : sd.clone().cross(d).normalize();
    const c = typeof col === 'function' ? col(t) : col, w = typeof wind === 'function' ? wind(t) : (wind || 0), v = lerp(v0, v1, t);
    this.vert(pts[i].clone().sub(sd), nn, c, u0, v, w); this.vert(pts[i].clone().add(sd), nn, c, u1, v, w);
  }
  for (let i = 0; i < n - 1; i++) { const a = base + i * 2; this.tri(a, a + 1, a + 3); this.tri(a, a + 3, a + 2); }
  return this;
};
const ICO = () => geoC('ico1', () => { const g = new THREE.IcosahedronGeometry(1, 1); return g; });
const ICO0 = () => geoC('ico0', () => new THREE.IcosahedronGeometry(1, 0));
const sph = (gb, x, y, z, r, col, w, sy) => gb.geo(ICO(), mtx(x, y, z, 0, 0, 0, r, sy ? r * sy : r, r), col, w || 0);

/* ---------- végétation ---------- */
function barkCol(base, dark) { const c0 = C(base); return (t, a, p) => { const n = vnoise(a * 2.2 + p.y * .3, t * 9 + p.x) * .5 + vnoise(a * 7, t * 30) * .5; return c0.clone().multiplyScalar(dark === undefined ? (.72 + n * .45) : dark(t, a, p, n)); }; }
function limb(gb, p0, dir, len, r0, r1, segs, gnarl, col, w0, w1, sides) {
  const pts = [p0.clone()], radii = [r0]; let p = p0.clone(); const d = dir.clone().normalize();
  for (let i = 1; i <= segs; i++) { d.add(V(rr(-gnarl, gnarl), rr(-gnarl, gnarl) * .5, rr(-gnarl, gnarl))).normalize(); p = p.clone().add(d.clone().multiplyScalar(len / segs)); pts.push(p); radii.push(lerp(r0, r1, i / segs)); }
  gb.tube(pts, radii, sides || 7, col, t => lerp(w0, w1, t), true);
  return { pts, end: p, dir: d.clone() };
}
/* touffe de feuillage en cartes, normales orientées vers l'extérieur (volume doux) */
function clump(b, c, rad, n, cell, base, w, o = {}) {
  const flat = o.flat || 1, cs = o.cs || 1, bc = C(base), up = o.up || .35;
  for (let k = 0; k < n; k++) {
    const off = V(rr(-1, 1), rr(-1, 1), rr(-1, 1)); if (off.lengthSq() > 1) { k--; continue; }
    off.multiply(V(rad, rad * flat, rad)); const pos = c.clone().add(off);
    const nr = off.clone().normalize().add(V(0, up, 0)).normalize();
    const q = quatLook(nr.clone().add(V(rr(-.6, .6), rr(-.6, .6), rr(-.6, .6))).normalize()); q.multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), rr(0, 6.28)));
    const s = rad * rr(1.05, 1.45) * cs, depth = off.length() / rad;
    const col = jit(bc, o.var === undefined ? .5 : o.var).multiplyScalar((o.br || 1) * (.82 + .36 * depth + (off.y > 0 ? .16 : 0)));
    b.leaf.card(pos, s, s, q, cell, col, w * (.55 + .45 * depth), nr);
  }
}
const UP = V(0, 1, 0);
const TREES = {
  oak(b, x, z, s, o = {}) {
    const bark = barkCol(o.bark || '#7a5236'), base = V(x, 0, z);
    for (let k = 0; k < 5; k++) { const a = k / 5 * 6.28 + rr(-.3, .3); limb(b.solid, base.clone().add(V(Math.cos(a) * .12 * s, .35 * s, Math.sin(a) * .12 * s)), V(Math.cos(a), -.55, Math.sin(a)), .7 * s, .14 * s, .03 * s, 3, .15, bark, 0, 0, 5); }
    const tr = limb(b.solid, base, V(rr(-.15, .15), 1, rr(-.15, .15)), (o.h || 2.1) * s, .3 * s, .19 * s, 5, .08, bark, 0, .15);
    const nL = o.limbs || 4, foli = Array.isArray(o.leaf) ? pk(o.leaf) : (o.leaf || '#6cbd4c'), cell = o.cell === undefined ? CELL.broad : o.cell;
    for (let k = 0; k < nL; k++) {
      const a = k / nL * 6.28 + rr(-.4, .4), d = V(Math.cos(a), rr(.55, 1.1), Math.sin(a));
      const l1 = limb(b.solid, tr.pts[tr.pts.length - 2 - (k % 2)], d, rr(1.1, 1.5) * s * (o.spread || 1), .17 * s, .08 * s, 4, .12, bark, .15, .4);
      for (let j = 0; j < 2; j++) { const d2 = l1.dir.clone().add(V(rr(-.7, .7), rr(.1, .6), rr(-.7, .7))).normalize();
        const l2 = limb(b.solid, l1.end, d2, rr(.6, .9) * s, .08 * s, .03 * s, 3, .15, bark, .4, .7, 5);
        clump(b, l2.end.clone().add(V(0, .1 * s, 0)), (o.cr || .95) * s, o.n || 15, cell, foli, .8, o);
        if (o.fruit) for (let f = 0; f < 3; f++) sph(b.solid, l2.end.x + rr(-.6, .6) * s, l2.end.y + rr(-.6, .1) * s, l2.end.z + rr(-.6, .6) * s, .09 * s, C(o.fruit), .7);
      }
    }
    clump(b, tr.end.clone().add(V(0, .7 * s, 0)), 1.15 * s * (o.spread || 1), (o.n || 15) + 4, cell, foli, .7, o);
  },
  birch(b, x, z, s, o = {}) {
    const white = C('#f2efe8'), blk = C('#3a3430');
    const bark = (t, a, p) => { const n = vnoise(a * 1.5, p.y * 7); return n > .78 ? blk : white.clone().multiplyScalar(.85 + .15 * vnoise(a * 5, p.y * 2)); };
    const tr = limb(b.solid, V(x, 0, z), V(rr(-.1, .1), 1, rr(-.1, .1)), 3.4 * s, .15 * s, .06 * s, 7, .06, bark, 0, .5, 6);
    for (let i = 2; i < tr.pts.length; i++) { const a = rr(0, 6.28), p = tr.pts[i];
      const l = limb(b.solid, p, V(Math.cos(a), rr(.5, 1.2), Math.sin(a)), rr(.5, .9) * s, .05 * s, .015 * s, 3, .2, bark, .3, .7, 4);
      clump(b, l.end, rr(.5, .7) * s, 10, CELL.broad, o.leaf || '#a9cf4d', 1, { flat: .8 }); }
    clump(b, tr.end, .7 * s, 12, CELL.broad, o.leaf || '#a9cf4d', 1);
  },
  sakura(b, x, z, s, o = {}) { TREES.oak(b, x, z, s, Object.assign({ bark: '#5a3a3a', leaf: o.leaf || '#ffe6f0', cell: CELL.blossom, h: 1.6, spread: 1.25, cr: 1, n: 16, var: .2, flat: .75, br: 1.3 }, o)); },
  maple(b, x, z, s, o = {}) { TREES.oak(b, x, z, s, Object.assign({ bark: '#4a3328', leaf: o.leaf || '#e8462e', cell: CELL.maple, h: 1.7, spread: 1.1, cr: .85, n: 17, var: .7, flat: .8 }, o)); },
  fir(b, x, z, s, o = {}) {
    const bark = barkCol('#5a3d2b'), H = (o.h || 4.2) * s, col = o.leaf || '#2f7a4a';
    b.solid.tube([V(x, 0, z), V(x, H, z)], [.2 * s, .04 * s], 6, bark, t => t * .5, true);
    const tiers = Math.round(7 * (o.h || 4.2) / 4.2);
    for (let i = 0; i < tiers; i++) {
      const t = i / tiers, y = (.7 + t * (H / s - 1.2)) * s, rad = (1.7 * (1 - t) + .35) * s, nb = Math.max(5, Math.round(10 * (1 - t) + 4));
      for (let k = 0; k < nb; k++) { const a = k / nb * 6.28 + i * .7 + rr(-.2, .2), d = V(Math.cos(a), -.32, Math.sin(a));
        const tip = V(x, y, z).add(d.clone().multiplyScalar(rad));
        for (let j = 0; j < 3; j++) { const pp = V(x, y + .1 * s, z).lerp(tip, .35 + j * .3);
          const q = quatLook(V(Math.cos(a) * .4, 1, Math.sin(a) * .4).normalize()); q.multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), rr(0, 6.28)));
          b.leaf.card(pp, rad * .75, rad * .75, q, CELL.needle, jit(C(col), .5).multiplyScalar(.75 + .35 * (j / 2) + t * .15), .35 + j * .25 + t * .3, V(Math.cos(a), .9, Math.sin(a)).normalize()); }
      }
    }
    clump(b, V(x, H, z), .45 * s, 6, CELL.needle, col, 1, { flat: 1.6 });
    if (o.snow) for (let i = 0; i < 5; i++) sph(b.solid, x + rr(-.3, .3) * s, (1 + i * .6) * s, z + rr(-.3, .3) * s, .1 * s, C('#ffffff'));
  },
  palm(b, x, z, s, o = {}) {
    const a0 = rr(0, 6.28), lean = rr(.25, .5), H = (o.h || 3.6) * s, pts = [], rad = [];
    for (let i = 0; i <= 10; i++) { const t = i / 10; pts.push(V(x + Math.cos(a0) * lean * H * t * t, H * t, z + Math.sin(a0) * lean * H * t * t)); rad.push((.2 - .07 * t) * s); }
    const ring = C('#a5764b'), ring2 = C('#c99b68');
    b.solid.tube(pts, rad, 8, (t, a, p) => (Math.sin(t * 70) > 0 ? ring : ring2).clone().multiplyScalar(.85 + .2 * vnoise(a * 3, t * 5)), t => t * .45, true);
    const top = pts[10], col = C(o.leaf || '#4caf50');
    for (let k = 0; k < 9; k++) { const a = k / 9 * 6.28 + rr(-.2, .2), d = V(Math.cos(a), 0, Math.sin(a)), L = rr(2.1, 2.7) * s, droop = rr(.9, 1.4);
      const fp = []; for (let i = 0; i <= 7; i++) { const t = i / 7; fp.push(top.clone().add(d.clone().multiplyScalar(L * t)).add(V(0, (.45 * t - droop * t * t) * s, 0))); }
      b.leaf.strip(fp, fp.map((p, i) => (.25 + 1.15 * Math.sin(Math.PI * (.15 + .85 * i / 7))) * s * .75), V(-d.z, 0, d.x), CELL.palm, jit(col, .4), t => .5 + t * .9, V(0, 1, 0)); }
    for (let k = 0; k < 4; k++) sph(b.solid, top.x + rr(-.18, .18) * s, top.y - .2 * s, top.z + rr(-.18, .18) * s, .13 * s, C('#6b4a2a'), .4);
  },
  willow(b, x, z, s, o = {}) {
    const bark = barkCol('#6a5440'), tr = limb(b.solid, V(x, 0, z), UP, 1.9 * s, .3 * s, .2 * s, 4, .1, bark, 0, .1), col = C(o.leaf || '#8fc552');
    for (let k = 0; k < 6; k++) { const a = k / 6 * 6.28 + rr(-.3, .3), l = limb(b.solid, tr.end, V(Math.cos(a), .8, Math.sin(a)), 1.5 * s, .14 * s, .04 * s, 4, .1, bark, .1, .4);
      l.pts.slice(1).forEach((p, i) => { for (let j = 0; j < 3; j++) { const st = p.clone().add(V(rr(-.35, .35) * s, -.05, rr(-.35, .35) * s)), Lh = rr(1.4, 2.4) * s * (.6 + i * .15), sp = [];
        for (let q = 0; q <= 5; q++) sp.push(st.clone().add(V(Math.cos(a) * q * .05 * s, -Lh * q / 5, Math.sin(a) * q * .05 * s)));
        b.leaf.strip(sp, sp.map(() => .42 * s), V(-Math.sin(a), 0, Math.cos(a)), CELL.willow, jit(col, .4), t => .3 + t * 1.6, V(Math.cos(a), .4, Math.sin(a)).normalize()); } }); }
    clump(b, tr.end.clone().add(V(0, .5 * s, 0)), 1 * s, 12, CELL.broad, o.leaf || '#8fc552', .6);
  },
  dead(b, x, z, s, o = {}) {
    const col = o.bark || '#2b2230', bark = barkCol(col);
    const grow = (p, d, len, r, lvl) => { const l = limb(b.solid, p, d, len, r, r * .55, 4, .32, bark, lvl * .15, lvl * .15 + .15, lvl > 1 ? 4 : 6);
      if (lvl >= 3) { if (o.moss && R() < .5) { const sp = []; for (let q = 0; q <= 4; q++) sp.push(l.end.clone().add(V(0, -q * .2 * s, 0))); b.leaf.strip(sp, sp.map(() => .25 * s), V(1, 0, 0), CELL.willow, C(o.moss), t => .5 + t, V(0, 0, 1)); } return; }
      const nC = lvl === 0 ? 3 : 2; for (let k = 0; k < nC; k++) { const a = rr(0, 6.28); grow(l.end, l.dir.clone().add(V(Math.cos(a) * .9, rr(-.1, .5), Math.sin(a) * .9)).normalize(), len * rr(.55, .72), r * .55, lvl + 1); } };
    for (let k = 0; k < 4; k++) { const a = k / 4 * 6.28 + rr(-.3, .3); limb(b.solid, V(x, .25 * s, z), V(Math.cos(a), -.5, Math.sin(a)), .8 * s, .14 * s, .02 * s, 3, .25, bark, 0, 0, 5); }
    grow(V(x, 0, z), V(rr(-.25, .25), 1, rr(-.25, .25)), 2 * s * (o.h || 1), .3 * s, 0);
  },
  niwaki(b, x, z, s, o = {}) {
    const bark = barkCol('#5b4636'), col = o.leaf || '#2f6b3a', a0 = rr(0, 6.28);
    const tr = limb(b.solid, V(x, 0, z), V(Math.cos(a0) * .5, 1, Math.sin(a0) * .5), 2.4 * s, .24 * s, .1 * s, 6, .22, bark, 0, .2);
    tr.pts.slice(2).forEach((p, i) => { if (i % 2) return; const a = rr(0, 6.28), l = limb(b.solid, p, V(Math.cos(a), rr(-.05, .25), Math.sin(a)), rr(.9, 1.4) * s, .1 * s, .04 * s, 3, .15, bark, .2, .3, 5);
      clump(b, l.end.clone().add(V(0, .15 * s, 0)), rr(.6, .8) * s, 13, CELL.needle, col, .45, { flat: .32, up: 1.2, cs: 1.1 }); });
    clump(b, tr.end.clone().add(V(0, .2 * s, 0)), .75 * s, 14, CELL.needle, col, .45, { flat: .35, up: 1.2, cs: 1.1 });
  },
  giant(b, x, z, s, o = {}) {
    const bark = barkCol(o.bark || '#4a3a5e'), base = V(x, 0, z);
    for (let k = 0; k < 7; k++) { const a = k / 7 * 6.28 + rr(-.2, .2); limb(b.solid, base.clone().add(V(Math.cos(a) * .25 * s, .7 * s, Math.sin(a) * .25 * s)), V(Math.cos(a), -.6, Math.sin(a)), 1.4 * s, .26 * s, .05 * s, 4, .18, bark, 0, 0, 6); }
    const tr = limb(b.solid, base, UP, 2.6 * s, .55 * s, .32 * s, 6, .1, bark, 0, .1, 10);
    const cols = o.leaves || ['#3fb7a3', '#7a5fd0', '#39a0c8'];
    for (let k = 0; k < 6; k++) { const a = k / 6 * 6.28 + rr(-.3, .3), l = limb(b.solid, tr.end, V(Math.cos(a), rr(.3, .8), Math.sin(a)), rr(1.6, 2.1) * s, .26 * s, .08 * s, 4, .14, bark, .1, .35, 7);
      clump(b, l.end.clone().add(V(0, .25 * s, 0)), 1.25 * s, 18, CELL.broad, pk(cols), .5, { flat: .7 });
      if (o.glow) for (let f = 0; f < 3; f++) { const p = l.pts[2].clone().lerp(l.end, R()); sph(b.glow, p.x, p.y - .35 * s, p.z, .1 * s, C(pk(o.glow)), .3); } }
    clump(b, tr.end.clone().add(V(0, 1.1 * s, 0)), 1.6 * s, 22, CELL.broad, pk(cols), .45, { flat: .6 });
  },
  candy(b, x, z, s, o = {}) { TREES.oak(b, x, z, s, Object.assign({ bark: '#f3e6d0', leaf: pk(['#ffd6ea', '#efe4ff', '#ffe6f2']), h: 1.8, cr: 1.05, n: 17, var: .2, cell: CELL.broad, br: 1.15 }, o)); },
  apple(b, x, z, s, o = {}) { TREES.oak(b, x, z, s, Object.assign({ leaf: '#58b04a', fruit: '#e8342e', h: 1.6, spread: 1.05, cr: .85 }, o)); },
  bamboo(b, x, z, s, o = {}) {
    const n = o.n || 7, col = C('#8fbf4a'), node = C('#5f8f2e'), lf = o.leaf || '#7fb446';
    for (let k = 0; k < n; k++) { const bx = x + rr(-.7, .7) * s, bz = z + rr(-.7, .7) * s, H = rr(3.2, 4.6) * s, la = rr(0, 6.28), ln = rr(.02, .12), pts = [];
      for (let i = 0; i <= 8; i++) { const t = i / 8; pts.push(V(bx + Math.cos(la) * ln * H * t * t, H * t, bz + Math.sin(la) * ln * H * t * t)); }
      b.solid.tube(pts, pts.map(() => .07 * s), 6, (t) => (Math.abs(((t * 8) % 1) - .02) < .05 ? node : col).clone().multiplyScalar(.85 + .25 * R()), t => t * t * 1.4, true);
      for (let i = 4; i <= 8; i++) { const p = pts[i]; for (let j = 0; j < 2; j++) { const a = rr(0, 6.28), q = quatLook(V(Math.cos(a), .6, Math.sin(a)).normalize()); q.multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), rr(0, 6.28)));
        b.leaf.card(p.clone().add(V(Math.cos(a) * .3 * s, 0, Math.sin(a) * .3 * s)), .9 * s, .9 * s, q, CELL.fern, jit(C(lf), .4), (i / 8) * 1.3, V(Math.cos(a), .7, Math.sin(a)).normalize()); } } }
  }
};
/* buissons, fougères, fleurs, champignons, rochers */
const PLANTS = {
  bush(b, x, z, s, o = {}) { const col = o.leaf || '#4f9e3f'; for (let k = 0; k < 4; k++) { const a = rr(0, 6.28), r = rr(0, .35) * s; clump(b, V(x + Math.cos(a) * r, (.45 + rr(-.05, .15)) * s, z + Math.sin(a) * r), .55 * s, 9, o.cell === undefined ? CELL.broad : o.cell, col, .35, { flat: .8 }); }
    if (o.flowers) for (let k = 0; k < 9; k++) { const a = rr(0, 6.28), e = rr(.2, 1), p = V(x + Math.cos(a) * .6 * s * e, (.45 + .4 * Math.sqrt(1 - e * e)) * s + .1, z + Math.sin(a) * .6 * s * e); const nr = p.clone().sub(V(x, .3 * s, z)).normalize();
      b.leaf.card(p, .32 * s, .32 * s, quatLook(nr), CELL.flower, C(pk(o.flowers)), .3, nr); } },
  fern(b, x, z, s, o = {}) { const n = o.n || 8, col = C(o.leaf || '#3f8f45'); for (let k = 0; k < n; k++) { const a = k / n * 6.28 + rr(-.2, .2), d = V(Math.cos(a), 0, Math.sin(a)), L = rr(.8, 1.1) * s, fp = [];
      for (let i = 0; i <= 4; i++) { const t = i / 4; fp.push(V(x, 0, z).add(d.clone().multiplyScalar(L * t)).add(V(0, (.9 * t - .7 * t * t) * s, 0))); }
      b.leaf.strip(fp, fp.map((p, i) => (.12 + .3 * Math.sin(Math.PI * (.2 + .8 * i / 4))) * s), V(-d.z, 0, d.x), CELL.palm, jit(col, .4), t => t * 1.1, V(0, 1, 0)); } },
  flowers(b, x, z, r, n, cols, o = {}) { for (let k = 0; k < n; k++) { const a = rr(0, 6.28), e = Math.sqrt(R()) * r, px = x + Math.cos(a) * e, pz = z + Math.sin(a) * e, h = rr(.22, .42) * (o.h || 1);
      b.solid.tube([V(px, 0, pz), V(px + rr(-.04, .04), h, pz + rr(-.04, .04))], [.018, .012], 3, C('#4f9a3a'), t => t * .8);
      const q = quatLook(V(rr(-.3, .3), 1, rr(-.3, .3) + .35).normalize()); b.leaf.card(V(px, h + .02, pz), rr(.17, .24) * (o.s || 1), rr(.17, .24) * (o.s || 1), q, CELL.flower, C(pk(cols)), .8, V(0, 1, .3).normalize()); } },
  mushroom(b, x, z, s, o = {}) { const cap = C(o.cap || '#e8443a'), stem = C(o.stem || '#f4ead8'), glow = o.glow;
    const pts = [V(x, 0, z), V(x + rr(-.05, .05) * s, .25 * s, z), V(x, .5 * s, z)]; b.solid.tube(pts, [.09 * s, .07 * s, .08 * s], 7, stem, 0, false);
    const g = geoC('mcap', () => new THREE.SphereGeometry(1, 14, 7, 0, 6.29, 0, Math.PI / 2));
    (glow ? b.glow : b.solid).geo(g, mtx(x, .46 * s, z, rr(-.12, .12), 0, rr(-.12, .12), .3 * s, .22 * s, .3 * s), (lp) => lp.y > .25 && vnoise(lp.x * 6, lp.z * 6) > .72 && !glow ? C('#ffffff') : cap.clone().multiplyScalar(glow ? 1 : (.8 + lp.y * .3)), 0); },
  rock(b, x, z, s, o = {}) { const g = geoC('rock' + (o.d || 1), () => { const g = new THREE.IcosahedronGeometry(1, o.d || 1); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const vx = p.getX(i), vy = p.getY(i), vz = p.getZ(i), f = .78 + .4 * fbm(vx * 1.7 + 3, vz * 1.7 + vy * 1.3, 3); p.setXYZ(i, vx * f, vy * f * .75, vz * f); } g.computeVertexNormals(); return g; });
    const base = C(o.col || '#9a958c'), moss = o.moss ? C(o.moss) : null;
    b.solid.geo(g, mtx(x, (o.y || .1) * s, z, rr(-.3, .3), rr(0, 6.28), rr(-.3, .3), s * rr(.8, 1.2), s * rr(.6, 1), s * rr(.8, 1.2)), (lp) => (moss && lp.y > .3 + vnoise(lp.x * 3, lp.z * 3) * .3 ? moss : base).clone().multiplyScalar(.82 + .3 * vnoise(lp.x * 4 + lp.y * 2, lp.z * 4)), 0); },
  reeds(b, x, z, s, o = {}) { const col = C(o.col || '#6f9a3a'); for (let k = 0; k < (o.n || 9); k++) { const px = x + rr(-.35, .35) * s, pz = z + rr(-.35, .35) * s, h = rr(.9, 1.5) * s, lean = V(rr(-.15, .15), 1, rr(-.15, .15)).normalize();
      b.leaf.strip([V(px, 0, pz), V(px, 0, pz).add(lean.clone().multiplyScalar(h * .5)), V(px, 0, pz).add(lean.clone().multiplyScalar(h))], [.09 * s, .07 * s, .02 * s], V(1, 0, 0).applyAxisAngle(UP, rr(0, 6.28)), CELL.fern, jit(col, .3), t => t * 1.2, V(0, .5, 1).normalize());
      if (o.cat && R() < .5) b.solid.tube([V(px, 0, pz).add(lean.clone().multiplyScalar(h * .82)), V(px, 0, pz).add(lean.clone().multiplyScalar(h * .98))], [.045 * s, .04 * s], 5, C('#6b4128'), 1, true); } }
};

/* ---------- eau (shader) ---------- */
function waterMat(o = {}) {
  const u = THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { uDeep: { value: C(o.deep || '#2b8fb8') }, uShal: { value: C(o.shallow || '#7fe0e0') }, uFoam: { value: C(o.foam || '#ffffff') }, uAlpha: { value: o.alpha || .9 }, uFall: { value: o.fall ? 1 : 0 } }]);
  u.uTime = U.uTime;
  return own(new THREE.ShaderMaterial({
    uniforms: u, transparent: true, depthWrite: false, fog: true, side: THREE.DoubleSide,
    vertexShader: `varying vec2 vUv; varying vec3 vW; #include <fog_pars_vertex>
      void main(){ vUv = uv; vec4 wp = modelMatrix * vec4(position,1.); vW = wp.xyz; vec4 mvPosition = viewMatrix * wp; gl_Position = projectionMatrix * mvPosition; #include <fog_vertex> }`.replace(/#include <fog_pars_vertex>/, '\n#include <fog_pars_vertex>\n').replace(/#include <fog_vertex>/, '\n#include <fog_vertex>\n'),
    fragmentShader: `uniform float uTime; uniform vec3 uDeep, uShal, uFoam; uniform float uAlpha, uFall; varying vec2 vUv; varying vec3 vW;
      #include <fog_pars_fragment>
      float h(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
      float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x), mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x), f.y); }
      void main(){
        vec3 col; float a = uAlpha;
        if (uFall > .5) {
          float s = n(vec2(vUv.x*14., vUv.y*3. + uTime*2.6)) * .6 + n(vec2(vUv.x*30., vUv.y*6. + uTime*4.)) * .4;
          col = mix(uShal, uFoam, smoothstep(.45, .8, s)); col = mix(col, uFoam, smoothstep(.75, 1., vUv.y) + smoothstep(.25, 0., vUv.y)*.6);
          a *= smoothstep(0., .08, vUv.x) * smoothstep(1., .92, vUv.x) * (.75 + .25*s);
        } else {
          float d = length(vUv - .5) * 2.;
          vec2 p = vW.xz;
          float r = n(p*1.6 + vec2(uTime*.35, uTime*.2)) * .5 + n(p*3.4 - vec2(uTime*.5, -uTime*.3)) * .5;
          col = mix(uDeep, uShal, smoothstep(.95, .35, 1.-d) * .0 + smoothstep(.2, 1., d) * .9);
          col += vec3(1.) * smoothstep(.72, .9, r) * .35;
          float ring = sin(d*22. - uTime*2.5)*.5+.5; col += uFoam * ring * smoothstep(.75,.98,d) * .25;
          col = mix(col, uFoam, smoothstep(.9, 1., d) * .85);
          a *= smoothstep(1., .96, d);
        }
        gl_FragColor = vec4(col, a);
        #include <fog_fragment>
      }`.replace('#include <fog_pars_fragment>', '\n#include <fog_pars_fragment>\n').replace('#include <fog_fragment>', '\n#include <fog_fragment>\n')
  }));
}
/* ---------- ciel en dôme + mer de nuages ---------- */
function skyMat() {
  return new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { uTop: { value: C('#5aa8ff') }, uMid: { value: C('#cfe8ff') }, uBot: { value: C('#ffffff') }, uSun: { value: V(.3, .5, -1).normalize() }, uSunC: { value: C('#fff6d8') }, uStars: { value: 0 }, uWisp: { value: .5 }, uWispC: { value: C('#ffffff') }, uTime: U.uTime },
    vertexShader: `varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }`,
    fragmentShader: `uniform vec3 uTop,uMid,uBot,uSun,uSunC,uWispC; uniform float uStars,uWisp,uTime; varying vec3 vD;
      float h(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
      float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x), mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x), f.y); }
      void main(){ float y = vD.y;
        vec3 c = y > 0. ? mix(uMid, uTop, pow(smoothstep(0., .9, y), .8)) : mix(uMid, uBot, smoothstep(0., -.5, y));
        float sd = max(dot(vD, uSun), 0.); c += uSunC * (pow(sd, 380.) * 1.6 + pow(sd, 18.) * .35 + pow(sd, 4.) * .12);
        vec2 sp = vD.xz / (abs(y) + .25);
        if (uWisp > 0.) { float w = n(sp*1.8 + vec2(uTime*.01,0.)) * .6 + n(sp*4.5 - vec2(uTime*.015,0.)) * .4; c = mix(c, uWispC, smoothstep(.55, .85, w) * uWisp * smoothstep(.02, .3, abs(y))); }
        if (uStars > 0.) { vec2 g = vD.xz / (abs(vD.y) + .6) * 90. + vD.y * 40.; vec2 gi = floor(g); float st = h(gi); float tw = .6 + .4*sin(uTime*2. + st*40.);
          c += vec3(1.) * step(.985, st) * smoothstep(.45, .1, length(fract(g) - .5)) * uStars * tw; }
        gl_FragColor = vec4(c, 1.); }` });
}
function seaMat() {
  const u = THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { uA: { value: C('#ffffff') }, uB: { value: C('#c8dcff') }, uOp: { value: 1 } }]); u.uTime = U.uTime;
  return new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, fog: true,
    vertexShader: `varying vec3 vW;\n#include <fog_pars_vertex>\nvoid main(){ vec4 wp = modelMatrix * vec4(position,1.); vW = wp.xyz; vec4 mvPosition = viewMatrix * wp; gl_Position = projectionMatrix * mvPosition;\n#include <fog_vertex>\n}`,
    fragmentShader: `uniform vec3 uA,uB; uniform float uTime,uOp; varying vec3 vW;\n#include <fog_pars_fragment>\n
      float h(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
      float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x), mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x), f.y); }
      void main(){ vec2 p = vW.xz * .045 + vec2(uTime*.012, uTime*.004);
        float f = n(p)*.5 + n(p*2.1+3.)*.25 + n(p*4.3+7.)*.15 + n(p*9.)*.1;
        float sh = n((p+vec2(.03,.03))*2.1)*.5;
        vec3 c = mix(uB, uA, smoothstep(.3, .75, f)); c *= .88 + .2*(f - sh);
        gl_FragColor = vec4(c, uOp * smoothstep(.18, .5, f + .15));\n#include <fog_fragment>\n}` });
}

/* ---------- terrain d'une zone ---------- */
const angD = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
function zoneShape(zn, NG, T) {
  const aOut = Math.atan2(zn.dOut.z, zn.dOut.x), aIn = Math.atan2(-zn.dIn.z, -zn.dIn.x), first = zn.k === 0, lastZ = zn.k === NG, E = T.ext === undefined ? 2.8 : T.ext, sd = zn.k * 17.3 + 5;
  const ext = a => E * (lastZ ? 1 : sst(.55, 1.45, angD(a, aOut))) * (first ? 1 : sst(.55, 1.45, angD(a, aIn)));
  const rad = a => { const e = ext(a); return zn.r + .25 + e + (fbm(Math.cos(a) * 1.4 + sd, Math.sin(a) * 1.4 + sd, 3) - .5) * (.5 + e * .45); };
  return { aOut, aIn, ext, rad, sd };
}
const RES = { NA: 96, NR: 16 };
function buildTerrain(L, zn, S, T, grp) {
  const NA = RES.NA, NR = RES.NR, cx = zn.x, cz = zn.z, Rm = zn.r + 3.9 + 1, size = Rm * 2, x0 = cx - Rm, z0 = cz - Rm;
  const flatF = (x, z) => { let f = 1; for (const q of (zn.flats || [])) f = Math.min(f, sst(q.r, q.r + 1.3, Math.hypot(x - q.x, z - q.z))); return f; };
  const hill = (x, z, rho) => (T.hills ? Math.max(0, fbm(x * .22 + S.sd, z * .22, 3) - .42) * T.hills : 0) * sst(zn.r - .2, zn.r + 1.4, rho) * flatF(x, z);
  const rim = (rho, R) => -T.lip * sst(R - .75, R, rho);
  zn.hAt = (x, z) => { const dx = x - cx, dz = z - cz, rho = Math.hypot(dx, dz), a = Math.atan2(dz, dx), R = S.rad(a); return rho > R ? -9 : hill(x, z, rho) + rim(rho, R); };
  zn.inside = (x, z, m = 0) => { const dx = x - cx, dz = z - cz; return Math.hypot(dx, dz) < S.rad(Math.atan2(dz, dx)) - m; };
  /* dessus */
  const pos = [], uv = [], idx = [];
  for (let j = 0; j <= NR; j++) { const f = j === 0 ? 0 : Math.pow(j / NR, .8);
    for (let i = 0; i < NA; i++) { const a = i / NA * Math.PI * 2, R = S.rad(a), rho = R * f, x = cx + Math.cos(a) * rho, z = cz + Math.sin(a) * rho;
      pos.push(x, j === NR ? -T.lip - .02 : hill(x, z, rho) + rim(rho, R), z); uv.push((x - x0) / size, 1 - (z - z0) / size); } }
  for (let j = 0; j < NR; j++) for (let i = 0; i < NA; i++) { const a = j * NA + i, b = j * NA + (i + 1) % NA, c = a + NA, d = b + NA; idx.push(a, b, c, b, d, c); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  const top = new THREE.Mesh(g, null); top.receiveShadow = true; top.userData.worldGeo = true; grp.add(top);
  /* falaise / dessous */
  const gb = new GB(), NK = 10, depth = T.depth || 7.5, rk = T.rock.map(C), topC = C(T.rimCol || T.rock[0]);
  const ring = [];
  for (let k = 0; k <= NK; k++) { const t = k / NK; ring.push([]);
    for (let i = 0; i <= NA; i++) { const a = (i % NA) / NA * Math.PI * 2, R = S.rad(a), sh = 1 - .9 * Math.pow(t, 1.6), dn = (fbm(a * 3 + S.sd, t * 4, 3) - .5) * 1.3 * Math.sin(Math.PI * Math.min(1, t * 1.4));
      const rr2 = Math.max(.2, R * sh + dn), y = -T.lip - .02 - depth * Math.pow(t, 1.15) - (t > .8 ? (fbm(a * 5, 2) - .3) * 2 * (t - .8) * 5 : 0);
      const band = (Math.sin(y * 2.1 + fbm(a * 2, y * .5) * 3) * .5 + .5), c = t < .06 ? topC : rk[Math.floor(band * rk.length) % rk.length].clone().lerp(rk[(Math.floor(band * rk.length) + 1) % rk.length], band % 1);
      c.multiplyScalar(.75 + .35 * vnoise(a * 9, y * 1.7) - t * .25);
      ring[k].push(gb.vert(V(cx + Math.cos(a) * rr2, y, cz + Math.sin(a) * rr2), V(Math.cos(a), .2 - t, Math.sin(a)).normalize(), c, i / NA, t, 0)); } }
  for (let k = 0; k < NK; k++) for (let i = 0; i < NA; i++) { const a = ring[k][i], b = ring[k][i + 1], c = ring[k + 1][i], d = ring[k + 1][i + 1]; gb.tri(a, b, c); gb.tri(b, d, c); }
  const cliff = new THREE.Mesh(gb.build(), M().solid); cliff.castShadow = false; cliff.receiveShadow = false; cliff.userData.worldGeo = true; grp.add(cliff);
  return { top, x0, z0, size, cliffRings: ring, depth };
}
/* ---------- texture peinte du sol ---------- */
const LAWN = {};
function lawnTile(T) { const key = T.lawn.cols.join(); if (LAWN[key]) return LAWN[key]; const c = document.createElement('canvas'); c.width = c.height = 512; const x = c.getContext('2d'); srand(77);
  for (let i = 0; i < T.lawn.n / 4; i++) { const px = rr(-8, 520), py = rr(-8, 520), a = rr(-.7, .7) - 1.57, l = rr(4, 10); x.strokeStyle = pk(T.lawn.cols); x.globalAlpha = rr(.35, .8); x.lineWidth = rr(2, 4); x.beginPath(); x.moveTo(px, py); x.lineTo(px + Math.cos(a) * l, py + Math.sin(a) * l); x.stroke(); }
  return LAWN[key] = c; }
function paintGround(zn, TR, T, marks) {
  const N = T.texRes || 512, k = N / TR.size, X = x => (x - TR.x0) * k, Z = z => (z - TR.z0) * k;
  srand(zn.k * 31 + 7);
  const t = cvs(N, N, (x) => {
    x.fillStyle = T.ground[0]; x.fillRect(0, 0, N, N);
    for (let i = 0; i < 260; i++) { const px = rr(0, N), py = rr(0, N), r = rr(10, 46) * N / 512, c = pk(T.ground); const g = x.createRadialGradient(px, py, 0, px, py, r); g.addColorStop(0, c); g.addColorStop(1, 'rgba(0,0,0,0)'); x.globalAlpha = rr(.25, .6); x.fillStyle = g; x.fillRect(px - r, py - r, 2 * r, 2 * r); }
    x.globalAlpha = 1;
    if (T.lawn) { const tile = lawnTile(T), pat = x.createPattern(tile, 'repeat'); if (pat.setTransform) pat.setTransform(new DOMMatrix().translate(rr(0, 512), rr(0, 512)).rotate(rr(0, 360)).scale(N / 1024));
      x.globalAlpha = .9; x.fillStyle = pat; x.fillRect(0, 0, N, N); x.globalAlpha = 1;
      for (let i = 0; i < 40; i++) { const px = rr(0, N), py = rr(0, N), r = rr(8, 22) * N / 512; for (let j = 0; j < 14; j++) { x.fillStyle = pk(T.lawn.flowers || ['#ffffff']); x.globalAlpha = .9; x.beginPath(); x.arc(px + rr(-r, r), py + rr(-r, r), rr(1.2, 2.4) * N / 512, 0, 7); x.fill(); } } x.globalAlpha = 1; }
    if (T.paint) T.paint(x, X, Z, k, zn, marks);
    /* chemin */
    const P = marks.path; if (P && T.path) { const pw = (T.pathW || 2.2) * k;
      x.lineCap = 'round'; x.lineJoin = 'round';
      const stroke = (w, c, a) => { x.globalAlpha = a; x.strokeStyle = c; x.lineWidth = w; x.beginPath(); P.forEach((p, i) => i ? x.lineTo(X(p.x), Z(p.z)) : x.moveTo(X(p.x), Z(p.z))); x.stroke(); };
      stroke(pw * 1.25, T.path[2] || T.path[1], .35); stroke(pw, T.path[0], 1); x.globalAlpha = 1;
      if (T.pathDeco) T.pathDeco(x, X, Z, k, P, pw); }
    /* place sous les dalles */
    if (T.plaza && marks.slots && !marks.final) { const s = marks.slots, c0 = s[1]; T.plaza(x, X, Z, k, s, c0); }
    /* ombres de contact (occlusion) et flaques de lumière */
    marks.ao.forEach(([px, pz, r, a]) => { a *= (T.aoK || 1); const g = x.createRadialGradient(X(px), Z(pz), 0, X(px), Z(pz), r * k); g.addColorStop(0, `rgba(0,0,0,${a})`); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(X(px) - r * k, Z(pz) - r * k, 2 * r * k, 2 * r * k); });
    marks.lights.forEach(([px, pz, r, c, a]) => { const g = x.createRadialGradient(X(px), Z(pz), 0, X(px), Z(pz), r * k); g.addColorStop(0, c); g.addColorStop(1, 'rgba(0,0,0,0)'); x.globalAlpha = a || .7; x.globalCompositeOperation = 'lighter'; x.fillStyle = g; x.fillRect(X(px) - r * k, Z(pz) - r * k, 2 * r * k, 2 * r * k); x.globalCompositeOperation = 'source-over'; x.globalAlpha = 1; });
    /* bord assombri */
    const g = x.createRadialGradient(X(zn.x), Z(zn.z), (zn.r + 1) * k, X(zn.x), Z(zn.z), (zn.r + 4.5) * k); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, `rgba(0,0,0,${T.edgeDark === undefined ? .18 : T.edgeDark})`); x.fillStyle = g; x.fillRect(0, 0, N, N);
  });
  t.anisotropy = 8; return t;
}
const GROUND_MATS = [];
function groundMat(tex, T) {
  const m = new THREE.MeshStandardMaterial({ map: tex, roughness: T.rough || .95, metalness: 0 });
  m.onBeforeCompile = sh => { sh.uniforms.uDetail = { value: detailTex() }; sh.uniforms.uDS = { value: T.detail === undefined ? .35 : T.detail };
    sh.vertexShader = 'varying vec3 vWP;\n' + sh.vertexShader.replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\n vWP = (modelMatrix * vec4(transformed,1.)).xyz;');
    sh.fragmentShader = 'uniform sampler2D uDetail; uniform float uDS; varying vec3 vWP;\n' + sh.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n float dt = texture2D(uDetail, vWP.xz*.55).r*.6 + texture2D(uDetail, vWP.xz*.13).r*.4; diffuseColor.rgb *= mix(1., dt*1.25, uDS);'); };
  m.customProgramCacheKey = () => 'ground'; m.userData.own = true; m.userData.ownMap = true; return m;
}
/* ---------- herbe ---------- */
function buildGrass(zn, T, allowed, grp) {
  const G = T.grass; if (!G) return null;
  const Rm = zn.r + 3.9, n = Math.floor(Math.PI * Rm * Rm * G.dens * QUAL.grass), pos = [], nor = [], col = [], wnd = [];
  const cols = G.cols.map(C), up = [0, 1, 0];
  const push = (p, c, w) => { pos.push(p[0], p[1], p[2]); nor.push(up[0], up[1], up[2]); col.push(c.r, c.g, c.b); wnd.push(w); };
  srand(zn.k * 97 + 3);
  for (let i = 0; i < n; i++) {
    const a = rr(0, 6.28), rho = Math.sqrt(R()) * Rm, x = zn.x + Math.cos(a) * rho, z = zn.z + Math.sin(a) * rho;
    if (!zn.inside(x, z, .35)) continue; const dens = fbm(x * .3 + 9, z * .3, 2); if (dens < (G.patch || .3) + R() * .25) continue; if (!allowed(x, z)) continue;
    const y = zn.hAt(x, z) - .02, h = rr(G.h[0], G.h[1]) * (.6 + dens * .8), w = rr(.035, .06) * (G.w || 1), yaw = rr(0, 6.28), cs = Math.cos(yaw) * w, sn = Math.sin(yaw) * w;
    const bx = rr(-.15, .15) * h, bz = rr(-.15, .15) * h, base = pk(cols), hv = jit(base, .35), root = hv.clone().multiplyScalar(G.root || .45), mid = hv.clone(), tip = hv.clone().multiplyScalar(1.2);
    const p0 = [x - cs, y, z - sn], p1 = [x + cs, y, z + sn], p2 = [x - cs * .6 + bx * .4, y + h * .5, z - sn * .6 + bz * .4], p3 = [x + cs * .6 + bx * .4, y + h * .5, z + sn * .6 + bz * .4], p4 = [x + bx, y + h, z + bz];
    push(p0, root, 0); push(p1, root, 0); push(p2, mid, .35); push(p1, root, 0); push(p3, mid, .35); push(p2, mid, .35); push(p2, mid, .35); push(p3, mid, .35); push(p4, tip, 1);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('aWind', new THREE.Float32BufferAttribute(wnd, 1));
  g.computeBoundingSphere(); const me = new THREE.Mesh(g, M().grass); me.receiveShadow = true; me.userData.worldGeo = true; grp.add(me); return me;
}

/* ---------- objets (statiques, fusionnés) ---------- */
GB.prototype.lathe = function (x, y, z, prof, segs, col, wind, rot) {
  const g = new THREE.LatheGeometry(prof.map(p => new THREE.Vector2(p[0], p[1])), segs || 16); return this.geo(g, mtx(x, y, z, rot ? rot[0] : 0, rot ? rot[1] : 0, rot ? rot[2] : 0), col, wind || 0); };
const BOX = () => geoC('box', () => new THREE.BoxGeometry(1, 1, 1));
const CYL = (n) => geoC('cyl' + (n || 12), () => new THREE.CylinderGeometry(1, 1, 1, n || 12));
const CONE = (n) => geoC('cone' + (n || 12), () => new THREE.ConeGeometry(1, 1, n || 12));
const box = (gb, x, y, z, sx, sy, sz, col, ry = 0, rx = 0, rz = 0) => gb.geo(BOX(), mtx(x, y, z, rx, ry, rz, sx, sy, sz), col);
const cyl = (gb, x, y, z, r, h, col, n, r2, rx = 0, rz = 0) => gb.geo(CYL(n), mtx(x, y, z, rx, 0, rz, r, h, r2 === undefined ? r : r2), col);
const cone = (gb, x, y, z, r, h, col, n, ry = 0) => gb.geo(CONE(n), mtx(x, y, z, 0, ry, 0, r, h, r), col);
const shade = (c, f) => C(c).multiplyScalar(f);
const PROPS = {
  fence(b, x, z, a, len, o = {}) { const wood = C(o.col || '#c99a6b'), n = Math.max(2, Math.round(len / 1.1)), dx = Math.cos(a), dz = Math.sin(a);
    for (let i = 0; i <= n; i++) { const t = i / n - .5, px = x + dx * len * t, pz = z + dz * len * t; box(b.solid, px, .4, pz, .12, .8, .12, wood.clone().multiplyScalar(.85 + .2 * R()), -a); cone(b.solid, px, .86, pz, .085, .14, wood, 4, -a + .785); }
    [.3, .6].forEach(y => box(b.solid, x, y, z, len + .1, .09, .05, wood.clone().multiplyScalar(.95), -a)); },
  stoneLantern(b, x, z, s = 1, lit) { const st = C('#a8a49a'), d = shade('#a8a49a', .75);
    cyl(b.solid, x, .08 * s, z, .32 * s, .16 * s, d, 6); cyl(b.solid, x, .55 * s, z, .11 * s, .8 * s, st, 8); box(b.solid, x, 1, z, .42 * s, .1 * s, .42 * s, d);
    box(b.glow, x, 1.17 * s, z, .3 * s, .24 * s, .3 * s, C(lit || '#ffe3a0')); box(b.solid, x, 1.17 * s, z, .34 * s, .24 * s, .12 * s, st); box(b.solid, x, 1.17 * s, z, .12 * s, .24 * s, .34 * s, st);
    cone(b.solid, x, 1.45 * s, z, .52 * s, .32 * s, d, 6); sph(b.solid, x, 1.66 * s, z, .07 * s, st); },
  lampPost(b, x, z, o = {}) { const iron = C(o.iron || '#2d2a36'), h = o.h || 2.4, lc = C(o.light || '#ffe08a');
    cyl(b.solid, x, .12, z, .16, .24, iron, 8); cyl(b.solid, x, h / 2, z, .05, h, iron, 6); box(b.solid, x, h + .05, z, .3, .06, .3, iron);
    b.glow.geo(ICO(), mtx(x, h + .26, z, 0, 0, 0, .17, .22, .17), lc); cone(b.solid, x, h + .55, z, .26, .2, iron, 4, .785); },
  grave(b, x, z, a, kind, o = {}) { const st = C(o.col || '#8e8a9c'), dk = st.clone().multiplyScalar(.7), m = new THREE.Matrix4(); const put = (g, lx, ly, lz, sx, sy, sz, c, rz = 0) => b.solid.geo(g, mtx(0, 0, 0).compose(V(x + Math.cos(a) * lz + Math.sin(a) * lx, ly, z - Math.sin(a) * lz + Math.cos(a) * lx), new THREE.Quaternion().setFromEuler(new THREE.Euler(rr(-.12, .12), a, rz + rr(-.1, .1))), V(sx, sy, sz)), c);
    box(b.solid, x, .04, z, .9, .08, .5, dk, a);
    if (kind === 0) { put(BOX(), 0, .55, 0, .62, 1, .16, st); put(CYL(16), 0, 1.05, 0, .31, .16, .31, st); }
    else if (kind === 1) { put(BOX(), 0, .7, 0, .16, 1.4, .16, st); put(BOX(), 0, 1, 0, .7, .16, .16, st); }
    else if (kind === 2) { put(BOX(), 0, .45, 0, .7, .9, .2, st, .25); }
    else { put(BOX(), 0, .32, 0, .5, .64, .5, st); put(CONE(4), 0, .9, 0, .3, .55, .3, dk); }
    if (o.moss) sph(b.solid, x, .12, z, .2, C(o.moss), 0, .4); },
  ironFence(b, x, z, a, len, o = {}) { const ir = C('#1d1a24'), n = Math.max(3, Math.round(len / .28)), dx = Math.cos(a), dz = Math.sin(a);
    for (let i = 0; i <= n; i++) { const t = i / n - .5, px = x + dx * len * t, pz = z + dz * len * t, big = i % 6 === 0; cyl(b.solid, px, big ? .65 : .55, pz, big ? .06 : .03, big ? 1.3 : 1.1, ir, 5); cone(b.solid, px, big ? 1.38 : 1.17, pz, big ? .09 : .06, .18, ir, 4); }
    [.25, .95].forEach(y => box(b.solid, x, y, z, len, .05, .05, ir, -a)); },
  pumpkin(b, x, z, s = 1, o = {}) { const g = geoC('pump', () => { const g = new THREE.SphereGeometry(1, 20, 12); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const vx = p.getX(i), vy = p.getY(i), vz = p.getZ(i), a = Math.atan2(vz, vx), f = 1 - .09 * Math.pow(Math.abs(Math.cos(a * 4)), .5); p.setXYZ(i, vx * f, vy * .72 * (1 - .15 * vy * vy), vz * f); } g.computeVertexNormals(); return g; });
    const or = C(o.col || '#ff7a1f'), ry = rr(0, 6.28); b.solid.geo(g, mtx(x, .3 * s, z, 0, ry, 0, .42 * s), (lp) => or.clone().multiplyScalar(.75 + .3 * (lp.y + .5)));
    cyl(b.solid, x, .66 * s, z, .05 * s, .2 * s, C('#4a6b2a'), 6, .03 * s, .2, .1);
    if (o.lit) { const fx = x + Math.sin(ry) * .4 * s, fz = z + Math.cos(ry) * .4 * s;
      [[-.13, .38], [.13, .38]].forEach(([lx, ly]) => b.glow.geo(CONE(3), mtx(fx + Math.cos(ry) * lx * s, ly * s, fz - Math.sin(ry) * lx * s, Math.PI / 2, ry, Math.PI, .07 * s, .02 * s, .07 * s), C('#ffd24a')));
      b.glow.geo(BOX(), mtx(fx, .24 * s, fz, 0, ry, 0, .3 * s, .06 * s, .04 * s), C('#ffb02a')); } },
  column(b, x, z, h, o = {}) { const w = C(o.col || '#fffaf2'), gd = C(o.gold || '#ffd76a'); box(b.solid, x, .12, z, .9, .24, .9, w);
    b.solid.geo(geoC('flute', () => { const g = new THREE.CylinderGeometry(.3, .34, 1, 16, 1); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)), f = 1 - .07 * Math.abs(Math.sin(a * 8)); p.setX(i, p.getX(i) * f); p.setZ(i, p.getZ(i) * f); } g.computeVertexNormals(); return g; }), mtx(x, .24 + h / 2, z, 0, 0, 0, 1, h, 1), w);
    if (!o.broken) { cyl(b.shiny, x, h + .32, z, .42, .14, gd, 16); box(b.solid, x, h + .46, z, .95, .16, .95, w); } else { b.solid.geo(ICO0(), mtx(x + .6, .2, z + .3, 1, .5, 0, .35, .3, .35), w); } },
  amphora(b, x, z, s = 1, col) { b.solid.lathe(x, 0, z, [[0, 0], [.16, 0], [.2, .08], [.3, .3], [.32, .45], [.22, .66], [.11, .75], [.12, .85], [.16, .9], [0, .9]].map(p => [p[0] * s, p[1] * s]), 14, C(col || '#c8743a')); },
  bench(b, x, z, a, o = {}) { const wd = C(o.col || '#b07a4a'), ir = C('#3a3f4a'); const cx = Math.cos(a), cz = Math.sin(a);
    [-.75, .75].forEach(t => { box(b.solid, x + cx * t, .25, z + cz * t, .08, .5, .5, ir, -a); });
    for (let i = 0; i < 3; i++) box(b.solid, x - Math.sin(a) * (i * .15 - .15), .5, z + Math.cos(a) * (i * .15 - .15), 1.8, .06, .12, wd, -a);
    for (let i = 0; i < 2; i++) box(b.solid, x - Math.sin(a) * -.27, .72 + i * .16, z + Math.cos(a) * -.27, 1.8, .1, .04, wd, -a); },
  planter(b, x, z, o = {}) { box(b.solid, x, .28, z, 1.1, .56, 1.1, C(o.col || '#d8cfc4')); box(b.solid, x, .55, z, .95, .06, .95, C('#5a4030')); },
  crystal(b, x, z, s, col, glow) { for (let i = 0; i < 5; i++) { const a = rr(0, 6.28), t = i ? rr(.3, .6) : 0, h = (i ? rr(.5, .9) : 1.3) * s;
      (glow ? b.glow : b.shiny).geo(geoC('crys', () => new THREE.ConeGeometry(.2, 1, 6)), mtx(x + Math.cos(a) * t * s, h / 2, z + Math.sin(a) * t * s, Math.sin(a) * t, 0, -Math.cos(a) * t, s * rr(.7, 1.1), h, s * rr(.7, 1.1)), jit(C(col), .3)); } },
  dish(b, x, z, s = 1) { const w = C('#e8ebf5'); cyl(b.solid, x, .3 * s, z, .1 * s, .6 * s, C('#8d97a8'), 8); b.shiny.geo(geoC('dish', () => new THREE.SphereGeometry(1, 16, 8, 0, 6.29, 0, 1.1)), mtx(x, .9 * s, z, -.7, rr(0, 6.28), 0, .7 * s, .35 * s, .7 * s), w); },
  dome(b, x, z, s, o = {}) { const w = C(o.col || '#eef1f8'); b.solid.geo(geoC('domeH', () => new THREE.SphereGeometry(1, 20, 10, 0, 6.29, 0, 1.57)), mtx(x, 0, z, 0, 0, 0, s, s * .8, s), w);
    cyl(b.solid, x, .12, z, s * 1.04, .24, C('#9aa3b8'), 20);
    for (let i = 0; i < 5; i++) { const a = i / 5 * 6.28 + .3; b.glow.geo(BOX(), mtx(x + Math.cos(a) * s * .93, s * .35, z + Math.sin(a) * s * .93, 0, -a, 0, .08, .22 * s, .3 * s), C(o.win || '#9fe6ff')); }
    b.glow.geo(ICO(), mtx(x, s * .82, z, 0, 0, 0, .12), C('#ff5f7e')); },
  barrel(b, x, z, s = 1) { b.solid.lathe(x, 0, z, [[0, 0], [.28, 0], [.33, .3], [.28, .6], [0, .6]].map(p => [p[0] * s, p[1] * s]), 14, (lp) => (Math.abs(lp.y - .1 * s) < .03 * s || Math.abs(lp.y - .5 * s) < .03 * s ? C('#4a4a50') : C('#8a5a35'))); },
  torii(b, x, z, a, s = 1) { const red = C('#e2452c'), blk = C('#2a2226'), cx = Math.cos(a), cz = Math.sin(a);
    [-1, 1].forEach(t => { cyl(b.solid, x + cx * t * 1.2 * s, 1.2 * s, z + cz * t * 1.2 * s, .13 * s, 2.4 * s, red, 10); cyl(b.solid, x + cx * t * 1.2 * s, .1 * s, z + cz * t * 1.2 * s, .18 * s, .2 * s, blk, 10); });
    box(b.solid, x, 2 * s, z, 3 * s, .14 * s, .14 * s, red, -a); box(b.solid, x, 2.42 * s, z, 3.4 * s, .14 * s, .2 * s, red, -a); box(b.solid, x, 2.56 * s, z, 3.7 * s, .12 * s, .28 * s, blk, -a); },
  arcBridge(b, x, z, a, len) { const red = C('#e2452c'), wd = C('#b67745'), cx = Math.cos(a), cz = Math.sin(a), n = 10;
    for (let i = 0; i <= n; i++) { const t = i / n - .5, y = Math.cos(t * Math.PI) * .5 + .05, px = x + cx * len * t, pz = z + cz * len * t; box(b.solid, px, y, pz, .32, .08, 1.1, wd, -a, 0, -Math.sin(t * Math.PI) * .5 * cx);
      if (i % 2 === 0) [-1, 1].forEach(sd => cyl(b.solid, px - cz * sd * .55, y + .25, pz + cx * sd * .55, .035, .5, red, 6)); }
    [-1, 1].forEach(sd => { const pts = []; for (let i = 0; i <= n; i++) { const t = i / n - .5; pts.push(V(x + cx * len * t - cz * sd * .55, Math.cos(t * Math.PI) * .5 + .52, z + cz * len * t + cx * sd * .55)); } b.solid.tube(pts, pts.map(() => .04), 5, red, 0); }); },
  well(b, x, z) { const st = C('#9a958c'); b.solid.lathe(x, 0, z, [[.55, 0], [.62, .05], [.62, .6], [.5, .6], [.5, .1], [0, .1]], 16, (lp) => st.clone().multiplyScalar(.8 + .3 * vnoise(lp.x * 6 + lp.y * 9, lp.z * 6)));
    [-1, 1].forEach(t => box(b.solid, x + t * .5, 1, z, .08, 1.3, .08, C('#7a5236'))); b.solid.geo(CONE(4), mtx(x, 1.85, z, 0, .785, 0, .95, .55, .95), C('#b8452c')); }
};

/* ---------- modèles Blender (props) : fusion dans les lots ou clones animés ---------- */
const BAKE = {};
const asset = n => (window.GLB && window.GLB['p_' + n]) ? window.GLB['p_' + n].scene : null;
const clone = n => { const a = asset(n); if (!a) return null; const c = a.clone(true); c.traverse(o => { if (o.isMesh) { o.castShadow = !(o.material && o.material.transparent); o.receiveShadow = true; } }); return c; };
function baked(n) { if (BAKE[n]) return BAKE[n]; const sc = asset(n); if (!sc) return null; sc.updateMatrixWorld(true); const out = { solid: [], shiny: [], glow: [] };
  sc.traverse(o => { if (!o.isMesh) return; for (let p = o; p; p = p.parent) if (/^(flame|beacon)/.test(p.name)) return;
    const m = o.material, em = m.emissive ? m.emissive.r + m.emissive.g + m.emissive.b : 0, k = em > .15 ? 'glow' : (m.metalness > .35 ? 'shiny' : 'solid');
    out[k].push({ g: o.geometry, m: o.matrixWorld.clone(), c: k === 'glow' ? m.color.clone().lerp(m.emissive, .5).multiplyScalar(1.1) : m.color.clone() }); });
  return BAKE[n] = out; }
function stamp(b, n, x, y, z, ry = 0, s = 1) { const B = baked(n); if (!B) return false; const M0 = mtx(x, y, z, 0, ry, 0, s); ['solid', 'shiny', 'glow'].forEach(k => B[k].forEach(it => b[k].geo(it.g, M0.clone().multiply(it.m), it.c))); return true; }
const faceTo = (x, z, tx, tz) => Math.atan2(tx - x, tz - z);
let KANJI = null;
function kanjiMat() { if (KANJI) return KANJI; const t = cvs(128, 256, (x) => { x.fillStyle = '#6e695f'; x.fillRect(0, 0, 128, 256); x.fillStyle = '#2a2622'; x.font = 'bold 72px serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; ['夢', '花', '道'].forEach((k, i) => x.fillText(k, 64, 48 + i * 80)); });
  return KANJI = new THREE.MeshStandardMaterial({ map: t, roughness: .9 }); }

/* ---------- vie et mouvement (objets animés) ---------- */
const stdM = (c, o = {}) => own(new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: .7 }, o)));
function wingTex(c1, c2) { const k = 'wing' + c1 + c2; if (TEX[k]) return TEX[k]; TEX[k] = cvs(128, 128, (x) => { x.translate(64, 64);
  [[1, -1], [1, 1]].forEach(([sx, sy]) => { x.save(); x.scale(1, sy); x.beginPath(); x.moveTo(0, 0); x.bezierCurveTo(10, -60, 62, -62, 58, -16); x.bezierCurveTo(56, 0, 20, 2, 0, 0); x.fillStyle = c1; x.fill(); x.lineWidth = 4; x.strokeStyle = '#3a2a40'; x.stroke();
    x.fillStyle = c2; x.beginPath(); x.arc(36, -26, 9, 0, 7); x.fill(); x.restore(); }); }); return TEX[k]; }
const LIFE = {
  skeletons(L, list) { list.forEach(([x, z, mode], i) => { const g = clone('skeleton'); if (!g) return; const n = k => g.getObjectByName(k), body = n('body'), head = n('head'), jaw = n('jaw'), aL = n('armL'), aR = n('armR'), fL = n('foreL'), fR = n('foreR'), lL = n('legL'), lR = n('legR'), sL = n('shinL'), sR = n('shinR');
      g.scale.setScalar(.95); g.position.set(x, 0, z); L.group.add(g); const ph = rr(0, 6); let px = x, pz = z, ang = rr(0, 6.28), tx = x, tz = z;
      L.anims.push((dt, T) => { const t = T + ph;
        if (mode === 'wave') { const P = U.uPlayer.value; g.rotation.y = Math.atan2(P.x - g.position.x, P.z - g.position.z);
          aR.rotation.set(0, 0, 0); aR.rotation.y = 0; aR.rotation.x = 0; aR.rotation.z = -2.5; fR.rotation.z = -.4 + Math.sin(t * 6) * .55; aL.rotation.z = .15; head.rotation.z = Math.sin(t * 3) * .12; jaw.rotation.x = Math.max(0, Math.sin(t * 5)) * .25; body.position.y = Math.abs(Math.sin(t * 3)) * .04; }
        else { const d = Math.hypot(tx - px, tz - pz); if (d < .3) { const a = rr(0, 6.28), r = rr(.5, 2.2); tx = x + Math.cos(a) * r; tz = z + Math.sin(a) * r; }
          const want = Math.atan2(tx - px, tz - pz); ang += Math.atan2(Math.sin(want - ang), Math.cos(want - ang)) * Math.min(1, dt * 1.5); const sp = .35 * dt; px += Math.sin(ang) * sp; pz += Math.cos(ang) * sp; g.position.x = px; g.position.z = pz; g.rotation.y = ang;
          [aL, aR].forEach((a, k) => { a.rotation.x = -1.45 + Math.sin(t * 1.3 + k) * .08; a.rotation.z = 0; }); fL.rotation.x = fR.rotation.x = -.1; const w = Math.sin(t * 2.6); lL.rotation.x = w * .35; lR.rotation.x = -w * .35; sL.rotation.x = Math.max(0, -w) * .4; sR.rotation.x = Math.max(0, w) * .4; body.position.y = Math.abs(Math.cos(t * 2.6)) * .04; head.rotation.x = .15 + Math.sin(t * 1.3) * .05; jaw.rotation.x = .15; } }); }); },
  ufo(L, x, y, z) { const g = clone('ufo'); if (!g) return; g.scale.setScalar(.8); L.group.add(g); const ph = rr(0, 6); L.anims.push((dt, T) => { g.position.set(x + Math.sin(T * .4 + ph) * 2, y + Math.sin(T * 1.3 + ph) * .35, z + Math.cos(T * .3 + ph) * 1.5); g.rotation.y = T * .8; g.rotation.z = Math.sin(T * .9 + ph) * .08; }); },
  butterflies(L, n, pal) { const geo = geoC('bwing', () => { const g = new THREE.PlaneGeometry(.32, .32); g.translate(.16, 0, 0); return g; });
    for (let i = 0; i < n; i++) { const c = pk(pal), m = own(new THREE.MeshBasicMaterial({ map: wingTex(c[0], c[1]), transparent: true, alphaTest: .4, side: THREE.DoubleSide })), g = new THREE.Group();
      const wl = new THREE.Mesh(geo, m), wr = new THREE.Mesh(geo, m); wr.scale.x = -1; g.add(wl, wr); L.group.add(g); const ph = rr(0, 6), sp = rr(.5, .9), rad = rr(2.5, 6), hy = rr(.6, 1.6), ox = rr(-2, 2), oz = rr(-3, 2);
      L.anims.push((dt, T) => { const P = U.uPlayer.value, a = T * sp * .4 + ph, x = P.x + ox + Math.cos(a) * rad, z = P.z + oz + Math.sin(a * 1.3) * rad * .7;
        g.position.set(x, P.y + hy + Math.sin(T * 3 + ph) * .3, z); g.rotation.set(0, -a * 1.1, 0); const f = Math.sin(T * 16 + ph) * 1.1; wl.rotation.set(-1.2, f, 0); wr.rotation.set(-1.2, -f, 0); }); } },
  birds(L, n, col, h) { const m = stdM(col || '#3a3440', { side: THREE.DoubleSide }), wg = geoC('birdw', () => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, .18, 0, 0, -.12, .7, 0, -.05], 3)); g.computeVertexNormals(); return g; });
    for (let i = 0; i < n; i++) { const g = new THREE.Group(); g.scale.setScalar(.55); const b = new THREE.Mesh(geoC('birdb', () => new THREE.SphereGeometry(.12, 8, 6)), m); b.scale.set(.8, .7, 2); g.add(b);
      const wl = new THREE.Mesh(wg, m), wr = new THREE.Mesh(wg, m); wr.scale.x = -1; g.add(wl, wr); L.group.add(g); const ph = i * .5, r = 9 + i * .7, sp = .22 + i * .01, y = (h || 8) + i * .25;
      L.anims.push((dt, T) => { const P = U.uPlayer.value, a = T * sp + ph; g.position.set(P.x + Math.cos(a) * r, P.y + y + Math.sin(T * .7 + i) * .6, P.z - 4 + Math.sin(a) * r * .6); g.rotation.y = -a; const f = Math.sin(T * 9 + i) * .7; wl.rotation.z = f; wr.rotation.z = -f; }); } },
  koi(L, cx, cz, r, n, y) { const cols = [['#ff7a2a', '#ffffff'], ['#ffffff', '#e83a2a'], ['#ffb02a', '#ffffff'], ['#f4f4f4', '#202020']];
    for (let i = 0; i < n; i++) { const [a, bcol] = pk(cols), g = new THREE.Group(), m = stdM(a, { roughness: .4 }), m2 = stdM(bcol, { roughness: .4 });
      const body = new THREE.Mesh(geoC('koib', () => new THREE.SphereGeometry(.12, 10, 8)), m); body.scale.set(1, .55, 2.6); g.add(body);
      const spot = new THREE.Mesh(geoC('koib', () => new THREE.SphereGeometry(.12, 10, 8)), m2); spot.scale.set(.7, .5, 1.1); spot.position.set(0, .03, .08); g.add(spot);
      const tail = new THREE.Mesh(geoC('koit', () => { const g = new THREE.PlaneGeometry(.22, .22); g.rotateX(-Math.PI / 2); g.translate(0, 0, -.1); return g; }), own(new THREE.MeshStandardMaterial({ color: a, side: THREE.DoubleSide, transparent: true, opacity: .85 }))); tail.position.z = -.3; g.add(tail);
      L.group.add(g); const ph = rr(0, 6), sp = rr(.35, .6) * (R() < .5 ? 1 : -1), rad = r * rr(.35, .75);
      L.anims.push((dt, T) => { const t = T * sp + ph; g.position.set(cx + Math.cos(t) * rad, y, cz + Math.sin(t) * rad * .8); g.rotation.y = -t + (sp > 0 ? 0 : Math.PI); tail.rotation.y = Math.sin(T * 6 + ph) * .5; }); } },
  windmill(L, b, x, y, z, a) { const w = C('#f4ead8'), rf = C('#c0563e'); b.solid.lathe(x, y, z, [[0, 0], [1, 0], [.95, .1], [.7, 3.2], [0, 3.2]], 8, (lp) => w.clone().multiplyScalar(.85 + .15 * vnoise(lp.x * 3, lp.y * 3)));
    cone(b.solid, x, y + 3.6, z, .85, .9, rf, 8); box(b.glow, x + Math.cos(a) * .82, y + 1.9, z + Math.sin(a) * .82, .1, .4, .3, C('#ffe9a0'), -a); box(b.solid, x + Math.cos(a) * .95, y + .55, z + Math.sin(a) * .95, .08, .8, .5, C('#7a5236'), -a);
    const hub = new THREE.Group(); hub.position.set(x + Math.cos(a) * .9, y + 3.2, z + Math.sin(a) * .9); hub.rotation.y = -a + Math.PI / 2; L.group.add(hub);
    const bl = new THREE.Group(); hub.add(bl); const mm = stdM('#fff6e6'), fr = stdM('#8a5a35');
    for (let i = 0; i < 4; i++) { const arm = new THREE.Group(); arm.rotation.z = i * Math.PI / 2; bl.add(arm); const sp = new THREE.Mesh(BOX(), fr); sp.scale.set(.08, 2.3, .06); sp.position.y = 1.15; arm.add(sp); const sail = new THREE.Mesh(BOX(), mm); sail.scale.set(.5, 1.7, .02); sail.position.set(.3, 1.35, 0); sail.castShadow = true; arm.add(sail); }
    L.anims.push((dt) => { bl.rotation.z -= dt * .9; }); },
  ghosts(L, cx, cz, n) { for (let i = 0; i < n; i++) { const g = new THREE.Group(), m = own(new THREE.MeshStandardMaterial({ color: '#e8f6ff', emissive: '#9fffd8', emissiveIntensity: .25, transparent: true, opacity: .82, roughness: .4 }));
      const p = []; for (let k = 0; k <= 10; k++) { const t = k / 10; p.push(new THREE.Vector2(Math.sin(Math.min(1, t * 1.6) * Math.PI / 2) * .42 * (1 + .25 * t * t), 1 - t)); }
      const body = new THREE.Mesh(geoC('ghost', () => { const g = new THREE.LatheGeometry(p, 18); const ps = g.attributes.position; for (let k = 0; k < ps.count; k++) if (ps.getY(k) < .05) ps.setY(k, ps.getY(k) + Math.sin(Math.atan2(ps.getZ(k), ps.getX(k)) * 6) * .06); g.computeVertexNormals(); return g; }), m); g.add(body);
      const em = stdM('#1a1420'); [-1, 1].forEach(s => { const e = new THREE.Mesh(geoC('gEye', () => new THREE.SphereGeometry(.06, 8, 6)), em); e.position.set(s * .13, .72, .36); e.scale.set(1, 1.4, .6); g.add(e); });
      const mo = new THREE.Mesh(geoC('gEye', () => new THREE.SphereGeometry(.06, 8, 6)), em); mo.position.set(0, .55, .39); mo.scale.set(1.1, 1.3, .5); g.add(mo);
      L.group.add(g); const ph = rr(0, 6), rad = rr(1.5, 3.5), sp = rr(.25, .45);
      L.anims.push((dt, T) => { const a = T * sp + ph; g.position.set(cx + Math.cos(a) * rad, 1.1 + Math.sin(T * 1.6 + ph) * .3, cz + Math.sin(a) * rad); g.rotation.y = -a + Math.PI; body.scale.set(1 + Math.sin(T * 3 + ph) * .04, 1 - Math.sin(T * 3 + ph) * .04, 1); }); } },
  wisps(L, pts, col) { pts.forEach(([x, z], i) => { const s = new THREE.Sprite(own(new THREE.SpriteMaterial({ map: glowTexW(), color: col, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }))); s.scale.setScalar(.9); L.group.add(s);
      const ph = rr(0, 6); L.anims.push((dt, T) => { s.position.set(x + Math.sin(T * .7 + ph) * .6, .9 + Math.sin(T * 1.9 + ph) * .35, z + Math.cos(T * .6 + ph) * .6); s.material.opacity = .65 + Math.sin(T * 5 + ph) * .25; }); }); },
  balloons(L, len) { const cols = [['#ff7eb6', '#fff1f6'], ['#7cc8ff', '#ffffff'], ['#ffd23f', '#ff8a3d'], ['#b48cff', '#ffe9a0']];
    for (let i = 0; i < 4; i++) { const [c1, c2] = cols[i], g = new THREE.Group(); const tex = cvs(64, 64, (x) => { for (let k = 0; k < 8; k++) { x.fillStyle = k % 2 ? c1 : c2; x.fillRect(k * 8, 0, 8, 64); } });
      const prof = []; for (let k = 0; k <= 14; k++) { const t = k / 14; prof.push(new THREE.Vector2(Math.sin(t * Math.PI) * (t < .5 ? 1 : 1 - (t - .5) * .9) * 1.1 + .05, t * 2.4)); }
      const env = new THREE.Mesh(new THREE.LatheGeometry(prof.reverse().map(v => new THREE.Vector2(v.x, 2.4 - v.y)), 16), own(new THREE.MeshStandardMaterial({ map: tex, roughness: .6 }))); env.geometry.userData.own = true; env.position.y = 1.1; g.add(env);
      const bk = new THREE.Mesh(BOX(), stdM('#8a5a35')); bk.scale.set(.5, .35, .5); g.add(bk); L.group.add(g);
      const side = i % 2 ? 1 : -1, x0 = side * rr(10, 15), z0 = -rr(0, len), ph = rr(0, 6);
      L.anims.push((dt, T) => { g.position.set(x0 + Math.sin(T * .1 + ph) * 2, 3 + Math.sin(T * .3 + ph) * 1.5, z0 + Math.cos(T * .08 + ph) * 3); g.rotation.y = T * .1 + ph; }); } },
  ferris(L, x, y, z, a) { const fr = clone('ferris'), cabA = asset('ferris_cab'); if (fr && cabA) { fr.position.set(x, y, z); fr.rotation.y = -a; fr.scale.setScalar(.85); L.group.add(fr); const wh = fr.getObjectByName('wheel'), cabs = [], cc = ['#ff7eb6', '#7cc8ff', '#ffd23f', '#7fdc9f', '#b48cff', '#ff8a3d', '#ff7eb6', '#7cc8ff'];
      for (let i = 0; i < 8; i++) { const cb = clone('ferris_cab'); cb.traverse(o => { if (o.isMesh && o.name === 'cab') o.material = stdM(cc[i]); }); fr.add(cb); cabs.push([cb, i / 8 * 6.28]); }
      L.anims.push((dt, T) => { const q = T * .22; if (wh) wh.rotation.z = q; cabs.forEach(([c, an]) => c.position.set(Math.cos(an + q) * 2.6, 3.3 + Math.sin(an + q) * 2.6, 0)); }); return; }
    const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = -a; L.group.add(g); const st = stdM('#e8ebf5', { metalness: .3, roughness: .4 });
    [-1, 1].forEach(s => { [-1, 1].forEach(t => { const leg = new THREE.Mesh(CYL(6), st); leg.scale.set(.07, 3.3, .07); leg.position.set(t * .9, 1.5, s * .5); leg.rotation.z = -t * .27; g.add(leg); }); });
    const wh = new THREE.Group(); wh.position.y = 3; g.add(wh); const ring = new THREE.Mesh(geoC('fring', () => new THREE.TorusGeometry(2.1, .05, 6, 40)), st); wh.add(ring);
    const cabs = []; const cc = ['#ff7eb6', '#7cc8ff', '#ffd23f', '#7fdc9f', '#b48cff', '#ff8a3d'];
    for (let i = 0; i < 8; i++) { const an = i / 8 * 6.28, sp = new THREE.Mesh(CYL(4), st); sp.scale.set(.03, 2.1, .03); sp.position.set(Math.cos(an) * 1.05, Math.sin(an) * 1.05, 0); sp.rotation.z = an - Math.PI / 2; wh.add(sp);
      const cab = new THREE.Mesh(geoC('fcab', () => new THREE.CylinderGeometry(.22, .26, .36, 10)), stdM(cc[i % 6])); cab.castShadow = true; g.add(cab); cabs.push([cab, an]); }
    L.anims.push((dt, T) => { wh.rotation.z = T * .25; cabs.forEach(([c, an]) => { const q = an + T * .25; c.position.set(Math.cos(q) * 2.1, 3 + Math.sin(q) * 2.1 - .25, 0); }); }); },
  dishSpin(L, x, y, z) { const g = new THREE.Group(); g.position.set(x, y, z); L.group.add(g); const w = stdM('#e8ebf5', { metalness: .3, roughness: .35 });
    const post = new THREE.Mesh(CYL(8), stdM('#8d97a8')); post.scale.set(.12, 1.1, .12); post.position.y = .55; g.add(post);
    const head = new THREE.Group(); head.position.y = 1.2; g.add(head); const d = new THREE.Mesh(geoC('dishH', () => new THREE.SphereGeometry(.9, 16, 8, 0, 6.29, 0, 1.1)), w); d.rotation.x = -1.1; d.castShadow = true; head.add(d);
    const ant = new THREE.Mesh(CYL(4), w); ant.scale.set(.03, .7, .03); ant.rotation.x = .45; ant.position.set(0, .3, .25); head.add(ant);
    L.anims.push((dt, T) => { head.rotation.y = T * .35; }); },
  rover(L, x, z, a, len) { const gg = clone('rover'); if (gg) { L.group.add(gg); gg.scale.setScalar(.9); const W = []; for (let k = 0; k < 6; k++) { const w = gg.getObjectByName('wheel' + k); if (w) W.push(w); } const cx = Math.cos(a), cz = Math.sin(a);
      L.anims.push((dt, T) => { const u = Math.sin(T * .25), p = u * len / 2; gg.position.set(x + cx * p, 0, z + cz * p); gg.rotation.y = Math.atan2(cx, cz) + (Math.cos(T * .25) > 0 ? 0 : Math.PI); W.forEach(w => w.rotation.x = -T * 2.5); }); return; }
    const g = new THREE.Group(); L.group.add(g); const w = stdM('#f2f2f6'), dk = stdM('#3a3f4a'), gold = stdM('#ffd76a', { metalness: .6, roughness: .3 });
    const body = new THREE.Mesh(BOX(), w); body.scale.set(.9, .35, 1.3); body.position.y = .45; body.castShadow = true; g.add(body); const pan = new THREE.Mesh(BOX(), stdM('#3b6fd8', { metalness: .4, roughness: .3 })); pan.scale.set(1.3, .04, .8); pan.position.y = .68; g.add(pan);
    const cam = new THREE.Mesh(BOX(), gold); cam.scale.set(.2, .2, .2); cam.position.set(0, 1.05, .5); g.add(cam); const mast = new THREE.Mesh(CYL(5), dk); mast.scale.set(.04, .4, .04); mast.position.set(0, .82, .5); g.add(mast);
    const wheels = []; [-1, 1].forEach(s => [-.45, 0, .45].forEach(t => { const wl = new THREE.Mesh(geoC('rwheel', () => new THREE.CylinderGeometry(.16, .16, .12, 10)), dk); wl.rotation.z = Math.PI / 2; wl.position.set(s * .5, .16, t); g.add(wl); wheels.push(wl); }));
    const cx = Math.cos(a), cz = Math.sin(a);
    L.anims.push((dt, T) => { const u = Math.sin(T * .25), p = u * len / 2; g.position.set(x + cx * p, 0, z + cz * p); g.rotation.y = Math.atan2(cx, cz) + (Math.cos(T * .25) > 0 ? 0 : Math.PI); wheels.forEach(w => w.rotation.x = T * 3); }); },
  koinobori(L, x, z) { const g = new THREE.Group(); g.position.set(x, 0, z); L.group.add(g); const pole = new THREE.Mesh(CYL(6), stdM('#c9a46b')); pole.scale.set(.06, 4.2, .06); pole.position.y = 2.1; pole.castShadow = true; g.add(pole);
    const cols = ['#2a2a3a', '#e8342e', '#2f6fd8'];
    cols.forEach((c, i) => { const tex = cvs(128, 32, (x) => { x.fillStyle = c; x.fillRect(0, 0, 128, 32); x.fillStyle = 'rgba(255,255,255,.35)'; for (let k = 0; k < 10; k++) { x.beginPath(); x.arc(28 + k * 10, k % 2 ? 10 : 22, 7, 0, 3.14); x.fill(); } x.fillStyle = '#fff'; x.beginPath(); x.arc(12, 14, 6, 0, 7); x.fill(); x.fillStyle = '#111'; x.beginPath(); x.arc(12, 14, 3, 0, 7); x.fill(); });
      const geo = new THREE.CylinderGeometry(.22 - i * .03, .12, 1.6 - i * .25, 10, 6, true); geo.rotateZ(Math.PI / 2); geo.translate((1.6 - i * .25) / 2, 0, 0); geo.userData.own = true;
      const m = new THREE.Mesh(geo, own(new THREE.MeshStandardMaterial({ map: tex, side: THREE.DoubleSide, roughness: .7 }))); m.position.y = 3.9 - i * .7; m.castShadow = true; g.add(m);
      const ph = i * .8; L.anims.push((dt, T) => { m.rotation.y = Math.sin(T * .7 + ph) * .5 + .3; m.rotation.z = Math.sin(T * 2.3 + ph) * .12 - .1; m.scale.y = 1 + Math.sin(T * 5 + ph) * .08; }); }); },
  fountain(L, b, x, z, s = 1, stone) { const st = C(stone || '#f2efe8'); b.solid.lathe(x, 0, z, [[0, 0], [1.6, 0], [1.7, .1], [1.7, .45], [1.5, .45], [1.45, .15], [0, .15]].map(p => [p[0] * s, p[1] * s]), 28, st);
    cyl(b.solid, x, .9 * s, z, .18 * s, 1.6 * s, st, 12); b.solid.lathe(x, 1.5 * s, z, [[0, 0], [.75, .05], [.8, .25], [.7, .25], [0, .12]].map(p => [p[0] * s, p[1] * s]), 20, st);
    const w = new THREE.Mesh(geoC('fpool', () => new THREE.CircleGeometry(1.48, 36)), waterMat({ deep: '#5fb8e8', shallow: '#a8ecff' })); w.rotation.x = -Math.PI / 2; w.position.set(x, .38 * s, z); w.scale.setScalar(s); w.userData.worldGeo = true; L.group.add(w);
    const jet = new THREE.Mesh(geoC('fjet', () => new THREE.CylinderGeometry(.04, .25, 1, 10, 4, true)), waterMat({ fall: true, shallow: '#bfeeff', foam: '#ffffff', alpha: .7 })); jet.position.set(x, 2 * s, z); jet.scale.set(s, .9 * s, s); jet.userData.worldGeo = true; L.group.add(jet);
    const sp = []; for (let i = 0; i < 8; i++) { const sv = new THREE.Sprite(own(new THREE.SpriteMaterial({ map: glowTexW(), color: '#e8fbff', transparent: true, opacity: .6, depthWrite: false }))); sv.scale.setScalar(.25 * s); L.group.add(sv); sp.push([sv, i / 8 * 6.28]); }
    L.anims.push((dt, T) => sp.forEach(([sv, a]) => { const t = (T * .8 + a / 6.28) % 1; sv.position.set(x + Math.cos(a) * t * .8 * s, (2.4 - t * t * 2.2) * s + .2, z + Math.sin(a) * t * .8 * s); })); }
};
/* nuages flottants doux : tous fusionnés en un seul nuage de points par île */
const CLOUDU = { uScale: { value: 900 } };
function cloudBank(L, x, y, z, s, col, n, dark, alpha) { const B = L.wClouds || (L.wClouds = { p: [], c: [], s: [], a: [] }), c = C(col || '#ffffff').multiplyScalar(dark ? .75 : 1);
  for (let i = 0; i < (n || 5); i++) { B.p.push(x + rr(-1.4, 1.4) * s, y + (L.wY || 0) + rr(-.25, .35) * s, z + rr(-.8, .8) * s); const sh = .9 + .1 * R(); B.c.push(c.r * sh, c.g * sh, c.b * sh); B.s.push(rr(2.4, 3.3) * s); B.a.push(alpha === undefined ? 1 : alpha); } }
function cloudFlush(L) { const B = L.wClouds; if (!B || !B.s.length) return; L.wClouds = null;
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(B.p, 3)); g.setAttribute('aCol', new THREE.Float32BufferAttribute(B.c, 3)); g.setAttribute('aSize', new THREE.Float32BufferAttribute(B.s, 1)); g.setAttribute('aAlpha', new THREE.Float32BufferAttribute(B.a, 1)); g.computeBoundingSphere();
  const u = THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { map: { value: cloudTex() } }]); u.uScale = CLOUDU.uScale;
  const m = own(new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, fog: true,
    vertexShader: `attribute vec3 aCol; attribute float aSize; attribute float aAlpha; uniform float uScale; varying vec3 vC; varying float vA;\n#include <fog_pars_vertex>\nvoid main(){ vC = aCol; vA = aAlpha; vec4 mvPosition = modelViewMatrix * vec4(position,1.); gl_PointSize = aSize * uScale / max(1., -mvPosition.z); gl_Position = projectionMatrix * mvPosition;\n#include <fog_vertex>\n}`,
    fragmentShader: `uniform sampler2D map; varying vec3 vC; varying float vA;\n#include <fog_pars_fragment>\nvoid main(){ vec4 t = texture2D(map, vec2(gl_PointCoord.x, 1. - gl_PointCoord.y)); float a = t.a * vA; if (a < .02) discard; gl_FragColor = vec4(vC * t.rgb, a);\n#include <fog_fragment>\n}` }));
  const pts = new THREE.Points(g, m); pts.userData.worldGeo = true; pts.frustumCulled = false; pts.renderOrder = 1; L.group.add(pts); }

/* ---------- assemblage d'une île ---------- */
function distSeg(px, pz, a, b) { const vx = b.x - a.x, vz = b.z - a.z, l2 = vx * vx + vz * vz || 1, t = cl(((px - a.x) * vx + (pz - a.z) * vz) / l2, 0, 1); return Math.hypot(px - a.x - vx * t, pz - a.z - vz * t); }
function distPath(P, x, z) { let d = 1e9; for (let i = 0; i + 1 < P.length; i++) d = Math.min(d, distSeg(x, z, P[i], P[i + 1])); return d; }
function makePath(zn, NG) {
  const d = zn.dOut, din = zn.dIn, c = { x: zn.x, z: zn.z };
  const start = zn.k === 0 ? { x: zn.x - d.x * 5.2, z: zn.z - d.z * 5.2 } : { x: zn.x - din.x * (zn.r + .4), z: zn.z - din.z * (zn.r + .4) };
  const end = zn.k === NG ? { x: zn.x + d.x * 1.5, z: zn.z + d.z * 1.5 } : { x: zn.x + d.x * (zn.r + .4), z: zn.z + d.z * (zn.r + .4) };
  const P = [start]; const mid = (a, b, w) => { const m = { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 }, px = -(b.z - a.z), pz = b.x - a.x, l = Math.hypot(px, pz) || 1; return { x: m.x + px / l * w, z: m.z + pz / l * w }; };
  const cc = { x: c.x + d.x * .7, z: c.z + d.z * .7 };
  if (zn.k === NG) { P.push(mid(start, end, rr(-.5, .5))); P.push(end); return P; }
  P.push(mid(start, cc, rr(-.8, .8))); P.push(cc); P.push(mid(cc, end, rr(-.6, .6))); P.push(end); return P;
}
function zoneCtx(L, zn, NG, T, grp) {
  const S = zn.S, path = makePath(zn, NG), items = [], marks = { ao: [], lights: [], path, slots: zn.slots, final: zn.k === NG };
  const busy = (zn.busy || []).slice(); zn.flats = [];
  const pathClear = (T.pathW || 2.2) / 2 + .25;
  const free = (x, z, r, o = {}) => { if (!zn.inside(x, z, r * .6 + .3)) return false; if (!o.onPath && distPath(path, x, z) < pathClear + r * .6) return false;
    if (busy.some(b => Math.hypot(b.x - x, b.z - z) < b.r + r * .7)) return false; if (zn.slots.some(s => Math.hypot(s.x - x, s.z - z) < 1.6 + r * .6)) return false;
    return items.every(it => Math.hypot(it.x - x, it.z - z) > (it.r + r) * (o.tight || .75)); };
  const pick = (mode, r, o = {}) => {
    for (let t = 0; t < 60; t++) { let a, rho;
      if (mode === 'lobe') { a = rr(0, 6.28); const e = S.ext(a); if (e < (o.minExt || 1.1)) continue; rho = rr(zn.r - .3, S.rad(a) - r * .5 - .5); }
      else if (mode === 'ring') { a = rr(0, 6.28); rho = rr(zn.r - 2.2, zn.r - .6); }
      else if (mode === 'edge') { a = rr(0, 6.28); const R = S.rad(a); rho = R - rr(.5, 1.1) - r * .3; }
      else { a = rr(0, 6.28); rho = Math.sqrt(R()) * zn.r * .95; }
      const x = zn.x + Math.cos(a) * rho, z = zn.z + Math.sin(a) * rho; if (free(x, z, r, o)) return { x, z, a, rho }; }
    return null; };
  const ctx = { L, zn, S, T, grp, path, items, marks, busy, NG, last: zn.k === NG,
    reserve(x, z, r, o = {}) { items.push({ x, z, r, noGrass: o.noGrass, grassR: o.grassR }); },
    flat(x, z, r) { zn.flats.push({ x, z, r }); },
    pick, free,
    y(x, z) { return zn.hAt ? Math.max(0, zn.hAt(x, z)) : 0; },
    ao(x, z, r, a) { marks.ao.push([x, z, r, a === undefined ? .3 : a]); },
    light(x, z, r, c, a) { marks.lights.push([x, z, r, c, a]); },
    /* place n éléments ; fn(b, x, z, s, p) ; r : encombrement */
    many(n, mode, r, fn, o = {}) { let k = 0; for (let i = 0; i < n; i++) { const p = pick(mode, r, o); if (!p) continue; const s = o.s ? rr(o.s[0], o.s[1]) : 1; ctx.b.atY(o.noY ? 0 : ctx.y(p.x, p.z) - .04, () => fn(ctx.b, p.x, p.z, s, p)); ctx.reserve(p.x, p.z, r * s, o); if (o.ao !== false) ctx.ao(p.x, p.z, r * s * (o.aoR || 1.1), o.aoA === undefined ? .3 : o.aoA); k++; } return k; },
    trees(n, list, mode, o = {}) { const tot = list.reduce((a, t) => a + (t.w || 1), 0); return ctx.many(n, mode || 'lobe', o.r || 1.6, (b, x, z, s) => { let w = R() * tot, t = list[0]; for (const it of list) { w -= it.w || 1; if (w <= 0) { t = it; break; } }
        const sc = rr(t.s[0], t.s[1]); srand(Math.floor(x * 31 + z * 17)); (TREES[t.t])(b, x, z, sc, Object.assign({}, t.o)); }, Object.assign({ aoR: 1.4, aoA: .38 }, o)); },
    grassOK(x, z) { if (distPath(path, x, z) < (T.pathW || 2.2) / 2 - .1) return false; if (zn.slots.some(s => Math.hypot(s.x - x, s.z - z) < 1.3)) return false;
      if (ctx.last && L.portal && Math.hypot(L.portal.x - x, L.portal.z - z) < 2.2) return false;
      return items.every(it => !it.noGrass || Math.hypot(it.x - x, it.z - z) > (it.grassR || it.r)); }
  };
  return ctx;
}
/* étang (+ cascade en option) */
function pond(ctx, x, z, r, o = {}) { const { L, zn } = ctx;
  const w = new THREE.Mesh(geoC('pondc', () => new THREE.CircleGeometry(1, 40)), waterMat(o)); w.rotation.x = -Math.PI / 2; w.position.set(x, .05, z); w.scale.setScalar(r); w.renderOrder = 2; ctx.grp.add(w);
  ctx.reserve(x, z, r + .2, { noGrass: true, grassR: r + .05 });
  ctx.marks.ao.push([x, z, r * 1.25, .25]);
  return w; }
function waterfall(ctx, a, o = {}) { const { zn, S, T } = ctx, R = S.rad(a), dep = (T.depth || 7.5) * .85, N = 14, pos = [], uv = [], idx = [], ca = Math.cos(a), sa = Math.sin(a), px = -sa, pz = ca, W = o.w || 1.2;
  for (let i = 0; i <= N; i++) { const t = i / N, rad = R + .15 + t * 1.2 - (t > .2 ? 0 : 0), y = -T.lip - t * dep + .02;
    [-1, 1].forEach((s, j) => { pos.push(zn.x + ca * rad + px * s * W / 2 * (1 + t * .4), y, zn.z + sa * rad + pz * s * W / 2 * (1 + t * .4)); uv.push(j, 1 - t); }); }
  for (let i = 0; i < N; i++) { const q = i * 2; idx.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeBoundingSphere();
  const m = new THREE.Mesh(g, waterMat({ fall: true, shallow: o.col || '#8fe0f0', foam: '#ffffff', alpha: .85 })); m.userData.worldGeo = true; m.renderOrder = 2; ctx.grp.add(m);
  const by = -T.lip - dep; cloudBank(ctx.L, zn.x + ca * (R + 1.4), by - .2, zn.z + sa * (R + 1.4), .55, '#ffffff', 4); }
function stream(ctx, x0, z0, x1, z1, w, o = {}) { const dx = x1 - x0, dz = z1 - z0, L2 = Math.hypot(dx, dz), g = geoC('strm', () => { const g = new THREE.PlaneGeometry(1, 1); g.rotateX(-Math.PI / 2); return g; });
  const m = new THREE.Mesh(g, waterMat(Object.assign({ alpha: .9 }, o))); m.position.set((x0 + x1) / 2, .04, (z0 + z1) / 2); m.rotation.y = -Math.atan2(dz, dx); m.scale.set(L2, 1, w); m.renderOrder = 2; ctx.grp.add(m);
  for (let i = 0; i <= 6; i++) { const t = i / 6; ctx.reserve(x0 + dx * t, z0 + dz * t, w / 2 + .1, { noGrass: true, grassR: w / 2 }); } }

/* ---------- peinture : motifs de chemins ---------- */
const PAINT = {
  along(P, step, f) { for (let i = 0; i + 1 < P.length; i++) { const a = P[i], b = P[i + 1], L2 = Math.hypot(b.x - a.x, b.z - a.z), n = Math.ceil(L2 / step); for (let j = 0; j < n; j++) { const t = j / n; f(a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t, Math.atan2(b.z - a.z, b.x - a.x)); } } },
  stones(cols, size, spread, dens) { return (x, X, Z, k, P, pw) => { PAINT.along(P, .3 / (dens || 1), (px, pz, a) => { for (let q = 0; q < 2; q++) { const o = rr(-spread, spread), sx = X(px - Math.sin(a) * o), sz = Z(pz + Math.cos(a) * o), r = rr(size * .6, size) * k;
        x.fillStyle = 'rgba(0,0,0,.18)'; x.beginPath(); x.ellipse(sx + 1.5, sz + 2, r, r * .8, a, 0, 7); x.fill(); x.fillStyle = pk(cols); x.beginPath(); x.ellipse(sx, sz, r, r * .78, a + rr(-.5, .5), 0, 7); x.fill(); } }); }; },
  slabs(cols, w, h) { return (x, X, Z, k, P) => { PAINT.along(P, h * 1.05, (px, pz, a) => { x.save(); x.translate(X(px), Z(pz)); x.rotate(a); x.fillStyle = 'rgba(0,0,0,.2)'; x.fillRect(-h * k / 2 + 1, -w * k / 2 + 2, h * k * .96, w * k); x.fillStyle = pk(cols); x.fillRect(-h * k / 2, -w * k / 2, h * k * .96, w * k);
        x.strokeStyle = 'rgba(80,50,20,.35)'; x.lineWidth = 1.2; for (let i = 0; i < 3; i++) { x.beginPath(); x.moveTo(rr(-h, h) * k * .4, rr(-w, w) * k * .4); x.lineTo(rr(-h, h) * k * .4, rr(-w, w) * k * .4); x.stroke(); } x.restore(); }); }; },
  rake(col) { return (x, X, Z, k, P, pw) => { x.strokeStyle = col; x.lineWidth = 1.5; for (let l = -3; l <= 3; l++) { x.beginPath(); P.forEach((p, i) => { const nx = i + 1 < P.length ? P[i + 1] : P[i - 1], a = Math.atan2(nx.z - p.z, nx.x - p.x) * (i + 1 < P.length ? 1 : 1), o = l * pw / k / 8; const px = X(p.x - Math.sin(a) * o), pz = Z(p.z + Math.cos(a) * o); i ? x.lineTo(px, pz) : x.moveTo(px, pz); }); x.stroke(); } }; },
  plazaRound(c1, c2, ring) { return (x, X, Z, k, s) => { x.lineCap = 'round'; x.strokeStyle = c1; x.lineWidth = 2.6 * k; x.beginPath(); x.moveTo(X(s[0].x), Z(s[0].z)); x.lineTo(X(s[2].x), Z(s[2].z)); x.stroke();
      s.forEach(p => { x.fillStyle = c1; x.beginPath(); x.arc(X(p.x), Z(p.z), 1.55 * k, 0, 7); x.fill(); if (ring) { x.strokeStyle = ring; x.lineWidth = .14 * k; x.beginPath(); x.arc(X(p.x), Z(p.z), 1.42 * k, 0, 7); x.stroke(); } x.fillStyle = c2; x.beginPath(); x.arc(X(p.x), Z(p.z), 1.3 * k, 0, 7); x.fill(); }); }; }
};
const SPECK = (x, n, cols, r) => { for (let i = 0; i < n; i++) { x.fillStyle = pk(cols); x.globalAlpha = rr(.3, .8); x.beginPath(); x.arc(rr(0, x.canvas.width), rr(0, x.canvas.height), rr(r * .4, r), 0, 7); x.fill(); } x.globalAlpha = 1; };

/* ---------- les 8 thèmes ---------- */
const lobeA = (S, zn) => { let best = 0, bv = -1; for (let i = 0; i < 36; i++) { const a = i / 36 * 6.28, e = S.ext(a) + R() * .3; if (e > bv) { bv = e; best = a; } } return best; };
const at = (zn, a, rho) => ({ x: zn.x + Math.cos(a) * rho, z: zn.z + Math.sin(a) * rho });
const ext = (f) => (typeof window !== 'undefined' && typeof window[f] === 'function') ? window[f] : null;
function hangRoots(ctx, n, col, len) { const { zn, S, T, b } = ctx; for (let i = 0; i < n; i++) { const a = rr(0, 6.28), Rr = S.rad(a) - .1, y0 = -T.lip - .1, L = rr(.8, len || 2.4), pts = [];
    for (let j = 0; j <= 5; j++) { const t = j / 5; pts.push(V(zn.x + Math.cos(a) * (Rr + .1 * Math.sin(t * 3)) + rr(-.05, .05), y0 - L * t, zn.z + Math.sin(a) * (Rr + .1 * Math.sin(t * 3)))); }
    b.solid.tube(pts, pts.map((p, j) => .06 * (1 - j / 6)), 4, C(col), t => t * 1.5); } }
function stalactites(ctx, n, cols, glow) { const { zn, S, T, b } = ctx, dep = T.depth || 7.5; for (let i = 0; i < n; i++) { const a = rr(0, 6.28), rho = S.rad(a) * rr(.25, .6), y = -T.lip - dep * rr(.45, .75), h = rr(.8, 1.8);
    (glow ? b.glow : b.shiny).geo(geoC('crysD', () => { const g = new THREE.ConeGeometry(.25, 1, 6); g.rotateX(Math.PI); return g; }), mtx(zn.x + Math.cos(a) * rho, y - h / 2, zn.z + Math.sin(a) * rho, rr(-.2, .2), 0, rr(-.2, .2), rr(.8, 1.3), h, rr(.8, 1.3)), jit(C(pk(cols)), .3)); } }
const THEMES = {
  prairie: {
    env: { top: '#3f8ff0', mid: '#cfe8ff', bot: '#eef6ff', sun: [.45, .62, .64], sunC: '#fff2c8', wisp: .55, wispC: '#ffffff', sea: ['#ffffff', '#bcd2ef'], seaY: -24, fog: ['#d7ebff', 42, 125], hemi: ['#ffffff', '#8cc47a', .7], light: ['#fff1d8', 1.05], cloud: '#ffffff' },
    ground: ['#67bd52', '#74c65a', '#5aae47', '#86d065', '#6dbf55'], lawn: { n: 26000, cols: ['#4f9e3c', '#8fd86a', '#5fb048', '#a6e27a', '#3f8a32'], flowers: ['#ffffff', '#fff3a0', '#ffc0dc'] }, texRes: 1024, rise: .9, path: ['#d2ab7f', '#c49a6c', '#9d7a56'], pathW: 2, detail: .32,
    pathDeco: PAINT.stones(['#b9a79a', '#d8cbbd', '#a8968a', '#e2d6c6'], .13, .8, .8),
    plaza: PAINT.plazaRound('#c9a77f', '#d7b68d', '#b89068'),
    grass: null,
    hills: 2.4, lip: .42, rock: ['#8d6a4c', '#a88262', '#7a5c42', '#c09a70'], rimCol: '#4f8a38', depth: 8,
    plan(c) { const { zn, S } = c; if (zn.k % 3 === 1) { const a = lobeA(S, zn), p = at(zn, a, zn.r + .6); c.flat(p.x, p.z, 2.2); c.feat = { pond: p, a }; } else if (zn.k % 3 === 2) { const a = lobeA(S, zn), p = at(zn, a, zn.r + 1.1); c.flat(p.x, p.z, 1.6); c.feat = { mill: p, a }; } },
    zone(c) { const { zn, b, S, L } = c, F = c.feat || {};
      if (F.pond) { pond(c, F.pond.x, F.pond.z, 1.5, { deep: '#2f8fc0', shallow: '#7fd6e6' }); const R2 = S.rad(F.a); stream(c, F.pond.x + Math.cos(F.a) * 1.2, F.pond.z + Math.sin(F.a) * 1.2, zn.x + Math.cos(F.a) * (R2 + .1), zn.z + Math.sin(F.a) * (R2 + .1), .7); waterfall(c, F.a, { w: .9 });
        for (let i = 0; i < 3; i++) { const q = rr(0, 6.28); PLANTS.reeds(b, F.pond.x + Math.cos(q) * 1.6, F.pond.z + Math.sin(q) * 1.6, .7, { cat: 1 }); }
        for (let i = 0; i < 4; i++) { const q = rr(0, 6.28), d = rr(.3, 1); b.leaf.card(V(F.pond.x + Math.cos(q) * d, .07, F.pond.z + Math.sin(q) * d), .45, .45, quatLook(UP), CELL.broad, C('#5fae45'), 0, UP); }
        c.trees(1, [{ t: 'willow', s: [.8, .95] }], 'lobe'); }
      if (F.mill) { LIFE.windmill(L, b, F.mill.x, c.y(F.mill.x, F.mill.z), F.mill.z, F.a + Math.PI); c.reserve(F.mill.x, F.mill.z, 1.3); c.ao(F.mill.x, F.mill.z, 1.6, .4); }
      c.trees(5, [{ t: 'oak', s: [.85, 1.1], w: 3, o: { leaf: ['#6cbd4c', '#7cc850', '#5fb048'], br: 1.1 } }, { t: 'birch', s: [.8, 1], w: 2 }, { t: 'apple', s: [.8, 1], w: 2 }, { t: 'sakura', s: [.8, 1], w: 1 }], 'lobe');
      c.many(4, 'lobe', .7, (b, x, z, s) => PLANTS.bush(b, x, z, s, { leaf: '#4f9e3f', flowers: pk([['#ff7eb6', '#ffc0dc'], ['#ffffff', '#fff3a0'], ['#b48cff', '#e0d0ff']]) }), { s: [.8, 1.2], aoA: .25 });
      c.many(2, 'lobe', .6, (b, x, z, s) => PLANTS.rock(b, x, z, s * .5, { moss: '#6fae4a' }), { s: [.8, 1.4] });
      c.many(4, 'ring', .5, (b, x, z) => PLANTS.flowers(b, x, z, .55, 9, pk([['#ff7eb6', '#ffd1e6'], ['#ffd23f', '#ffffff'], ['#b48cff'], ['#ff6f5f', '#ffffff']])), { ao: false });
      c.many(5, 'lobe', .5, (b, x, z) => PLANTS.flowers(b, x, z, .7, 12, pk([['#ff7eb6', '#ffd1e6'], ['#ffd23f', '#ffffff'], ['#b48cff', '#ffffff']])), { ao: false });
      c.many(2, 'ring', .3, (b, x, z, s) => PLANTS.mushroom(b, x, z, s * .7), { s: [.6, 1] });
      if (zn.k % 2 === 0) c.many(1, 'lobe', 1, (b, x, z, s, p) => PROPS.fence(b, x, z, p.a + Math.PI / 2, 2.6), { ao: false }); },
    under(c) { hangRoots(c, 14, '#6b4a30', 2.6); },
    global(L, len) { LIFE.butterflies(L, 7, [['#ffd23f', '#ff8a3d'], ['#7cc8ff', '#ffffff'], ['#ff9ecf', '#ffffff'], ['#ffffff', '#ffb3d1']]); LIFE.birds(L, 5, '#4a4458', 6.5); },
    islet: [{ t: 'oak', s: [.6, .8] }, { t: 'apple', s: [.6, .8] }, { t: 'birch', s: [.6, .8] }]
  },
  forest: {
    env: { top: '#0c0a2e', mid: '#2d2470', bot: '#1a1440', sun: [-.3, .5, -.8], sunC: '#c8d0ff', stars: 1, wisp: .25, wispC: '#7a5fd0', sea: ['#4a3a8f', '#1d164a'], seaY: -24, fog: ['#271f5c', 26, 88], hemi: ['#b4a8ff', '#2a2458', .82], light: ['#c4ceff', .75], cloud: '#5a4aa0' },
    ground: ['#2d8270', '#34907a', '#277262', '#3a9a82', '#2c7a6a'], lawn: { n: 24000, cols: ['#1f6a5a', '#3fb09a', '#2a8a7a', '#5fd0c0', '#1a5a50'], flowers: ['#9fffe8', '#ffb3f0', '#c9b0ff'] }, texRes: 1024, rise: 1, path: ['#5a4a72', '#4a3d62', '#3a3050'], pathW: 2, detail: .4, edgeDark: .3,
    pathDeco: (x, X, Z, k, P, pw) => { PAINT.stones(['#9e93c4', '#b9b0dd', '#8a80b0'], .2, .55, .45)(x, X, Z, k, P, pw); PAINT.along(P, 1.1, (px, pz) => { const g = x.createRadialGradient(X(px), Z(pz), 0, X(px), Z(pz), .7 * k); g.addColorStop(0, 'rgba(140,255,240,.35)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(X(px) - k, Z(pz) - k, 2 * k, 2 * k); }); },
    plaza: PAINT.plazaRound('#4a3d62', '#5d4f7c', '#8fffe8'),
    grass: null,
    hills: 2.6, lip: .45, rock: ['#3d2f5e', '#4a3a72', '#2e2448', '#5a4888'], rimCol: '#1d5a4c', depth: 8.5,
    zone(c) { const { zn, b } = c;
      c.trees(2, [{ t: 'giant', s: [.7, .85], o: { glow: ['#9fffe8', '#ffb3f0', '#fff38a'] } }], 'lobe', { r: 2.2 });
      c.trees(3, [{ t: 'fir', s: [.75, 1], o: { leaf: '#2f6f8a', h: 4 } }, { t: 'fir', s: [.7, .95], o: { leaf: '#3f5aa0', h: 3.6 } }], 'lobe', { r: 1.4 });
      c.many(5, 'lobe', .5, (b, x, z, s) => { for (let i = 0; i < 4; i++) PLANTS.mushroom(b, x + rr(-.5, .5), z + rr(-.5, .5), s * rr(.6, 1.2), { cap: pk(['#5ff0ff', '#ff6fd8', '#b58cff', '#7dffb0']), stem: '#e9e2ff', glow: true }); c.light(x, z, 1.6, pk(['rgba(90,240,255,1)', 'rgba(255,110,216,1)', 'rgba(180,140,255,1)']), .6); }, { s: [.7, 1.1], ao: false });
      c.many(5, 'lobe', .6, (b, x, z, s) => PLANTS.fern(b, x, z, s, { leaf: '#2f8f7a' }), { s: [.8, 1.2], aoA: .2 });
      c.many(2, 'ring', .4, (b, x, z, s) => { PLANTS.mushroom(b, x, z, s * .6, { cap: '#5ff0ff', stem: '#e9e2ff', glow: true }); c.light(x, z, 1, 'rgba(90,240,255,1)', .5); }, { ao: false, s: [.7, 1] });
      c.many(2, 'lobe', .6, (b, x, z, s) => PROPS.crystal(b, x, z, s * .8, pk(['#9fe8ff', '#e0b0ff']), true), { s: [.8, 1.2] });
      c.many(2, 'ring', .4, (b, x, z) => { PROPS.lampPost(b, x, z, { iron: '#2a2240', light: '#fff2a8', h: 2 }); c.light(x, z, 2.2, 'rgba(255,230,150,1)', .55); }, { ao: false });
      c.many(2, 'lobe', .6, (b, x, z, s) => PLANTS.rock(b, x, z, s * .5, { col: '#6a5f8a', moss: '#2f8f7a' }), { s: [.8, 1.3] }); },
    under(c) { hangRoots(c, 10, '#3a2d4a', 2.2); stalactites(c, 8, ['#7ff7ff', '#ff8ae6', '#b49bff'], true); },
    global(L, len) { },
    islet: [{ t: 'fir', s: [.5, .7], o: { leaf: '#2f6f8a' } }, { t: 'giant', s: [.4, .5], o: { glow: ['#9fffe8'] } }]
  },
  clouds: {
    env: { top: '#ff86b0', mid: '#ffd0b8', bot: '#fff0ea', sun: [-.5, .62, -.6], sunC: '#fff0c0', wisp: .7, wispC: '#fff4f8', sea: ['#ffffff', '#ffc9dc'], seaY: -20, fog: ['#ffdccc', 40, 120], hemi: ['#fff6f0', '#ffd0e2', .8], light: ['#fff0dc', 1], cloud: '#ffffff' },
    ground: ['#fff6fb', '#ffeef6', '#fff9f2', '#f8eefe'], path: ['#fff3d6', '#ffe8b0', '#e8c77a'], pathW: 2.1, detail: .12, edgeDark: .08,
    pathDeco: PAINT.slabs(['#fffaf0', '#fff3e0', '#fbeedd'], 1.8, .9),
    plaza: (x, X, Z, k, s) => { PAINT.plazaRound('#f2d38a', '#fffaf2', '#ffd76a')(x, X, Z, k, s); s.forEach(p => { x.strokeStyle = 'rgba(255,190,120,.6)'; x.lineWidth = .05 * k; for (let i = 0; i < 8; i++) { const a = i / 8 * 6.28; x.beginPath(); x.moveTo(X(p.x), Z(p.z)); x.lineTo(X(p.x + Math.cos(a) * 1.3), Z(p.z + Math.sin(a) * 1.3)); x.stroke(); } }); },
    paint: (x) => { x.strokeStyle = 'rgba(255,170,200,.25)'; x.lineWidth = 2; for (let i = 0; i < 14; i++) { x.beginPath(); let px = rr(0, 512), py = rr(0, 512); x.moveTo(px, py); for (let j = 0; j < 6; j++) { px += rr(-40, 40); py += rr(-40, 40); x.lineTo(px, py); } x.stroke(); } },
    grass: null, hills: 0, lip: .2, rock: ['#ffffff', '#ffeef5', '#f4e6ff'], rimCol: '#ffffff', depth: 3.2, ext: 2.4, aoK: .35,
    plan(c) { if (c.zn.k % 3 === 1) { const a = lobeA(c.S, c.zn); c.feat = { fount: at(c.zn, a, c.zn.r + .7) }; } },
    zone(c) { const { zn, b, S, L } = c, F = c.feat || {};
      if (F.fount) { LIFE.fountain(L, b, F.fount.x, F.fount.z, .85); c.reserve(F.fount.x, F.fount.z, 1.6); c.ao(F.fount.x, F.fount.z, 1.8, .2); }
      c.many(2, 'lobe', .7, (b, x, z, s, p) => { const a = p.a + Math.PI / 2; [-1, 1].forEach(t => { const cx = x + Math.cos(a) * t * .95, cz = z + Math.sin(a) * t * .95; if (!stamp(b, 'column_cloud', cx, 0, cz, rr(0, 6.28), rr(.85, 1))) PROPS.column(b, cx, cz, 2.4); }); }, { aoA: .15 });
      c.trees(3, [{ t: 'candy', s: [.75, .95] }], 'lobe', { aoA: .18 });
      c.many(3, 'lobe', .6, (b, x, z, s) => PLANTS.bush(b, x, z, s, { leaf: '#7fcf8a', flowers: ['#ff7eb6', '#ffd1e6', '#ffffff'] }), { s: [.8, 1.1], aoA: .15 });
      c.many(3, 'ring', .4, (b, x, z) => { if (!stamp(b, 'lamp_gold', x, 0, z, rr(0, 6.28), 1)) PROPS.lampPost(b, x, z, { iron: '#e8c46a', light: '#fff1c0', h: 2.1 }); c.light(x, z, 1.6, 'rgba(255,220,140,1)', .3); }, { ao: false });
      for (let i = 0; i < 40; i++) { const a = i / 40 * 6.28 + rr(-.08, .08), Rr = S.rad(a); cloudBank(L, zn.x + Math.cos(a) * (Rr + .1), -.15, zn.z + Math.sin(a) * (Rr + .1), rr(.55, .8), '#ffffff', 3); }
      for (let i = 0; i < 5; i++) cloudBank(L, zn.x + rr(-4, 4), -2.6 - rr(0, 1.5), zn.z + rr(-4, 4), rr(1.4, 2), '#fff6fb', 6); },
    global(L, len) { LIFE.balloons(L, len); LIFE.birds(L, 4, '#ffffff', 7); LIFE.butterflies(L, 4, [['#ffffff', '#ffd76a'], ['#ffd1e6', '#ffffff']]); },
    islet: [{ t: 'candy', s: [.5, .7] }]
  },
  egypt: {
    env: { top: '#ffb04a', mid: '#ffe6b0', bot: '#fff1d6', sun: [.55, .6, -.58], sunC: '#fff1c0', wisp: .3, wispC: '#fff5e0', sea: ['#f6dcaa', '#e8b878'], seaY: -24, fog: ['#f5dcb0', 40, 120], hemi: ['#fff4dc', '#e2ae6c', .72], light: ['#ffe2a8', 1.1], cloud: '#fbe5bb' },
    ground: ['#efcd8a', '#f4d699', '#e6c07a', '#f8dfa8', '#e9c584'], lawn: { n: 9000, cols: ['#e0b870', '#fbe6b4', '#d8ac62'], flowers: ['#c89a58'] }, texRes: 1024, rise: .8, path: ['#d9b472', '#caa262', '#b58e52'], pathW: 2.2, detail: .3,
    paint: (x, X, Z, k) => { x.strokeStyle = 'rgba(190,140,70,.28)'; x.lineWidth = 2; for (let i = 0; i < 70; i++) { const y0 = rr(0, 512), x0 = rr(0, 512); x.beginPath(); for (let j = 0; j < 12; j++) { const px = x0 + j * 9, py = y0 + Math.sin(j * .7 + y0) * 4; j ? x.lineTo(px, py) : x.moveTo(px, py); } x.stroke(); } },
    pathDeco: PAINT.slabs(['#e8cf98', '#dcc088', '#f0d8a8'], 1.9, .95),
    plaza: PAINT.plazaRound('#d2ae6a', '#e8cf98', '#b08848'),
    grass: null,
    hills: 3, lip: .35, rock: ['#d9a25e', '#e8b874', '#c48a4a', '#f0c88a'], rimCol: '#e8c07a', depth: 8,
    plan(c) { const { zn, S } = c; if (zn.k % 2 === 0) { const a = lobeA(S, zn), p = at(zn, a, zn.r + .8); c.flat(p.x, p.z, 2.6); c.feat = { oasis: p, a }; } },
    zone(c) { const { zn, b } = c, F = c.feat || {};
      if (F.oasis) { pond(c, F.oasis.x, F.oasis.z, 1.6, { deep: '#1f9ab0', shallow: '#6fe0d0' }); for (let i = 0; i < 5; i++) { const q = i / 5 * 6.28 + rr(-.3, .3); PLANTS.reeds(b, F.oasis.x + Math.cos(q) * 1.75, F.oasis.z + Math.sin(q) * 1.75, .8, { col: '#7a9a3a', cat: 1 }); }
        for (let i = 0; i < 2; i++) { const q = rr(0, 6.28), x = F.oasis.x + Math.cos(q) * 2.3, z = F.oasis.z + Math.sin(q) * 2.3; if (c.free(x, z, .8, { tight: .5 })) { srand(i + zn.k * 5); TREES.palm(b, x, z, rr(.8, 1)); c.reserve(x, z, .8); c.ao(x, z, 1.6, .3); } } }
      c.trees(3, [{ t: 'palm', s: [.8, 1.05] }], 'lobe', { r: 1.1 });
      const ob = ext('deco'); if (ob) c.many(zn.k % 2 ? 2 : 1, 'lobe', .6, (b, x, z) => { const o = ob('obelisk', { pillar: '#ecd29c', fol: ['#4caf50'] }, c.grp); o.position.set(x, c.y(x, z), z); o.rotation.y = rr(0, 6.28); }, { aoA: .25 });
      c.many(3, 'lobe', .6, (b, x, z, s) => { for (let i = 0; i < 3; i++) PROPS.amphora(b, x + rr(-.35, .35), z + rr(-.35, .35), s * rr(.7, 1.1), pk(['#c8743a', '#b8603a', '#d89050'])); }, { s: [.8, 1.1] });
      c.many(2, 'lobe', .7, (b, x, z) => PROPS.column(b, x, z, rr(1, 2.2), { col: '#e8cf98', gold: '#d8a850', broken: true }), { aoA: .25 });
      c.many(3, 'lobe', .6, (b, x, z, s) => PLANTS.rock(b, x, z, s * .55, { col: '#d8a060' }), { s: [.8, 1.4] });
      c.many(2, 'ring', .4, (b, x, z) => { cyl(b.solid, x, .45, z, .07, .9, C('#8a5a35'), 6); b.glow.geo(geoC('flame', () => new THREE.ConeGeometry(.12, .4, 8)), mtx(x, 1.05, z), C('#ffb020')); c.light(x, z, 1.6, 'rgba(255,170,60,1)', .45); }, { ao: false }); },
    under(c) { },
    global(L, len) { LIFE.birds(L, 3, '#3a2a24', 11); },
    islet: [{ t: 'palm', s: [.6, .8] }]
  },
  halloween: {
    env: { top: '#0b0618', mid: '#3a1a52', bot: '#1a0e2a', sun: [.5, .35, -.78], sunC: '#ffe2a0', stars: .8, wisp: .35, wispC: '#5a3a7a', sea: ['#4a2f6a', '#1a1030'], seaY: -20, fog: ['#2a1840', 24, 84], hemi: ['#ad9ee0', '#2a1c38', .78], light: ['#c8d0ff', .72], cloud: '#4a3668' },
    ground: ['#4a4256', '#544a60', '#433b4e', '#5c5068', '#47454a'], lawn: { n: 20000, cols: ['#3a3446', '#5e6a4a', '#6a6078', '#2e2a36', '#4f5a3e'], flowers: ['#7a7488', '#9aff9a'] }, texRes: 1024, rise: .9, path: ['#5a5466', '#4a4556', '#2e2a36'], pathW: 2.1, detail: .45, edgeDark: .35,
    pathDeco: PAINT.stones(['#7a7488', '#8a8498', '#6a6478', '#9a94a6'], .22, .75, .7),
    plaza: PAINT.plazaRound('#4a4556', '#5f586e', '#7fff9a'),
    paint: (x) => { SPECK(x, 160, ['#2a2430', '#5a4f3a', '#3a4a2a'], 5); },
    grass: null,
    hills: 2.2, lip: .4, rock: ['#3a3446', '#2a2434', '#4a4258', '#33303d'], rimCol: '#2e2a36', depth: 8.5,
    plan(c) { const { zn, S } = c; if (zn.k % 3 === 1) { const a = lobeA(S, zn), p = at(zn, a, zn.r + 1); c.flat(p.x, p.z, 2); c.feat = { crypt: p, a }; } },
    zone(c) { const { zn, b, L } = c, F = c.feat || {};
      if (F.crypt) { const { x, z } = F.crypt, a = F.a + Math.PI, st = C('#6a6478'), dk = C('#2e2a36'); box(b.solid, x, 1.1, z, 2.2, 2.2, 1.8, st, -a + Math.PI / 2); box(b.solid, x, .08, z, 2.6, .16, 2.2, dk, -a + Math.PI / 2);
        b.solid.geo(geoC('roofT', () => { const g = new THREE.CylinderGeometry(0, 1.6, 1.1, 4, 1); g.rotateY(Math.PI / 4); return g; }), mtx(x, 2.75, z, 0, -a, 0, 1, 1, .8), dk);
        [-1, 1].forEach(t => cyl(b.solid, x + Math.cos(a) * 1.05 - Math.sin(a) * t * .75, 1.1, z + Math.sin(a) * 1.05 + Math.cos(a) * t * .75, .14, 2.2, st, 8));
        b.glow.geo(BOX(), mtx(x + Math.cos(a) * .92, .75, z + Math.sin(a) * .92, 0, -a + Math.PI / 2, 0, .8, 1.3, .05), C('#7fff9a')); c.light(x + Math.cos(a) * 1.6, z + Math.sin(a) * 1.6, 2, 'rgba(110,255,150,1)', .5);
        cone(b.solid, x, 3.5, z, .08, .5, dk, 4); box(b.solid, x, 3.55, z, .35, .08, .08, dk, -a); c.reserve(x, z, 1.7); c.ao(x, z, 2.2, .45); LIFE.ghosts(L, x, z, 2); }
      c.trees(3, [{ t: 'dead', s: [.85, 1.15], o: { bark: '#241a2c', moss: '#7a8a6a' } }, { t: 'dead', s: [.7, .9], o: { bark: '#3a2a2a', moss: '#5a6a4a', h: 1.2 } }], 'lobe', { r: 1.3, aoA: .3 });
      c.many(7, 'lobe', .55, (b, x, z, s, p) => { if (!stamp(b, pk(['grave_round', 'grave_cross', 'grave_obelisk', 'grave_broken', 'grave_round']), x, 0, z, faceTo(x, z, zn.x, zn.z) + rr(-.35, .35), s)) PROPS.grave(b, x, z, p.a + Math.PI / 2, Math.floor(rr(0, 4)), {}); }, { aoA: .3, s: [.95, 1.2] });
      c.many(2, 'ring', .45, (b, x, z, s, p) => { if (!stamp(b, pk(['grave_round', 'grave_cross', 'grave_obelisk', 'grave_broken', 'grave_round']), x, 0, z, faceTo(x, z, zn.x, zn.z) + rr(-.3, .3), s)) PROPS.grave(b, x, z, p.a + Math.PI / 2, Math.floor(rr(0, 3)), {}); }, { s: [.9, 1.1] });
      c.many(1, 'lobe', 1, (b, x, z, s, p) => PROPS.ironFence(b, x, z, p.a + Math.PI / 2, 3.2), { ao: false });
      c.many(4, 'lobe', .5, (b, x, z, s) => { PROPS.pumpkin(b, x, z, s, { lit: true }); c.light(x, z, 1.5, 'rgba(255,150,40,1)', .7); }, { s: [.8, 1.3], ao: false });
      c.many(2, 'ring', .4, (b, x, z, s) => { PROPS.pumpkin(b, x, z, s * .7, { lit: R() < .6 }); c.light(x, z, 1.1, 'rgba(255,150,40,1)', .5); }, { s: [.8, 1.1], ao: false });
      c.many(2, 'ring', .4, (b, x, z) => { if (!stamp(b, 'lamp_gothic', x, 0, z, rr(0, 6.28), 1)) PROPS.lampPost(b, x, z, { iron: '#1d1a24', light: '#9dff9a', h: 2.2 }); c.light(x, z, 2.4, 'rgba(160,255,120,1)', .5); }, { ao: false });
      const skl = []; for (let i = 0; i < (zn.k % 2 ? 3 : 2); i++) { const p = c.pick(i === 0 ? 'ring' : 'lobe', 1.2); if (p) { skl.push([p.x, p.z, i === 0 ? 'wave' : (R() < .6 ? 'walk' : 'wave')]); c.reserve(p.x, p.z, 1); } }
      if (asset('skeleton')) LIFE.skeletons(L, skl.map(q => [q[0], q[1], q[2]])); else { const sk = ext('deco'); if (sk) skl.forEach(([x, z]) => { const o = sk('skeleton', L.P, c.grp); o.position.set(x, 0, z); }); }
      const wp = []; for (let i = 0; i < 3; i++) { const p = c.pick('lobe', .3); if (p) wp.push([p.x, p.z]); } LIFE.wisps(L, wp, '#8dffb0');
      for (let i = 0; i < 7; i++) { const p = c.pick('any', .2, { onPath: true, tight: 0 }); if (p) cloudBank(L, p.x, .3, p.z, .55, '#a894d0', 3, false, .3); } },
    under(c) { hangRoots(c, 12, '#2a2030', 3); stalactites(c, 5, ['#7fff9a', '#b48cff'], true); },
    global(L, len) { },
    islet: [{ t: 'dead', s: [.5, .7], o: { bark: '#241a2c' } }]
  },
  city: {
    env: { top: '#3f8ff0', mid: '#d8ecff', bot: '#e8f2ff', sun: [.5, .6, .62], sunC: '#fff6e0', wisp: .45, wispC: '#ffffff', sea: ['#e6eef9', '#b8c8e0'], seaY: -40, fog: ['#dde9f8', 45, 130], hemi: ['#ffffff', '#b0bccf', .72], light: ['#fff6ea', 1], cloud: '#ffffff' },
    ground: ['#c9ced8', '#d2d6de', '#c2c8d2', '#d8dbe2'], path: ['#7d8596', '#717a8c', '#5f6778'], pathW: 2.3, detail: .25,
    paint: (x, X, Z, k, zn) => { x.strokeStyle = 'rgba(120,128,145,.35)'; x.lineWidth = 1.2; const st = .9 * k; for (let i = 0; i < 512; i += st) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i, 512); x.stroke(); x.beginPath(); x.moveTo(0, i); x.lineTo(512, i); x.stroke(); }
      for (let i = 0; i < 60; i++) { x.fillStyle = pk(['rgba(255,255,255,.25)', 'rgba(120,130,150,.18)', 'rgba(230,200,200,.2)']); x.fillRect(Math.floor(rr(0, 512) / st) * st, Math.floor(rr(0, 512) / st) * st, st, st); } },
    pathDeco: (x, X, Z, k, P) => { x.setLineDash([.5 * k, .5 * k]); x.strokeStyle = 'rgba(255,255,255,.85)'; x.lineWidth = .1 * k; x.beginPath(); P.forEach((p, i) => i ? x.lineTo(X(p.x), Z(p.z)) : x.moveTo(X(p.x), Z(p.z))); x.stroke(); x.setLineDash([]);
      const a = P[0], b2 = P[1], an = Math.atan2(b2.z - a.z, b2.x - a.x); for (let i = -3; i <= 3; i++) { x.save(); x.translate(X(a.x + Math.cos(an) * 1.2), Z(a.z + Math.sin(an) * 1.2)); x.rotate(an); x.fillStyle = 'rgba(255,255,255,.9)'; x.fillRect(-.2 * k, i * .32 * k - .1 * k, .4 * k, .2 * k); x.restore(); } },
    plaza: PAINT.plazaRound('#9aa3b4', '#b8c0cc', '#ffffff'),
    grass: null, hills: 0, lip: .25, rock: ['#9aa5b8', '#c6ccd8', '#8892a6', '#e4e8f0'], rimCol: '#eef1f6', depth: 16, ext: 2.6,
    plan(c) { const { zn, S } = c; if (zn.k % 3 === 0) { const a = lobeA(S, zn); c.feat = { fount: at(zn, a, zn.r + .7) }; } else if (zn.k % 3 === 2) { const a = lobeA(S, zn); c.feat = { ferris: at(zn, a, zn.r + 1.4), a }; } },
    zone(c) { const { zn, b, L } = c, F = c.feat || {};
      if (F.fount) { LIFE.fountain(L, b, F.fount.x, F.fount.z, .9, '#e8e8f0'); c.reserve(F.fount.x, F.fount.z, 1.7); c.ao(F.fount.x, F.fount.z, 1.9, .2); }
      if (F.ferris) { LIFE.ferris(L, F.ferris.x, 0, F.ferris.z, F.a + Math.PI / 2); c.reserve(F.ferris.x, F.ferris.z, 2); c.ao(F.ferris.x, F.ferris.z, 1.4, .25); }
      c.many(3, 'lobe', .8, (b, x, z, s) => { PROPS.planter(b, x, z); srand(x * 9 + z); TREES.oak(b, x, z, s * .62, { leaf: '#5fbf5a', h: 1.9 }); }, { s: [.9, 1.1], aoA: .3 });
      c.many(3, 'lobe', .8, (b, x, z, s, p) => { if (!stamp(b, 'bench', x, 0, z, faceTo(x, z, zn.x, zn.z), 1)) PROPS.bench(b, x, z, p.a + Math.PI / 2); }, { aoA: .2 });
      c.many(3, 'ring', .35, (b, x, z) => { if (!stamp(b, 'lamp_city', x, 0, z, faceTo(x, z, zn.x, zn.z) - Math.PI / 2, 1)) PROPS.lampPost(b, x, z, { iron: '#4a5266', light: '#fff4d0', h: 2.6 }); c.light(x, z, 1.8, 'rgba(255,240,200,1)', .25); }, { ao: false });
      c.many(2, 'lobe', .5, (b, x, z, s) => { box(b.solid, x, .3, z, 1, .6, .4, C('#e86a5a')); PLANTS.flowers(b, x, z, .35, 7, ['#ffd23f', '#ff7eb6', '#ffffff'], { h: .4, s: .8 }); }, { aoA: .2 });
      c.many(1, 'lobe', 1, (b, x, z, s, p) => { if (!stamp(b, 'kiosk', x, 0, z, faceTo(x, z, zn.x, zn.z), 1)) box(b.solid, x, .5, z, 1.1, .8, .7, C('#ffffff')); }, { aoA: .3 });
      c.many(2, 'ring', .3, (b, x, z) => { if (!stamp(b, 'hydrant', x, 0, z, rr(0, 6.28), 1.1)) { cyl(b.solid, x, .3, z, .13, .6, C('#e8342e'), 10); } }, { aoA: .15 }); },
    under(c) { const { zn, S, b } = c; for (let i = 0; i < 22; i++) { const a = rr(0, 6.28), Rr = S.rad(a) * .95, y = -rr(1.5, 9); b.glow.geo(BOX(), mtx(zn.x + Math.cos(a) * Rr, y, zn.z + Math.sin(a) * Rr, 0, -a, 0, .05, .35, .5), C(pk(['#fff3b0', '#ffe08a', '#bfe0ff']))); } },
    global(L, len) { LIFE.birds(L, 4, '#6a6e7a', 8); },
    islet: [{ t: 'oak', s: [.5, .6], o: { leaf: '#5fbf5a' } }]
  },
  space: {
    env: { top: '#05031a', mid: '#1c1048', bot: '#0a0624', sun: [.6, .4, -.7], sunC: '#e8f0ff', stars: 1.2, wisp: .45, wispC: '#a060ff', sea: ['#3a2370', '#0e0828'], seaY: -30, seaOp: .55, fog: ['#140b38', 40, 125], hemi: ['#cfd6ff', '#1a1440', .62], light: ['#eef2ff', .85], cloud: null },
    ground: ['#b4b0c8', '#a8a4bc', '#c0bcd4', '#9a96ae', '#bdb8cc'], path: ['#7a809c', '#6a7090', '#4a5070'], pathW: 2.2, detail: .55,
    paint: (x, X, Z, k) => { for (let i = 0; i < 26; i++) { const px = rr(0, 512), py = rr(0, 512), r = rr(6, 30); x.fillStyle = 'rgba(80,76,100,.35)'; x.beginPath(); x.arc(px, py, r, 0, 7); x.fill(); x.strokeStyle = 'rgba(230,228,245,.5)'; x.lineWidth = r * .18; x.beginPath(); x.arc(px - r * .08, py - r * .08, r, 0, 7); x.stroke(); } },
    pathDeco: (x, X, Z, k, P) => { PAINT.slabs(['#8d93ae', '#9aa0ba', '#848aa6'], 2, 1)(x, X, Z, k, P); PAINT.along(P, 1, (px, pz, a) => [-1, 1].forEach(s => { const g = x.createRadialGradient(X(px - Math.sin(a) * s * 1.05), Z(pz + Math.cos(a) * s * 1.05), 0, X(px - Math.sin(a) * s * 1.05), Z(pz + Math.cos(a) * s * 1.05), .25 * k); g.addColorStop(0, 'rgba(120,220,255,1)'); g.addColorStop(1, 'rgba(120,220,255,0)'); x.fillStyle = g; x.fillRect(X(px - Math.sin(a) * s * 1.05) - k, Z(pz + Math.cos(a) * s * 1.05) - k, 2 * k, 2 * k); })); },
    plaza: PAINT.plazaRound('#7a809c', '#9aa0ba', '#7fd3ff'),
    grass: null, hills: .9, lip: .35, rock: ['#6d6886', '#8a86a2', '#55506e', '#7a7694'], rimCol: '#9a96ae', depth: 7,
    zone(c) { const { zn, b, L } = c;
      c.many(zn.k % 2 ? 1 : 2, 'lobe', 1.5, (b, x, z, s) => { if (!stamp(b, 'habitat', x, 0, z, faceTo(x, z, zn.x, zn.z), s * .85)) PROPS.dome(b, x, z, s * 1.2, {}); }, { s: [.9, 1.15], aoA: .3 });
      if (zn.k % 2 === 1) { const p = c.pick('lobe', .5); if (p) LIFE.ufo(L, p.x, 3.4, p.z); }
      if (zn.k % 3 === 0) c.many(1, 'lobe', 1, (b, x, z) => LIFE.dishSpin(L, x, 0, z), { aoA: .2 });
      if (zn.k % 3 === 1) { const p = c.pick('lobe', 1.6); if (p) { LIFE.rover(L, p.x, p.z, p.a + Math.PI / 2, 2); c.reserve(p.x, p.z, 1.4); } }
      if (zn.k % 3 === 2) c.many(1, 'lobe', 1, (b, x, z) => { cyl(b.solid, x, .1, z, 1.1, .2, C('#8d97a8'), 16); if (!stamp(b, 'rocket', x, .2, z, rr(0, 6.28), 1.1)) { const mr = ext('makeRocket'); if (mr) { const g = new THREE.Group(); g.position.set(x, 0, z); c.grp.add(g); mr(g, 1.3); } } }, { aoA: .3 });
      c.many(3, 'lobe', .5, (b, x, z, s) => { PROPS.crystal(b, x, z, s * .7, pk(['#7fd3ff', '#c9a0ff', '#7fffd8']), true); c.light(x, z, 1.3, 'rgba(120,200,255,1)', .5); }, { s: [.8, 1.3], ao: false });
      c.many(5, 'lobe', .5, (b, x, z, s) => PLANTS.rock(b, x, z, s * .5, { col: '#8a86a2', d: 0 }), { s: [.7, 1.4] });
      c.many(2, 'ring', .35, (b, x, z) => { cyl(b.solid, x, .4, z, .06, .8, C('#9298b4'), 6); b.glow.geo(ICO(), mtx(x, .86, z, 0, 0, 0, .12), C('#7fd3ff')); c.light(x, z, 1.4, 'rgba(120,210,255,1)', .5); }, { ao: false }); },
    under(c) { stalactites(c, 10, ['#7fd3ff', '#c9b8ff', '#ffffff'], true); },
    global(L, len) { },
    islet: []
  },
  japan: {
    env: { top: '#ff9fbf', mid: '#ffe2e2', bot: '#fff4ee', sun: [.5, .62, -.6], sunC: '#fff4e0', wisp: .55, wispC: '#ffffff', sea: ['#ffffff', '#ffd0dc'], seaY: -22, fog: ['#ffe4e8', 45, 130], hemi: ['#ffffff', '#b8cf98', .72], light: ['#fff0dc', 1], cloud: '#ffffff' },
    ground: ['#7fb85e', '#8cc46a', '#70a854', '#98cc76', '#6f9f52'], lawn: { n: 24000, cols: ['#5f9a44', '#a6d884', '#6aa84c', '#4f8a3a', '#b8e090'], flowers: ['#ffc0d8', '#ffffff', '#ff9ec6'] }, texRes: 1024, rise: .9, path: ['#dcd8cc', '#cfcabd', '#b0aa9c'], pathW: 2.3, detail: .3,
    pathDeco: (x, X, Z, k, P, pw) => { PAINT.rake('rgba(150,144,130,.5)')(x, X, Z, k, P, pw); PAINT.along(P, 1, (px, pz, a) => { const sx = X(px), sz = Z(pz); x.fillStyle = 'rgba(0,0,0,.18)'; x.beginPath(); x.ellipse(sx + 2, sz + 3, .42 * k, .3 * k, a + rr(-.3, .3), 0, 7); x.fill(); x.fillStyle = pk(['#9a958c', '#8a857c', '#aaa59a']); x.beginPath(); x.ellipse(sx, sz, .42 * k, .3 * k, a + rr(-.3, .3), 0, 7); x.fill(); }); },
    plaza: PAINT.plazaRound('#cfcabd', '#dcd8cc', '#9a958c'),
    paint: (x) => { SPECK(x, 120, ['#ffc0d8', '#ffffff', '#ff9ec6'], 3); },
    grass: null,
    hills: 2.2, lip: .42, rock: ['#8a8478', '#a29a8c', '#6e685e', '#b8ae9e'], rimCol: '#5f8f46', depth: 8,
    plan(c) { const { zn, S } = c; if (zn.k % 2 === 1) { const a = lobeA(S, zn), p = at(zn, a, zn.r + .9); c.flat(p.x, p.z, 2.6); c.feat = { koi: p, a, fall: zn.k % 4 === 1 }; } },
    zone(c) { const { zn, b, L, S } = c, F = c.feat || {};
      if (F.koi) { pond(c, F.koi.x, F.koi.z, 1.9, { deep: '#2a7f8f', shallow: '#7fd0c8' }); LIFE.koi(L, F.koi.x, F.koi.z, 1.7, 4, .045); PROPS.arcBridge(b, F.koi.x, F.koi.z, F.a + Math.PI / 2, 4.2);
        for (let i = 0; i < 5; i++) { const q = rr(0, 6.28); PLANTS.rock(b, F.koi.x + Math.cos(q) * 2.05, F.koi.z + Math.sin(q) * 2.05, rr(.25, .4), { moss: '#6a9a4a' }); }
        for (let i = 0; i < 4; i++) { const q = rr(0, 6.28), d = rr(.4, 1.4); b.leaf.card(V(F.koi.x + Math.cos(q) * d, .07, F.koi.z + Math.sin(q) * d), .4, .4, quatLook(UP), CELL.broad, C('#4f9e3f'), 0, UP); }
        if (F.fall) { const R2 = S.rad(F.a); stream(c, F.koi.x + Math.cos(F.a) * 1.5, F.koi.z + Math.sin(F.a) * 1.5, zn.x + Math.cos(F.a) * (R2 + .1), zn.z + Math.sin(F.a) * (R2 + .1), .7, { deep: '#2a7f8f', shallow: '#7fd0c8' }); waterfall(c, F.a, { w: .9 }); } }
      c.trees(5, [{ t: 'sakura', s: [.85, 1.05], w: 3 }, { t: 'maple', s: [.75, .95], w: 2 }, { t: 'niwaki', s: [.8, 1], w: 2 }], 'lobe');
      if (zn.k % 3 === 0) c.many(1, 'lobe', 1.1, (b, x, z, s) => TREES.bamboo(b, x, z, s), { s: [.8, 1], aoA: .3 });
      c.many(3, 'ring', .4, (b, x, z) => { if (!stamp(b, 'lantern', x, 0, z, rr(0, 6.28), 1.5)) PROPS.stoneLantern(b, x, z, 1); c.light(x, z, 1.3, 'rgba(255,220,150,1)', .35); }, { aoA: .25 });
      c.many(zn.k % 2 ? 1 : 2, 'lobe', .7, (b, x, z, s) => { const ry = faceTo(x, z, zn.x, zn.z); if (stamp(b, 'stele', x, 0, z, ry, s)) { const pl = new THREE.Mesh(geoC('kplane', () => new THREE.PlaneGeometry(.34, .82)), kanjiMat()); pl.position.set(x + Math.sin(ry) * .155 * s, c.y(x, z) + .98 * s, z + Math.cos(ry) * .155 * s); pl.rotation.y = ry; pl.scale.setScalar(s); c.grp.add(pl); } }, { s: [.9, 1.15], aoA: .25 });
      c.many(3, 'lobe', .6, (b, x, z, s) => PLANTS.rock(b, x, z, s * .5, { moss: '#5f8f46' }), { s: [.8, 1.4] });
      c.many(2, 'lobe', .5, (b, x, z, s) => PLANTS.bush(b, x, z, s * .8, { leaf: '#3f7f3a', flowers: ['#ff9ec6', '#ffffff', '#ff7eb6'] }), { s: [.8, 1.1] });
      if (zn.k % 3 === 2) { const p = c.pick('lobe', .5); if (p) { LIFE.koinobori(L, p.x, p.z); c.reserve(p.x, p.z, .5); } }
      if (zn.k % 4 === 3) c.many(1, 'lobe', 1.4, (b, x, z, s, p) => { if (!stamp(b, 'torii', x, 0, z, faceTo(x, z, zn.x, zn.z), .85)) PROPS.torii(b, x, z, p.a + Math.PI / 2, .9); }, { ao: false }); },
    under(c) { hangRoots(c, 12, '#5a4636', 2.4); },
    global(L, len) { LIFE.butterflies(L, 5, [['#ffffff', '#ff9ec6'], ['#ffd23f', '#2a2a3a'], ['#7cc8ff', '#ffffff']]); LIFE.birds(L, 3, '#ffffff', 9); },
    islet: [{ t: 'sakura', s: [.55, .7] }, { t: 'niwaki', s: [.55, .7] }, { t: 'maple', s: [.5, .65] }]
  }
};

/* ---------- petites îles flottantes du décor ---------- */
function islets(L, T, NG, len) {
  const b = new Batch(), list = T.islet || [];
  if (!list.length) return;
  for (let n = 0; n < 4 + NG; n++) { const side = n % 2 ? 1 : -1, x = side * rr(14, 26), z = rr(8, -len - 12), y = rr(-3, .3) + (T.rise || 0) * cl(-z / 19, 0, NG), r = rr(1.6, 2.8);
    const gc = C(T.ground[0]), rk = T.rock.map(C);
    b.solid.geo(geoC('isTop', () => new THREE.CylinderGeometry(1, .96, .4, 28)), mtx(x, y - .2, z, 0, 0, 0, r, 1, r), (lp) => gc.clone().multiplyScalar(.9 + .2 * vnoise(lp.x * 4, lp.z * 4)));
    b.solid.geo(geoC('isUnd', () => { const g = new THREE.ConeGeometry(1, 1, 18, 4); g.rotateX(Math.PI); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const f = 1 + (vnoise(p.getX(i) * 3 + p.getY(i) * 2, p.getZ(i) * 3) - .5) * .5; p.setX(i, p.getX(i) * f); p.setZ(i, p.getZ(i) * f); } g.computeVertexNormals(); return g; }),
      mtx(x, y - .4 - r * 1.1, z, 0, rr(0, 6), 0, r * .95, r * 2.2, r * .95), (lp) => rk[Math.floor((lp.y + .5) * 3.99) % rk.length].clone().multiplyScalar(.8 + .3 * vnoise(lp.x * 5, lp.y * 7)));
    if (list.length) { const t = pk(list); srand(n * 13 + 1); b.atY(y, () => TREES[t.t](b, x + rr(-.4, .4), z + rr(-.4, .4), rr(t.s[0], t.s[1]), Object.assign({}, t.o))); }
  }
  b.meshes(L.group, { cast: false });
}
/* ---------- construction complète d'une île ---------- */
function build(L, P, NG, Dz) {
  const key = P.music, T = THEMES[key] || THEMES.prairie; M(); L.wKey = key;
  const seed0 = Math.floor(Math.random() * 1e6), len = NG * (Dz || 19);
  L.zones.forEach(zn => {
    srand(seed0 + zn.k * 7919);
    zn.S = zoneShape(zn, NG, T);
    const grp = new THREE.Group(); grp.position.y = zn.y0 || 0; L.group.add(grp);
    const c = zoneCtx(L, zn, NG, T, grp);
    if (T.plan) T.plan(c);
    const TR = buildTerrain(L, zn, zn.S, T, grp); c.TR = TR; c.b = new Batch();
    const LG = L.group; L.group = grp; L.wY = zn.y0 || 0;
    try { T.zone(c); if (T.under) T.under(c); } finally { L.group = LG; L.wY = 0; }
    TR.top.material = groundMat(paintGround(zn, TR, T, c.marks), T);
    buildGrass(zn, T, (x, z) => c.grassOK(x, z), grp);
    c.b.meshes(grp);
  });
  srand(seed0 + 3);
  islets(L, T, NG, len);
  const riseAt = z => (T.rise || 0) * cl(-z / (Dz || 19), 0, NG);
  if (T.env.cloud) for (let n = 0; n < 10 + NG * 2; n++) { const side = n % 2 ? 1 : -1, z = rr(16, -len - 24); cloudBank(L, side * rr(13, 34), rr(-9, -2.5) + riseAt(z), z, rr(1.3, 2.6), T.env.cloud, 6, key === 'halloween' || key === 'forest'); }
  if (T.global) T.global(L, len);
  cloudFlush(L);
}
/* ---------- ciel, mer de nuages, lumières ---------- */
let SKY = null, SEA = null, CUR = null; const SUNOFF = V(8, 20, 8);
function env(P, scene, hemi, sun) {
  const T = THEMES[P.music] || THEMES.prairie, E = T.env; CUR = E;
  if (!SKY) { SKY = new THREE.Mesh(new THREE.SphereGeometry(135, 32, 20), skyMat()); SKY.renderOrder = -10; SKY.frustumCulled = false; scene.add(SKY);
    SEA = new THREE.Mesh(new THREE.PlaneGeometry(460, 460), seaMat()); SEA.rotation.x = -Math.PI / 2; SEA.renderOrder = -5; SEA.frustumCulled = false; scene.add(SEA); }
  const su = SKY.material.uniforms; su.uTop.value.set(E.top); su.uMid.value.set(E.mid); su.uBot.value.set(E.bot); su.uSun.value.set(E.sun[0], E.sun[1], -Math.abs(E.sun[2])).normalize(); su.uSunC.value.set(E.sunC); su.uStars.value = E.stars || 0; su.uWisp.value = E.wisp || 0; su.uWispC.value.set(E.wispC || '#ffffff');
  const sea = SEA.material.uniforms; SEA.visible = !!E.sea; if (E.sea) { sea.uA.value.set(E.sea[0]); sea.uB.value.set(E.sea[1]); sea.uOp.value = E.seaOp || 1; }
  scene.background = C(E.bot); scene.fog.color.set(E.fog[0]); scene.fog.near = E.fog[1]; scene.fog.far = E.fog[2];
  hemi.color.set(E.hemi[0]); hemi.groundColor.set(E.hemi[1]); hemi.intensity = E.hemi[2]; sun.color.set(E.light[0]); sun.intensity = E.light[1];
  SUNOFF.set(E.sun[0], Math.max(.35, E.sun[1]), Math.abs(E.sun[2])).normalize().multiplyScalar(26);
  U.uWind.value = P.music === 'space' ? 0 : P.music === 'clouds' ? .6 : 1;
}
function viewH(h, camera) { CLOUDU.uScale.value = h / (2 * Math.tan((camera ? camera.fov : 45) * Math.PI / 360)); }
function update(dt, T, camera, px, pz, py) { U.uTime.value = T; U.uPlayer.value.set(px, py || 0, pz); if (SKY) SKY.position.copy(camera.position); if (SEA && CUR) SEA.position.set(px, CUR.seaY || -24, pz); }
function clear(root) { root.traverse(o => { if ((o.isMesh || o.isPoints) && o.geometry && (o.userData.worldGeo || o.geometry.userData.own)) o.geometry.dispose(); }); }
/* qualité adaptative : baisse la résolution si l'appareil peine */
const PERF = { acc: 0, n: 0, t: 0, max: 2 };
function perf(dt, renderer) { PERF.acc += dt; PERF.n++; PERF.t += dt; if (PERF.t < 2.5) return false; const avg = PERF.acc / PERF.n; PERF.acc = PERF.n = PERF.t = 0;
  const pr = renderer.getPixelRatio(); if (avg > 1 / 38 && pr > 1) { renderer.setPixelRatio(Math.max(1, pr - .25)); return true; }
  if (avg > 1 / 30 && pr <= 1) { QUAL.grass = Math.max(.4, QUAL.grass - .2); return false; }
  if (avg < 1 / 58 && pr < Math.min(PERF.max, devicePixelRatio || 1)) { renderer.setPixelRatio(Math.min(PERF.max, pr + .25)); return true; } return false; }
const rise = P => ((THEMES[P.music] || {}).rise || 0);
return { rise, stamp, clone, asset, build, env, update, viewH, clear, perf, QUAL, PERF, THEMES, TREES, PLANTS, PROPS, Batch, U, srand, sunOffset: () => SUNOFF, M };
})();
