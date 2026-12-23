import RAPIER from '@dimforge/rapier3d-compat';
import {
  ALL_DISASTERS,
  ALL_ITEMS,
  DEFAULT_CUSTOMIZATION,
  DISASTER_INFO,
  GAME_MODES,
  ITEM_INFO,
  MAX_PLAYERS_PER_ROOM,
  MIN_ONLINE_PLAYERS,
} from '../src/shared/constants.ts';
import { getMapPlatformsForMode, MAPS } from '../src/shared/maps.ts';
import type {
  ActiveDisasterState,
  CharacterAnimState,
  CharacterCustomization,
  DisasterId,
  DynamicPropSnapshot,
  EmoteId,
  GameEventPayload,
  GameModeId,
  GameSnapshotPayload,
  HazardObjectSnapshot,
  ItemId,
  MapId,
  MapObstacleDef,
  MapPlatformDef,
  MatchResultEntry,
  MatchResultsPayload,
  PickupSnapshot,
  PlayerInputState,
  PlayerLobbyInfo,
  PlayerMatchStatus,
  PlayerSnapshot,
  RoomPhase,
  RoomStatePayload,
} from '../src/shared/types.ts';

interface ServerPlayer {
  id: string; // current socket id
  sessionId: string; // persistent reconnect token
  name: string;
  customization: CharacterCustomization;
  ready: boolean;
  connected: boolean;
  disconnectTimer: ReturnType<typeof setTimeout> | null;
  wins: number;

  // Input state
  input: PlayerInputState;
  lastJumpPressed: boolean;
  lastActionPressed: boolean;
  lastGrabPressed: boolean;
  jumpBuffer: number;
  coyoteTime: number;

  // Physics state
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  rotY: number;
  grounded: boolean;
  standingPlatformId: string | null;
  onSlippery: boolean;
  ragdollTimer: number;
  getupTimer: number;
  ragdollPitch: number;
  ragdollRoll: number;
  ragdollSpinSpeed: number;
  hitFlash: number;
  emoteTimer: number;
  lastEmote: EmoteId | null;
  anim: CharacterAnimState;

  // Match state
  status: PlayerMatchStatus;
  score: number;
  finishTime: number | null;
  checkpointIdx: number;
  item: ItemId | null;
  itemTimer: number;
  itemActionCooldown: number;
  grabbingId: string | null;
  trapCooldown: number;
  betrayals: number;
  knockouts: number;
  lastHitById: string | null;
  lastHitTime: number;
  survivalTime: number;

  // Rapier handles
  body: RAPIER.RigidBody | null;
  collider: RAPIER.Collider | null;
}

interface RuntimePlatform {
  def: MapPlatformDef;
  x: number;
  y: number;
  z: number;
  prevX: number;
  prevY: number;
  prevZ: number;
  rotY: number;
  prevRotY: number;
  active: boolean;
  crumbleState: 'solid' | 'shaking' | 'gone';
  crumbleTimer: number;
  body: RAPIER.RigidBody | null;
}

interface RuntimeObstacle {
  def: MapObstacleDef;
  x: number;
  y: number;
  z: number;
  rotX: number;
  rotY: number;
  rotZ: number;
  active: boolean;
  warning: number;
  dropY: number;
}

interface RuntimePickup {
  id: string;
  item: ItemId;
  x: number;
  y: number;
  z: number;
  available: boolean;
  respawnTimer: number;
}

interface RuntimeHazard {
  id: string;
  kind: HazardObjectSnapshot['kind'];
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  rotY: number;
  ownerId: string;
  timer: number;
  attachedToId: string | null;
  radius: number;
}

interface DisasterProp {
  id: string;
  kind: 'boulder' | 'meteor' | 'giant-hammer';
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  rotX: number;
  rotY: number;
  rotZ: number;
  sx: number;
  sy: number;
  sz: number;
  warning: number;
  timer: number;
  hitDone: boolean;
}

export interface RoomCallbacks {
  onState: (code: string, state: RoomStatePayload) => void;
  onSnapshot: (code: string, snap: GameSnapshotPayload) => void;
  onEvent: (code: string, evt: GameEventPayload) => void;
  onEmpty: (code: string) => void;
}

const VALID_ITEM_SET = new Set<string>(ALL_ITEMS);

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function normalizeAngle(a: number): number {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

function lerpAngle(current: number, target: number, t: number): number {
  const diff = normalizeAngle(target - current);
  return current + diff * clamp(t, 0, 1);
}

export function sanitizeName(raw: unknown): string {
  if (typeof raw !== 'string') return 'Player';
  const cleaned = raw.replace(/[^\w\s\-!?]/g, '').trim().slice(0, 18);
  return cleaned || 'Player';
}

export function sanitizeCustomization(raw: unknown): CharacterCustomization {
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_CUSTOMIZATION };
  const c = raw as Partial<CharacterCustomization>;
  const hex = (v: unknown, fallback: string) =>
    typeof v === 'string' && /^#[0-9A-Fa-f]{6}$/.test(v) ? v : fallback;
  const pick = <T extends string>(v: unknown, allowed: readonly T[], fallback: T): T =>
    typeof v === 'string' && (allowed as readonly string[]).includes(v) ? (v as T) : fallback;

  return {
    skinColor: hex(c.skinColor, DEFAULT_CUSTOMIZATION.skinColor),
    hairStyle: pick(c.hairStyle, ['bald', 'spiky', 'afro', 'mohawk', 'ponytail', 'curly'] as const, DEFAULT_CUSTOMIZATION.hairStyle),
    hairColor: hex(c.hairColor, DEFAULT_CUSTOMIZATION.hairColor),
    hatStyle: pick(c.hatStyle, ['none', 'cap', 'bucket', 'chef', 'crown', 'wizard', 'viking'] as const, DEFAULT_CUSTOMIZATION.hatStyle),
    hatColor: hex(c.hatColor, DEFAULT_CUSTOMIZATION.hatColor),
    glassesStyle: pick(c.glassesStyle, ['none', 'shades', 'nerd', 'cyclops', 'star'] as const, DEFAULT_CUSTOMIZATION.glassesStyle),
    shirtColor: hex(c.shirtColor, DEFAULT_CUSTOMIZATION.shirtColor),
    shirtPattern: pick(c.shirtPattern, ['solid', 'stripes', 'star', 'checkers'] as const, DEFAULT_CUSTOMIZATION.shirtPattern),
    pantsColor: hex(c.pantsColor, DEFAULT_CUSTOMIZATION.pantsColor),
    shoesColor: hex(c.shoesColor, DEFAULT_CUSTOMIZATION.shoesColor),
    faceStyle: pick(c.faceStyle, ['happy', 'goofy', 'angry', 'derp', 'shocked', 'cool'] as const, DEFAULT_CUSTOMIZATION.faceStyle),
    accessoryStyle: pick(c.accessoryStyle, ['none', 'backpack', 'bowtie', 'cape', 'duck', 'halo'] as const, DEFAULT_CUSTOMIZATION.accessoryStyle),
  };
}

export class GameRoom {
  public readonly code: string;
  public map: MapId;
  public mode: GameModeId;
  public phase: RoomPhase = 'lobby';
  public isPractice = false;
  public hostId = '';
  public players = new Map<string, ServerPlayer>(); // keyed by sessionId

  private callbacks: RoomCallbacks;
  private world: RAPIER.World | null = null;
  private platforms: RuntimePlatform[] = [];
  private obstacles: RuntimeObstacle[] = [];
  private pickups: RuntimePickup[] = [];
  private hazards: RuntimeHazard[] = [];
  private disasterProps: DisasterProp[] = [];
  private activeDisaster: ActiveDisasterState | null = null;

  private simTimer: ReturnType<typeof setInterval> | null = null;
  private simTime = 0;
  private tickCount = 0;
  private countdown = 0;
  private lastCountdownInt = 4;
  private matchTime = 0;
  private matchDuration = 120;
  private nextDisasterAt = 30;
  private teamScore = 0;
  private teamGoal = 12;
  private shakeIntensity = 0;
  private results: MatchResultsPayload | null = null;
  private idCounter = 1;
  private lastDisasterIdx = -1;
  private destroyed = false;

  constructor(code: string, map: MapId, mode: GameModeId, callbacks: RoomCallbacks) {
    this.code = code;
    this.map = map;
    this.mode = mode;
    this.callbacks = callbacks;
  }

  public get playerCount(): number {
    return this.players.size;
  }

  public hasOpenSlot(): boolean {
    return this.phase === 'lobby' && this.players.size < MAX_PLAYERS_PER_ROOM;
  }

  private defaultInput(): PlayerInputState {
    return {
      seq: 0,
      moveX: 0,
      moveZ: 0,
      yaw: 0,
      jump: false,
      run: false,
      grab: false,
      action: false,
      emote: null,
    };
  }

  public addOrReconnectPlayer(
    socketId: string,
    sessionId: string,
    name: string,
    customization: CharacterCustomization,
  ): { ok: boolean; error?: string; reconnected?: boolean } {
    const existing = this.players.get(sessionId);
    if (existing) {
      if (existing.disconnectTimer) {
        clearTimeout(existing.disconnectTimer);
        existing.disconnectTimer = null;
      }
      const oldId = existing.id;
      existing.id = socketId;
      existing.connected = true;
      existing.name = sanitizeName(name);
      existing.customization = sanitizeCustomization(customization);
      if (this.hostId === oldId) {
        this.hostId = socketId;
      }
      if (existing.status === 'disconnected') {
        existing.status = this.phase === 'playing' ? 'alive' : existing.status;
      }
      this.broadcastState();
      return { ok: true, reconnected: true };
    }

    if (this.players.size >= MAX_PLAYERS_PER_ROOM) {
      return { ok: false, error: 'Room is full (max 4 players).' };
    }
    if (this.phase !== 'lobby') {
      return { ok: false, error: 'Match already in progress. Wait for the next round.' };
    }

    const player: ServerPlayer = {
      id: socketId,
      sessionId,
      name: sanitizeName(name),
      customization: sanitizeCustomization(customization),
      ready: false,
      connected: true,
      disconnectTimer: null,
      wins: 0,
      input: this.defaultInput(),
      lastJumpPressed: false,
      lastActionPressed: false,
      lastGrabPressed: false,
      jumpBuffer: 0,
      coyoteTime: 0,
      x: 0,
      y: 2,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      rotY: 0,
      grounded: false,
      standingPlatformId: null,
      onSlippery: false,
      ragdollTimer: 0,
      getupTimer: 0,
      ragdollPitch: 0,
      ragdollRoll: 0,
      ragdollSpinSpeed: 0,
      hitFlash: 0,
      emoteTimer: 0,
      lastEmote: null,
      anim: 'idle',
      status: 'alive',
      score: 0,
      finishTime: null,
      checkpointIdx: 0,
      item: null,
      itemTimer: 0,
      itemActionCooldown: 0,
      grabbingId: null,
      trapCooldown: 0,
      betrayals: 0,
      knockouts: 0,
      lastHitById: null,
      lastHitTime: 0,
      survivalTime: 0,
      body: null,
      collider: null,
    };

    this.players.set(sessionId, player);
    if (!this.hostId) {
      this.hostId = socketId;
      player.ready = true;
    }
    this.broadcastState();
    return { ok: true, reconnected: false };
  }

  public getPlayerBySocketId(socketId: string): ServerPlayer | undefined {
    for (const p of this.players.values()) {
      if (p.id === socketId) return p;
    }
    return undefined;
  }

  public handleDisconnect(socketId: string): void {
    const player = this.getPlayerBySocketId(socketId);
    if (!player) return;
    player.connected = false;
    player.input = this.defaultInput();

    if (this.phase === 'lobby') {
      // Short grace period (12s) in lobby so refreshes keep slot
      player.disconnectTimer = setTimeout(() => {
        this.removePlayer(player.sessionId);
      }, 12000);
    } else {
      // Longer reconnect grace (25s) during active match
      player.disconnectTimer = setTimeout(() => {
        if (this.players.has(player.sessionId)) {
          const p = this.players.get(player.sessionId)!;
          if (!p.connected) {
            p.status = 'eliminated';
            if (this.players.size <= 1) {
              this.removePlayer(player.sessionId);
            } else {
              this.broadcastState();
            }
          }
        }
      }, 25000);
    }

    this.reassignHostIfNeeded();
    this.broadcastState();
  }

  public leaveRoom(socketId: string): void {
    const player = this.getPlayerBySocketId(socketId);
    if (!player) return;
    this.removePlayer(player.sessionId);
  }

  private removePlayer(sessionId: string): void {
    const player = this.players.get(sessionId);
    if (!player) return;
    if (player.disconnectTimer) {
      clearTimeout(player.disconnectTimer);
      player.disconnectTimer = null;
    }
    if (this.world && player.body) {
      try {
        this.world.removeRigidBody(player.body);
      } catch {
        // ignore if already freed
      }
    }
    this.players.delete(sessionId);
    if (this.players.size === 0) {
      this.destroy();
      this.callbacks.onEmpty(this.code);
      return;
    }
    this.reassignHostIfNeeded();
    this.broadcastState();
  }

  private reassignHostIfNeeded(): void {
    const connected = Array.from(this.players.values()).filter((p) => p.connected);
    if (connected.length === 0) return;
    const hostStillHere = connected.find((p) => p.id === this.hostId);
    if (!hostStillHere) {
      this.hostId = connected[0].id;
    }
  }

  public setReady(socketId: string, ready: boolean): void {
    if (this.phase !== 'lobby') return;
    const p = this.getPlayerBySocketId(socketId);
    if (!p) return;
    p.ready = Boolean(ready);
    this.broadcastState();
  }

  public updateCustomization(socketId: string, customization: CharacterCustomization, name?: string): void {
    const p = this.getPlayerBySocketId(socketId);
    if (!p) return;
    p.customization = sanitizeCustomization(customization);
    if (name !== undefined) {
      p.name = sanitizeName(name);
    }
    this.broadcastState();
  }

  public setConfig(socketId: string, map?: MapId, mode?: GameModeId): void {
    if (socketId !== this.hostId || this.phase !== 'lobby') return;
    if (map && MAPS[map]) this.map = map;
    if (mode && GAME_MODES.some((m) => m.id === mode)) this.mode = mode;
    this.broadcastState();
  }

  public startMatch(socketId: string, allowPractice: boolean): { ok: boolean; error?: string } {
    if (socketId !== this.hostId) {
      return { ok: false, error: 'Only the room host can start the match.' };
    }
    if (this.phase !== 'lobby' && this.phase !== 'results') {
      return { ok: false, error: 'Match already running.' };
    }
    const connectedPlayers = Array.from(this.players.values()).filter((p) => p.connected);
    if (!allowPractice && connectedPlayers.length < MIN_ONLINE_PLAYERS) {
      return {
        ok: false,
        error: `Need at least ${MIN_ONLINE_PLAYERS} real players (or click Practice Solo to test the arena alone).`,
      };
    }

    this.isPractice = allowPractice && connectedPlayers.length === 1;
    this.results = null;
    this.setupWorld();

    const modeMeta = GAME_MODES.find((m) => m.id === this.mode)!;
    this.matchDuration = modeMeta.duration;
    this.matchTime = 0;
    this.countdown = 3.2;
    this.lastCountdownInt = 4;
    this.phase = 'countdown';
    this.activeDisaster = null;
    this.disasterProps = [];
    this.hazards = [];
    this.shakeIntensity = 0;
    this.nextDisasterAt = 24 + Math.random() * 14; // first disaster quickly feels exciting
    this.teamScore = 0;
    this.teamGoal = Math.max(8, connectedPlayers.length * 4 + 4);
    this.simTime = 0;
    this.tickCount = 0;

    if (this.simTimer) clearInterval(this.simTimer);
    this.simTimer = setInterval(() => this.step(1 / 30), 1000 / 30);

    this.broadcastState();
    this.callbacks.onSnapshot(this.code, this.buildSnapshot());
    return { ok: true };
  }

  public returnToLobby(socketId: string): void {
    if (socketId !== this.hostId && this.phase !== 'results') return;
    this.stopLoop();
    this.phase = 'lobby';
    this.results = null;
    this.activeDisaster = null;
    this.disasterProps = [];
    this.hazards = [];
    for (const p of this.players.values()) {
      p.ready = p.id === this.hostId;
      p.status = 'alive';
      p.item = null;
      p.itemTimer = 0;
      p.score = 0;
      p.finishTime = null;
    }
    this.broadcastState();
  }

  public handleInput(socketId: string, raw: Partial<PlayerInputState>): void {
    const p = this.getPlayerBySocketId(socketId);
    if (!p) return;
    const mx = typeof raw.moveX === 'number' && Number.isFinite(raw.moveX) ? clamp(raw.moveX, -1, 1) : 0;
    const mz = typeof raw.moveZ === 'number' && Number.isFinite(raw.moveZ) ? clamp(raw.moveZ, -1, 1) : 0;
    const yaw = typeof raw.yaw === 'number' && Number.isFinite(raw.yaw) ? raw.yaw : 0;
    const len = Math.hypot(mx, mz);
    const nx = len > 1 ? mx / len : mx;
    const nz = len > 1 ? mz / len : mz;
    const allowedEmotes: EmoteId[] = ['wave', 'spin', 'dance', 'laugh'];
    const emote =
      raw.emote && allowedEmotes.includes(raw.emote) ? raw.emote : null;

    p.input = {
      seq: typeof raw.seq === 'number' ? raw.seq : p.input.seq,
      moveX: nx,
      moveZ: nz,
      yaw,
      jump: Boolean(raw.jump),
      run: Boolean(raw.run),
      grab: Boolean(raw.grab),
      action: Boolean(raw.action),
      emote,
    };

    if (emote && p.emoteTimer <= 0 && this.phase === 'playing' && p.status === 'alive') {
      p.emoteTimer = 1.6;
      p.lastEmote = emote;
      this.callbacks.onEvent(this.code, {
        type: 'emote',
        playerId: p.id,
        emote,
        x: p.x,
        y: p.y + 1.5,
        z: p.z,
      });
    }
  }

  public triggerBetrayalTrap(socketId: string): void {
    if (this.phase !== 'playing' || this.mode !== 'friend-betrayal') return;
    const p = this.getPlayerBySocketId(socketId);
    if (!p || p.status !== 'alive' || p.trapCooldown > 0) return;

    // Pick a rival (or drop trap near player if solo testing)
    const rivals = Array.from(this.players.values()).filter(
      (r) => r.id !== p.id && r.status === 'alive',
    );
    const target = rivals.length > 0 ? rivals[Math.floor(Math.random() * rivals.length)] : p;
    p.trapCooldown = 12;

    this.hazards.push({
      id: `trap_${this.idCounter++}`,
      kind: 'trap-zone',
      x: target.x,
      y: target.y - 0.1,
      z: target.z,
      vx: 0,
      vy: 0,
      vz: 0,
      rotY: 0,
      ownerId: p.id,
      timer: 1.8, // telegraphed warning then explosion!
      attachedToId: null,
      radius: 4.5,
    });

    this.callbacks.onEvent(this.code, {
      type: 'trap-activate',
      playerId: p.id,
      x: target.x,
      y: target.y,
      z: target.z,
      message: 'A secret trap was triggered!',
    });
  }

  private freeWorld(): void {
    if (this.world) {
      try {
        this.world.free();
      } catch {
        // ignore
      }
      this.world = null;
    }
    this.platforms = [];
    for (const p of this.players.values()) {
      p.body = null;
      p.collider = null;
    }
  }

  private setupWorld(): void {
    this.freeWorld();
    const mapDef = MAPS[this.map];
    const gravity = { x: 0, y: -28, z: 0 };
    const world = new RAPIER.World(gravity);
    this.world = world;

    const platDefs = getMapPlatformsForMode(this.map, this.mode);
    for (const def of platDefs) {
      const rbDesc =
        def.kind === 'moving' || def.kind === 'rotate'
          ? RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(def.x, def.y, def.z)
          : RAPIER.RigidBodyDesc.fixed().setTranslation(def.x, def.y, def.z);
      const body = world.createRigidBody(rbDesc);

      const colDesc =
        def.shape === 'cylinder'
          ? RAPIER.ColliderDesc.cylinder(def.sy / 2, def.sx / 2)
          : RAPIER.ColliderDesc.cuboid(def.sx / 2, def.sy / 2, def.sz / 2);
      colDesc.setFriction(def.kind === 'slippery' ? 0.08 : 0.75);
      colDesc.setRestitution(def.kind === 'bounce' ? 0.8 : 0.05);
      world.createCollider(colDesc, body);

      this.platforms.push({
        def,
        x: def.x,
        y: def.y,
        z: def.z,
        prevX: def.x,
        prevY: def.y,
        prevZ: def.z,
        rotY: 0,
        prevRotY: 0,
        active: true,
        crumbleState: 'solid',
        crumbleTimer: 0,
        body,
      });
    }

    // Obstacles
    this.obstacles = mapDef.obstacles.map((def) => ({
      def,
      x: def.x,
      y: def.y,
      z: def.z,
      rotX: 0,
      rotY: 0,
      rotZ: 0,
      active: this.mode !== 'dont-fall' || def.kind === 'fan',
      warning: 0,
      dropY: def.y,
    }));

    // Item spawns
    this.pickups = mapDef.itemSpawns.map((pt, i) => ({
      id: `item_${i}`,
      item: ALL_ITEMS[Math.floor(Math.random() * ALL_ITEMS.length)],
      x: pt.x,
      y: this.mode === 'dont-fall' ? 3.5 : pt.y,
      z: pt.z,
      available: true,
      respawnTimer: 0,
    }));

    // Team Chaos / Betrayal golden orbs
    this.hazards = [];
    if (this.mode === 'team-chaos' || this.mode === 'friend-betrayal') {
      for (let i = 0; i < 6; i++) {
        this.spawnGoldenOrb();
      }
    }

    // Players
    const playersList = Array.from(this.players.values());
    playersList.forEach((p, idx) => {
      const sp =
        this.mode === 'dont-fall'
          ? {
              x: (idx % 2 === 0 ? -1 : 1) * 2.5,
              y: 4.5,
              z: (idx < 2 ? 1 : -1) * 2.5,
            }
          : mapDef.spawnPoints[idx % mapDef.spawnPoints.length];
      p.x = sp.x;
      p.y = sp.y;
      p.z = sp.z;
      p.vx = 0;
      p.vy = 0;
      p.vz = 0;
      p.rotY = Math.PI; // face -Z down the course
      p.grounded = false;
      p.standingPlatformId = null;
      p.onSlippery = false;
      p.ragdollTimer = 0;
      p.getupTimer = 0;
      p.ragdollPitch = 0;
      p.ragdollRoll = 0;
      p.hitFlash = 0;
      p.emoteTimer = 0;
      p.lastEmote = null;
      p.anim = 'idle';
      p.status = p.connected ? 'alive' : 'eliminated';
      p.score = 0;
      p.finishTime = null;
      p.checkpointIdx = 0;
      p.item = null;
      p.itemTimer = 0;
      p.itemActionCooldown = 0;
      p.grabbingId = null;
      p.trapCooldown = 4;
      p.betrayals = 0;
      p.knockouts = 0;
      p.lastHitById = null;
      p.lastHitTime = 0;
      p.survivalTime = 0;
      p.jumpBuffer = 0;
      p.coyoteTime = 0;

      const bodyDesc = RAPIER.RigidBodyDesc.dynamic()
        .setTranslation(p.x, p.y, p.z)
        .lockRotations()
        .setLinearDamping(0.4)
        .setCcdEnabled(true);
      const body = world.createRigidBody(bodyDesc);
      const colliderDesc = RAPIER.ColliderDesc.capsule(0.42, 0.42)
        .setFriction(0.0)
        .setRestitution(0.05)
        .setDensity(1.5);
      const collider = world.createCollider(colliderDesc, body);
      p.body = body;
      p.collider = collider;
    });
  }

  private spawnGoldenOrb(): void {
    const mapDef = MAPS[this.map];
    const spawns = mapDef.orbSpawns;
    const base = spawns[Math.floor(Math.random() * spawns.length)];
    const ox = base.x + (Math.random() - 0.5) * 3;
    const oz = base.z + (Math.random() - 0.5) * 3;
    const oy = this.mode === 'dont-fall' ? 3.8 : base.y;
    this.hazards.push({
      id: `orb_${this.idCounter++}`,
      kind: 'orb',
      x: ox,
      y: oy,
      z: oz,
      vx: 0,
      vy: 0,
      vz: 0,
      rotY: Math.random() * Math.PI * 2,
      ownerId: '',
      timer: 999,
      attachedToId: null,
      radius: 1.0,
    });
  }

  private stopLoop(): void {
    if (this.simTimer) {
      clearInterval(this.simTimer);
      this.simTimer = null;
    }
    this.freeWorld();
  }

  public destroy(): void {
    this.destroyed = true;
    this.stopLoop();
    for (const p of this.players.values()) {
      if (p.disconnectTimer) clearTimeout(p.disconnectTimer);
    }
  }

  private step(dt: number): void {
    if (this.destroyed || !this.world) return;
    this.simTime += dt;
    this.tickCount++;
    this.shakeIntensity = Math.max(0, this.shakeIntensity - dt * 1.4);

    if (this.phase === 'countdown') {
      this.countdown -= dt;
      const cInt = Math.ceil(this.countdown);
      if (cInt < this.lastCountdownInt && cInt >= 1) {
        this.lastCountdownInt = cInt;
        this.callbacks.onEvent(this.code, { type: 'countdown-tick', value: cInt });
      }
      this.updatePlatforms(dt);
      this.updateObstacles(dt);
      this.world.step();
      if (this.countdown <= 0) {
        this.phase = 'playing';
        this.countdown = 0;
        this.callbacks.onEvent(this.code, { type: 'match-start' });
        this.broadcastState();
      }
      if (this.tickCount % 2 === 0) {
        this.callbacks.onSnapshot(this.code, this.buildSnapshot());
      }
      return;
    }

    if (this.phase !== 'playing') return;

    this.matchTime += dt;

    // 1. Update disasters
    this.updateDisasters(dt);

    // Determine global gravity & wind & floor friction modifiers
    const lowGrav = this.activeDisaster?.phase === 'active' && this.activeDisaster.id === 'low-gravity';
    const slipperyDisaster = this.activeDisaster?.phase === 'active' && this.activeDisaster.id === 'slippery';
    const quakeDisaster = this.activeDisaster?.phase === 'active' && this.activeDisaster.id === 'quake';
    const fanDisaster = this.activeDisaster?.phase === 'active' && this.activeDisaster.id === 'giant-fan';

    if (quakeDisaster) {
      this.shakeIntensity = Math.max(this.shakeIntensity, 0.45);
    }

    const baseGravity = lowGrav ? -10.5 : -28.0;
    this.world.gravity = { x: 0, y: baseGravity, z: 0 };

    // 2. Update platforms (moving, rotating, crumbling)
    this.updatePlatforms(dt);

    // 3. Update map obstacles
    this.updateObstacles(dt);

    // 4. Update disaster props (meteors, rolling boulder, giant hammer)
    this.updateDisasterProps(dt);

    // 5. Update players before Rapier step
    const windX = fanDisaster && this.activeDisaster ? this.activeDisaster.dirX * 13.5 : 0;
    const windZ = fanDisaster && this.activeDisaster ? this.activeDisaster.dirZ * 13.5 : 0;
    this.updatePlayersPreStep(dt, windX, windZ, slipperyDisaster, lowGrav, quakeDisaster);

    // 6. Step Rapier world!
    this.world.step();

    // 7. Sync Rapier body results back to players + check obstacles + boundaries
    this.updatePlayersPostStep(dt);

    // 8. Update pickups & hazards
    this.updatePickups(dt);
    this.updateHazards(dt);

    // 9. Check win conditions
    this.checkMatchEnd();

    // Send 15–20Hz compact snapshots (every 2 ticks @ 30Hz -> 15Hz smooth interpolated)
    if (this.tickCount % 2 === 0 || this.phase !== 'playing') {
      this.callbacks.onSnapshot(this.code, this.buildSnapshot());
    }
  }

  private updatePlatforms(dt: number): void {
    for (const plat of this.platforms) {
      plat.prevX = plat.x;
      plat.prevY = plat.y;
      plat.prevZ = plat.z;
      plat.prevRotY = plat.rotY;

      const d = plat.def;
      if (d.kind === 'moving' && d.moveAxis && d.moveAmp && d.moveSpeed) {
        const offset = Math.sin(this.simTime * d.moveSpeed + (d.movePhase ?? 0)) * d.moveAmp;
        plat.x = d.x + (d.moveAxis === 'x' ? offset : 0);
        plat.y = d.y + (d.moveAxis === 'y' ? offset : 0);
        plat.z = d.z + (d.moveAxis === 'z' ? offset : 0);
        plat.body?.setNextKinematicTranslation({ x: plat.x, y: plat.y, z: plat.z });
      } else if (d.kind === 'rotate' && d.rotSpeed) {
        plat.rotY += d.rotSpeed * dt;
        const half = plat.rotY * 0.5;
        plat.body?.setNextKinematicRotation({ x: 0, y: Math.sin(half), z: 0, w: Math.cos(half) });
      }

      if (plat.crumbleState === 'shaking') {
        plat.crumbleTimer -= dt;
        if (plat.crumbleTimer <= 0) {
          plat.crumbleState = 'gone';
          plat.active = false;
          plat.crumbleTimer = this.mode === 'dont-fall' ? 16 : 6.5;
          plat.body?.setTranslation({ x: plat.x, y: plat.y - 120, z: plat.z }, true);
        }
      } else if (plat.crumbleState === 'gone') {
        plat.crumbleTimer -= dt;
        if (plat.crumbleTimer <= 0 && this.mode !== 'dont-fall') {
          plat.crumbleState = 'solid';
          plat.active = true;
          plat.body?.setTranslation({ x: plat.x, y: plat.y, z: plat.z }, true);
        }
      }
    }
  }

  private updateObstacles(dt: number): void {
    const t = this.simTime;
    for (const obs of this.obstacles) {
      if (!obs.active) continue;
      const d = obs.def;
      if (d.kind === 'hammer' || d.kind === 'crane') {
        obs.rotY = t * d.speed + d.phase;
      } else if (d.kind === 'gear') {
        obs.rotY = t * d.speed + d.phase;
      } else if (d.kind === 'cart' || d.kind === 'coconut') {
        const s = Math.sin(t * d.speed + d.phase);
        const amp = d.amp ?? 8;
        obs.x = d.x + (d.dirX ?? 1) * s * amp;
        obs.z = d.z + (d.dirZ ?? 0) * s * amp;
        obs.rotY = Math.atan2((d.dirX ?? 1) * Math.cos(t * d.speed + d.phase), (d.dirZ ?? 0) * Math.cos(t * d.speed + d.phase));
      } else if (d.kind === 'shelf') {
        const amp = d.amp ?? 5;
        obs.x = d.x + Math.sin(t * d.speed + d.phase) * amp;
      } else if (d.kind === 'door') {
        const openAmt = (Math.sin(t * d.speed + d.phase) * 0.5 + 0.5) * (d.amp ?? 2.6);
        obs.x = d.x - (d.dirX ?? 1) * openAmt;
      } else if (d.kind === 'press') {
        const wave = Math.sin(t * d.speed + d.phase);
        const down = wave < -0.55;
        obs.warning = wave < -0.1 && !down ? (-0.1 - wave) / 0.45 : 0;
        const targetY = down ? 1.55 : d.y;
        obs.y += (targetY - obs.y) * Math.min(1, dt * 12);
      } else if (d.kind === 'product') {
        const cycle = (t * d.speed + d.phase) % 3.4;
        if (cycle < 1.1) {
          obs.y = 8.5;
          obs.warning = cycle / 1.1;
        } else if (cycle < 1.65) {
          const p = (cycle - 1.1) / 0.55;
          obs.y = 8.5 - p * p * 7.2;
          obs.warning = 1;
        } else if (cycle < 2.6) {
          obs.y = 1.3;
          obs.warning = 0;
        } else {
          obs.y = 8.5;
          obs.warning = 0;
        }
      } else if (d.kind === 'inflatable') {
        obs.rotY = Math.sin(t * d.speed + d.phase) * 0.4;
        obs.y = d.y + Math.abs(Math.sin(t * d.speed * 1.3 + d.phase)) * 0.35;
      }
    }
  }

  private updateDisasters(dt: number): void {
    if (this.activeDisaster) {
      this.activeDisaster.timeLeft -= dt;
      if (this.activeDisaster.phase === 'warning' && this.activeDisaster.timeLeft <= 0) {
        this.activeDisaster.phase = 'active';
        this.activeDisaster.timeLeft = this.activeDisaster.duration;
        this.onDisasterActivate(this.activeDisaster);
        this.callbacks.onEvent(this.code, {
          type: 'disaster-start',
          disaster: this.activeDisaster.id,
          message: DISASTER_INFO[this.activeDisaster.id].name,
        });
      } else if (this.activeDisaster.phase === 'active') {
        this.tickActiveDisaster(this.activeDisaster, dt);
        if (this.activeDisaster.timeLeft <= 0) {
          this.activeDisaster = null;
          this.nextDisasterAt = this.matchTime + 22 + Math.random() * 14;
        }
      }
      return;
    }

    if (this.matchTime >= this.nextDisasterAt && this.matchDuration - this.matchTime > 12) {
      let idx = Math.floor(Math.random() * ALL_DISASTERS.length);
      if (idx === this.lastDisasterIdx) idx = (idx + 1) % ALL_DISASTERS.length;
      this.lastDisasterIdx = idx;
      const id = ALL_DISASTERS[idx];
      const info = DISASTER_INFO[id];
      const ang = Math.random() * Math.PI * 2;
      this.activeDisaster = {
        id,
        phase: 'warning',
        timeLeft: 3.0,
        duration: info.duration,
        dirX: Math.cos(ang),
        dirZ: Math.sin(ang),
        targetX: (Math.random() - 0.5) * 14,
        targetZ: (Math.random() - 0.5) * 14 - 4,
      };
      this.callbacks.onEvent(this.code, {
        type: 'disaster-warning',
        disaster: id,
        message: info.warning,
      });
    }
  }

  private onDisasterActivate(d: ActiveDisasterState): void {
    if (d.id === 'giant-ball') {
      const side = Math.random() < 0.5 ? -1 : 1;
      this.disasterProps.push({
        id: `boulder_${this.idCounter++}`,
        kind: 'boulder',
        x: side * 24,
        y: 3.8,
        z: -4 + (Math.random() - 0.5) * 12,
        vx: -side * 12,
        vy: 0,
        vz: 0,
        rotX: 0,
        rotY: 0,
        rotZ: 0,
        sx: 5.5,
        sy: 5.5,
        sz: 5.5,
        warning: 0,
        timer: 6,
        hitDone: false,
      });
    } else if (d.id === 'disappearing-floor') {
      const candidates = this.platforms.filter(
        (p) => p.active && p.crumbleState === 'solid' && p.def.kind !== 'finish',
      );
      const count = Math.min(candidates.length, 3);
      for (let i = 0; i < count; i++) {
        const pick = candidates.splice(Math.floor(Math.random() * candidates.length), 1)[0];
        if (pick) {
          pick.crumbleState = 'shaking';
          pick.crumbleTimer = 1.6;
        }
      }
    }
  }

  private tickActiveDisaster(d: ActiveDisasterState, _dt: number): void {
    if (d.id === 'meteor' && Math.random() < 0.055) {
      const alive = Array.from(this.players.values()).filter((p) => p.status === 'alive');
      const target = alive.length > 0 ? alive[Math.floor(Math.random() * alive.length)] : null;
      const tx = (target ? target.x : 0) + (Math.random() - 0.5) * 9;
      const tz = (target ? target.z : 0) + (Math.random() - 0.5) * 9;
      this.disasterProps.push({
        id: `meteor_${this.idCounter++}`,
        kind: 'meteor',
        x: tx + 4,
        y: 24,
        z: tz + 2,
        vx: -4,
        vy: -24,
        vz: -2,
        rotX: 0,
        rotY: 0,
        rotZ: 0,
        sx: 3.4,
        sy: 3.4,
        sz: 3.4,
        warning: 1,
        timer: 1.5,
        hitDone: false,
      });
    } else if (d.id === 'explosions' && Math.random() < 0.045) {
      const alive = Array.from(this.players.values()).filter((p) => p.status === 'alive');
      const target = alive.length > 0 ? alive[Math.floor(Math.random() * alive.length)] : null;
      const tx = (target ? target.x : 0) + (Math.random() - 0.5) * 10;
      const tz = (target ? target.z : 0) + (Math.random() - 0.5) * 10;
      this.hazards.push({
        id: `dex_${this.idCounter++}`,
        kind: 'trap-zone',
        x: tx,
        y: 0.7,
        z: tz,
        vx: 0,
        vy: 0,
        vz: 0,
        rotY: 0,
        ownerId: '',
        timer: 1.25,
        attachedToId: null,
        radius: 4.5,
      });
    } else if (d.id === 'giant-hammer' && this.disasterProps.filter((p) => p.kind === 'giant-hammer').length === 0) {
      const alive = Array.from(this.players.values()).filter((p) => p.status === 'alive');
      const target = alive.length > 0 ? alive[Math.floor(Math.random() * alive.length)] : null;
      this.disasterProps.push({
        id: `gh_${this.idCounter++}`,
        kind: 'giant-hammer',
        x: target ? target.x : 0,
        y: 12,
        z: target ? target.z : 0,
        vx: 0,
        vy: 0,
        vz: 0,
        rotX: 0,
        rotY: Math.random() * Math.PI * 2,
        rotZ: -1.35,
        sx: 5.5,
        sy: 5.5,
        sz: 9,
        warning: 1,
        timer: 2.2,
        hitDone: false,
      });
    }
  }

  private updateDisasterProps(dt: number): void {
    for (let i = this.disasterProps.length - 1; i >= 0; i--) {
      const prop = this.disasterProps[i];
      prop.timer -= dt;
      if (prop.kind === 'boulder') {
        prop.x += prop.vx * dt;
        prop.z += prop.vz * dt;
        prop.rotZ -= prop.vx * dt * 0.35;
        for (const p of this.players.values()) {
          if (p.status !== 'alive') continue;
          const dist = Math.hypot(p.x - prop.x, p.z - prop.z);
          if (dist < 3.4 && Math.abs(p.y - prop.y) < 3.5) {
            const dx = (p.x - prop.x) / Math.max(0.1, dist);
            const dz = (p.z - prop.z) / Math.max(0.1, dist);
            this.applyKnockback(p, prop.vx * 1.15 + dx * 10, 12, dz * 12, null, 1.35);
          }
        }
      } else if (prop.kind === 'meteor') {
        prop.x += prop.vx * dt;
        prop.y += prop.vy * dt;
        prop.z += prop.vz * dt;
        prop.rotX += dt * 4;
        prop.rotY += dt * 3;
        if (prop.y <= 1.2 && !prop.hitDone) {
          prop.hitDone = true;
          this.triggerExplosion(prop.x, 1.2, prop.z, 6.2, 18, null);
          prop.timer = 0;
        }
      } else if (prop.kind === 'giant-hammer') {
        if (prop.timer > 1.0) {
          prop.y += (8.5 - prop.y) * Math.min(1, dt * 4);
          prop.rotZ = -1.3;
          prop.warning = 1;
        } else if (prop.timer > 0.55) {
          prop.rotZ += dt * 7.5;
          prop.y += (2.2 - prop.y) * Math.min(1, dt * 12);
          if (!prop.hitDone) {
            prop.hitDone = true;
            this.triggerExplosion(prop.x, 1.4, prop.z, 7.0, 20, null);
          }
        }
      }
      if (prop.timer <= 0) {
        this.disasterProps.splice(i, 1);
      }
    }
  }

  private updatePlayersPreStep(
    dt: number,
    windX: number,
    windZ: number,
    slipperyDisaster: boolean,
    lowGrav: boolean,
    quakeDisaster: boolean,
  ): void {
    const mapDef = MAPS[this.map];

    for (const p of this.players.values()) {
      if (!p.body || p.status !== 'alive') continue;

      const tr = p.body.translation();
      p.x = tr.x;
      p.y = tr.y;
      p.z = tr.z;
      const lv = p.body.linvel();
      p.vx = lv.x;
      p.vy = lv.y;
      p.vz = lv.z;

      p.hitFlash = Math.max(0, p.hitFlash - dt * 4);
      p.itemActionCooldown = Math.max(0, p.itemActionCooldown - dt);
      p.trapCooldown = Math.max(0, p.trapCooldown - dt);
      if (p.emoteTimer > 0) p.emoteTimer = Math.max(0, p.emoteTimer - dt);
      if (p.itemTimer > 0) {
        p.itemTimer = Math.max(0, p.itemTimer - dt);
        if (p.itemTimer <= 0 && (p.item === 'spring-boots' || p.item === 'rocket' || p.item === 'balloon')) {
          p.item = null;
        }
      }

      // Ground check against active platforms
      const groundInfo = this.findGroundUnder(p.x, p.y, p.z);
      const wasGrounded = p.grounded;
      p.grounded = groundInfo !== null;
      p.standingPlatformId = groundInfo ? groundInfo.def.id : null;
      p.onSlippery = slipperyDisaster || (groundInfo ? groundInfo.def.kind === 'slippery' : mapDef.defaultSlippery);

      if (p.grounded) {
        p.coyoteTime = 0.13;
      } else {
        p.coyoteTime = Math.max(0, p.coyoteTime - dt);
      }

      // Carry player with moving / rotating / conveyor platforms
      if (groundInfo) {
        const plat = groundInfo;
        const dxPlat = plat.x - plat.prevX;
        const dzPlat = plat.z - plat.prevZ;
        if (Math.abs(dxPlat) > 0.0001 || Math.abs(dzPlat) > 0.0001) {
          p.x += dxPlat;
          p.z += dzPlat;
          p.body.setTranslation({ x: p.x, y: p.y, z: p.z }, true);
        }
        const dRot = plat.rotY - plat.prevRotY;
        if (Math.abs(dRot) > 0.00001) {
          const rx = p.x - plat.x;
          const rz = p.z - plat.z;
          const c = Math.cos(dRot);
          const s = Math.sin(dRot);
          p.x = plat.x + rx * c - rz * s;
          p.z = plat.z + rx * s + rz * c;
          p.rotY += dRot;
          p.body.setTranslation({ x: p.x, y: p.y, z: p.z }, true);
        }
        if (plat.def.kind === 'conveyor') {
          p.vx += (plat.def.conveyorVx ?? 0) * dt * 6;
          p.vz += (plat.def.conveyorVz ?? 0) * dt * 6;
        }
        if (plat.def.kind === 'bounce' && p.vy <= 2.5) {
          p.vy = plat.def.bouncePower ?? 17;
          p.grounded = false;
          this.callbacks.onEvent(this.code, { type: 'bounce', x: p.x, y: p.y, z: p.z, playerId: p.id });
        }
        if (plat.def.kind === 'disappear' && plat.crumbleState === 'solid') {
          plat.crumbleState = 'shaking';
          plat.crumbleTimer = this.mode === 'dont-fall' ? 0.95 : 1.35;
        }
      }

      // Edge triggers
      const jumpJust = p.input.jump && !p.lastJumpPressed;
      p.lastJumpPressed = p.input.jump;
      if (jumpJust) p.jumpBuffer = 0.14;
      else p.jumpBuffer = Math.max(0, p.jumpBuffer - dt);

      const actionJust = p.input.action && !p.lastActionPressed;
      p.lastActionPressed = p.input.action;

      const grabJust = p.input.grab && !p.lastGrabPressed;
      p.lastGrabPressed = p.input.grab;

      // Ragdoll & getting-up state
      if (p.ragdollTimer > 0) {
        p.ragdollTimer -= dt;
        p.ragdollPitch += p.ragdollSpinSpeed * dt;
        p.ragdollRoll += p.ragdollSpinSpeed * 0.7 * dt;
        p.anim = 'ragdoll';
        p.vx *= 1 - (p.onSlippery ? 0.35 : 1.5) * dt;
        p.vz *= 1 - (p.onSlippery ? 0.35 : 1.5) * dt;
        p.vx += windX * dt;
        p.vz += windZ * dt;
        if (p.ragdollTimer <= 0) {
          p.getupTimer = 0.55;
        }
        p.body.setLinvel({ x: p.vx, y: p.vy, z: p.vz }, true);
        continue;
      }

      if (p.getupTimer > 0) {
        p.getupTimer -= dt;
        p.ragdollPitch *= 0.8;
        p.ragdollRoll *= 0.8;
        p.anim = 'getup';
        p.vx *= 0.85;
        p.vz *= 0.85;
        p.body.setLinvel({ x: p.vx, y: p.vy, z: p.vz }, true);
        continue;
      }

      p.ragdollPitch *= 0.75;
      p.ragdollRoll *= 0.75;

      // Compute camera-relative world movement direction
      const cosY = Math.cos(p.input.yaw);
      const sinY = Math.sin(p.input.yaw);
      const moveWorldX = p.input.moveX * cosY + p.input.moveZ * sinY;
      const moveWorldZ = -p.input.moveX * sinY + p.input.moveZ * cosY;
      const moveMag = Math.hypot(moveWorldX, moveWorldZ);

      const isRunning = p.input.run && moveMag > 0.1;
      const targetSpeed = isRunning ? 10.6 : 7.2;
      const accel = p.grounded ? (p.onSlippery ? 3.2 : 14.5) : 5.5;
      const friction = p.grounded ? (p.onSlippery ? 1.1 : 10.5) : 1.2;

      if (moveMag > 0.05) {
        const tx = (moveWorldX / Math.max(1, moveMag)) * targetSpeed;
        const tz = (moveWorldZ / Math.max(1, moveMag)) * targetSpeed;
        p.vx += (tx - p.vx) * Math.min(1, accel * dt);
        p.vz += (tz - p.vz) * Math.min(1, accel * dt);
        p.rotY = lerpAngle(p.rotY, Math.atan2(moveWorldX, moveWorldZ), dt * 12);
      } else {
        p.vx *= Math.max(0, 1 - friction * dt);
        p.vz *= Math.max(0, 1 - friction * dt);
      }

      // Wind & Earthquake jitter
      p.vx += windX * dt;
      p.vz += windZ * dt;
      if (quakeDisaster && p.grounded && Math.random() < 0.08) {
        p.vx += (Math.random() - 0.5) * 6.5;
        p.vz += (Math.random() - 0.5) * 6.5;
        p.vy += Math.random() * 2.5;
      }

      // Active item buffs (Rocket & Balloon!)
      if (p.item === 'rocket' && p.itemTimer > 0) {
        const fx = Math.sin(p.rotY);
        const fz = Math.cos(p.rotY);
        p.vx += fx * 28 * dt;
        p.vz += fz * 28 * dt;
        p.vy = Math.max(p.vy, p.input.jump ? 7 : 1.5);
      } else if (p.item === 'balloon' && p.itemTimer > 0) {
        p.vy = Math.min(p.vy + (lowGrav ? 18 : 34) * dt, 4.8);
      }

      // Jump with coyote time & buffer
      if (p.jumpBuffer > 0 && p.coyoteTime > 0) {
        const jumpPower = p.item === 'spring-boots' && p.itemTimer > 0 ? 18.2 : lowGrav ? 13.5 : 11.8;
        p.vy = jumpPower;
        p.grounded = false;
        p.coyoteTime = 0;
        p.jumpBuffer = 0;
        this.callbacks.onEvent(this.code, { type: 'jump', playerId: p.id, x: p.x, y: p.y - 0.6, z: p.z });
      }

      // Item use / interaction
      if (actionJust && p.item && p.itemActionCooldown <= 0) {
        this.useItem(p);
      }

      // Grab / Push rival
      if (grabJust || (p.input.grab && p.grabbingId)) {
        this.handleGrabAndPush(p, grabJust);
      } else {
        p.grabbingId = null;
      }

      // Clamp max horizontal speed slightly for fun control
      const hSpd = Math.hypot(p.vx, p.vz);
      if (hSpd > 26) {
        p.vx = (p.vx / hSpd) * 26;
        p.vz = (p.vz / hSpd) * 26;
      }

      p.body.setLinvel({ x: p.vx, y: p.vy, z: p.vz }, true);

      // Update animation state
      if (p.emoteTimer > 0 && p.lastEmote) {
        p.anim = `emote-${p.lastEmote}` as CharacterAnimState;
      } else if (p.grabbingId || p.input.grab) {
        p.anim = 'grab';
      } else if (!p.grounded) {
        p.anim = p.vy > 0.5 ? 'jump' : 'fall';
      } else if (hSpd > 8.2) {
        p.anim = 'run';
      } else if (hSpd > 0.9) {
        p.anim = 'walk';
      } else {
        p.anim = 'idle';
      }

      if (!wasGrounded && p.grounded && Math.abs(lv.y) > 9) {
        // small landing bump
      }
    }
  }

  private updatePlayersPostStep(dt: number): void {
    const mapDef = MAPS[this.map];
    const playersArr = Array.from(this.players.values());

    // Sync positions & check obstacle collisions
    for (const p of playersArr) {
      if (!p.body || p.status !== 'alive') continue;
      const tr = p.body.translation();
      p.x = tr.x;
      p.y = tr.y;
      p.z = tr.z;
      const lv = p.body.linvel();
      p.vx = lv.x;
      p.vy = lv.y;
      p.vz = lv.z;
      p.survivalTime += dt;

      // Obstacle collisions
      for (const obs of this.obstacles) {
        if (!obs.active) continue;
        const d = obs.def;
        if (d.kind === 'hammer' || d.kind === 'crane') {
          const halfLen = d.sx * 0.5;
          const cos = Math.cos(obs.rotY);
          const sin = Math.sin(obs.rotY);
          const dx = p.x - obs.x;
          const dz = p.z - obs.z;
          const along = dx * cos - dz * sin;
          const perp = dx * sin + dz * cos;
          if (Math.abs(along) < halfLen + 0.6 && Math.abs(perp) < 1.35 && Math.abs(p.y - obs.y) < 1.8) {
            const sign = d.speed >= 0 ? 1 : -1;
            const tangX = -sin * sign * Math.sign(along || 1);
            const tangZ = -cos * sign * Math.sign(along || 1);
            this.applyKnockback(p, tangX * 15.5, 9.5, tangZ * 15.5, null, 1.0);
          }
        } else if (d.kind === 'cart' || d.kind === 'coconut' || d.kind === 'inflatable') {
          const r = d.kind === 'inflatable' ? d.sx * 0.55 + 0.5 : 1.55;
          const dist = Math.hypot(p.x - obs.x, p.z - obs.z);
          if (dist < r && Math.abs(p.y - obs.y) < 2.2) {
            const nx = (p.x - obs.x) / Math.max(0.05, dist);
            const nz = (p.z - obs.z) / Math.max(0.05, dist);
            const power = d.kind === 'inflatable' ? 14.5 : 12.5;
            this.applyKnockback(p, nx * power, 8.5, nz * power, null, 0.75);
          }
        } else if (d.kind === 'shelf' || d.kind === 'door') {
          const hx = d.sx * 0.5 + 0.65;
          const hz = d.sz * 0.5 + 0.65;
          if (Math.abs(p.x - obs.x) < hx && Math.abs(p.z - obs.z) < hz && Math.abs(p.y - obs.y) < d.sy * 0.5 + 0.8) {
            const pushX = p.x >= obs.x ? 1 : -1;
            this.applyKnockback(p, pushX * 9.5, 3, 0, null, 0.35);
          }
        } else if (d.kind === 'press' && obs.y < 2.6) {
          const hx = d.sx * 0.5 + 0.5;
          const hz = d.sz * 0.5 + 0.5;
          if (Math.abs(p.x - obs.x) < hx && Math.abs(p.z - obs.z) < hz && p.y < obs.y + 1.1) {
            const ang = Math.atan2(p.z - obs.z, p.x - obs.x);
            this.applyKnockback(p, Math.cos(ang) * 14, 7, Math.sin(ang) * 14, null, 1.35);
          }
        } else if (d.kind === 'product' && obs.y < 2.8) {
          if (Math.hypot(p.x - obs.x, p.z - obs.z) < 1.8 && Math.abs(p.y - obs.y) < 1.8) {
            const ang = Math.random() * Math.PI * 2;
            this.applyKnockback(p, Math.cos(ang) * 9, 8, Math.sin(ang) * 9, null, 0.85);
          }
        } else if (d.kind === 'fan') {
          const distZ = Math.abs(p.z - obs.z);
          const distX = (p.x - obs.x) * (d.dirX ?? 1);
          if (distZ < 3.6 && distX > 0 && distX < 18 && Math.abs(p.y - obs.y) < 4.5) {
            const force = 16 * (1 - distX / 22);
            p.body.setLinvel({ x: p.vx + (d.dirX ?? 1) * force * dt * 2.5, y: p.vy, z: p.vz + (d.dirZ ?? 0) * force * dt * 2.5 }, true);
          }
        } else if (d.kind === 'gear') {
          const dist = Math.hypot(p.x - obs.x, p.z - obs.z);
          if (dist < d.sx * 0.52 && Math.abs(p.y - obs.y) < 1.5) {
            const tangX = -(p.z - obs.z) * d.speed * 0.45;
            const tangZ = (p.x - obs.x) * d.speed * 0.45;
            p.body.setLinvel({ x: p.vx + tangX * dt * 6, y: p.vy, z: p.vz + tangZ * dt * 6 }, true);
          }
        }
      }

      // Race finish gate check
      if (this.mode === 'crazy-race') {
        const fin = mapDef.raceFinish;
        if (Math.hypot(p.x - fin.x, p.z - fin.z) < 5.5 && Math.abs(p.y - fin.y) < 4.5) {
          p.status = 'finished';
          p.finishTime = this.matchTime;
          p.anim = 'victory';
          p.score += 100;
          this.callbacks.onEvent(this.code, {
            type: 'finish',
            playerId: p.id,
            x: p.x,
            y: p.y + 1,
            z: p.z,
            message: `${p.name} finished in ${this.matchTime.toFixed(1)}s!`,
          });
        }
      }

      // Fall off map
      if (p.y < mapDef.killY) {
        if (this.mode === 'crazy-race' || this.mode === 'team-chaos' || this.mode === 'friend-betrayal') {
          // Respawn at start or last checkpoint!
          const sp = mapDef.spawnPoints[Math.floor(Math.random() * mapDef.spawnPoints.length)];
          p.body.setTranslation({ x: sp.x, y: sp.y + 1.5, z: sp.z }, true);
          p.body.setLinvel({ x: 0, y: 0, z: 0 }, true);
          p.ragdollTimer = 0;
          p.getupTimer = 0;
          this.callbacks.onEvent(this.code, { type: 'slip', playerId: p.id, x: p.x, y: p.y, z: p.z });
        } else {
          // Eliminated!
          p.status = 'eliminated';
          if (p.lastHitById && this.matchTime - p.lastHitTime < 6) {
            const attacker = Array.from(this.players.values()).find((r) => r.id === p.lastHitById);
            if (attacker) {
              attacker.knockouts++;
              attacker.score += 50;
            }
          }
          this.callbacks.onEvent(this.code, {
            type: 'eliminate',
            playerId: p.id,
            x: p.x,
            y: mapDef.waterLevel + 1,
            z: p.z,
            message: `${p.name} fell off!`,
          });
        }
      }
    }

    // Soft player-to-player bumping & pushing
    for (let i = 0; i < playersArr.length; i++) {
      for (let j = i + 1; j < playersArr.length; j++) {
        const a = playersArr[i];
        const b = playersArr[j];
        if (a.status !== 'alive' || b.status !== 'alive' || !a.body || !b.body) continue;
        const dx = b.x - a.x;
        const dz = b.z - a.z;
        const dy = Math.abs(b.y - a.y);
        const dist = Math.hypot(dx, dz);
        if (dist < 1.12 && dy < 1.45 && dist > 0.001) {
          const nx = dx / dist;
          const nz = dz / dist;
          const aSpd = Math.hypot(a.vx, a.vz);
          const bSpd = Math.hypot(b.vx, b.vz);
          const push = 3.2 + Math.abs(aSpd - bSpd) * 0.45;
          a.body.setLinvel({ x: a.vx - nx * push, y: a.vy, z: a.vz - nz * push }, true);
          b.body.setLinvel({ x: b.vx + nx * push, y: b.vy, z: b.vz + nz * push }, true);
          if (Math.abs(aSpd - bSpd) > 6) {
            this.callbacks.onEvent(this.code, {
              type: 'hit',
              x: (a.x + b.x) * 0.5,
              y: (a.y + b.y) * 0.5 + 0.5,
              z: (a.z + b.z) * 0.5,
            });
          }
        }
      }
    }
  }

  private findGroundUnder(x: number, y: number, z: number): RuntimePlatform | null {
    for (const plat of this.platforms) {
      if (!plat.active) continue;
      const topY = plat.y + plat.def.sy * 0.5;
      // Player capsule bottom is roughly y - 0.84
      if (y - 0.84 < topY - 0.7 || y - 0.84 > topY + 0.32) continue;

      if (plat.def.shape === 'cylinder') {
        const r = plat.def.sx * 0.5 + 0.32;
        if (Math.hypot(x - plat.x, z - plat.z) <= r) return plat;
      } else {
        const hx = plat.def.sx * 0.5 + 0.34;
        const hz = plat.def.sz * 0.5 + 0.34;
        if (Math.abs(x - plat.x) <= hx && Math.abs(z - plat.z) <= hz) return plat;
      }
    }
    return null;
  }

  private handleGrabAndPush(p: ServerPlayer, justPressed: boolean): void {
    let nearest: ServerPlayer | null = null;
    let bestDist = 2.3;
    for (const other of this.players.values()) {
      if (other.id === p.id || other.status !== 'alive') continue;
      const d = Math.hypot(other.x - p.x, other.z - p.z);
      if (d < bestDist && Math.abs(other.y - p.y) < 1.8) {
        bestDist = d;
        nearest = other;
      }
    }
    if (nearest) {
      p.grabbingId = nearest.id;
      if (justPressed) {
        const fx = Math.sin(p.rotY);
        const fz = Math.cos(p.rotY);
        this.applyKnockback(nearest, fx * 12.5, 6.5, fz * 12.5, p.id, 0.7);
        this.callbacks.onEvent(this.code, {
          type: 'bonk',
          x: nearest.x,
          y: nearest.y + 0.8,
          z: nearest.z,
          playerId: p.id,
          targetId: nearest.id,
        });
      }
    } else {
      p.grabbingId = null;
    }
  }

  private useItem(p: ServerPlayer): void {
    const item = p.item;
    if (!item || !VALID_ITEM_SET.has(item)) return;
    p.itemActionCooldown = 0.45;
    const fx = Math.sin(p.rotY);
    const fz = Math.cos(p.rotY);

    this.callbacks.onEvent(this.code, {
      type: 'item-use',
      item,
      playerId: p.id,
      x: p.x,
      y: p.y + 0.9,
      z: p.z,
    });

    if (item === 'hammer' || item === 'boxing-glove') {
      const range = item === 'boxing-glove' ? 4.4 : 3.4;
      const power = item === 'hammer' ? 19 : 21;
      for (const other of this.players.values()) {
        if (other.id === p.id || other.status !== 'alive') continue;
        const dx = other.x - p.x;
        const dz = other.z - p.z;
        const dist = Math.hypot(dx, dz);
        if (dist < range && Math.abs(other.y - p.y) < 2.4) {
          const dot = (dx * fx + dz * fz) / Math.max(0.05, dist);
          if (dot > -0.2) {
            this.applyKnockback(other, fx * power, 10.5, fz * power, p.id, 1.35);
            this.callbacks.onEvent(this.code, {
              type: 'bonk',
              x: other.x,
              y: other.y + 1,
              z: other.z,
              playerId: p.id,
              targetId: other.id,
            });
          }
        }
      }
      this.shakeIntensity = Math.max(this.shakeIntensity, 0.28);
      p.item = null;
    } else if (item === 'banana') {
      this.hazards.push({
        id: `ban_${this.idCounter++}`,
        kind: 'banana',
        x: p.x - fx * 1.6,
        y: p.y - 0.5,
        z: p.z - fz * 1.6,
        vx: 0,
        vy: 0,
        vz: 0,
        rotY: Math.random() * Math.PI * 2,
        ownerId: p.id,
        timer: 22,
        attachedToId: null,
        radius: 1.05,
      });
      p.item = null;
    } else if (item === 'water-gun') {
      this.hazards.push({
        id: `wat_${this.idCounter++}`,
        kind: 'water-shot',
        x: p.x + fx * 1.2,
        y: p.y + 0.3,
        z: p.z + fz * 1.2,
        vx: fx * 24,
        vy: 0.5,
        vz: fz * 24,
        rotY: p.rotY,
        ownerId: p.id,
        timer: 1.4,
        attachedToId: null,
        radius: 1.15,
      });
      p.item = null;
    } else if (item === 'sticky-bomb') {
      this.hazards.push({
        id: `bomb_${this.idCounter++}`,
        kind: 'sticky-bomb',
        x: p.x + fx * 1.2,
        y: p.y + 0.8,
        z: p.z + fz * 1.2,
        vx: fx * 15,
        vy: 7.5,
        vz: fz * 15,
        rotY: 0,
        ownerId: p.id,
        timer: 2.6,
        attachedToId: null,
        radius: 1.1,
      });
      p.item = null;
    } else if (item === 'spring-boots') {
      p.itemTimer = ITEM_INFO['spring-boots'].duration ?? 9;
    } else if (item === 'rocket') {
      p.itemTimer = ITEM_INFO.rocket.duration ?? 4.5;
    } else if (item === 'balloon') {
      p.itemTimer = ITEM_INFO.balloon.duration ?? 6;
    }
  }

  private applyKnockback(
    target: ServerPlayer,
    kvx: number,
    kvy: number,
    kvz: number,
    attackerId: string | null,
    ragdollSec: number,
  ): void {
    if (!target.body || target.status !== 'alive') return;
    target.vx = kvx;
    target.vy = Math.max(kvy, target.vy);
    target.vz = kvz;
    target.body.setLinvel({ x: target.vx, y: target.vy, z: target.vz }, true);
    target.ragdollTimer = Math.max(target.ragdollTimer, ragdollSec);
    target.ragdollSpinSpeed = (Math.random() < 0.5 ? 1 : -1) * 9.5;
    target.hitFlash = 1.0;
    if (attackerId && attackerId !== target.id) {
      target.lastHitById = attackerId;
      target.lastHitTime = this.matchTime;
    }
    this.shakeIntensity = Math.max(this.shakeIntensity, 0.25);
    this.callbacks.onEvent(this.code, {
      type: 'hit',
      x: target.x,
      y: target.y + 0.7,
      z: target.z,
      targetId: target.id,
    });
  }

  private triggerExplosion(
    x: number,
    y: number,
    z: number,
    radius: number,
    force: number,
    ownerId: string | null,
  ): void {
    this.shakeIntensity = Math.max(this.shakeIntensity, 0.55);
    this.hazards.push({
      id: `exp_${this.idCounter++}`,
      kind: 'explosion',
      x,
      y,
      z,
      vx: 0,
      vy: 0,
      vz: 0,
      rotY: 0,
      ownerId: ownerId ?? '',
      timer: 0.65,
      attachedToId: null,
      radius,
    });
    this.callbacks.onEvent(this.code, { type: 'explosion', x, y, z, value: radius });

    for (const p of this.players.values()) {
      if (p.status !== 'alive') continue;
      const dx = p.x - x;
      const dz = p.z - z;
      const dist = Math.hypot(dx, dz);
      if (dist < radius && Math.abs(p.y - y) < radius * 0.9) {
        const falloff = 1 - dist / radius;
        const nx = dx / Math.max(0.1, dist);
        const nz = dz / Math.max(0.1, dist);
        this.applyKnockback(p, nx * force * (0.55 + falloff), 10 + falloff * 8, nz * force * (0.55 + falloff), ownerId, 1.3);
        if (ownerId && ownerId !== p.id && this.mode === 'friend-betrayal') {
          const attacker = Array.from(this.players.values()).find((r) => r.id === ownerId);
          if (attacker) {
            attacker.betrayals++;
            attacker.score += 25;
          }
        }
      }
    }
  }

  private updatePickups(dt: number): void {
    for (const pk of this.pickups) {
      if (!pk.available) {
        pk.respawnTimer -= dt;
        if (pk.respawnTimer <= 0) {
          pk.available = true;
          pk.item = ALL_ITEMS[Math.floor(Math.random() * ALL_ITEMS.length)];
        }
        continue;
      }
      for (const p of this.players.values()) {
        if (p.status !== 'alive' || p.item) continue;
        if (Math.hypot(p.x - pk.x, p.z - pk.z) < 1.75 && Math.abs(p.y - pk.y) < 2.2) {
          p.item = pk.item;
          p.itemTimer = 0;
          pk.available = false;
          pk.respawnTimer = 8.5;
          this.callbacks.onEvent(this.code, {
            type: 'pickup',
            playerId: p.id,
            item: pk.item,
            x: pk.x,
            y: pk.y,
            z: pk.z,
          });
          break;
        }
      }
    }
  }

  private updateHazards(dt: number): void {
    for (let i = this.hazards.length - 1; i >= 0; i--) {
      const h = this.hazards[i];
      h.timer -= dt;

      if (h.kind === 'orb') {
        h.rotY += dt * 2.5;
        for (const p of this.players.values()) {
          if (p.status !== 'alive') continue;
          if (Math.hypot(p.x - h.x, p.z - h.z) < 1.8 && Math.abs(p.y - h.y) < 2.4) {
            p.score += 10;
            this.teamScore++;
            this.callbacks.onEvent(this.code, {
              type: 'score',
              playerId: p.id,
              x: h.x,
              y: h.y,
              z: h.z,
              value: 10,
            });
            this.hazards.splice(i, 1);
            this.spawnGoldenOrb();
            break;
          }
        }
        continue;
      }

      if (h.kind === 'banana') {
        for (const p of this.players.values()) {
          if (p.status !== 'alive') continue;
          if (p.id === h.ownerId && h.timer > 20.5) continue;
          if (Math.hypot(p.x - h.x, p.z - h.z) < 1.25 && Math.abs(p.y - h.y) < 1.5) {
            const ang = Math.atan2(p.vz, p.vx);
            this.applyKnockback(p, Math.cos(ang) * 9, 8.5, Math.sin(ang) * 9, h.ownerId, 1.5);
            this.callbacks.onEvent(this.code, { type: 'slip', x: h.x, y: h.y, z: h.z, playerId: p.id });
            h.timer = 0;
            break;
          }
        }
      } else if (h.kind === 'water-shot') {
        h.x += h.vx * dt;
        h.y += h.vy * dt;
        h.z += h.vz * dt;
        for (const p of this.players.values()) {
          if (p.status !== 'alive' || p.id === h.ownerId) continue;
          if (Math.hypot(p.x - h.x, p.z - h.z) < 1.4 && Math.abs(p.y - h.y) < 1.9) {
            const spd = Math.hypot(h.vx, h.vz) || 1;
            this.applyKnockback(p, (h.vx / spd) * 16, 6.5, (h.vz / spd) * 16, h.ownerId, 0.85);
            h.timer = 0;
            break;
          }
        }
      } else if (h.kind === 'sticky-bomb') {
        if (h.attachedToId) {
          const attached = Array.from(this.players.values()).find((r) => r.id === h.attachedToId);
          if (attached) {
            h.x = attached.x;
            h.y = attached.y + 1.3;
            h.z = attached.z;
          }
        } else {
          h.vy -= 22 * dt;
          h.x += h.vx * dt;
          h.y += h.vy * dt;
          h.z += h.vz * dt;
          if (h.y < 0.9) {
            h.y = 0.9;
            h.vx *= 0.7;
            h.vz *= 0.7;
            h.vy = 0;
          }
          for (const p of this.players.values()) {
            if (p.status !== 'alive' || (p.id === h.ownerId && h.timer > 2.2)) continue;
            if (Math.hypot(p.x - h.x, p.z - h.z) < 1.3 && Math.abs(p.y - h.y) < 1.8) {
              h.attachedToId = p.id;
              break;
            }
          }
        }
        if (h.timer <= 0) {
          this.triggerExplosion(h.x, h.y, h.z, 5.5, 20, h.ownerId);
        }
      } else if (h.kind === 'trap-zone') {
        if (h.timer <= 0) {
          this.triggerExplosion(h.x, h.y + 0.5, h.z, h.radius, 19, h.ownerId || null);
        }
      }

      if (h.timer <= 0) {
        this.hazards.splice(i, 1);
      }
    }
  }

  private checkMatchEnd(): void {
    const players = Array.from(this.players.values());
    const alive = players.filter((p) => p.status === 'alive');
    const finished = players.filter((p) => p.status === 'finished');
    const timeUp = this.matchTime >= this.matchDuration;

    let shouldEnd = false;
    let reason = 'Time up!';
    let teamWon: boolean | undefined;

    if (this.mode === 'last-standing' || this.mode === 'dont-fall') {
      if (players.length > 1 && alive.length <= 1) {
        shouldEnd = true;
        reason = alive.length === 1 ? `${alive[0].name} is the last idiot standing!` : 'Everyone fell off!';
      } else if (players.length === 1 && alive.length === 0) {
        shouldEnd = true;
        reason = 'You fell off!';
      } else if (timeUp) {
        shouldEnd = true;
        reason = 'Time ran out — survivors share the glory!';
      }
    } else if (this.mode === 'crazy-race') {
      if (finished.length > 0) {
        shouldEnd = true;
        reason = `${finished[0].name} crossed the finish line first!`;
      } else if (timeUp) {
        shouldEnd = true;
        reason = 'Time up!';
      }
    } else if (this.mode === 'team-chaos') {
      if (this.teamScore >= this.teamGoal) {
        shouldEnd = true;
        teamWon = true;
        reason = `Squad collected all ${this.teamGoal} golden stars!`;
      } else if (timeUp) {
        shouldEnd = true;
        teamWon = false;
        reason = `Only ${this.teamScore}/${this.teamGoal} stars collected!`;
      }
    } else if (this.mode === 'friend-betrayal') {
      if (timeUp || this.teamScore >= this.teamGoal + 4) {
        shouldEnd = true;
        reason = 'Betrayal mayhem complete!';
      }
    }

    if (!shouldEnd) return;

    this.phase = 'results';
    this.stopLoop();

    // Sort standings server-authoritatively
    const mapDef = MAPS[this.map];
    const sorted = [...players].sort((a, b) => {
      if (this.mode === 'crazy-race') {
        if (a.finishTime !== null && b.finishTime !== null) return a.finishTime - b.finishTime;
        if (a.finishTime !== null) return -1;
        if (b.finishTime !== null) return 1;
        // Closer to finish Z wins tiebreak
        const da = Math.hypot(a.x - mapDef.raceFinish.x, a.z - mapDef.raceFinish.z);
        const db = Math.hypot(b.x - mapDef.raceFinish.x, b.z - mapDef.raceFinish.z);
        return da - db;
      }
      if (this.mode === 'last-standing' || this.mode === 'dont-fall') {
        if (a.status === 'alive' && b.status !== 'alive') return -1;
        if (b.status === 'alive' && a.status !== 'alive') return 1;
        return b.survivalTime - a.survivalTime || b.knockouts - a.knockouts;
      }
      return b.score - a.score || b.betrayals - a.betrayals;
    });

    const entries: MatchResultEntry[] = sorted.map((p, i) => {
      const rank = i + 1;
      const bonus = rank === 1 ? 75 : rank === 2 ? 45 : rank === 3 ? 25 : 15;
      const coinsEarned = bonus + p.knockouts * 15 + p.betrayals * 10;
      if (rank === 1) {
        p.wins++;
        p.anim = 'victory';
      }
      return {
        playerId: p.id,
        name: p.name,
        rank,
        score: Math.round(
          this.mode === 'last-standing' || this.mode === 'dont-fall'
            ? p.survivalTime * 10 + p.knockouts * 50
            : p.score,
        ),
        status: p.status,
        finishTime: p.finishTime,
        knockouts: p.knockouts,
        betrayals: p.betrayals,
        coinsEarned,
        customization: p.customization,
      };
    });

    this.results = {
      mode: this.mode,
      map: this.map,
      winnerId: entries[0]?.playerId ?? null,
      winnerName: entries[0]?.name ?? 'Nobody',
      teamWon,
      reason,
      duration: this.matchTime,
      entries,
    };

    this.callbacks.onEvent(this.code, {
      type: 'match-end',
      playerId: this.results.winnerId ?? undefined,
      message: `${this.results.winnerName} wins!`,
    });
    this.broadcastState();
  }

  public getRoomState(): RoomStatePayload {
    const players: PlayerLobbyInfo[] = Array.from(this.players.values()).map((p) => ({
      id: p.id,
      sessionId: p.sessionId,
      name: p.name,
      ready: p.ready,
      isHost: p.id === this.hostId,
      connected: p.connected,
      customization: p.customization,
      wins: p.wins,
    }));

    return {
      code: this.code,
      phase: this.phase,
      map: this.map,
      mode: this.mode,
      isPractice: this.isPractice,
      players,
      hostId: this.hostId,
      countdown: this.countdown,
      matchTime: this.matchTime,
      matchDuration: this.matchDuration,
      teamScore: this.teamScore,
      teamGoal: this.teamGoal,
      activeDisaster: this.activeDisaster ? { ...this.activeDisaster } : null,
      results: this.results,
    };
  }

  public buildSnapshot(): GameSnapshotPayload {
    const playerSnaps: PlayerSnapshot[] = Array.from(this.players.values()).map((p) => ({
      id: p.id,
      name: p.name,
      x: Math.round(p.x * 100) / 100,
      y: Math.round(p.y * 100) / 100,
      z: Math.round(p.z * 100) / 100,
      vx: Math.round(p.vx * 100) / 100,
      vy: Math.round(p.vy * 100) / 100,
      vz: Math.round(p.vz * 100) / 100,
      rotY: Math.round(p.rotY * 1000) / 1000,
      ragdollPitch: Math.round(p.ragdollPitch * 100) / 100,
      ragdollRoll: Math.round(p.ragdollRoll * 100) / 100,
      anim: p.anim,
      status: p.status,
      score: Math.round(p.score),
      finishTime: p.finishTime,
      item: p.item,
      itemTimer: Math.round(p.itemTimer * 10) / 10,
      grabbingId: p.grabbingId,
      trapCooldown: Math.round(p.trapCooldown * 10) / 10,
      betrayals: p.betrayals,
      knockouts: p.knockouts,
      connected: p.connected,
      hitFlash: Math.round(p.hitFlash * 100) / 100,
      lastEmote: p.lastEmote,
      customization: p.customization,
    }));

    const propSnaps: DynamicPropSnapshot[] = [];
    for (const plat of this.platforms) {
      if (plat.def.kind === 'moving' || plat.def.kind === 'rotate' || plat.def.kind === 'disappear' || plat.crumbleState !== 'solid') {
        propSnaps.push({
          id: plat.def.id,
          kind: plat.def.kind === 'moving' ? 'bridge' : 'platform',
          x: plat.x,
          y: plat.y,
          z: plat.z,
          rotX: 0,
          rotY: plat.rotY,
          rotZ: 0,
          sx: plat.def.sx,
          sy: plat.def.sy,
          sz: plat.def.sz,
          active: plat.active,
          warning: plat.crumbleState === 'shaking' ? 1 : 0,
        });
      }
    }
    for (const obs of this.obstacles) {
      if (!obs.active) continue;
      if (obs.def.kind === 'fan') continue;
      propSnaps.push({
        id: obs.def.id,
        kind: obs.def.kind as DynamicPropSnapshot['kind'],
        x: obs.x,
        y: obs.y,
        z: obs.z,
        rotX: obs.rotX,
        rotY: obs.rotY,
        rotZ: obs.rotZ,
        sx: obs.def.sx,
        sy: obs.def.sy,
        sz: obs.def.sz,
        active: obs.active,
        warning: obs.warning,
      });
    }
    for (const dp of this.disasterProps) {
      propSnaps.push({
        id: dp.id,
        kind: dp.kind,
        x: dp.x,
        y: dp.y,
        z: dp.z,
        rotX: dp.rotX,
        rotY: dp.rotY,
        rotZ: dp.rotZ,
        sx: dp.sx,
        sy: dp.sy,
        sz: dp.sz,
        active: true,
        warning: dp.warning,
      });
    }

    const pickupSnaps: PickupSnapshot[] = this.pickups.map((pk) => ({
      id: pk.id,
      item: pk.item,
      x: pk.x,
      y: pk.y,
      z: pk.z,
      available: pk.available,
    }));

    const hazardSnaps: HazardObjectSnapshot[] = this.hazards.map((h) => ({
      id: h.id,
      kind: h.kind,
      x: Math.round(h.x * 100) / 100,
      y: Math.round(h.y * 100) / 100,
      z: Math.round(h.z * 100) / 100,
      rotY: Math.round(h.rotY * 100) / 100,
      ownerId: h.ownerId,
      timer: Math.round(h.timer * 100) / 100,
      attachedToId: h.attachedToId,
    }));

    const fanActive = this.activeDisaster?.phase === 'active' && this.activeDisaster.id === 'giant-fan';

    return {
      serverTime: Date.now(),
      matchTime: Math.round(this.matchTime * 10) / 10,
      phase: this.phase,
      countdown: Math.max(0, Math.round(this.countdown * 10) / 10),
      teamScore: this.teamScore,
      teamGoal: this.teamGoal,
      players: playerSnaps,
      props: propSnaps,
      pickups: pickupSnaps,
      hazards: hazardSnaps,
      activeDisaster: this.activeDisaster ? { ...this.activeDisaster } : null,
      slipperyFloor:
        MAPS[this.map].defaultSlippery ||
        (this.activeDisaster?.phase === 'active' && this.activeDisaster.id === 'slippery'),
      lowGravity:
        this.activeDisaster?.phase === 'active' && this.activeDisaster.id === 'low-gravity',
      shakeIntensity: Math.round(this.shakeIntensity * 100) / 100,
      windX: fanActive && this.activeDisaster ? this.activeDisaster.dirX : 0,
      windZ: fanActive && this.activeDisaster ? this.activeDisaster.dirZ : 0,
    };
  }

  private broadcastState(): void {
    this.callbacks.onState(this.code, this.getRoomState());
  }
}
