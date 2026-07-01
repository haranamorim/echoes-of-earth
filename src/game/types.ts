export type SceneId =
  | 'start_screen'
  | 'spaceship_hub'
  | 'leg_01_asteroids'
  | 'hub_halley'
  | 'leg_02_blackholes'
  | 'hub_mars'
  | 'leg_03_solarflares'
  | 'hub_moon'
  | 'leg_04_debris'
  | 'earth_land'
  | 'earth_walk'
  | 'cave_ritual'
  | 'ending';

export type SceneMode = 'menu' | 'hub' | 'travel' | 'walk' | 'ritual' | 'cinematic';

export interface Pickup {
  id: string;
  x: number;
  z: number;
  kind: 'battery' | 'fragment' | 'orb' | 'strawberry' | 'metal' | 'fuel' | 'rocket' | 'heart';
  orbType?: 'water' | 'fire' | 'moon' | 'earth';
  collected: boolean;
}

export interface Hazard {
  id: string;
  x: number;
  z: number;
  vx: number;
  vz: number;
  radius: number;
  kind: 'asteroid' | 'blackhole' | 'flare' | 'debris';
  telegraph?: number;
  active?: boolean;
}

export interface Gate {
  x: number;
  z: number;
  open: boolean;
}

export interface GameFlags {
  orbs: { water: boolean; fire: boolean; moon: boolean; earth: boolean };
  batteriesThisHub: number;
  ritualStep: number;
  landingHits: number;
}

export interface PlayerState {
  x: number;
  z: number;
  vx: number;
  vz: number;
}

export interface Projectile {
  id: string;
  x: number;
  z: number;
  vx: number;
  vz: number;
  age: number;
  life: number;
}

export interface AlienUFO {
  id: string;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  targetX: number;
  targetZ: number;
  anim: number;
}
