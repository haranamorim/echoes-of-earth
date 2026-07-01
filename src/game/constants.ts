import type { SceneId } from './types';

export const LEG_DURATION = 30;
export const MAX_HEARTS = 5;
export const FUEL_MAX = 100;
export const FUEL_DRAIN_PER_SEC = 2.2;
export const BATTERY_FUEL = 22;
export const FRAGMENT_FUEL = 8;
export const BATTERIES_REQUIRED = 3;

export const PALETTES: Record<string, { bg: number; fog: number; accent: number; ground: number }> = {
  space: { bg: 0x121212, fog: 0x121212, accent: 0x8899ff, ground: 0x2a2a3a },
  halley: { bg: 0x0e1a28, fog: 0x1a3048, accent: 0x7ec8e3, ground: 0x9ab4c8 },
  mars: { bg: 0x2a1208, fog: 0x4a2010, accent: 0xff8844, ground: 0xc45c2a },
  moon: { bg: 0x1a1a22, fog: 0x2a2a35, accent: 0xc8d0e8, ground: 0x888898 },
  earth: { bg: 0x1a1408, fog: 0x3a2a18, accent: 0x8a6a40, ground: 0x5a4030 },
  cave: { bg: 0x0a0a0a, fog: 0x121212, accent: 0x66cc88, ground: 0x2a2218 },
};

export const ORB_COLORS = {
  water: 0x44aaff,
  fire: 0xff6633,
  moon: 0xaaffcc,
  earth: 0x66cc88,
};

export const MISSION_TEXT: Partial<Record<SceneId, string>> = {
  spaceship_hub: 'Answer the Earth signal. Reach Halley Comet.',
  hub_halley: 'Collect the Waterstone. Gather fuel. Continue to Mars.',
  hub_mars: 'Collect the Fire Stone. Gather fuel. Continue to the Moon.',
  hub_moon: 'Collect the Moonstone. Gather fuel. Return to Earth.',
  earth_walk: 'Follow the light. Restore what was lost.',
  cave_ritual: 'Place the Orbs. Begin again.',
};

export const HUB_ORB: Partial<Record<SceneId, 'water' | 'fire' | 'moon' | 'earth'>> = {
  hub_halley: 'water',
  hub_mars: 'fire',
  hub_moon: 'moon',
  earth_walk: 'earth',
};

export const CHECKPOINT: Partial<Record<SceneId, SceneId>> = {
  leg_01_asteroids: 'spaceship_hub',
  leg_02_blackholes: 'hub_halley',
  leg_03_solarflares: 'hub_mars',
  leg_04_debris: 'hub_moon',
};

export const NEXT_SCENE: Partial<Record<SceneId, SceneId>> = {
  spaceship_hub: 'leg_01_asteroids',
  leg_01_asteroids: 'hub_halley',
  hub_halley: 'leg_02_blackholes',
  leg_02_blackholes: 'hub_mars',
  hub_mars: 'leg_03_solarflares',
  leg_03_solarflares: 'hub_moon',
  hub_moon: 'leg_04_debris',
  leg_04_debris: 'earth_walk',
  earth_walk: 'cave_ritual',
  cave_ritual: 'ending',
};

export const PALETTE_KEY: Partial<Record<SceneId, keyof typeof PALETTES>> = {
  spaceship_hub: 'space',
  leg_01_asteroids: 'space',
  hub_halley: 'halley',
  leg_02_blackholes: 'halley',
  hub_mars: 'mars',
  leg_03_solarflares: 'mars',
  hub_moon: 'moon',
  leg_04_debris: 'moon',
  earth_land: 'earth',
  earth_walk: 'earth',
  cave_ritual: 'cave',
};
