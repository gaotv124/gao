import * as THREE from 'three';
import { StructureType } from '../types/game';
import { ProceduralTextureSet } from './textures';

export interface AnimatedStructureHandle {
  group: THREE.Group;
  type: StructureType;
  update: (time: number, dt: number, storedFill: number) => void;
}

// Bottom-center pivot helper: shifts a mesh so its base sits at y = 0
function groundMesh(mesh: THREE.Mesh, baseY: number): void {
  mesh.position.y = baseY;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
}

export function createTree(scale = 1, tint = 0): THREE.Group {
  const g = new THREE.Group();
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5c4033, roughness: 0.92, metalness: 0.0 });
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.18, 1.05, 7), trunkMat);
  groundMesh(trunk, 0.525);
  g.add(trunk);

  const greenColors = [0x2d6a4f, 0x3b7a57, 0x4a8c50, 0x2f6e41];
  const baseColor = greenColors[Math.floor(Math.abs(tint * 100)) % greenColors.length];
  const leafMat = new THREE.MeshStandardMaterial({
    color: baseColor,
    roughness: 0.85,
    metalness: 0.0,
  });

  const c1 = new THREE.Mesh(new THREE.IcosahedronGeometry(0.68, 1), leafMat);
  groundMesh(c1, 1.38);
  c1.scale.set(1.05, 0.86, 1.05);
  g.add(c1);

  const c2 = new THREE.Mesh(new THREE.IcosahedronGeometry(0.48, 1), leafMat);
  c2.position.set(0.36, 1.24, 0.22);
  c2.castShadow = true;
  c2.receiveShadow = true;
  g.add(c2);

  const c3 = new THREE.Mesh(new THREE.IcosahedronGeometry(0.44, 1), leafMat);
  c3.position.set(-0.34, 1.18, -0.18);
  c3.castShadow = true;
  c3.receiveShadow = true;
  g.add(c3);

  g.scale.setScalar(scale);
  return g;
}

export function createStreetlight(): THREE.Group {
  const g = new THREE.Group();
  const metalMat = new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.8, roughness: 0.35 });
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 0.2, 6), metalMat);
  groundMesh(base, 0.1);
  g.add(base);

  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.065, 2.35, 6), metalMat);
  groundMesh(pole, 1.27);
  g.add(pole);

  const arm = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.05, 0.05), metalMat);
  arm.position.set(0.24, 2.42, 0);
  arm.castShadow = true;
  g.add(arm);

  const lampMat = new THREE.MeshStandardMaterial({
    color: 0xfef3c7,
    emissive: 0xfbbf24,
    emissiveIntensity: 1.4,
    roughness: 0.2,
  });
  const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.08, 0.16), lampMat);
  lamp.position.set(0.46, 2.38, 0);
  g.add(lamp);

  return g;
}

export function createHouse(variant: number): THREE.Group {
  const g = new THREE.Group();
  const wallPalette = [0xf1ece1, 0xe6eff5, 0xf2e4db, 0xe4efe7];
  const roofPalette = [0xa44a3f, 0x355c7d, 0x6b4f3a, 0x2f6f6d];
  const idx = Math.floor(variant * 17) % 4;

  // Raised concrete plinth (flood resilience aesthetic)
  const plinthMat = new THREE.MeshStandardMaterial({ color: 0x7c858e, roughness: 0.9, metalness: 0.0 });
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(2.45, 0.34, 2.35), plinthMat);
  groundMesh(plinth, 0.17);
  g.add(plinth);

  // Main walls
  const wallMat = new THREE.MeshStandardMaterial({ color: wallPalette[idx], roughness: 0.8, metalness: 0.0 });
  const body = new THREE.Mesh(new THREE.BoxGeometry(2.15, 1.38, 1.95), wallMat);
  groundMesh(body, 0.34 + 0.69);
  g.add(body);

  // Porch overhang
  const porchMat = new THREE.MeshStandardMaterial({ color: roofPalette[idx], roughness: 0.62, metalness: 0.1 });
  const awning = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.1, 0.55), porchMat);
  awning.position.set(0, 1.18, 1.18);
  awning.rotation.x = 0.22;
  awning.castShadow = true;
  g.add(awning);

  // Hipped/Pyramid roof
  const roof = new THREE.Mesh(new THREE.ConeGeometry(1.88, 1.05, 4), porchMat);
  roof.position.set(0, 1.72 + 0.525, 0);
  roof.rotation.y = Math.PI / 4;
  roof.castShadow = true;
  roof.receiveShadow = true;
  g.add(roof);

  // Door & glowing warm windows
  const doorMat = new THREE.MeshStandardMaterial({ color: 0x5c3d2e, roughness: 0.68 });
  const door = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.82, 0.08), doorMat);
  door.position.set(0, 0.75, 0.98);
  g.add(door);

  const winMat = new THREE.MeshStandardMaterial({
    color: 0xfde68a,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.8,
    roughness: 0.15,
    metalness: 0.2,
  });
  const winL = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.44, 0.08), winMat);
  winL.position.set(-0.62, 1.08, 0.98);
  g.add(winL);

  const winR = winL.clone();
  winR.position.x = 0.62;
  g.add(winR);

  // Blue rooftop/side water storage tank (authentic Thai home touch!)
  const tankMat = new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.42, metalness: 0.1 });
  const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.52, 10), tankMat);
  tank.position.set(-0.92, 0.6, -0.78);
  tank.castShadow = true;
  g.add(tank);

  return g;
}

export function createBuilding(variant: number, textures: ProceduralTextureSet): THREE.Group {
  const g = new THREE.Group();
  const idx = Math.floor(variant * 13) % textures.buildingFacades.length;
  const h = 3.2 + (Math.floor(variant * 29) % 4) * 1.15;

  // Ground floor podium
  const baseMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.78, metalness: 0.08 });
  const base = new THREE.Mesh(new THREE.BoxGeometry(2.68, 0.7, 2.68), baseMat);
  groundMesh(base, 0.35);
  g.add(base);

  // Main tower with procedural lit window facade
  const facadeMat = new THREE.MeshStandardMaterial({
    map: textures.buildingFacades[idx],
    roughness: 0.5,
    metalness: 0.15,
  });
  const tower = new THREE.Mesh(new THREE.BoxGeometry(2.42, h, 2.42), facadeMat);
  groundMesh(tower, 0.7 + h / 2);
  g.add(tower);

  // Cornice / parapet cap
  const trimMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.62, metalness: 0.2 });
  const cap = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.22, 2.6), trimMat);
  groundMesh(cap, 0.7 + h + 0.11);
  g.add(cap);

  // Rooftop mechanical room & AC units
  const mechMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.55, metalness: 0.45 });
  const mech = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.58, 0.95), mechMat);
  groundMesh(mech, 0.7 + h + 0.22 + 0.29);
  mech.position.x = -0.35;
  g.add(mech);

  const acMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.42, metalness: 0.6 });
  const ac = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.34, 0.42), acMat);
  groundMesh(ac, 0.7 + h + 0.22 + 0.17);
  ac.position.set(0.65, 0.7 + h + 0.39, 0.55);
  g.add(ac);

  // Entrance awning
  const awnColors = [0x0284c7, 0xd97706, 0x0f766e, 0xb91c1c];
  const awnMat = new THREE.MeshStandardMaterial({ color: awnColors[idx], roughness: 0.6 });
  const awn = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.12, 0.5), awnMat);
  awn.position.set(0, 0.85, 1.48);
  awn.rotation.x = 0.2;
  g.add(awn);

  return g;
}

export function createMarketStall(variant: number): THREE.Group {
  const g = new THREE.Group();
  const colors = [0xdc2626, 0x0284c7, 0xea580c, 0x059669];
  const c = colors[Math.floor(variant * 19) % colors.length];

  const frameMat = new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.75, roughness: 0.35 });
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x8d6e4c, roughness: 0.88 });
  const awningMat = new THREE.MeshStandardMaterial({ color: c, roughness: 0.72 });
  const stripeMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.75 });

  // 4 steel poles
  const polePos = [
    [-0.85, -0.6],
    [0.85, -0.6],
    [-0.85, 0.6],
    [0.85, 0.6],
  ];
  polePos.forEach(([px, pz]) => {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1.35, 6), frameMat);
    pole.position.set(px, 0.675, pz);
    pole.castShadow = true;
    g.add(pole);
  });

  // Slanted tent canopy + white accent band
  const canopy = new THREE.Mesh(new THREE.BoxGeometry(1.95, 0.09, 1.45), awningMat);
  canopy.position.set(0, 1.38, 0);
  canopy.rotation.x = 0.14;
  canopy.castShadow = true;
  g.add(canopy);

  const trim = new THREE.Mesh(new THREE.BoxGeometry(1.97, 0.11, 0.25), stripeMat);
  trim.position.set(0, 1.29, 0.62);
  trim.rotation.x = 0.14;
  g.add(trim);

  // Market table & colorful fruit/produce crates
  const table = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.48, 0.72), woodMat);
  groundMesh(table, 0.24);
  table.position.z = 0.15;
  g.add(table);

  const produceColors = [0xfacc15, 0x22c55e, 0xf97316];
  for (let i = 0; i < 3; i++) {
    const crate = new THREE.Mesh(
      new THREE.BoxGeometry(0.38, 0.18, 0.42),
      new THREE.MeshStandardMaterial({ color: produceColors[i], roughness: 0.65 })
    );
    crate.position.set(-0.46 + i * 0.46, 0.57, 0.15);
    g.add(crate);
  }

  return g;
}

export function createCar(colorHex: number, isTaxi = false): THREE.Group {
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshPhysicalMaterial({
    color: colorHex,
    roughness: 0.28,
    metalness: 0.45,
    clearcoat: 0.75,
    clearcoatRoughness: 0.2,
  });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.1,
    metalness: 0.85,
  });
  const wheelMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.9, metalness: 0.05 });
  const rimMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.25, metalness: 0.85 });

  // Lower chassis (+Z is forward)
  const chassis = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.34, 1.85), bodyMat);
  groundMesh(chassis, 0.31);
  g.add(chassis);

  // Cabin
  const cabinColor = isTaxi ? 0x15803d : colorHex;
  const cabin = new THREE.Mesh(
    new THREE.BoxGeometry(0.76, 0.3, 0.98),
    isTaxi
      ? new THREE.MeshPhysicalMaterial({ color: cabinColor, roughness: 0.28, metalness: 0.4, clearcoat: 0.7 })
      : bodyMat
  );
  groundMesh(cabin, 0.63);
  cabin.position.z = -0.1;
  g.add(cabin);

  // Windshield & rear glass
  const glass = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.21, 0.86), glassMat);
  glass.position.set(0, 0.63, -0.1);
  g.add(glass);

  // 4 wheels with rims
  const wheelGeo = new THREE.CylinderGeometry(0.17, 0.17, 0.14, 10);
  const rimGeo = new THREE.CylinderGeometry(0.09, 0.09, 0.16, 8);
  const wheelCoords = [
    [-0.43, 0.17, 0.56],
    [0.43, 0.17, 0.56],
    [-0.43, 0.17, -0.56],
    [0.43, 0.17, -0.56],
  ];
  wheelCoords.forEach(([wx, wy, wz]) => {
    const w = new THREE.Mesh(wheelGeo, wheelMat);
    w.rotation.z = Math.PI / 2;
    w.position.set(wx, wy, wz);
    w.castShadow = true;
    g.add(w);
    const rim = new THREE.Mesh(rimGeo, rimMat);
    rim.rotation.z = Math.PI / 2;
    rim.position.set(wx, wy, wz);
    g.add(rim);
  });

  // Headlights (+Z front)
  const headMat = new THREE.MeshStandardMaterial({
    color: 0xfef9c3,
    emissive: 0xfef08a,
    emissiveIntensity: 1.5,
  });
  [-0.28, 0.28].forEach((hx) => {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.09, 0.06), headMat);
    hl.position.set(hx, 0.34, 0.93);
    g.add(hl);
  });

  // Taillights (-Z rear)
  const tailMat = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    emissive: 0xdc2626,
    emissiveIntensity: 1.2,
  });
  [-0.29, 0.29].forEach((tx) => {
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.08, 0.06), tailMat);
    tl.position.set(tx, 0.34, -0.93);
    g.add(tl);
  });

  // Taxi roof sign
  if (isTaxi) {
    const sign = new THREE.Mesh(
      new THREE.BoxGeometry(0.28, 0.1, 0.14),
      new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xeab308, emissiveIntensity: 1.1 })
    );
    sign.position.set(0, 0.83, -0.05);
    g.add(sign);
  }

  return g;
}

export function createStructureModel(
  type: StructureType,
  textures: ProceduralTextureSet
): AnimatedStructureHandle {
  const g = new THREE.Group();

  if (type === 'drain_pipe') {
    // Concrete curb frame & cast iron storm grate
    const concreteMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.85, metalness: 0.05 });
    const frame = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.1, 1.75), concreteMat);
    groundMesh(frame, 0.05);
    g.add(frame);

    const pitMat = new THREE.MeshStandardMaterial({ color: 0x0b1220, roughness: 0.95 });
    const pit = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.11, 1.36), pitMat);
    pit.position.y = 0.055;
    g.add(pit);

    const grateMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.85, roughness: 0.32 });
    for (let i = -2; i <= 2; i++) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.06, 0.12), grateMat);
      bar.position.set(0, 0.12, i * 0.25);
      bar.castShadow = true;
      g.add(bar);
    }

    // Blue drainage pipe collar + indicator ring
    const pipeMat = new THREE.MeshStandardMaterial({
      color: 0x0284c7,
      roughness: 0.35,
      metalness: 0.3,
    });
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.07, 8, 24), pipeMat);
    collar.rotation.x = Math.PI / 2;
    collar.position.y = 0.09;
    g.add(collar);

    const waterRing = new THREE.Mesh(
      new THREE.RingGeometry(0.28, 0.65, 16),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.55, side: THREE.DoubleSide })
    );
    waterRing.rotation.x = -Math.PI / 2;
    waterRing.position.y = 0.125;
    g.add(waterRing);

    return {
      group: g,
      type,
      update: (time) => {
        const s = 0.88 + Math.sin(time * 4.5) * 0.14;
        waterRing.scale.setScalar(s);
      },
    };
  }

  if (type === 'water_pump') {
    // Concrete pad
    const padMat = new THREE.MeshStandardMaterial({ color: 0x9ca3af, roughness: 0.88 });
    const pad = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.22, 2.15), padMat);
    groundMesh(pad, 0.11);
    g.add(pad);

    // Industrial yellow pump housing
    const bodyMat = new THREE.MeshStandardMaterial({ color: 0xeab308, metalness: 0.45, roughness: 0.35 });
    const motor = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.72, 0.76), bodyMat);
    groundMesh(motor, 0.22 + 0.36);
    motor.position.x = -0.25;
    g.add(motor);

    const voluteMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.85, roughness: 0.3 });
    const volute = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.46, 14), voluteMat);
    volute.rotation.x = Math.PI / 2;
    volute.position.set(0.48, 0.56, 0);
    volute.castShadow = true;
    g.add(volute);

    // Spinning brass impeller blades
    const impeller = new THREE.Group();
    impeller.position.set(0.48, 0.56, 0.28);
    const bladeMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, metalness: 0.7, roughness: 0.25 });
    for (let i = 0; i < 4; i++) {
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.1, 0.05), bladeMat);
      blade.rotation.z = (i * Math.PI) / 4;
      impeller.add(blade);
    }
    g.add(impeller);

    // Discharge pipe arching upward
    const pipeCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.48, 0.85, 0),
      new THREE.Vector3(0.48, 1.45, 0),
      new THREE.Vector3(0.95, 1.55, 0.45),
    ]);
    const pipeGeo = new THREE.TubeGeometry(pipeCurve, 14, 0.13, 8, false);
    const pipe = new THREE.Mesh(pipeGeo, new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.38, metalness: 0.4 }));
    pipe.castShadow = true;
    g.add(pipe);

    // Warning beacon on top of pump
    const beacon = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.14, 0.2, 10),
      new THREE.MeshStandardMaterial({ color: 0xf97316, emissive: 0xea580c, emissiveIntensity: 1.5 })
    );
    beacon.position.set(-0.25, 1.04, 0);
    g.add(beacon);

    // Water jet stream from discharge nozzle
    const jetMat = new THREE.MeshBasicMaterial({ color: 0x7dd3fc, transparent: true, opacity: 0.72 });
    const jet = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.18, 1.0, 8), jetMat);
    jet.position.set(1.18, 1.25, 0.65);
    jet.rotation.z = -0.65;
    jet.rotation.x = 0.55;
    g.add(jet);

    return {
      group: g,
      type,
      update: (time) => {
        impeller.rotation.z -= 0.22;
        jet.scale.y = 0.85 + Math.sin(time * 12) * 0.22;
        beacon.rotation.y = time * 4;
      },
    };
  }

  if (type === 'retention_basin') {
    const wallMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.85, metalness: 0.08 });
    const floorMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.92 });

    // Thick concrete perimeter embankment walls
    const thickness = 0.28;
    const h = 0.46;
    const w = 2.7;
    const walls = [
      { x: 0, z: -w / 2 + thickness / 2, sx: w, sz: thickness },
      { x: 0, z: w / 2 - thickness / 2, sx: w, sz: thickness },
      { x: -w / 2 + thickness / 2, z: 0, sx: thickness, sz: w - thickness * 2 },
      { x: w / 2 - thickness / 2, z: 0, sx: thickness, sz: w - thickness * 2 },
    ];
    walls.forEach((wc) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(wc.sx, h, wc.sz), wallMat);
      groundMesh(m, h / 2);
      m.position.set(wc.x, h / 2, wc.z);
      g.add(m);
    });

    const basinFloor = new THREE.Mesh(new THREE.BoxGeometry(w - 0.3, 0.12, w - 0.3), floorMat);
    groundMesh(basinFloor, 0.06);
    g.add(basinFloor);

    // Corner yellow safety bollards
    const railMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.35, metalness: 0.5 });
    [
      [-1.18, -1.18],
      [1.18, -1.18],
      [-1.18, 1.18],
      [1.18, 1.18],
    ].forEach(([bx, bz]) => {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.42, 8), railMat);
      post.position.set(bx, 0.65, bz);
      g.add(post);
    });

    // Dynamic stored water block inside basin
    const waterMat = new THREE.MeshPhysicalMaterial({
      color: 0x0ea5e9,
      roughness: 0.14,
      metalness: 0.12,
      transparent: true,
      opacity: 0.78,
      clearcoat: 0.9,
    });
    const waterFill = new THREE.Mesh(new THREE.BoxGeometry(w - 0.6, 0.34, w - 0.6), waterMat);
    waterFill.position.y = 0.2;
    g.add(waterFill);

    return {
      group: g,
      type,
      update: (time, _dt, storedFill) => {
        const level = Math.max(0.18, storedFill);
        waterFill.scale.y = level;
        waterFill.position.y = 0.13 + (0.34 * level) / 2 + Math.sin(time * 2.4) * 0.012;
      },
    };
  }

  if (type === 'permeable_road') {
    const paverMat = new THREE.MeshStandardMaterial({
      map: textures.permeable,
      roughness: 0.92,
      metalness: 0.02,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const slab = new THREE.Mesh(new THREE.BoxGeometry(2.88, 0.1, 2.88), paverMat);
    groundMesh(slab, 0.05);
    g.add(slab);

    // Subtle porous drain edge strips
    const trimMat = new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.4, metalness: 0.3 });
    [-1.42, 1.42].forEach((offset) => {
      const strip = new THREE.Mesh(new THREE.BoxGeometry(2.9, 0.12, 0.08), trimMat);
      strip.position.set(0, 0.06, offset);
      g.add(strip);
    });

    return {
      group: g,
      type,
      update: () => {},
    };
  }

  if (type === 'drainage_canal') {
    const bankMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.85, metalness: 0.05 });
    const bedMat = new THREE.MeshStandardMaterial({ color: 0x1e3a5f, roughness: 0.9 });

    // Concrete trapezoidal embankment walls on sides
    const leftBank = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.56, 2.95), bankMat);
    groundMesh(leftBank, 0.28);
    leftBank.position.x = -1.25;
    g.add(leftBank);

    const rightBank = leftBank.clone();
    rightBank.position.x = 1.25;
    g.add(rightBank);

    const bed = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.14, 2.95), bedMat);
    bed.position.y = 0.07;
    g.add(bed);

    // Flowing water sheet
    const streamMat = new THREE.MeshPhysicalMaterial({
      color: 0x0369a1,
      roughness: 0.12,
      metalness: 0.15,
      transparent: true,
      opacity: 0.88,
      clearcoat: 1.0,
    });
    const stream = new THREE.Mesh(new THREE.PlaneGeometry(2.05, 2.92), streamMat);
    stream.rotation.x = -Math.PI / 2;
    stream.position.y = 0.28;
    g.add(stream);

    // Moving white flow chevrons/streaks
    const streakMat = new THREE.MeshBasicMaterial({ color: 0xbae6fd, transparent: true, opacity: 0.72 });
    const streaks: THREE.Mesh[] = [];
    for (let i = 0; i < 4; i++) {
      const s = new THREE.Mesh(new THREE.PlaneGeometry(0.14, 0.55), streakMat);
      s.rotation.x = -Math.PI / 2;
      s.position.set(-0.55 + (i % 3) * 0.55, 0.3, -1.2 + i * 0.75);
      g.add(s);
      streaks.push(s);
    }

    // Small safety guardrail bars
    const railMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, metalness: 0.7, roughness: 0.3 });
    [-1.25, 1.25].forEach((rx) => {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 2.85), railMat);
      rail.position.set(rx, 0.72, 0);
      g.add(rail);
    });

    return {
      group: g,
      type,
      update: (_time, dt) => {
        streaks.forEach((s) => {
          s.position.z += dt * 1.65;
          if (s.position.z > 1.2) s.position.z = -1.2;
        });
      },
    };
  }

  // green_space: Rain garden / Bioswale
  const curbMat = new THREE.MeshStandardMaterial({ color: 0xa8a29e, roughness: 0.9 });
  const soilMat = new THREE.MeshStandardMaterial({ color: 0x4b3b2a, roughness: 0.95 });
  const mossMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.88 });

  const base = new THREE.Mesh(new THREE.BoxGeometry(2.75, 0.16, 2.75), curbMat);
  groundMesh(base, 0.08);
  g.add(base);

  const bed = new THREE.Mesh(new THREE.BoxGeometry(2.45, 0.19, 2.45), mossMat);
  groundMesh(bed, 0.095);
  g.add(bed);

  const swale = new THREE.Mesh(new THREE.CylinderGeometry(0.82, 0.68, 0.21, 10), soilMat);
  swale.position.y = 0.105;
  g.add(swale);

  // Decorative absorption stones
  const rockMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.88 });
  [
    [-0.78, 0.72],
    [0.85, -0.68],
    [0.45, 0.88],
    [-0.92, -0.55],
  ].forEach(([rx, rz], i) => {
    const r = new THREE.Mesh(new THREE.DodecahedronGeometry(0.18 + (i % 2) * 0.06, 0), rockMat);
    r.position.set(rx, 0.24, rz);
    r.castShadow = true;
    g.add(r);
  });

  // Two lush rain-garden trees & shrubs
  const tree1 = createTree(0.82, 0.2);
  tree1.position.set(-0.62, 0.18, -0.52);
  g.add(tree1);

  const tree2 = createTree(0.62, 0.7);
  tree2.position.set(0.68, 0.18, 0.38);
  g.add(tree2);

  const bushMat = new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.82 });
  const bush = new THREE.Mesh(new THREE.IcosahedronGeometry(0.32, 1), bushMat);
  bush.position.set(0.55, 0.32, -0.65);
  bush.scale.set(1.2, 0.75, 1.0);
  bush.castShadow = true;
  g.add(bush);

  return {
    group: g,
    type,
    update: (time) => {
      tree1.rotation.z = Math.sin(time * 1.4) * 0.03;
      tree2.rotation.z = Math.cos(time * 1.7) * 0.035;
    },
  };
}
