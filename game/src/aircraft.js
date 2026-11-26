// Ridge Runner — the Kestrel K-2 bush plane, built from primitives.
// A high-wing courier aircraft: cream fuselage, red cheatline, dark windows,
// a spinning two-blade prop and fixed landing gear. No loaded models.

const THREE = window.THREE;

import { COLORS } from './config.js';

// Build the aircraft and return its parts. The root group is the plane;
// `prop` spins, `navLeft`/`navRight` are the wingtip lights.
export function buildAircraft() {
  const group = new THREE.Group();
  const cream = new THREE.MeshStandardMaterial({ color: COLORS.planeCream, roughness: 0.55, metalness: 0.15 });
  const red = new THREE.MeshStandardMaterial({ color: COLORS.planeRed, roughness: 0.5, metalness: 0.2 });
  const dark = new THREE.MeshStandardMaterial({ color: COLORS.planeDark, roughness: 0.35, metalness: 0.4 });
  const glass = new THREE.MeshStandardMaterial({ color: 0x1b2a3a, roughness: 0.1, metalness: 0.6 });

  // Fuselage: a cylinder along Z with a tapered nose.
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.55, 5.4, 12), cream);
  body.rotation.x = Math.PI / 2;
  body.position.set(0, 0, -0.4);
  body.castShadow = true;
  group.add(body);
  const nose = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.85, 1.4, 12), red);
  nose.rotation.x = Math.PI / 2;
  nose.position.set(0, 0, -3.7);
  nose.castShadow = true;
  group.add(nose);
  // Cabin hump with dark windows.
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.9, 2.2), cream);
  cabin.position.set(0, 0.75, -0.6);
  cabin.castShadow = true;
  group.add(cabin);
  const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.7, 0.15), glass);
  windshield.position.set(0, 0.85, -1.75);
  windshield.rotation.x = -0.25;
  group.add(windshield);
  const sideWindowL = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.55, 1.4), glass);
  sideWindowL.position.set(-0.78, 0.85, -0.6);
  group.add(sideWindowL);
  const sideWindowR = sideWindowL.clone();
  sideWindowR.position.x = 0.78;
  group.add(sideWindowR);
  // Red cheatline stripe along the fuselage.
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.22, 5.2), red);
  stripe.position.set(0, -0.15, -0.4);
  group.add(stripe);

  // High wing with a slight dihedral, red tips.
  const wing = new THREE.Mesh(new THREE.BoxGeometry(11, 0.18, 1.9), cream);
  wing.position.set(0, 1.25, -0.7);
  wing.castShadow = true;
  group.add(wing);
  for (const sx of [-1, 1]) {
    const tip = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.2, 1.9), red);
    tip.position.set(sx * 5.15, 1.3, -0.7);
    group.add(tip);
    const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 1.7, 6), dark);
    strut.position.set(sx * 2.6, 0.55, -0.7);
    strut.rotation.z = sx * 0.5;
    group.add(strut);
  }
  // Tail: horizontal stabiliser and vertical fin, both red-tipped.
  const tailplane = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.14, 1.1), cream);
  tailplane.position.set(0, 0.25, 2.6);
  group.add(tailplane);
  const fin = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.5, 1.4), red);
  fin.position.set(0, 0.85, 2.6);
  group.add(fin);

  // Propeller: spinner cone plus two blades in a group that spins.
  const prop = new THREE.Group();
  prop.position.set(0, 0, -4.55);
  const spinner = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.9, 12), red);
  spinner.rotation.x = -Math.PI / 2;
  prop.add(spinner);
  const bladeMat = new THREE.MeshStandardMaterial({ color: 0x1c1c1c, roughness: 0.4 });
  for (const a of [0, Math.PI]) {
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.28, 3.4, 0.1), bladeMat);
    const pivot = new THREE.Group();
    pivot.rotation.z = a;
    blade.position.y = 1.7;
    pivot.add(blade);
    prop.add(pivot);
  }
  group.add(prop);

  // Fixed landing gear: two wheels on sprung legs plus a tail wheel.
  for (const sx of [-1, 1]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 1.3, 6), dark);
    leg.position.set(sx * 0.9, -0.85, -1.2);
    leg.rotation.z = sx * 0.35;
    group.add(leg);
    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.3, 12), bladeMat);
    wheel.rotation.z = Math.PI / 2;
    wheel.position.set(sx * 1.1, -1.45, -1.2);
    group.add(wheel);
  }
  const tailWheel = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.18, 10), bladeMat);
  tailWheel.rotation.z = Math.PI / 2;
  tailWheel.position.set(0, -0.75, 2.7);
  group.add(tailWheel);

  // Wingtip navigation lights: red port, green starboard.
  const navLeft = new THREE.Mesh(
    new THREE.SphereGeometry(0.14, 8, 6),
    new THREE.MeshBasicMaterial({ color: 0xff2020 })
  );
  navLeft.position.set(-5.55, 1.3, -0.7);
  group.add(navLeft);
  const navRight = new THREE.Mesh(
    new THREE.SphereGeometry(0.14, 8, 6),
    new THREE.MeshBasicMaterial({ color: 0x20ff60 })
  );
  navRight.position.set(5.55, 1.3, -0.7);
  group.add(navRight);

  return { group, prop, navLeft, navRight };
}
