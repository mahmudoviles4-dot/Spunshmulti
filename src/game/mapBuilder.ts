import * as THREE from 'three';
import { getMapPlatformsForMode, MAPS } from '../shared/maps.ts';
import type { GameModeId, MapId, MapObstacleDef, MapPlatformDef } from '../shared/types.ts';
import {
  createBounceTexture,
  createCheckerTexture,
  createConveyorTexture,
  createGrassTexture,
  createHazardStripeTexture,
} from './textures.ts';

export interface BuiltMap {
  group: THREE.Group;
  platformMeshes: Map<string, THREE.Object3D>;
  obstacleMeshes: Map<string, THREE.Object3D>;
  animatedProps: Array<{ obj: THREE.Object3D; kind: string; phase: number; baseY: number }>;
  waterMesh: THREE.Mesh | null;
  conveyorTextures: THREE.CanvasTexture[];
  dispose: () => void;
}

function makeSkyDome(topHex: string, horizonHex: string): THREE.Mesh {
  const geo = new THREE.SphereGeometry(210, 24, 16);
  const c = document.createElement('canvas');
  c.width = 16;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, topHex);
  grad.addColorStop(0.55, horizonHex);
  grad.addColorStop(1, horizonHex);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 16, 256);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.MeshBasicMaterial({ map: tex, side: THREE.BackSide, fog: false });
  return new THREE.Mesh(geo, mat);
}

function makeTree(x: number, y: number, z: number, scale = 1, palm = false): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.scale.setScalar(scale);
  if (palm) {
    const trunkMat = new THREE.MeshStandardMaterial({ color: '#92400E', roughness: 0.85 });
    for (let i = 0; i < 4; i++) {
      const seg = new THREE.Mesh(new THREE.CylinderGeometry(0.28 - i * 0.03, 0.34 - i * 0.03, 1.5, 8), trunkMat);
      seg.position.set(i * 0.14, 0.75 + i * 1.35, 0);
      seg.rotation.z = -0.1;
      seg.castShadow = true;
      g.add(seg);
    }
    const leafMat = new THREE.MeshStandardMaterial({ color: '#16A34A', roughness: 0.65 });
    for (let i = 0; i < 6; i++) {
      const leaf = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.12, 3.2), leafMat);
      const a = (i / 6) * Math.PI * 2;
      leaf.position.set(0.45 + Math.cos(a) * 1.3, 5.7, Math.sin(a) * 1.3);
      leaf.rotation.y = -a + Math.PI / 2;
      leaf.rotation.x = 0.42;
      leaf.castShadow = true;
      g.add(leaf);
    }
  } else {
    const trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.32, 0.45, 2.6, 8),
      new THREE.MeshStandardMaterial({ color: '#7C2D12', roughness: 0.9 }),
    );
    trunk.position.y = 1.3;
    trunk.castShadow = true;
    const crown1 = new THREE.Mesh(
      new THREE.DodecahedronGeometry(1.7, 0),
      new THREE.MeshStandardMaterial({ color: '#22C55E', roughness: 0.72 }),
    );
    crown1.position.y = 3.6;
    crown1.castShadow = true;
    const crown2 = new THREE.Mesh(
      new THREE.DodecahedronGeometry(1.15, 0),
      new THREE.MeshStandardMaterial({ color: '#4ADE80', roughness: 0.7 }),
    );
    crown2.position.set(0.8, 4.6, 0.4);
    g.add(trunk, crown1, crown2);
  }
  return g;
}

function makeFinishGate(x: number, y: number, z: number, maxAniso: number): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  const poleMat = new THREE.MeshStandardMaterial({ color: '#FACC15', roughness: 0.3, metalness: 0.6 });
  const lPole = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.38, 7.2, 12), poleMat);
  lPole.position.set(-5.2, 3.0, 0);
  lPole.castShadow = true;
  const rPole = lPole.clone();
  rPole.position.x = 5.2;

  const bannerTex = createCheckerTexture('#FFFFFF', '#111827', 4, maxAniso);
  bannerTex.repeat.set(5, 1);
  const banner = new THREE.Mesh(
    new THREE.BoxGeometry(11.4, 1.8, 0.45),
    new THREE.MeshStandardMaterial({ map: bannerTex, roughness: 0.4 }),
  );
  banner.position.set(0, 6.2, 0);
  banner.castShadow = true;

  const starMat = new THREE.MeshStandardMaterial({
    color: '#FDE047',
    emissive: '#F59E0B',
    emissiveIntensity: 0.5,
    metalness: 0.8,
    roughness: 0.2,
  });
  const starL = new THREE.Mesh(new THREE.OctahedronGeometry(0.65, 0), starMat);
  starL.position.set(-5.2, 7.0, 0);
  const starR = starL.clone();
  starR.position.x = 5.2;

  g.add(lPole, rPole, banner, starL, starR);
  return g;
}

function makePlatformMesh(def: MapPlatformDef, mapId: MapId, maxAniso: number, conveyorTexs: THREE.CanvasTexture[]): THREE.Object3D {
  let mat: THREE.MeshStandardMaterial;
  if (def.kind === 'bounce') {
    mat = new THREE.MeshStandardMaterial({
      map: createBounceTexture(def.color, maxAniso),
      roughness: 0.32,
      metalness: 0.08,
    });
  } else if (def.kind === 'conveyor') {
    const rev = (def.conveyorVz ?? 0) < 0;
    const cTex = createConveyorTexture(rev, maxAniso);
    conveyorTexs.push(cTex);
    mat = new THREE.MeshStandardMaterial({
      map: cTex,
      roughness: 0.55,
      metalness: 0.25,
    });
  } else if (def.kind === 'slippery') {
    mat = new THREE.MeshStandardMaterial({
      color: def.color,
      map: createCheckerTexture(def.color, '#E0F2FE', 3, maxAniso),
      roughness: 0.1,
      metalness: 0.12,
    });
  } else if (def.kind === 'finish') {
    const ft = createCheckerTexture('#FDE047', '#1E293B', 4, maxAniso);
    mat = new THREE.MeshStandardMaterial({ map: ft, roughness: 0.35, metalness: 0.2 });
  } else if (def.kind === 'bridge' || def.kind === 'moving') {
    mat = new THREE.MeshStandardMaterial({
      map: createHazardStripeTexture(def.color, '#1E293B', 2, maxAniso),
      roughness: 0.45,
      metalness: 0.25,
    });
  } else if (mapId === 'crazy-park' && def.kind === 'solid') {
    mat = new THREE.MeshStandardMaterial({
      map: createGrassTexture(def.color, '#40916C', maxAniso),
      roughness: 0.82,
      metalness: 0.0,
    });
  } else if (def.kind === 'rotate') {
    mat = new THREE.MeshStandardMaterial({
      map: createCheckerTexture(def.color, '#FB8500', 3, maxAniso),
      roughness: 0.42,
      metalness: 0.15,
    });
  } else {
    mat = new THREE.MeshStandardMaterial({
      color: def.color,
      roughness: 0.55,
      metalness: mapId === 'crazy-factory' ? 0.35 : 0.06,
    });
  }

  const geo =
    def.shape === 'cylinder'
      ? new THREE.CylinderGeometry(def.sx / 2, def.sx / 2, def.sy, 32)
      : new THREE.BoxGeometry(def.sx, def.sy, def.sz);

  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(def.x, def.y, def.z);
  mesh.receiveShadow = true;
  mesh.castShadow = true;

  // Trim lip for crisp visual depth
  if (def.shape !== 'cylinder' && def.kind !== 'disappear') {
    const rim = new THREE.Mesh(
      new THREE.BoxGeometry(def.sx + 0.18, 0.26, def.sz + 0.18),
      new THREE.MeshStandardMaterial({
        color: def.kind === 'bounce' ? '#FFFFFF' : '#1E293B',
        roughness: 0.5,
      }),
    );
    rim.position.y = -def.sy / 2 + 0.13;
    mesh.add(rim);
  }
  return mesh;
}

function makeObstacleMesh(def: MapObstacleDef, maxAniso: number): THREE.Object3D {
  const g = new THREE.Group();
  g.position.set(def.x, def.y, def.z);

  if (def.kind === 'hammer' || def.kind === 'crane') {
    const hub = new THREE.Mesh(
      new THREE.CylinderGeometry(0.65, 0.65, 2.2, 16),
      new THREE.MeshStandardMaterial({ color: '#1E293B', roughness: 0.35, metalness: 0.6 }),
    );
    hub.castShadow = true;
    const armMat = new THREE.MeshStandardMaterial({
      map: createHazardStripeTexture(def.color ?? '#FF5A5F', '#F8FAFC', 2, maxAniso),
      roughness: 0.35,
      metalness: 0.15,
    });
    const arm = new THREE.Mesh(new THREE.BoxGeometry(def.sx, def.sy, def.sz), armMat);
    arm.castShadow = true;
    const capGeo = new THREE.CylinderGeometry(def.sy * 0.85, def.sy * 0.85, def.sz * 1.4, 14);
    capGeo.rotateX(Math.PI / 2);
    const capMat = new THREE.MeshStandardMaterial({ color: def.color ?? '#FF5A5F', roughness: 0.3 });
    const cL = new THREE.Mesh(capGeo, capMat);
    cL.position.x = -def.sx * 0.5;
    const cR = new THREE.Mesh(capGeo, capMat);
    cR.position.x = def.sx * 0.5;
    g.add(hub, arm, cL, cR);
  } else if (def.kind === 'cart') {
    const basket = new THREE.Mesh(
      new THREE.BoxGeometry(1.6, 1.0, 2.4),
      new THREE.MeshStandardMaterial({ color: '#94A3B8', roughness: 0.25, metalness: 0.8, wireframe: false }),
    );
    basket.position.y = 0.25;
    basket.castShadow = true;
    const bumper = new THREE.Mesh(
      new THREE.BoxGeometry(1.75, 0.35, 2.55),
      new THREE.MeshStandardMaterial({ color: def.color ?? '#EF4444', roughness: 0.4 }),
    );
    bumper.position.y = -0.25;
    const handle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08, 0.08, 1.65, 8),
      new THREE.MeshStandardMaterial({ color: def.color ?? '#EF4444', roughness: 0.3 }),
    );
    handle.rotation.z = Math.PI / 2;
    handle.position.set(0, 0.85, -1.18);
    g.add(basket, bumper, handle);
  } else if (def.kind === 'shelf') {
    const frame = new THREE.Mesh(
      new THREE.BoxGeometry(def.sx, def.sy, def.sz),
      new THREE.MeshStandardMaterial({ color: '#F1F5F9', roughness: 0.45, metalness: 0.2 }),
    );
    frame.castShadow = true;
    const boxColors = ['#EF4444', '#FACC15', '#3B82F6', '#22C55E', '#EC4899'];
    for (let i = -2; i <= 2; i++) {
      const box = new THREE.Mesh(
        new THREE.BoxGeometry(1.1, 0.9, def.sz + 0.25),
        new THREE.MeshStandardMaterial({ color: boxColors[(i + 5) % boxColors.length], roughness: 0.5 }),
      );
      box.position.set(i * 1.4, 0.6, 0);
      frame.add(box);
    }
    g.add(frame);
  } else if (def.kind === 'door') {
    const panel = new THREE.Mesh(
      new THREE.BoxGeometry(def.sx, def.sy, def.sz),
      new THREE.MeshPhysicalMaterial({ color: '#7DD3FC', roughness: 0.12, metalness: 0.2, transparent: true, opacity: 0.72 }),
    );
    const frame = new THREE.Mesh(
      new THREE.BoxGeometry(def.sx + 0.15, 0.28, def.sz + 0.15),
      new THREE.MeshStandardMaterial({ color: '#0F172A', roughness: 0.3, metalness: 0.6 }),
    );
    frame.position.y = def.sy * 0.5;
    g.add(panel, frame);
  } else if (def.kind === 'press') {
    const block = new THREE.Mesh(
      new THREE.BoxGeometry(def.sx, def.sy, def.sz),
      new THREE.MeshStandardMaterial({
        map: createHazardStripeTexture(def.color ?? '#EF4444', '#1E293B', 2, maxAniso),
        roughness: 0.38,
        metalness: 0.45,
      }),
    );
    block.castShadow = true;
    const piston = new THREE.Mesh(
      new THREE.CylinderGeometry(1.1, 1.1, 7, 14),
      new THREE.MeshStandardMaterial({ color: '#94A3B8', roughness: 0.22, metalness: 0.85 }),
    );
    piston.position.y = 4.2;
    g.add(block, piston);
  } else if (def.kind === 'gear') {
    const disc = new THREE.Mesh(
      new THREE.CylinderGeometry(def.sx * 0.45, def.sx * 0.45, def.sy, 12),
      new THREE.MeshStandardMaterial({ color: def.color ?? '#FACC15', roughness: 0.32, metalness: 0.7 }),
    );
    disc.receiveShadow = true;
    const toothMat = new THREE.MeshStandardMaterial({ color: '#1E293B', roughness: 0.4, metalness: 0.6 });
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const tooth = new THREE.Mesh(new THREE.BoxGeometry(0.95, def.sy, 0.95), toothMat);
      tooth.position.set(Math.cos(a) * def.sx * 0.46, 0, Math.sin(a) * def.sx * 0.46);
      tooth.rotation.y = -a;
      g.add(tooth);
    }
    g.add(disc);
  } else if (def.kind === 'coconut') {
    const nut = new THREE.Mesh(
      new THREE.SphereGeometry(def.sx * 0.55, 14, 12),
      new THREE.MeshStandardMaterial({ color: '#78350F', roughness: 0.88 }),
    );
    nut.castShadow = true;
    g.add(nut);
  } else if (def.kind === 'product') {
    const crate = new THREE.Mesh(
      new THREE.BoxGeometry(def.sx, def.sy, def.sz),
      new THREE.MeshStandardMaterial({
        map: createHazardStripeTexture(def.color ?? '#FF5A5F', '#FDE047', 1, maxAniso),
        roughness: 0.45,
      }),
    );
    crate.castShadow = true;
    g.add(crate);
  } else if (def.kind === 'inflatable') {
    const body = new THREE.Mesh(
      new THREE.CapsuleGeometry(def.sx * 0.42, def.sy * 0.5, 10, 16),
      new THREE.MeshPhysicalMaterial({ color: def.color ?? '#FF70A6', roughness: 0.2, clearcoat: 0.85 }),
    );
    body.castShadow = true;
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(def.sx * 0.45, 0.22, 10, 18),
      new THREE.MeshStandardMaterial({ color: '#FDE047', roughness: 0.25 }),
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.y = -0.35;
    g.add(body, ring);
  } else if (def.kind === 'fan') {
    const housing = new THREE.Mesh(
      new THREE.CylinderGeometry(2.8, 2.8, 1.4, 20),
      new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.35, metalness: 0.65 }),
    );
    housing.rotation.z = Math.PI / 2;
    const glow = new THREE.Mesh(
      new THREE.CylinderGeometry(2.2, 2.2, 1.5, 16),
      new THREE.MeshBasicMaterial({ color: '#38BDF8', transparent: true, opacity: 0.35 }),
    );
    glow.rotation.z = Math.PI / 2;
    g.add(housing, glow);
  }
  return g;
}

export function buildMapScene(
  mapId: MapId,
  mode: GameModeId,
  maxAniso: number,
): BuiltMap {
  const def = MAPS[mapId];
  const group = new THREE.Group();
  const platformMeshes = new Map<string, THREE.Object3D>();
  const obstacleMeshes = new Map<string, THREE.Object3D>();
  const animatedProps: BuiltMap['animatedProps'] = [];
  const conveyorTextures: THREE.CanvasTexture[] = [];

  // Sky dome
  group.add(makeSkyDome(def.skyTop, def.skyHorizon));

  // Platforms (includes Don't Fall hex grid if in that mode!)
  const platforms = getMapPlatformsForMode(mapId, mode);
  for (const p of platforms) {
    const mesh = makePlatformMesh(p, mapId, maxAniso, conveyorTextures);
    group.add(mesh);
    platformMeshes.set(p.id, mesh);
  }

  // Obstacles (fans always visible; others hidden only in Don't Fall to keep focus clean)
  for (const obs of def.obstacles) {
    if (mode === 'dont-fall' && obs.kind !== 'fan') continue;
    const mesh = makeObstacleMesh(obs, maxAniso);
    group.add(mesh);
    obstacleMeshes.set(obs.id, mesh);
    if (obs.kind === 'fan') {
      animatedProps.push({ obj: mesh, kind: 'fan', phase: obs.phase, baseY: obs.y });
    }
  }

  // Finish gate in Crazy Race
  if (mode === 'crazy-race') {
    group.add(makeFinishGate(def.raceFinish.x, def.raceFinish.y - 0.6, def.raceFinish.z, maxAniso));
  }

  // Water / bottom basin plane
  let waterMesh: THREE.Mesh | null = null;
  if (mapId === 'crazy-island' || mapId === 'crazy-park') {
    const wMat = new THREE.MeshPhysicalMaterial({
      color: mapId === 'crazy-island' ? '#06B6D4' : '#38BDF8',
      roughness: 0.16,
      metalness: 0.1,
      transparent: true,
      opacity: 0.86,
      clearcoat: 0.8,
    });
    waterMesh = new THREE.Mesh(new THREE.PlaneGeometry(360, 360, 12, 12), wMat);
    waterMesh.rotation.x = -Math.PI / 2;
    waterMesh.position.y = def.waterLevel;
    waterMesh.receiveShadow = true;
    group.add(waterMesh);
  }

  // Rich thematic scenery around arena perimeter (no bare voids!)
  if (mapId === 'crazy-park') {
    // Rolling park hills + trees + hot air balloons
    const hillMat = new THREE.MeshStandardMaterial({ color: '#40916C', roughness: 0.9 });
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      const dist = 48 + (i % 3) * 14;
      const hill = new THREE.Mesh(new THREE.SphereGeometry(16 + (i % 3) * 6, 16, 12), hillMat);
      hill.position.set(Math.cos(a) * dist, -10, Math.sin(a) * dist - 10);
      hill.scale.y = 0.55;
      group.add(hill);
      group.add(makeTree(Math.cos(a) * (dist - 8), -3.5, Math.sin(a) * (dist - 8) - 10, 1.3 + (i % 2) * 0.4, false));
    }
    const bColors = ['#FF5A5F', '#FFB703', '#8B5CF6', '#2EC4B6'];
    for (let i = 0; i < 5; i++) {
      const bg = new THREE.Group();
      const sphere = new THREE.Mesh(
        new THREE.SphereGeometry(4.2, 16, 14),
        new THREE.MeshStandardMaterial({ color: bColors[i % bColors.length], roughness: 0.55 }),
      );
      const basket = new THREE.Mesh(
        new THREE.BoxGeometry(1.4, 1.2, 1.4),
        new THREE.MeshStandardMaterial({ color: '#92400E', roughness: 0.8 }),
      );
      basket.position.y = -5.6;
      bg.add(sphere, basket);
      bg.position.set((i - 2) * 24, 22 + (i % 2) * 6, -34 - (i % 3) * 16);
      group.add(bg);
      animatedProps.push({ obj: bg, kind: 'bob', phase: i * 1.4, baseY: bg.position.y });
    }
  } else if (mapId === 'supermarket-chaos') {
    // Surrounding giant colorful aisle walls & overhead neon light strips
    const wallMat = new THREE.MeshStandardMaterial({ color: '#F1F5F9', roughness: 0.6 });
    const stripeMat = new THREE.MeshStandardMaterial({ color: '#EF4444', roughness: 0.45 });
    for (const side of [-26, 26]) {
      const aisleWall = new THREE.Mesh(new THREE.BoxGeometry(4, 24, 95), wallMat);
      aisleWall.position.set(side, 6, -12);
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(4.4, 2.5, 95), stripeMat);
      stripe.position.set(side, 14, -12);
      group.add(aisleWall, stripe);
    }
    const backWall = new THREE.Mesh(new THREE.BoxGeometry(58, 24, 4), wallMat);
    backWall.position.set(0, 6, -58);
    group.add(backWall);
    for (let z = 12; z >= -48; z -= 14) {
      const lightBar = new THREE.Mesh(
        new THREE.BoxGeometry(36, 0.4, 1.2),
        new THREE.MeshBasicMaterial({ color: '#FFFFFF' }),
      );
      lightBar.position.set(0, 18, z);
      group.add(lightBar);
    }
  } else if (mapId === 'crazy-factory') {
    // Industrial steel towers, glowing molten floor & hazard pillars
    const molten = new THREE.Mesh(
      new THREE.PlaneGeometry(240, 240),
      new THREE.MeshBasicMaterial({ color: '#EA580C' }),
    );
    molten.rotation.x = -Math.PI / 2;
    molten.position.y = -11;
    group.add(molten);
    const towerMat = new THREE.MeshStandardMaterial({ color: '#1E293B', roughness: 0.4, metalness: 0.7 });
    const hazardMat = new THREE.MeshStandardMaterial({ map: createHazardStripeTexture('#FACC15', '#0F172A', 2, maxAniso), roughness: 0.4 });
    for (const sx of [-28, 28]) {
      for (const sz of [14, -12, -38]) {
        const col = new THREE.Mesh(new THREE.BoxGeometry(5, 34, 5), towerMat);
        col.position.set(sx, 6, sz);
        const band = new THREE.Mesh(new THREE.BoxGeometry(5.5, 2.4, 5.5), hazardMat);
        band.position.set(sx, 2, sz);
        group.add(col, band);
      }
    }
  } else if (mapId === 'crazy-island') {
    // Palm trees & distant volcanic islands & beach umbrellas
    const sandMat = new THREE.MeshStandardMaterial({ color: '#FDE68A', roughness: 0.88 });
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const dist = 42 + (i % 2) * 14;
      const islet = new THREE.Mesh(new THREE.ConeGeometry(13, 8, 10), sandMat);
      islet.position.set(Math.cos(a) * dist, -3, Math.sin(a) * dist - 14);
      group.add(islet);
      group.add(makeTree(Math.cos(a) * dist, -0.5, Math.sin(a) * dist - 14, 1.4, true));
    }
    group.add(makeTree(-10.5, 0.7, 11.5, 0.9, true));
    group.add(makeTree(10.5, 0.7, 11.5, 0.9, true));
  } else if (mapId === 'rooftop-madness') {
    // Sunset city skyline surrounding the rooftop course
    const bldMats = [
      new THREE.MeshStandardMaterial({ color: '#1E1B4B', roughness: 0.45, metalness: 0.35 }),
      new THREE.MeshStandardMaterial({ color: '#312E81', roughness: 0.5, metalness: 0.3 }),
      new THREE.MeshStandardMaterial({ color: '#0F172A', roughness: 0.4, metalness: 0.45 }),
    ];
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      const dist = 44 + (i % 3) * 16;
      const h = 28 + (i % 5) * 14;
      const w = 10 + (i % 3) * 4;
      const bld = new THREE.Mesh(new THREE.BoxGeometry(w, h, w), bldMats[i % bldMats.length]);
      bld.position.set(Math.cos(a) * dist, h / 2 - 42, Math.sin(a) * dist - 14);
      group.add(bld);
    }
  }

  // Soft decorative item spawn pads
  const padMat = new THREE.MeshStandardMaterial({
    color: '#FDE047',
    emissive: '#F59E0B',
    emissiveIntensity: 0.3,
    roughness: 0.35,
  });
  for (const sp of def.itemSpawns) {
    const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.05, 0.14, 16), padMat);
    pad.position.set(sp.x, sp.y - 0.72, sp.z);
    group.add(pad);
  }

  return {
    group,
    platformMeshes,
    obstacleMeshes,
    animatedProps,
    waterMesh,
    conveyorTextures,
    dispose: () => {
      group.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry.dispose();
          const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
          for (const m of mats) {
            if ('map' in m && m.map instanceof THREE.Texture) m.map.dispose();
            m.dispose();
          }
        }
      });
    },
  };
}
