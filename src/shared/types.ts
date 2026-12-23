export type GameModeId =
  | 'last-standing'
  | 'crazy-race'
  | 'team-chaos'
  | 'dont-fall'
  | 'friend-betrayal';

export type MapId =
  | 'crazy-park'
  | 'supermarket-chaos'
  | 'crazy-factory'
  | 'crazy-island'
  | 'rooftop-madness';

export type ItemId =
  | 'hammer'
  | 'banana'
  | 'water-gun'
  | 'boxing-glove'
  | 'spring-boots'
  | 'rocket'
  | 'sticky-bomb'
  | 'balloon';

export type DisasterId =
  | 'meteor'
  | 'slippery'
  | 'giant-fan'
  | 'low-gravity'
  | 'quake'
  | 'giant-ball'
  | 'explosions'
  | 'disappearing-floor'
  | 'giant-hammer';

export type CharacterAnimState =
  | 'idle'
  | 'walk'
  | 'run'
  | 'jump'
  | 'fall'
  | 'ragdoll'
  | 'getup'
  | 'victory'
  | 'grab'
  | 'emote-wave'
  | 'emote-spin'
  | 'emote-dance'
  | 'emote-laugh';

export type EmoteId = 'wave' | 'spin' | 'dance' | 'laugh';

export type HairStyle = 'bald' | 'spiky' | 'afro' | 'mohawk' | 'ponytail' | 'curly';
export type HatStyle = 'none' | 'cap' | 'bucket' | 'chef' | 'crown' | 'wizard' | 'viking';
export type GlassesStyle = 'none' | 'shades' | 'nerd' | 'cyclops' | 'star';
export type FaceStyle = 'happy' | 'goofy' | 'angry' | 'derp' | 'shocked' | 'cool';
export type AccessoryStyle = 'none' | 'backpack' | 'bowtie' | 'cape' | 'duck' | 'halo';
export type ShirtPattern = 'solid' | 'stripes' | 'star' | 'checkers';

export interface CharacterCustomization {
  skinColor: string;
  hairStyle: HairStyle;
  hairColor: string;
  hatStyle: HatStyle;
  hatColor: string;
  glassesStyle: GlassesStyle;
  shirtColor: string;
  shirtPattern: ShirtPattern;
  pantsColor: string;
  shoesColor: string;
  faceStyle: FaceStyle;
  accessoryStyle: AccessoryStyle;
}

export interface PlayerProgress {
  coins: number;
  wins: number;
  matches: number;
  unlockedItems: string[];
}

export type GraphicsQuality = 'low' | 'medium' | 'high' | 'ultra';

export interface MobileButtonOffset {
  x: number; // percentage delta from default anchor
  y: number;
}

export interface GameSettings {
  graphics: GraphicsQuality;
  masterVolume: number;
  sfxVolume: number;
  musicVolume: number;
  muted: boolean;
  cameraSensitivity: number;
  invertY: boolean;
  showControlsHint: boolean;
  mobileLayout: {
    jump: MobileButtonOffset;
    grab: MobileButtonOffset;
    run: MobileButtonOffset;
    action: MobileButtonOffset;
    emote: MobileButtonOffset;
  };
}

export interface PlayerInputState {
  seq: number;
  moveX: number; // -1..1 in camera-relative right
  moveZ: number; // -1..1 in camera-relative forward
  yaw: number; // camera yaw in radians
  jump: boolean;
  run: boolean;
  grab: boolean;
  action: boolean;
  emote: EmoteId | null;
}

export type PlayerMatchStatus = 'alive' | 'eliminated' | 'finished' | 'disconnected';

export interface PlayerLobbyInfo {
  id: string;
  sessionId: string;
  name: string;
  ready: boolean;
  isHost: boolean;
  connected: boolean;
  customization: CharacterCustomization;
  wins: number;
}

export interface PlayerSnapshot {
  id: string;
  name: string;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  rotY: number;
  ragdollPitch: number;
  ragdollRoll: number;
  anim: CharacterAnimState;
  status: PlayerMatchStatus;
  score: number;
  finishTime: number | null;
  item: ItemId | null;
  itemTimer: number; // remaining buff timer (spring-boots, rocket, balloon)
  grabbingId: string | null;
  trapCooldown: number; // for Friend Betrayal mode
  betrayals: number;
  knockouts: number;
  connected: boolean;
  hitFlash: number;
  lastEmote: EmoteId | null;
  customization: CharacterCustomization;
}

export interface DynamicPropSnapshot {
  id: string;
  kind:
    | 'platform'
    | 'hammer'
    | 'bridge'
    | 'shelf'
    | 'door'
    | 'cart'
    | 'press'
    | 'gear'
    | 'boat'
    | 'crane'
    | 'coconut'
    | 'product'
    | 'boulder'
    | 'meteor'
    | 'giant-hammer'
    | 'inflatable';
  x: number;
  y: number;
  z: number;
  rotX: number;
  rotY: number;
  rotZ: number;
  sx: number;
  sy: number;
  sz: number;
  active: boolean;
  warning: number; // 0..1 crumble/drop warning
}

export interface PickupSnapshot {
  id: string;
  item: ItemId;
  x: number;
  y: number;
  z: number;
  available: boolean;
}

export interface HazardObjectSnapshot {
  id: string;
  kind: 'banana' | 'sticky-bomb' | 'orb' | 'water-shot' | 'explosion' | 'trap-zone';
  x: number;
  y: number;
  z: number;
  rotY: number;
  ownerId: string;
  timer: number;
  attachedToId?: string | null;
}

export interface ActiveDisasterState {
  id: DisasterId;
  phase: 'warning' | 'active';
  timeLeft: number;
  duration: number;
  dirX: number;
  dirZ: number;
  targetX: number;
  targetZ: number;
}

export type RoomPhase = 'lobby' | 'countdown' | 'playing' | 'results';

export interface MatchResultEntry {
  playerId: string;
  name: string;
  rank: number;
  score: number;
  status: PlayerMatchStatus;
  finishTime: number | null;
  knockouts: number;
  betrayals: number;
  coinsEarned: number;
  customization: CharacterCustomization;
}

export interface MatchResultsPayload {
  mode: GameModeId;
  map: MapId;
  winnerId: string | null;
  winnerName: string;
  teamWon?: boolean;
  reason: string;
  duration: number;
  entries: MatchResultEntry[];
}

export interface RoomStatePayload {
  code: string;
  phase: RoomPhase;
  map: MapId;
  mode: GameModeId;
  isPractice: boolean;
  players: PlayerLobbyInfo[];
  hostId: string;
  countdown: number;
  matchTime: number;
  matchDuration: number;
  teamScore: number;
  teamGoal: number;
  activeDisaster: ActiveDisasterState | null;
  results: MatchResultsPayload | null;
}

export interface GameSnapshotPayload {
  serverTime: number;
  matchTime: number;
  phase: RoomPhase;
  countdown: number;
  teamScore: number;
  teamGoal: number;
  players: PlayerSnapshot[];
  props: DynamicPropSnapshot[];
  pickups: PickupSnapshot[];
  hazards: HazardObjectSnapshot[];
  activeDisaster: ActiveDisasterState | null;
  slipperyFloor: boolean;
  lowGravity: boolean;
  shakeIntensity: number;
  windX: number;
  windZ: number;
}

export type GameEventType =
  | 'jump'
  | 'hit'
  | 'bonk'
  | 'slip'
  | 'explosion'
  | 'pickup'
  | 'item-use'
  | 'eliminate'
  | 'finish'
  | 'score'
  | 'disaster-warning'
  | 'disaster-start'
  | 'trap-activate'
  | 'countdown-tick'
  | 'match-start'
  | 'match-end'
  | 'bounce'
  | 'emote'
  | 'toast';

export interface GameEventPayload {
  type: GameEventType;
  x?: number;
  y?: number;
  z?: number;
  playerId?: string;
  targetId?: string;
  item?: ItemId;
  disaster?: DisasterId;
  emote?: EmoteId;
  value?: number;
  message?: string;
  color?: string;
}

export interface MapVec3 {
  x: number;
  y: number;
  z: number;
}

export interface MapPlatformDef {
  id: string;
  x: number;
  y: number;
  z: number;
  sx: number;
  sy: number;
  sz: number;
  kind: 'solid' | 'slippery' | 'bounce' | 'conveyor' | 'disappear' | 'moving' | 'rotate' | 'finish' | 'bridge';
  color: string;
  conveyorVx?: number;
  conveyorVz?: number;
  moveAxis?: 'x' | 'y' | 'z';
  moveAmp?: number;
  moveSpeed?: number;
  movePhase?: number;
  rotSpeed?: number;
  bouncePower?: number;
  shape?: 'box' | 'cylinder';
}

export interface MapObstacleDef {
  id: string;
  kind: 'hammer' | 'fan' | 'press' | 'gear' | 'cart' | 'coconut' | 'product' | 'boat' | 'crane' | 'door' | 'shelf' | 'inflatable';
  x: number;
  y: number;
  z: number;
  sx: number;
  sy: number;
  sz: number;
  speed: number;
  phase: number;
  dirX?: number;
  dirZ?: number;
  amp?: number;
  color?: string;
}

export interface MapDefinition {
  id: MapId;
  name: string;
  subtitle: string;
  accentColor: string;
  skyTop: string;
  skyHorizon: string;
  fogColor: string;
  fogNear: number;
  fogFar: number;
  waterLevel: number;
  killY: number;
  spawnPoints: MapVec3[];
  raceFinish: MapVec3;
  raceCheckpoints: MapVec3[];
  itemSpawns: MapVec3[];
  orbSpawns: MapVec3[];
  trapButtons: MapVec3[];
  platforms: MapPlatformDef[];
  obstacles: MapObstacleDef[];
  defaultSlippery: boolean;
}
