import * as THREE from 'three';
import {
  BATTERIES_REQUIRED,
  BATTERY_FUEL,
  CHECKPOINT,
  FUEL_DRAIN_PER_SEC,
  FUEL_MAX,
  HUB_ORB,
  LEG_DURATION,
  MAX_HEARTS,
  MISSION_TEXT,
  NEXT_SCENE,
} from './constants';
import { AudioManager } from './audio';
import { Input } from './input';
import { SceneManager } from './SceneManager';
import type { GameFlags, Hazard, Pickup, PlayerState, SceneId, SceneMode } from './types';
import { UI } from './UI';

let hazardId = 0;
let pickupId = 0;

function hid(): string {
  return `h${hazardId++}`;
}
function pid(): string {
  return `p${pickupId++}`;
}

export class Game {
  private input = new Input();
  private audio = new AudioManager();
  private world: SceneManager;
  private ui: UI;

  scene: SceneId = 'start_screen';
  mode: SceneMode = 'menu';
  paused = false;
  relicModalShowing = false;

  player: PlayerState = { x: 0, z: 0, vx: 0, vz: 0 };
  private isSphericalWorld = false;
  private spherePos = new THREE.Vector3(0, 0, 12); // player pos in 3D on sphere surface
  hearts = MAX_HEARTS;
  fuel = FUEL_MAX;
  flags: GameFlags = {
    orbs: { water: false, fire: false, moon: false },
    batteriesThisHub: 0,
    ritualStep: 0,
    landingHits: 0,
  };

  pickups: Pickup[] = [];
  hazards: Hazard[] = [];
  gate = { x: 0, z: -14, open: false };

  legTimer = 0;
  legProgress = 0;
  invuln = 0;
  cinematicTimer = 0;
  ritualTimer = 0;
  walkTargetZ = -25;
  spawnTimer = 0;
  fuelSpawnTimer = 0;
  flareCycle = 0;
  fuelLowWarned = false;
  speedBoostTimer = 0;
  speedBoostDuration = 4;

  private last = performance.now();

  constructor(ui: UI, canvas: HTMLCanvasElement) {
    this.world = new SceneManager(canvas);
    this.ui = ui;
    this.ui.setSceneManager(this.world);
    this.bindUI();
  }

  private bindUI(): void {
    document.getElementById('btn-start')!.addEventListener('click', () => this.startGame());
    document.getElementById('btn-replay')!.addEventListener('click', () => this.replay());
    document.getElementById('btn-menu')!.addEventListener('click', () => this.toggleMenu());
    // Both close-button and Resume button close the menu
    document.getElementById('btn-resume')!.addEventListener('click',  () => this.closeMenu());
    document.getElementById('btn-resume2')!.addEventListener('click', () => this.closeMenu());
    document.getElementById('btn-home')!.addEventListener('click', () => {
      this.paused = false;
      this.ui.toggleMenu(false);
      this.replay();
    });
    document.getElementById('btn-relic-close')!.addEventListener('click', () => {
      this.relicModalShowing = false;
      this.ui.hideRelicModal();
    });
    document.getElementById('btn-start-over')!.addEventListener('click', () => {
      this.paused = false;
      this.ui.toggleMenu(false);
      this.flags = { orbs: { water: false, fire: false, moon: false }, batteriesThisHub: 0, ritualStep: 0, landingHits: 0 };
      this.hearts = MAX_HEARTS;
      this.fuel = FUEL_MAX;
      this.goTo('spaceship_hub');
    });
  }

  private closeMenu(): void {
    if (!this.paused) return;
    this.paused = false;
    this.ui.toggleMenu(false);
  }

  startGame(): void {
    this.audio.resume();
    this.ui.showGame();
    this.audio.signal();
    this.audio.playBackgroundMusic('exploration');
    this.goTo('spaceship_hub');
  }

  replay(): void {
    this.flags = {
      orbs: { water: false, fire: false, moon: false },
      batteriesThisHub: 0,
      ritualStep: 0,
      landingHits: 0,
    };
    this.hearts = MAX_HEARTS;
    this.fuel = FUEL_MAX;
    this.ui.showStart();
    this.scene = 'start_screen';
    this.mode = 'menu';
    this.ui.endingScreen.classList.add('hidden');
    this.audio.stopBackgroundMusic();
  }

  toggleMenu(): void {
    if (this.scene === 'start_screen' || this.scene === 'ending') return;
    this.paused = !this.paused;
    if (this.paused) {
      this.world.initRelicPreviews();
      this.updateGoals();
    }
    this.ui.toggleMenu(this.paused, this.flags.orbs);
  }

  private goTo(scene: SceneId): void {
    this.scene = scene;
    this.player = { x: 0, z: 0, vx: 0, vz: 0 };
    this.isSphericalWorld = false;
    this.pickups = [];
    this.hazards = [];
    this.gate = { x: 0, z: -14, open: false };
    this.invuln = 0;
    this.legTimer = 0;
    this.legProgress = 0;
    this.spawnTimer = 0;
    this.fuelSpawnTimer = 0;
    this.flareCycle = 0;
    this.fuelLowWarned = false;
    this.speedBoostTimer = 0;
    this.flags.batteriesThisHub = 0;
    this.world.setPalette(scene);

    if (scene === 'spaceship_hub') {
      this.mode = 'hub';
      this.fuel = FUEL_MAX;
      this.hearts = MAX_HEARTS;
      this.world.setGround(60, true);
      this.world.setWalkMode(true);
      this.setupHub('space', false);
      this.pickups.push({
        id: pid(),
        x: -2,
        z: -4,
        kind: 'battery',
        collected: false,
      });
      this.gate.open = false;
      this.ui.setMission(MISSION_TEXT.spaceship_hub ?? '');
      this.ui.setLocation('Spaceship Hub');
    } else if (scene.startsWith('hub_')) {
      this.mode = 'hub';
      this.fuel = FUEL_MAX;
      this.hearts = MAX_HEARTS;
      this.isSphericalWorld = false;
      this.world.setSphericalWorld(scene);
      this.world.setWalkMode(true);
      this.world.setGround(60, true);
      const orb = HUB_ORB[scene];
      this.setupHub(scene.replace('hub_', ''), true, orb);
      this.ui.setMission(MISSION_TEXT[scene] ?? '');
      const hubNames: Record<string, string> = {
        hub_halley: "Halley's Comet",
        hub_mars: 'Mars',
        hub_moon: 'The Moon',
      };
      this.ui.setLocation(hubNames[scene] || scene);
    } else if (scene.startsWith('leg_')) {
      this.mode = 'travel';
      this.isSphericalWorld = false;
      this.world.setGround(120, false);
      this.world.setWalkMode(false);
      this.hearts = MAX_HEARTS;
      this.ui.setMission('Navigate the corridor. Survive 30 seconds.');
      const legNames: Record<string, string> = {
        leg_01_asteroids: 'Asteroid Field',
        leg_02_blackholes: 'Black Hole Sector',
        leg_03_solarflares: 'Solar Flare Zone',
        leg_04_debris: 'Debris Belt',
      };
      this.ui.setLocation(legNames[scene] || 'Space Transit');
      if (scene === 'leg_02_blackholes') {
        for (let i = 0; i < 3; i++) {
          this.hazards.push({
            id: hid(),
            x: -4 + i * 4,
            z: -10 - i * 12,
            vx: 0,
            vz: 0,
            radius: 1.8,
            kind: 'blackhole',
          });
        }
      }
    } else if (scene === 'earth_land') {
      this.mode = 'cinematic';
      this.cinematicTimer = 4;
      this.world.setWalkMode(true);
      this.world.setGround(60, true);
      this.world.setPalette('earth_land');
      this.ui.setLocation('Earth Landing');
    } else if (scene === 'earth_walk') {
      this.mode = 'walk';
      this.world.setWalkMode(true);
      this.world.setGround(80, true);
      this.player.z = 4;
      this.walkTargetZ = -22;
      this.ui.setMission(MISSION_TEXT.earth_walk ?? '');
      this.ui.setLocation('Earth Surface');
    } else if (scene === 'cave_ritual') {
      this.mode = 'ritual';
      this.ritualTimer = 0;
      this.flags.ritualStep = 0;
      this.world.setWalkMode(true);
      this.world.setGround(30, true);
      this.world.setSprout(0.3);
      this.player.z = 3;
      this.ui.setMission(MISSION_TEXT.cave_ritual ?? '');
      this.ui.setLocation('The Sacred Grove');
    } else if (scene === 'ending') {
      this.mode = 'menu';
      this.ui.showEnding();
      this.audio.signal();
      this.audio.playBackgroundMusic('ending');
      return;
    }

    this.updateGoals();
    this.ui.renderHearts(this.hearts);
    this.ui.renderOrbs(this.flags.orbs, false);
    this.ui.setFuel((this.fuel / FUEL_MAX) * 100);
  }

  private setupHub(
    _theme: string,
    withOrb: boolean,
    orbType?: 'water' | 'fire' | 'moon',
  ): void {
    for (let i = 0; i < BATTERIES_REQUIRED; i++) {
      this.pickups.push({
        id: pid(),
        x: -2 + i * 2,
        z: -3 - i * 2,
        kind: 'battery',
        collected: false,
      });
    }
    this.pickups.push({ id: pid(), x: 3, z: -6, kind: 'fragment', collected: false });
    this.pickups.push({ id: pid(), x: -3, z: -8, kind: 'fragment', collected: false });
    if (withOrb && orbType) {
      this.pickups.push({
        id: pid(),
        x: 0,
        z: -12,
        kind: 'orb',
        orbType,
        collected: false,
      });
    }
    this.gate = { x: 0, z: -16, open: false };
  }

  private updateGoals(): void {
    const goals: string[] = [];
    if (this.mode === 'hub') {
      const orb = HUB_ORB[this.scene as SceneId];
      if (orb) {
        goals.push(`Collect ${orb === 'water' ? 'Waterstone' : orb === 'fire' ? 'Fire Stone' : 'Moonstone'}`);
      }
      const battRequired = this.scene === 'spaceship_hub' ? 1 : BATTERIES_REQUIRED;
      goals.push(
        battRequired === 1
          ? 'Collect starter fuel cell'
          : `Collect ${battRequired} batteries`,
      );
      goals.push('Reach departure gate');
    } else if (this.mode === 'travel') {
      goals.push('Survive 30 seconds');
      goals.push('Avoid hazards');
      goals.push('Keep fuel above zero');
    } else if (this.mode === 'walk') {
      goals.push('Follow the guiding light');
      goals.push('Reach the cave');
    }
    this.ui.setGoals(goals);
  }

  private getSignalStrength(): number {
    const BASE: Partial<Record<SceneId, number>> = {
      spaceship_hub:      0.05,
      leg_01_asteroids:   0.05,
      hub_halley:         0.25,
      leg_02_blackholes:  0.25,
      hub_mars:           0.5,
      leg_03_solarflares: 0.5,
      hub_moon:           0.75,
      leg_04_debris:      0.75,
      earth_land:         1.0,
      earth_walk:         1.0,
      cave_ritual:        1.0,
    };
    const NEXT_STR: Partial<Record<SceneId, number>> = {
      leg_01_asteroids:   0.25,
      leg_02_blackholes:  0.5,
      leg_03_solarflares: 0.75,
      leg_04_debris:      1.0,
    };
    const base = BASE[this.scene] ?? 0;
    const nextStr = NEXT_STR[this.scene];
    return nextStr !== undefined ? base + (nextStr - base) * this.legProgress : base;
  }

  private failTravel(): void {
    const cp = CHECKPOINT[this.scene] ?? 'spaceship_hub';
    this.ui.showToast('Signal lost — returning to last stop');
    this.goTo(cp);
  }

  private hit(): void {
    if (this.invuln > 0) return;
    this.hearts--;
    this.invuln = 1.2;
    if (this.scene === 'leg_04_debris') this.flags.landingHits++;
    this.audio.hit();
    this.ui.flashHit();
    this.world.setHitFlash(1.2);
    this.ui.renderHearts(this.hearts);
    this.player.vx *= -0.3;
    this.player.vz *= -0.3;
    if (this.hearts <= 0) {
      if (this.mode === 'travel') {
        this.hearts = MAX_HEARTS;
        this.failTravel();
      } else {
        this.hearts = MAX_HEARTS;
      }
    }
  }

  private collect(p: Pickup): void {
    if (p.collected) return;
    p.collected = true;
    if (p.kind === 'battery') {
      this.fuel = Math.min(FUEL_MAX, this.fuel + BATTERY_FUEL);
      this.flags.batteriesThisHub++;
      this.audio.collect();
      if (this.scene === 'spaceship_hub' && this.flags.batteriesThisHub === 1) {
        this.ui.showToast('Fuel cell collected — gate unlocked');
      }
    } else if (p.kind === 'fragment') {
      this.speedBoostTimer = this.speedBoostDuration;
      this.audio.collect();
      this.ui.showToast('Speed Boost activated!');
    } else if (p.kind === 'orb' && p.orbType) {
      this.flags.orbs[p.orbType] = true;
      this.audio.orb();
      this.relicModalShowing = true;
      this.ui.showRelicModal(p.orbType);
    }
    this.ui.setFuel((this.fuel / FUEL_MAX) * 100);
    this.ui.renderOrbs(this.flags.orbs, false);
    this.checkGate();
    if (this.paused) this.updateGoals();
  }

  private checkGate(): void {
    const orbNeeded = HUB_ORB[this.scene as SceneId];
    const hasOrb = !orbNeeded || this.flags.orbs[orbNeeded];
    const battRequired = this.scene === 'spaceship_hub' ? 1 : BATTERIES_REQUIRED;
    if (this.flags.batteriesThisHub >= battRequired && hasOrb) {
      if (!this.gate.open) {
        this.gate.open = true;
        this.audio.gateUnlock();
        this.ui.showToast('Departure gate unlocked');
      }
    }
  }

  private tryPickup(): void {
    for (const p of this.pickups) {
      if (p.collected) continue;
      const d = Math.hypot(p.x - this.player.x, p.z - this.player.z);
      const range = p.kind === 'orb' ? 1.8 : 1.2;
      if (d < range) this.collect(p);
    }
  }

  private tryGate(): void {
    if (!this.gate.open) return;
    const d = Math.hypot(this.gate.x - this.player.x, this.gate.z - this.player.z);
    if (d < 1.5) {
      const next = NEXT_SCENE[this.scene];
      if (next) this.goTo(next);
    }
  }

  private updateMovement(dt: number, accel: number, maxSpeed: number, friction: number): void {
    const raw = this.input.getAxis();
    const speedBoost = this.speedBoostTimer > 0 ? 1.6 : 1.0;
    const boostedAccel = accel * speedBoost;
    const boostedMaxSpeed = maxSpeed * speedBoost;

    if (this.isSphericalWorld) {
      this.updateSphericalMovement(dt, boostedAccel, boostedMaxSpeed, friction, raw);
    } else {
      // Flat world movement
      // X-axis boosted 2.1× for snappier left/right feel
      // Y-axis (forward) boosted 1.4× for faster forward movement
      this.player.vx += raw.x * boostedAccel * 2.1 * dt;
      this.player.vz += raw.y * boostedAccel * 1.4 * dt;
      const speed = Math.hypot(this.player.vx, this.player.vz);
      const fwdSpeed = Math.abs(this.player.vz);
      const fwdMaxSpeed = boostedMaxSpeed * (fwdSpeed > 0.1 ? 1.35 : 1.0);
      const clampedMax = Math.max(boostedMaxSpeed, fwdMaxSpeed);
      if (speed > clampedMax) {
        this.player.vx = (this.player.vx / speed) * clampedMax;
        this.player.vz = (this.player.vz / speed) * clampedMax;
      }
      this.player.vx *= friction;
      this.player.vz *= friction;
      this.player.x += this.player.vx * dt;
      this.player.z += this.player.vz * dt;
      this.player.x = Math.max(-8, Math.min(8, this.player.x));
    }
  }

  private updateSphericalMovement(dt: number, accel: number, maxSpeed: number, friction: number, raw: { x: number; y: number }): void {
    const r = 12;

    // Simple flat movement that stays on sphere
    // Apply acceleration as normal
    this.player.vx += raw.x * accel * 2.1 * dt;
    this.player.vz += raw.y * accel * 1.4 * dt;

    // Speed limit with forward boost
    const speed = Math.hypot(this.player.vx, this.player.vz);
    const fwdSpeed = Math.abs(this.player.vz);
    const fwdMaxSpeed = maxSpeed * (fwdSpeed > 0.1 ? 1.35 : 1.0);
    const clampedMax = Math.max(maxSpeed, fwdMaxSpeed);
    if (speed > clampedMax) {
      this.player.vx = (this.player.vx / speed) * clampedMax;
      this.player.vz = (this.player.vz / speed) * clampedMax;
    }

    // Apply friction and move
    this.player.vx *= friction;
    this.player.vz *= friction;
    this.player.x += this.player.vx * dt;
    this.player.z += this.player.vz * dt;

    // Clamp to sphere surface area
    const dist = Math.hypot(this.player.x, this.player.z);
    if (dist > 10) {
      const scale = 10 / dist;
      this.player.x *= scale;
      this.player.z *= scale;
    }

    // Sync sphere position
    this.spherePos.set(this.player.x, 0, this.player.z);
    const len = Math.hypot(this.player.x, this.player.z);
    if (len > 0.1) {
      this.spherePos.normalize().multiplyScalar(r);
    } else {
      this.spherePos.set(0, 0, r);
    }
  }

  private spawnTravelHazards(dt: number): void {
    this.spawnTimer += dt;
    const leg = this.scene;

    if (leg === 'leg_01_asteroids' && this.spawnTimer > 1.8) {
      this.spawnTimer = 0;
      const x = (Math.random() - 0.5) * 10;
      this.hazards.push({
        id: hid(),
        x,
        z: this.player.z - 28 - Math.random() * 8,
        vx: (Math.random() - 0.5) * 0.4,
        vz: 1.2 + Math.random() * 0.5,
        radius: 0.5 + Math.random() * 0.4,
        kind: 'asteroid',
      });
    }

    if (leg === 'leg_02_blackholes') {
      // fixed holes spawned in goTo
    } else if (leg === 'leg_03_solarflares') {
      this.flareCycle += dt;
      if (this.flareCycle > 2.5) {
        this.flareCycle = 0;
        this.hazards.push({
          id: hid(),
          x: (Math.random() - 0.5) * 12,
          z: this.player.z - 20,
          vx: 0,
          vz: 0,
          radius: 2.5,
          kind: 'flare',
          telegraph: 0,
          active: false,
        });
      }
    }

    if (leg === 'leg_04_debris' && this.spawnTimer > 1.2) {
      this.spawnTimer = 0;
      this.hazards.push({
        id: hid(),
        x: (Math.random() - 0.5) * 14,
        z: this.player.z - 25,
        vx: (Math.random() - 0.5) * 1.5,
        vz: 0.8 + Math.random(),
        radius: 0.6 + Math.random() * 0.5,
        kind: 'debris',
      });
    }

    if (leg === 'leg_01_asteroids' && Math.random() < dt * 0.12) {
      this.pickups.push({
        id: pid(),
        x: (Math.random() - 0.5) * 10,
        z: this.player.z - 14 - Math.random() * 12,
        kind: 'fragment',
        collected: false,
      });
    }

    // Battery cells on all legs every ~9s
    this.fuelSpawnTimer += dt;
    if (this.fuelSpawnTimer > 9) {
      this.fuelSpawnTimer -= 9;
      this.pickups.push({
        id: pid(),
        x: (Math.random() - 0.5) * 9,
        z: this.player.z - 18 - Math.random() * 8,
        kind: 'battery',
        collected: false,
      });
    }
  }

  private updateHazards(dt: number): void {
    const toRemove: string[] = [];
    for (const h of this.hazards) {
      if (h.kind === 'flare') {
        h.telegraph = (h.telegraph ?? 0) + dt;
        if (h.telegraph >= 1.5) h.active = true;
        if (h.telegraph > 2.2) toRemove.push(h.id);
      } else if (h.kind === 'blackhole') {
        const dx = h.x - this.player.x;
        const dz = h.z - this.player.z;
        const d = Math.hypot(dx, dz);
        if (d < 12 && d > 0.1) {
          const pull = 8 / (d * d);
          this.player.vx += (dx / d) * pull * dt;
          this.player.vz += (dz / d) * pull * dt;
        }
        if (d < h.radius * 0.6) this.hit();
      } else {
        h.x += h.vx * dt;
        h.z += h.vz * dt;
        if (h.z > this.player.z + 5) toRemove.push(h.id);
        const d = Math.hypot(h.x - this.player.x, h.z - this.player.z);
        if (d < h.radius + 0.7) this.hit();
      }
      if (h.kind === 'flare' && h.active) {
        const d = Math.hypot(h.x - this.player.x, h.z - this.player.z);
        if (d < h.radius + 0.5) this.hit();
      }
    }
    this.hazards = this.hazards.filter((h) => !toRemove.includes(h.id));
  }

  private updateHub(dt: number): void {
    this.updateMovement(dt, 28, 14, 0.90);
    if (this.invuln > 0) this.invuln -= dt;

    this.tryPickup();
    this.checkGate();
    this.tryGate();
    this.world.setGate(this.gate.x, this.gate.z, this.gate.open);
  }

  private updateTravel(dt: number): void {
    this.legTimer += dt;
    this.legProgress = this.legTimer / LEG_DURATION;
    this.fuel -= FUEL_DRAIN_PER_SEC * dt;
    const fuelPct = (this.fuel / FUEL_MAX) * 100;
    if (fuelPct <= 20 && !this.fuelLowWarned) {
      this.fuelLowWarned = true;
      this.audio.fuelLow();
    }
    if (this.fuel <= 0) {
      this.failTravel();
      return;
    }
    this.ui.setFuel((this.fuel / FUEL_MAX) * 100);

    this.updateMovement(dt, 22, 11, 0.9);
    this.player.z -= 2.5 * dt;

    this.spawnTravelHazards(dt);
    this.updateHazards(dt);

    for (const p of this.pickups) {
      if (!p.collected && Math.hypot(p.x - this.player.x, p.z - this.player.z) < 1.2) {
        this.collect(p);
      }
    }

    if (this.invuln > 0) this.invuln -= dt;

    if (this.legTimer >= LEG_DURATION) {
      const next = NEXT_SCENE[this.scene];
      if (next) {
        if (this.scene === 'leg_04_debris' && this.flags.landingHits <= 1) {
          this.ui.showToast('Gentle landing');
        }
        this.goTo(next);
      }
    }
  }

  private updateCinematic(dt: number): void {
    this.cinematicTimer -= dt;
    this.player.z -= 3 * dt;
    this.world.updateCamera(this.player, 0);
    if (this.cinematicTimer <= 0) this.goTo('earth_walk');
  }

  private updateWalk(dt: number): void {
    this.updateMovement(dt, 30, 12, 0.88);
    const guideZ = this.walkTargetZ + 3 + Math.sin(Date.now() * 0.002) * 0.5;
    this.world.setGuideLight(0, guideZ, true);

    if (this.player.z < this.walkTargetZ + 5) {
      this.world.setGuideLight(0, this.walkTargetZ, true);
    }
    if (this.player.z <= this.walkTargetZ + 1) {
      this.goTo('cave_ritual');
    }
  }

  private updateRitual(dt: number): void {
    this.ritualTimer += dt;
    const steps = ['water', 'fire', 'moon'] as const;
    const texts = [
      'Waterstone — rain returns',
      'Fire Stone — warmth awakens',
      'Moonstone — life begins to grow',
    ];

    if (this.flags.ritualStep < 3 && this.ritualTimer > 1) {
      const step = steps[this.flags.ritualStep];
      this.ui.showRitual(texts[this.flags.ritualStep]);
      this.audio.ritual(step);
      this.flags.ritualStep++;
      this.ritualTimer = 0;
      this.world.setSprout(0.3 + this.flags.ritualStep * 0.35);
    } else if (this.flags.ritualStep >= 3 && this.ritualTimer > 1.5) {
      this.ui.hideRitual();
      this.world.setSprout(1.4);
      this.ui.setSignal('Earth signal — answered', true);
      this.ui.renderOrbs(this.flags.orbs, true);
      if (this.ritualTimer > 3) this.goTo('ending');
    }
  }

  tick(now: number): void {
    const dt = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;

    if (this.scene === 'start_screen') {
      this.world.renderStart(now / 1000);
      return;
    }
    if (this.scene === 'ending') {
      this.world.render();
      return;
    }

    if (this.relicModalShowing) {
      this.world.renderRelicModal(now / 1000);
      this.world.render();
      return;
    }

    if (this.input.wasPressed('Space') || this.input.wasPressed('Escape')) this.toggleMenu();
    if (this.paused) {
      this.world.renderRelicPreviews(now / 1000, this.flags.orbs);
      this.world.render();
      return;
    }

    if (this.mode === 'hub') this.updateHub(dt);
    else if (this.mode === 'travel') this.updateTravel(dt);
    else if (this.mode === 'cinematic') this.updateCinematic(dt);
    else if (this.mode === 'walk') this.updateWalk(dt);
    else if (this.mode === 'ritual') this.updateRitual(dt);

    if (this.speedBoostTimer > 0) this.speedBoostTimer -= dt;
    if (this.invuln > 0) this.world.setHitFlash(this.invuln);

    this.ui.setSignalStrength(this.getSignalStrength());
    this.world.syncPickups(this.pickups);
    this.world.syncHazards(this.hazards);
    this.world.updateCamera(this.player, this.legProgress);
    this.world.render();
  }

  loop = (now: number): void => {
    this.tick(now);
    requestAnimationFrame(this.loop);
  };

  run(): void {
    this.ui.showStart();
    requestAnimationFrame(this.loop);
  }
}
