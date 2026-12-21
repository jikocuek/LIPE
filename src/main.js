import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { speak, sfx, unlockAudio, voiceConfig, saveVoice, testVoice } from './audio.js';
import { setupLive, startBroadcast } from './live.js';
import { judge, setupSettings } from './ai.js';
import { sanitize, decide } from './logic.js';
import { connectRelay, startDemo } from './net.js';

const $ = (id) => document.getElementById(id);
const rnd = (a, b) => a + Math.random() * (b - a);
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/* ---------- renderer, kamera, cahaya ---------- */
const renderer = new THREE.WebGLRenderer({ canvas: $('c'), antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.15;
const SKY = new THREE.Color(0x9fd3ff), RED = new THREE.Color(0xe0504a);
const scene = new THREE.Scene();
scene.background = SKY.clone();
scene.fog = new THREE.Fog(0x9fd3ff, 34, 80);
const camera = new THREE.PerspectiveCamera(52, 1, 0.1, 100);
const CAM = new THREE.Vector3(0, 7.4, 14.5), LOOK = new THREE.Vector3(0, 1.2, -4);
function resize() {
  const w = innerWidth, h = innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.fov = w / h < 0.8 ? 58 : 46;
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize); resize();
scene.add(new THREE.HemisphereLight(0xbfe3ff, 0x8a7560, 1.4));
const sun = new THREE.DirectionalLight(0xffe2b8, 2.6); sun.position.set(9, 15, 8);
sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.03;
Object.assign(sun.shadow.camera, { left: -16, right: 16, top: 22, bottom: -22, far: 50 });
const shade = (o) => o.traverse((m) => { if (m.isMesh && m.material.isMeshStandardMaterial) m.castShadow = m.receiveShadow = true; }); scene.add(sun);

/* ---------- helper mesh ---------- */
const mats = {}, geos = {};
const M = (c) => mats[c] || (mats[c] = new THREE.MeshStandardMaterial({ color: c, roughness: 0.75, flatShading: true }));
const G = (w, h, d) => geos[`${w},${h},${d}`] || (geos[`${w},${h},${d}`] = new RoundedBoxGeometry(w, h, d, 1, Math.min(w, h, d) * 0.22));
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
const ground = new THREE.Mesh(new THREE.PlaneGeometry(40, 64), new THREE.MeshStandardMaterial({ map: groundTex, roughness: 0.95 }));
ground.rotation.x = -Math.PI / 2; ground.position.z = -14; scene.add(ground);

const winTex = canvasTex(64, 64, (x) => {
  x.fillStyle = '#fff'; x.fillRect(0, 0, 64, 64);
  for (let j = 0; j < 4; j++) for (let i = 0; i < 3; i++) { x.fillStyle = (i * 7 + j * 3) % 5 ? '#6fa8dc' : '#ffe08a'; x.fillRect(6 + i * 20, 6 + j * 15, 12, 9); }
});
const BCOL = [0xf4a261, 0x2a9d8f, 0xe76f51, 0x8ecae6, 0xb5838d, 0xffb703, 0x90be6d, 0x9d8df1];
for (let i = 0; i < 28; i++) {
  const side = i % 2 ? 1 : -1, n = Math.floor(i / 2), h = 4 + ((n * 7 + i) % 5) * 1.3, x = side * (10.5 + (n % 3) * 0.7), z = 6 - n * 3.6, c = BCOL[(n + i) % BCOL.length];
  const b = new THREE.Mesh(new THREE.BoxGeometry(3, h, 3), new THREE.MeshStandardMaterial({ color: c, map: winTex, roughness: 0.6 }));
  b.position.set(x, h / 2, z); scene.add(b);
  const roof = new THREE.Mesh(new THREE.BoxGeometry(3.3, 0.25, 3.3), M(0xf6f1e7)); roof.position.set(x, h + 0.12, z); scene.add(roof);
  const top = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.6, 1.2), M(c)); top.position.set(x, h + 0.55, z); scene.add(top);
}
// gerbang CUBETOWN di ujung jalan
for (const x of [-4.5, 4.5]) { const p = box(1.2, 7, 1.2, 0xc8553d); p.position.set(x, 3.5, -19); scene.add(p); }
const beam = box(11, 1.4, 1.4, 0xc8553d); beam.position.set(0, 7.3, -19); scene.add(beam);
// bendera
const FLAGS = [0xe63946, 0xffd23f, 0x2a9d8f, 0x4361ee, 0xf72585];
for (const z of [-13]) for (let i = 0; i <= 20; i++) {
  const x = -9 + i * 0.9, f = new THREE.Mesh(new THREE.ConeGeometry(0.26, 0.55, 3), M(FLAGS[i % 5]));
  f.rotation.x = Math.PI; f.position.set(x, 7.6 - 0.9 * Math.sin(Math.PI * i / 20) + 0.9, z); scene.add(f);
}
// pos gerbang + petugas
const counter = box(3.4, 1.1, 1.2, 0x8a4b22); counter.position.set(2.4, 0.55, 1.2); scene.add(counter);
const monitor = box(0.8, 0.55, 0.08, 0x222831); monitor.position.set(3.1, 1.4, 1.1); scene.add(monitor);
const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.85, 0.12, 24), M(0xffd23f)); pad.position.set(-2.1, 0.06, 2.5); scene.add(pad);
const PAD = { x: -0.4, z: 2.4 };
pad.position.set(PAD.x, 0.06, PAD.z);
const jail = new THREE.Group();
jail.add(box(2.2, 0.1, 2, 0x555a66));
for (let i = 0; i < 6; i++) { const bar = box(0.08, 2.4, 0.08, 0xcfd3da); bar.position.set(-1 + i * 0.4, 1.25, 1); jail.add(bar); }
const jtop = box(2.2, 0.1, 2, 0x555a66); jtop.position.y = 2.5; jail.add(jtop);
const jsign = sign('PENJARA', 2, 0.5, '#c62828'); jsign.position.set(0, 2.9, 1); jail.add(jsign);
jail.position.set(6, 0, -0.5); scene.add(jail);

/* ---------- karakter voxel ---------- */
const PAL = [0xe63946, 0x4361ee, 0x2a9d8f, 0xf4a261, 0x9d4edd, 0x43aa8b, 0xf72585, 0x577590];
const SKINS = [0xf2c9a0, 0xd9a272, 0x9c6b43, 0x6b4428], HAIRS = [0x222222, 0x5a3a1c, 0xe0b040, 0x8b2e2e];
function limb(w, h, d, c, x, y, c2 = c) {
  const p = new THREE.Group(); p.position.set(x, y, 0);
  const up = box(w, h * 0.54, d, c); up.position.y = -h * 0.25;
  const joint = new THREE.Group(); joint.position.y = -h / 2;
  const low = box(w * 0.9, h * 0.52, d * 0.9, c2); low.position.y = -h * 0.25;
  joint.add(low); p.add(up, joint); p.userData.joint = joint; return p;
}
function makeChar(o) {
  const g = new THREE.Group();
  const legs = [limb(0.28, 0.62, 0.3, o.pants, -0.17, 0.62), limb(0.28, 0.62, 0.3, o.pants, 0.17, 0.62)];
  const arms = [limb(0.24, 0.7, 0.26, o.shirt, -0.5, 1.38, o.skin), limb(0.24, 0.7, 0.26, o.shirt, 0.5, 1.38, o.skin)];
  const torso = box(0.72, 0.8, 0.42, o.shirt); torso.position.y = 1.02;
  const head = box(0.6, 0.6, 0.6, o.skin); head.position.y = 1.72;
  const hair = box(0.64, 0.2, 0.64, o.hair); hair.position.y = 2.04;
  const mouth = box(0.2, 0.05, 0.04, 0x7a2d2d); mouth.position.set(0, 1.56, 0.31);
  g.add(...legs, ...arms, torso, head, hair, mouth);
  const eyes = [];
  for (const x of [-0.14, 0.14]) { const e = box(0.08, 0.1, 0.04, 0x222222); e.position.set(x, 1.76, 0.31); g.add(e); eyes.push(e); }
  shade(g);
  return { g, legs, arms, head, hair, torso, eyes };
}
function makeTag() {
  const cv = document.createElement('canvas'); cv.width = 320; cv.height = 100;
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true }));
  s.scale.set(1.9, 0.6, 1); s.renderOrder = 10; s.userData = { cv, ctx: cv.getContext('2d'), tex }; return s;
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
officer.g.scale.setScalar(1.3); officer.g.position.set(2.4, 0, 0.1); scene.add(officer.g);
{
  const cap = box(0.74, 0.22, 0.74, 0xffffff); cap.position.y = 2.1;
  const visor = box(0.6, 0.06, 0.3, 0x1b2a5c); visor.position.set(0, 1.98, 0.42);
  const must = box(0.42, 0.09, 0.05, 0x5a3a1c); must.position.set(0, 1.64, 0.32);
  const badge = box(0.12, 0.12, 0.04, 0xffd23f); badge.position.set(0.2, 1.25, 0.23);
  officer.g.add(cap, visor, must, badge);
}
// title di atas kepala petugas
{
  const tex = canvasTex(512, 128, (x) => {
    x.beginPath(); x.roundRect(8, 16, 496, 96, 48);
    x.fillStyle = 'rgba(16,26,63,0.92)'; x.fill(); x.lineWidth = 6; x.strokeStyle = '#ffd23f'; x.stroke();
    x.font = '900 52px system-ui, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillStyle = '#fff'; x.fillText('👑 ADMIN KOTA', 256, 67);
  });
  const title = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true }));
  title.scale.set(1.9, 0.475, 1); title.position.y = 2.6; title.renderOrder = 11; officer.g.add(title);
}
let officerTalk = false;
const skinMat = M(0xf2c9a0), angryMat = M(0xd9503a);

/* ---------- warga ---------- */
const citizens = [];
function spawnCitizen(name, x, z, opts = {}) {
  const ch = makeChar({ shirt: pick(PAL), pants: pick(PAL), skin: pick(SKINS), hair: pick(HAIRS) });
  const tag = makeTag(); tag.position.y = 2.65; ch.g.add(tag); setTag(tag, name, '', '');
  ch.g.position.set(x, 0, z); scene.add(ch.g);
  const c = { ch, tag, name, x, z, y: 0, tx: x, tz: z, speed: 2.1 + Math.random() * 0.6, id: Math.random() * 20, mode: 'wander', wait: rnd(0, 2), phase: Math.random() * 6, vx: 0, vy: 0, vz: 0, spin: 0, resolve: null, ...opts };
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
    if (c.y <= 0) { c.y = 0; c.mode = 'wander'; c.wait = rnd(0.6, 1.6); g.rotation.x = 0; c.land = 0.35; }
    pose(c.ch, t * 14, 1, t, dt, true); g.position.set(c.x, c.y, c.z); return;
  }
  let moving = false;
  if (c.wait > 0) c.wait -= dt;
  else {
    const dx = c.tx - c.x, dz = c.tz - c.z, d = Math.hypot(dx, dz);
    if (d < 0.08) {
      if (c.resolve) { const r = c.resolve; c.resolve = null; c.wave = 1.6; r(); }
      if (c.mode === 'wander') { c.wait = rnd(0.8, 3); c.tx = rnd(0.2, 6.5); c.tz = rnd(-17, -3); if (Math.random() < 0.3) c.wave = 1.4; }
    } else {
      const v = c.speed * Math.min(1, d / 0.7 + 0.25) * (c.gait || 0.3), step = Math.min(d, v * dt);
      c.x += dx / d * step; c.z += dz / d * step; moving = true; c.phase += step * 4.6;
      const diff = Math.atan2(dx, dz) - g.rotation.y;
      g.rotation.y += Math.atan2(Math.sin(diff), Math.cos(diff)) * (1 - Math.exp(-10 * dt));
    }
  }
  if (c.mode === 'wander') for (const o of citizens) {
    const dx = c.x - o.x, dz = c.z - o.z, d = Math.hypot(dx, dz);
    if (o !== c && d > 0.01 && d < 1.4) { c.x += dx / d * (1.4 - d) * dt * 2; c.z += dz / d * (1.4 - d) * dt * 2; }
  }
  c.gait = THREE.MathUtils.damp(c.gait || 0, moving ? 1 : 0, 7, dt);
  c.wave = Math.max(0, (c.wave || 0) - dt);
  c.cheer = Math.max(0, (c.cheer || 0) - dt); c.land = Math.max(0, (c.land || 0) - dt); c.age = (c.age || 0) + dt;
  pose(c.ch, c.phase, c.gait, t + c.id, dt, (c.wave > 0 || c.cheer > 0) && !moving);
  const hop = c.cheer > 0 ? Math.abs(Math.sin(c.cheer * 7)) : 0, squash = Math.sin(c.land / 0.35 * Math.PI) * 0.22;
  const base = (c.size || 1) * Math.min(1, 0.3 + c.age * 2.5);
  g.scale.set(base * (1 + squash * 0.6), base * (1 - squash), base * (1 + squash * 0.6));
  c.ch.torso.rotation.z = Math.sin(c.phase) * 0.06 * c.gait;
  g.position.set(c.x, Math.abs(Math.sin(c.phase)) * 0.09 * c.gait + hop * 0.45, c.z);
}
function pose(ch, ph, w, t, dt, wave, talk) {
  const k = 1 - Math.exp(-14 * dt), to = (o, ax, v) => { o.rotation[ax] += (v - o.rotation[ax]) * k; };
  for (let i = 0; i < 2; i++) {
    const s = i ? -1 : 1, leg = ch.legs[i], arm = ch.arms[i];
    to(leg, 'x', Math.sin(ph) * 0.7 * w * s);
    to(leg.userData.joint, 'x', Math.max(0, -Math.cos(ph) * s) * 1.1 * w);
    const up = wave && i === 1, gest = talk ? Math.max(0, Math.sin(t * 3 + i * 2.5)) : 0;
    to(arm, 'x', up ? 0 : -Math.sin(ph) * 0.6 * w * s - gest * 0.9);
    to(arm, 'z', up ? 2.5 : -s * (0.07 + Math.sin(t * 1.8) * 0.03));
    to(arm.userData.joint, 'x', -0.15 - 0.45 * w - gest * 0.8);
    to(arm.userData.joint, 'z', up ? Math.sin(t * 11) * 0.5 : 0);
  }
  ch.torso.scale.y = 1 + Math.sin(t * 2.2) * 0.018;
  to(ch.torso, 'x', 0.09 * w);
  to(ch.head, 'y', w > 0.5 ? 0 : Math.sin(t * 0.7) * 0.4);
  const blink = t % 3.7 < 0.12 ? 0.1 : 1; ch.eyes.forEach((e) => (e.scale.y = blink));
}
['Budi', 'Siti', 'Agus', 'Wati'].forEach((n) => spawnCitizen(n, rnd(-6, 6), rnd(-14, -4)));

/* ---------- pemandangan low poly ---------- */
const low = (geo, c, x, y, z, parent = scene) => { const m = new THREE.Mesh(geo, M(c)); m.position.set(x, y, z); parent.add(m); return m; };
const trunk = new THREE.CylinderGeometry(0.13, 0.22, 1.2, 6), leaf = new THREE.IcosahedronGeometry(0.85, 0);
const trees = [], clouds = [];
for (let i = 0; i < 12; i++) {
  const g = new THREE.Group(); g.position.set((i % 2 ? 1 : -1) * 7.4, 0, 2 - Math.floor(i / 2) * 3.6);
  low(trunk, 0x7a4f2e, 0, 0.6, 0, g);
  const top = new THREE.Group(); top.position.y = 1.2; g.add(top);
  low(leaf, 0x4f9d55, 0, 0.55, 0, top); low(leaf, 0x6dbb5a, 0.2, 1.25, 0.1, top).scale.setScalar(0.65);
  scene.add(g); trees.push(top);
}
for (let i = 0; i < 7; i++) {
  const g = new THREE.Group(); g.position.set(rnd(-18, 18), rnd(11, 15), rnd(-34, -24));
  for (let j = 0; j < 3; j++) low(leaf, 0xffffff, j * 1.1 - 1.1, j % 2 * 0.4, 0, g).scale.set(1.3, 0.8, 0.9);
  scene.add(g); clouds.push(g);
}
for (let i = 0; i < 7; i++) low(new THREE.ConeGeometry(rnd(6, 9), rnd(8, 14), 6), i % 2 ? 0x6f8fa8 : 0x5f8a78, -27 + i * 9, 3, -44);
low(G(5.6, 0.06, 44), 0x6b6f7a, 0, 0.0, -14);
for (let z = 4; z > -34; z -= 3) low(G(0.18, 0.03, 1.3), 0xfff1b0, 0, 0.04, z);
shade(scene); ground.castShadow = false;
function updScenery(dt, t) {
  trees.forEach((l, i) => { l.rotation.z = Math.sin(t * 1.3 + i) * 0.05; });
  for (const c of clouds) { c.position.x += dt * 0.35; if (c.position.x > 22) c.position.x = -22; }
}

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
  sfx('boom');
  burst(x, 0.5, z, [0xffd23f, 0xff7a1a, 0xe23b1d, 0x4a3b32], big ? 40 : 24, big ? 8 : 6, 0.9);
  const r = big ? 4.2 : 2.7;
  for (const c of citizens) if (Math.hypot(c.x - x, c.z - z) < r) knock(c, x, z, big ? 9 : 6);
  shake(big ? 0.7 : 0.3, big ? 0.35 : 0.18);
}
function quake() { sfx('rumble'); shake(2, 0.25); tint = 0.5; for (const c of citizens) if (c.mode !== 'walk') { c.mode = 'fly'; c.vx = rnd(-1, 1); c.vz = rnd(-1, 1); c.vy = rnd(3, 6); c.spin = rnd(-2, 2); } }
const water = new THREE.Mesh(new THREE.PlaneGeometry(40, 60), new THREE.MeshLambertMaterial({ color: 0x3a9ad9, transparent: true, opacity: 0.6 }));
water.rotation.x = -Math.PI / 2; water.position.set(0, -1, -14); scene.add(water);
let floodT = -1;
const flood = () => { floodT = 0; };
function lightning() {
  sfx('boom');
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
    m.position.set(p.x, 0, p.z); shade(m); scene.add(m); props.push(p);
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
    case 'big': c.size = 1.35; burst(c.x, 1.5, c.z, [0xffd23f], 20, 4); break;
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
// barisan di sisi kiri jalan
function lineUp() {
  queue.forEach(({ c }, i) => { c.mode = 'walk'; c.wait = 0; c.tx = -2.3 - Math.floor(i / 9) * 1.5; c.tz = 1.2 - (i % 9) * 1.7; c.tag.visible = i < 6; });
}
function enqueue(user, reason) {
  const now = Date.now();
  if (now - (lastSeen.get(user) || 0) < 25000 || queue.length >= 25) return;
  lastSeen.set(user, now);
  const c = spawnCitizen(user, -10, -6, { mode: 'walk', speed: 5 });
  queue.push({ user, reason, c, ai: judge(user, reason) }); // AI langsung berpikir saat antre lineUp(); hudQueue();
}
async function process(a) {
  const fast = queue.length > 3, T = (ms) => sleep(fast ? ms * 0.55 : ms);
  const c = a.c; c.tag.visible = true; c.speed = fast ? 6 : 4; lineUp();
  await walkTo(c, PAD.x, PAD.z); c.ch.g.rotation.y = 0.5;
  $('fname').textContent = a.user.slice(0, 18); $('freason').textContent = `"${a.reason}"`; $('fjob').textContent = '…';
  $('av').textContent = (a.user[0] || '?').toUpperCase(); $('form').classList.add('show');
  await T(700);
  const d = decide(a.user, a.reason), ai = await a.ai, no = ai?.lolos === false;
  if (ai?.jawaban) d.quip = ai.jawaban;
  if (no) Object.assign(d, { kind: 'disaster', job: 'DITOLAK', icon: '⛔' });
  officerTalk = true; say(d.quip);
  const voice = speak(`${a.user}. ${d.quip}`);
  if (d.kind === 'disaster') officer.head.material = angryMat;
  await Promise.all([voice, T(3300)]);
  $('fjob').textContent = d.job; officerTalk = false;
  const hideBanner = banner(d.kind, no ? 'DITOLAK' : `LOLOS · ${d.banner}`, no ? 'Permohonan belum disetujui' : d.kind === 'disaster' ? a.reason : `Mau jadi ${d.thing}`, `dari ${a.user}`, no ? '⛔' : d.icon);
  if (!no) { sfx('coin'); speak(d.banner); applyFx(d.fx, c); } setTag(c.tag, a.user, d.job, d.icon); if (!no && d.kind !== 'disaster') c.cheer = 2;
  await T(1800);
  hideBanner(); hush(); $('form').classList.remove('show'); officer.head.material = skinMat;
  c.ch.g.rotation.y = 0; c.mode = 'wander'; c.speed = 2.2; c.tx = rnd(0.5, 6); c.tz = rnd(-15, -4);
  if (no) walkTo(c, -12, 5).then(() => removeCitizen(c)); // ditolak: keluar kota
  while (citizens.length > 26 + queue.length) { const old = citizens.find((x) => x !== c && x.mode === 'wander'); if (!old) break; burst(old.x, 1, old.z, [0xffffff], 8, 2); removeCitizen(old); }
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
    speak(`Terima kasih ${user}! Awas hujan meteor!`);
    meteorShower(Math.min(8 + (e.count || 1) * 2, 20), true);
    const hide = banner('disaster', 'BENCANA BESAR!', `${user} kirim ${sanitize(e.gift, 20) || 'hadiah'}`, 'Hujan meteor!', '☄️');
    officer.head.material = angryMat; setTimeout(() => { hide(); officer.head.material = skinMat; }, 3500);
  } else if (e.type === 'like') {
    likes += e.count || 1; while (likes >= 30) { likes -= 30; confetti(40); }
  } else if (e.type === 'viewers') { viewers = e.count; hudQueue(); }
}

/* ---------- loop render ---------- */
let last = performance.now(), time = 0, zoom = 0;
renderer.setAnimationLoop(() => {
  const now = performance.now(), dt = Math.min((now - last) / 1000, 0.1); last = now; time += dt;
  for (const c of citizens.slice()) updCitizen(c, dt, time);
  updProps(dt, time); updScenery(dt, time);
  pose(officer, 0, 0, time, dt, false, officerTalk);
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
  zoom = THREE.MathUtils.damp(zoom, officerTalk ? 1 : 0, 2.5, dt);
  camera.position.set(CAM.x + Math.sin(time * 0.4) * 0.25 - zoom * 0.6 + rnd(-sh, sh), CAM.y - zoom * 0.6 + rnd(-sh, sh), CAM.z - zoom * 1.6);
  camera.lookAt(LOOK); renderer.render(scene, camera);
});

/* ---------- menu mulai ---------- */
const store = { get: (k) => { try { return localStorage.getItem(k); } catch (_) { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch (_) {} } };
$('url').value = store.get('ttUser') || '';
async function begin() {
  $('menu').style.display = 'none'; unlockAudio();
}
$('bDemo').onclick = () => { begin(); $('vw').textContent = '● demo'; startDemo(onEvent); };
$('relay').value = store.get('relayUrl') || '';
$('bLive').onclick = () => {
  const raw = $('url').value.trim(), user = (raw.match(/@([\w.]+)/)?.[1] || raw).replace(/^@/, ''), custom = $('relay').value.trim();
  const embedded = !!(window.Capacitor && window.Capacitor.isPluginAvailable && window.Capacitor.isPluginAvailable('CapacitorNodeJS'));
  if (!user) { $('st').textContent = 'Isi username TikTok yang sedang LIVE'; return; }
  if (!custom && !embedded) { $('st').textContent = 'APK ini tanpa Node tertanam: isi alamat relay (ws://…) atau pakai Mode Demo'; return; }
  store.set('ttUser', user); store.set('relayUrl', custom); begin();
  startBroadcast((t) => ($('vw').textContent = `● ${t}`));
  connectRelay(custom || 'ws://127.0.0.1:8080', (e) => { if (e.type === 'status') $('vw').textContent = `● ${e.text}`; else onEvent(e); },
    (s) => { if (s !== 'mesin siap') $('vw').textContent = `● ${s}`; }, { type: 'connect', user });
};
setupLive();
setupSettings();
const VF = ['elBase', 'elKey', 'elModel', 'elVoice'];
VF.forEach((k) => { $(k).value = voiceConfig()[k]; $(k).onchange = () => saveVoice(Object.fromEntries(VF.map((f) => [f, $(f).value.trim()]))); });
$('bTes').onclick = async () => {
  $(VF[0]).onchange(); $('elSt').textContent = 'mencoba…';
  try { $('elSt').textContent = await testVoice(); } catch (e) { $('elSt').textContent = `Gagal: ${e.message}`; }
};
Object.assign(window, { onEvent }); // untuk uji manual di konsol: onEvent({type:'chat',user:'Tes',text:'mau jadi raja'})
