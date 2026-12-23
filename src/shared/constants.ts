import type {
  AccessoryStyle,
  CharacterCustomization,
  DisasterId,
  FaceStyle,
  GameModeId,
  GameSettings,
  GlassesStyle,
  HairStyle,
  HatStyle,
  ItemId,
  PlayerProgress,
  ShirtPattern,
} from './types.ts';

export const MAX_PLAYERS_PER_ROOM = 4;
export const MIN_ONLINE_PLAYERS = 2;

export const GAME_MODES: Array<{
  id: GameModeId;
  name: string;
  shortName: string;
  description: string;
  duration: number;
  accent: string;
}> = [
  {
    id: 'last-standing',
    name: 'Last Idiot Standing',
    shortName: 'Last Standing',
    description: 'Push, bonk, and blast rivals off the arena. Last player standing wins.',
    duration: 120,
    accent: '#FF5A5F',
  },
  {
    id: 'crazy-race',
    name: 'Crazy Race',
    shortName: 'Crazy Race',
    description: 'Sprint across moving bridges, hammers, and traps to reach the finish gate first.',
    duration: 110,
    accent: '#FFB703',
  },
  {
    id: 'team-chaos',
    name: 'Team Chaos',
    shortName: 'Team Chaos',
    description: 'Work together to collect golden stars before time runs out while surviving disasters.',
    duration: 95,
    accent: '#00C2A8',
  },
  {
    id: 'dont-fall',
    name: "Don't Fall",
    shortName: "Don't Fall",
    description: 'Platforms crumble and disappear underfoot. Stay alive as long as possible.',
    duration: 100,
    accent: '#8B5CF6',
  },
  {
    id: 'friend-betrayal',
    name: 'Friend Betrayal',
    shortName: 'Betrayal',
    description: 'Gather golden stars together—or secretly trigger chaos traps against your friends.',
    duration: 105,
    accent: '#EC4899',
  },
];

export const ITEM_INFO: Record<
  ItemId,
  { name: string; color: string; actionHint: string; duration?: number }
> = {
  hammer: { name: 'Inflatable Hammer', color: '#FF4D6D', actionHint: 'Swing & bonk!' },
  banana: { name: 'Banana Peel', color: '#FFD60A', actionHint: 'Drop slip trap!' },
  'water-gun': { name: 'Water Gun', color: '#00B4D8', actionHint: 'Blast water jet!' },
  'boxing-glove': { name: 'Boxing Glove', color: '#E63946', actionHint: 'Spring punch!' },
  'spring-boots': { name: 'Spring Boots', color: '#2EC4B6', actionHint: 'Super bounce!', duration: 9 },
  rocket: { name: 'Rocket Pack', color: '#FB8500', actionHint: 'Jet boost!', duration: 4.5 },
  'sticky-bomb': { name: 'Sticky Bomb', color: '#3A86FF', actionHint: 'Throw boom!' },
  balloon: { name: 'Giant Balloon', color: '#FF70A6', actionHint: 'Float high!', duration: 6 },
};

export const ALL_ITEMS: ItemId[] = [
  'hammer',
  'banana',
  'water-gun',
  'boxing-glove',
  'spring-boots',
  'rocket',
  'sticky-bomb',
  'balloon',
];

export const DISASTER_INFO: Record<
  DisasterId,
  { name: string; warning: string; color: string; duration: number }
> = {
  meteor: { name: 'Meteor Shower', warning: 'GIANT METEORS INCOMING!', color: '#FF5400', duration: 11 },
  slippery: { name: 'Ice Floor', warning: 'SUPER SLIPPERY FLOOR!', color: '#38BDF8', duration: 13 },
  'giant-fan': { name: 'Hurricane Fan', warning: 'GIANT WIND GUSTS!', color: '#22D3EE', duration: 12 },
  'low-gravity': { name: 'Moon Gravity', warning: 'LOW GRAVITY ACTIVATED!', color: '#A78BFA', duration: 14 },
  quake: { name: 'Arena Quake', warning: 'EARTHQUAKE SHAKING!', color: '#F59E0B', duration: 9 },
  'giant-ball': { name: 'Giant Boulder', warning: 'BOULDER ROLLING THROUGH!', color: '#D97706', duration: 10 },
  explosions: { name: 'Bomb Rain', warning: 'RANDOM EXPLOSIONS!', color: '#EF4444', duration: 10 },
  'disappearing-floor': { name: 'Crumble Time', warning: 'PLATFORMS VANISHING!', color: '#C084FC', duration: 11 },
  'giant-hammer': { name: 'Mega Hammer', warning: 'GIANT HAMMER SLAM!', color: '#FB7185', duration: 10 },
};

export const ALL_DISASTERS: DisasterId[] = [
  'meteor',
  'slippery',
  'giant-fan',
  'low-gravity',
  'quake',
  'giant-ball',
  'explosions',
  'disappearing-floor',
  'giant-hammer',
];

export const SKIN_COLORS = [
  '#FFD6B0',
  '#F4C194',
  '#D99B6B',
  '#A56C43',
  '#6E4229',
  '#FFE4E1',
  '#9BE564',
  '#7BDFF2',
  '#FFADAD',
  '#FDE047',
];

export const CLOTH_COLORS = [
  '#FF5A5F',
  '#FFB703',
  '#00B4D8',
  '#2EC4B6',
  '#8B5CF6',
  '#EC4899',
  '#10B981',
  '#F97316',
  '#3B82F6',
  '#1E293B',
  '#F8FAFC',
  '#84CC16',
];

export const HAIR_COLORS = [
  '#2B1D0E',
  '#5C3818',
  '#D9A13B',
  '#C93B2B',
  '#111827',
  '#F1F5F9',
  '#FF5CA8',
  '#00C2FF',
  '#7C3AED',
  '#22C55E',
];

export const HAIR_STYLES: Array<{ id: HairStyle; label: string; cost: number }> = [
  { id: 'bald', label: 'Smooth', cost: 0 },
  { id: 'spiky', label: 'Spiky', cost: 0 },
  { id: 'afro', label: 'Afro', cost: 0 },
  { id: 'mohawk', label: 'Mohawk', cost: 80 },
  { id: 'ponytail', label: 'Ponytail', cost: 60 },
  { id: 'curly', label: 'Curly', cost: 0 },
];

export const HAT_STYLES: Array<{ id: HatStyle; label: string; cost: number }> = [
  { id: 'none', label: 'None', cost: 0 },
  { id: 'cap', label: 'Cap', cost: 0 },
  { id: 'bucket', label: 'Bucket', cost: 0 },
  { id: 'chef', label: 'Chef', cost: 90 },
  { id: 'crown', label: 'Crown', cost: 200 },
  { id: 'wizard', label: 'Wizard', cost: 140 },
  { id: 'viking', label: 'Viking', cost: 160 },
];

export const GLASSES_STYLES: Array<{ id: GlassesStyle; label: string; cost: number }> = [
  { id: 'none', label: 'None', cost: 0 },
  { id: 'shades', label: 'Shades', cost: 0 },
  { id: 'nerd', label: 'Nerd', cost: 0 },
  { id: 'cyclops', label: 'Visor', cost: 100 },
  { id: 'star', label: 'Stars', cost: 150 },
];

export const FACE_STYLES: Array<{ id: FaceStyle; label: string; cost: number }> = [
  { id: 'happy', label: 'Happy', cost: 0 },
  { id: 'goofy', label: 'Goofy', cost: 0 },
  { id: 'angry', label: 'Angry', cost: 0 },
  { id: 'derp', label: 'Derp', cost: 0 },
  { id: 'shocked', label: 'Shocked', cost: 70 },
  { id: 'cool', label: 'Smirk', cost: 90 },
];

export const ACCESSORY_STYLES: Array<{ id: AccessoryStyle; label: string; cost: number }> = [
  { id: 'none', label: 'None', cost: 0 },
  { id: 'backpack', label: 'Pack', cost: 0 },
  { id: 'bowtie', label: 'Bowtie', cost: 0 },
  { id: 'cape', label: 'Cape', cost: 130 },
  { id: 'duck', label: 'Duck', cost: 180 },
  { id: 'halo', label: 'Halo', cost: 220 },
];

export const SHIRT_PATTERNS: Array<{ id: ShirtPattern; label: string }> = [
  { id: 'solid', label: 'Solid' },
  { id: 'stripes', label: 'Stripes' },
  { id: 'star', label: 'Star' },
  { id: 'checkers', label: 'Checks' },
];

export const DEFAULT_CUSTOMIZATION: CharacterCustomization = {
  skinColor: '#FFD6B0',
  hairStyle: 'spiky',
  hairColor: '#5C3818',
  hatStyle: 'cap',
  hatColor: '#FF5A5F',
  glassesStyle: 'none',
  shirtColor: '#00B4D8',
  shirtPattern: 'stripes',
  pantsColor: '#1E293B',
  shoesColor: '#FFB703',
  faceStyle: 'goofy',
  accessoryStyle: 'bowtie',
};

export const MENU_PRESET_CHARACTERS: CharacterCustomization[] = [
  {
    ...DEFAULT_CUSTOMIZATION,
    shirtColor: '#FF5A5F',
    hatStyle: 'crown',
    hatColor: '#FFB703',
    faceStyle: 'goofy',
    accessoryStyle: 'cape',
  },
  {
    ...DEFAULT_CUSTOMIZATION,
    skinColor: '#D99B6B',
    hairStyle: 'afro',
    hairColor: '#2B1D0E',
    hatStyle: 'none',
    glassesStyle: 'shades',
    shirtColor: '#2EC4B6',
    shirtPattern: 'star',
    pantsColor: '#3B82F6',
    shoesColor: '#FF5A5F',
    faceStyle: 'cool',
    accessoryStyle: 'duck',
  },
  {
    ...DEFAULT_CUSTOMIZATION,
    skinColor: '#9BE564',
    hairStyle: 'mohawk',
    hairColor: '#FF5CA8',
    hatStyle: 'bucket',
    hatColor: '#8B5CF6',
    glassesStyle: 'star',
    shirtColor: '#FFB703',
    shirtPattern: 'checkers',
    pantsColor: '#EC4899',
    shoesColor: '#F8FAFC',
    faceStyle: 'derp',
    accessoryStyle: 'halo',
  },
  {
    ...DEFAULT_CUSTOMIZATION,
    skinColor: '#7BDFF2',
    hairStyle: 'curly',
    hairColor: '#C93B2B',
    hatStyle: 'chef',
    hatColor: '#F8FAFC',
    glassesStyle: 'nerd',
    shirtColor: '#8B5CF6',
    shirtPattern: 'solid',
    pantsColor: '#1E293B',
    shoesColor: '#10B981',
    faceStyle: 'shocked',
    accessoryStyle: 'backpack',
  },
];

export const DEFAULT_PROGRESS: PlayerProgress = {
  coins: 120,
  wins: 0,
  matches: 0,
  unlockedItems: [],
};

export const DEFAULT_SETTINGS: GameSettings = {
  graphics: 'high',
  masterVolume: 0.7,
  sfxVolume: 0.85,
  musicVolume: 0.45,
  muted: false,
  cameraSensitivity: 1.0,
  invertY: false,
  showControlsHint: true,
  mobileLayout: {
    jump: { x: 0, y: 0 },
    grab: { x: 0, y: 0 },
    run: { x: 0, y: 0 },
    action: { x: 0, y: 0 },
    emote: { x: 0, y: 0 },
  },
};

export const FUNNY_RANDOM_NAMES = [
  'WobbleBob',
  'SoggyNoodle',
  'BonkMaster',
  'BananaFist',
  'DerpKing',
  'JellyLegs',
  'SirTripALot',
  'DizzyDuck',
  'ClumsyCat',
  'TurboPotato',
  'YeetWizard',
  'BoingChef',
];
