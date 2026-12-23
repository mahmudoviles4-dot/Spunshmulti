import type { MapDefinition, MapId, MapPlatformDef } from './types.ts';

function buildHexGrid(
  prefix: string,
  radius: number,
  y: number,
  tileSize: number,
  gap: number,
  colors: string[],
): MapPlatformDef[] {
  const out: MapPlatformDef[] = [];
  let idx = 0;
  for (let gx = -radius; gx <= radius; gx++) {
    for (let gz = -radius; gz <= radius; gz++) {
      if (Math.hypot(gx, gz) <= radius + 0.35) {
        out.push({
          id: `${prefix}_${idx++}`,
          x: gx * (tileSize + gap),
          y,
          z: gz * (tileSize + gap),
          sx: tileSize,
          sy: 0.8,
          sz: tileSize,
          kind: 'disappear',
          color: colors[(Math.abs(gx) + Math.abs(gz)) % colors.length],
        });
      }
    }
  }
  return out;
}

export const MAPS: Record<MapId, MapDefinition> = {
  'crazy-park': {
    id: 'crazy-park',
    name: 'Crazy Park',
    subtitle: 'Rotating discs · Swinging hammers · Moving bridges',
    accentColor: '#2EC4B6',
    skyTop: '#38BDF8',
    skyHorizon: '#BAE6FD',
    fogColor: '#BAE6FD',
    fogNear: 55,
    fogFar: 170,
    waterLevel: -8,
    killY: -12,
    defaultSlippery: false,
    spawnPoints: [
      { x: -3.5, y: 2.2, z: 3.5 },
      { x: 3.5, y: 2.2, z: 3.5 },
      { x: -3.5, y: 2.2, z: -3.5 },
      { x: 3.5, y: 2.2, z: -3.5 },
    ],
    raceFinish: { x: 0, y: 2.5, z: -42 },
    raceCheckpoints: [
      { x: 0, y: 1.5, z: -15 },
      { x: 0, y: 1.5, z: -29 },
    ],
    itemSpawns: [
      { x: -8, y: 1.4, z: 0 },
      { x: 8, y: 1.4, z: 0 },
      { x: 0, y: 1.4, z: 8.5 },
      { x: 0, y: 1.4, z: -8.5 },
      { x: -15, y: 1.4, z: -6 },
      { x: 15, y: 1.4, z: 6 },
    ],
    orbSpawns: [
      { x: 0, y: 1.6, z: 0 },
      { x: -9, y: 1.6, z: 8 },
      { x: 9, y: 1.6, z: 8 },
      { x: -9, y: 1.6, z: -8 },
      { x: 9, y: 1.6, z: -8 },
      { x: 0, y: 3.5, z: -16 },
      { x: -15, y: 2.2, z: 0 },
      { x: 15, y: 2.2, z: 0 },
    ],
    trapButtons: [
      { x: -6, y: 0.7, z: 6 },
      { x: 6, y: 0.7, z: -6 },
    ],
    platforms: [
      // Central rotating turntable
      { id: 'park_center', x: 0, y: 0, z: 0, sx: 14, sy: 1.2, sz: 14, kind: 'rotate', shape: 'cylinder', color: '#FFD166', rotSpeed: 0.35 },
      // 4 outer solid park islands
      { id: 'park_south', x: 0, y: 0, z: 14, sx: 15, sy: 1.2, sz: 9, kind: 'solid', color: '#52B788' },
      { id: 'park_north', x: 0, y: 0, z: -14, sx: 15, sy: 1.2, sz: 9, kind: 'solid', color: '#52B788' },
      { id: 'park_west', x: -14.5, y: 0, z: 0, sx: 10, sy: 1.2, sz: 14, kind: 'solid', color: '#74C69D' },
      { id: 'park_east', x: 14.5, y: 0, z: 0, sx: 10, sy: 1.2, sz: 14, kind: 'solid', color: '#74C69D' },
      // Corner bounce pads
      { id: 'park_bounce_sw', x: -11, y: 0.2, z: 10.5, sx: 4.5, sy: 0.8, sz: 4.5, kind: 'bounce', color: '#FF5A5F', bouncePower: 17 },
      { id: 'park_bounce_se', x: 11, y: 0.2, z: 10.5, sx: 4.5, sy: 0.8, sz: 4.5, kind: 'bounce', color: '#FF5A5F', bouncePower: 17 },
      { id: 'park_bounce_nw', x: -11, y: 0.2, z: -10.5, sx: 4.5, sy: 0.8, sz: 4.5, kind: 'bounce', color: '#00B4D8', bouncePower: 17 },
      { id: 'park_bounce_ne', x: 11, y: 0.2, z: -10.5, sx: 4.5, sy: 0.8, sz: 4.5, kind: 'bounce', color: '#00B4D8', bouncePower: 17 },
      // Moving bridges for race / flanking
      { id: 'park_bridge_1', x: 0, y: 0.2, z: -22.5, sx: 7.5, sy: 0.9, sz: 7.5, kind: 'moving', color: '#FF9F1C', moveAxis: 'x', moveAmp: 5.5, moveSpeed: 1.25, movePhase: 0 },
      { id: 'park_bridge_2', x: 0, y: 0.6, z: -31, sx: 8.5, sy: 0.9, sz: 7.5, kind: 'moving', color: '#E71D36', moveAxis: 'x', moveAmp: 6, moveSpeed: 1.5, movePhase: 2.1 },
      { id: 'park_finish', x: 0, y: 1, z: -41.5, sx: 14, sy: 1.2, sz: 10, kind: 'finish', color: '#FDE047' },
      // Side crumble tiles for extra chaos
      { id: 'park_crumble_1', x: -15, y: 0.2, z: 10, sx: 3.6, sy: 0.7, sz: 3.6, kind: 'disappear', color: '#C084FC' },
      { id: 'park_crumble_2', x: 15, y: 0.2, z: 10, sx: 3.6, sy: 0.7, sz: 3.6, kind: 'disappear', color: '#C084FC' },
    ],
    obstacles: [
      { id: 'park_hammer_1', kind: 'hammer', x: 0, y: 3.2, z: 0, sx: 11, sy: 1.2, sz: 1.2, speed: 1.45, phase: 0, color: '#FF5A5F' },
      { id: 'park_hammer_2', kind: 'hammer', x: 0, y: 2.6, z: -14, sx: 10, sy: 1.2, sz: 1.2, speed: -1.8, phase: 1.4, color: '#FFB703' },
      { id: 'park_hammer_3', kind: 'hammer', x: -14.5, y: 2.6, z: 0, sx: 8, sy: 1.2, sz: 1.2, speed: 1.6, phase: 2.2, color: '#8B5CF6' },
      { id: 'park_hammer_4', kind: 'hammer', x: 14.5, y: 2.6, z: 0, sx: 8, sy: 1.2, sz: 1.2, speed: -1.6, phase: 0.7, color: '#00B4D8' },
      { id: 'park_inflatable_1', kind: 'inflatable', x: 0, y: 1.8, z: -26.5, sx: 2.6, sy: 3.2, sz: 2.6, speed: 2.1, phase: 0, color: '#FF70A6' },
    ],
  },

  'supermarket-chaos': {
    id: 'supermarket-chaos',
    name: 'Supermarket Chaos',
    subtitle: 'Slippery floors · Shopping carts · Moving shelves',
    accentColor: '#FFB703',
    skyTop: '#CBD5E1',
    skyHorizon: '#F1F5F9',
    fogColor: '#E2E8F0',
    fogNear: 50,
    fogFar: 130,
    waterLevel: -8,
    killY: -12,
    defaultSlippery: true,
    spawnPoints: [
      { x: -4, y: 2.2, z: 8 },
      { x: 4, y: 2.2, z: 8 },
      { x: -4, y: 2.2, z: 2 },
      { x: 4, y: 2.2, z: 2 },
    ],
    raceFinish: { x: 0, y: 2.2, z: -40 },
    raceCheckpoints: [
      { x: 0, y: 1.4, z: -12 },
      { x: 0, y: 1.4, z: -26 },
    ],
    itemSpawns: [
      { x: -9, y: 1.4, z: 6 },
      { x: 9, y: 1.4, z: 6 },
      { x: 0, y: 1.4, z: -2 },
      { x: -10, y: 1.4, z: -10 },
      { x: 10, y: 1.4, z: -10 },
      { x: 0, y: 1.4, z: -22 },
    ],
    orbSpawns: [
      { x: -11, y: 1.6, z: 10 },
      { x: 11, y: 1.6, z: 10 },
      { x: 0, y: 1.6, z: 0 },
      { x: -11, y: 1.6, z: -8 },
      { x: 11, y: 1.6, z: -8 },
      { x: 0, y: 1.6, z: -16 },
      { x: -6, y: 1.6, z: -24 },
      { x: 6, y: 1.6, z: -24 },
    ],
    trapButtons: [
      { x: -8, y: 0.7, z: 0 },
      { x: 8, y: 0.7, z: -14 },
    ],
    platforms: [
      { id: 'mkt_main', x: 0, y: 0, z: 2, sx: 28, sy: 1.2, sz: 24, kind: 'slippery', color: '#E2E8F0' },
      { id: 'mkt_spill_l', x: -7, y: 0.08, z: -2, sx: 7, sy: 1.2, sz: 7, kind: 'slippery', color: '#7DD3FC' },
      { id: 'mkt_spill_r', x: 7, y: 0.08, z: 5, sx: 7, sy: 1.2, sz: 7, kind: 'slippery', color: '#FDE68A' },
      { id: 'mkt_belt_1', x: 0, y: 0, z: -15.5, sx: 14, sy: 1.2, sz: 10, kind: 'conveyor', color: '#475569', conveyorVx: 0, conveyorVz: 4.5 },
      { id: 'mkt_mid', x: 0, y: 0, z: -26, sx: 24, sy: 1.2, sz: 11, kind: 'solid', color: '#F8FAFC' },
      { id: 'mkt_door_pad', x: 0, y: 0.1, z: -34, sx: 10, sy: 1.1, sz: 6, kind: 'solid', color: '#38BDF8' },
      { id: 'mkt_finish', x: 0, y: 0.4, z: -41, sx: 15, sy: 1.2, sz: 9, kind: 'finish', color: '#22C55E' },
    ],
    obstacles: [
      { id: 'mkt_cart_1', kind: 'cart', x: -10, y: 1.2, z: 5, sx: 1.8, sy: 1.6, sz: 2.8, speed: 1.4, phase: 0, dirX: 1, dirZ: 0, amp: 9.5, color: '#EF4444' },
      { id: 'mkt_cart_2', kind: 'cart', x: 10, y: 1.2, z: -1, sx: 1.8, sy: 1.6, sz: 2.8, speed: 1.75, phase: 1.9, dirX: -1, dirZ: 0, amp: 9.5, color: '#3B82F6' },
      { id: 'mkt_shelf_1', kind: 'shelf', x: -5, y: 2.2, z: -15, sx: 7.5, sy: 3.4, sz: 2.0, speed: 1.15, phase: 0, amp: 4.5, color: '#F59E0B' },
      { id: 'mkt_shelf_2', kind: 'shelf', x: 5, y: 2.2, z: -26, sx: 8.5, sy: 3.4, sz: 2.0, speed: 1.35, phase: 2.3, amp: 5.5, color: '#10B981' },
      { id: 'mkt_door_l', kind: 'door', x: -3.5, y: 2.2, z: -33.5, sx: 5.5, sy: 3.8, sz: 0.9, speed: 1.8, phase: 0, dirX: 1, amp: 2.6, color: '#0EA5E9' },
      { id: 'mkt_door_r', kind: 'door', x: 3.5, y: 2.2, z: -33.5, sx: 5.5, sy: 3.8, sz: 0.9, speed: 1.8, phase: 0, dirX: -1, amp: 2.6, color: '#0EA5E9' },
      { id: 'mkt_prod_1', kind: 'product', x: -4, y: 4.5, z: 2, sx: 2.0, sy: 2.0, sz: 2.0, speed: 1.1, phase: 0.2, color: '#FF5A5F' },
      { id: 'mkt_prod_2', kind: 'product', x: 4, y: 4.5, z: -6, sx: 2.0, sy: 2.0, sz: 2.0, speed: 1.3, phase: 1.8, color: '#FDE047' },
    ],
  },

  'crazy-factory': {
    id: 'crazy-factory',
    name: 'Crazy Factory',
    subtitle: 'Conveyor belts · Hydraulic presses · Spinning gears',
    accentColor: '#F97316',
    skyTop: '#1E293B',
    skyHorizon: '#475569',
    fogColor: '#334155',
    fogNear: 48,
    fogFar: 135,
    waterLevel: -9,
    killY: -12,
    defaultSlippery: false,
    spawnPoints: [
      { x: -3.5, y: 2.2, z: 9 },
      { x: 3.5, y: 2.2, z: 9 },
      { x: -3.5, y: 2.2, z: 5 },
      { x: 3.5, y: 2.2, z: 5 },
    ],
    raceFinish: { x: 0, y: 2.4, z: -43 },
    raceCheckpoints: [
      { x: 0, y: 1.5, z: -13 },
      { x: 0, y: 1.5, z: -28 },
    ],
    itemSpawns: [
      { x: -9, y: 1.4, z: 7 },
      { x: 9, y: 1.4, z: 7 },
      { x: 0, y: 1.4, z: -3 },
      { x: -8, y: 1.4, z: -13 },
      { x: 8, y: 1.4, z: -13 },
      { x: 0, y: 1.4, z: -26 },
    ],
    orbSpawns: [
      { x: -8, y: 1.6, z: 8 },
      { x: 8, y: 1.6, z: 8 },
      { x: 0, y: 1.6, z: -1 },
      { x: -7, y: 1.8, z: -11 },
      { x: 7, y: 1.8, z: -11 },
      { x: 0, y: 3.5, z: -21 },
      { x: -6, y: 1.8, z: -31 },
      { x: 6, y: 1.8, z: -31 },
    ],
    trapButtons: [
      { x: -6, y: 0.7, z: 4 },
      { x: 6, y: 0.7, z: -18 },
    ],
    platforms: [
      { id: 'fac_start', x: 0, y: 0, z: 7, sx: 22, sy: 1.2, sz: 10, kind: 'solid', color: '#64748B' },
      { id: 'fac_conv_l', x: -7, y: 0, z: -4, sx: 8, sy: 1.2, sz: 12, kind: 'conveyor', color: '#334155', conveyorVx: 0, conveyorVz: 6.5 },
      { id: 'fac_conv_r', x: 7, y: 0, z: -4, sx: 8, sy: 1.2, sz: 12, kind: 'conveyor', color: '#334155', conveyorVx: 0, conveyorVz: -6.5 },
      { id: 'fac_gear_deck', x: 0, y: 0, z: -15, sx: 22, sy: 1.2, sz: 10, kind: 'solid', color: '#475569' },
      { id: 'fac_launch_l', x: -7.5, y: 0.2, z: -23.5, sx: 6, sy: 0.9, sz: 6, kind: 'bounce', color: '#F97316', bouncePower: 18 },
      { id: 'fac_launch_r', x: 7.5, y: 0.2, z: -23.5, sx: 6, sy: 0.9, sz: 6, kind: 'bounce', color: '#F97316', bouncePower: 18 },
      { id: 'fac_gear_spin', x: 0, y: 0.2, z: -28.5, sx: 13, sy: 1.2, sz: 13, kind: 'rotate', shape: 'cylinder', color: '#F59E0B', rotSpeed: -0.6 },
      { id: 'fac_conv_mid', x: 0, y: 0, z: -3.5, sx: 6, sy: 1.2, sz: 11, kind: 'conveyor', color: '#1E293B', conveyorVx: 6, conveyorVz: 0 },
      { id: 'fac_finish', x: 0, y: 0.8, z: -42.5, sx: 15, sy: 1.2, sz: 9, kind: 'finish', color: '#FACC15' },
    ],
    obstacles: [
      { id: 'fac_press_1', kind: 'press', x: 0, y: 4.5, z: -14, sx: 7.5, sy: 2.2, sz: 6.5, speed: 1.6, phase: 0, color: '#EF4444' },
      { id: 'fac_press_2', kind: 'press', x: -7, y: 4.5, z: -16, sx: 5.5, sy: 2.2, sz: 5.5, speed: 1.9, phase: 2.1, color: '#F97316' },
      { id: 'fac_press_3', kind: 'press', x: 7, y: 4.5, z: -16, sx: 5.5, sy: 2.2, sz: 5.5, speed: 1.9, phase: 4.1, color: '#F97316' },
      { id: 'fac_gear_1', kind: 'gear', x: -5, y: 0.95, z: -13.5, sx: 6, sy: 0.5, sz: 6, speed: 1.5, phase: 0, color: '#FACC15' },
      { id: 'fac_gear_2', kind: 'gear', x: 5, y: 0.95, z: -13.5, sx: 6, sy: 0.5, sz: 6, speed: -1.5, phase: 0.5, color: '#94A3B8' },
      { id: 'fac_fan_1', kind: 'fan', x: -13, y: 2.5, z: -4, sx: 2, sy: 5, sz: 5, speed: 1, phase: 0, dirX: 1, dirZ: 0, color: '#38BDF8' },
      { id: 'fac_fan_2', kind: 'fan', x: 13, y: 2.5, z: -28.5, sx: 2, sy: 5, sz: 5, speed: 1, phase: 1.2, dirX: -1, dirZ: 0, color: '#38BDF8' },
    ],
  },

  'crazy-island': {
    id: 'crazy-island',
    name: 'Crazy Island',
    subtitle: 'Ocean waves · Coconut traps · Moving boats',
    accentColor: '#06B6D4',
    skyTop: '#0EA5E9',
    skyHorizon: '#A5F3FC',
    fogColor: '#A5F3FC',
    fogNear: 55,
    fogFar: 175,
    waterLevel: -2.6,
    killY: -9,
    defaultSlippery: false,
    spawnPoints: [
      { x: -4, y: 2.2, z: 8 },
      { x: 4, y: 2.2, z: 8 },
      { x: -4, y: 2.2, z: 3 },
      { x: 4, y: 2.2, z: 3 },
    ],
    raceFinish: { x: 0, y: 2.2, z: -41 },
    raceCheckpoints: [
      { x: 0, y: 1.6, z: -12 },
      { x: 0, y: 1.6, z: -27 },
    ],
    itemSpawns: [
      { x: -8, y: 1.5, z: 6 },
      { x: 8, y: 1.5, z: 6 },
      { x: 0, y: 1.5, z: 0 },
      { x: -7, y: 1.5, z: -14 },
      { x: 7, y: 1.5, z: -14 },
      { x: 0, y: 1.5, z: -28 },
    ],
    orbSpawns: [
      { x: -9, y: 1.7, z: 8 },
      { x: 9, y: 1.7, z: 8 },
      { x: 0, y: 1.7, z: 2 },
      { x: -10, y: 1.7, z: -5 },
      { x: 10, y: 1.7, z: -5 },
      { x: 0, y: 2.6, z: -14 },
      { x: -6, y: 2.2, z: -26 },
      { x: 6, y: 2.2, z: -26 },
    ],
    trapButtons: [
      { x: -7, y: 0.7, z: 2 },
      { x: 7, y: 0.7, z: -6 },
    ],
    platforms: [
      { id: 'isl_beach', x: 0, y: 0, z: 5, sx: 24, sy: 1.4, sz: 18, kind: 'slippery', color: '#FDE68A' },
      { id: 'isl_center', x: 0, y: 0.2, z: -7, sx: 14, sy: 1.4, sz: 10, kind: 'solid', color: '#FCD34D' },
      { id: 'isl_float_l', x: -11, y: 0.3, z: -16, sx: 7, sy: 1.0, sz: 7, kind: 'bounce', shape: 'cylinder', color: '#FF5A5F', bouncePower: 16 },
      { id: 'isl_float_r', x: 11, y: 0.3, z: -16, sx: 7, sy: 1.0, sz: 7, kind: 'bounce', shape: 'cylinder', color: '#EC4899', bouncePower: 16 },
      { id: 'isl_boat_1', x: 0, y: 0.1, z: -18, sx: 11, sy: 1.1, sz: 6, kind: 'moving', color: '#92400E', moveAxis: 'x', moveAmp: 6.5, moveSpeed: 1.2, movePhase: 0 },
      { id: 'isl_boat_2', x: 0, y: 0.2, z: -28, sx: 11, sy: 1.1, sz: 6.5, kind: 'moving', color: '#B45309', moveAxis: 'x', moveAmp: 7, moveSpeed: 1.45, movePhase: 2.7 },
      { id: 'isl_finish', x: 0, y: 0.6, z: -40.5, sx: 16, sy: 1.5, sz: 11, kind: 'finish', color: '#FDE047' },
    ],
    obstacles: [
      { id: 'isl_coco_1', kind: 'coconut', x: -8, y: 1.4, z: 5, sx: 1.7, sy: 1.7, sz: 1.7, speed: 1.5, phase: 0, dirX: 1, dirZ: 0.3, amp: 10, color: '#78350F' },
      { id: 'isl_coco_2', kind: 'coconut', x: 8, y: 1.4, z: -5, sx: 1.7, sy: 1.7, sz: 1.7, speed: 1.8, phase: 2.0, dirX: -1, dirZ: 0, amp: 8, color: '#78350F' },
      { id: 'isl_inf_1', kind: 'inflatable', x: 0, y: 1.8, z: -7, sx: 3.0, sy: 3.0, sz: 3.0, speed: 1.9, phase: 0.4, color: '#FF70A6' },
      { id: 'isl_inf_2', kind: 'inflatable', x: -5, y: 1.7, z: 5, sx: 2.6, sy: 2.6, sz: 2.6, speed: 2.2, phase: 1.5, color: '#00F5D4' },
      { id: 'isl_inf_3', kind: 'inflatable', x: 5, y: 1.7, z: 5, sx: 2.6, sy: 2.6, sz: 2.6, speed: 2.2, phase: 3.1, color: '#FEE440' },
    ],
  },

  'rooftop-madness': {
    id: 'rooftop-madness',
    name: 'Rooftop Madness',
    subtitle: 'Swinging cranes · Crumbling roofs · Narrow beams',
    accentColor: '#8B5CF6',
    skyTop: '#312E81',
    skyHorizon: '#FB7185',
    fogColor: '#8B5A8E',
    fogNear: 52,
    fogFar: 175,
    waterLevel: -25,
    killY: -13,
    defaultSlippery: false,
    spawnPoints: [
      { x: -3.5, y: 2.2, z: 9 },
      { x: 3.5, y: 2.2, z: 9 },
      { x: -3.5, y: 2.2, z: 5 },
      { x: 3.5, y: 2.2, z: 5 },
    ],
    raceFinish: { x: 0, y: 3.2, z: -42 },
    raceCheckpoints: [
      { x: 0, y: 1.8, z: -12 },
      { x: 0, y: 2.2, z: -27 },
    ],
    itemSpawns: [
      { x: -7, y: 1.4, z: 7 },
      { x: 7, y: 1.4, z: 7 },
      { x: 0, y: 1.4, z: -1 },
      { x: -9, y: 1.4, z: -12 },
      { x: 9, y: 1.4, z: -12 },
      { x: 0, y: 2.0, z: -27 },
    ],
    orbSpawns: [
      { x: -7, y: 1.7, z: 6 },
      { x: 7, y: 1.7, z: 6 },
      { x: 0, y: 1.7, z: -3 },
      { x: -8, y: 1.8, z: -12 },
      { x: 8, y: 1.8, z: -12 },
      { x: 0, y: 2.8, z: -20 },
      { x: -5, y: 2.6, z: -29 },
      { x: 5, y: 2.6, z: -29 },
    ],
    trapButtons: [
      { x: -6, y: 0.7, z: 4 },
      { x: 6, y: 0.7, z: -12 },
    ],
    platforms: [
      { id: 'roof_start', x: 0, y: 0, z: 7, sx: 20, sy: 1.6, sz: 11, kind: 'solid', color: '#475569' },
      // Narrow beams bridging gaps
      { id: 'roof_beam_l', x: -6, y: 0.1, z: -3, sx: 2.8, sy: 0.8, sz: 10, kind: 'bridge', color: '#F59E0B' },
      { id: 'roof_beam_r', x: 6, y: 0.1, z: -3, sx: 2.8, sy: 0.8, sz: 10, kind: 'bridge', color: '#F59E0B' },
      { id: 'roof_mid_bounce', x: 0, y: 0.2, z: -3, sx: 4.5, sy: 0.8, sz: 4.5, kind: 'bounce', color: '#EC4899', bouncePower: 17.5 },
      { id: 'roof_tower_2', x: 0, y: 0.4, z: -12.5, sx: 22, sy: 1.6, sz: 10, kind: 'solid', color: '#334155' },
      // Crumbling glass skylight tiles
      { id: 'roof_glass_1', x: -6.5, y: 0.7, z: -22, sx: 4.6, sy: 0.7, sz: 4.6, kind: 'disappear', color: '#38BDF8' },
      { id: 'roof_glass_2', x: 0, y: 0.7, z: -22, sx: 4.6, sy: 0.7, sz: 4.6, kind: 'disappear', color: '#38BDF8' },
      { id: 'roof_glass_3', x: 6.5, y: 0.7, z: -22, sx: 4.6, sy: 0.7, sz: 4.6, kind: 'disappear', color: '#38BDF8' },
      // Moving crane platform
      { id: 'roof_crane_deck', x: 0, y: 1.1, z: -31, sx: 11, sy: 1.0, sz: 8, kind: 'moving', color: '#FACC15', moveAxis: 'x', moveAmp: 7, moveSpeed: 1.35, movePhase: 0.4 },
      { id: 'roof_finish', x: 0, y: 1.8, z: -41.5, sx: 16, sy: 1.6, sz: 10, kind: 'finish', color: '#A855F7' },
    ],
    obstacles: [
      { id: 'roof_crane_1', kind: 'crane', x: 0, y: 3.1, z: -12.5, sx: 13, sy: 1.3, sz: 1.4, speed: 1.25, phase: 0, color: '#FACC15' },
      { id: 'roof_fan_1', kind: 'fan', x: -13.5, y: 2.8, z: -12.5, sx: 2, sy: 5, sz: 5, speed: 1, phase: 0, dirX: 1, dirZ: 0, color: '#38BDF8' },
      { id: 'roof_fan_2', kind: 'fan', x: 13.5, y: 2.8, z: -22, sx: 2, sy: 5, sz: 5, speed: 1, phase: 0.9, dirX: -1, dirZ: 0, color: '#FB7185' },
      { id: 'roof_crane_2', kind: 'crane', x: 0, y: 3.6, z: -31, sx: 10, sy: 1.3, sz: 1.4, speed: -1.65, phase: 1.7, color: '#F97316' },
    ],
  },
};

export const MAP_LIST: MapDefinition[] = [
  MAPS['crazy-park'],
  MAPS['supermarket-chaos'],
  MAPS['crazy-factory'],
  MAPS['crazy-island'],
  MAPS['rooftop-madness'],
];

/**
 * In Don't Fall mode, we dynamically add a generous hexagonal-style grid of
 * disappearing tiles on top of the selected map theme so every map supports it.
 */
export function getMapPlatformsForMode(mapId: MapId, mode: string): MapPlatformDef[] {
  const map = MAPS[mapId];
  if (mode === 'dont-fall') {
    const palette =
      mapId === 'crazy-park'
        ? ['#52B788', '#FFD166', '#2EC4B6', '#FF9F1C']
        : mapId === 'supermarket-chaos'
          ? ['#38BDF8', '#FDE047', '#F8FAFC', '#FB7185']
          : mapId === 'crazy-factory'
            ? ['#F97316', '#FACC15', '#64748B', '#94A3B8']
            : mapId === 'crazy-island'
              ? ['#FDE68A', '#22D3EE', '#FF70A6', '#34D399']
              : ['#A855F7', '#38BDF8', '#FB7185', '#FACC15'];
    return [
      ...buildHexGrid('df_top', 3, 2.2, 4.1, 0.35, palette),
      ...buildHexGrid('df_low', 3, -3.5, 4.1, 0.35, palette.slice().reverse()),
    ];
  }
  return map.platforms;
}
