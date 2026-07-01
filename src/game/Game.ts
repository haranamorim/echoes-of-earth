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
import { AudioManager, SOUNDTRACK } from './audio';
import { Input } from './input';
import { SceneManager } from './SceneManager';
import type { AlienUFO, GameFlags, Hazard, Pickup, PlayerState, Projectile, SceneId, SceneMode } from './types';
import { UI } from './UI';
import { DevMenu } from './DevMenu';

let hazardId = 0;
let pickupId = 0;
let projectileId = 0;

function hid(): string {
  return `h${hazardId++}`;
}
function pid(): string {
  return `p${pickupId++}`;
}
function projid(): string {
  return `proj${projectileId++}`;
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
  endingModalShowing = false;
  introStep = 1;

  player: PlayerState = { x: 0, z: 0, vx: 0, vz: 0 };
  private isSphericalWorld = false;
  private spherePos = new THREE.Vector3(0, 0, 12); // player pos in 3D on sphere surface
  hearts = MAX_HEARTS;
  fuel = FUEL_MAX;
  flags: GameFlags = {
    orbs: { water: false, fire: false, moon: false, earth: false },
    batteriesThisHub: 0,
    ritualStep: 0,
    landingHits: 0,
  };

  pickups: Pickup[] = [];
  hazards: Hazard[] = [];
  projectiles: Projectile[] = [];
  alienUFOs: AlienUFO[] = [];
  gate = { x: 0, z: -14, open: false };

  legTimer = 0;
  legProgress = 0;
  invuln = 0;
  cinematicTimer = 0;
  ritualTimer = 0;
  walkTargetZ = -25;
  spawnTimer = 0;
  fuelSpawnTimer = 0;
  heartSpawnTimer = 0;
  flareCycle = 0;
  fuelLowWarned = false;
  speedBoostTimer = 0;
  speedBoostDuration = 4;
  jumpTimer = 0;
  jumpPower = 8;

  private last = performance.now();

  constructor(ui: UI, canvas: HTMLCanvasElement) {
    this.world = new SceneManager(canvas);
    this.ui = ui;
    this.ui.setSceneManager(this.world);
    this.bindUI();
    this.setupStartScreenParallax();
    this.setupStartScreenAudio();
    new DevMenu(this);
  }

  private setupStartScreenAudio(): void {
    const unlock = () => {
      this.audio.resume();
      if (this.scene === 'start_screen') {
        this.audio.playBackgroundMusic(SOUNDTRACK.startScreen);
      }
      document.removeEventListener('pointerdown', unlock);
    };
    document.addEventListener('pointerdown', unlock);
  }

  private updateBackgroundMusic(scene: SceneId): void {
    if (scene === 'start_screen') {
      this.audio.playBackgroundMusic(SOUNDTRACK.startScreen);
      return;
    }

    if (scene === 'earth_land' || scene === 'earth_walk' || scene === 'cave_ritual' || scene === 'ending') {
      this.audio.playBackgroundMusic(SOUNDTRACK.rebirth);
      return;
    }

    // Hub locations (Halley, Mars, Moon, Spaceship)
    if (scene.startsWith('hub_') || scene === 'spaceship_hub') {
      this.audio.playBackgroundMusic(SOUNDTRACK.location);
      return;
    }

    // Travel legs between locations
    if (scene.startsWith('leg_')) {
      this.audio.playBackgroundMusic(SOUNDTRACK.travel);
      return;
    }

    // Default fallback
    this.audio.playBackgroundMusic(SOUNDTRACK.startScreen);
  }

  private bindUI(): void {
    document.getElementById('btn-start')!.addEventListener('click', () => this.showIntroModal());
    document.getElementById('btn-intro-begin')!.addEventListener('click', () => this.startGame());
    document.getElementById('btn-intro-next')!.addEventListener('click', () => this.advanceIntroStep());
    document.getElementById('btn-intro-skip')!.addEventListener('click', () => this.skipIntro());
    document.getElementById('btn-replay')!.addEventListener('click', () => this.replay());
    document.getElementById('btn-ending-home')!.addEventListener('click', () => this.goHome());
    document.getElementById('btn-menu')!.addEventListener('click', () => this.toggleMenu());
    document.getElementById('btn-mute')!.addEventListener('click', () => this.toggleMute());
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
      this.resetGameState();
      this.goTo('spaceship_hub');
    });

    // Quick navigation buttons
    document.querySelectorAll('.quick-nav-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const scene = (e.target as HTMLElement).getAttribute('data-scene') as SceneId;
        this.ui.showGame();
        this.goTo(scene);
        this.toggleQuickNav();
      });
    });

    document.getElementById('btn-close-nav')!.addEventListener('click', () => this.toggleQuickNav());
  }

  private toggleQuickNav(): void {
    const quickNav = document.getElementById('quick-nav')!;
    quickNav.classList.toggle('hidden');
  }

  private resetGameState(): void {
    this.flags = { orbs: { water: false, fire: false, moon: false, earth: false }, batteriesThisHub: 0, ritualStep: 0, landingHits: 0 };
    this.hearts = MAX_HEARTS;
    this.fuel = FUEL_MAX;
  }

  private setupStartScreenParallax(): void {
    const startScreen = document.getElementById('start-screen');
    const startContent = document.querySelector('.start-content') as HTMLElement;
    const titleTop = document.querySelector('.title-top') as HTMLElement;
    const titleMain = document.querySelector('.title-main') as HTMLElement;

    if (!startScreen || !startContent) return;

    let lastTime = 0;
    const handler = (e: MouseEvent) => {
      const now = performance.now();
      if (now - lastTime < 16) return; // Throttle to ~60fps

      if (!startScreen.classList.contains('active')) return;

      const centerX = window.innerWidth / 2;
      const centerY = window.innerHeight / 2;
      const offsetX = (e.clientX - centerX) / centerX;
      const offsetY = (e.clientY - centerY) / centerY;

      // Subtle parallax: 3-5px movement
      const moveX = offsetX * 4;
      const moveY = offsetY * 3;

      startContent.style.transform = `translate(${moveX}px, ${moveY}px)`;
      if (titleTop) titleTop.style.transform = `translate(${moveX * 0.6}px, ${moveY * 0.6}px)`;
      if (titleMain) titleMain.style.transform = `translate(${moveX * 0.8}px, ${moveY * 0.8}px)`;
      lastTime = now;
    };

    document.addEventListener('mousemove', handler);
  }

  private closeMenu(): void {
    if (!this.paused) return;
    this.paused = false;
    this.ui.toggleMenu(false);
  }

  showIntroModal(): void {
    this.audio.resume();
    this.introStep = 1;
    this.updateIntroUI();
    document.getElementById('intro-modal')!.classList.remove('hidden');
  }

  private advanceIntroStep(): void {
    if (this.introStep < 4) {
      this.introStep++;
      this.updateIntroUI();
    }
  }

  private skipIntro(): void {
    this.introStep = 4;
    this.updateIntroUI();
  }

  private updateIntroUI(): void {
    document.getElementById('intro-step')!.textContent = String(this.introStep);
    for (let i = 1; i <= 4; i++) {
      const dot = document.getElementById(`dot-${i}`);
      const step = document.getElementById(`intro-step-${i}`);
      if (dot) {
        if (i <= this.introStep) {
          dot.classList.add('active');
        } else {
          dot.classList.remove('active');
        }
      }
      if (step) {
        if (i === this.introStep) {
          step.classList.remove('hidden');
        } else {
          step.classList.add('hidden');
        }
      }
    }
    const skipBtn = document.getElementById('btn-intro-skip')!;
    const nextBtn = document.getElementById('btn-intro-next')!;
    const beginBtn = document.getElementById('btn-intro-begin')!;
    if (this.introStep === 4) {
      skipBtn.classList.add('hidden');
      nextBtn.classList.add('hidden');
      beginBtn.classList.remove('hidden');
    } else {
      skipBtn.classList.remove('hidden');
      nextBtn.classList.remove('hidden');
      beginBtn.classList.add('hidden');
    }
  }

  /** Advances the start flow: opens the intro modal, or begins the game if it's already open. */
  handleStartInput(): void {
    const modal = document.getElementById('intro-modal')!;
    if (modal.classList.contains('hidden')) {
      this.showIntroModal();
    } else {
      this.startGame();
    }
  }

  startGame(): void {
    document.getElementById('intro-modal')!.classList.add('hidden');
    this.audio.resume();
    this.ui.showGame();
    this.audio.signal();
    this.goTo('spaceship_hub');
  }

  replay(): void {
    this.resetGameState();
    this.ui.showStart();
    this.scene = 'start_screen';
    this.mode = 'menu';
    this.ui.endingScreen.classList.add('hidden');
    this.audio.playBackgroundMusic(SOUNDTRACK.startScreen);
  }

  private goHome(): void {
    document.getElementById('ending-modal')!.classList.add('hidden');
    this.endingModalShowing = false;
    this.resetGameState();
    this.ui.showStart();
    this.scene = 'start_screen';
    this.mode = 'menu';
    this.ui.endingScreen.classList.add('hidden');
    this.audio.playBackgroundMusic(SOUNDTRACK.startScreen);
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

  private toggleMute(): void {
    const isMuted = this.audio.toggleMute();
    const btn = document.getElementById('btn-mute') as HTMLButtonElement;
    if (btn) {
      const icon = btn.querySelector('.mute-icon') as HTMLElement;
      if (icon) {
        icon.textContent = isMuted ? '🔇' : '🔊';
      }
    }
  }

  goTo(scene: SceneId): void {
    // Clear ritual tree when leaving cave
    if (this.scene === 'cave_ritual') {
      this.world.clearSprout();
    }

    // Ensure start screen is hidden when switching scenes
    if (scene !== 'start_screen') {
      this.ui.showGame();
    }

    const fadeOverlay = document.getElementById('fade-overlay');
    if (fadeOverlay) fadeOverlay.classList.add('fade-in');

    this.scene = scene;
    this.player = { x: 0, z: 0, vx: 0, vz: 0 };
    this.isSphericalWorld = false;
    this.pickups = [];
    this.hazards = [];
    this.projectiles = [];
    this.alienUFOs = [];
    this.gate = { x: 0, z: -14, open: false };
    this.invuln = 0;
    this.legTimer = 0;
    this.legProgress = 0;
    this.spawnTimer = 0;
    this.fuelSpawnTimer = 0;
    this.heartSpawnTimer = 0;
    this.flareCycle = 0;
    this.fuelLowWarned = false;
    this.speedBoostTimer = 0;
    this.flags.batteriesThisHub = 0;
    this.world.setPalette(scene);

    // Update location context
    const entry = this.getLocationEntry(scene);
    this.ui.setLocation(entry.name);

    if (scene === 'spaceship_hub') {
      this.mode = 'hub';
      this.fuel = FUEL_MAX;
      this.hearts = MAX_HEARTS;
      this.world.setGround(60, true);
      this.world.setWalkMode(true);
      this.setupHub('space', false);
      // Spawn varied supplies throughout the spaceship hub
      const supplies = [
        { x: -2, z: -4, kind: 'fuel' as const },
        { x: 3, z: -2, kind: 'strawberry' as const },
        { x: -4, z: 2, kind: 'metal' as const },
        { x: 2, z: 5, kind: 'rocket' as const },
        { x: 0, z: -6, kind: 'fuel' as const },
      ];
      supplies.forEach(s => {
        this.pickups.push({
          id: pid(),
          x: s.x,
          z: s.z,
          kind: s.kind,
          collected: false,
        });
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
      this.gate = { x: 0, z: -60, open: false };
      this.ui.setMission('Navigate the corridor. Survive 30 seconds.');
      const legNames: Record<string, string> = {
        leg_01_asteroids: 'Asteroid Field',
        leg_02_blackholes: 'Black Hole Sector',
        leg_03_solarflares: 'Solar Flare Zone',
        leg_04_debris: 'Debris Belt',
      };
      this.ui.setLocation(legNames[scene] || 'Space Transit');
      if (scene === 'leg_02_blackholes') {
        // Main black holes - spaced much further apart with more coverage
        for (let i = 0; i < 8; i++) {
          const baseZ = -15 - i * 28; // Increased spacing from 20 to 28 units
          const xPos = i % 2 === 0 ? -6 : 6; // Alternate left and right with wider spread
          this.hazards.push({
            id: hid(),
            x: xPos,
            z: baseZ,
            vx: 0,
            vz: 0,
            radius: 1.8,
            kind: 'blackhole',
          });

          // Add multiple waves of asteroid obstacles between black holes
          if (i < 7) {
            // Dense asteroid field between each pair of black holes
            for (let j = 0; j < 4; j++) {
              const offsetZ = baseZ - 5 - j * 5.5;
              // Left side asteroids
              this.hazards.push({
                id: hid(),
                x: -8 + (Math.random() - 0.5) * 3,
                z: offsetZ,
                vx: (Math.random() - 0.5) * 0.3,
                vz: 0.2 + Math.random() * 0.2,
                radius: 0.2 + Math.random() * 0.3,
                kind: 'asteroid',
              });
              // Center asteroids
              this.hazards.push({
                id: hid(),
                x: (Math.random() - 0.5) * 4,
                z: offsetZ + 2,
                vx: (Math.random() - 0.5) * 0.4,
                vz: 0.2 + Math.random() * 0.25,
                radius: 0.2 + Math.random() * 0.3,
                kind: 'asteroid',
              });
              // Right side asteroids
              this.hazards.push({
                id: hid(),
                x: 8 + (Math.random() - 0.5) * 3,
                z: offsetZ + 1,
                vx: (Math.random() - 0.5) * 0.3,
                vz: 0.2 + Math.random() * 0.2,
                radius: 0.2 + Math.random() * 0.3,
                kind: 'asteroid',
              });
            }
          }
        }
      }
      this.spawnAlienUFOs();
    } else if (scene === 'earth_walk') {
      this.mode = 'walk';
      this.world.setWalkMode(true);
      this.world.setShipLandingAltitude(0);
      this.world.setGround(80, true);
      this.player.z = 4;
      this.walkTargetZ = -22;
      this.ui.setMission(MISSION_TEXT.earth_walk ?? '');
      this.ui.setLocation('Earth Surface');
      // Spawn earth relic
      if (!this.flags.orbs.earth) {
        this.pickups.push({
          id: pid(),
          x: 0,
          z: -10,
          kind: 'orb',
          orbType: 'earth',
          collected: false,
        });
      }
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
      // Play ethereal welcome sound
      setTimeout(() => this.audio.ethereal(), 300);
    } else if (scene === 'ending') {
      this.mode = 'walk';
      this.ui.showGame();
      this.ui.showEnding();
      this.audio.signal();
      this.updateBackgroundMusic(scene);
      setTimeout(() => {
        const fadeOverlay = document.getElementById('fade-overlay');
        if (fadeOverlay) fadeOverlay.classList.remove('fade-in');
      }, 100);
    }

    this.updateBackgroundMusic(scene);

    this.updateGoals();
    this.ui.renderHearts(this.hearts);
    this.ui.renderOrbs(this.flags.orbs, false);
    this.ui.setFuel((this.fuel / FUEL_MAX) * 100);

    // Show entry screen for hub/location scenes
    const isLocationScene = scene.startsWith('hub_') || scene === 'spaceship_hub' || scene === 'earth_walk';
    if (isLocationScene) {
      const entry = this.getLocationEntry(scene);
      setTimeout(() => {
        this.ui.showEntryScene(entry.name, entry.description);
        setTimeout(() => {
          this.ui.hideEntryScene();
        }, 3500);
      }, 100);
    }

    setTimeout(() => {
      const fadeOverlay = document.getElementById('fade-overlay');
      if (fadeOverlay) fadeOverlay.classList.remove('fade-in');
    }, 100);
  }

  private setupHub(
    _theme: string,
    withOrb: boolean,
    orbType?: 'water' | 'fire' | 'moon' | 'earth',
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

  private spawnAlienUFOs(): void {
    let ufoId = 0;
    for (let i = 0; i < 3; i++) {
      const x = -6 + i * 6 + (Math.random() - 0.5) * 4;
      const z = -8 - i * 8 + (Math.random() - 0.5) * 6;
      this.alienUFOs.push({
        id: `ufo${ufoId++}`,
        x,
        y: 2 + Math.random() * 3,
        z,
        vx: 0,
        vy: 0,
        vz: 0,
        targetX: x,
        targetZ: z,
        anim: Math.random() * 2 * Math.PI,
      });
    }
  }

  private getLocationEntry(sceneId: string): { name: string; description: string } {
    const entries: Record<string, { name: string; description: string }> = {
      spaceship_hub: { name: 'SPACESHIP HUB', description: 'Preparing for departure. Collect fuel and supplies.' },
      leg_01_asteroids: { name: "APPROACHING HALLEY'S COMET", description: 'See the ancient comet ahead. Navigate through the asteroid field.' },
      hub_halley: { name: "HALLEY'S COMET", description: 'An ancient wanderer through the cosmos. The Waterstone awaits.' },
      leg_02_blackholes: { name: 'APPROACHING MARS', description: 'Mars grows larger on the horizon. Navigate the black hole sector.' },
      hub_mars: { name: 'MARS', description: 'The rusty desert world. The Fire Stone lies buried within.' },
      leg_03_solarflares: { name: 'APPROACHING THE MOON', description: 'The Moon draws near. Intense radiation ahead—move quickly.' },
      hub_moon: { name: 'THE MOON', description: 'Silent and ancient. The Moonstone rests in shadow.' },
      leg_04_debris: { name: 'APPROACHING EARTH', description: 'Home world in sight. Navigate the debris belt.' },
      earth_land: { name: 'EARTH', description: 'Our home world. The final destination.' },
      earth_walk: { name: 'EARTH SURFACE', description: 'Walking beneath clear skies. The ritual awaits.' },
    };
    return entries[sceneId] || { name: sceneId.toUpperCase(), description: 'Entering new territory.' };
  }

  private updateGoals(): void {
    const goals: string[] = [];
    if (this.mode === 'hub') {
      const orb = HUB_ORB[this.scene as SceneId];
      if (orb) {
        const relicName = orb === 'water' ? 'Waterstone' : orb === 'fire' ? 'Fire Stone' : orb === 'moon' ? 'Moonstone' : 'Earth Essence';
        goals.push(`Collect ${relicName}`);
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
    if (p.kind === 'battery' || p.kind === 'fuel' || p.kind === 'strawberry' || p.kind === 'metal' || p.kind === 'rocket') {
      this.fuel = Math.min(FUEL_MAX, this.fuel + BATTERY_FUEL);
      this.flags.batteriesThisHub++;
      this.audio.collect();
      const supplyNames: Record<string, string> = {
        battery: 'Fuel cell',
        fuel: 'Fuel canister',
        strawberry: 'Strawberry supply',
        metal: 'Metal pieces',
        rocket: 'Rocket component',
      };
      const supplyName = supplyNames[p.kind] || 'Supply';
      if (this.scene === 'spaceship_hub' && this.flags.batteriesThisHub === 1) {
        this.ui.showToast(`${supplyName} collected — gate unlocked`);
      } else {
        this.ui.showToast(`${supplyName} collected`);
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
    } else if (p.kind === 'heart') {
      const healed = this.hearts < MAX_HEARTS;
      this.hearts = Math.min(MAX_HEARTS, this.hearts + 1);
      this.audio.collect();
      if (healed) {
        this.ui.showToast('Heart restored! +1 Life');
      } else {
        this.ui.showToast('Full health');
      }
    }
    this.ui.setFuel((this.fuel / FUEL_MAX) * 100);
    this.ui.renderHearts(this.hearts);
    this.ui.renderOrbs(this.flags.orbs, false);
    this.checkGate();
    if (this.paused) this.updateGoals();
  }

  private checkGate(): void {
    const orbNeeded = HUB_ORB[this.scene as SceneId];
    const hasOrb = !orbNeeded || this.flags.orbs[orbNeeded];

    if (hasOrb) {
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

  private checkCollisions(oldX: number, oldZ: number): void {
    // Allow jumping over obstacles
    if (this.jumpTimer > 0) return;

    const playerRadius = 0.3;

    for (const obstacle of this.world.obstacles) {
      // For 3D obstacles (like ice spikes on spheres), calculate 3D distance
      // Project player 2D position to approximate 3D position
      const playerY = 0;
      const obsX = obstacle.mesh.position.x;
      const obsY = obstacle.mesh.position.y;
      const obsZ = obstacle.mesh.position.z;

      // Calculate 3D distance from player to obstacle
      const dx = this.player.x - obsX;
      const dy = playerY - obsY;
      const dz = this.player.z - obsZ;
      const dist = Math.sqrt(dx * dx + dy * dy + dz * dz);
      const minDist = playerRadius + obstacle.radius;

      if (dist < minDist) {
        // Revert to last valid position
        this.player.x = oldX;
        this.player.z = oldZ;
        this.player.vx *= 0.1;
        this.player.vz *= 0.1;
        break;
      }
    }
  }

  private updateMovement(dt: number, accel: number, maxSpeed: number, friction: number): void {
    const raw = this.input.getAxis();
    const isBoosting = this.input.isBoosting() || this.speedBoostTimer > 0;
    const speedBoost = isBoosting ? 3.5 : 2.0;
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

    if (leg === 'leg_01_asteroids' && this.spawnTimer > 1.4) {
      this.spawnTimer = 0;
      // Spawn 3-4 asteroids per cycle with more coverage
      const asteroidCount = Math.floor(Math.random() * 2) + 3;
      for (let i = 0; i < asteroidCount; i++) {
        const x = (Math.random() - 0.5) * 16;
        this.hazards.push({
          id: hid(),
          x,
          z: this.player.z - 26 - Math.random() * 8,
          vx: (Math.random() - 0.5) * 0.6,
          vz: 1.2 + Math.random() * 0.8,
          radius: 0.3 + Math.random() * 0.5,
          kind: 'asteroid',
        });
      }
    }

    if (leg === 'leg_02_blackholes') {
      // fixed holes spawned in goTo
    } else if (leg === 'leg_03_solarflares') {
      this.flareCycle += dt;
      // Spawn solar flares more frequently
      if (this.flareCycle > 2.5) {
        this.flareCycle = 0;
        // Main solar flare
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

        // Add asteroid obstacles between flares for more challenge
        for (let i = 0; i < 3; i++) {
          this.hazards.push({
            id: hid(),
            x: (Math.random() - 0.5) * 14,
            z: this.player.z - 15 - i * 3,
            vx: (Math.random() - 0.5) * 0.5,
            vz: 0.3 + Math.random() * 0.2,
            radius: 0.25 + Math.random() * 0.35,
            kind: 'asteroid',
          });
        }
      }

      // Spawn additional debris to fill the path
      if (this.spawnTimer > 1.2) {
        this.spawnTimer = 0;
        for (let i = 0; i < 2; i++) {
          this.hazards.push({
            id: hid(),
            x: (Math.random() - 0.5) * 16,
            z: this.player.z - 18 - Math.random() * 6,
            vx: (Math.random() - 0.5) * 0.4,
            vz: 0.2 + Math.random() * 0.3,
            radius: 0.2 + Math.random() * 0.28,
            kind: 'asteroid',
          });
        }
      }
    }

    if (leg === 'leg_04_debris' && this.spawnTimer > 1.2) {
      this.spawnTimer = 0;
      // Spawn 3-4 debris chunks per cycle for denser coverage
      const debrisCount = Math.floor(Math.random() * 2) + 3;
      for (let i = 0; i < debrisCount; i++) {
        this.hazards.push({
          id: hid(),
          x: (Math.random() - 0.5) * 18,
          z: this.player.z - 24 - Math.random() * 4,
          vx: (Math.random() - 0.5) * 2,
          vz: 0.8 + Math.random() * 1.2,
          radius: 0.4 + Math.random() * 0.7,
          kind: 'debris',
        });
      }
    }

    if (leg === 'leg_01_asteroids' && Math.random() < dt * 0.06) {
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

    // Heart pickups (health restore) on all legs every ~16s
    this.heartSpawnTimer += dt;
    if (this.heartSpawnTimer > 16) {
      this.heartSpawnTimer -= 16;
      this.pickups.push({
        id: pid(),
        x: (Math.random() - 0.5) * 8,
        z: this.player.z - 20 - Math.random() * 6,
        kind: 'heart',
        collected: false,
      });
    }
  }

  private jump(): void {
    if (this.jumpTimer <= 0) {
      this.jumpTimer = 0.6;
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

  private updateAlienUFOs(dt: number): void {
    for (const ufo of this.alienUFOs) {
      ufo.anim += dt * 0.8;
      const distToTarget = Math.hypot(ufo.targetX - ufo.x, ufo.targetZ - ufo.z);

      if (distToTarget < 3) {
        ufo.targetX = -8 + Math.random() * 16;
        ufo.targetZ = -6 - Math.random() * 20;
      }

      const toTargetAngle = Math.atan2(ufo.targetZ - ufo.z, ufo.targetX - ufo.x);
      ufo.vx += Math.cos(toTargetAngle) * 6 * dt;
      ufo.vz += Math.sin(toTargetAngle) * 6 * dt;
      const speed = Math.hypot(ufo.vx, ufo.vz);
      if (speed > 4) {
        ufo.vx = (ufo.vx / speed) * 4;
        ufo.vz = (ufo.vz / speed) * 4;
      }
      ufo.vx *= 0.92;
      ufo.vz *= 0.92;

      ufo.x += ufo.vx * dt;
      ufo.z += ufo.vz * dt;
      ufo.y += Math.sin(ufo.anim) * 0.5 * dt;
      ufo.y = Math.max(1, Math.min(5, ufo.y));
    }
  }

  private spawnProjectiles(dt: number): void {
    if (this.alienUFOs.length === 0) return;

    for (const ufo of this.alienUFOs) {
      if (Math.random() < dt * 0.12) {
        const dx = this.player.x - ufo.x;
        const dz = this.player.z - ufo.z;
        const dist = Math.hypot(dx, dz);
        if (dist > 0.1) {
          this.projectiles.push({
            id: projid(),
            x: ufo.x,
            z: ufo.z,
            vx: (dx / dist) * 8,
            vz: (dz / dist) * 8,
            age: 0,
            life: 4,
          });
        }
      }
    }
  }

  private updateProjectiles(dt: number): void {
    const toRemove: string[] = [];
    for (const proj of this.projectiles) {
      proj.age += dt;
      proj.x += proj.vx * dt;
      proj.z += proj.vz * dt;

      if (proj.age >= proj.life || Math.abs(proj.x) > 20 || proj.z > 10) {
        toRemove.push(proj.id);
      }

      const d = Math.hypot(proj.x - this.player.x, proj.z - this.player.z);
      if (d < 1) {
        this.hit();
        toRemove.push(proj.id);
      }
    }
    this.projectiles = this.projectiles.filter((p) => !toRemove.includes(p.id));
  }

  private updateHub(dt: number): void {
    const oldX = this.player.x;
    const oldZ = this.player.z;
    this.updateMovement(dt, 60, 30, 0.80);
    this.checkCollisions(oldX, oldZ);
    if (this.invuln > 0) this.invuln -= dt;

    this.tryPickup();
    this.checkGate();
    this.tryGate();
    // Auto-open gate when player has batteries collected
    if (this.flags.batteriesThisHub >= BATTERIES_REQUIRED) {
      this.gate.open = true;
    }
    this.world.setGate(this.gate.x, this.gate.z, this.gate.open);
    this.trySpaceshipTeleport();
  }

  private trySpaceshipTeleport(): void {
    // Check if player reaches the spaceship at (0, 5) in hub/walk scenes
    const shipPos = { x: 0, z: 5 };
    if (Math.hypot(this.player.x - shipPos.x, this.player.z - shipPos.z) < 2) {
      const nextScene = NEXT_SCENE[this.scene];
      if (nextScene && this.gate.open) {
        this.goTo(nextScene);
      }
    }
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

    const oldX = this.player.x;
    const oldZ = this.player.z;
    this.updateMovement(dt, 55, 30, 0.78);
    this.checkCollisions(oldX, oldZ);

    this.spawnTravelHazards(dt);
    this.updateHazards(dt);
    this.updateAlienUFOs(dt);
    this.spawnProjectiles(dt);
    this.updateProjectiles(dt);

    for (const p of this.pickups) {
      if (!p.collected && Math.hypot(p.x - this.player.x, p.z - this.player.z) < 1.2) {
        this.collect(p);
      }
    }

    if (this.invuln > 0) this.invuln -= dt;

    // Gate is always open in travel scenes - player can exit anytime they reach the portal
    this.gate.open = true;
    this.world.setGate(this.gate.x, this.gate.z, this.gate.open);

    // Check if player reached the gate/portal to advance to next location
    this.tryGate();
  }

  private updateWalk(dt: number, now: number): void {
    const oldX = this.player.x;
    const oldZ = this.player.z;
    this.updateMovement(dt, 62, 30, 0.76);
    this.checkCollisions(oldX, oldZ);
    const guideZ = this.walkTargetZ + 3 + Math.sin(now * 0.002) * 0.5;
    this.world.setGuideLight(0, guideZ, true);

    if (this.player.z < this.walkTargetZ + 5) {
      this.world.setGuideLight(0, this.walkTargetZ, true);
    }

    // Check for pickups and gate unlock (same principle as hub locations)
    this.tryPickup();
    this.checkGate();
    this.world.setGate(this.gate.x, this.gate.z, this.gate.open);

    // Check for spaceship teleport to ritual
    this.trySpaceshipTeleport();

    // Only auto-transition to ritual once relic is collected
    if (this.player.z <= this.walkTargetZ + 1 && this.flags.orbs.earth) {
      this.goTo('cave_ritual');
    }
  }

  private updateRitual(dt: number): void {
    // Prevent any player movement during ritual
    this.player.vx = 0;
    this.player.vz = 0;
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
    } else if (this.flags.ritualStep === 3 && this.ritualTimer > 1.5) {
      this.ui.hideRitual();
      this.world.setSprout(1.4);
      this.ui.setSignal('Earth signal — answered', true);
      this.ui.renderOrbs(this.flags.orbs, true);

      // Show the ending modal with closing reflection when tree is fully grown
      if (this.ritualTimer > 3.5 && !this.relicModalShowing && !this.endingModalShowing) {
        this.endingModalShowing = true;
        this.ui.showEndingModal();
      }

      // Transition to ending after animation completes
      if (this.ritualTimer > 16) this.goTo('ending');
    }
  }

  tick(now: number): void {
    const dt = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;

    if (this.scene === 'start_screen') {
      this.world.renderStart(now / 1000);
      return;
    }

    if (this.relicModalShowing) {
      this.world.renderRelicModal(now / 1000);
      this.world.render();
      return;
    }

    if (this.input.wasPressed('KeyM') || this.input.wasPressed('Escape')) this.toggleMenu();
    if (this.input.wasPressed('Space')) this.jump();
    if (this.paused) {
      this.world.renderRelicPreviews(now / 1000, this.flags.orbs);
      this.world.render();
      return;
    }

    if (this.mode === 'hub') this.updateHub(dt);
    else if (this.mode === 'travel') this.updateTravel(dt);
    else if (this.mode === 'walk') this.updateWalk(dt, now);
    else if (this.mode === 'ritual') this.updateRitual(dt);

    if (this.speedBoostTimer > 0) this.speedBoostTimer -= dt;
    if (this.jumpTimer > 0) this.jumpTimer -= dt;
    if (this.invuln > 0) this.world.setHitFlash(this.invuln);

    this.ui.setSignalStrength(this.getSignalStrength());
    this.world.syncPickups(this.pickups);
    this.world.syncHazards(this.hazards);
    this.world.syncProjectiles(this.projectiles);
    this.world.syncAlienUFOs(this.alienUFOs);

    if (this.endingModalShowing) {
      this.world.renderEndingRelics();
    }

    this.world.updateCamera(this.player, this.legProgress, this.jumpTimer);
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
