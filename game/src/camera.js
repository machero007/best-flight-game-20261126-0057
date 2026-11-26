// Ridge Runner — the two cameras.
// Chase: a smoothed follow camera behind and above the plane, with the
// mouse able to orbit it. Cockpit: the pilot's seat, with the dashboard
// frame in view and the mouse able to glance around.

const THREE = window.THREE;

import { VIEW } from './config.js';
import { orientationOf } from './physics.js';

export function createCameras() {
  const chase = {
    pos: new THREE.Vector3(0, 40, 1030),
    look: new THREE.Vector3(0, 30, 900),
  };
  return { chase };
}

// Chase camera: trails the plane, eases toward its ideal spot, looks ahead.
export function updateChaseCamera(cam, state, input, dt) {
  const q = orientationOf(state);
  const fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(q);
  const up = new THREE.Vector3(0, 1, 0).applyQuaternion(q);
  const right = new THREE.Vector3(1, 0, 0).applyQuaternion(q);
  // Mouse orbit offsets, applied around the plane's own axes.
  const lookYaw = input.lookX * 0.9;
  const lookPitch = input.lookY * 0.5;
  const orbitQ = new THREE.Quaternion().setFromEuler(
    new THREE.Euler(lookPitch, lookYaw, 0, 'YXZ')
  );
  const ideal = state.pos
    .clone()
    .addScaledVector(fwd, -VIEW.chaseDistance)
    .addScaledVector(up, VIEW.chaseHeight)
    .addScaledVector(right, -input.lookX * 2);
  const k = 1 - Math.exp(-6 * dt);
  cam.pos.lerp(ideal, k);
  const target = state.pos
    .clone()
    .addScaledVector(fwd, VIEW.chaseLookAhead)
    .applyQuaternion(orbitQ);
  cam.look.lerp(target, 1 - Math.exp(-10 * dt));
  return { pos: cam.pos, look: cam.look };
}

// Cockpit camera: fixed to the airframe at the pilot's eye, the view
// direction eased by the mouse glance.
export function updateCockpitCamera(state, input, dt, out) {
  const q = orientationOf(state);
  const eye = new THREE.Vector3(VIEW.cockpitEye.x, VIEW.cockpitEye.y, VIEW.cockpitEye.z).applyQuaternion(q);
  const pos = state.pos.clone().add(eye);
  const glance = new THREE.Quaternion().setFromEuler(
    new THREE.Euler(input.lookY * 0.45, -input.lookX * 0.7, 0, 'YXZ')
  );
  const fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(q).applyQuaternion(glance);
  const look = pos.clone().addScaledVector(fwd, 30);
  out.pos.copy(pos);
  out.look.copy(look);
  return out;
}
