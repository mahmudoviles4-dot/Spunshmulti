import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { MENU_PRESET_CHARACTERS } from '../shared/constants.ts';
import { MAPS } from '../shared/maps.ts';
import type {
  CharacterCustomization,
  GameEventPayload,
  GameModeId,
  GameSettings,
  GameSnapshotPayload,
  ItemId,
  MapId,
} from '../shared/types.ts';
import { soundManager } from './audio.ts';
import { CartoonCharacter } from './characterMesh.ts';
import { buildMapScene, type BuiltMap } from './mapBuilder.ts';
import { ParticleSystem } from './particles.ts';
import { createContactShadowTexture } from './textures.ts';

export type EngineViewMode = 'menu' | 'customize' | 'game';

interface PlayerRenderEntry {
  char: CartoonCharacter;
  shadow: THREE.Mesh;
  targetX: number;
  targetY: number;
  targetZ: number;
  targetRotY: number;
  lastCustomizationKey: string;
}

const ITEM_COLORS: Record<ItemId, string> = {
  hammer: '#FF4D6D',
  banana: '#FFD60A',
  'water-gun': '#00B4D8',
  'boxing-glove': '#E63946',
  'spring-boots': '#2EC4B6',
  rocket: '#FB8500',
  'sticky-bomb': '#3A86FF',
  balloon: '#FF70A6',
};

const _vecA = new THREE.Vector3();
const _vecB = new THREE.Vector3();

function detectSoftwareGl(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export class GameEngine {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera: THREE.PerspectiveCamera;
  private isSoftwareGl: boolean;
  private maxAniso = 4;

  private keyLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private rimLight: THREE.DirectionalLight;
  private shadowTex: THREE.CanvasTexture;

  private currentMap: BuiltMap | null = null;
  private currentMapId: MapId = 'crazy-park';
  private currentMode: GameModeId = 'last-standing';
  private viewMode: EngineViewMode = 'menu';

  private particles = new ParticleSystem();
  private menuSquad: CartoonCharacter[] = [];
  private previewChar: CartoonCharacter | null = null;
  private previewGroup = new THREE.Group();
  private playerRenders = new Map<string, PlayerRenderEntry>();
  private pickupMeshes = new Map<string, THREE.Group>();
  private hazardMeshes = new Map<string, THREE.Object3D>();
  private dynamicDisasterMeshes = new Map<string, THREE.Object3D>();

  private latestSnap: GameSnapshotPayload | null = null;
  private localPlayerId = '';
  private cameraYaw = 0;
  private cameraPitch = 0.42;
  private camShake = 0;
  private hitstopTimer = 0;
  private elapsedTime = 0;
  private lastTs = 0;
  private frameId = 0;
  private destroyed = false;
  private settings: GameSettings;
  private windGroup = new THREE.Group();
  private footstepTimer = 0;

  constructor(
    container: HTMLElement,
    initialMap: MapId,
    initialSettings: GameSettings,
  ) {
    this.container = container;
    this.currentMapId = initialMap;
    this.settings = initialSettings;
    this.isSoftwareGl = detectSoftwareGl();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.maxAniso = this.renderer.capabilities.getMaxAnisotropy();

    const w = Math.max(1, container.clientWidth);
    const h = Math.max(1, container.clientHeight);
    this.renderer.setSize(w, h);
    container.appendChild(this.renderer.domElement);

    // Handle WebGL context loss gracefully
    this.renderer.domElement.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
    });

    this.camera = new THREE.PerspectiveCamera(56, w / h, 0.25, 360);
    this.camera.position.set(0, 12, 22);

    // Studio RoomEnvironment reflections (mandatory for crisp PBR highlights)
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    // Warm/Cool 3-point lighting rig
    this.hemiLight = new THREE.HemisphereLight('#BAE6FD', '#3F6212', 0.92);
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight('#FFF7ED', 1.65);
    this.keyLight.position.set(22, 34, 20);
    this.keyLight.shadow.mapSize.set(1024, 1024);
    this.keyLight.shadow.camera.near = 5;
    this.keyLight.shadow.camera.far = 110;
    const d = 36;
    this.keyLight.shadow.camera.left = -d;
    this.keyLight.shadow.camera.right = d;
    this.keyLight.shadow.camera.top = d;
    this.keyLight.shadow.camera.bottom = -d;
    this.keyLight.shadow.bias = -0.0005;
    this.keyLight.shadow.normalBias = 0.025;
    this.scene.add(this.keyLight);

    this.rimLight = new THREE.DirectionalLight('#93C5FD', 0.65);
    this.rimLight.position.set(-18, 16, -24);
    this.scene.add(this.rimLight);

    this.shadowTex = createContactShadowTexture();
    this.scene.add(this.particles.group);
    this.scene.add(this.previewGroup);
    this.previewGroup.visible = false;

    this.buildMenuSquad();
    this.buildWindStreaks();
    this.applyGraphics(initialSettings.graphics);
    this.loadMap(initialMap, 'last-standing');

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.lastTs = performance.now();
    this.scheduleNext();
  }

  private buildWindStreaks(): void {
    const mat = new THREE.MeshBasicMaterial({ color: '#FFFFFF', transparent: true, opacity: 0.45 });
    const geo = new THREE.BoxGeometry(0.12, 0.12, 4.5);
    for (let i = 0; i < 20; i++) {
      const m = new THREE.Mesh(geo, mat);
      m.position.set((Math.random() - 0.5) * 32, 1.5 + Math.random() * 8, (Math.random() - 0.5) * 32);
      this.windGroup.add(m);
    }
    this.windGroup.visible = false;
    this.scene.add(this.windGroup);
  }

  private buildMenuSquad(): void {
    const positions = [
      [-4.2, 0.6, 2.2],
      [-1.4, 0.6, 0.4],
      [1.6, 0.6, 1.8],
      [4.2, 0.6, 0.2],
    ];
    MENU_PRESET_CHARACTERS.forEach((c, i) => {
      const ch = new CartoonCharacter(c);
      ch.root.position.set(positions[i][0], positions[i][1], positions[i][2]);
      ch.root.rotation.y = (i - 1.5) * -0.25;
      this.scene.add(ch.root);
      this.menuSquad.push(ch);
    });
  }

  public updatePreviewCharacter(c: CharacterCustomization): void {
    if (!this.previewChar) {
      this.previewChar = new CartoonCharacter(c);
      this.previewGroup.add(this.previewChar.root);
      const pedestal = new THREE.Mesh(
        new THREE.CylinderGeometry(1.5, 1.75, 0.35, 28),
        new THREE.MeshStandardMaterial({ color: '#1E293B', roughness: 0.3, metalness: 0.5 }),
      );
      pedestal.position.y = -0.18;
      this.previewGroup.add(pedestal);
    } else {
      this.previewChar.applyCustomization(c);
    }
  }

  public setViewMode(mode: EngineViewMode, customization?: CharacterCustomization): void {
    this.viewMode = mode;
    const isMenu = mode === 'menu';
    const isCustom = mode === 'customize';

    for (const m of this.menuSquad) m.root.visible = isMenu;
    this.previewGroup.visible = isCustom;
    if (isCustom && customization) {
      this.updatePreviewCharacter(customization);
      this.previewGroup.position.set(0, 12, 0);
    }
    if (mode !== 'game') {
      this.clearGameEntities();
      this.windGroup.visible = false;
    }
  }

  public rotatePreview(deltaYaw: number): void {
    if (this.previewChar) {
      this.previewChar.root.rotation.y += deltaYaw;
    }
  }

  public loadMap(mapId: MapId, mode: GameModeId): void {
    if (this.currentMap && this.currentMapId === mapId && this.currentMode === mode) {
      return;
    }
    this.currentMapId = mapId;
    this.currentMode = mode;
    if (this.currentMap) {
      this.scene.remove(this.currentMap.group);
      this.currentMap.dispose();
      this.currentMap = null;
    }
    const def = MAPS[mapId];
    this.scene.background = new THREE.Color(def.skyHorizon);
    this.scene.fog = new THREE.Fog(def.fogColor, def.fogNear, def.fogFar);

    this.currentMap = buildMapScene(mapId, mode, this.maxAniso);
    this.scene.add(this.currentMap.group);

    // Ground the 4 menu characters flush on the active map's spawn deck
    this.menuSquad.forEach((ch, i) => {
      const sp = def.spawnPoints[i % def.spawnPoints.length];
      const topY = def.platforms.reduce((best, p) => {
        const inX = Math.abs(sp.x - p.x) <= p.sx * 0.5;
        const inZ = Math.abs(sp.z - p.z) <= p.sz * 0.5;
        return inX && inZ ? Math.max(best, p.y + p.sy * 0.5) : best;
      }, 0.6);
      ch.root.position.set(sp.x, topY, sp.z);
      ch.root.rotation.y = (i % 2 === 0 ? 0.25 : -0.25);
    });
  }

  public applyGraphics(quality: GameSettings['graphics']): void {
    this.settings = { ...this.settings, graphics: quality };
    if (this.isSoftwareGl) {
      this.renderer.setPixelRatio(1);
      this.renderer.shadowMap.enabled = false;
      this.keyLight.castShadow = false;
      return;
    }
    const dpr = window.devicePixelRatio || 1;
    if (quality === 'low') {
      this.renderer.setPixelRatio(1);
      this.renderer.shadowMap.enabled = false;
      this.keyLight.castShadow = false;
    } else if (quality === 'medium') {
      this.renderer.setPixelRatio(Math.min(dpr, 1.25));
      this.renderer.shadowMap.enabled = true;
      this.keyLight.castShadow = true;
      this.keyLight.shadow.mapSize.set(512, 512);
    } else if (quality === 'high') {
      this.renderer.setPixelRatio(Math.min(dpr, 1.75));
      this.renderer.shadowMap.enabled = true;
      this.keyLight.castShadow = true;
      this.keyLight.shadow.mapSize.set(1024, 1024);
    } else {
      this.renderer.setPixelRatio(Math.min(dpr, 2));
      this.renderer.shadowMap.enabled = true;
      this.keyLight.castShadow = true;
      this.keyLight.shadow.mapSize.set(2048, 2048);
    }
  }

  public setLocalPlayerId(id: string): void {
    this.localPlayerId = id;
  }

  public setCameraAngles(yaw: number, pitch: number): void {
    this.cameraYaw = yaw;
    this.cameraPitch = Math.max(0.18, Math.min(1.05, pitch));
  }

  public onSnapshot(snap: GameSnapshotPayload): void {
    this.latestSnap = snap;
    if (snap.shakeIntensity > this.camShake) {
      this.camShake = snap.shakeIntensity;
    }

    // Update dynamic props (moving bridges, rotating discs, hammers, carts, presses, etc.)
    if (this.currentMap) {
      for (const p of snap.props) {
        const mapMesh =
          this.currentMap.platformMeshes.get(p.id) ||
          this.currentMap.obstacleMeshes.get(p.id);
        if (mapMesh) {
          mapMesh.visible = p.active;
          const shake = p.warning > 0.2 ? Math.sin(this.elapsedTime * 35) * 0.14 : 0;
          mapMesh.position.set(p.x + shake, p.y, p.z);
          mapMesh.rotation.set(p.rotX, p.rotY, p.rotZ);
          continue;
        }
        // Disaster-spawned dynamic prop (boulder, meteor, giant-hammer)
        let dMesh = this.dynamicDisasterMeshes.get(p.id);
        if (!dMesh) {
          dMesh = this.createDisasterMesh(p.kind, p.sx, p.sy, p.sz);
          this.scene.add(dMesh);
          this.dynamicDisasterMeshes.set(p.id, dMesh);
        }
        dMesh.position.set(p.x, p.y, p.z);
        dMesh.rotation.set(p.rotX, p.rotY, p.rotZ);
        dMesh.visible = p.active;
      }

      // Remove expired disaster props
      const activeIds = new Set(snap.props.map((pr) => pr.id));
      for (const [id, mesh] of this.dynamicDisasterMeshes.entries()) {
        if (!activeIds.has(id)) {
          this.scene.remove(mesh);
          this.disposeObj(mesh);
          this.dynamicDisasterMeshes.delete(id);
        }
      }
    }

    // Update players
    const seenPlayers = new Set<string>();
    for (const ps of snap.players) {
      seenPlayers.add(ps.id);
      const custKey = JSON.stringify(ps.customization) + '|' + ps.name;
      let entry = this.playerRenders.get(ps.id);
      if (!entry) {
        const ch = new CartoonCharacter(ps.customization, ps.id === this.localPlayerId ? '' : ps.name);
        const shadow = new THREE.Mesh(
          new THREE.PlaneGeometry(1.45, 1.45),
          new THREE.MeshBasicMaterial({ map: this.shadowTex, transparent: true, depthWrite: false }),
        );
        shadow.rotation.x = -Math.PI / 2;
        this.scene.add(ch.root, shadow);
        entry = {
          char: ch,
          shadow,
          targetX: ps.x,
          targetY: ps.y - 0.84,
          targetZ: ps.z,
          targetRotY: ps.rotY,
          lastCustomizationKey: custKey,
        };
        ch.root.position.set(entry.targetX, entry.targetY, entry.targetZ);
        this.playerRenders.set(ps.id, entry);
      } else if (entry.lastCustomizationKey !== custKey) {
        entry.char.applyCustomization(ps.customization, ps.id === this.localPlayerId ? '' : ps.name);
        entry.lastCustomizationKey = custKey;
      }
      entry.targetX = ps.x;
      entry.targetY = ps.y - 0.84;
      entry.targetZ = ps.z;
      entry.targetRotY = ps.rotY;
      entry.char.root.visible = ps.status !== 'eliminated';
      entry.shadow.visible = ps.status !== 'eliminated';
      entry.char.setItem(ps.item, ps.itemTimer);
    }
    for (const [id, entry] of this.playerRenders.entries()) {
      if (!seenPlayers.has(id)) {
        this.scene.remove(entry.char.root, entry.shadow);
        entry.char.dispose();
        entry.shadow.geometry.dispose();
        (entry.shadow.material as THREE.Material).dispose();
        this.playerRenders.delete(id);
      }
    }

    // Update item pickups
    for (const pk of snap.pickups) {
      let g = this.pickupMeshes.get(pk.id);
      if (!g) {
        g = this.createPickupMesh(pk.item);
        this.scene.add(g);
        this.pickupMeshes.set(pk.id, g);
      }
      g.visible = pk.available;
      g.position.set(pk.x, pk.y + Math.sin(this.elapsedTime * 3.5 + pk.x) * 0.25, pk.z);
    }

    // Update hazards (orbs, bananas, sticky bombs, water shots, trap zones, explosions)
    const seenHaz = new Set<string>();
    for (const h of snap.hazards) {
      seenHaz.add(h.id);
      let m = this.hazardMeshes.get(h.id);
      if (!m) {
        m = this.createHazardMesh(h.kind);
        this.scene.add(m);
        this.hazardMeshes.set(h.id, m);
      }
      m.position.set(h.x, h.y + (h.kind === 'orb' ? Math.sin(this.elapsedTime * 4 + h.x) * 0.2 : 0), h.z);
      m.rotation.y = h.rotY;
      if (h.kind === 'explosion') {
        const s = 1 + (0.65 - Math.max(0, h.timer)) * 5.2;
        m.scale.setScalar(s);
      } else if (h.kind === 'trap-zone') {
        const pulse = 1 + Math.sin(this.elapsedTime * 18) * 0.12;
        m.scale.set(pulse, 1, pulse);
      }
    }
    for (const [id, m] of this.hazardMeshes.entries()) {
      if (!seenHaz.has(id)) {
        this.scene.remove(m);
        this.disposeObj(m);
        this.hazardMeshes.delete(id);
      }
    }

    // Wind streaks visibility
    this.windGroup.visible = Math.hypot(snap.windX, snap.windZ) > 0.1;
  }

  public onEvent(evt: GameEventPayload): void {
    const x = evt.x ?? 0;
    const y = evt.y ?? 1;
    const z = evt.z ?? 0;

    if (evt.type === 'jump') {
      soundManager.jump();
      this.particles.burst(x, y, z, '#FFFFFF', 7, 3.5, 4, 0.7);
    } else if (evt.type === 'bounce') {
      soundManager.bounce();
      this.particles.burst(x, y, z, '#FDE047', 12, 6, 8, 0.9);
    } else if (evt.type === 'hit') {
      soundManager.hit();
      this.particles.burst(x, y, z, '#FDE047', 9, 5.5, 10, 0.8);
    } else if (evt.type === 'bonk') {
      soundManager.bonk();
      this.camShake = Math.max(this.camShake, 0.4);
      this.hitstopTimer = 0.04;
      this.particles.burst(x, y, z, '#FF5A5F', 16, 8, 12, 1.0);
    } else if (evt.type === 'slip') {
      soundManager.slip();
      this.particles.burst(x, y, z, '#FFD60A', 10, 5, 10, 0.8);
    } else if (evt.type === 'explosion') {
      soundManager.explosion();
      this.camShake = Math.max(this.camShake, 0.65);
      this.hitstopTimer = 0.055;
      this.particles.burst(x, y, z, '#FF5400', 24, 11, 10, 1.4);
      this.particles.burst(x, y, z, '#FDE047', 16, 8, 8, 1.1);
    } else if (evt.type === 'pickup') {
      soundManager.pickup();
      this.particles.burst(x, y, z, evt.item ? ITEM_COLORS[evt.item] : '#00F5D4', 12, 5.5, 5, 0.85);
    } else if (evt.type === 'score') {
      soundManager.score();
      this.particles.burst(x, y, z, '#FDE047', 14, 6.5, 6, 0.9);
    } else if (evt.type === 'countdown-tick') {
      soundManager.countdown(evt.value ?? 2);
    } else if (evt.type === 'match-start') {
      soundManager.matchStart();
      soundManager.startMusic('match');
    } else if (evt.type === 'match-end') {
      soundManager.victory();
      soundManager.startMusic('menu');
      this.particles.confetti(x, y + 3, z, 40);
    } else if (evt.type === 'disaster-warning') {
      soundManager.disasterWarning();
    } else if (evt.type === 'eliminate') {
      soundManager.eliminate();
      this.particles.burst(x, y, z, '#38BDF8', 18, 8, 12, 1.1);
    } else if (evt.type === 'finish') {
      soundManager.victory();
      this.particles.confetti(x, y + 2, z, 36);
    } else if (evt.type === 'emote') {
      soundManager.emote();
    } else if (evt.type === 'trap-activate') {
      soundManager.disasterWarning();
    }
  }

  private createPickupMesh(item: ItemId): THREE.Group {
    const g = new THREE.Group();
    const color = ITEM_COLORS[item];
    const box = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.65, 0),
      new THREE.MeshPhysicalMaterial({
        color,
        roughness: 0.2,
        metalness: 0.25,
        clearcoat: 0.8,
        emissive: color,
        emissiveIntensity: 0.25,
      }),
    );
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.85, 0.08, 8, 20),
      new THREE.MeshBasicMaterial({ color: '#FFFFFF' }),
    );
    ring.rotation.x = Math.PI / 2;
    g.add(box, ring);
    return g;
  }

  private createHazardMesh(kind: string): THREE.Object3D {
    if (kind === 'orb') {
      const m = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.68, 0),
        new THREE.MeshPhysicalMaterial({
          color: '#FDE047',
          emissive: '#F59E0B',
          emissiveIntensity: 0.55,
          metalness: 0.8,
          roughness: 0.15,
        }),
      );
      return m;
    }
    if (kind === 'banana') {
      const ban = new THREE.Mesh(
        new THREE.TorusGeometry(0.45, 0.13, 8, 14, Math.PI * 1.15),
        new THREE.MeshStandardMaterial({ color: '#FFD60A', roughness: 0.3 }),
      );
      ban.rotation.x = Math.PI / 2;
      return ban;
    }
    if (kind === 'water-shot') {
      return new THREE.Mesh(
        new THREE.SphereGeometry(0.42, 10, 8),
        new THREE.MeshBasicMaterial({ color: '#00B4D8' }),
      );
    }
    if (kind === 'sticky-bomb') {
      const g = new THREE.Group();
      const s = new THREE.Mesh(
        new THREE.SphereGeometry(0.45, 12, 10),
        new THREE.MeshStandardMaterial({ color: '#0F172A', roughness: 0.3, metalness: 0.7 }),
      );
      const led = new THREE.Mesh(
        new THREE.SphereGeometry(0.16, 8, 8),
        new THREE.MeshBasicMaterial({ color: '#EF4444' }),
      );
      led.position.y = 0.45;
      g.add(s, led);
      return g;
    }
    if (kind === 'trap-zone') {
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(2.6, 4.4, 28),
        new THREE.MeshBasicMaterial({ color: '#EF4444', side: THREE.DoubleSide, transparent: true, opacity: 0.65 }),
      );
      ring.rotation.x = -Math.PI / 2;
      return ring;
    }
    // explosion sphere
    return new THREE.Mesh(
      new THREE.SphereGeometry(1.1, 14, 12),
      new THREE.MeshBasicMaterial({ color: '#FF7B00', transparent: true, opacity: 0.78 }),
    );
  }

  private createDisasterMesh(kind: string, sx: number, sy: number, sz: number): THREE.Object3D {
    if (kind === 'boulder') {
      return new THREE.Mesh(
        new THREE.DodecahedronGeometry(sx * 0.52, 1),
        new THREE.MeshStandardMaterial({ color: '#78350F', roughness: 0.88, flatShading: true }),
      );
    }
    if (kind === 'meteor') {
      const g = new THREE.Group();
      const rock = new THREE.Mesh(
        new THREE.DodecahedronGeometry(sx * 0.5, 0),
        new THREE.MeshStandardMaterial({ color: '#7C2D12', emissive: '#EA580C', emissiveIntensity: 0.8, roughness: 0.7 }),
      );
      g.add(rock);
      return g;
    }
    // giant inflatable hammer
    const g = new THREE.Group();
    const head = new THREE.Mesh(
      new THREE.CylinderGeometry(sx * 0.42, sx * 0.42, sz * 0.7, 16),
      new THREE.MeshPhysicalMaterial({ color: '#FF4D6D', roughness: 0.2, clearcoat: 0.9 }),
    );
    head.rotation.x = Math.PI / 2;
    const handle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.45, 0.45, 11, 10),
      new THREE.MeshStandardMaterial({ color: '#FDE047', roughness: 0.35 }),
    );
    handle.position.y = 5.5;
    g.add(head, handle);
    return g;
  }

  private disposeObj(obj: THREE.Object3D): void {
    obj.traverse((child) => {
      if (child instanceof THREE.Mesh) {
        child.geometry.dispose();
        if (Array.isArray(child.material)) child.material.forEach((m) => m.dispose());
        else child.material.dispose();
      }
    });
  }

  private clearGameEntities(): void {
    for (const entry of this.playerRenders.values()) {
      this.scene.remove(entry.char.root, entry.shadow);
      entry.char.dispose();
      entry.shadow.geometry.dispose();
      (entry.shadow.material as THREE.Material).dispose();
    }
    this.playerRenders.clear();
    for (const m of this.pickupMeshes.values()) {
      this.scene.remove(m);
      this.disposeObj(m);
    }
    this.pickupMeshes.clear();
    for (const m of this.hazardMeshes.values()) {
      this.scene.remove(m);
      this.disposeObj(m);
    }
    this.hazardMeshes.clear();
    for (const m of this.dynamicDisasterMeshes.values()) {
      this.scene.remove(m);
      this.disposeObj(m);
    }
    this.dynamicDisasterMeshes.clear();
    this.latestSnap = null;
  }

  public resize(): void {
    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  private scheduleNext(): void {
    if (this.destroyed) return;
    if (this.isSoftwareGl) {
      const gl = this.renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (this.destroyed) return;
        const st = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (st === gl.UNSIGNALED) {
          this.frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          this.frameId = window.setTimeout(() => this.tick(), 80);
        }
      };
      this.frameId = window.setTimeout(poll, 5);
    } else {
      this.frameId = requestAnimationFrame(() => this.tick());
    }
  }

  private tick(): void {
    if (this.destroyed) return;
    const now = performance.now();
    const rawDt = (now - this.lastTs) / 1000;
    this.lastTs = now;
    const dt = Math.min(Math.max(rawDt, 0.001), 0.05);

    if (this.hitstopTimer > 0) {
      this.hitstopTimer -= dt;
      this.renderer.render(this.scene, this.camera);
      this.scheduleNext();
      return;
    }

    this.elapsedTime += dt;
    this.camShake = Math.max(0, this.camShake - dt * 1.8);

    // Animate conveyor belts & floating scenery
    if (this.currentMap) {
      for (const ct of this.currentMap.conveyorTextures) {
        ct.offset.y -= dt * 1.3;
      }
      if (this.currentMap.waterMesh) {
        this.currentMap.waterMesh.position.y =
          MAPS[this.currentMapId].waterLevel + Math.sin(this.elapsedTime * 1.4) * 0.28;
      }
      for (const prop of this.currentMap.animatedProps) {
        if (prop.kind === 'bob') {
          prop.obj.position.y = prop.baseY + Math.sin(this.elapsedTime * 0.9 + prop.phase) * 1.2;
        } else if (prop.kind === 'fan') {
          prop.obj.rotation.x += dt * 9;
        }
      }
    }

    if (this.viewMode === 'menu') {
      this.updateMenuMode(dt);
    } else if (this.viewMode === 'customize') {
      this.updateCustomizeMode(dt);
    } else {
      this.updateGameMode(dt);
    }

    this.particles.update(dt);
    this.renderer.render(this.scene, this.camera);
    this.scheduleNext();
  }

  private updateMenuMode(_dt: number): void {
    const t = this.elapsedTime;
    const anims: Array<'emote-dance' | 'emote-wave' | 'emote-spin' | 'run'> = [
      'emote-dance',
      'emote-wave',
      'emote-spin',
      'emote-dance',
    ];
    this.menuSquad.forEach((ch, i) => {
      ch.animate(t * 1.1, anims[i % anims.length]);
    });

    // Dynamic orbiting hero camera centered on the active map's dancing squad
    const sps = MAPS[this.currentMapId].spawnPoints;
    const cx = sps.reduce((sum, s) => sum + s.x, 0) / sps.length;
    const cz = sps.reduce((sum, s) => sum + s.z, 0) / sps.length;
    const ang = Math.sin(t * 0.16) * 0.55;
    const dist = 14.5;
    this.camera.position.set(cx + Math.sin(ang) * dist, 6.2 + Math.sin(t * 0.35) * 0.6, cz + Math.cos(ang) * dist);
    this.camera.lookAt(cx, 1.5, cz);
  }

  private updateCustomizeMode(_dt: number): void {
    if (this.previewChar) {
      this.previewChar.animate(this.elapsedTime, 'idle');
    }
    this.camera.position.lerp(_vecA.set(0, 13.4, 4.9), 0.14);
    this.camera.lookAt(0, 13.1, 0);
  }

  private updateGameMode(dt: number): void {
    const snap = this.latestSnap;
    const damp = 1 - Math.exp(-15 * dt);

    if (snap) {
      // Wind animation
      if (this.windGroup.visible) {
        for (const streak of this.windGroup.children) {
          streak.position.x += snap.windX * dt * 26;
          streak.position.z += snap.windZ * dt * 26;
          streak.rotation.y = Math.atan2(snap.windX, snap.windZ);
          if (Math.abs(streak.position.x) > 18 || Math.abs(streak.position.z) > 22) {
            streak.position.x = (Math.random() - 0.5) * 28 - snap.windX * 14;
            streak.position.z = (Math.random() - 0.5) * 28 - snap.windZ * 14;
          }
        }
      }

      // Interpolate characters smoothly
      for (const ps of snap.players) {
        const entry = this.playerRenders.get(ps.id);
        if (!entry) continue;
        entry.char.root.position.x += (entry.targetX - entry.char.root.position.x) * damp;
        entry.char.root.position.y += (entry.targetY - entry.char.root.position.y) * damp;
        entry.char.root.position.z += (entry.targetZ - entry.char.root.position.z) * damp;

        let dRot = entry.targetRotY - entry.char.root.rotation.y;
        while (dRot > Math.PI) dRot -= Math.PI * 2;
        while (dRot < -Math.PI) dRot += Math.PI * 2;
        entry.char.root.rotation.y += dRot * damp;

        entry.char.animate(this.elapsedTime, ps.anim, ps.ragdollPitch, ps.ragdollRoll, ps.hitFlash);
        entry.shadow.position.set(
          entry.char.root.position.x,
          Math.max(0.65, entry.char.root.position.y + 0.05),
          entry.char.root.position.z,
        );

        // Local player footsteps SFX & rocket flame particles
        if (ps.id === this.localPlayerId) {
          const hSpd = Math.hypot(ps.vx, ps.vz);
          if ((ps.anim === 'walk' || ps.anim === 'run') && hSpd > 2) {
            this.footstepTimer -= dt * (ps.anim === 'run' ? 1.5 : 1.0);
            if (this.footstepTimer <= 0) {
              this.footstepTimer = 0.28;
              soundManager.footstep();
            }
          }
          if (ps.item === 'rocket' && ps.itemTimer > 0 && Math.random() < 0.7) {
            this.particles.burst(
              entry.char.root.position.x,
              entry.char.root.position.y + 0.7,
              entry.char.root.position.z,
              '#FB8500',
              1,
              2.5,
              -2,
              0.7,
            );
          }
        }
      }

      // Spin pickup octagons
      for (const g of this.pickupMeshes.values()) {
        if (g.visible) g.rotation.y += dt * 2.4;
      }

      // Third-person chase camera following local player (or first alive player if eliminated)
      const targetSnap =
        snap.players.find((p) => p.id === this.localPlayerId && p.status !== 'eliminated') ||
        snap.players.find((p) => p.status !== 'eliminated') ||
        snap.players[0];

      if (targetSnap) {
        const entry = this.playerRenders.get(targetSnap.id);
        const fx = entry ? entry.char.root.position.x : targetSnap.x;
        const fy = entry ? entry.char.root.position.y : targetSnap.y;
        const fz = entry ? entry.char.root.position.z : targetSnap.z;

        const dist = 12.8;
        const cx = fx + Math.sin(this.cameraYaw) * Math.cos(this.cameraPitch) * dist;
        const cy = fy + 2.8 + Math.sin(this.cameraPitch) * dist;
        const cz = fz + Math.cos(this.cameraYaw) * Math.cos(this.cameraPitch) * dist;

        _vecA.set(cx, cy, cz);
        this.camera.position.lerp(_vecA, 1 - Math.exp(-8 * dt));

        // Shake offset
        if (this.camShake > 0.01) {
          this.camera.position.x += (Math.random() - 0.5) * this.camShake * 1.1;
          this.camera.position.y += (Math.random() - 0.5) * this.camShake * 1.1;
        }

        _vecB.set(fx, fy + 1.35, fz);
        this.camera.lookAt(_vecB);

        // Dynamic FOV feel when sprinting / rocketing
        const spd = Math.hypot(targetSnap.vx, targetSnap.vz);
        const wantFov = 56 + Math.min(12, Math.max(0, spd - 6) * 0.9);
        if (Math.abs(this.camera.fov - wantFov) > 0.1) {
          this.camera.fov += (wantFov - this.camera.fov) * 0.1;
          this.camera.updateProjectionMatrix();
        }
      }
    }
  }

  public dispose(): void {
    this.destroyed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    this.clearGameEntities();
    for (const ch of this.menuSquad) ch.dispose();
    if (this.previewChar) this.previewChar.dispose();
    if (this.currentMap) this.currentMap.dispose();
    this.particles.dispose();
    this.shadowTex.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
