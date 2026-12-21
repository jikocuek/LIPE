// Kota penuh: gedung, lalu lintas, dan kerumunan (instanced agar ringan di HP)
import * as THREE from 'three';
const rnd = (a, b) => a + Math.random() * (b - a);
const COL = [0xe63946, 0x4361ee, 0x2a9d8f, 0xf4a261, 0x9d4edd, 0xf72585, 0xffb703, 0x577590];
const MAX = 90, BASE = 12;

export function makeCity(scene, winTex) {
  const O = new THREE.Object3D(), C = new THREE.Color();
  const inst = (geo, n, mat = new THREE.MeshLambertMaterial()) => {
    const m = new THREE.InstancedMesh(geo, mat, n); m.frustumCulled = false; scene.add(m); return m;
  };
  const cube = (w, h, d, y = 0) => new THREE.BoxGeometry(w, h, d).translate(0, y, 0);
  const paint = (m, i, c) => m.setColorAt(i, C.setHex(c));

  // cakrawala di belakang gerbang + ruko di tepi jalan
  const towers = inst(cube(1, 1, 1, 0.5), 96, new THREE.MeshLambertMaterial({ map: winTex }));
  for (let i = 0; i < 96; i++) {
    if (i < 72) { O.position.set((i % 12 - 5.5) * 3.8 + rnd(-0.6, 0.6), 0, -26 - Math.floor(i / 12) * 4.6); O.scale.set(rnd(2, 3), rnd(3, 7) + Math.floor(i / 12) * 1.3, rnd(2, 3)); }
    else { const k = i - 72; O.position.set(k % 2 ? 9 : -9, 0, 5 - Math.floor(k / 2) * 2.4); O.scale.set(1.4, rnd(1.4, 2.6), 2); }
    O.updateMatrix(); towers.setMatrixAt(i, O.matrix); paint(towers, i, COL[(i * 5) % 8]);
  }

  // mobil di jalan lintang
  const body = inst(cube(1.7, 0.55, 0.85, 0.45), 10), roof = inst(cube(0.9, 0.42, 0.8, 0.9), 10);
  const cars = Array.from({ length: 10 }, (_, i) => ({ x: -22 + i * 4.6, lane: i % 2, v: 0 }));
  cars.forEach((_, i) => { paint(body, i, COL[i % 8]); paint(roof, i, 0xeaf4ff); });
  for (const z of [-21.8, -23.4]) { const r = new THREE.Mesh(cube(48, 0.04, 1.5), new THREE.MeshLambertMaterial({ color: 0x565b66 })); r.position.set(0, 0.02, z); scene.add(r); }

  // pejalan kaki: jumlahnya mengikuti penonton
  const torso = inst(cube(0.46, 0.55, 0.3, 0.27), MAX), head = inst(new THREE.SphereGeometry(0.22, 10, 8).translate(0, 0.22, 0), MAX);
  const legs = [inst(cube(0.17, 0.55, 0.2, -0.27), MAX), inst(cube(0.17, 0.55, 0.2, -0.27), MAX)];
  const arms = [inst(cube(0.13, 0.5, 0.15, -0.23), MAX), inst(cube(0.13, 0.5, 0.15, -0.23), MAX)];
  const peds = Array.from({ length: MAX }, (_, i) => {
    const across = i % 3 === 2, dir = Math.random() < 0.5 ? -1 : 1;
    paint(torso, i, COL[i % 8]); paint(head, i, [0xf2c9a0, 0xd9a272, 0x9c6b43][i % 3]);
    for (const a of arms) paint(a, i, COL[i % 8]);
    for (const l of legs) paint(l, i, 0x2b3150);
    return { across, dir, x: across ? rnd(-14, 14) : (i % 2 ? 1 : -1) * rnd(6.6, 8), z: across ? rnd(-20.8, -20) : rnd(-18, 5), v: rnd(0.6, 1.5), ph: rnd(0, 6), s: 0 };
  });
  const root = new THREE.Matrix4(), local = new THREE.Matrix4(), P = new THREE.Object3D();
  const part = (mesh, i, x, y, rx) => { P.position.set(x, y, 0); P.rotation.set(rx, 0, 0); P.updateMatrix(); mesh.setMatrixAt(i, local.multiplyMatrices(root, P.matrix)); };

  return function update(dt, t, viewers) {
    const want = Math.min(MAX, BASE + (viewers || 0));
    peds.forEach((p, i) => {
      p.s = THREE.MathUtils.damp(p.s, i < want ? 1 : 0, 4, dt);
      const step = p.v * p.dir * dt;
      if (p.across) { p.x += step; if (Math.abs(p.x) > 14) p.dir = -Math.sign(p.x); }
      else { p.z += step; if (p.z > 5 || p.z < -18) p.dir = p.z > 5 ? -1 : 1; }
      p.ph += p.v * dt * 5.5;
      const sw = Math.sin(p.ph) * 0.65;
      O.position.set(p.x, Math.abs(Math.cos(p.ph)) * 0.07, p.z);
      O.rotation.set(0.05, p.across ? p.dir * Math.PI / 2 : p.dir > 0 ? 0 : Math.PI, Math.sin(p.ph) * 0.04);
      O.scale.setScalar(p.s); O.updateMatrix(); root.copy(O.matrix);
      part(torso, i, 0, 0.55, 0); part(head, i, 0, 1.12, Math.sin(p.ph * 2) * 0.06);
      for (let j = 0; j < 2; j++) { const s = j ? -1 : 1; part(legs[j], i, -s * 0.12, 0.57, sw * s); part(arms[j], i, -s * 0.31, 1.07, -sw * s); }
    });
    for (const m of [torso, head, ...legs, ...arms]) m.instanceMatrix.needsUpdate = true;
    cars.forEach((c, i) => {
      const dir = c.lane ? -1 : 1;
      c.v = THREE.MathUtils.damp(c.v, 3.2 + c.lane + Math.sin(t * 0.3 + c.lane) * 0.8, 2, dt);
      c.x += c.v * dir * dt; if (c.x * dir > 23) c.x = -23 * dir;
      O.position.set(c.x, Math.sin(t * 11 + i) * 0.012, c.lane ? -23.4 : -21.8); O.rotation.set(0, 0, 0); O.scale.setScalar(1); O.updateMatrix();
      body.setMatrixAt(i, O.matrix); roof.setMatrixAt(i, O.matrix);
    });
    body.instanceMatrix.needsUpdate = roof.instanceMatrix.needsUpdate = true;
  };
}
