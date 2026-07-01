import type { SceneId } from './types';

export class DevMenu {
  private menuOpen = false;
  private gameRef: any;

  constructor(game: any) {
    this.gameRef = game;
    this.setupKeyBindings();
    this.createMenuUI();
  }

  private setupKeyBindings(): void {
    window.addEventListener('keydown', (e) => {
      // Toggle menu with 'D' key
      if (e.key === 'd' || e.key === 'D') {
        this.toggleMenu();
      }
    });
  }

  private createMenuUI(): void {
    const style = document.createElement('style');
    style.textContent = `
      .dev-menu {
        position: fixed;
        top: 0;
        right: 0;
        z-index: 100;
        background: rgba(0, 0, 0, 0.95);
        border: 2px solid #44ddff;
        border-radius: 8px;
        padding: 1rem;
        max-width: 400px;
        max-height: 90vh;
        overflow-y: auto;
        font-family: monospace;
        color: #44ddff;
        font-size: 0.85rem;
        box-shadow: 0 0 20px rgba(68, 221, 255, 0.3);
      }

      .dev-menu.hidden {
        display: none;
      }

      .dev-menu-title {
        font-weight: bold;
        margin-bottom: 1rem;
        border-bottom: 1px solid #44ddff;
        padding-bottom: 0.5rem;
      }

      .dev-menu-section {
        margin-bottom: 1.5rem;
      }

      .dev-menu-section-title {
        color: #88ff88;
        font-weight: bold;
        margin-bottom: 0.5rem;
      }

      .dev-menu-button {
        display: block;
        width: 100%;
        padding: 0.5rem;
        margin: 0.25rem 0;
        background: rgba(68, 221, 255, 0.1);
        border: 1px solid #44ddff;
        color: #44ddff;
        cursor: pointer;
        border-radius: 4px;
        font-family: monospace;
        font-size: 0.8rem;
        transition: all 0.2s;
      }

      .dev-menu-button:hover {
        background: rgba(68, 221, 255, 0.3);
        box-shadow: 0 0 10px rgba(68, 221, 255, 0.5);
      }

      .dev-menu-button.active {
        background: rgba(68, 221, 255, 0.5);
        color: #ffffff;
      }

      .dev-menu-input {
        width: 100%;
        padding: 0.5rem;
        margin: 0.25rem 0;
        background: rgba(68, 221, 255, 0.05);
        border: 1px solid #44ddff;
        color: #44ddff;
        border-radius: 4px;
        font-family: monospace;
        font-size: 0.8rem;
      }

      .dev-menu-input::placeholder {
        color: rgba(68, 221, 255, 0.5);
      }

      .dev-menu-label {
        display: block;
        margin-top: 0.5rem;
        margin-bottom: 0.25rem;
        color: #88ff88;
      }
    `;
    document.head.appendChild(style);

    const menuDiv = document.createElement('div');
    menuDiv.id = 'dev-menu';
    menuDiv.className = 'dev-menu hidden';
    menuDiv.innerHTML = `
      <div class="dev-menu-title">🛠️ DEV MENU (Press D to toggle)</div>

      <div class="dev-menu-section">
        <div class="dev-menu-section-title">Quick Scene Jump</div>
        <button class="dev-menu-button" data-scene="spaceship_hub">Spaceship Hub</button>
        <button class="dev-menu-button" data-scene="hub_halley">Halley's Comet</button>
        <button class="dev-menu-button" data-scene="leg_01_asteroids">Asteroid Field</button>
        <button class="dev-menu-button" data-scene="hub_mars">Mars</button>
        <button class="dev-menu-button" data-scene="leg_02_blackholes">Black Holes</button>
        <button class="dev-menu-button" data-scene="leg_03_solarflares">Solar Flares</button>
        <button class="dev-menu-button" data-scene="hub_moon">The Moon</button>
        <button class="dev-menu-button" data-scene="leg_04_debris">Debris Belt</button>
        <button class="dev-menu-button" data-scene="earth_land">Earth Landing</button>
        <button class="dev-menu-button" data-scene="earth_walk">Earth Walk</button>
        <button class="dev-menu-button" data-scene="cave_ritual">Ritual Cave</button>
      </div>

      <div class="dev-menu-section">
        <div class="dev-menu-section-title">Quick Actions</div>
        <button class="dev-menu-button" id="dev-fill-fuel">Fill Fuel (100%)</button>
        <button class="dev-menu-button" id="dev-collect-relics">Collect All Relics</button>
        <button class="dev-menu-button" id="dev-full-health">Full Health (5 hearts)</button>
        <button class="dev-menu-button" id="dev-speed-boost">Activate Speed Boost (4s)</button>
      </div>

      <div class="dev-menu-section">
        <div class="dev-menu-section-title">Toggles</div>
        <button class="dev-menu-button" id="dev-toggle-hud">Toggle HUD (visible)</button>
        <button class="dev-menu-button" id="dev-toggle-hazards">Toggle Hazards (on)</button>
        <button class="dev-menu-button" id="dev-no-clip">Toggle No-Clip (off)</button>
      </div>

      <div class="dev-menu-section">
        <label class="dev-menu-label">Player Position:</label>
        <input type="number" id="dev-pos-x" class="dev-menu-input" placeholder="X" step="1">
        <input type="number" id="dev-pos-z" class="dev-menu-input" placeholder="Z" step="1">
        <button class="dev-menu-button" id="dev-set-pos">Set Position</button>
      </div>

      <div class="dev-menu-section">
        <label class="dev-menu-label">Speed Multiplier:</label>
        <input type="range" id="dev-speed-mult" class="dev-menu-input" min="0.1" max="5" step="0.1" value="1">
        <div style="color: #88ff88; margin-top: 0.25rem;">Value: <span id="dev-speed-value">1.0x</span></div>
      </div>

      <div class="dev-menu-section">
        <div class="dev-menu-section-title">Info</div>
        <div style="margin: 0.5rem 0;">Scene: <span id="dev-scene">-</span></div>
        <div style="margin: 0.5rem 0;">Fuel: <span id="dev-fuel">-</span>%</div>
        <div style="margin: 0.5rem 0;">Hearts: <span id="dev-hearts">-</span>/5</div>
        <div style="margin: 0.5rem 0;">Pos: <span id="dev-pos">-</span></div>
      </div>
    `;
    document.body.appendChild(menuDiv);

    this.attachListeners();
  }

  private attachListeners(): void {
    const menu = document.getElementById('dev-menu')!;

    // Scene buttons
    menu.querySelectorAll('[data-scene]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const scene = btn.getAttribute('data-scene') as SceneId;
        this.gameRef.goTo(scene);
      });
    });

    // Action buttons
    document.getElementById('dev-fill-fuel')?.addEventListener('click', () => {
      this.gameRef.fuel = 1000;
    });

    document.getElementById('dev-collect-relics')?.addEventListener('click', () => {
      this.gameRef.flags.orbs = { water: true, fire: true, moon: true, earth: true };
      this.gameRef.ui.renderOrbs(this.gameRef.flags.orbs, false);
    });

    document.getElementById('dev-full-health')?.addEventListener('click', () => {
      this.gameRef.hearts = 5;
      this.gameRef.ui.renderHearts(5);
    });

    document.getElementById('dev-speed-boost')?.addEventListener('click', () => {
      this.gameRef.speedBoostTimer = 4;
    });

    // Toggles
    let hudVisible = true;
    document.getElementById('dev-toggle-hud')?.addEventListener('click', (e) => {
      hudVisible = !hudVisible;
      document.getElementById('hud')!.style.display = hudVisible ? '' : 'none';
      (e.target as HTMLButtonElement).textContent = `Toggle HUD (${hudVisible ? 'visible' : 'hidden'})`;
    });

    let hazardsOn = true;
    document.getElementById('dev-toggle-hazards')?.addEventListener('click', (e) => {
      hazardsOn = !hazardsOn;
      this.gameRef.hazards = hazardsOn ? this.gameRef.hazards : [];
      (e.target as HTMLButtonElement).textContent = `Toggle Hazards (${hazardsOn ? 'on' : 'off'})`;
    });

    let noClip = false;
    document.getElementById('dev-no-clip')?.addEventListener('click', (e) => {
      noClip = !noClip;
      this.gameRef.noClipMode = noClip;
      (e.target as HTMLButtonElement).textContent = `Toggle No-Clip (${noClip ? 'on' : 'off'})`;
    });

    // Position setter
    document.getElementById('dev-set-pos')?.addEventListener('click', () => {
      const x = (document.getElementById('dev-pos-x') as HTMLInputElement).value;
      const z = (document.getElementById('dev-pos-z') as HTMLInputElement).value;
      if (x !== '' && z !== '') {
        this.gameRef.player.x = parseFloat(x);
        this.gameRef.player.z = parseFloat(z);
      }
    });

    // Speed multiplier
    document.getElementById('dev-speed-mult')?.addEventListener('input', (e) => {
      const val = (e.target as HTMLInputElement).value;
      this.gameRef.speedMultiplier = parseFloat(val);
      document.getElementById('dev-speed-value')!.textContent = parseFloat(val).toFixed(1) + 'x';
    });

    // Update info periodically
    setInterval(() => {
      document.getElementById('dev-scene')!.textContent = String(this.gameRef.scene);
      document.getElementById('dev-fuel')!.textContent = String(Math.round((this.gameRef.fuel / 1000) * 100));
      document.getElementById('dev-hearts')!.textContent = String(this.gameRef.hearts);
      document.getElementById('dev-pos')!.textContent = `${this.gameRef.player.x.toFixed(1)}, ${this.gameRef.player.z.toFixed(1)}`;
    }, 200);
  }

  private toggleMenu(): void {
    const menu = document.getElementById('dev-menu');
    if (menu) {
      this.menuOpen = !this.menuOpen;
      menu.classList.toggle('hidden', !this.menuOpen);
    }
  }
}
