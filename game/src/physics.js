// Ridge Runner — arcade flight model.
// Euler-style state (heading, pitch, bank) integrated from the stick, with
// speed driven by the throttle, a stall sink below flying speed, and
// ground handling for takeoff, landing and crashes.

const THREE = window.THREE;

import { PLANE, RUNWAY, WORLD, valleyX } from './config.js';
import { heightAt } from './terrain.js';

export function createFlightState() {
  return {
    pos: new THREE.Vector3(RUNWAY.x, RUNWAY.elevation + 1.6, RUNWAY.z + 130),
    heading: 0, // Euler Y angle; 0 faces north (-Z)
    pitch: 0,
    bank: 0,
    speed: 0,
    throttle: 0,
    fuel: PLANE.fuelCapacity,
    damage: 0,
    airborne: false,
    landed: false,
    crashed: false,
    verticalSpeed: 0,
    time: 0,
  };
}

// True when the point is over the runway strip.
export function overRunway(x, z) {
  return (
    Math.abs(x - RUNWAY.x) < RUNWAY.width / 2 + 4 &&
    Math.abs(z - RUNWAY.z) < RUNWAY.length / 2 + 10
  );
}

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

// One simulation step. input: { pitch, roll, yaw, throttleDelta, brake }.
export function stepFlight(state, input, dt) {
  if (state.crashed) return state;
  dt = Math.min(dt, 0.05);
  state.time += dt;

  // Throttle: W/S or Shift/Ctrl move it; it stays where the pilot left it.
  state.throttle = clamp(state.throttle + input.throttleDelta * dt, 0, 1);
  if (state.fuel <= 0) state.throttle = 0;

  // Speed chases the throttle setting, bled by climbing, gained by diving.
  const targetSpeed = PLANE.minSpeed + state.throttle * (PLANE.maxSpeed - PLANE.minSpeed);
  state.speed += (targetSpeed - state.speed) * Math.min(1, 0.55 * dt);
  state.speed -= Math.sin(state.pitch) * 9 * dt;
  if (input.brake) state.speed -= 14 * dt;
  state.speed = clamp(state.speed, 0, PLANE.maxSpeed + 12);

  // Control authority fades near the stall.
  const authority = clamp(state.speed / PLANE.stallSpeed, 0.25, 1);
  if (state.airborne || state.speed > 24) {
    state.pitch = clamp(
      state.pitch + input.pitch * PLANE.pitchRate * authority * dt,
      -0.55,
      0.6
    );
    state.bank = clamp(state.bank + input.roll * PLANE.rollRate * authority * dt, -1.1, 1.1);
  }
  // Wings level themselves when the stick is released.
  if (Math.abs(input.roll) < 0.05) {
    state.bank -= state.bank * PLANE.autoLevel * dt;
  }
  // Bank turns the nose; rudder yaws it a little on its own.
  const turnRate = state.bank * PLANE.turnCoordination * clamp(state.speed / 25, 0.3, 1.2);
  state.heading += (turnRate + input.yaw * PLANE.yawRate * authority) * dt;

  // Move along the nose direction.
  const cp = Math.cos(state.pitch);
  const forward = new THREE.Vector3(
    -Math.sin(state.heading) * cp,
    Math.sin(state.pitch),
    -Math.cos(state.heading) * cp
  );
  const prevY = state.pos.y;
  state.pos.addScaledVector(forward, state.speed * dt);
  // Below flying speed the wing gives up and the plane sinks.
  if (state.speed < PLANE.stallSpeed && state.airborne) {
    state.pos.y -= (PLANE.stallSpeed - state.speed) * 0.55 * dt;
  }
  state.verticalSpeed = (state.pos.y - prevY) / Math.max(dt, 1e-4);

  // Fuel burn follows the throttle.
  state.fuel = Math.max(
    0,
    state.fuel - (PLANE.fuelDrainIdle + state.throttle * PLANE.fuelDrainFull) * dt
  );

  // Takeoff: fast enough and the nose up, the wheels leave the ground.
  if (!state.airborne && state.speed > 24 && state.pitch > 0.07) {
    state.airborne = true;
  }

  // Ground contact.
  const ground = heightAt(state.pos.x, state.pos.z);
  const gear = 1.6;
  if (state.pos.y <= ground + gear) {
    state.pos.y = ground + gear;
    if (!state.airborne) {
      // Still rolling on the runway or the grass.
      state.speed = Math.max(0, state.speed - 2 * dt);
      if (state.throttle < 0.05) state.speed = Math.max(0, state.speed - 8 * dt);
    } else if (overRunway(state.pos.x, state.pos.z)) {
      // Landing: gentle descent, wings near level, slow enough.
      if (state.verticalSpeed > -7 && Math.abs(state.bank) < 0.5 && state.speed < 42) {
        state.airborne = false;
        state.landed = true;
        state.pitch = 0;
        state.bank = 0;
        state.speed = Math.max(0, state.speed - 10 * dt);
      } else {
        // Too hard or too fast for the runway.
        state.damage += 30;
        if (state.damage >= PLANE.maxDamage) {
          state.crashed = true;
        } else {
          state.pos.y = ground + gear + 4; // bounce, pilot gets another try
          state.pitch = 0.1;
          state.speed *= 0.7;
        }
      }
    } else if (ground < WORLD.waterLevel + 0.5) {
      // Ditched in the lake.
      state.crashed = true;
    } else {
      // Terrain strike.
      state.crashed = true;
    }
  }

  // Leaving the valley: warn, do not punish.
  if (Math.abs(state.pos.x) > 2500 || Math.abs(state.pos.z) > 2500) {
    state.outOfBounds = true;
  } else {
    state.outOfBounds = false;
  }
  return state;
}

// Compass heading in degrees, 0 = north, 90 = east.
export function compassHeading(state) {
  const deg = ((-state.heading * 180) / Math.PI) % 360;
  return (deg + 360) % 360;
}

// Orientation quaternion for the aircraft mesh.
export function orientationOf(state, out) {
  out = out || new THREE.Quaternion();
  const e = new THREE.Euler(state.pitch, state.heading, state.bank, 'YXZ');
  out.setFromEuler(e);
  return out;
}
