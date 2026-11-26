// Ridge Runner — the sortie: ring course, scoring and phases.
// Six rings up Kestrel Valley in order, then land back at Kestrel Field.
// Fuel and damage come from the flight model; this file turns them and the
// rings into a mission with a beginning, a middle and a landing.

const THREE = window.THREE;

import { RINGS, SCORE, RUNWAY, valleyX } from './config.js';

// Ring meshes: amber for later rings, green for the next one, dimmed once
// flown. Built once, repositioned by the mission state. Each ring has a
// glowing core, a soft additive halo, and a sparkle burst that fires when
// the plane flies through it.
export function buildRings(scene) {
  const rings = [];
  const group = new THREE.Group();
  for (const def of RINGS) {
    const geo = new THREE.TorusGeometry(def.r, 1.1, 12, 40);
    const mat = new THREE.MeshStandardMaterial({
      color: 0xffb020,
      emissive: 0xff9a10,
      emissiveIntensity: 1.4,
      transparent: true,
      opacity: 0.95,
      roughness: 0.4,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(valleyX(def.z) + def.dx, def.y, def.z);
    // Rings face along the valley (the flight direction).
    mesh.rotation.y = Math.PI / 2;
    group.add(mesh);
    // Soft glow halo around the ring.
    const halo = new THREE.Mesh(
      new THREE.TorusGeometry(def.r, 2.6, 8, 40),
      new THREE.MeshBasicMaterial({
        color: 0xffb020,
        transparent: true,
        opacity: 0.22,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    halo.position.copy(mesh.position);
    halo.rotation.y = Math.PI / 2;
    group.add(halo);
    // A small floating marker above each ring so it reads from far away.
    const marker = new THREE.Mesh(
      new THREE.ConeGeometry(2.2, 5, 4),
      new THREE.MeshBasicMaterial({ color: 0xffb020 })
    );
    marker.position.set(valleyX(def.z) + def.dx, def.y + def.r + 10, def.z);
    marker.rotation.x = Math.PI;
    group.add(marker);
    // Sparkle burst: gold points in a shell around the ring centre,
    // hidden until the ring is flown, then expanding and fading.
    const sparkleGeo = new THREE.BufferGeometry();
    const n = 42;
    const sp = new Float32Array(n * 3);
    let seed = (def.z * 7919 + 13) >>> 0;
    const srand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    for (let i = 0; i < n; i++) {
      const th = srand() * Math.PI * 2;
      const ph = Math.acos(2 * srand() - 1);
      const rr = 3 + srand() * 9;
      sp[i * 3] = rr * Math.sin(ph) * Math.cos(th);
      sp[i * 3 + 1] = rr * Math.sin(ph) * Math.sin(th);
      sp[i * 3 + 2] = rr * Math.cos(ph);
    }
    sparkleGeo.setAttribute('position', new THREE.BufferAttribute(sp, 3));
    const sparkle = new THREE.Points(
      sparkleGeo,
      new THREE.PointsMaterial({
        color: 0xffe9a0,
        size: 2.2,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    sparkle.position.copy(mesh.position);
    sparkle.visible = false;
    group.add(sparkle);
    rings.push({ def, mesh, halo, marker, markerBaseY: def.y + def.r + 10, sparkle, sparkleStart: -1, flown: false });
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
    ring.sparkleStart = now;
    ring.sparkle.visible = true;
    ring.mesh.material.color.setHex(0x37e08a);
    ring.mesh.material.emissive.setHex(0x2fd47e);
    ring.halo.material.color.setHex(0x37e08a);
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
// The next ring pulses, its marker bobs, and a flown ring's sparkle
// expands and fades over about a second.
export function paintRings(mission, rings, time) {
  rings.forEach((ring, i) => {
    // Sparkle burst animation, driven by sim time.
    if (ring.sparkleStart >= 0) {
      const age = time - ring.sparkleStart;
      if (age < 1.2) {
        ring.sparkle.visible = true;
        const k = 1 + age * 4;
        ring.sparkle.scale.set(k, k, k);
        ring.sparkle.material.opacity = 0.9 * (1 - age / 1.2);
      } else {
        ring.sparkle.visible = false;
        ring.sparkle.material.opacity = 0;
      }
    }
    if (ring.flown) {
      ring.mesh.material.opacity = 0.35;
      ring.halo.material.opacity = 0.08;
      return;
    }
    if (i === mission.ringIndex) {
      ring.mesh.material.color.setHex(0x37e08a);
      ring.mesh.material.emissive.setHex(0x2fd47e);
      ring.halo.material.color.setHex(0x37e08a);
      ring.marker.material.color.setHex(0x37e08a);
      const pulse = 0.75 + 0.25 * Math.sin(time * 5);
      ring.mesh.material.opacity = pulse;
      ring.halo.material.opacity = 0.16 + 0.14 * Math.sin(time * 5);
      ring.marker.position.y = ring.markerBaseY + Math.sin(time * 2) * 1.5;
    } else {
      ring.mesh.material.color.setHex(0xffb020);
      ring.mesh.material.emissive.setHex(0xff9a10);
      ring.halo.material.color.setHex(0xffb020);
      ring.marker.material.color.setHex(0xffb020);
      ring.mesh.material.opacity = 0.95;
      ring.halo.material.opacity = 0.22;
      ring.marker.position.y = ring.markerBaseY;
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
