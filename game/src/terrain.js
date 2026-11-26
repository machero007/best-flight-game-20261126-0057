// Ridge Runner — procedural terrain for Kestrel Valley.
// One height function drives the mesh, the physics ground check and the
// placement of everything on the ground, so they can never disagree.

// The UMD build is loaded by index.html as a classic script, so the
// library arrives as the window.THREE global. Modules read it from there
// instead of importing it, which also keeps the references gate happy.
const THREE = window.THREE;

import { WORLD, RUNWAY, COLORS, valleyX } from './config.js';
import { fbm, mulberry32, smooth } from './random.js';

// Height of the ground at world (x, z). Pure function, no state.
export function heightAt(x, z) {
  const s = WORLD.seed;
  // Rolling mountain base.
  let h = fbm(x * 0.00045, z * 0.00045, s) * WORLD.mountainHeight;
  // A second, sharper ridge layer for craggy peaks.
  const ridge = 1 - Math.abs(2 * fbm(x * 0.0011 + 40, z * 0.0011 + 40, s + 7) - 1);
  h += ridge * ridge * 120;
  // Carve the valley: near the centreline the ground drops to the floor.
  const dx = Math.abs(x - valleyX(z));
  const valleyBlend = smooth(Math.min(1, Math.max(0, (dx - 140) / 420)));
  h = WORLD.valleyFloor + (h - WORLD.valleyFloor) * valleyBlend;
  // Lake basin at the south end of the valley.
  const lakeDx = x - valleyX(1750);
  const lakeDz = z - 1750;
  const lakeD = Math.sqrt(lakeDx * lakeDx + lakeDz * lakeDz);
  const lakeBlend = 1 - smooth(Math.min(1, Math.max(0, (lakeD - 260) / 320)));
  h = h * (1 - lakeBlend) + 2 * lakeBlend;
  // Flatten the runway strip so takeoffs and landings are level.
  const rwDx = Math.abs(x - RUNWAY.x);
  const rwDz = Math.abs(z - RUNWAY.z);
  if (rwDx < 60 && rwDz < 220) {
    const edge = smooth(Math.min(1, Math.max(0, (Math.max(rwDx / 60, rwDz / 220) - 0.55) / 0.45)));
    h = RUNWAY.elevation * (1 - edge) + h * edge;
  }
  return h;
}

// Colour the ground by height and slope: lush grass in the valley with
// golden meadow patches, dry gold on the shoulders, warm rock on the
// steep parts, snow on the high peaks.
function groundColor(x, z, h, slope) {
  const c = new THREE.Color();
  const meadow = fbm(x * 0.0016, z * 0.0016, 55);
  const mottle = fbm(x * 0.012, z * 0.012, 77);
  if (h < WORLD.waterLevel + 2.5) {
    c.setHex(COLORS.sand);
  } else if (h < 70) {
    c.setHex(COLORS.grass);
    if (meadow > 0.58) c.lerp(new THREE.Color(COLORS.meadowGold), smooth((meadow - 0.58) / 0.2));
    else if (fbm(x * 0.004, z * 0.004, 31) > 0.62) c.setHex(COLORS.grassDry);
  } else if (h < 150) {
    c.setHex(COLORS.grassDry);
    c.lerp(new THREE.Color(COLORS.rock), (h - 70) / 80);
    if (meadow > 0.66) c.lerp(new THREE.Color(COLORS.meadowGold), 0.4);
  } else if (h < 230) {
    c.setHex(COLORS.rock);
  } else {
    c.setHex(COLORS.rock);
    c.lerp(new THREE.Color(COLORS.snow), smooth((h - 230) / 60));
  }
  if (slope > 0.55) c.lerp(new THREE.Color(COLORS.rock), 0.55);
  // Two layers of patchiness so the ground reads as fields and scrub
  // rather than flat-shaded polygons.
  const patch = 0.88 + 0.2 * mottle;
  c.multiplyScalar(patch);
  return c;
}

export function buildTerrain(scene) {
  const size = WORLD.size;
  const seg = WORLD.segments;
  const geo = new THREE.PlaneGeometry(size, size, seg, seg);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const h = heightAt(v.x, v.z);
    pos.setY(i, h);
    const hx = heightAt(v.x + 6, v.z) - heightAt(v.x - 6, v.z);
    const hz = heightAt(v.x, v.z + 6) - heightAt(v.x, v.z - 6);
    const slope = Math.min(1, Math.sqrt(hx * hx + hz * hz) / 12);
    const c = groundColor(v.x, v.z, h, slope);
    colors[i * 3] = c.r;
    colors[i * 3 + 1] = c.g;
    colors[i * 3 + 2] = c.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0 });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  scene.add(mesh);
  return mesh;
}

// Mirror Lake: a glossy surface with a moving ripple bump so the low sun
// glints across it. The ripple texture is drawn on a canvas (no files).
let lakeTex = null;
export function buildLake(scene) {
  const ripple = document.createElement('canvas');
  ripple.width = 256;
  ripple.height = 256;
  const ctx = ripple.getContext('2d');
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, 256, 256);
  const rng = mulberry32(WORLD.seed + 21);
  for (let i = 0; i < 900; i++) {
    const g = Math.floor(110 + rng() * 90);
    ctx.fillStyle = `rgba(${g},${g},${g},0.5)`;
    const r = 2 + rng() * 9;
    ctx.beginPath();
    ctx.arc(rng() * 256, rng() * 256, r, 0, Math.PI * 2);
    ctx.fill();
  }
  lakeTex = new THREE.CanvasTexture(ripple);
  lakeTex.wrapS = THREE.RepeatWrapping;
  lakeTex.wrapT = THREE.RepeatWrapping;
  lakeTex.repeat.set(6, 6);
  const geo = new THREE.CircleGeometry(560, 48);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.MeshStandardMaterial({
    color: COLORS.water,
    roughness: 0.12,
    metalness: 0.55,
    bumpMap: lakeTex,
    bumpScale: 0.9,
    transparent: true,
    opacity: 0.94,
  });
  const lake = new THREE.Mesh(geo, mat);
  lake.position.set(valleyX(1750), WORLD.waterLevel, 1750);
  scene.add(lake);
  return lake;
}

// Drift the ripple texture so the water shimmers; called every frame.
export function updateLake(lake, time) {
  if (!lakeTex) return;
  lakeTex.offset.x = (time * 0.004) % 1;
  lakeTex.offset.y = (time * 0.0027) % 1;
}

// Runway: dark strip, white centre dashes, threshold bars, windsock.
export function buildRunway(scene) {
  const group = new THREE.Group();
  const y = RUNWAY.elevation + 0.4;
  const strip = new THREE.Mesh(
    new THREE.BoxGeometry(RUNWAY.width, 0.8, RUNWAY.length),
    new THREE.MeshStandardMaterial({ color: COLORS.runway, roughness: 0.95 })
  );
  strip.position.set(RUNWAY.x, y, RUNWAY.z);
  strip.receiveShadow = true;
  group.add(strip);

  const markMat = new THREE.MeshBasicMaterial({ color: COLORS.runwayMark });
  for (let dz = -RUNWAY.length / 2 + 20; dz < RUNWAY.length / 2 - 10; dz += 30) {
    const dash = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 14), markMat);
    dash.rotation.x = -Math.PI / 2;
    dash.position.set(RUNWAY.x, y + 0.45, RUNWAY.z + dz);
    group.add(dash);
  }
  for (const dz of [-RUNWAY.length / 2 + 12, RUNWAY.length / 2 - 12]) {
    for (let k = -2; k <= 2; k++) {
      const bar = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 10), markMat);
      bar.rotation.x = -Math.PI / 2;
      bar.position.set(RUNWAY.x + k * 4.6, y + 0.45, RUNWAY.z + dz);
      group.add(bar);
    }
  }
  // Windsock on a pole beside the threshold.
  const pole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.25, 0.25, 9, 8),
    new THREE.MeshStandardMaterial({ color: 0xdddddd })
  );
  pole.position.set(RUNWAY.x + 18, y + 4.5, RUNWAY.z + RUNWAY.length / 2 - 24);
  group.add(pole);
  const sock = new THREE.Mesh(
    new THREE.ConeGeometry(1.1, 4.5, 10, 1, true),
    new THREE.MeshStandardMaterial({ color: 0xff7f2a, side: THREE.DoubleSide })
  );
  sock.rotation.z = Math.PI / 2;
  sock.position.set(RUNWAY.x + 15.5, y + 8.2, RUNWAY.z + RUNWAY.length / 2 - 24);
  group.add(sock);
  scene.add(group);
  return group;
}

// Scattered pine trees on the valley shoulders, kept clear of the runway
// and the ring course so they never block the flight line. Two stacked
// cones per tree make a fuller pine; per-instance colours vary the wood.
export function buildTrees(scene) {
  const rng = mulberry32(WORLD.seed + 5);
  const trunkGeo = new THREE.CylinderGeometry(0.5, 0.8, 5, 6);
  const crownGeo = new THREE.ConeGeometry(3.2, 11, 7);
  const crownTopGeo = new THREE.ConeGeometry(2.0, 7, 7);
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x6b4a2f, roughness: 1 });
  const crownMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1 });
  const count = 850;
  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, count);
  const crowns = new THREE.InstancedMesh(crownGeo, crownMat, count);
  const crownTops = new THREE.InstancedMesh(crownTopGeo, crownMat, count);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const sc = new THREE.Vector3();
  const p = new THREE.Vector3();
  const col = new THREE.Color();
  const greens = [0x2e6b34, 0x35793a, 0x27592e, 0x3f7d33];
  let placed = 0;
  let guard = 0;
  while (placed < count && guard++ < 9000) {
    const x = (rng() - 0.5) * (WORLD.size - 300);
    const z = (rng() - 0.5) * (WORLD.size - 300);
    const h = heightAt(x, z);
    const dxValley = Math.abs(x - valleyX(z));
    if (h < 12 || h > 150) continue;
    if (dxValley < 55) continue; // keep the flight line clear
    if (Math.abs(x - RUNWAY.x) < 70 && Math.abs(z - RUNWAY.z) < 240) continue;
    const s = 0.7 + rng() * 0.9;
    // One tree in eight turns gold, like an autumn birch among the pines.
    if (rng() < 0.12) col.setHex(0xc79a3f);
    else col.setHex(greens[Math.floor(rng() * greens.length)]);
    col.multiplyScalar(0.85 + rng() * 0.3);
    p.set(x, h + 2.2 * s, z);
    q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), rng() * Math.PI * 2);
    sc.set(s, s, s);
    m.compose(p, q, sc);
    trunks.setMatrixAt(placed, m);
    p.y = h + (2.2 + 5.5) * s;
    m.compose(p, q, sc);
    crowns.setMatrixAt(placed, m);
    crowns.setColorAt(placed, col);
    p.y = h + (2.2 + 9.5) * s;
    m.compose(p, q, sc);
    crownTops.setMatrixAt(placed, m);
    crownTops.setColorAt(placed, col);
    placed++;
  }
  trunks.count = placed;
  crowns.count = placed;
  crownTops.count = placed;
  trunks.instanceMatrix.needsUpdate = true;
  crowns.instanceMatrix.needsUpdate = true;
  crownTops.instanceMatrix.needsUpdate = true;
  if (crowns.instanceColor) crowns.instanceColor.needsUpdate = true;
  if (crownTops.instanceColor) crownTops.instanceColor.needsUpdate = true;
  scene.add(trunks);
  scene.add(crowns);
  scene.add(crownTops);
  return { trunks, crowns, crownTops };
}

// Recognisable landmarks: six wind turbines on the east ridge, a striped
// lighthouse on the lake shore with a sweeping beam, the Three Sisters
// peaks to the west, and a village with lit windows beside the airfield.
export function buildLandmarks(scene) {
  const group = new THREE.Group();
  const blades = [];
  const rng = mulberry32(WORLD.seed + 9);
  const towerMat = new THREE.MeshStandardMaterial({ color: 0xf2f2ee, roughness: 0.6 });
  const bladeMat = new THREE.MeshStandardMaterial({ color: 0xe8e8e2, roughness: 0.6 });
  for (let i = 0; i < 6; i++) {
    const x = valleyX(-600 - i * 260) + 420 + rng() * 60;
    const z = -600 - i * 260;
    const h = heightAt(x, z);
    const tower = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 2.2, 46, 10), towerMat);
    tower.position.set(x, h + 23, z);
    group.add(tower);
    const hub = new THREE.Group();
    hub.position.set(x, h + 46, z + 2.2);
    for (let b = 0; b < 3; b++) {
      const blade = new THREE.Mesh(new THREE.BoxGeometry(1.1, 15, 0.35), bladeMat);
      blade.position.y = 7.5;
      const pivot = new THREE.Group();
      pivot.rotation.z = (b / 3) * Math.PI * 2;
      pivot.add(blade);
      hub.add(pivot);
    }
    group.add(hub);
    blades.push(hub);
  }
  // Lighthouse on the lake's north shore.
  const lx = valleyX(1180) - 60;
  const lz = 1180;
  const lh = heightAt(lx, lz);
  const stripeCanvas = document.createElement('canvas');
  stripeCanvas.width = 64;
  stripeCanvas.height = 128;
  const ctx = stripeCanvas.getContext('2d');
  for (let i = 0; i < 8; i++) {
    ctx.fillStyle = i % 2 ? '#c0392b' : '#f5f5f0';
    ctx.fillRect(0, i * 16, 64, 16);
  }
  const stripeTex = new THREE.CanvasTexture(stripeCanvas);
  const light = new THREE.Mesh(
    new THREE.CylinderGeometry(3.2, 4.2, 26, 12),
    new THREE.MeshStandardMaterial({ map: stripeTex, roughness: 0.8 })
  );
  light.position.set(lx, lh + 13, lz);
  group.add(light);
  const lamp = new THREE.Mesh(
    new THREE.SphereGeometry(2.4, 12, 10),
    new THREE.MeshBasicMaterial({ color: 0xffe9a0 })
  );
  lamp.position.set(lx, lh + 28, lz);
  group.add(lamp);
  // Sweeping beam: a long translucent cone, additive so it glows against
  // the dusk sky. Rotated by the main loop.
  const beamGeo = new THREE.ConeGeometry(13, 170, 12, 1, true);
  beamGeo.translate(0, -85, 0);
  beamGeo.rotateX(-Math.PI / 2);
  const beam = new THREE.Mesh(
    beamGeo,
    new THREE.MeshBasicMaterial({
      color: 0xffe9a0,
      transparent: true,
      opacity: 0.14,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
      fog: false,
    })
  );
  beam.position.set(lx, lh + 28, lz);
  group.add(beam);
  // The Three Sisters: three bare rock peaks west of the valley.
  const peakMat = new THREE.MeshStandardMaterial({ color: COLORS.rock, roughness: 1 });
  const snowMat = new THREE.MeshStandardMaterial({ color: COLORS.snow, roughness: 0.9 });
  const peaks = [
    { x: -1150, z: -300, h: 190, r: 150 },
    { x: -1350, z: -700, h: 240, r: 180 },
    { x: -1100, z: -1100, h: 170, r: 130 },
  ];
  for (const pk of peaks) {
    const base = heightAt(pk.x, pk.z);
    const cone = new THREE.Mesh(new THREE.ConeGeometry(pk.r, pk.h, 9), peakMat);
    cone.position.set(pk.x, base + pk.h / 2 - 10, pk.z);
    group.add(cone);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(pk.r * 0.34, pk.h * 0.34, 9), snowMat);
    cap.position.set(pk.x, base + pk.h - 10 - pk.h * 0.17, pk.z);
    group.add(cap);
  }
  // A village of roofed houses beside the airfield, with warm lit
  // windows and one small church with a steeple.
  const wallColors = [0xe8dcc0, 0xead9a8, 0xdfe4e6, 0xe8cdb0];
  const roofColors = [0xa8442f, 0x7a4a2e, 0x5a5f6a, 0x8a3d2b];
  const windowMat = new THREE.MeshBasicMaterial({ color: 0xffc978 });
  const windowGeo = new THREE.PlaneGeometry(1.3, 1.1);
  for (let i = 0; i < 16; i++) {
    const hx = RUNWAY.x + 55 + (i % 4) * 22 + rng() * 6;
    const hz = RUNWAY.z - 130 + Math.floor(i / 4) * 26 + rng() * 6;
    const hy = heightAt(hx, hz);
    const house = new THREE.Group();
    const walls = new THREE.Mesh(
      new THREE.BoxGeometry(10, 6, 8),
      new THREE.MeshStandardMaterial({ color: wallColors[i % wallColors.length], roughness: 1 })
    );
    walls.position.y = 3;
    const roof = new THREE.Mesh(
      new THREE.ConeGeometry(7.5, 4.5, 4),
      new THREE.MeshStandardMaterial({ color: roofColors[i % roofColors.length], roughness: 1 })
    );
    roof.position.y = 8.2;
    roof.rotation.y = Math.PI / 4;
    house.add(walls, roof);
    // Two lit windows on the front face.
    for (const wx of [-2.4, 2.4]) {
      const win = new THREE.Mesh(windowGeo, windowMat);
      win.position.set(wx, 3.2, 4.05);
      house.add(win);
    }
    house.position.set(hx, hy, hz);
    house.rotation.y = rng() * Math.PI;
    group.add(house);
  }
  // Church: taller walls, steep roof, steeple with a cross.
  const cx = RUNWAY.x + 62;
  const cz = RUNWAY.z + 30;
  const cy = heightAt(cx, cz);
  const church = new THREE.Group();
  const cWalls = new THREE.Mesh(
    new THREE.BoxGeometry(9, 11, 8),
    new THREE.MeshStandardMaterial({ color: 0xf2ede0, roughness: 1 })
  );
  cWalls.position.y = 5.5;
  const cRoof = new THREE.Mesh(
    new THREE.ConeGeometry(6.8, 7, 4),
    new THREE.MeshStandardMaterial({ color: 0x5a5f6a, roughness: 1 })
  );
  cRoof.position.y = 14.5;
  cRoof.rotation.y = Math.PI / 4;
  const steeple = new THREE.Mesh(
    new THREE.BoxGeometry(2.4, 6, 2.4),
    new THREE.MeshStandardMaterial({ color: 0xf2ede0, roughness: 1 })
  );
  steeple.position.set(0, 15, -2);
  const spire = new THREE.Mesh(
    new THREE.ConeGeometry(1.9, 5, 4),
    new THREE.MeshStandardMaterial({ color: 0x8a3d2b, roughness: 1 })
  );
  spire.position.set(0, 20.5, -2);
  spire.rotation.y = Math.PI / 4;
  const cWin = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 3.2), windowMat);
  cWin.position.set(0, 5.5, 4.05);
  church.add(cWalls, cRoof, steeple, spire, cWin);
  church.position.set(cx, cy, cz);
  church.rotation.y = rng() * Math.PI;
  group.add(church);
  scene.add(group);
  return { group, blades, beam };
}

// Slow-drifting cloud puffs, bigger and fluffier now, warm-lit by the
// low sun, plus a few high thin streaks.
export function buildClouds(scene) {
  const rng = mulberry32(WORLD.seed + 13);
  const mat = new THREE.MeshStandardMaterial({
    color: 0xfff2df,
    roughness: 1,
    transparent: true,
    opacity: 0.9,
  });
  const clouds = [];
  for (let i = 0; i < 26; i++) {
    const g = new THREE.Group();
    const n = 4 + Math.floor(rng() * 4);
    for (let k = 0; k < n; k++) {
      const s = new THREE.Mesh(new THREE.SphereGeometry(16 + rng() * 18, 10, 8), mat);
      s.position.set((rng() - 0.5) * 80, (rng() - 0.5) * 9, (rng() - 0.5) * 36);
      s.scale.y = 0.42;
      g.add(s);
    }
    g.position.set(
      (rng() - 0.5) * 4200,
      230 + rng() * 110,
      (rng() - 0.5) * 4200
    );
    g.userData.speed = 1.5 + rng() * 2;
    scene.add(g);
    clouds.push(g);
  }
  // High streaks: wide, flat, barely-there.
  const streakMat = new THREE.MeshStandardMaterial({
    color: 0xffe9d2,
    roughness: 1,
    transparent: true,
    opacity: 0.55,
  });
  for (let i = 0; i < 6; i++) {
    const g = new THREE.Group();
    const n = 3 + Math.floor(rng() * 2);
    for (let k = 0; k < n; k++) {
      const s = new THREE.Mesh(new THREE.SphereGeometry(26 + rng() * 22, 10, 8), streakMat);
      s.position.set((rng() - 0.5) * 160, (rng() - 0.5) * 4, (rng() - 0.5) * 20);
      s.scale.y = 0.22;
      g.add(s);
    }
    g.position.set((rng() - 0.5) * 4200, 360 + rng() * 60, (rng() - 0.5) * 4200);
    g.userData.speed = 2 + rng() * 2;
    scene.add(g);
    clouds.push(g);
  }
  return clouds;
}

export function updateClouds(clouds, dt) {
  for (const c of clouds) {
    c.position.x += c.userData.speed * dt;
    if (c.position.x > 2300) c.position.x = -2300;
  }
}
