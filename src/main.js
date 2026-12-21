import * as THREE from 'three';
import { sanitize, decide } from './logic.js';
import { connectRelay, startDemo } from './net.js';

const $ = (id) => document.getElementById(id);
const rnd = (a, b) => a + Math.random() * (b - a);
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/* ---------- renderer, kamera, cahaya ---------- */
const renderer = new THREE.WebGLRenderer({ canvas: $('c'), antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
const SKY = new THREE.Color(0x9fd3ff), RED = new THREE.Color(0xe0504a);
const scene = new THREE.Scene();
scene.background = SKY.clone();
scene.fog = new THREE.Fog(0x9fd3ff, 20, 48);
const camera = new THREE.PerspectiveCamera(52, 1, 0.1, 100);
const CAM = new THREE.Vector3(0, 4.4, 10.8), LOOK = new THREE.Vector3(0, 1.9, -1);
function resize() {
  const w = innerWidth, h = innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.fov = w / h < 0.8 ? 58 : 46;
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize); resize();
scene.add(new THREE.HemisphereLight(0xffffff, 0x9a8a7a, 1.15));
const sun = new THREE.DirectionalLight(0xffffff, 1.5); sun.position.set(5, 10, 7); scene.add(sun);

/* ---------- helper mesh ---------- */
const mats = {}, geos = {};
const M = (c) => mats[c] || (mats[c] = new THREE.MeshLambertMaterial({ color: c }));
const G = (w, h, d) => geos[`${w},${h},${d}`] || (geos[`${w},${h},${d}`] = new THREE.BoxGeometry(w, h, d));
const box = (w, h, d, c) => new THREE.Mesh(G(w, h, d), M(c));
function canvasTex(w, h, draw) {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  draw(cv.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function sign(text, w, h, bg, fg = '#fff') {
  const tex = canvasTex(256, Math.round(256 * h / w), (x, cw, ch) => {
    x.fillStyle = bg; x.fillRect(0, 0, cw, ch); x.strokeStyle = '#fff'; x.lineWidth = 8; x.strokeRect(4, 4, cw - 8, ch - 8);
    x.fillStyle = fg; x.font = `900 ${ch * 0.5}px sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(text, cw / 2, ch / 2 + 2);
  });
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex }));
}

/* ---------- dunia ---------- */
const groundTex = canvasTex(128, 128, (x) => {
  for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) {
    x.fillStyle = (i + j) % 2 ? '#e8c9a4' : '#dfb893'; x.fillRect(i * 32, j * 32, 32, 32);
    x.strokeStyle = '#c99d78'; x.strokeRect(i * 32, j * 32, 32, 32);
  }
});
groundTex.wrapS = groundTex.wrapT = THREE.RepeatWrapping; groundTex.repeat.set(10, 16); groundTex.magFilter = THREE.NearestFilter;
const ground = new THREE.Mesh(new THREE.PlaneGeometry(40, 64), new THREE.MeshLambertMaterial({ map: groundTex }));
ground.rotation.x = -Math.PI / 2; ground.position.z = -14; scene.add(ground);

const winTex = canvasTex(64, 64, (x) => {
  x.fillStyle = '#fff'; x.fillRect(0, 0, 64, 64);
  for (let j = 0; j < 4; j++) for (let i = 0; i < 3; i++) { x.fillStyle = (i * 7 + j * 3) % 5 ? '#6fa8dc' : '#ffe08a'; x.fillRect(6 + i * 20, 6 + j * 15, 12, 9); }
});
const BCOL = [0xf4a261, 0x2a9d8f, 0xe76f51, 0x8ecae6, 0xb5838d, 0xffb703, 0x90be6d, 0x9d8df1];
for (let i = 0; i < 26; i++) {
  const side = i % 2 ? 1 : -1, h = rnd(4, 10), w = rnd(2.6, 4);
  const b = new THREE.Mesh(G(w, h, 3.2), new THREE.MeshLambertMaterial({ color: pick(BCOL), map: winTex }));
  b.position.set(side * rnd(8.5, 12), h / 2, 5 - Math.floor(i / 2) * 3.1); scene.add(b);
}
// gerbang CUBETOWN di ujung jalan
for (const x of [-4.5, 4.5]) { const p = box(1.2, 7, 1.2, 0xc8553d); p.position.set(x, 3.5, -19); scene.add(p); }
const beam = box(11, 1.4, 1.4, 0xc8553d); beam.position.set(0, 7.3, -19); scene.add(beam);
const arch = sign('CUBETOWN', 8, 1.2, '#1d2b64', '#ffd23f'); arch.position.set(0, 7.3, -18.25); scene.add(arch);
// bendera
const FLAGS = [0xe63946, 0xffd23f, 0x2a9d8f, 0x4361ee, 0xf72585];
for (const z of [-4, -11]) for (let i = 0; i <= 20; i++) {
  const x = -9 + i * 0.9, f = new THREE.Mesh(new THREE.ConeGeometry(0.26, 0.55, 3), M(FLAGS[i % 5]));
  f.rotation.x = Math.PI; f.position.set(x, 7.6 - 0.9 * Math.sin(Math.PI * i / 20) + 0.9, z); scene.add(f);
}
// pos gerbang + petugas
const counter = box(3.4, 1.1, 1.2, 0x8a4b22); counter.position.set(0.7, 0.55, 1.2); scene.add(counter);
const monitor = box(0.8, 0.55, 0.08, 0x222831); monitor.position.set(1.4, 1.4, 1.1); scene.add(monitor);
const gateSign = sign('GERBANG KOTA', 3, 0.55, '#2a9d8f'); gateSign.position.set(0.7, 2.9, 1.82); scene.add(gateSign);
const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.85, 0.12, 24), M(0xffd23f)); pad.position.set(-2.1, 0.06, 2.5); scene.add(pad);
const PAD = { x: -2.1, z: 2.5 };
const jail = new THREE.Group();
jail.add(box(2.2, 0.1, 2, 0x555a66));
for (let i = 0; i < 6; i++) { const bar = box(0.08, 2.4, 0.08, 0xcfd3da); bar.position.set(-1 + i * 0.4, 1.25, 1); jail.add(bar); }
const jtop = box(2.2, 0.1, 2, 0x555a66); jtop.position.y = 2.5; jail.add(jtop);
const jsign = sign('PENJARA', 2, 0.5, '#c62828'); jsign.position.set(0, 2.9, 1); jail.add(jsign);
jail.position.set(6, 0, -0.5); scene.add(jail);

/* ---------- karakter voxel ---------- */
const PAL = [0xe63946, 0x4361ee, 0x2a9d8f, 0xf4a261, 0x9d4edd, 0x43aa8b, 0xf72585, 0x577590];
const SKINS = [0xf2c9a0, 0xd9a272, 0x9c6b43, 0x6b4428], HAIRS = [0x222222, 0x5a3a1c, 0xe0b040, 0x8b2e2e];
function limb(w, h, d, c, x, y) { const p = new THREE.Group(); p.position.set(x, y, 0); const m = box(w, h, d, c); m.position.y = -h / 2; p.add(m); return p; }
function makeChar(o) {
  const g = new THREE.Group();
  const legs = [limb(0.28, 0.62, 0.3, o.pants, -0.17, 0.62), limb(0.28, 0.62, 0.3, o.pants, 0.17, 0.62)];
  const arms = [limb(0.24, 0.7, 0.26, o.shirt, -0.5, 1.38), limb(0.24, 0.7, 0.26, o.shirt, 0.5, 1.38)];
  const torso = box(0.72, 0.8, 0.42, o.shirt); torso.position.y = 1.02;
  const head = box(0.6, 0.6, 0.6, o.skin); head.position.y = 1.72;
  const hair = box(0.64, 0.2, 0.64, o.hair); hair.position.y = 2.04;
  const mouth = box(0.2, 0.05, 0.04, 0x7a2d2d); mouth.position.set(0, 1.56, 0.31);
  g.add(...legs, ...arms, torso, head, hair, mouth);
  for (const x of [-0.14, 0.14]) { const e = box(0.08, 0.1, 0.04, 0x222222); e.position.set(x, 1.76, 0.31); g.add(e); }
  return { g, legs, arms, head, hair, torso };
}
function makeTag() {
  const cv = document.createElement('canvas'); cv.width = 320; cv.height = 100;
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true }));
  s.scale.set(2.6, 0.81, 1); s.renderOrder = 10; s.userData = { cv, ctx: cv.getContext('2d'), tex }; return s;
}
function setTag(s, name, job, icon) {
  const { cv, ctx, tex } = s.userData; ctx.clearRect(0, 0, cv.width, cv.height);
  ctx.textAlign = 'center'; ctx.lineJoin = 'round';
  const l1 = (icon ? icon + ' ' : '') + name.slice(0, 14);
  ctx.font = '900 40px sans-serif'; ctx.lineWidth = 8; ctx.strokeStyle = '#14213d'; ctx.strokeText(l1, 160, 46); ctx.fillStyle = '#fff'; ctx.fillText(l1, 160, 46);
  if (job) { ctx.font = '800 24px sans-serif'; ctx.lineWidth = 6; ctx.strokeText(job, 160, 82); ctx.fillStyle = '#ffd23f'; ctx.fillText(job, 160, 82); }
  tex.needsUpdate = true;
}

// petugas
const officer = makeChar({ shirt: 0x1b2a5c, pants: 0x1b2a5c, skin: 0xf2c9a0, hair: 0x1b2a5c });
officer.g.scale.setScalar(1.3); officer.g.position.set(0.7, 0, 0.1); scene.add(officer.g);
{
  const cap = box(0.74, 0.22, 0.74, 0xffffff); cap.position.y = 2.1;
  const visor = box(0.6, 0.06, 0.3, 0x1b2a5c); visor.position.set(0, 1.98, 0.42);
  const must = box(0.42, 0.09, 0.05, 0x5a3a1c); must.position.set(0, 1.64, 0.32);
  const badge = box(0.12, 0.12, 0.04, 0xffd23f); badge.position.set(0.2, 1.25, 0.23);
  officer.g.add(cap, visor, must, badge);
}
let officerTalk = false;
const skinMat = M(0xf2c9a0), angryMat = M(0xd9503a);

/* ---------- warga ---------- */
const citizens = [];
function spawnCitizen(name, x, z, opts = {}) {
  const ch = makeChar({ shirt: pick(PAL), pants: pick(PAL), skin: pick(SKINS), hair: pick(HAIRS) });
  const tag = makeTag(); tag.position.y = 2.65; ch.g.add(tag); setTag(tag, name, '', '');
  ch.g.position.set(x, 0, z); scene.add(ch.g);
  const c = { ch, tag, name, x, z, y: 0, tx: x, tz: z, speed: 2.1 + Math.random() * 0.6, mode: 'wander', wait: rnd(0, 2), phase: Math.random() * 6, vx: 0, vy: 0, vz: 0, spin: 0, resolve: null, ...opts };
  citizens.push(c); hudCount(); return c;
}
function removeCitizen(c) {
  scene.remove(c.ch.g); c.tag.userData.tex.dispose(); c.tag.material.dispose();
  citizens.splice(citizens.indexOf(c), 1); hudCount();
}
function walkTo(c, x, z) { return new Promise((res) => { c.mode = 'walk'; c.wait = 0; c.tx = x; c.tz = z; c.resolve = res; }); }
function knock(c, px, pz, force) {
  if (c.mode === 'walk') return;
  const dx = c.x - px, dz = c.z - pz, d = Math.hypot(dx, dz) || 1;
  c.mode = 'fly'; c.vx = dx / d * force * 0.6 + rnd(-1, 1); c.vz = dz / d * force * 0.6 + rnd(-1, 1); c.vy = force * 0.8 + rnd(1, 3); c.spin = rnd(-8, 8);
}
function updCitizen(c, dt, t) {
  const g = c.ch.g;
  if (c.mode === 'fly') {
    c.vy -= 18 * dt; c.x += c.vx * dt; c.z += c.vz * dt; c.y += c.vy * dt; g.rotation.x += c.spin * dt;
    c.x = Math.max(-9, Math.min(9, c.x)); c.z = Math.max(-17, Math.min(4, c.z));
    if (c.y <= 0) { c.y = 0; c.mode = 'wander'; c.wait = rnd(0.6, 1.6); g.rotation.x = 0; }
    g.position.set(c.x, c.y, c.z); return;
  }
  let moving = false;
  if (c.wait > 0) c.wait -= dt;
  else {
    const dx = c.tx - c.x, dz = c.tz - c.z, d = Math.hypot(dx, dz);
    if (d < 0.08) {
      if (c.resolve) { const r = c.resolve; c.resolve = null; r(); }
      if (c.mode === 'wander') { c.wait = rnd(0.5, 2.5); c.tx = rnd(-6.5, 6.5); c.tz = rnd(-15, -3.5); }
    } else {
      const s = Math.min(d, c.speed * dt); c.x += dx / d * s; c.z += dz / d * s; g.rotation.y = Math.atan2(dx, dz); moving = true;
    }
  }
  const sw = moving ? Math.sin(t * 10 + c.phase) * 0.7 : 0;
  c.ch.legs[0].rotation.x = sw; c.ch.legs[1].rotation.x = -sw; c.ch.arms[0].rotation.x = -sw * 0.8; c.ch.arms[1].rotation.x = sw * 0.8;
  g.position.set(c.x, moving ? Math.abs(sw) * 0.09 : 0, c.z);
}
['Budi', 'Siti', 'Agus', 'Wati', 'Tono', 'Yuni', 'Eko', 'Ratna'].forEach((n) => spawnCitizen(n, rnd(-6, 6), rnd(-14, -4)));

/* ---------- partikel & efek ---------- */
const parts = [], pgeo = new THREE.BoxGeometry(0.14, 0.14, 0.14);
function burst(x, y, z, colors, n, spd = 4, life = 0.9) {
  for (let i = 0; i < n; i++) {
    const m = new THREE.Mesh(pgeo, M(pick(colors))); m.position.set(x, y, z); scene.add(m);
    parts.push({ m, vx: rnd(-spd, spd), vy: rnd(spd * 0.3, spd * 1.4), vz: rnd(-spd, spd), life: life * rnd(0.6, 1.2), max: life });
  }
}
let shakeT = 0, shakeA = 0, tint = 0, flashN = 0;
const shake = (t, a) => { shakeT = Math.max(shakeT, t); shakeA = Math.max(shakeA, a); };
function flash() { const f = $('flash'); f.style.opacity = 0.9; setTimeout(() => (f.style.opacity = 0), 90); }

const meteors = [];
function meteorShower(n, big = false) {
  tint = 1;
  for (let i = 0; i < n; i++) setTimeout(() => {
    const tx = rnd(-6, 6), tz = rnd(-14, -3);
    const m = new THREE.Mesh(new THREE.SphereGeometry(big ? 0.9 : 0.5, 8, 6), new THREE.MeshBasicMaterial({ color: 0xff8a1f }));
    m.position.set(tx - 8, 18, tz - 4); scene.add(m); meteors.push({ m, big });
  }, i * rnd(140, 380));
}
function explode(x, z, big) {
  burst(x, 0.5, z, [0xffd23f, 0xff7a1a, 0xe23b1d, 0x4a3b32], big ? 40 : 24, big ? 8 : 6, 0.9);
  const r = big ? 4.2 : 2.7;
  for (const c of citizens) if (Math.hypot(c.x - x, c.z - z) < r) knock(c, x, z, big ? 9 : 6);
  shake(big ? 0.7 : 0.3, big ? 0.35 : 0.18);
}
function quake() { shake(2, 0.25); tint = 0.5; for (const c of citizens) if (c.mode !== 'walk') { c.mode = 'fly'; c.vx = rnd(-1, 1); c.vz = rnd(-1, 1); c.vy = rnd(3, 6); c.spin = rnd(-2, 2); } }
const water = new THREE.Mesh(new THREE.PlaneGeometry(40, 60), new THREE.MeshLambertMaterial({ color: 0x3a9ad9, transparent: true, opacity: 0.6 }));
water.rotation.x = -Math.PI / 2; water.position.set(0, -1, -14); scene.add(water);
let floodT = -1;
const flood = () => { floodT = 0; };
function lightning() {
  flash(); shake(0.3, 0.2); tint = 0.4;
  for (let i = 0; i < 3 && citizens.length; i++) { const c = pick(citizens); burst(c.x, 1.5, c.z, [0xffee58, 0xffffff], 14, 5); knock(c, c.x, c.z + 0.1, 6); }
}
const confetti = (n = 50) => burst(rnd(-4, 4), 7, rnd(-8, -2), [0xe63946, 0xffd23f, 0x2a9d8f, 0x4361ee, 0xf72585], n, 4, 1.4);

const props = [];
function addProp(kind, n) {
  for (let i = 0; i < n; i++) {
    let m;
    if (kind === 'ball') m = new THREE.Mesh(new THREE.SphereGeometry(0.28, 10, 8), M(0xffffff));
    else {
      m = new THREE.Group();
      if (kind === 'cart') { const b = box(1, 0.5, 0.65, 0xe9a8c5); b.position.y = 0.6; const r = box(1.1, 0.12, 0.75, 0xe63946); r.position.y = 1.2; const w = box(0.25, 0.25, 0.7, 0x333333); w.position.y = 0.15; m.add(b, r, w); }
      if (kind === 'chicken') { const b = box(0.4, 0.35, 0.5, 0xffd23f); b.position.y = 0.3; const c = box(0.12, 0.12, 0.12, 0xe63946); c.position.set(0, 0.6, 0.12); m.add(b, c); }
      if (kind === 'cat') { const b = box(0.4, 0.35, 0.55, 0xf4a261); b.position.y = 0.3; const e1 = box(0.1, 0.12, 0.1, 0xf4a261), e2 = e1.clone(); e1.position.set(-0.12, 0.55, 0.18); e2.position.set(0.12, 0.55, 0.18); m.add(b, e1, e2); }
    }
    const p = { m, kind, x: rnd(-6, 6), z: rnd(-14, -3), y: 0, vy: 0, vx: rnd(-1.2, 1.2), vz: rnd(-0.8, 0.8), ph: Math.random() * 6 };
    m.position.set(p.x, 0, p.z); scene.add(m); props.push(p);
    if (props.length > 45) { const o = props.shift(); scene.remove(o.m); }
  }
}
function updProps(dt, t) {
  for (const p of props) {
    if (p.kind === 'cart') { p.x += p.vx * dt * 0.7; if (Math.abs(p.x) > 7) p.vx *= -1; p.m.rotation.y = p.vx > 0 ? Math.PI / 2 : -Math.PI / 2; p.m.position.set(p.x, 0, p.z); continue; }
    if (p.kind === 'ball') { p.vy -= 14 * dt; p.y += p.vy * dt; if (p.y <= 0.28) { p.y = 0.28; p.vy = rnd(3, 6.5); } }
    else p.y = Math.abs(Math.sin(t * 4 + p.ph)) * 0.25;
    p.x += p.vx * dt; p.z += p.vz * dt;
    if (Math.abs(p.x) > 7) p.vx *= -1; if (p.z > -3 || p.z < -15) p.vz *= -1;
    p.m.position.set(p.x, p.y, p.z); if (p.kind !== 'ball') p.m.rotation.y = Math.atan2(p.vx, p.vz);
  }
}

function applyFx(fx, c, big = false) {
  switch (fx.type) {
    case 'meteor': meteorShower(big ? 14 : fx.n, big); break;
    case 'quake': quake(); break;
    case 'flood': flood(); break;
    case 'lightning': lightning(); break;
    case 'props': addProp(fx.prop, fx.n); break;
    case 'big': c.ch.g.scale.setScalar(1.35); burst(c.x, 1.5, c.z, [0xffd23f], 20, 4); break;
    case 'coins': burst(c.x, 1.8, c.z, [0xffd23f, 0xffb703], 30, 5, 1.2); break;
    default: confetti(60);
  }
}

/* ---------- HUD ---------- */
let typer = 0;
function say(text) {
  const el = $('subtext'); $('sub').classList.add('show'); el.textContent = ''; clearInterval(typer);
  let i = 0; typer = setInterval(() => { el.textContent = text.slice(0, ++i); if (i >= text.length) clearInterval(typer); }, 28);
}
const hush = () => $('sub').classList.remove('show');
function hudCount() { $('pop').textContent = `🏙️ Warga: ${citizens.length}`; }
let viewers = null;
function hudQueue() { $('que').textContent = `⏳ Antrean: ${queue.length}`; $('vw').textContent = viewers == null ? $('vw').textContent : `👁 ${viewers}`; }
function banner(kind, title, text, from, icon) {
  const b = $('banner'); b.className = kind;
  $('btitle').textContent = title; $('btext').textContent = text; $('bfrom').textContent = from; $('bicon').textContent = icon;
  void b.offsetWidth; b.classList.add('show'); return () => b.classList.remove('show');
}

/* ---------- antrean & alur gerbang ---------- */
const queue = [], lastSeen = new Map();
let busy = false;
function enqueue(user, reason) {
  const now = Date.now();
  if (now - (lastSeen.get(user) || 0) < 25000 || queue.length >= 25) return;
  lastSeen.set(user, now); queue.push({ user, reason }); hudQueue();
}
async function process(a) {
  const fast = queue.length > 3, T = (ms) => sleep(fast ? ms * 0.55 : ms);
  const c = spawnCitizen(a.user, -9.5, 2.6, { mode: 'walk', speed: fast ? 5 : 3.2 });
  c.wait = 0; await walkTo(c, PAD.x, PAD.z); c.ch.g.rotation.y = 0.5;
  $('fname').textContent = a.user.slice(0, 18); $('freason').textContent = `"${a.reason}"`; $('fjob').textContent = '…';
  $('av').textContent = (a.user[0] || '?').toUpperCase(); $('form').classList.add('show');
  await T(1300);
  const d = decide(a.user, a.reason);
  officerTalk = true; say(d.quip);
  if (d.kind === 'disaster') officer.head.material = angryMat;
  await T(3300);
  $('fjob').textContent = d.job; officerTalk = false;
  const hideBanner = banner(d.kind, d.banner, d.kind === 'disaster' ? a.reason : `Mau jadi ${d.thing}`, `dari ${a.user}`, d.icon);
  applyFx(d.fx, c); setTag(c.tag, a.user, d.job, d.icon);
  await T(2400);
  hideBanner(); hush(); $('form').classList.remove('show'); officer.head.material = skinMat;
  c.mode = 'wander'; c.speed = 2.2; c.tx = rnd(-6, 6); c.tz = rnd(-14, -4);
  while (citizens.length > 60) { const old = citizens.find((x) => x !== c && x.mode !== 'walk'); if (!old) break; burst(old.x, 1, old.z, [0xffffff], 8, 2); removeCitizen(old); }
  await sleep(500);
}
(async function loop() {
  for (;;) {
    if (!queue.length) { await sleep(250); continue; }
    busy = true; const a = queue.shift(); hudQueue();
    try { await process(a); } catch (e) { console.error(e); }
    busy = false;
  }
})();

/* ---------- event live ---------- */
let likes = 0;
function onEvent(e) {
  if (!e || typeof e !== 'object') return;
  if (e.type === 'chat') {
    const text = sanitize(e.text), user = sanitize(e.user, 18) || 'Penonton';
    if (text.length >= 3 && !text.startsWith('@')) enqueue(user, text);
  } else if (e.type === 'gift') {
    const user = sanitize(e.user, 18) || 'Penonton';
    meteorShower(Math.min(8 + (e.count || 1) * 2, 20), true);
    const hide = banner('disaster', 'BENCANA BESAR!', `${user} kirim ${sanitize(e.gift, 20) || 'hadiah'}`, 'Hujan meteor!', '☄️');
    officer.head.material = angryMat; setTimeout(() => { hide(); officer.head.material = skinMat; }, 3500);
  } else if (e.type === 'like') {
    likes += e.count || 1; while (likes >= 30) { likes -= 30; confetti(40); }
  } else if (e.type === 'viewers') { viewers = e.count; hudQueue(); }
}

/* ---------- loop render ---------- */
let last = performance.now(), time = 0;
renderer.setAnimationLoop(() => {
  const now = performance.now(), dt = Math.min((now - last) / 1000, 0.1); last = now; time += dt;
  for (const c of citizens.slice()) updCitizen(c, dt, time);
  updProps(dt, time);
  for (let i = meteors.length - 1; i >= 0; i--) {
    const s = meteors[i], p = s.m.position; p.x += 8 * dt; p.y -= 16 * dt; p.z += 4 * dt;
    if (Math.random() < 0.6) burst(p.x, p.y, p.z, [0xffa84a, 0xff6a1a], 1, 0.6, 0.5);
    if (p.y <= 0.3) { explode(p.x, p.z, s.big); scene.remove(s.m); meteors.splice(i, 1); }
  }
  for (let i = parts.length - 1; i >= 0; i--) {
    const q = parts[i]; q.vy -= 12 * dt; q.m.position.x += q.vx * dt; q.m.position.y += q.vy * dt; q.m.position.z += q.vz * dt;
    q.life -= dt; q.m.scale.setScalar(Math.max(q.life / q.max, 0.01));
    if (q.life <= 0 || q.m.position.y < 0) { scene.remove(q.m); parts.splice(i, 1); }
  }
  if (floodT >= 0) { floodT += dt; const k = Math.sin(Math.PI * Math.min(floodT / 7, 1)); water.position.y = -1 + 1.45 * k + Math.sin(time * 3) * 0.04 * k; if (floodT > 7) { floodT = -1; water.position.y = -1; } }
  tint = Math.max(0, tint - dt * 0.25);
  scene.background.copy(SKY).lerp(RED, tint * 0.6); scene.fog.color.copy(scene.background);
  if (officerTalk) officer.head.position.y = 1.72 + Math.abs(Math.sin(time * 14)) * 0.04; else officer.head.position.y = 1.72;
  shakeT = Math.max(0, shakeT - dt); if (shakeT === 0) shakeA = 0;
  const sh = shakeT > 0 ? shakeA : 0;
  camera.position.set(CAM.x + Math.sin(time * 0.4) * 0.25 + rnd(-sh, sh), CAM.y + rnd(-sh, sh), CAM.z);
  camera.lookAt(LOOK); renderer.render(scene, camera);
});

/* ---------- menu mulai ---------- */
const store = { get: (k) => { try { return localStorage.getItem(k); } catch (_) { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch (_) {} } };
$('url').value = store.get('ttUser') || '';
async function begin() {
  $('menu').style.display = 'none';
  try { await navigator.wakeLock?.request('screen'); } catch (_) {}
}
$('bDemo').onclick = () => { begin(); $('vw').textContent = '● demo'; startDemo(onEvent); };
$('relay').value = store.get('relayUrl') || '';
$('bLive').onclick = () => {
  const user = $('url').value.trim().replace(/^@/, ''), custom = $('relay').value.trim();
  const embedded = !!(window.Capacitor && window.Capacitor.isPluginAvailable && window.Capacitor.isPluginAvailable('CapacitorNodeJS'));
  if (!user) { $('st').textContent = 'Isi username TikTok yang sedang LIVE'; return; }
  if (!custom && !embedded) { $('st').textContent = 'APK ini tanpa Node tertanam: isi alamat relay (ws://…) atau pakai Mode Demo'; return; }
  store.set('ttUser', user); store.set('relayUrl', custom); begin();
  connectRelay(custom || 'ws://127.0.0.1:8080', (e) => { if (e.type === 'status') $('vw').textContent = `● ${e.text}`; else onEvent(e); },
    (s) => { if (s !== 'mesin siap') $('vw').textContent = `● ${s}`; }, { type: 'connect', user });
};
Object.assign(window, { onEvent }); // untuk uji manual di konsol: onEvent({type:'chat',user:'Tes',text:'mau jadi raja'})
