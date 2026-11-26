// Ridge Runner — the sortie: ring course, scoring and phases.
// Six rings up Kestrel Valley in order, then land back at Kestrel Field.
// Fuel and damage come from the flight model; this file turns them and the
// rings into a mission with a beginning, a middle and a landing.

const THREE = window.THREE;

import { RINGS, SCORE, RUNWAY, valleyX } from './config.js';

// Ring meshes: amber for later rings, green for the next one, dimmed once
// flown. Built once, repositioned by the mission state.
export function buildRings(scene) {
  const rings = [];
  const group = new THREE.Group();
  for (const def of RINGS) {
    const geo = new THREE.TorusGeometry(def.r, 1.1, 12, 40);
    const mat = new THREE.MeshBasicMaterial({ color: 0xffb020, transparent: true, opacity: 0.9 });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(valleyX(def.z) + def.dx, def.y, def.z);
    // Rings face along the valley (the flight direction).
    mesh.rotation.y = Math.PI / 2;
    group.add(mesh);
    // A small floating marker above each ring so it reads from far away.
    const marker = new THREE.Mesh(
      new THREE.ConeGeometry(2.2, 5, 4),
      new THREE.MeshBasicMaterial({ color: 0xffb020 })
    );
    marker.position.set(valleyX(def.z) + def.dx, def.y + def.r + 10, def.z);
    marker.rotation.x = Math.PI;
    group.add(marker);
    rings.push({ def, mesh, marker, flown: false });
  }
  scene.add(group);
  return rings;
}

export function createMission() {
  return {
    phase: 'menu', // menu | flying | complete | crashed | landed
    ringIndex: 0,
    score: 0,
    startTime: 0,
    finishTime: 0,
    message: '',
    messageUntil: 0,
  };
}

export function missionSay(mission, text, seconds, now) {
  mission.message = text;
  mission.messageUntil = now + (seconds || 4);
}

export function startMission(mission, now) {
  mission.phase = 'flying';
  mission.ringIndex = 0;
  mission.score = 0;
  mission.startTime = now;
  mission.finishTime = 0;
  missionSay(mission, 'COURSE: fly the 6 rings, then land at Kestrel Field', 6, now);
}

// Check the next ring; returns 'ring' when one is flown, else null.
export function checkRings(mission, rings, pos, now) {
  if (mission.ringIndex >= rings.length) return null;
  const ring = rings[mission.ringIndex];
  const dx = pos.x - ring.mesh.position.x;
  const dy = pos.y - ring.mesh.position.y;
  const dz = pos.z - ring.mesh.position.z;
  const dist = Math.sqrt(dx * dx + dy * dy + dz * dz);
  if (dist < ring.def.r * 0.92) {
    ring.flown = true;
    ring.mesh.material.color.setHex(0x37e08a);
    ring.marker.material.color.setHex(0x37e08a);
    mission.ringIndex++;
    mission.score += SCORE.ring;
    if (mission.ringIndex >= rings.length) {
      missionSay(mission, 'COURSE COMPLETE — land at Kestrel Field', 6, now);
    } else {
      missionSay(mission, `RING ${mission.ringIndex} OF ${rings.length} — NEXT RING AHEAD`, 3, now);
    }
    return 'ring';
  }
  return null;
}

// Colour the rings: next is green, flown is dim green, the rest amber.
export function paintRings(mission, rings, time) {
  rings.forEach((ring, i) => {
    if (ring.flown) {
      ring.mesh.material.opacity = 0.35;
      return;
    }
    if (i === mission.ringIndex) {
      ring.mesh.material.color.setHex(0x37e08a);
      ring.marker.material.color.setHex(0x37e08a);
      const pulse = 0.75 + 0.25 * Math.sin(time * 5);
      ring.mesh.material.opacity = pulse;
    } else {
      ring.mesh.material.color.setHex(0xffb020);
      ring.marker.material.color.setHex(0xffb020);
      ring.mesh.material.opacity = 0.9;
    }
  });
}

// Score the landing once the wheels are down after the course.
export function scoreLanding(mission, state, now) {
  if (mission.phase !== 'flying') return;
  mission.finishTime = now;
  const elapsed = now - mission.startTime;
  let bonus = SCORE.landing;
  if (mission.ringIndex >= RINGS.length && elapsed < SCORE.parTimeSeconds) {
    bonus += Math.round((SCORE.parTimeSeconds - elapsed) * SCORE.timeBonusPerSecond);
  }
  mission.score += bonus;
  mission.phase = mission.ringIndex >= RINGS.length ? 'complete' : 'landed';
  missionSay(
    mission,
    mission.phase === 'complete'
      ? `SORTIE COMPLETE — ${mission.score} PTS — press R to fly again`
      : `LANDED — ${mission.score} PTS — press R to fly again`,
    8,
    now
  );
}

export function missionCrash(mission, now) {
  mission.phase = 'crashed';
  missionSay(mission, 'CRASHED — press R to fly again', 8, now);
}
