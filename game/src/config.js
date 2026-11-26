// Ridge Runner — shared tuning and world constants.
// One place for every number the rest of the game agrees on: the valley,
// the runway, the ring course, the flight model and the scoring.

export const WORLD = {
  size: 5200, // terrain plane, metres, centred on (0, 0)
  segments: 180, // terrain mesh resolution
  waterLevel: 9, // lake surface height
  valleyFloor: 25, // valley floor elevation
  mountainHeight: 300, // tallest peaks
  seed: 20261126,
};

// The valley snakes gently north-south. valleyX(z) is its centreline.
export function valleyX(z) {
  return 220 * Math.sin(z * 0.00035) + 90 * Math.sin(z * 0.0011 + 1.7);
}

export const RUNWAY = {
  x: 0, // filled in from valleyX at build time
  z: 900,
  elevation: 25,
  length: 320,
  width: 26,
  heading: 0, // north, -Z
};

// Ring course: fly north up the valley, then the course turns home.
// Each ring: lateral offset from the valley centreline, height, radius.
export const RINGS = [
  { z: 620, dx: -70, y: 72, r: 17 },
  { z: 280, dx: 85, y: 96, r: 17 },
  { z: -120, dx: -95, y: 84, r: 17 },
  { z: -520, dx: 65, y: 132, r: 17 },
  { z: -920, dx: -45, y: 112, r: 17 },
  { z: -1280, dx: 10, y: 152, r: 17 },
];

export const PLANE = {
  maxSpeed: 66, // m/s at full throttle, level flight
  minSpeed: 12, // slowest the engine holds
  stallSpeed: 20, // below this the wing stops lifting
  climbRate: 14, // m/s at best climb
  pitchRate: 1.15, // rad/s at full stick
  rollRate: 2.2, // rad/s at full stick
  yawRate: 0.5, // rad/s rudder
  turnCoordination: 0.55, // how much bank turns the nose
  autoLevel: 0.55, // roll back toward wings level, per second
  fuelCapacity: 100,
  fuelDrainIdle: 0.22, // per second
  fuelDrainFull: 0.55, // extra per second at full throttle
  maxDamage: 100,
};

export const SCORE = {
  ring: 100,
  landing: 250,
  timeBonusPerSecond: 5, // under par time
  parTimeSeconds: 150,
};

export const VIEW = {
  chaseDistance: 15,
  chaseHeight: 4.5,
  chaseLookAhead: 22,
  cockpitEye: { x: 0, y: 1.9, z: -0.5 },
};

export const COLORS = {
  skyTop: 0x2c5a9e,
  skyMid: 0x7fb0dd,
  skyHorizon: 0xffc98a,
  sun: 0xffb347,
  fog: 0xeec39a,
  grass: 0x4e8a3c,
  grassDry: 0xb39a4e,
  meadowGold: 0xc2a24a,
  rock: 0x9a7f66,
  snow: 0xf2f5f7,
  sand: 0xd9c48f,
  water: 0x2a6f9e,
  runway: 0x33373d,
  runwayMark: 0xf5f5f0,
  planeCream: 0xf3ead2,
  planeRed: 0xc0392b,
  planeGold: 0xd9a441,
  planeDark: 0x2c3e50,
  ring: 0xffb020,
  ringNext: 0x37e08a,
};
