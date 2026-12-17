import * as THREE from "three";
import { acesFilmic } from "./tonemap.ts";
import type { SiteTheme } from "./levels.ts";

/**
 * Static job-site dressing. Props sit in the corners, on the high-rise, and
 * outside the fence so the hook, the loads, the set rings, and the lowboy
 * pad stay in the open. Shared boxes and instances keep the draw count small
 * enough for a phone.
 */
export type SiteLook = {
  applyNight: (amount: number, floodBoost?: number) => void;
  /** Swap the dressing set for the level's site. Cheap after the first call. */
  setTheme: (theme: SiteTheme) => void;
  /** Advance site-specific motion without coupling scenery to crane physics. */
  update: (dt: number) => void;
};

type Lights = {
  renderer: THREE.WebGLRenderer;
  hemi: THREE.HemisphereLight;
  sun: THREE.DirectionalLight;
  lampA: THREE.PointLight;
  lampB: THREE.PointLight;
  fog: THREE.FogExp2;
  ground: THREE.MeshStandardMaterial;
  /** Yard-only furniture built in world.ts, toggled with the site theme. */
  yardBase: THREE.Object3D;
  containers: THREE.Object3D[];
  rise: THREE.Object3D;
};

const CITY: readonly [number, number, number, number, number][] = [
  [-48, -62, 12, 9, 16],
  [-30, -66, 14, 10, 26],
  [-10, -60, 10, 8, 12],
  [8, -68, 16, 11, 32],
  [28, -62, 9, 9, 18],
  [46, -66, 12, 10, 22],
  [62, -16, 8, 14, 20],
  [64, 14, 10, 12, 14],
  [58, 36, 11, 9, 28],
  [-64, -8, 9, 16, 18],
  [-66, 22, 10, 12, 24],
  [-56, 44, 14, 8, 13],
  [16, 66, 18, 10, 30],
  [-12, 68, 12, 9, 16],
  [42, 64, 11, 11, 21],
];

/**
 * Static yard props are casters too. The sun's frustum is tight around the
 * crane, so meshes far outside the work area cost nothing in the shadow pass.
 */
function castShadows(root: THREE.Object3D) {
  root.traverse((part) => {
    const mesh = part as THREE.Mesh;
    if (mesh.isMesh) mesh.castShadow = true;
  });
}

export function dressSite(scene: THREE.Scene, lights: Lights): SiteLook {
  const dirt = new THREE.MeshStandardMaterial({ color: 0x8d7b62, roughness: 0.96, metalness: 0 });
  const gravel = new THREE.MeshStandardMaterial({ color: 0x6e675c, roughness: 0.94, metalness: 0.02 });
  const asphalt = new THREE.MeshStandardMaterial({ color: 0x3a424c, roughness: 0.92, metalness: 0.04 });
  const paint = new THREE.MeshStandardMaterial({ color: 0xe3a23a, roughness: 0.6, metalness: 0.05 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x2c3238, roughness: 0.7, metalness: 0.35 });
  const steel = new THREE.MeshStandardMaterial({ color: 0xb7c0c8, roughness: 0.45, metalness: 0.45 });
  const rust = new THREE.MeshStandardMaterial({ color: 0x8a5a3a, roughness: 0.75, metalness: 0.2 });
  const cabMat = new THREE.MeshStandardMaterial({ color: 0xc4492c, roughness: 0.55, metalness: 0.15 });
  const mixerMat = new THREE.MeshStandardMaterial({ color: 0xd7dee6, roughness: 0.5, metalness: 0.2 });
  const glass = new THREE.MeshStandardMaterial({
    color: 0x1c3148,
    emissive: 0xf2e2b0,
    emissiveIntensity: 0.05,
    roughness: 0.25,
    metalness: 0.1,
  });
  const coneMat = new THREE.MeshStandardMaterial({ color: 0xe07a2f, roughness: 0.7 });
  const windowMat = new THREE.MeshStandardMaterial({
    color: 0x16222e,
    roughness: 0.16,
    metalness: 0.55,
  });
  const lampMat = new THREE.MeshStandardMaterial({
    color: 0xf7e7c0,
    emissive: 0xffe1a8,
    emissiveIntensity: 0.2,
    roughness: 0.4,
  });
  const cityMat = new THREE.MeshStandardMaterial({ color: 0x8e96a0, roughness: 0.82, metalness: 0.04 });

  const box = new THREE.BoxGeometry(1, 1, 1);
  const cyl = new THREE.CylinderGeometry(0.5, 0.5, 1, 8);
  const coneGeo = new THREE.ConeGeometry(0.28, 0.7, 7);
  const dummy = new THREE.Object3D();

  // The rental yard dressing: roads, laydown, gate, parked machines and the
  // site fence. Only the yard and warehouse themes keep it; every other site
  // gets its own ground and boundary in its theme group.
  const yard = new THREE.Group();
  scene.add(yard);

  const skirt = new THREE.Mesh(new THREE.RingGeometry(50, 180, 36), dirt);
  skirt.rotation.x = -Math.PI / 2;
  skirt.position.y = 0.005;
  yard.add(skirt);

  const laydown = new THREE.Mesh(box, gravel);
  laydown.scale.set(16, 0.06, 18);
  laydown.position.set(-38, 0.04, -30);
  const bay = new THREE.Mesh(box, asphalt);
  bay.scale.set(20, 0.05, 16);
  bay.position.set(4, 0.035, 10);
  yard.add(laydown, bay);

  for (const [x, z, sx, sz] of [
    [4, 17.2, 16, 0.16],
    [4, 2.8, 16, 0.16],
    [12.2, 10, 0.16, 14],
    [-4.2, 10, 0.16, 14],
  ] as const) {
    const stripe = new THREE.Mesh(box, paint);
    stripe.scale.set(sx, 0.02, sz);
    stripe.position.set(x, 0.06, z);
    yard.add(stripe);
  }
  for (let x = -36; x <= 36; x += 8) {
    if (Math.abs(x + 8) < 6) continue;
    const dash = new THREE.Mesh(box, paint);
    dash.scale.set(2.4, 0.02, 0.16);
    dash.position.set(x, 0.055, 2);
    yard.add(dash);
  }

  const city = new THREE.InstancedMesh(box, cityMat, CITY.length);
  const caps = new THREE.InstancedMesh(box, dark, CITY.length);
  const windows = new THREE.InstancedMesh(box, glass, CITY.length);
  CITY.forEach(([x, z, sx, sz, sy], i) => {
    dummy.position.set(x, sy / 2, z);
    dummy.scale.set(sx, sy, sz);
    dummy.rotation.set(0, 0, 0);
    dummy.updateMatrix();
    city.setMatrixAt(i, dummy.matrix);
    dummy.position.set(x, sy - 0.35, z);
    dummy.scale.set(sx * 1.06, 0.7, sz * 1.06);
    dummy.updateMatrix();
    caps.setMatrixAt(i, dummy.matrix);
    const face = Math.atan2(-x, -z);
    dummy.position.set(x + Math.sin(face) * (sx * 0.5 + 0.08), sy * 0.58, z + Math.cos(face) * (sz * 0.5 + 0.08));
    dummy.scale.set(sx * 0.55, sy * 0.22, 0.12);
    dummy.rotation.set(0, face, 0);
    dummy.updateMatrix();
    windows.setMatrixAt(i, dummy.matrix);
  });
  city.instanceMatrix.needsUpdate = true;
  caps.instanceMatrix.needsUpdate = true;
  windows.instanceMatrix.needsUpdate = true;
  scene.add(city, caps, windows);

  const postCount = 40;
  const posts = new THREE.InstancedMesh(box, dark, postCount);
  let post = 0;
  for (const edge of [-47.5, 47.5]) {
    for (let x = -44; x <= 44; x += 4) {
      if (Math.abs(x + 8) < 5 || post >= postCount) continue;
      dummy.position.set(x, 0.8, edge);
      dummy.scale.set(0.16, 1.6, 0.16);
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      posts.setMatrixAt(post, dummy.matrix);
      post += 1;
    }
  }
  posts.count = post;
  posts.instanceMatrix.needsUpdate = true;
  yard.add(posts);
  for (const edge of [-47.5, 47.5]) {
    for (const [x, len] of [
      [-26, 32],
      [18, 48],
    ] as const) {
      const rail = new THREE.Mesh(box, paint);
      rail.scale.set(len, 0.08, 0.08);
      rail.position.set(x, 1.15, edge);
      yard.add(rail);
    }
  }

  const gate = new THREE.Group();
  gate.position.set(-46.5, 0, 2);
  const gatePostL = new THREE.Mesh(box, dark);
  const gatePostR = new THREE.Mesh(box, dark);
  gatePostL.scale.set(0.28, 3.2, 0.28);
  gatePostR.scale.set(0.28, 3.2, 0.28);
  gatePostL.position.set(0, 1.6, -3.6);
  gatePostR.position.set(0, 1.6, 3.6);
  const gateBar = new THREE.Mesh(box, paint);
  gateBar.scale.set(0.12, 0.16, 7.4);
  gateBar.position.set(0, 2.9, 0);
  gate.add(gatePostL, gatePostR, gateBar);
  yard.add(gate);

  addBeams(yard, box, steel, -38, -30);
  addSpools(yard, cyl, rust, -34, -36);
  addPlates(yard, box, steel, 28.6, 13.4);
  addTruck(yard, box, cyl, cabMat, dark, steel, lampMat, windowMat, 38, 40, 0.4);
  addMixer(yard, box, cyl, mixerMat, dark, lampMat, windowMat, 22, -42, 0.8);

  const coneCount = 6;
  const cones = new THREE.InstancedMesh(coneGeo, coneMat, coneCount);
  let cone = 0;
  for (let i = 0; i < 8 && cone < coneCount; i += 1) {
    const a = (i / 8) * Math.PI * 2;
    const oz = Math.cos(a) * 10;
    if (oz < -3) continue;
    dummy.position.set(4 + Math.sin(a) * 10, 0.35, 10 + oz);
    dummy.scale.set(1, 1, 1);
    dummy.rotation.set(0, 0, 0);
    dummy.updateMatrix();
    cones.setMatrixAt(cone, dummy.matrix);
    cone += 1;
  }
  cones.count = cone;
  cones.instanceMatrix.needsUpdate = true;
  yard.add(cones);

  const towerA = lightTower(box, dark, paint, lampMat, -27.2, -24.5);
  const towerB = lightTower(box, dark, paint, lampMat, 25.2, 16.2);
  scene.add(towerA, towerB);
  const floodA = new THREE.PointLight(0xffe1a8, 6, 28, 2);
  floodA.position.set(-27.2, 6.2, -24.5);
  const floodB = new THREE.PointLight(0xffe1a8, 6, 26, 2);
  floodB.position.set(25.2, 6.2, 16.2);
  const riseLamp = new THREE.PointLight(0xfff1d0, 4, 22, 2);
  riseLamp.position.set(34, 8, -26);
  scene.add(floodA, floodB, riseLamp);

  const riseDressing = dressRise(box, steel, paint, dark);
  scene.add(riseDressing);

  let siteFogDensity = 0.004;
  const siteThemes = dressThemes(
    scene,
    box,
    cyl,
    {
      shed: new THREE.MeshStandardMaterial({ color: 0xb9c2ca, roughness: 0.74, metalness: 0.1 }),
      roof: new THREE.MeshStandardMaterial({ color: 0x39424b, roughness: 0.7, metalness: 0.25 }),
      slab: new THREE.MeshStandardMaterial({ color: 0xc5ced6, roughness: 0.9, metalness: 0 }),
      // Sits just above the dirt skirt; the offset stops the two large planes
      // from z-fighting into stripes at the far edge of the quay.
      water: new THREE.MeshStandardMaterial({
        color: 0x2a6180,
        roughness: 0.16,
        metalness: 0.3,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      }),
      pallet: new THREE.MeshStandardMaterial({ color: 0xa88a5f, roughness: 0.66, metalness: 0.2 }),
      containers: [0x2f6d7a, 0x8a4a3a, 0x4a6a4a, 0x9a7a34, 0x3c4a6a].map(
        (color) => new THREE.MeshStandardMaterial({ color, roughness: 0.66, metalness: 0.2 }),
      ),
      steel,
      rust,
      paint,
      dark,
    },
    [city, caps, windows],
    (density) => { siteFogDensity = density; },
    { yard, riseDressing, yardBase: lights.yardBase, containers: lights.containers, rise: lights.rise },
  );

  const moonMat = new THREE.SpriteMaterial({ color: 0xf4efe4, transparent: true, opacity: 0 });
  const moon = new THREE.Sprite(moonMat);
  moon.position.set(-18, 52, -36);
  moon.scale.set(7, 7, 1);
  scene.add(moon);

  const nightSky = new THREE.Color(0x101820);
  const dayHemi = new THREE.Color(0xf2f7fb);
  const nightHemi = new THREE.Color(0x24344a);
  const dayGround = new THREE.Color(0xd9d3c6);
  const nightGround = new THREE.Color(0x1a140e);
  const daySun = new THREE.Color(0xfffaf2);
  const nightSun = new THREE.Color(0xb7c9dc);
  const nightSlab = new THREE.Color(0x3a4248);
  const dayCity = new THREE.Color(0x8e96a0);
  const nightCity = new THREE.Color(0x4a5560);
  const sky = new THREE.Color();

  const clearSky = new THREE.Color();
  return {
    applyNight(amount: number, floodBoost = 0) {
      const t = THREE.MathUtils.clamp(amount, 0, 1);
      sky.copy(siteThemes.sky).lerp(nightSky, t);
      lights.fog.color.copy(sky);
      // Fog is tone-mapped in the shader; the clear colour is not. Hand the
      // clear the curve's output — still linear, because the renderer
      // sRGB-encodes the clear itself — so the horizon meets the sky exactly.
      if (lights.renderer.toneMapping === THREE.ACESFilmicToneMapping) {
        const [r, g, b] = acesFilmic(
          [sky.r, sky.g, sky.b],
          lights.renderer.toneMappingExposure,
        );
        clearSky.setRGB(r, g, b, THREE.LinearSRGBColorSpace);
        lights.renderer.setClearColor(clearSky, 1);
      } else {
        lights.renderer.setClearColor(sky, 1);
      }
      lights.fog.density = siteFogDensity + t * 0.0035;
      lights.hemi.color.copy(dayHemi).lerp(nightHemi, t).multiply(siteThemes.tint);
      lights.hemi.groundColor.copy(dayGround).lerp(nightGround, t);
      lights.hemi.intensity = 1.35 + (0.4 - 1.35) * t;
      lights.sun.color.copy(daySun).lerp(nightSun, t).multiply(siteThemes.tint);
      lights.sun.intensity = 1.25 + (0.36 - 1.25) * t;
      lights.lampA.intensity = 28 + t * 26;
      lights.lampB.intensity = 18 + t * 20;
      floodA.intensity = 6 + t * 28 + floodBoost * (12 + t * 26);
      floodB.intensity = 6 + t * 24 + floodBoost * (10 + t * 22);
      riseLamp.intensity = 4 + t * 18 + floodBoost * (8 + t * 20);
      glass.emissiveIntensity = 0.05 + t * 0.9;
      lampMat.emissiveIntensity = 0.2 + t * 2.6;
      // The environment map is a day sky; fade it with the night mix so machines
      // do not keep reflecting daylight after the sun goes down.
      if (scene.environment) {
        scene.environmentIntensity = 0.28 * (1 - t * 0.65);
      }
      moonMat.opacity = t;
      cityMat.color.copy(dayCity).lerp(nightCity, t);
      lights.ground.color.copy(siteThemes.groundDay).lerp(nightSlab, t * 0.55).multiply(siteThemes.tint);
    },
    setTheme: siteThemes.setTheme,
    update: siteThemes.update,
  };
}

function addBeams(parent: THREE.Object3D, box: THREE.BoxGeometry, mat: THREE.Material, x: number, z: number) {
  for (let i = 0; i < 4; i += 1) {
    const beam = new THREE.Mesh(box, mat);
    beam.castShadow = true;
    beam.scale.set(0.28, 0.22, 7.2);
    beam.position.set(x - 1.2 + i * 0.42, 0.2 + i * 0.18, z);
    parent.add(beam);
  }
}

function addSpools(parent: THREE.Object3D, cyl: THREE.CylinderGeometry, mat: THREE.Material, x: number, z: number) {
  for (const [dx, dz] of [
    [0, 0],
    [1.3, 0.4],
  ] as const) {
    const spool = new THREE.Mesh(cyl, mat);
    spool.castShadow = true;
    spool.scale.set(0.9, 0.7, 0.9);
    spool.rotation.z = Math.PI / 2;
    spool.position.set(x + dx, 0.45, z + dz);
    parent.add(spool);
  }
}

function addPlates(parent: THREE.Object3D, box: THREE.BoxGeometry, mat: THREE.Material, x: number, z: number) {
  for (let i = 0; i < 3; i += 1) {
    const plate = new THREE.Mesh(box, mat);
    plate.castShadow = true;
    plate.scale.set(1.6, 0.12, 2.4);
    plate.position.set(x, 0.12 + i * 0.14, z);
    parent.add(plate);
  }
}

function addTruck(
  parent: THREE.Object3D,
  box: THREE.BoxGeometry,
  cyl: THREE.CylinderGeometry,
  cabMat: THREE.Material,
  dark: THREE.Material,
  steel: THREE.Material,
  lampMat: THREE.Material,
  windowMat: THREE.Material,
  x: number,
  z: number,
  rot: number,
) {
  const truck = new THREE.Group();
  truck.position.set(x, 0, z);
  truck.rotation.y = rot;
  const cab = new THREE.Mesh(box, cabMat);
  cab.scale.set(2.3, 1.8, 2.2);
  cab.position.set(0, 1.35, -3.1);
  const bed = new THREE.Mesh(box, dark);
  bed.scale.set(2.4, 0.35, 6.4);
  bed.position.set(0, 1.05, 1.1);
  truck.add(cab, bed);
  const windshield = new THREE.Mesh(box, windowMat);
  windshield.scale.set(1.9, 0.6, 0.06);
  windshield.position.set(0, 1.72, -4.18);
  const sideWindowL = new THREE.Mesh(box, windowMat);
  sideWindowL.scale.set(0.06, 0.55, 1.2);
  sideWindowL.position.set(1.16, 1.72, -3.1);
  const sideWindowR = sideWindowL.clone();
  sideWindowR.position.x = -1.16;
  truck.add(windshield, sideWindowL, sideWindowR);
  for (const lx of [-0.72, 0.72]) {
    const lamp = new THREE.Mesh(box, lampMat);
    lamp.scale.set(0.34, 0.2, 0.08);
    lamp.position.set(lx, 0.95, -4.22);
    truck.add(lamp);
  }
  for (let i = 0; i < 3; i += 1) {
    const stick = new THREE.Mesh(box, steel);
    stick.scale.set(0.22, 0.18, 5.6);
    stick.position.set(-0.6 + i * 0.55, 1.4, 1.2);
    truck.add(stick);
  }
  for (const [wx, wz] of [
    [1.15, -3.2],
    [-1.15, -3.2],
    [1.15, 1.4],
    [-1.15, 1.4],
    [1.15, 3.2],
    [-1.15, 3.2],
  ] as const) {
    const wheel = new THREE.Mesh(cyl, dark);
    wheel.scale.set(0.72, 0.4, 0.72);
    wheel.rotation.z = Math.PI / 2;
    wheel.position.set(wx, 0.36, wz);
    const hub = new THREE.Mesh(cyl, steel);
    hub.scale.set(0.3, 0.07, 0.3);
    hub.rotation.z = Math.PI / 2;
    hub.position.set(wx + Math.sign(wx) * 0.22, 0.36, wz);
    truck.add(wheel, hub);
  }
  castShadows(truck);
  parent.add(truck);
}

function addMixer(
  parent: THREE.Object3D,
  box: THREE.BoxGeometry,
  cyl: THREE.CylinderGeometry,
  body: THREE.Material,
  dark: THREE.Material,
  lampMat: THREE.Material,
  windowMat: THREE.Material,
  x: number,
  z: number,
  rot: number,
) {
  const truck = new THREE.Group();
  truck.position.set(x, 0, z);
  truck.rotation.y = rot;
  // Frame first: every other part sits on it, so nothing floats.
  const frame = new THREE.Mesh(box, dark);
  frame.scale.set(1.7, 0.3, 5.4);
  frame.position.set(0, 0.82, 0);
  const cab = new THREE.Mesh(box, body);
  cab.scale.set(2.2, 1.7, 2);
  cab.position.set(0, 1.85, -2.7);
  // Tapered bowl: wide at the mouth, narrow at the discharge end.
  const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.62, 1, 12), dark);
  drum.scale.set(1.15, 2.8, 1.15);
  drum.rotation.x = Math.PI / 2 - 0.14;
  drum.position.set(0, 1.62, 0.55);
  const hopper = new THREE.Mesh(box, dark);
  hopper.scale.set(1.1, 0.5, 0.8);
  hopper.position.set(0, 2.2, -1.05);
  truck.add(frame, cab, drum, hopper);
  const windshield = new THREE.Mesh(box, windowMat);
  windshield.scale.set(1.85, 0.55, 0.06);
  windshield.position.set(0, 1.95, -3.72);
  const sideWindowL = new THREE.Mesh(box, windowMat);
  sideWindowL.scale.set(0.06, 0.5, 1.1);
  sideWindowL.position.set(1.12, 1.95, -2.7);
  const sideWindowR = sideWindowL.clone();
  sideWindowR.position.x = -1.12;
  const chute = new THREE.Mesh(box, dark);
  chute.scale.set(0.5, 0.18, 2.3);
  chute.position.set(0, 1.15, 2.6);
  chute.rotation.x = 0.34;
  const chuteLamp = new THREE.Mesh(box, lampMat);
  chuteLamp.scale.set(0.36, 0.14, 0.06);
  chuteLamp.position.set(0, 1.55, -3.74);
  truck.add(windshield, sideWindowL, sideWindowR, chute, chuteLamp);
  for (const [wx, wz] of [
    [1.05, -2.7],
    [-1.05, -2.7],
    [1.05, 1.7],
    [-1.05, 1.7],
  ] as const) {
    const wheel = new THREE.Mesh(cyl, dark);
    wheel.scale.set(0.7, 0.38, 0.7);
    wheel.rotation.z = Math.PI / 2;
    wheel.position.set(wx, 0.35, wz);
    const hub = new THREE.Mesh(cyl, body);
    hub.scale.set(0.28, 0.06, 0.28);
    hub.rotation.z = Math.PI / 2;
    hub.position.set(wx + Math.sign(wx) * 0.21, 0.35, wz);
    truck.add(wheel, hub);
  }
  castShadows(truck);
  parent.add(truck);
}

function lightTower(
  box: THREE.BoxGeometry,
  dark: THREE.Material,
  paint: THREE.Material,
  lampMat: THREE.Material,
  x: number,
  z: number,
) {
  const tower = new THREE.Group();
  tower.position.set(x, 0, z);
  const base = new THREE.Mesh(box, dark);
  base.scale.set(1.2, 0.24, 1.6);
  base.position.y = 0.12;
  const mast = new THREE.Mesh(box, dark);
  mast.scale.set(0.18, 6.2, 0.18);
  mast.position.y = 3.1;
  const head = new THREE.Mesh(box, paint);
  head.scale.set(1.4, 0.28, 0.35);
  head.position.y = 6.15;
  const glare = new THREE.Mesh(box, lampMat);
  glare.scale.set(1.26, 0.2, 0.06);
  glare.position.set(0, 6.0, 0.16);
  tower.add(base, mast, head, glare);
  castShadows(tower);
  return tower;
}

function dressRise(
  box: THREE.BoxGeometry,
  steel: THREE.Material,
  paint: THREE.Material,
  dark: THREE.Material,
) {
  const rise = new THREE.Group();
  rise.position.set(40, 0, -32);
  for (const level of [1, 2, 3, 4]) {
    const y = 3.2 * level + 0.42;
    for (const [sx, sz, px, pz] of [
      [12.2, 0.08, 0, -5],
      [12.2, 0.08, 0, 5],
      [0.08, 10, -6, 0],
      [0.08, 10, 6, 0],
    ] as const) {
      const rail = new THREE.Mesh(box, paint);
      rail.scale.set(sx, 0.08, sz);
      rail.position.set(px, y, pz);
      rise.add(rail);
    }
  }
  for (const z of [-4, -1.2, 1.6, 4]) {
    const pole = new THREE.Mesh(box, dark);
    pole.scale.set(0.12, 13.4, 0.12);
    pole.position.set(6.35, 6.7, z);
    rise.add(pole);
  }
  for (const y of [3.5, 6.7, 9.9, 12.6]) {
    const plank = new THREE.Mesh(box, steel);
    plank.scale.set(0.7, 0.08, 9.2);
    plank.position.set(6.15, y, 0);
    rise.add(plank);
  }
  const deckWood = new THREE.MeshStandardMaterial({ color: 0x98724f, roughness: 0.86, metalness: 0.02 });
  const deckWoodAlt = new THREE.MeshStandardMaterial({ color: 0xa9825c, roughness: 0.84, metalness: 0.02 });
  // The top floor is a finished rooftop terrace: timber boards sit exactly at
  // the roof-set height, inside the existing parapet rails.
  for (let i = 0; i < 10; i += 1) {
    const board = new THREE.Mesh(box, i % 2 === 0 ? deckWood : deckWoodAlt);
    board.scale.set(1.06, 0.16, 9.0);
    board.position.set(-4.77 + i * 1.06, 13.03, 0);
    rise.add(board);
  }
  const hoist = new THREE.Mesh(box, dark);
  hoist.scale.set(0.35, 14.5, 0.35);
  hoist.position.set(-6.5, 7.2, 3.4);
  const cage = new THREE.Mesh(box, paint);
  cage.scale.set(0.7, 1.1, 0.8);
  cage.position.set(-6.15, 4.2, 3.4);
  const tarp = new THREE.Mesh(box, paint);
  tarp.scale.set(8, 2.4, 0.08);
  tarp.position.set(0, 8.2, 5.15);
  rise.add(hoist, cage, tarp);
  castShadows(rise);
  return rise;
}

type SiteMats = {
  shed: THREE.Material;
  roof: THREE.Material;
  slab: THREE.Material;
  water: THREE.Material;
  pallet: THREE.Material;
  containers: THREE.Material[];
  steel: THREE.Material;
  rust: THREE.Material;
  paint: THREE.Material;
  dark: THREE.Material;
};

const THEME_TINT: Record<SiteTheme, number> = {
  yard: 0xffffff,
  warehouse: 0xdfe2e4,
  steel: 0xd6cbb9,
  tower: 0xe6e9eb,
  downtown: 0xdfe6ee,
  port: 0xcfdbe1,
  harbor: 0xc6d4de,
  residential: 0xe4ded1,
  windFarm: 0xdde6dc,
  solarField: 0xf0e4c8,
  railyard: 0xd8d6cf,
};

/** Day sky colour per site, so each landscape has its own air. */
const THEME_SKY: Record<SiteTheme, number> = {
  yard: 0xd7e3ec,
  warehouse: 0xcfd8df,
  steel: 0xdccfb8,
  tower: 0xb8d4ec,
  downtown: 0xb6cade,
  port: 0xcfdde4,
  harbor: 0xb0c4d4,
  residential: 0xe2e7e6,
  windFarm: 0xcfdfe8,
  solarField: 0xeedcb6,
  railyard: 0xd2d5d0,
};

/** Base haze per site. Night adds a little on top. */
const THEME_FOG: Record<SiteTheme, number> = {
  yard: 0.004,
  warehouse: 0.005,
  steel: 0.004,
  tower: 0.0022,
  downtown: 0.0032,
  port: 0.0028,
  harbor: 0.0034,
  residential: 0.012,
  windFarm: 0.0028,
  solarField: 0.0042,
  railyard: 0.0038,
};

type SiteToggles = {
  yard: THREE.Object3D;
  riseDressing: THREE.Object3D;
  yardBase: THREE.Object3D;
  containers: THREE.Object3D[];
  rise: THREE.Object3D;
};

type ThemeGroup =
  | "warehouse"
  | "steel"
  | "tower"
  | "downtown"
  | "port"
  | "harbor"
  | "residential"
  | "windFarm"
  | "solarField"
  | "railyard";

type ThemeLayout = {
  groups: ThemeGroup[];
  /** Rental yard dressing: roads, gate, parked machines, fence and dirt skirt. */
  yard: boolean;
  /** The old yard skyline blocks. */
  skyline: boolean;
  /** Roads, grid, office and edge fence from world.ts. */
  yardBase: boolean;
  containers: boolean;
  /** High-rise frame, only for the roof jobs. */
  rise: boolean;
  /** Day colour of the big ground disc. */
  ground: number;
};

/** What each theme keeps and what it hides, so no two sites share a set. */
const THEME_LAYOUT: Record<SiteTheme, ThemeLayout> = {
  yard: { groups: [], yard: true, skyline: true, yardBase: true, containers: true, rise: false, ground: 0xc5ced6 },
  warehouse: { groups: ["warehouse"], yard: true, skyline: true, yardBase: true, containers: true, rise: false, ground: 0xbcc5cd },
  steel: { groups: ["steel"], yard: false, skyline: false, yardBase: false, containers: false, rise: false, ground: 0x8a7a66 },
  tower: { groups: ["tower"], yard: false, skyline: true, yardBase: false, containers: false, rise: true, ground: 0xa7a39c },
  downtown: { groups: ["downtown"], yard: false, skyline: false, yardBase: false, containers: false, rise: true, ground: 0x686c71 },
  port: { groups: ["port"], yard: false, skyline: false, yardBase: false, containers: true, rise: false, ground: 0x969289 },
  harbor: { groups: ["port", "harbor"], yard: false, skyline: false, yardBase: false, containers: true, rise: false, ground: 0x767871 },
  residential: { groups: ["residential"], yard: false, skyline: false, yardBase: false, containers: false, rise: false, ground: 0x64805a },
  windFarm: { groups: ["windFarm"], yard: false, skyline: false, yardBase: false, containers: false, rise: false, ground: 0x70804f },
  solarField: { groups: ["solarField"], yard: false, skyline: false, yardBase: false, containers: false, rise: false, ground: 0x9c9460 },
  railyard: { groups: ["railyard"], yard: false, skyline: false, yardBase: false, containers: false, rise: false, ground: 0x6f675d },
};

/**
 * One dressing set per site theme, all outside the fence so nothing the crane
 * can hit moves. Built once; setTheme just toggles the groups and the skyline.
 */
function dressThemes(
  scene: THREE.Scene,
  box: THREE.BoxGeometry,
  cyl: THREE.CylinderGeometry,
  mats: SiteMats,
  skyline: THREE.Object3D[],
  setFogDensity: (density: number) => void,
  toggles: SiteToggles,
) {
  const groups: Record<Exclude<SiteTheme, "yard">, THREE.Group> = {
    warehouse: new THREE.Group(),
    steel: new THREE.Group(),
    tower: new THREE.Group(),
    downtown: new THREE.Group(),
    port: new THREE.Group(),
    harbor: new THREE.Group(),
    residential: new THREE.Group(),
    windFarm: new THREE.Group(),
    solarField: new THREE.Group(),
    railyard: new THREE.Group(),
  };
  for (const group of Object.values(groups)) {
    group.visible = false;
    scene.add(group);
  }
  const millGlass = new THREE.MeshStandardMaterial({
    color: 0x1c3148,
    emissive: 0xf2e2b0,
    emissiveIntensity: 0.06,
    roughness: 0.25,
    metalness: 0.1,
  });
  const headLamp = new THREE.MeshStandardMaterial({
    color: 0xf7e7c0,
    emissive: 0xffe1a8,
    emissiveIntensity: 0.6,
    roughness: 0.4,
  });

  // Land ring beyond the fence replaces the bare dirt skirt with each site's
  // own ground: grass, ballast, paving or dry field.
  const landMat = (color: number) =>
    new THREE.MeshStandardMaterial({
      color,
      roughness: 0.98,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
  const landMats: Partial<Record<SiteTheme, THREE.Material>> = {
    warehouse: landMat(0x857b6b),
    steel: landMat(0x7b6c5c),
    tower: landMat(0x6b6e72),
    downtown: landMat(0x565b61),
    port: landMat(0x6e6d67),
    harbor: landMat(0x656964),
    residential: landMat(0x55764b),
    windFarm: landMat(0x778656),
    solarField: landMat(0x97985d),
    railyard: landMat(0x6c675f),
  };
  const land = new THREE.Mesh(new THREE.RingGeometry(50, 190, 48), mats.slab);
  land.rotation.x = -Math.PI / 2;
  land.position.y = 0.012;
  land.receiveShadow = true;
  land.visible = false;
  scene.add(land);

  const add = (
    parent: THREE.Group,
    mat: THREE.Material,
    sx: number,
    sy: number,
    sz: number,
    x: number,
    y: number,
    z: number,
  ) => {
    const mesh = new THREE.Mesh(box, mat);
    mesh.scale.set(sx, sy, sz);
    mesh.position.set(x, y, z);
    parent.add(mesh);
    return mesh;
  };

  // Warehouse estate: long low sheds with roller doors and trailers at the dock.
  for (const [x, w] of [
    [-30, 26],
    [0, 24],
    [30, 26],
  ] as const) {
    add(groups.warehouse, mats.shed, w, 7, 14, x, 3.5, 62);
    add(groups.warehouse, mats.roof, w + 1, 0.5, 15, x, 7.2, 62);
    for (let i = 0; i < 3; i += 1) {
      const doorX = x - w / 3 + i * (w / 3);
      add(groups.warehouse, mats.roof, 4.6, 4.8, 0.2, doorX, 2.4, 54.9);
      add(groups.warehouse, mats.paint, 4.9, 0.2, 0.24, doorX, 4.9, 54.9);
    }
  }
  for (const [x, rot] of [
    [14, 0.3],
    [20, -0.25],
  ] as const) {
    const trailer = new THREE.Group();
    trailer.position.set(x, 0, 52);
    trailer.rotation.y = rot;
    add(trailer, mats.steel, 2.5, 0.3, 11, 0, 0.95, 0);
    add(trailer, mats.dark, 2.5, 2.4, 2.4, 0, 1.8, -5.2);
    for (const z of [-4.4, 4.2]) {
      const wheel = new THREE.Mesh(cyl, mats.dark);
      wheel.scale.set(0.62, 0.4, 0.62);
      wheel.rotation.z = Math.PI / 2;
      wheel.position.set(1.15, 0.42, z);
      trailer.add(wheel);
    }
    groups.warehouse.add(trailer);
  }
  for (let i = 0; i < 6; i += 1) {
    add(groups.warehouse, mats.pallet, 1.2, 0.16, 1, -19 + (i % 2) * 1.4, 0.1 + Math.floor(i / 2) * 0.18, 52 - (i % 3) * 0.4);
  }

  // Steel yard: racking, pipe stacks and plate piles across the north fence.
  for (const x of [-22, 0, 22]) {
    for (const dx of [-2.4, 2.4]) add(groups.steel, mats.dark, 0.34, 8.5, 0.34, x + dx, 4.25, -56);
    for (let j = 0; j < 9; j += 1) {
      add(groups.steel, j % 3 === 1 ? mats.rust : mats.steel, 7.4, 0.34, 0.7, x, 0.35 + j * 0.42, -56 + (j % 2) * 0.5);
    }
    add(groups.steel, mats.paint, 7.8, 0.18, 0.9, x, 4.2, -56);
  }
  for (let i = 0; i < 12; i += 1) {
    const pipe = new THREE.Mesh(cyl, i % 3 === 0 ? mats.rust : mats.steel);
    pipe.scale.set(0.34, 10, 0.34);
    pipe.rotation.x = Math.PI / 2;
    pipe.position.set(34 + (i % 4) * 0.8, 0.35 + Math.floor(i / 4) * 0.7, -54);
    groups.steel.add(pipe);
  }
  for (let i = 0; i < 6; i += 1) add(groups.steel, mats.steel, 3.2, 0.16, 2.4, -36, 0.12 + i * 0.18, -54);
  // A mill hall, chimneys and a gantry give the steel yard its own skyline.
  for (const [x, w, h] of [
    [-24, 66, 13],
    [42, 50, 17],
  ] as const) {
    add(groups.steel, mats.shed, w, h, 22, x, h / 2, -84);
    add(groups.steel, mats.roof, w + 1.5, 0.8, 23, x, h + 0.4, -84);
    for (let wx = x - w / 2 + 5; wx <= x + w / 2 - 5; wx += 6) {
      add(groups.steel, millGlass, 3.4, 2.2, 0.2, wx, h * 0.66, -72.9);
    }
    add(groups.steel, mats.dark, 6, 6, 0.24, x + w * 0.18, 3, -72.9);
  }
  for (const [x, z, h] of [
    [-60, -72, 32],
    [-12, -110, 40],
    [80, -80, 30],
  ] as const) {
    const stack = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 2.4, h, 12), mats.shed);
    stack.position.set(x, h / 2, z);
    groups.steel.add(stack);
    for (const y of [0.62, 0.84]) {
      const r = 1.5 + (2.4 - 1.5) * (1 - y);
      const band = new THREE.Mesh(new THREE.CylinderGeometry(r + 0.08, r + 0.1, 2, 12), mats.paint);
      band.position.set(x, h * y, z);
      groups.steel.add(band);
    }
  }
  for (const z of [-28, 28]) {
    for (const dx of [-4, 4]) add(groups.steel, mats.dark, 0.7, 15, 0.7, -64 + dx, 7.5, z);
    add(groups.steel, mats.paint, 9.4, 1.6, 1.4, -64, 15.6, z);
  }
  for (const x of [-68.6, -59.4]) add(groups.steel, mats.paint, 1.2, 1.4, 58, x, 15.6, 0);
  add(groups.steel, mats.dark, 3.2, 1.8, 3.2, -64, 14.2, 4);
  for (const z of [-14, -8, 8, 14]) {
    for (let i = 0; i < 3; i += 1) {
      add(groups.steel, i === 1 ? mats.rust : mats.steel, 9, 0.34, 0.6, -64, 0.35 + i * 0.42, z);
    }
  }
  for (const [x, z] of [
    [54, 32],
    [61, 38],
    [56, 45],
    [64, 50],
  ] as const) {
    const coil = new THREE.Mesh(cyl, mats.steel);
    coil.scale.set(2.2, 1.6, 2.2);
    coil.rotation.z = Math.PI / 2;
    coil.position.set(x, 1.1, z);
    groups.steel.add(coil);
  }
  // Beam stock along the south edge so the yard reads from every angle.
  for (const x of [-30, -18, -6, 6]) {
    for (let j = 0; j < 4; j += 1) {
      add(groups.steel, j % 2 ? mats.rust : mats.steel, 9, 0.34, 0.7, x, 0.35 + j * 0.42, 44);
    }
    for (const dx of [-3, 3]) add(groups.steel, mats.dark, 0.34, 2.2, 0.34, x + dx, 1.1, 44);
  }

  // High-rise: hoist, barriers and rebar on the block beside the rise.
  add(groups.tower, mats.paint, 1.3, 26, 1.3, 46, 13, -58);
  add(groups.tower, mats.dark, 2.4, 2.6, 2.2, 45.2, 6, -58);
  for (let i = 0; i < 8; i += 1) add(groups.tower, i % 2 ? mats.paint : mats.slab, 0.5, 1.1, 2.6, 28, 0.55, -54 + i * 3);
  for (let i = 0; i < 5; i += 1) add(groups.tower, mats.rust, 1.6, 0.5, 6, -46, 0.3 + (i % 2) * 0.5, -56 + Math.floor(i / 2) * 2);

  // Docks: a concrete quay island, stacked boxes and gantry cranes at the edge.
  const port = groups.port;
  // The quay is an island: water starts 52 m out on every side.
  for (const [x, z, sx, sz] of [
    [0, 112, 380, 120],
    [0, -112, 380, 120],
    [112, 0, 120, 380],
    [-112, 0, 120, 380],
  ] as const) {
    const sea = new THREE.Mesh(box, mats.water);
    sea.scale.set(sx, 0.1, sz);
    sea.position.set(x, 0.02, z);
    port.add(sea);
  }
  // Painted quay edge, bollards and box stacks on the north and south quays.
  for (const edge of [-1, 1]) {
    add(port, mats.paint, 98, 0.04, 0.5, 0, 0.06, edge * 50.5);
    for (let i = 0; i < 11; i += 1) {
      const bollard = new THREE.Mesh(cyl, mats.dark);
      bollard.scale.set(0.44, 1.0, 0.44);
      bollard.position.set(-40 + i * 8, 0.5, edge * 48.6);
      port.add(bollard);
    }
    for (let row = 0; row < 2; row += 1) {
      for (let i = 0; i < 6; i += 1) {
        const can = mats.containers[(i + row) % mats.containers.length]!;
        add(port, can, 2.6, 2.6, 6, -44 + i * 3, 1.3 + row * 2.65, edge * 44);
      }
    }
    for (let row = 0; row < 2; row += 1) {
      for (let i = 0; i < 6; i += 1) {
        const can = mats.containers[(i + row + 2) % mats.containers.length]!;
        add(port, can, 2.6, 2.6, 6, 20 + i * 3, 1.3 + row * 2.65, edge * 44);
      }
    }
  }
  // Stacks down the west and east quay edges.
  for (let i = 0; i < 6; i += 1) {
    add(port, mats.containers[i % mats.containers.length]!, 2.6, 2.6, 6, -46, 1.3, -36 + i * 6.6);
    add(port, mats.containers[(i + 3) % mats.containers.length]!, 2.6, 2.6, 6, 46, 1.3, -26 + i * 6.6);
  }
  // Two gantry cranes on each of the north and south edges, over the gap in the stacks.
  for (const gx of [-9, 9]) {
    for (const gz of [-46, 46]) {
      for (const dx of [-6.5, 6.5]) add(port, mats.paint, 1.2, 22, 1.2, gx + dx, 11, gz);
      add(port, mats.paint, 16, 1.6, 1.8, gx, 22, gz);
      add(port, mats.dark, 3.4, 2.4, 3.4, gx + 4, 19.6, gz);
      add(port, mats.dark, 0.3, 6, 0.3, gx + 4, 16, gz);
    }
  }

  // Maple Lane is a separate off-yard address, not another pad inside the
  // industrial fence. The crane works through a side gate into a real backyard.
  const residential = groups.residential;
  const homeX = -102;
  const homeZ = 30;
  const lawnMat = new THREE.MeshStandardMaterial({ color: 0x55764b, roughness: 0.98 });
  const roadMat = new THREE.MeshStandardMaterial({ color: 0x33393e, roughness: 0.96 });
  const driveMat = new THREE.MeshStandardMaterial({ color: 0x555a5d, roughness: 0.92 });
  const walkMat = new THREE.MeshStandardMaterial({ color: 0xc4c0b4, roughness: 0.94 });
  const sidingMat = new THREE.MeshStandardMaterial({ color: 0xe7dbc4, roughness: 0.9 });
  const sageMat = new THREE.MeshStandardMaterial({ color: 0xa9b69e, roughness: 0.92 });
  const blueMat = new THREE.MeshStandardMaterial({ color: 0xb3c6cd, roughness: 0.9 });
  const shingleMat = new THREE.MeshStandardMaterial({ color: 0x45494b, roughness: 0.86 });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0xf2eee3, roughness: 0.82 });
  const windowMat = new THREE.MeshStandardMaterial({ color: 0x82aebd, roughness: 0.22, metalness: 0.12 });
  const garageMat = new THREE.MeshStandardMaterial({ color: 0xd5d2c8, roughness: 0.82 });
  const doorMat = new THREE.MeshStandardMaterial({ color: 0x536456, roughness: 0.85 });
  const fenceMat = new THREE.MeshStandardMaterial({ color: 0xe6dece, roughness: 0.9 });
  const deckMat = new THREE.MeshStandardMaterial({ color: 0x9b7654, roughness: 0.88 });
  const barkMat = new THREE.MeshStandardMaterial({ color: 0x69513b, roughness: 0.96 });
  const foliageMat = new THREE.MeshStandardMaterial({ color: 0x476b43, roughness: 0.98 });
  const markingMat = new THREE.MeshStandardMaterial({ color: 0xe6cf78, roughness: 0.8 });

  // A five-home residential block makes Maple Lane read as an address, not a prop yard.
  add(residential, lawnMat, 76, 0.08, 50, homeX, 0.025, 31);
  add(residential, roadMat, 76, 0.14, 7.2, homeX, 0.1, 8);
  add(residential, walkMat, 76, 0.16, 0.3, homeX, 0.1, 4.25);
  add(residential, walkMat, 76, 0.16, 0.3, homeX, 0.1, 11.75);
  add(residential, walkMat, 76, 0.12, 1.1, homeX, 0.08, 3.35);
  add(residential, walkMat, 76, 0.12, 1.1, homeX, 0.08, 12.65);
  for (let i = 0; i < 13; i += 1) {
    add(residential, markingMat, 2.5, 0.025, 0.12, -138 + i * 6, 0.18, 8);
  }

  // Front drives and a separate wide side drive through the backyard gate.
  for (const x of [-134, -68]) add(residential, driveMat, 6, 0.12, 18, x, 0.09, 17.5);
  add(residential, driveMat, 7, 0.12, 18, -105, 0.09, 17.5);
  add(residential, driveMat, 8, 0.12, 32, -91.5, 0.09, 24);
  for (const x of [-137.2, -130.8, -71.2, -64.8]) add(residential, walkMat, 0.16, 0.1, 17, x, 0.08, 17.5);
  for (const x of [-108.7, -101.3]) add(residential, walkMat, 0.16, 0.1, 17, x, 0.08, 17.5);
  for (const x of [-95.5, -87.5]) add(residential, walkMat, 0.16, 0.1, 32, x, 0.08, 24);

  // The crane starts on the street; amber chevrons lead into the parking box.
  const setupX = -92;
  const setupZ = 30;
  for (const z of [-4.5, 4.5]) add(residential, markingMat, 7, 0.035, 0.14, setupX, 0.18, setupZ + z);
  for (const x of [-3.5, 3.5]) add(residential, markingMat, 0.14, 0.035, 9, setupX + x, 0.18, setupZ);
  for (const z of [14, 18, 22, 26]) add(residential, markingMat, 1.8, 0.025, 0.16, -91.5, 0.18, z);

  // Main Maple Lane home: gabled roof, garage, entry porch and glazed windows.
  add(residential, sidingMat, 14, 6, 10, homeX, 3, homeZ);
  const mainRoofL = add(residential, shingleMat, 7.8, 0.42, 11.2, homeX - 3.5, 7.45, homeZ);
  mainRoofL.rotation.z = 0.4;
  const mainRoofR = add(residential, shingleMat, 7.8, 0.42, 11.2, homeX + 3.5, 7.45, homeZ);
  mainRoofR.rotation.z = -0.4;
  add(residential, shingleMat, 0.42, 0.4, 11.5, homeX, 8.88, homeZ);
  add(residential, trimMat, 14.5, 0.22, 10.5, homeX, 6.03, homeZ);
  add(residential, trimMat, 5.05, 3.15, 0.18, -106, 1.68, 24.82);
  add(residential, garageMat, 4.65, 2.75, 0.1, -106, 1.62, 24.68);
  for (const y of [0.95, 1.55, 2.15]) add(residential, trimMat, 4.35, 0.055, 0.08, -106, y, 24.61);
  add(residential, trimMat, 1.9, 2.85, 0.18, -98.4, 1.55, 24.82);
  add(residential, doorMat, 1.42, 2.42, 0.1, -98.4, 1.44, 24.68);
  for (const x of [-101.8, -96.6]) {
    add(residential, trimMat, 2.35, 1.8, 0.16, x, 4.02, 24.82);
    add(residential, windowMat, 2.04, 1.48, 0.08, x, 4.02, 24.7);
    add(residential, trimMat, 2.35, 0.12, 0.22, x, 3.02, 24.72);
  }
  add(residential, shingleMat, 3.5, 0.24, 2.2, -98.4, 3, 24.0);
  for (const x of [-99.8, -97]) add(residential, trimMat, 0.14, 2.5, 0.14, x, 1.25, 23.2);

  // Two lower homes make this read as a neighborhood street, not an isolated prop.
  const addNeighborHome = (x: number, wall: THREE.Material, z = homeZ) => {
    add(residential, wall, 9, 4.5, 8, x, 2.25, z);
    const roofL = add(residential, shingleMat, 5.2, 0.35, 8.7, x - 2.3, 5.55, z);
    roofL.rotation.z = 0.48;
    const roofR = add(residential, shingleMat, 5.2, 0.35, 8.7, x + 2.3, 5.55, z);
    roofR.rotation.z = -0.48;
    add(residential, shingleMat, 0.34, 0.34, 8.8, x, 6.55, z);
    for (const wx of [x - 2.2, x + 2.2]) {
      add(residential, trimMat, 1.7, 1.35, 0.14, wx, 3.05, z - 4.08);
      add(residential, windowMat, 1.42, 1.08, 0.08, wx, 3.05, z - 4.19);
    }
    add(residential, trimMat, 1.45, 2.2, 0.14, x, 1.1, z - 4.08);
    add(residential, doorMat, 1.15, 1.9, 0.08, x, 1, z - 4.19);
  };
  addNeighborHome(-134, blueMat);
  addNeighborHome(-120, sageMat);
  addNeighborHome(-80, blueMat);
  addNeighborHome(-68, sageMat);

  // Street trees and a mailbox help anchor the driveways and house scale.
  const treeLeaves = new THREE.SphereGeometry(1.9, 10, 8);
  for (const [x, z] of [[-123, 19], [-78, 19], [-119, 48], [-78, 51]] as const) {
    const trunk = new THREE.Mesh(cyl, barkMat);
    trunk.scale.set(0.42, 4.2, 0.42);
    trunk.position.set(x, 2.1, z);
    const crown = new THREE.Mesh(treeLeaves, foliageMat);
    crown.scale.set(1.15, 1.3, 1.1);
    crown.position.set(x, 5.5, z);
    residential.add(trunk, crown);
  }
  // Mailbox sits on the lawn beside the side drive, not in the lane the crane uses.
  add(residential, trimMat, 0.14, 1.45, 0.14, -97.4, 0.73, 11.2);
  add(residential, doorMat, 0.82, 0.48, 0.48, -97.4, 1.45, 11.2);
  add(residential, trimMat, 0.16, 3.1, 0.16, -77.5, 1.55, 8.5);
  add(residential, doorMat, 1.75, 0.7, 0.12, -77.5, 3.05, 8.5);

  // The backyard is fenced, with a deliberately wide side-gate opening for the crane.
  const addFenceX = (x0: number, x1: number, z: number) => {
    const length = x1 - x0;
    const mid = (x0 + x1) / 2;
    add(residential, fenceMat, length, 0.12, 0.12, mid, 0.48, z);
    add(residential, fenceMat, length, 0.12, 0.12, mid, 1.02, z);
    for (let x = x0; x <= x1 + 0.01; x += 1.25) {
      add(residential, fenceMat, 0.12, 1.25, 0.16, x, 0.62, z);
    }
  };
  const addFenceZ = (x: number, z0: number, z1: number) => {
    const length = z1 - z0;
    const mid = (z0 + z1) / 2;
    add(residential, fenceMat, 0.12, 0.12, length, x, 0.48, mid);
    add(residential, fenceMat, 0.12, 0.12, length, x, 1.02, mid);
    for (let z = z0; z <= z1 + 0.01; z += 1.25) {
      add(residential, fenceMat, 0.16, 1.25, 0.12, x, 0.62, z);
    }
  };
  addFenceX(-116, -88, 54);
  addFenceZ(-116, 36, 54);
  addFenceZ(-88, 36, 54);
  addFenceX(-116, -96, 36);
  for (const x of [-116, -96, -88]) add(residential, fenceMat, 0.24, 1.55, 0.24, x, 0.78, 36);

  // Patio deck and paver walk sit behind the house, inside the fence.
  const backyardDeck = new THREE.Group();
  backyardDeck.position.set(-103, 0, 42);
  for (let i = 0; i < 12; i += 1) {
    add(backyardDeck, i % 2 ? deckMat : mats.pallet, 1, 0.06, 8, -5.5 + i, 0.06, 0);
  }
  add(backyardDeck, mats.dark, 12.2, 0.12, 0.16, 0, 0.05, -3.95);
  add(backyardDeck, mats.dark, 12.2, 0.12, 0.16, 0, 0.05, 3.95);
  for (const x of [-5.95, 5.95]) add(backyardDeck, mats.dark, 0.16, 0.12, 8, x, 0.05, 0);
  residential.add(backyardDeck);
  for (const z of [36.7, 38.1]) add(residential, walkMat, 1.8, 0.1, 0.8, -103, 0.08, z);
  // Shrubs flank the front walk. The side drive and the setup box stay clear.
  for (const x of [-109.8, -99.2]) {
    const shrub = new THREE.Mesh(treeLeaves, foliageMat);
    shrub.scale.set(0.75, 0.45, 0.65);
    shrub.position.set(x, 0.75, 22.2);
    residential.add(shrub);
  }

  // The wind call is a separate ridge address, reached by an access track.
  const windFarm = groups.windFarm;
  const ridgeGrass = new THREE.MeshStandardMaterial({ color: 0x778656, roughness: 0.98 });
  const ridgeRock = new THREE.MeshStandardMaterial({ color: 0x746e60, roughness: 0.97 });
  const turbinePaint = new THREE.MeshStandardMaterial({ color: 0xe3e6df, roughness: 0.62, metalness: 0.08 });
  const turbineBlade = new THREE.MeshStandardMaterial({ color: 0xd2d8d5, roughness: 0.52, metalness: 0.12 });
  const ridge = new THREE.Mesh(new THREE.CircleGeometry(44, 48), ridgeGrass);
  ridge.rotation.x = -Math.PI / 2;
  ridge.position.set(92, 0.03, 88);
  windFarm.add(ridge);
  add(windFarm, driveMat, 26, 0.16, 23, 92, 0.07, 84);

  const accessTrackA = add(windFarm, roadMat, 5, 0.14, 28, 65, 0.08, 70);
  accessTrackA.rotation.y = 1.01;
  const accessTrackB = add(windFarm, roadMat, 5, 0.14, 14, 80, 0.08, 80);
  accessTrackB.rotation.y = 0.92;
  for (const z of [72.5, 95.5]) add(windFarm, mats.paint, 25, 0.035, 0.14, 92, 0.19, z);
  for (const x of [79.5, 104.5]) add(windFarm, mats.paint, 0.14, 0.035, 23, x, 0.19, 84);

  // Two low saddles support the long blade at both the delivery and assembly pads.
  const addBladeCradle = (x: number, z: number) => {
    for (const dz of [-4.7, 4.7]) {
      add(windFarm, mats.dark, 2.5, 0.12, 0.48, x, 0.08, z + dz);
      for (const dx of [-0.82, 0.82]) {
        const leg = add(windFarm, mats.dark, 0.13, 0.22, 0.15, x + dx, 0.19, z + dz);
        leg.rotation.z = dx < 0 ? -0.28 : 0.28;
      }
      add(windFarm, mats.paint, 1.15, 0.1, 0.52, x, 0.24, z + dz);
    }
  };
  addBladeCradle(87, 79);
  addBladeCradle(97, 85);

  // A parked delivery trailer makes the pickup pad read as a real laydown yard.
  add(windFarm, mats.dark, 3.1, 0.65, 8.6, 87, 0.62, 68.8);
  add(windFarm, turbinePaint, 2.6, 0.22, 8.2, 87, 1.05, 68.8);
  for (const z of [66.1, 71.4]) {
    for (const x of [85.4, 88.6]) {
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.24, 10), mats.dark);
      wheel.rotation.z = Math.PI / 2;
      wheel.position.set(x, 0.42, z);
      windFarm.add(wheel);
    }
  }

  const windRotors: THREE.Group[] = [];
  const addTurbine = (x: number, z: number, height: number, bladeLength: number, phase: number) => {
    const tower = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 1.05, height, 12), turbinePaint);
    tower.position.set(x, height / 2, z);
    windFarm.add(tower);
    const nacelle = new THREE.Mesh(box, turbinePaint);
    nacelle.scale.set(2.3, 0.78, 1.05);
    nacelle.position.set(x, height, z);
    windFarm.add(nacelle);
    const rotor = new THREE.Group();
    rotor.position.set(x, height, z + 0.62);
    const hub = new THREE.Mesh(new THREE.SphereGeometry(0.62, 12, 10), mats.steel);
    rotor.add(hub);
    const hubCap = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.72, 10), mats.dark);
    hubCap.rotation.x = Math.PI / 2;
    hubCap.position.z = 0.38;
    rotor.add(hubCap);
    const bladeGeometry = new THREE.CylinderGeometry(0.055, 0.34, bladeLength, 8);
    for (const angle of [0, (2 * Math.PI) / 3, (4 * Math.PI) / 3]) {
      const blade = new THREE.Mesh(bladeGeometry, turbineBlade);
      blade.position.y = bladeLength / 2;
      blade.rotation.z = angle;
      rotor.add(blade);
    }
    rotor.rotation.z = phase;
    windFarm.add(rotor);
    windRotors.push(rotor);
  };
  addTurbine(103, 97, 22, 7.5, 0.18);
  addTurbine(72, 102, 25, 8.2, 1.12);
  addTurbine(116, 76, 18, 6.4, -0.56);
  // More turbines and rolling hills fill the horizon around the ridge.
  addTurbine(38, 68, 23, 7.6, 0.9);
  addTurbine(44, 120, 26, 8.2, 1.3);
  addTurbine(124, 122, 24, 7.8, 2.0);
  addTurbine(-34, 122, 27, 8.4, 0.4);
  addTurbine(-112, 34, 29, 8.8, 1.7);
  addTurbine(18, -116, 25, 8, -0.9);
  addTurbine(126, 26, 26, 8.2, 2.3);
  const hillMat = new THREE.MeshStandardMaterial({ color: 0x6d7f52, roughness: 0.99 });
  const hillGeo = new THREE.SphereGeometry(1, 20, 12);
  for (const [x, z, sx, sy, sz] of [
    [-150, 100, 62, 16, 54],
    [-130, -120, 72, 12, 60],
    [70, -155, 66, 13, 48],
    [165, -60, 58, 18, 62],
    [10, 162, 88, 11, 44],
  ] as const) {
    const hill = new THREE.Mesh(hillGeo, hillMat);
    hill.scale.set(sx, sy, sz);
    hill.position.set(x, -1.5, z);
    windFarm.add(hill);
  }

  for (const [x, z, sx, sy, sz] of [
    [61, 104, 8, 3, 5],
    [122, 105, 9, 4, 6],
    [64, 69, 7, 2.4, 4],
    [123, 65, 8, 3.2, 5],
  ] as const) {
    const boulder = new THREE.Mesh(new THREE.DodecahedronGeometry(1, 1), ridgeRock);
    boulder.scale.set(sx, sy, sz);
    boulder.position.set(x, sy * 0.66, z);
    windFarm.add(boulder);
  }

  windFarm.traverse((object) => {
    if (object instanceof THREE.Mesh) {
      object.castShadow = true;
      object.receiveShadow = true;
    }
  });

  // Downtown: taller city blocks ring the fence on every side.
  const downtown = groups.downtown;
  const towerWalls = [0x8f9aa4, 0x9aa3ab, 0x7f8a94, 0xa8a69e, 0x6f7d88].map(
    (color) => new THREE.MeshStandardMaterial({ color, roughness: 0.84, metalness: 0.06 }),
  );
  const cityGlass = new THREE.MeshStandardMaterial({ color: 0x243344, roughness: 0.2, metalness: 0.5 });
  const addBlock = (
    x: number,
    z: number,
    w: number,
    d: number,
    h: number,
    face: "+z" | "-z" | "+x" | "-x",
  ) => {
    const wall = towerWalls[(Math.abs(Math.round(x + z)) + Math.round(h)) % towerWalls.length]!;
    add(downtown, wall, w, h, d, x, h / 2, z);
    add(downtown, mats.roof, w + 0.8, 0.5, d + 0.8, x, h + 0.25, z);
    const glassFront = face === "+z" || face === "-z";
    for (let y = 4; y < h - 1.5; y += 3.4) {
      if (glassFront) {
        const gz = z + (face === "+z" ? d / 2 + 0.06 : -d / 2 - 0.06);
        add(downtown, cityGlass, w * 0.78, 1.1, 0.14, x, y, gz);
      } else {
        const gx = x + (face === "+x" ? w / 2 + 0.06 : -w / 2 - 0.06);
        add(downtown, cityGlass, 0.14, 1.1, d * 0.78, gx, y, z);
      }
    }
    if (h > 30) add(downtown, mats.dark, 0.3, 4, 0.3, x + w * 0.2, h + 2.4, z);
  };
  for (const [x, w, d, h] of [
    [-58, 14, 12, 34],
    [-40, 12, 12, 46],
    [-22, 14, 13, 26],
    [-2, 12, 12, 40],
    [18, 14, 12, 30],
    [38, 12, 12, 48],
    [58, 14, 13, 28],
  ] as const) {
    addBlock(x, -68, w, d, h, "+z");
  }
  for (const [z, w, d, h] of [
    [-32, 12, 14, 26],
    [-8, 12, 14, 36],
    [18, 12, 14, 22],
    [42, 12, 14, 30],
  ] as const) {
    addBlock(68, z, w, d, h, "-x");
    addBlock(-68, z, w, d, h, "+x");
  }
  for (const [x, w, d, h] of [
    [-40, 14, 12, 22],
    [-18, 12, 12, 32],
    [4, 14, 12, 26],
    [28, 12, 12, 38],
    [50, 12, 12, 20],
  ] as const) {
    addBlock(x, 68, w, d, h, "-z");
  }

  // Solar field: dry grass, rows of tilted panels to the horizon, a barn and trees.
  const solarField = groups.solarField;
  const solarGlass = new THREE.MeshStandardMaterial({ color: 0x1b3350, roughness: 0.24, metalness: 0.5 });
  const tables: { x: number; z: number; yaw: number }[] = [];
  // Rows ring the work pad on every side, starting just past the pads.
  for (let row = 0; row < 16; row += 1) {
    for (let x = -42; x <= 42; x += 6) tables.push({ x, z: 42 + row * 6.4, yaw: 0 });
  }
  for (let row = 0; row < 10; row += 1) {
    for (let z = -34; z <= 38; z += 6) tables.push({ x: 40 + row * 6.4, z, yaw: Math.PI / 2 });
  }
  for (let row = 0; row < 7; row += 1) {
    for (let x = -40; x <= 34; x += 6) tables.push({ x, z: -42 - row * 6.4, yaw: 0 });
  }
  for (let row = 0; row < 7; row += 1) {
    for (let z = -34; z <= 38; z += 6) tables.push({ x: -44 - row * 6.4, z, yaw: Math.PI / 2 });
  }
  // Instance the rows: one draw call each for panels, rails and posts.
  const panelMesh = new THREE.InstancedMesh(box, solarGlass, tables.length);
  const railMesh = new THREE.InstancedMesh(box, mats.dark, tables.length);
  const postMesh = new THREE.InstancedMesh(box, mats.steel, tables.length * 4);
  const tableObj = new THREE.Object3D();
  const partLocal = new THREE.Object3D();
  const panelLocal = new THREE.Matrix4();
  const railLocal = new THREE.Matrix4();
  const partMatrix = new THREE.Matrix4();
  partLocal.scale.set(5.2, 0.1, 2.7);
  partLocal.position.set(0, 1.6, 0);
  partLocal.rotation.set(0.42, 0, 0);
  partLocal.updateMatrix();
  panelLocal.copy(partLocal.matrix);
  partLocal.rotation.set(0, 0, 0);
  partLocal.scale.set(5.4, 0.12, 0.16);
  partLocal.position.set(0, 1.32, 0);
  partLocal.updateMatrix();
  railLocal.copy(partLocal.matrix);
  partLocal.scale.set(0.14, 1.3, 0.14);
  tables.forEach((t, i) => {
    tableObj.position.set(t.x, 0, t.z);
    tableObj.rotation.set(0, t.yaw, 0);
    tableObj.updateMatrix();
    panelMesh.setMatrixAt(i, partMatrix.multiplyMatrices(tableObj.matrix, panelLocal));
    railMesh.setMatrixAt(i, partMatrix.multiplyMatrices(tableObj.matrix, railLocal));
    let p = 0;
    for (const sx of [-2.1, 2.1]) {
      for (const sz of [-0.75, 0.75]) {
        partLocal.position.set(sx, 0.65, sz);
        partLocal.updateMatrix();
        postMesh.setMatrixAt(i * 4 + p, partMatrix.multiplyMatrices(tableObj.matrix, partLocal.matrix));
        p += 1;
      }
    }
  });
  panelMesh.instanceMatrix.needsUpdate = true;
  railMesh.instanceMatrix.needsUpdate = true;
  postMesh.instanceMatrix.needsUpdate = true;
  solarField.add(panelMesh, railMesh, postMesh);
  for (const x of [-24, 0, 24]) add(solarField, mats.paint, 2.6, 1.8, 1.4, x, 0.9, 52.2);
  add(solarField, mats.shed, 13, 5.4, 9, -66, 2.7, 62);
  const barnL = add(solarField, shingleMat, 7, 0.42, 10, -69.4, 6.7, 62);
  barnL.rotation.z = 0.42;
  const barnR = add(solarField, shingleMat, 7, 0.42, 10, -62.6, 6.7, 62);
  barnR.rotation.z = -0.42;
  add(solarField, trimMat, 3, 3.6, 0.2, -66, 1.8, 57.4);
  add(solarField, doorMat, 2.2, 2.9, 0.1, -66, 1.5, 57.28);
  const addFieldTree = (parent: THREE.Group, x: number, z: number, s: number) => {
    const trunk = new THREE.Mesh(cyl, barkMat);
    trunk.scale.set(0.42 * s, 4.2 * s, 0.42 * s);
    trunk.position.set(x, 2.1 * s, z);
    const crown = new THREE.Mesh(treeLeaves, foliageMat);
    crown.scale.set(1.15 * s, 1.3 * s, 1.1 * s);
    crown.position.set(x, 5.5 * s, z);
    parent.add(trunk, crown);
  };
  for (let i = 0; i < 14; i += 1) {
    addFieldTree(solarField, -84 + i * 10, 148 + (i % 3) * 3.2, 1.2 + (i % 4) * 0.22);
  }
  for (let i = 0; i < 9; i += 1) {
    addFieldTree(solarField, -94 - (i % 2) * 3, -34 + i * 11, 1.1 + (i % 3) * 0.25);
  }
  for (let i = 0; i < 8; i += 1) {
    addFieldTree(solarField, 114 + (i % 2) * 2.5, -36 + i * 11, 1.15 + (i % 3) * 0.24);
  }

  // Rail yard: tracks, freight cars, gravel heaps and a water tower beyond the fence.
  const railyard = groups.railyard;
  const ballast = new THREE.MeshStandardMaterial({ color: 0x6b655d, roughness: 0.98 });
  const railSteel = new THREE.MeshStandardMaterial({ color: 0x9aa3ab, roughness: 0.42, metalness: 0.55 });
  const carMats = [0x7a3b32, 0x33596b, 0x4d6343, 0x8f6c2e].map(
    (color) => new THREE.MeshStandardMaterial({ color, roughness: 0.72, metalness: 0.18 }),
  );
  for (const z of [-44, -50, -56, 52]) {
    add(railyard, ballast, 360, 0.16, 4, 0, 0.05, z);
    for (const dz of [-0.8, 0.8]) add(railyard, railSteel, 360, 0.16, 0.14, 0, 0.22, z + dz);
  }
  const addWagon = (x: number, z: number, mat: THREE.Material, tank: boolean) => {
    const car = new THREE.Group();
    car.position.set(x, 0, z);
    const frame = new THREE.Mesh(box, mats.dark);
    frame.scale.set(10.4, 0.34, 2.6);
    frame.position.y = 0.86;
    car.add(frame);
    if (tank) {
      const drum = new THREE.Mesh(cyl, mat);
      drum.scale.set(3.2, 9.4, 3.2);
      drum.rotation.z = Math.PI / 2;
      drum.position.y = 2.55;
      car.add(drum);
    } else {
      const body = new THREE.Mesh(box, mat);
      body.scale.set(9.6, 3, 2.5);
      body.position.y = 2.5;
      const lid = new THREE.Mesh(box, mats.dark);
      lid.scale.set(9.8, 0.16, 2.66);
      lid.position.y = 4.06;
      car.add(body, lid);
    }
    for (const wx of [-3.7, -2.5, 2.5, 3.7]) {
      for (const wz of [-0.92, 0.92]) {
        const wheel = new THREE.Mesh(cyl, mats.dark);
        wheel.scale.set(0.86, 0.26, 0.86);
        wheel.rotation.x = Math.PI / 2;
        wheel.position.set(wx, 0.62, wz);
        car.add(wheel);
      }
    }
    railyard.add(car);
  };
  let wagon = 0;
  [-44, -50, -56].forEach((z, row) => {
    for (let i = 0; i < 10; i += 1) {
      if ((i + row) % 5 === 4) continue;
      const x = -72 + i * 16;
      addWagon(x, z, carMats[wagon % carMats.length]!, wagon % 4 === 1);
      wagon += 1;
    }
  });
  for (const [dx, dz] of [
    [-2, -2],
    [2, -2],
    [-2, 2],
    [2, 2],
  ] as const) {
    const leg = new THREE.Mesh(cyl, mats.steel);
    leg.scale.set(0.34, 11, 0.34);
    leg.position.set(68 + dx, 5.5, -76 + dz);
    railyard.add(leg);
  }
  const tank = new THREE.Mesh(cyl, mats.shed);
  tank.scale.set(6.4, 4.2, 6.4);
  tank.position.set(68, 13, -76);
  const cap = new THREE.Mesh(new THREE.ConeGeometry(0.5, 1, 12), mats.roof);
  cap.scale.set(6.6, 2.2, 6.6);
  cap.position.set(68, 16.1, -76);
  railyard.add(tank, cap);
  const heapGeo = new THREE.ConeGeometry(0.5, 1, 10);
  for (const [x, z, r, h] of [
    [-64, -12, 13, 5],
    [-70, 4, 10, 4],
    [-63, 22, 15, 6],
    [66, 12, 12, 5],
    [72, 30, 9, 3.6],
  ] as const) {
    const heap = new THREE.Mesh(heapGeo, ballast);
    heap.scale.set(r, h, r);
    heap.position.set(x, h / 2, z);
    railyard.add(heap);
  }
  add(railyard, mats.shed, 14, 4.6, 9, -68, 2.3, 40);
  add(railyard, mats.roof, 15, 0.5, 10, -68, 4.85, 40);
  for (const x of [-34, 6, 46]) {
    add(railyard, mats.dark, 0.22, 6.5, 0.22, x, 3.25, -40.4);
    add(railyard, mats.dark, 0.56, 1.4, 0.3, x, 6.2, -40.2);
    add(railyard, mats.paint, 0.3, 0.3, 0.1, x, 6.55, -40.02);
  }
  // A second train waits on the south track and the depot sits past the yard.
  for (let i = 0; i < 12; i += 1) {
    if (i === 6) continue;
    addWagon(-96 + i * 16, 52, carMats[(i + 1) % carMats.length]!, i % 3 === 2);
  }
  const loco = new THREE.Group();
  loco.position.set(104, 0, 52);
  const locoBody = new THREE.Mesh(box, mats.paint);
  locoBody.scale.set(9.4, 2.6, 2.6);
  locoBody.position.y = 2.4;
  const locoHood = new THREE.Mesh(box, mats.paint);
  locoHood.scale.set(4.2, 1, 2.2);
  locoHood.position.set(2.4, 3.9, 0);
  const locoCab = new THREE.Mesh(box, mats.shed);
  locoCab.scale.set(2.6, 2.6, 2.5);
  locoCab.position.set(-2.6, 4.4, 0);
  const locoGlass = new THREE.Mesh(box, millGlass);
  locoGlass.scale.set(2.64, 0.8, 2.1);
  locoGlass.position.set(-2.6, 5, 0);
  for (const sz of [-0.9, 0.9]) {
    const locoLamp = new THREE.Mesh(box, headLamp);
    locoLamp.scale.set(0.3, 0.3, 0.3);
    locoLamp.position.set(-4.7, 3, sz);
    loco.add(locoLamp);
  }
  loco.add(locoBody, locoHood, locoCab, locoGlass);
  for (const wx of [-3.2, -1.9, 1.9, 3.2]) {
    for (const wz of [-0.94, 0.94]) {
      const wheel = new THREE.Mesh(cyl, mats.dark);
      wheel.scale.set(0.86, 0.26, 0.86);
      wheel.rotation.x = Math.PI / 2;
      wheel.position.set(wx, 0.62, wz);
      loco.add(wheel);
    }
  }
  railyard.add(loco);
  add(railyard, mats.shed, 34, 9, 18, -58, 4.5, -96);
  add(railyard, mats.roof, 35, 0.6, 19, -58, 9.3, -96);
  add(railyard, mats.shed, 24, 7, 16, 42, 3.5, -98);
  add(railyard, mats.roof, 25, 0.6, 17, 42, 7.3, -98);
  for (const x of [-70, -58, -46]) add(railyard, mats.dark, 7, 6, 0.3, x, 3, -86.8);

  // Harbor: a cargo ship and a lighthouse out on the water for the night dock shift.
  const harbor = groups.harbor;
  const shipDark = new THREE.MeshStandardMaterial({ color: 0x2b333b, roughness: 0.7, metalness: 0.25 });
  const shipRed = new THREE.MeshStandardMaterial({ color: 0x7a3a30, roughness: 0.72, metalness: 0.18 });
  const harborLamp = new THREE.MeshStandardMaterial({
    color: 0xffe9b0,
    emissive: 0xffd98a,
    emissiveIntensity: 1.4,
    roughness: 0.4,
  });
  const ship = new THREE.Group();
  ship.position.set(-8, 0, 70);
  const hull = new THREE.Mesh(box, shipDark);
  hull.scale.set(46, 3.8, 9.4);
  hull.position.y = 1.5;
  const bow = new THREE.Mesh(box, shipDark);
  bow.scale.set(6, 3.8, 6.4);
  bow.position.set(23, 1.5, 0);
  bow.rotation.y = Math.PI / 4;
  const boot = new THREE.Mesh(box, shipRed);
  boot.scale.set(46.2, 1.2, 9.6);
  boot.position.y = 0.1;
  ship.add(hull, bow, boot);
  for (let i = 0; i < 5; i += 1) {
    const canA = new THREE.Mesh(box, mats.containers[i % mats.containers.length]!);
    canA.scale.set(5.6, 2.7, 2.6);
    canA.position.set(-10 + i * 6.1, 4.9, -2.2);
    const canB = new THREE.Mesh(box, mats.containers[(i + 2) % mats.containers.length]!);
    canB.scale.set(5.6, 2.7, 2.6);
    canB.position.set(-10 + i * 6.1, 4.9, 2.2);
    ship.add(canA, canB);
    if (i % 2 === 0) {
      const top = new THREE.Mesh(box, mats.containers[(i + 1) % mats.containers.length]!);
      top.scale.set(5.6, 2.7, 2.6);
      top.position.set(-10 + i * 6.1, 7.65, 0);
      ship.add(top);
    }
  }
  const bridge = new THREE.Mesh(box, mats.shed);
  bridge.scale.set(5, 7.5, 8);
  bridge.position.set(-19, 6.8, 0);
  const bridgeGlass = new THREE.Mesh(box, cityGlass);
  bridgeGlass.scale.set(5.12, 1.1, 7.4);
  bridgeGlass.position.set(-19, 9.2, 0);
  const funnel = new THREE.Mesh(cyl, shipRed);
  funnel.scale.set(2.2, 3.2, 2.2);
  funnel.position.set(-19, 12, 0);
  ship.add(bridge, bridgeGlass, funnel);
  port.add(ship);

  const lighthouse = new THREE.Group();
  lighthouse.position.set(46, 0, 84);
  const lhBase = new THREE.Mesh(box, mats.dark);
  lhBase.scale.set(5, 1.2, 5);
  lhBase.position.y = 0.6;
  const lhRock = new THREE.Mesh(new THREE.CylinderGeometry(4.4, 5.4, 2.4, 9), mats.dark);
  lhRock.position.y = -0.3;
  const lhBody = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.95, 12, 12), mats.shed);
  lhBody.position.y = 6;
  const lhBand = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.82, 2.2, 12), shipRed);
  lhBand.position.y = 7.4;
  const lhLamp = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 1.4, 10), harborLamp);
  lhLamp.position.y = 12.7;
  const lhCap = new THREE.Mesh(new THREE.ConeGeometry(0.8, 1.2, 10), mats.dark);
  lhCap.position.y = 14;
  lighthouse.add(lhRock, lhBase, lhBody, lhBand, lhLamp, lhCap);
  harbor.add(lighthouse);

  for (const group of [downtown, groups.steel, solarField, railyard, harbor]) {
    group.traverse((object) => {
      if (object instanceof THREE.Mesh) {
        object.castShadow = true;
        object.receiveShadow = true;
      }
    });
  }

  residential.traverse((object) => {
    if (object instanceof THREE.Mesh) {
      object.castShadow = true;
      object.receiveShadow = true;
    }
  });

  let current: SiteTheme | null = null;
  const tint = new THREE.Color(THEME_TINT.yard);
  const skyDay = new THREE.Color(THEME_SKY.yard);
  const groundDay = new THREE.Color(THEME_LAYOUT.yard.ground);
  const update = (dt: number) => {
    if (current !== "windFarm") return;
    for (const rotor of windRotors) rotor.rotation.z += dt * 0.2;
  };
  const setTheme = (next: SiteTheme) => {
    if (next === current) return;
    current = next;
    const layout = THEME_LAYOUT[next];
    for (const [key, group] of Object.entries(groups)) {
      group.visible = layout.groups.includes(key as ThemeGroup);
    }
    toggles.yard.visible = layout.yard;
    toggles.yardBase.visible = layout.yardBase;
    toggles.rise.visible = layout.rise;
    toggles.riseDressing.visible = layout.rise;
    for (const can of toggles.containers) can.visible = layout.containers;
    for (const part of skyline) part.visible = layout.skyline;
    const landMatFor = landMats[next];
    land.visible = !!landMatFor;
    if (landMatFor) land.material = landMatFor;
    tint.setHex(THEME_TINT[next]);
    skyDay.setHex(THEME_SKY[next]);
    groundDay.setHex(layout.ground);
    setFogDensity(THEME_FOG[next]);
  };
  return { tint, sky: skyDay, groundDay, setTheme, update };
}
