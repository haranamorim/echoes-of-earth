import { MAX_HEARTS } from './constants';
import type { SceneManager } from './SceneManager';

export class UI {
  readonly startScreen = document.getElementById('start-screen')!;
  readonly hud = document.getElementById('hud')!;
  readonly endingScreen = document.getElementById('ending-screen')!;
  readonly endingModal = document.getElementById('ending-modal')!;
  readonly menuOverlay = document.getElementById('menu-overlay')!;
  readonly ritualOverlay = document.getElementById('ritual-overlay')!;
  readonly fuelBar = document.getElementById('fuel-bar')!;
  readonly heartsEl = document.getElementById('hearts')!;
  readonly orbsEl = document.getElementById('orbs')!;
  readonly earthSignal = document.getElementById('earth-signal')!;
  readonly signalText = document.getElementById('signal-text')!;
  readonly missionText = document.getElementById('mission-text')!;
  readonly goalsList = document.getElementById('goals-list')!;
  readonly toast = document.getElementById('toast')!;
  readonly ritualText = document.getElementById('ritual-text')!;
  readonly canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
  private readonly hitFlash = document.getElementById('hit-flash')!;
  private readonly locationCaption = document.getElementById('location-caption')!;
  private readonly touchGuide = document.getElementById('touch-guide')!;
  private readonly cosmicBg = document.getElementById('cosmic-bg')!;
  private readonly entryScreen = document.getElementById('entry-screen')!;
  private readonly entryLocationName = document.getElementById('entry-location-name')!;
  private readonly entryDescription = document.getElementById('entry-description')!;
  private lastSignalBars = -1;
  private world: SceneManager | null = null;
  private isTouchDevice = false || navigator.maxTouchPoints > 0;

  constructor(world?: SceneManager) {
    this.world = world ?? null;
    this.renderHearts(MAX_HEARTS);
    this.renderOrbs({ water: false, fire: false, moon: false }, false);
    this.detectTouchDevice();
  }

  private detectTouchDevice(): void {
    if (navigator.maxTouchPoints > 0) {
      this.isTouchDevice = true;
      this.touchGuide.classList.remove('hidden');
    }
  }

  setSceneManager(world: SceneManager): void {
    this.world = world;
  }

  setLocation(name: string): void {
    this.locationCaption.textContent = name;
    this.locationCaption.classList.toggle('hidden', name === '');
  }

  showStart(): void {
    this.startScreen.classList.add('active');
    this.startScreen.classList.remove('hidden');
    this.hud.classList.add('hidden');
    this.endingScreen.classList.add('hidden');
    this.canvas.classList.remove('hidden');
    this.touchGuide.classList.add('hidden');
    this.setLocation('');
  }

  showGame(): void {
    this.startScreen.classList.remove('active');
    this.startScreen.classList.add('hidden');
    this.hud.classList.remove('hidden');
    this.endingScreen.classList.add('hidden');
    this.canvas.classList.remove('hidden');
    this.earthSignal.classList.remove('hidden');
    if (this.isTouchDevice) {
      this.touchGuide.classList.remove('hidden');
    }
    this.setSignal('Earth signal — active', false);
  }

  showEnding(): void {
    this.hud.classList.add('hidden');
    this.endingScreen.classList.remove('hidden');
    this.touchGuide.classList.add('hidden');
    this.setSignal('Earth signal — answered', true);
    this.setLocation('');
  }

  showEndingModal(): void {
    this.hud.classList.add('hidden');
    this.endingModal.classList.remove('hidden');
    this.touchGuide.classList.add('hidden');
    this.setSignal('Earth signal — answered', true);
    this.setLocation('');
  }

  renderEndingRelics(orbs: Record<string, boolean>): void {
    if (!this.world) return;

    const orbTypes: ('water' | 'fire' | 'moon')[] = ['water', 'fire', 'moon'];
    for (const orbType of orbTypes) {
      const canvas = document.getElementById(`ending-relic-canvas-${orbType}`) as HTMLCanvasElement;
      if (!canvas) continue;

      const has = orbs[orbType];
      if (!has) {
        const ctx = canvas.getContext('2d');
        if (ctx) ctx.clearRect(0, 0, canvas.width, canvas.height);
        continue;
      }

      this.world.renderRelicPreview(canvas, orbType);
    }
  }

  setSignal(text: string, answered: boolean): void {
    this.signalText.textContent = text;
    this.earthSignal.classList.toggle('answered', answered);
  }

  setSignalStrength(strength: number): void {
    if (this.earthSignal.classList.contains('answered')) return;

    // Pulse speed: slow when weak (2.8s), fast when strong (0.55s)
    const dur = 0.55 + (1 - strength) * 2.25;
    this.earthSignal.style.setProperty('--signal-dur', `${dur.toFixed(2)}s`);

    const bars = Math.min(4, Math.round(strength * 4));
    if (bars === this.lastSignalBars) return;
    this.lastSignalBars = bars;

    const COLORS = ['rgba(255,255,255,0.12)', '#ff7744', '#ffcc44', '#aaff66', '#44ffcc'];
    this.earthSignal.style.setProperty('--sig-color', COLORS[bars]);

    this.earthSignal.querySelectorAll('.signal-bar').forEach((bar, i) => {
      bar.classList.toggle('active', i < bars);
    });

    const LABELS = ['searching', 'faint signal', 'weak signal', 'strong signal', 'signal locked'];
    this.signalText.textContent = `Earth signal — ${LABELS[bars]}`;
  }

  setFuel(pct: number): void {
    this.fuelBar.style.width = `${Math.max(0, Math.min(100, pct))}%`;
    this.fuelBar.classList.toggle('low', pct <= 20);
  }

  renderHearts(n: number): void {
    this.heartsEl.innerHTML = '';
    for (let i = 0; i < MAX_HEARTS; i++) {
      const s = document.createElement('span');
      s.className = 'heart' + (i < n ? '' : ' empty');
      s.textContent = '♥';
      this.heartsEl.appendChild(s);
    }
  }

  renderOrbs(orbs: { water: boolean; fire: boolean; moon: boolean }, ritualDone: boolean): void {
    const slots = [
      { key: 'water', color: '#2299ff' },
      { key: 'fire',  color: '#ff8800' },
      { key: 'moon',  color: '#9933ff' },
      { key: 'earth', color: '#44ff88' },
    ];
    this.orbsEl.innerHTML = '';
    slots.forEach((s, i) => {
      const el = document.createElement('span');
      const got = s.key === 'earth' ? ritualDone : orbs[s.key as keyof typeof orbs];
      el.className = 'orb-slot' + (got ? ' filled' : ' ghost');
      el.style.setProperty('--orb-color', s.color);
      el.title = ['Waterstone', 'Fire Stone', 'Moonstone', 'Restored'][i];
      const gem = document.createElement('div');
      gem.className = 'orb-gem';
      el.appendChild(gem);
      this.orbsEl.appendChild(el);
    });
  }

  showRelicModal(type: 'water' | 'fire' | 'moon' | 'earth'): void {
    const DATA = {
      water: {
        tag: 'WATERSTONE · HALLEY\'S COMET',
        name: 'Waterstone',
        color: '#2299ff',
        stat: '2.7 billion people\nwithout clean water',
        message: 'By 2041 the Amazon ran at 12% of its historical volume. Arctic ice coverage fell 78% in 40 years. Freshwater sources collapsed across three continents. This fragment of Halley\'s Comet carries water molecules 4.6 billion years old — older than Earth\'s first ocean.',
      },
      fire: {
        tag: 'FIRE STONE · MARTIAN CORE',
        name: 'Fire Stone',
        color: '#ff8800',
        stat: '+4.2°C average\nglobal temperature',
        message: 'Nine-month wildfire seasons scorched North America, Siberia, and Australia. 91% of coral reefs bleached by 2044. This shard from the Martian mantle holds the original warmth of creation — the heat that existed before the cooling began.',
      },
      moon: {
        tag: 'MOONSTONE · LUNAR SURFACE',
        name: 'Moonstone',
        color: '#9933ff',
        stat: '136 coastal cities\nsubmerged by 2048',
        message: 'The Moon\'s gravity keeps Earth\'s axial tilt stable at 23.5°. When tidal patterns broke, so did the rhythms governing ocean life for billions of years. Carved from lunar regolith — this stone remembers the tide.',
      },
      earth: {
        tag: 'EARTH RELIC · RESTORED',
        name: 'Earth Essence',
        color: '#66cc88',
        stat: '1 planet\nredeemed',
        message: 'What your forefathers could not fix, you carried across the void and finished. This fragment of your homeworld holds the essence of what was lost — and what can be regained. Life returns.',
      },
    };
    const d = DATA[type];
    const modal = document.getElementById('relic-modal')!;
    modal.style.setProperty('--relic-modal-color', d.color);
    document.getElementById('relic-modal-tag')!.textContent = d.tag;
    document.getElementById('relic-modal-name')!.textContent = d.name;
    document.getElementById('relic-modal-stat')!.textContent = d.stat;
    document.getElementById('relic-modal-message')!.textContent = d.message;
    modal.classList.remove('hidden');
    modal.style.display = 'flex';
    this.world?.initRelicModal(type);
  }

  hideRelicModal(): void {
    const modal = document.getElementById('relic-modal')!;
    modal.classList.add('hidden');
    modal.style.display = '';
  }

  setMission(text: string): void {
    this.missionText.textContent = text;
  }

  setGoals(goals: string[]): void {
    if (!this.goalsList) return;
    this.goalsList.innerHTML = goals
      .map((g) => `<li><span class="goal-check">☐</span> ${g}</li>`)
      .join('');
  }

  flashHit(): void {
    this.hitFlash.classList.remove('hidden');
    window.setTimeout(() => this.hitFlash.classList.add('hidden'), 180);
  }

  toggleMenu(open: boolean, orbs?: { water: boolean; fire: boolean; moon: boolean }): void {
    this.menuOverlay.classList.toggle('hidden', !open);
    if (orbs) this.renderMenuRelics(orbs);
  }

  renderMenuRelics(orbs: { water: boolean; fire: boolean; moon: boolean }): void {
    const defs = [
      { key: 'water' as const, id: 'relic-water-slot', color: '#2299ff' },
      { key: 'fire'  as const, id: 'relic-fire-slot',  color: '#ff8800' },
      { key: 'moon'  as const, id: 'relic-moon-slot',  color: '#9933ff' },
    ];
    defs.forEach(d => {
      const slot = document.getElementById(d.id);
      if (!slot) return;
      slot.classList.toggle('collected', orbs[d.key]);
      slot.style.setProperty('--relic-color', d.color);
    });
  }

  showToast(msg: string, ms = 2200): void {
    this.toast.textContent = msg;
    this.toast.classList.remove('hidden');
    window.setTimeout(() => this.toast.classList.add('hidden'), ms);
  }

  showRitual(text: string): void {
    this.ritualText.textContent = text;
    this.ritualOverlay.classList.remove('hidden');
  }

  hideRitual(): void {
    this.ritualOverlay.classList.add('hidden');
  }

  showEntryScene(locationName: string, description: string): void {
    this.cosmicBg.classList.remove('hidden');
    this.entryScreen.classList.remove('hidden');
    this.entryLocationName.textContent = locationName;
    this.entryDescription.textContent = description;
    this.generateCosmicStars();
  }

  hideEntryScene(): void {
    this.cosmicBg.classList.add('hidden');
    this.entryScreen.classList.add('hidden');
  }

  private generateCosmicStars(): void {
    const starsLayer = document.getElementById('cosmic-stars-layer')!;
    starsLayer.innerHTML = '';

    // Small stars (50)
    for (let i = 0; i < 50; i++) {
      const star = document.createElement('div');
      star.className = 'cosmic-star cosmic-star-small';
      star.style.left = Math.random() * 100 + '%';
      star.style.top = Math.random() * 100 + '%';
      star.style.animationDelay = Math.random() * 2 + 's';
      starsLayer.appendChild(star);
    }

    // Medium stars (30)
    for (let i = 0; i < 30; i++) {
      const star = document.createElement('div');
      star.className = 'cosmic-star cosmic-star-medium';
      star.style.left = Math.random() * 100 + '%';
      star.style.top = Math.random() * 100 + '%';
      star.style.animationDelay = Math.random() * 2 + 's';
      starsLayer.appendChild(star);
    }

    // Bright stars (15)
    for (let i = 0; i < 15; i++) {
      const star = document.createElement('div');
      star.className = 'cosmic-star cosmic-star-bright';
      star.style.left = Math.random() * 100 + '%';
      star.style.top = Math.random() * 100 + '%';
      star.style.animationDelay = Math.random() * 3 + 's';
      starsLayer.appendChild(star);
    }
  }

  showRelicRitual(finalMessage: string): void {
    const relicRitual = document.getElementById('relic-ritual')!;
    const stage1 = document.getElementById('ritual-stage-1')!;
    const stage2 = document.getElementById('ritual-stage-2')!;
    const stage3 = document.getElementById('ritual-stage-3')!;
    const messageEl = document.getElementById('ritual-final-message')!;

    relicRitual.classList.remove('hidden');
    stage1.classList.remove('hidden');
    stage2.classList.add('hidden');
    stage3.classList.add('hidden');

    messageEl.textContent = finalMessage;

    // Stage 1: Relic placement (3s)
    setTimeout(() => {
      stage1.classList.add('hidden');
      stage2.classList.remove('hidden');
    }, 3000);

    // Stage 2: Plant growth (5s)
    setTimeout(() => {
      stage2.classList.add('hidden');
      stage3.classList.remove('hidden');
    }, 8000);

    // Stage 3: Final message (auto-hide after 6s)
    setTimeout(() => {
      relicRitual.classList.add('hidden');
    }, 14000);
  }
}
