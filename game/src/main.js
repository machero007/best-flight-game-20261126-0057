// Ridge Runner — bootstrap and game loop.
// Builds the scene (sky, sun, terrain, lake, runway, trees, landmarks,
// clouds, rings, the Kestrel K-2), runs the flight model, the cameras, the
// HUD and the sound, and offers deterministic ?shot= states so the maker
// can photograph the game in its best moments.

const THREE = window.THREE;

import { WORLD, COLORS, RINGS, RUNWAY, valleyX } from './config.js';
import {
  buildTerrain,
  buildLake,
  updateLake,
  buildRunway,
  buildTrees,
  buildLandmarks,
  buildClouds,
  updateClouds,
  heightAt,
} from './terrain.js';
import { buildAircraft } from './aircraft.js';
import { createFlightState, stepFlight, orientationOf } from './physics.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { createHud, updateHud, showMenu } from './hud.js';
import {
  buildRings,
  createMission,
  startMission,
  checkRings,
  paintRings,
  scoreLanding,
  missionCrash,
  missionSay,
} from './missions.js';
import { createCameras, updateChaseCamera, updateCockpitCamera } from './camera.js';

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot'); // takeoff | chase | cockpit | rings

// ---------- renderer ----------
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'default' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
// Golden-hour grade: filmic tone curve, slightly warm exposure.
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;
document.getElementById('scene').appendChild(renderer.domElement);

// ---------- scene, sky, light ----------
const scene = new THREE.Scene();
// Warm evening haze so distant ridges melt into the light.
scene.fog = new THREE.Fog(COLORS.fog, 1000, 4600);

// Golden-hour sky dome: deep blue overhead, pale blue mid-sky, warm
// peach at the horizon, with a glow around the low sun.
const skyGeo = new THREE.SphereGeometry(6000, 24, 16);
const skyMat = new THREE.ShaderMaterial({
  side: THREE.BackSide,
  depthWrite: false,
  uniforms: {
    top: { value: new THREE.Color(COLORS.skyTop) },
    mid: { value: new THREE.Color(COLORS.skyMid) },
    horizon: { value: new THREE.Color(COLORS.skyHorizon) },
    sunDir: { value: new THREE.Vector3(0.62, 0.3, 0.72).normalize() },
    sunCol: { value: new THREE.Color(0xffd9a0) },
  },
  vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader:
    'uniform vec3 top; uniform vec3 mid; uniform vec3 horizon; uniform vec3 sunDir; uniform vec3 sunCol; varying vec3 vP;' +
    'void main(){ vec3 d = normalize(vP);' +
    ' vec3 col = d.y > 0.18 ? mix(mid, top, smoothstep(0.18, 0.75, d.y)) : mix(horizon, mid, smoothstep(-0.05, 0.18, d.y));' +
    ' float g = pow(max(dot(d, sunDir), 0.0), 10.0);' +
    ' col += sunCol * g * 0.55;' +
    ' gl_FragColor = vec4(col, 1.0); }',
});
scene.add(new THREE.Mesh(skyGeo, skyMat));

// Warm sky / warm ground hemisphere, plus a low amber sun for long
// shadows and a faint cool fill so the shadow side never goes black.
const hemi = new THREE.HemisphereLight(0xffd9a8, 0x8a6f4d, 0.85);
scene.add(hemi);
const sun = new THREE.DirectionalLight(COLORS.sun, 2.6);
sun.position.set(1400, 700, 900);
sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024);
sun.shadow.camera.left = -260;
sun.shadow.camera.right = 260;
sun.shadow.camera.top = 260;
sun.shadow.camera.bottom = -260;
sun.shadow.camera.far = 5200;
sun.shadow.bias = -0.0004;
sun.shadow.normalBias = 1.5;
scene.add(sun);
scene.add(sun.target);
const fill = new THREE.DirectionalLight(0xbfd4ff, 0.5);
fill.position.set(-600, 400, -800);
scene.add(fill);
scene.add(fill.target);

// Sun disc in the sky, a soft sprite made on a canvas (no files).
const sunCanvas = document.createElement('canvas');
sunCanvas.width = 256;
sunCanvas.height = 256;
const sctx = sunCanvas.getContext('2d');
const grad = sctx.createRadialGradient(128, 128, 6, 128, 128, 128);
grad.addColorStop(0, 'rgba(255, 250, 225, 1)');
grad.addColorStop(0.22, 'rgba(255, 214, 130, 0.95)');
grad.addColorStop(0.55, 'rgba(255, 170, 80, 0.35)');
grad.addColorStop(1, 'rgba(255, 170, 80, 0)');
sctx.fillStyle = grad;
sctx.fillRect(0, 0, 256, 256);
const sunSprite = new THREE.Sprite(
  new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(sunCanvas), depthWrite: false, fog: false })
);
// Low in the west, in the same direction the light comes from.
sunSprite.position.set(3400, 1650, 3900);
sunSprite.scale.set(1500, 1500, 1);
scene.add(sunSprite);

// ---------- world ----------
buildTerrain(scene);
const lake = buildLake(scene);
buildRunway(scene);
buildTrees(scene);
const landmarks = buildLandmarks(scene);
const clouds = buildClouds(scene);
const rings = buildRings(scene);

// ---------- aircraft ----------
const plane = buildAircraft();
scene.add(plane.group);
// NOTE: an earlier build had a 3D cockpit frame (dashboard + pillars) as a
// child of the plane, but the high wing sits right in the pilot's sightline
// and occluded it from every eye position that also clears the wing, so the
// frame was removed. The cockpit view now reads as an over-the-nose view
// with the cowling at the bottom and the full 2D instrument HUD.

// ---------- state ----------
const state = createFlightState();
const mission = createMission();
const input = createInput();
const audio = createAudio();
const hud = createHud();
const cameras = createCameras();
const camPos = new THREE.Vector3(0, 40, 1030);
const camLook = new THREE.Vector3(0, 30, 900);
const camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.5, 9000);
let viewMode = 'chase';
let paused = false;
let simTime = 0;

// ---------- deterministic screenshot states ----------
function applyShot(name) {
  // Every shot starts flying, no menu, so the scene is alive on arrival.
  state.throttle = 0.8;
  state.airborne = true;
  state.fuel = 100;
  startMission(mission, 0);
  if (name === 'takeoff') {
    state.pos.set(RUNWAY.x, RUNWAY.elevation + 1.6, RUNWAY.z + 120);
    state.heading = 0;
    state.speed = 30;
    state.throttle = 0.95;
    state.airborne = false;
    viewMode = 'chase';
  } else if (name === 'chase') {
    const r = RINGS[1];
    state.pos.set(valleyX(r.z) + r.dx, r.y + 26, r.z + 260);
    state.heading = 0;
    state.pitch = 0.02;
    state.speed = 48;
    viewMode = 'chase';
  } else if (name === 'cockpit') {
    const r = RINGS[2];
    state.pos.set(valleyX(r.z) + r.dx + 30, r.y + 18, r.z + 300);
    state.heading = 0;
    state.pitch = 0.02;
    state.speed = 50;
    viewMode = 'cockpit';
  } else if (name === 'rings') {
    const r = RINGS[0];
    state.pos.set(valleyX(r.z) + r.dx - 40, r.y + 8, r.z + 330);
    state.heading = 0;
    state.bank = 0.28;
    state.speed = 52;
    viewMode = 'chase';
  }
  missionSay(mission, '', 0, 0);
}

if (shot) {
  applyShot(shot);
  showMenu(hud, false);
} else {
  showMenu(hud, true);
}

// ---------- flow ----------
function startFlying() {
  audio.ensure();
  if (mission.phase === 'menu') {
    startMission(mission, simTime);
    showMenu(hud, false);
  }
}

function restart() {
  const fresh = createFlightState();
  Object.assign(state, fresh);
  rings.forEach((r) => {
    r.flown = false;
    r.sparkleStart = -1;
    r.sparkle.visible = false;
    r.mesh.material.color.setHex(0xffb020);
    r.mesh.material.emissive.setHex(0xff9a10);
    r.halo.material.color.setHex(0xffb020);
    r.halo.material.opacity = 0.22;
    r.marker.material.color.setHex(0xffb020);
    r.mesh.material.opacity = 0.9;
  });
  startMission(mission, simTime);
  showMenu(hud, false);
  viewMode = 'chase';
  audio.ensure();
}

window.addEventListener('resize', () => {
  renderer.setSize(window.innerWidth, window.innerHeight);
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
});

// Debug handle for play-testing: the screenshot script reads it.
window.__game = { state, mission, get viewMode() { return viewMode; }, get simTime() { return simTime; } };

// ---------- loop ----------
const clock = new THREE.Clock();
let firstFrame = true;

function frame() {
  requestAnimationFrame(frame);
  const dt = Math.min(clock.getDelta(), 0.05);
  input.update();

  if (input.consume('KeyC')) {
    viewMode = viewMode === 'chase' ? 'cockpit' : 'chase';
  }
  if (input.consume('KeyP')) paused = !paused;
  if (input.consume('KeyR') && mission.phase !== 'menu') restart();
  if (input.consume('Enter') || input.consume('NumpadEnter')) startFlying();
  if (mission.phase === 'menu' && input.dragging) startFlying();

  if (!paused && mission.phase !== 'menu') {
    simTime += dt;
    const prevCrashed = state.crashed;
    const prevLanded = state.landed;
    stepFlight(state, input, dt);
    if (mission.phase === 'flying') {
      const hit = checkRings(mission, rings, state.pos, simTime);
      if (hit === 'ring') audio.chime();
      if (state.landed && !prevLanded) {
        audio.thud();
        scoreLanding(mission, state, simTime);
        state.fuel = 100; // refuel on the ground
      }
      if (state.crashed && !prevCrashed) {
        audio.thud();
        missionCrash(mission, simTime);
      }
    }
    paintRings(mission, rings, simTime);
    // Prop spins with the engine; nav lights blink.
    plane.prop.rotation.z -= (2 + state.throttle * 26) * dt;
    const blink = Math.sin(simTime * 4) > 0;
    plane.navLeft.visible = blink;
    plane.navRight.visible = !blink;
    for (const hub of landmarks.blades) hub.rotation.z += dt * 0.9;
    if (landmarks.beam) landmarks.beam.rotation.y += dt * 0.5;
    updateLake(lake, simTime);
    updateClouds(clouds, dt);
    audio.update(state);
  }

  // Place the aircraft mesh.
  plane.group.position.copy(state.pos);
  plane.group.quaternion.copy(orientationOf(state));
  // The spinning prop would loom huge from the pilot's seat, so it is
  // hidden in cockpit view (real sims render it as a blur instead).
  plane.prop.visible = viewMode !== 'cockpit';

  // Sun shadow follows the plane; the low sun throws long shadows.
  sun.position.set(state.pos.x + 1100, state.pos.y + 520, state.pos.z + 650);
  sun.target.position.copy(state.pos);
  sun.target.updateMatrixWorld();
  fill.position.set(state.pos.x - 600, state.pos.y + 400, state.pos.z - 800);
  fill.target.position.copy(state.pos);
  fill.target.updateMatrixWorld();

  // Camera.
  if (viewMode === 'chase') {
    const c = updateChaseCamera(cameras.chase, state, input, dt);
    camPos.copy(c.pos);
    camLook.copy(c.look);
  } else {
    const out = { pos: camPos, look: camLook };
    updateCockpitCamera(state, input, dt, out);
  }
  camera.position.copy(camPos);
  camera.lookAt(camLook);
  renderer.render(scene, camera);

  updateHud(hud, state, mission, viewMode, simTime);

  if (firstFrame) {
    firstFrame = false;
    window.__ready = true;
  }
}

frame();
