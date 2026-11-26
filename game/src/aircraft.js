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
  const gold = new THREE.MeshStandardMaterial({ color: COLORS.planeGold, roughness: 0.45, metalness: 0.35 });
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
  // Cowling ring where the nose meets the engine.
  const cowl = new THREE.Mesh(new THREE.CylinderGeometry(0.88, 0.88, 0.35, 12), dark);
  cowl.rotation.x = Math.PI / 2;
  cowl.position.set(0, 0, -3.05);
  group.add(cowl);
  // Tapered tail cone so the fuselage narrows to the tail.
  const tailCone = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.16, 2.4, 12), cream);
  tailCone.rotation.x = Math.PI / 2;
  tailCone.position.set(0, 0.1, 3.4);
  tailCone.castShadow = true;
  group.add(tailCone);
  // Gold tail band around the tail cone.
  const tailBand = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.36, 0.3, 12), gold);
  tailBand.rotation.x = Math.PI / 2;
  tailBand.position.set(0, 0.1, 3.9);
  group.add(tailBand);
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
  // Red cheatline stripe along the fuselage, with a thin gold pinstripe above it.
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.22, 5.2), red);
  stripe.position.set(0, -0.15, -0.4);
  group.add(stripe);
  const pinstripe = new THREE.Mesh(new THREE.BoxGeometry(1.74, 0.07, 5.2), gold);
  pinstripe.position.set(0, 0.0, -0.4);
  group.add(pinstripe);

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

  // Propeller: spinner cone plus two blades in a group that spins, and a
  // translucent blur disc so the spinning prop reads at speed.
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
  const discCanvas = document.createElement('canvas');
  discCanvas.width = 128;
  discCanvas.height = 128;
  const dctx = discCanvas.getContext('2d');
  const dgrad = dctx.createRadialGradient(64, 64, 8, 64, 64, 64);
  dgrad.addColorStop(0, 'rgba(200,200,200,0)');
  dgrad.addColorStop(0.55, 'rgba(200,200,200,0.10)');
  dgrad.addColorStop(0.92, 'rgba(200,200,200,0.30)');
  dgrad.addColorStop(1, 'rgba(200,200,200,0.05)');
  dctx.fillStyle = dgrad;
  dctx.fillRect(0, 0, 128, 128);
  const disc = new THREE.Mesh(
    new THREE.CircleGeometry(1.95, 24),
    new THREE.MeshBasicMaterial({
      map: new THREE.CanvasTexture(discCanvas),
      transparent: true,
      opacity: 0.8,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );
  disc.position.z = -0.15;
  prop.add(disc);
  group.add(prop);

  // Fixed landing gear: two wheels on sprung legs plus a tail wheel,
  // each main wheel wearing a cream fairing (wheel pant).
  for (const sx of [-1, 1]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 1.3, 6), dark);
    leg.position.set(sx * 0.9, -0.85, -1.2);
    leg.rotation.z = sx * 0.35;
    group.add(leg);
    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.3, 12), bladeMat);
    wheel.rotation.z = Math.PI / 2;
    wheel.position.set(sx * 1.1, -1.45, -1.2);
    group.add(wheel);
    const pant = new THREE.Mesh(new THREE.SphereGeometry(0.55, 10, 8), cream);
    pant.scale.set(0.55, 1.05, 1.35);
    pant.position.set(sx * 1.1, -1.32, -1.2);
    group.add(pant);
  }
  const tailWheel = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.18, 10), bladeMat);
  tailWheel.rotation.z = Math.PI / 2;
  tailWheel.position.set(0, -0.75, 2.7);
  group.add(tailWheel);

  // Wingtip navigation lights: red port, green starboard, each with a
  // soft halo sprite so they glow at dusk. Each light is a group so the
  // blink toggle in the main loop still hides the whole thing.
  function navHalo(color) {
    const c = document.createElement('canvas');
    c.width = 64;
    c.height = 64;
    const x = c.getContext('2d');
    const g = x.createRadialGradient(32, 32, 2, 32, 32, 32);
    g.addColorStop(0, color);
    g.addColorStop(0.4, color.replace('1)', '0.55)'));
    g.addColorStop(1, color.replace('1)', '0)'));
    x.fillStyle = g;
    x.fillRect(0, 0, 64, 64);
    const s = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false })
    );
    s.scale.set(1.6, 1.6, 1);
    return s;
  }
  const navLeft = new THREE.Group();
  const navLeftDot = new THREE.Mesh(
    new THREE.SphereGeometry(0.14, 8, 6),
    new THREE.MeshBasicMaterial({ color: 0xff2020 })
  );
  navLeft.add(navLeftDot, navHalo('rgba(255,32,32,1)'));
  navLeft.position.set(-5.55, 1.3, -0.7);
  group.add(navLeft);
  const navRight = new THREE.Group();
  const navRightDot = new THREE.Mesh(
    new THREE.SphereGeometry(0.14, 8, 6),
    new THREE.MeshBasicMaterial({ color: 0x20ff60 })
  );
  navRight.add(navRightDot, navHalo('rgba(32,255,96,1)'));
  navRight.position.set(5.55, 1.3, -0.7);
  group.add(navRight);
  // White tail strobe.
  const strobe = new THREE.Mesh(
    new THREE.SphereGeometry(0.12, 8, 6),
    new THREE.MeshBasicMaterial({ color: 0xffffff })
  );
  strobe.position.set(0, 0.35, 4.55);
  group.add(strobe);

  return { group, prop, navLeft, navRight };
}
