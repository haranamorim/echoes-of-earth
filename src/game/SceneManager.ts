import * as THREE from 'three';
import type { AlienUFO, Hazard, Pickup, PlayerState, Projectile, SceneId } from './types';
import { PALETTES } from './constants';

// ── Ship trail particle ────────────────────────────────────────────────────
interface TrailParticle {
  mat : THREE.MeshBasicMaterial;
  mesh: THREE.Mesh;
  age : number;
}

// ── Shooting star data ─────────────────────────────────────────────────────
interface ShootingStar {
  geo    : THREE.BufferGeometry;
  mat    : THREE.LineBasicMaterial;
  line   : THREE.Line;
  vel    : THREE.Vector3;
  pos    : THREE.Vector3;
  age    : number;
  life   : number;
  tailLen: number;
}

// ── Solar system data types ────────────────────────────────────────────────
interface MoonEntry {
  mesh: THREE.Object3D;
  orbitR: number;
  speed: number;
  phase: number;
}

interface PlanetEntry {
  group: THREE.Group;
  orbitR: number;
  speed: number;
  phase: number;
  orbitY: number;       // Y offset — different "dimensions"
  moons: MoonEntry[];
}

export class SceneManager {
  readonly renderer: THREE.WebGLRenderer;

  // ── Game scene ──────────────────────────────────────────────────────────
  readonly scene    = new THREE.Scene();
  readonly camera   = new THREE.PerspectiveCamera(65, 1, 0.1, 400);

  private ship       = new THREE.Group();
  private traveler   = new THREE.Group();
  private ground?    : THREE.Mesh;
  private sphereRadius = 12;
  private stars      : THREE.Points | null = null;
  private pickupMeshes  = new Map<string, THREE.Object3D>();
  private pickupLights  = new Map<string, THREE.PointLight>();
  private pickupSparkles = new Map<string, THREE.Group>();
  private hazardMeshes  = new Map<string, THREE.Object3D>();
  private gateMesh?  : THREE.Mesh;
  private guideLight?: THREE.PointLight;
  private sprout?    : THREE.Group;
  private caveButterflies: THREE.Group | null = null;
  private mode       : 'ship' | 'walk' = 'ship';
  private shipLandingAlt = 0;
  private hubDecor   : THREE.Group | null = null;
  private earthRuins : THREE.Group | null = null;
  private gateGroup? : THREE.Group;
  private hitFlashT  = 0;
  private animT      = 0;
  private accentLight: THREE.PointLight | null = null;
  private skyMat?    : THREE.ShaderMaterial;
  private ambientLight!: THREE.AmbientLight;
  private sunLight!    : THREE.DirectionalLight;

  // ── Reusable temp vectors (optimization) ─────────────────────────────────
  private readonly tempVec3 = new THREE.Vector3();
  private isSphericalWorld = false;

  // ── Ship movement trail ──────────────────────────────────────────────────
  private readonly trailRingGeo = new THREE.TorusGeometry(0.68, 0.028, 4, 24);
  private shipTrail   : TrailParticle[] = [];
  private prevShipX   = 0;
  private prevShipZ   = 0;

  // ── Relic menu previews ─────────────────────────────────────────────────
  private relicPrevRenderers: THREE.WebGLRenderer[] = [];
  private relicPrevScenes   : THREE.Scene[]         = [];
  private relicPrevMeshes   : THREE.Object3D[]      = [];
  private relicPrevInited   = false;
  private readonly relicPrevCam = new THREE.PerspectiveCamera(42, 1, 0.1, 20);

  // ── Ending modal relic previews ─────────────────────────────────────────
  private endingRelicRenderers: THREE.WebGLRenderer[] = [];
  private endingRelicScenes   : THREE.Scene[]         = [];
  private endingRelicMeshes   : THREE.Object3D[]      = [];
  private endingRelicInited   = false;
  private readonly endingRelicCam = new THREE.PerspectiveCamera(45, 1, 0.1, 20);

  // ── Relic modal preview ─────────────────────────────────────────────────
  private relicModalRenderer: THREE.WebGLRenderer | null = null;
  private relicModalScene: THREE.Scene | null = null;
  private relicModalMesh: THREE.Object3D | null = null;
  private relicModalCam: THREE.PerspectiveCamera | null = null;

  // ── Start-screen cosmic scene ───────────────────────────────────────────
  private readonly startScene = new THREE.Scene();
  private startCam!           : THREE.OrthographicCamera;

  private centralStar?  : THREE.Mesh;
  private starLight?    : THREE.PointLight;
  private planets       : PlanetEntry[] = [];
  private asteroidBelt? : THREE.Points;
  private galaxySpiral? : THREE.Points;
  private deepStars?    : THREE.Points;
  private midStars?     : THREE.Points;
  private nearStars?    : THREE.Points;
  private startShip?    : THREE.Group;
  private cosmicDust?   : THREE.Points;
  private startBgMesh?  : THREE.Mesh;
  private shootingStars : ShootingStar[] = [];
  private nextShootingStarT = 2.0;
  private prevStartT    = 0;

  // Mouse parallax (start screen)
  private mouseRawX  = 0;
  private mouseRawY  = 0;
  private parallaxX  = 0;
  private parallaxY  = 0;

  // ── Mars NPCs ────────────────────────────────────────────────────────────
  private marsAliens: Array<{ mesh: THREE.Group; x: number; z: number; vx: number; vz: number; anim: number }> = [];
  private marsAliensGroup: THREE.Group | null = null;

  // ── Projectiles & UFO NPCs ───────────────────────────────────────────────
  private projectileMeshes = new Map<string, THREE.Object3D>();
  private ufoMeshes = new Map<string, THREE.Object3D>();
  private ufoGroup: THREE.Group | null = null;

  // ── Asteroid field dust & landing gate ────────────────────────────────────
  private dustParticles: THREE.Points | null = null;
  private landingGate: THREE.Group | null = null;

  // ── Destination planet & teleport ──────────────────────────────────────────
  private destinationPlanet: THREE.Group | null = null;
  private spaceship: THREE.Group | null = null;
  private teleportBeam: THREE.Mesh | null = null;

  // ── Collision obstacles ─────────────────────────────────────────────────────
  obstacles: Array<{ mesh: THREE.Mesh; radius: number }> = [];

  // ── Constructor ─────────────────────────────────────────────────────────
  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setClearColor(0x121212);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;

    // Game scene lighting
    this.ambientLight = new THREE.AmbientLight(0xffffff, 0.45);
    this.scene.add(this.ambientLight);
    this.sunLight = new THREE.DirectionalLight(0xffffff, 0.9);
    this.sunLight.position.set(4, 8, 6);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.width = 2048;
    this.sunLight.shadow.mapSize.height = 2048;
    this.sunLight.shadow.camera.far = 100;
    this.sunLight.shadow.camera.near = 0.1;
    this.scene.add(this.sunLight);

    this.buildSkyDome();
    this.buildShip();
    this.buildTraveler();
    this.buildStars();
    this.scene.add(this.ship);
    this.scene.add(this.traveler);
    this.traveler.visible = false;

    this.buildStartScene();
    this.initParallax();

    this.onResize();
    window.addEventListener('resize', () => this.onResize());
  }

  // ── Resize ──────────────────────────────────────────────────────────────
  private onResize(): void {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.renderer.setSize(w, h);
    this.resizeGameCam(w, h);
    this.resizeStartCam(w, h);
  }

  private resizeGameCam(w: number, h: number): void {
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  private resizeStartCam(w: number, h: number): void {
    const s = 22;
    const a = w / h;
    this.startCam.left   = -s * a / 2;
    this.startCam.right  =  s * a / 2;
    this.startCam.top    =  s / 2;
    this.startCam.bottom = -s / 2;
    this.startCam.updateProjectionMatrix();
  }

  // ════════════════════════════════════════════════════════════════════════
  //  START-SCREEN — COSMIC SOLAR SYSTEM
  // ════════════════════════════════════════════════════════════════════════

  private buildStartScene(): void {
    this.buildStartBackground();

    // Orthographic isometric camera
    this.startCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 500);

    // Ambient — kept dim so glowing bodies pop
    this.startScene.add(new THREE.AmbientLight(0x334466, 0.6));

    // Central star light source
    this.starLight = new THREE.PointLight(0xffe8aa, 5, 40);
    this.startScene.add(this.starLight);

    // A second fill from the opposite side
    const fill = new THREE.DirectionalLight(0x223355, 0.4);
    fill.position.set(20, 10, -20);
    this.startScene.add(fill);

    this.buildCentralStar();
    this.buildPlanets();
    this.buildOrbitalRings();
    this.buildAsteroidBelt();
    this.buildStarLayers();
    this.buildGalaxySpiral();
    this.buildStartShip();
    this.buildCosmicDust();
    this.buildNebulaClouds();
  }

  // ── Central star ────────────────────────────────────────────────────────
  private buildCentralStar(): void {
    const geo = new THREE.IcosahedronGeometry(1.35, 3);
    const mat = new THREE.MeshStandardMaterial({
      color: 0xfff6cc,
      emissive: 0xffdd44,
      emissiveIntensity: 2.0,
      roughness: 0.1,
    });
    this.centralStar = new THREE.Mesh(geo, mat);
    this.startScene.add(this.centralStar);

    // Corona glow ring (large semi-transparent sphere)
    const corona = new THREE.Mesh(
      new THREE.SphereGeometry(1.9, 16, 16),
      new THREE.MeshBasicMaterial({
        color: 0xffee88,
        transparent: true,
        opacity: 0.07,
        side: THREE.BackSide,
      }),
    );
    this.startScene.add(corona);
  }

  // ── Planets ─────────────────────────────────────────────────────────────
  private buildPlanets(): void {
    const defs: Array<{
      r: number; orbitR: number; speed: number; phase: number; orbitY: number;
      color: number; emissive: number; emI: number;
      ring?: boolean; ringColor?: number;
      moons?: Array<{ r: number; orbitR: number; speed: number; phase: number; color: number }>;
    }> = [
      {
        // Planet A — small inner, hot blue
        r: 0.28, orbitR: 3.8, speed: 0.28, phase: 0.0, orbitY: -0.3,
        color: 0x55aaff, emissive: 0x2266cc, emI: 0.5,
      },
      {
        // Planet B — medium, violet, with ring — sits above plane (dimension 2)
        r: 0.52, orbitR: 6.2, speed: 0.14, phase: 1.8, orbitY: 1.2,
        color: 0xaa66ff, emissive: 0x6633cc, emI: 0.4,
        ring: true, ringColor: 0xcc99ff,
      },
      {
        // Planet C — amber/orange — on the ecliptic
        r: 0.44, orbitR: 8.5, speed: 0.085, phase: 3.4, orbitY: 0.0,
        color: 0xff8833, emissive: 0xcc4411, emI: 0.4,
        moons: [
          { r: 0.13, orbitR: 1.1, speed: 1.1, phase: 0.0, color: 0xddccaa },
        ],
      },
      {
        // Planet D — ice blue — high dimension (orbitY = 2.2)
        r: 0.38, orbitR: 11.2, speed: 0.05, phase: 5.2, orbitY: 2.2,
        color: 0x88ddff, emissive: 0x3399cc, emI: 0.45,
        moons: [
          { r: 0.10, orbitR: 0.85, speed: 1.5, phase: 1.0, color: 0xaaccee },
          { r: 0.07, orbitR: 1.25, speed: 0.9, phase: 3.5, color: 0x88aacc },
        ],
      },
      {
        // Planet E — tiny red — far and low (different dimension)
        r: 0.20, orbitR: 14.5, speed: 0.03, phase: 2.1, orbitY: -1.5,
        color: 0xff4422, emissive: 0xcc2200, emI: 0.55,
      },
      {
        // Planet F — teal gem — medium distance, slightly above
        r: 0.30, orbitR: 16.8, speed: 0.022, phase: 4.0, orbitY: 0.8,
        color: 0x44ddcc, emissive: 0x22aa88, emI: 0.45,
      },
    ];

    for (const d of defs) {
      const group = new THREE.Group();

      // Planet sphere
      const sphere = new THREE.Mesh(
        new THREE.IcosahedronGeometry(d.r, 2),
        new THREE.MeshStandardMaterial({
          color: d.color, emissive: d.emissive, emissiveIntensity: d.emI,
          roughness: 0.45, metalness: 0.1,
        }),
      );
      group.add(sphere);

      // Optional ring
      if (d.ring && d.ringColor !== undefined) {
        const ring = new THREE.Mesh(
          new THREE.TorusGeometry(d.r * 1.9, d.r * 0.12, 4, 40),
          new THREE.MeshBasicMaterial({
            color: d.ringColor, transparent: true, opacity: 0.55, side: THREE.DoubleSide,
          }),
        );
        ring.rotation.x = Math.PI * 0.42;
        group.add(ring);
      }

      this.startScene.add(group);

      // Moons
      const moonEntries: MoonEntry[] = [];
      for (const md of d.moons ?? []) {
        const moonMesh = new THREE.Mesh(
          new THREE.IcosahedronGeometry(md.r, 1),
          new THREE.MeshStandardMaterial({
            color: md.color, emissive: md.color, emissiveIntensity: 0.3, roughness: 0.7,
          }),
        );
        this.startScene.add(moonMesh);
        moonEntries.push({ mesh: moonMesh, orbitR: md.orbitR, speed: md.speed, phase: md.phase });
      }

      this.planets.push({
        group,
        orbitR: d.orbitR, speed: d.speed, phase: d.phase, orbitY: d.orbitY,
        moons: moonEntries,
      });
    }
  }

  // ── Orbital path rings (very faint) ─────────────────────────────────────
  private buildOrbitalRings(): void {
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0x8899bb, transparent: true, opacity: 0.06, side: THREE.DoubleSide,
    });
    for (const p of this.planets) {
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(p.orbitR, 0.025, 4, 96),
        ringMat,
      );
      // Tilt slightly so the ring isn't perfectly flat — shows depth
      ring.rotation.x = Math.PI / 2;
      ring.position.y = p.orbitY;
      this.startScene.add(ring);
    }
  }

  // ── Asteroid belt ────────────────────────────────────────────────────────
  private buildAsteroidBelt(): void {
    const count = 180;
    const pos   = new Float32Array(count * 3);
    const sizes = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.25;
      const r     = 9.5 + (Math.random() - 0.5) * 1.6;
      pos[i * 3]     = Math.cos(angle) * r;
      pos[i * 3 + 1] = (Math.random() - 0.5) * 0.8;
      pos[i * 3 + 2] = Math.sin(angle) * r;
      sizes[i]       = 0.04 + Math.random() * 0.14;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.asteroidBelt = new THREE.Points(
      geo,
      new THREE.PointsMaterial({
        color: 0xaaaaaa, size: 0.1, transparent: true, opacity: 0.45,
        sizeAttenuation: true,
      }),
    );
    this.startScene.add(this.asteroidBelt);
  }

  // ── Small spaceship — same UFO disc as in-game, scaled down ────────────
  private buildStartShip(): void {
    const group = new THREE.Group();

    const disc = new THREE.Mesh(
      new THREE.CylinderGeometry(0.88, 0.74, 0.22, 18, 1),
      new THREE.MeshStandardMaterial({
        color: 0xf5f5f8, emissive: 0x4466ff, emissiveIntensity: 0.15,
        roughness: 0.12, metalness: 0.88,
      }),
    );
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(0.48, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2),
      new THREE.MeshStandardMaterial({
        color: 0xd8e8f8, emissive: 0x5577dd, emissiveIntensity: 0.3,
        roughness: 0.05, metalness: 0.15, transparent: true, opacity: 0.85,
      }),
    );
    dome.position.y = 0.11;
    const rim = new THREE.Mesh(
      new THREE.TorusGeometry(0.86, 0.055, 4, 28),
      new THREE.MeshStandardMaterial({
        color: 0xe8e8ec, metalness: 0.96, roughness: 0.08,
        emissive: 0x8899cc, emissiveIntensity: 0.1,
      }),
    );
    rim.rotation.x = Math.PI / 2;
    const engGlow = new THREE.Mesh(
      new THREE.CylinderGeometry(0.28, 0.46, 0.07, 14),
      new THREE.MeshBasicMaterial({ color: 0x44ddff, transparent: true, opacity: 0.8 }),
    );
    engGlow.position.y = -0.13;
    for (let i = 0; i < 6; i++) {
      const win = new THREE.Mesh(
        new THREE.SphereGeometry(0.055, 6, 6),
        new THREE.MeshBasicMaterial({ color: 0xfff8dd }),
      );
      const a = (i / 6) * Math.PI * 2;
      win.position.set(Math.cos(a) * 0.65, 0.05, Math.sin(a) * 0.65);
      group.add(win);
    }
    const shipLight = new THREE.PointLight(0x44ddff, 1.0, 5);
    shipLight.position.y = -0.1;
    group.add(disc, dome, rim, engGlow, shipLight);
    group.scale.setScalar(0.40);
    this.startShip = group;
    this.startScene.add(group);
  }

  // ── Star layers — 3 depth planes ─────────────────────────────────────────
  private buildStarLayers(): void {
    // Deep stars — tiny, many, spread across all Y
    this.deepStars = this.makeStarCloud(900, 0.07, 0xffffff, 0.60, 80, 50);
    this.startScene.add(this.deepStars);

    // Mid stars — medium, fewer, coloured
    this.midStars = this.makeStarCloud(120, 0.16, 0xbbd4ff, 0.80, 50, 28);
    this.startScene.add(this.midStars);

    // Near bright stars — a handful of large glowing dots
    this.nearStars = this.makeStarCloud(18, 0.38, 0xffffff, 1.0, 35, 18);
    this.startScene.add(this.nearStars);
  }

  private makeStarCloud(
    count: number, size: number, color: number, opacity: number,
    spreadXZ: number, spreadY: number,
  ): THREE.Points {
    const pos = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      pos[i * 3]     = (Math.random() - 0.5) * spreadXZ * 2;
      pos[i * 3 + 1] = (Math.random() - 0.5) * spreadY  * 2;
      pos[i * 3 + 2] = (Math.random() - 0.5) * spreadXZ * 2;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    return new THREE.Points(
      geo,
      new THREE.PointsMaterial({ color, size, transparent: true, opacity, sizeAttenuation: true }),
    );
  }

  // ── Background galaxy spiral ──────────────────────────────────────────────
  private buildGalaxySpiral(): void {
    const count = 600;
    const pos   = new Float32Array(count * 3);
    const col   = new Float32Array(count * 3);
    const arms  = 2;
    for (let i = 0; i < count; i++) {
      const t      = i / count;
      const arm    = Math.floor(Math.random() * arms);
      const spin   = t * Math.PI * 4 + (arm * Math.PI);
      const radius = 8 + t * 22 + (Math.random() - 0.5) * 4;
      const spread = t * 1.2;

      pos[i * 3]     = Math.cos(spin) * radius + (Math.random() - 0.5) * spread;
      pos[i * 3 + 1] = (Math.random() - 0.5) * 3 + 12; // elevated — far "above"
      pos[i * 3 + 2] = Math.sin(spin) * radius + (Math.random() - 0.5) * spread - 30; // pushed away

      // Colour gradient: core = warm, arms = cool blue-violet
      const warm = Math.max(0, 1 - t * 1.5);
      col[i * 3]     = 0.5 + warm * 0.5;
      col[i * 3 + 1] = 0.4 + warm * 0.3;
      col[i * 3 + 2] = 0.7 + (1 - warm) * 0.3;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('color',    new THREE.BufferAttribute(col, 3));
    this.galaxySpiral = new THREE.Points(
      geo,
      new THREE.PointsMaterial({
        size: 0.12, transparent: true, opacity: 0.22,
        vertexColors: true, sizeAttenuation: true,
      }),
    );
    this.startScene.add(this.galaxySpiral);
  }

  // ── Minimal animated deep-space background with subtle shader ────────────
  private buildStartBackground(): void {
    const mat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        time: { value: 0 },
        colorTop: { value: new THREE.Color(0x010208) },
        colorMid: { value: new THREE.Color(0x060310) },
        colorBot: { value: new THREE.Color(0x020412) },
      },
      vertexShader: `
        varying vec3 vWorldPos;
        void main() {
          vWorldPos = (modelMatrix * vec4(position, 1.0)).xyz;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform float time;
        uniform vec3 colorTop;
        uniform vec3 colorMid;
        uniform vec3 colorBot;
        varying vec3 vWorldPos;

        // Simple hash for stars
        float hash(vec3 p) {
          return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453);
        }

        // Subtle noise
        float noise(vec3 p) {
          vec3 i = floor(p);
          vec3 f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          float n0 = hash(i);
          float n1 = hash(i + vec3(1.0, 0.0, 0.0));
          float n2 = hash(i + vec3(0.0, 1.0, 0.0));
          float n3 = hash(i + vec3(1.0, 1.0, 0.0));
          float n01 = mix(n0, n1, f.x);
          float n23 = mix(n2, n3, f.x);
          return mix(n01, n23, f.y);
        }

        void main() {
          // Minimal gradient base
          float t = clamp(vWorldPos.y / 80.0 + 0.5, 0.0, 1.0);
          vec3 col = t > 0.5
            ? mix(colorMid, colorTop, (t - 0.5) * 2.0)
            : mix(colorBot, colorMid, t * 2.0);

          // Subtle star field
          vec3 starPos = floor(vWorldPos * 8.0) / 8.0;
          float h = hash(starPos);
          float twinkle = 0.6 + 0.4 * sin(time * 1.5 + h * 6.28);
          float star = step(0.95, h) * twinkle * 0.6;
          col += vec3(1.0, 0.95, 0.98) * star;

          // Very subtle noise for depth
          float n = noise(vWorldPos * 0.005 + vec3(time * 0.01, 0.0, 0.0));
          col += mix(vec3(0.02, 0.01, 0.05), vec3(0.05, 0.02, 0.08), n) * 0.15;

          // Gentle color pulse
          float pulse = 0.5 + 0.5 * sin(time * 0.1);
          col = mix(col, col + vec3(0.02, 0.01, 0.04) * pulse, 0.1);

          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    this.startBgMesh = new THREE.Mesh(new THREE.SphereGeometry(180, 16, 16), mat);
    this.startScene.add(this.startBgMesh);
  }

  // ── Cosmic dust cloud ────────────────────────────────────────────────────
  private buildCosmicDust(): void {
    const count = 1800;
    const pos = new Float32Array(count * 3);
    const col = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const phi   = Math.acos(2 * Math.random() - 1);
      const theta = Math.random() * Math.PI * 2;
      const r     = 14 + Math.random() * 54;
      pos[i * 3]     = r * Math.sin(phi) * Math.cos(theta);
      pos[i * 3 + 1] = r * Math.cos(phi) * 0.55 + (Math.random() - 0.5) * 10;
      pos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
      const warm = Math.random() < 0.22;
      col[i * 3]     = warm ? 1.0 : 0.55 + Math.random() * 0.25;
      col[i * 3 + 1] = warm ? 0.82 : 0.65 + Math.random() * 0.2;
      col[i * 3 + 2] = warm ? 0.55 : 0.9 + Math.random() * 0.1;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    this.cosmicDust = new THREE.Points(geo, new THREE.PointsMaterial({
      size: 0.06, transparent: true, opacity: 0.42,
      vertexColors: true, sizeAttenuation: true,
    }));
    this.startScene.add(this.cosmicDust);
  }

  // ── Nebula cloud blobs (additive blending) ────────────────────────────────
  private buildNebulaClouds(): void {
    const defs: Array<{ p: [number, number, number]; color: number; r: number; op: number }> = [
      { p: [ 20,  8, -28], color: 0x1133cc, r: 14, op: 0.013 },
      { p: [-24,  4, -18], color: 0x7722dd, r: 11, op: 0.011 },
      { p: [  6, -6, -38], color: 0xdd1133, r: 16, op: 0.009 },
      { p: [-12, 14, -16], color: 0x0055ff, r:  9, op: 0.015 },
      { p: [ 32,  2,  10], color: 0x331199, r: 12, op: 0.010 },
    ];
    for (const d of defs) {
      const m = new THREE.Mesh(
        new THREE.SphereGeometry(d.r, 7, 7),
        new THREE.MeshBasicMaterial({
          color: d.color, transparent: true, opacity: d.op,
          blending: THREE.AdditiveBlending, depthWrite: false,
        }),
      );
      m.position.set(d.p[0], d.p[1], d.p[2]);
      this.startScene.add(m);
    }
  }

  // ── Spawn one shooting star ───────────────────────────────────────────────
  private spawnShootingStar(): void {
    const startAngle = Math.random() * Math.PI * 2;
    const startR = 18 + Math.random() * 10;
    const sx = Math.cos(startAngle) * startR;
    const sy = 6 + Math.random() * 14;
    const sz = Math.sin(startAngle) * startR;

    const speed = 14 + Math.random() * 10;
    const heading = startAngle + Math.PI + (Math.random() - 0.5) * 0.9;
    const vx = Math.cos(heading) * speed;
    const vy = -(1 + Math.random() * 2.5);
    const vz = Math.sin(heading) * speed;

    const pts = new Float32Array(6);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pts, 3));
    const mat = new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0 });
    const line = new THREE.Line(geo, mat);
    this.startScene.add(line);

    this.shootingStars.push({
      geo, mat, line,
      vel: new THREE.Vector3(vx, vy, vz),
      pos: new THREE.Vector3(sx, sy, sz),
      age: 0,
      life: 0.7 + Math.random() * 0.6,
      tailLen: 2.5 + Math.random() * 2.5,
    });
  }

  // ── Mouse parallax listener ───────────────────────────────────────────────
  private initParallax(): void {
    window.addEventListener('mousemove', (e) => {
      this.mouseRawX = (e.clientX / window.innerWidth  - 0.5) * 2; // -1..1
      this.mouseRawY = (e.clientY / window.innerHeight - 0.5) * 2; // -1..1
    });
  }

  // ── Animation tick ────────────────────────────────────────────────────────
  renderStart(t: number): void {
    const dt = Math.min(t - this.prevStartT, 0.1); // clamp first-frame spike
    this.prevStartT = t;

    // Update shader time for animation
    if (this.startBgMesh && this.startBgMesh.material instanceof THREE.ShaderMaterial) {
      (this.startBgMesh.material as THREE.ShaderMaterial).uniforms['time'].value = t;
    }

    // Smooth-lerp parallax values toward raw mouse
    const ls = 0.05;
    this.parallaxX += (this.mouseRawX - this.parallaxX) * ls;
    this.parallaxY += (this.mouseRawY - this.parallaxY) * ls;

    // Isometric orbital camera — very slow drift
    const camAngle = t * 0.028;
    const camR     = 30;
    const camY     = 18 + Math.sin(t * 0.05) * 2;
    this.startCam.position.set(
      Math.cos(camAngle) * camR,
      camY,
      Math.sin(camAngle) * camR,
    );
    // Parallax: shift lookAt target slightly with mouse — subtle camera tilt
    this.startCam.lookAt(
      this.parallaxX * 2.5,
      0.5 - this.parallaxY * 1.5,
      this.parallaxX * 0.8,
    );

    // Central star pulse
    if (this.centralStar) {
      const pulse = 1 + 0.04 * Math.sin(t * 1.8);
      this.centralStar.scale.setScalar(pulse);
    }
    if (this.starLight) {
      this.starLight.intensity = 4.5 + Math.sin(t * 1.8) * 0.5;
    }

    // Planets orbit on different Y planes
    for (const p of this.planets) {
      const angle = t * p.speed + p.phase;
      p.group.position.set(
        Math.cos(angle) * p.orbitR,
        p.orbitY,
        Math.sin(angle) * p.orbitR,
      );
      p.group.rotation.y = angle * 0.6; // slow self-rotation

      // Moons orbit their planet
      for (const m of p.moons) {
        const ma = t * m.speed + m.phase;
        m.mesh.position.set(
          p.group.position.x + Math.cos(ma) * m.orbitR,
          p.orbitY + Math.sin(t * 0.3 + m.phase) * 0.15,
          p.group.position.z + Math.sin(ma) * m.orbitR,
        );
      }
    }

    // Asteroid belt slow rotation
    if (this.asteroidBelt) {
      this.asteroidBelt.rotation.y = t * 0.012;
    }

    // Small ship — figure-8 Lissajous path weaving through the system
    if (this.startShip) {
      const st  = t * 0.38;
      const r   = 6.5;
      const sx  = Math.cos(st) * r;
      const sz  = Math.sin(st * 2) * r * 0.5;          // double frequency on Z → figure-8
      const sy  = 1.8 + Math.sin(st * 1.3) * 1.1;      // gentle vertical weave

      // Look-ahead one small step to compute heading
      const la  = 0.05;
      const lx  = Math.cos(st + la) * r;
      const lz  = Math.sin((st + la) * 2) * r * 0.5;
      const ly  = 1.8 + Math.sin((st + la) * 1.3) * 1.1;

      this.startShip.position.set(sx, sy, sz);
      this.startShip.lookAt(lx, ly, lz);
    }

    // Star fields — time-based drift + mouse parallax at different depths
    const px = this.parallaxX;
    const py = this.parallaxY;
    if (this.deepStars) {
      this.deepStars.rotation.y = t * 0.004;
      this.deepStars.position.set(px * 0.8, -py * 0.5, 0);
    }
    if (this.midStars) {
      this.midStars.rotation.y = t * 0.007;
      this.midStars.position.set(px * 2.0, -py * 1.2, 0);
    }
    if (this.nearStars) {
      this.nearStars.rotation.y = t * 0.012;
      this.nearStars.position.set(px * 4.0, -py * 2.5, 0);
    }

    // Galaxy drifts gently with mouse
    if (this.galaxySpiral) {
      this.galaxySpiral.rotation.y = t * 0.007;
      this.galaxySpiral.position.set(px * 0.4, -py * 0.3, 0);
    }

    // Cosmic dust — very slow independent rotation
    if (this.cosmicDust) {
      this.cosmicDust.rotation.y = t * 0.003;
      this.cosmicDust.position.set(px * 0.6, -py * 0.4, 0);
    }

    // Shooting stars — spawn and update
    if (t > this.nextShootingStarT) {
      this.spawnShootingStar();
      this.nextShootingStarT = t + 2.5 + Math.random() * 3.5;
    }
    for (let i = this.shootingStars.length - 1; i >= 0; i--) {
      const s = this.shootingStars[i];
      s.age += dt;
      if (s.age >= s.life) {
        this.startScene.remove(s.line);
        s.geo.dispose();
        s.mat.dispose();
        this.shootingStars.splice(i, 1);
        continue;
      }
      const frac = s.age / s.life;
      const opacity = frac < 0.15
        ? frac / 0.15
        : frac > 0.65
          ? Math.max(0, (1 - frac) / 0.35)
          : 1.0;
      s.mat.opacity = opacity * 0.88;
      s.pos.x += s.vel.x * dt;
      s.pos.y += s.vel.y * dt;
      s.pos.z += s.vel.z * dt;
      const vLen = s.vel.length();
      const tailScale = s.tailLen * (0.3 + opacity * 0.7);
      const tx = s.pos.x - (s.vel.x / vLen) * tailScale;
      const ty = s.pos.y - (s.vel.y / vLen) * tailScale;
      const tz = s.pos.z - (s.vel.z / vLen) * tailScale;
      const posAttr = s.geo.getAttribute('position') as THREE.BufferAttribute;
      posAttr.setXYZ(0, tx, ty, tz);
      posAttr.setXYZ(1, s.pos.x, s.pos.y, s.pos.z);
      posAttr.needsUpdate = true;
    }

    this.renderer.render(this.startScene, this.startCam);
  }

  // ════════════════════════════════════════════════════════════════════════
  //  GAME SCENE
  // ════════════════════════════════════════════════════════════════════════

  private buildShip(): void {
    // Main disc hull — white metallic
    const disc = new THREE.Mesh(
      new THREE.CylinderGeometry(0.88, 0.74, 0.22, 18, 1),
      new THREE.MeshStandardMaterial({
        color: 0xf5f5f8, emissive: 0x4466ff, emissiveIntensity: 0.12,
        roughness: 0.12, metalness: 0.88,
      }),
    );

    // Dome on top — light gray glass with subtle cyan tint
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(0.48, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2),
      new THREE.MeshStandardMaterial({
        color: 0xd8e8f8, emissive: 0x5577dd, emissiveIntensity: 0.25,
        roughness: 0.05, metalness: 0.15, transparent: true, opacity: 0.85,
      }),
    );
    dome.position.y = 0.11;

    // Equatorial rim ring — polished chrome
    const rim = new THREE.Mesh(
      new THREE.TorusGeometry(0.86, 0.055, 4, 28),
      new THREE.MeshStandardMaterial({
        color: 0xe8e8ec, metalness: 0.96, roughness: 0.08,
        emissive: 0x8899cc, emissiveIntensity: 0.08,
      }),
    );
    rim.rotation.x = Math.PI / 2;

    // Engine glow underneath — bright cyan
    const glow = new THREE.Mesh(
      new THREE.CylinderGeometry(0.28, 0.46, 0.07, 14),
      new THREE.MeshBasicMaterial({ color: 0x44ddff, transparent: true, opacity: 0.75 }),
    );
    glow.position.y = -0.13;

    // 6 window lights around rim — warm white
    for (let i = 0; i < 6; i++) {
      const win = new THREE.Mesh(
        new THREE.SphereGeometry(0.055, 6, 6),
        new THREE.MeshBasicMaterial({ color: 0xfff8dd }),
      );
      const a = (i / 6) * Math.PI * 2;
      win.position.set(Math.cos(a) * 0.65, 0.05, Math.sin(a) * 0.65);
      this.ship.add(win);
    }

    this.ship.add(disc, dome, rim, glow);
  }

  private buildTraveler(): void {
    const white = new THREE.MeshStandardMaterial({ color: 0xf4f4ff, roughness: 0.28, metalness: 0.04 });

    // Rounded body
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.30, 0.55, 10, 16), white);
    body.position.y = -0.08;

    // Neck
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.15, 0.15, 10), white);
    neck.position.y = 0.50;

    // Glass helmet dome
    const helmet = new THREE.Mesh(
      new THREE.SphereGeometry(0.40, 20, 20),
      new THREE.MeshStandardMaterial({
        color: 0xd0e0ff, roughness: 0.0, metalness: 0.08,
        transparent: true, opacity: 0.42,
        emissive: 0x7788bb, emissiveIntensity: 0.07,
      }),
    );
    helmet.position.y = 0.86;

    // Inner dark tint
    const visor = new THREE.Mesh(
      new THREE.SphereGeometry(0.34, 14, 14),
      new THREE.MeshBasicMaterial({ color: 0x04060e, transparent: true, opacity: 0.52 }),
    );
    visor.position.y = 0.86;

    // Glowing halo ring (warm gold-cream, horizontal)
    const halo = new THREE.Mesh(
      new THREE.TorusGeometry(0.48, 0.040, 12, 44),
      new THREE.MeshBasicMaterial({ color: 0xfff0cc, transparent: true, opacity: 0.94 }),
    );
    halo.position.y = 0.86;
    halo.rotation.x = Math.PI / 2;

    // Halo warm glow light
    const haloLight = new THREE.PointLight(0xffeebb, 1.5, 5.5);
    haloLight.position.y = 0.86;

    this.traveler.add(body, neck, helmet, visor, halo, haloLight);
  }

  private buildStars(): void {
    // Small dim stars
    const smallCount = 200;
    const smallPos = new Float32Array(smallCount * 3);
    for (let i = 0; i < smallCount; i++) {
      smallPos[i * 3]     = (Math.random() - 0.5) * 200;
      smallPos[i * 3 + 1] = (Math.random() - 0.5) * 120 + 20;
      smallPos[i * 3 + 2] = (Math.random() - 0.5) * 200 - 40;
    }
    const smallGeo = new THREE.BufferGeometry();
    smallGeo.setAttribute('position', new THREE.BufferAttribute(smallPos, 3));
    const smallStars = new THREE.Points(
      smallGeo,
      new THREE.PointsMaterial({ color: 0xaabbff, size: 0.08, transparent: true, opacity: 0.5 }),
    );
    this.scene.add(smallStars);

    // Medium bright stars with twinkling
    const medCount = 120;
    const medPos = new Float32Array(medCount * 3);
    const medOpacities = new Float32Array(medCount);
    for (let i = 0; i < medCount; i++) {
      medPos[i * 3]     = (Math.random() - 0.5) * 200;
      medPos[i * 3 + 1] = (Math.random() - 0.5) * 120 + 20;
      medPos[i * 3 + 2] = (Math.random() - 0.5) * 200 - 40;
      medOpacities[i] = Math.random() * 0.5 + 0.3;
    }
    const medGeo = new THREE.BufferGeometry();
    medGeo.setAttribute('position', new THREE.BufferAttribute(medPos, 3));
    medGeo.setAttribute('opacity', new THREE.BufferAttribute(medOpacities, 1));
    const medStars = new THREE.Points(
      medGeo,
      new THREE.PointsMaterial({
        color: 0xffffff,
        size: 0.2,
        transparent: true,
        vertexColors: false,
        sizeAttenuation: true,
      }),
    );
    (medStars as any).mediumOpacities = medOpacities;
    (medStars as any).twinkleSpeeds = new Float32Array(medCount).fill(0).map(() => 0.5 + Math.random() * 1.5);
    (medStars as any).twinklePhases = new Float32Array(medCount).fill(0).map(() => Math.random() * Math.PI * 2);
    this.scene.add(medStars);
    (this as any).mediumStars = medStars;

    // Bright stars with glow
    const brightCount = 50;
    const brightPos = new Float32Array(brightCount * 3);
    for (let i = 0; i < brightCount; i++) {
      brightPos[i * 3]     = (Math.random() - 0.5) * 200;
      brightPos[i * 3 + 1] = (Math.random() - 0.5) * 120 + 20;
      brightPos[i * 3 + 2] = (Math.random() - 0.5) * 200 - 40;
    }
    const brightGeo = new THREE.BufferGeometry();
    brightGeo.setAttribute('position', new THREE.BufferAttribute(brightPos, 3));
    const brightStars = new THREE.Points(
      brightGeo,
      new THREE.PointsMaterial({
        color: 0xffffff,
        size: 0.35,
        transparent: true,
        sizeAttenuation: true,
      }),
    );
    this.scene.add(brightStars);

    // Reference for later use
    this.stars = smallStars;

    // Add nebula glow effects
    this.addNebulaClouds();
  }

  private addNebulaClouds(): void {
    const nebulas = [
      { pos: new THREE.Vector3(-40, 20, -30), color: 0x9944ff, size: 50, opacity: 0.05 },
      { pos: new THREE.Vector3(35, 10, -25), color: 0x4488ff, size: 45, opacity: 0.06 },
      { pos: new THREE.Vector3(0, 40, -35), color: 0xff6688, size: 40, opacity: 0.04 },
      { pos: new THREE.Vector3(-50, -10, 10), color: 0x7744cc, size: 35, opacity: 0.045 },
    ];

    for (const nebula of nebulas) {
      const geometry = new THREE.IcosahedronGeometry(nebula.size, 4);
      const material = new THREE.MeshBasicMaterial({
        color: nebula.color,
        transparent: true,
        opacity: nebula.opacity,
        wireframe: false,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(geometry, material);
      mesh.position.copy(nebula.pos);
      this.scene.add(mesh);
      (mesh as any).nebulaPulsePhase = Math.random() * Math.PI * 2;
    }

    // Add colored star points scattered throughout (pulsar-like effects)
    const coloredStarCount = 25;
    for (let i = 0; i < coloredStarCount; i++) {
      const colors = [0xff88ff, 0x88ffff, 0xffaa44, 0xccaaff, 0x88ffaa];
      const color = colors[Math.floor(Math.random() * colors.length)];
      const geometry = new THREE.SphereGeometry(0.3 + Math.random() * 0.4, 8, 8);
      const material = new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: 0.6 + Math.random() * 0.3,
      });
      const mesh = new THREE.Mesh(geometry, material);
      mesh.position.set(
        (Math.random() - 0.5) * 180,
        (Math.random() - 0.5) * 100 + 10,
        (Math.random() - 0.5) * 180 - 30
      );
      this.scene.add(mesh);
      (mesh as any).pulsePhase = Math.random() * Math.PI * 2;
      (mesh as any).pulseSpeed = 1 + Math.random() * 2;
    }
  }

  setPalette(sceneId: SceneId): void {
    const keys: Record<string, keyof typeof PALETTES> = {
      spaceship_hub: 'space',   leg_01_asteroids: 'space',
      hub_halley: 'halley',     leg_02_blackholes: 'halley',
      hub_mars: 'mars',         leg_03_solarflares: 'mars',
      hub_moon: 'moon',         leg_04_debris: 'moon',
      earth_land: 'earth',      earth_walk: 'earth',
      cave_ritual: 'cave',
    };
    const key = keys[sceneId] ?? 'space';
    const p = PALETTES[key];
    this.renderer.setClearColor(p.bg);
    // Earth gets a tighter, hazier fog — dust choking a dying world
    this.scene.fog = key === 'earth'
      ? new THREE.Fog(p.fog, 9, 52)
      : new THREE.Fog(p.fog, 14, 85);

    // Warm, dim "dying sun" lighting on Earth; neutral white everywhere else
    const LIGHT_TINT: Record<string, { ambient: number; ambientI: number; sun: number; sunI: number }> = {
      earth: { ambient: 0x6a4e2c, ambientI: 0.34, sun: 0xd9a35c, sunI: 0.62 },
    };
    const tint = LIGHT_TINT[key];
    if (tint) {
      this.ambientLight.color.setHex(tint.ambient);
      this.ambientLight.intensity = tint.ambientI;
      this.sunLight.color.setHex(tint.sun);
      this.sunLight.intensity = tint.sunI;
    } else {
      this.ambientLight.color.setHex(0xffffff);
      this.ambientLight.intensity = 0.45;
      this.sunLight.color.setHex(0xffffff);
      this.sunLight.intensity = 0.9;
    }

    // Sky gradient per biome
    const SKY: Record<string, [number, number, number]> = {
      space  : [0x04020c, 0x0a0420, 0x12082e],
      halley : [0x020814, 0x061828, 0x0e2840],
      mars   : [0x120408, 0x2a0c08, 0x3c1008],
      moon   : [0x060608, 0x0c0c14, 0x10101c],
      earth  : [0x040c08, 0x082014, 0x0c3020],
      cave   : [0x020204, 0x06040a, 0x0a0616],
    };
    const sc = SKY[key] ?? SKY['space'];
    this.setSkyColors(sc[0], sc[1], sc[2]);

    // Clean up old visuals on scene change
    if (this.dustParticles) {
      this.scene.remove(this.dustParticles);
      this.dustParticles = null;
    }
    if (this.landingGate) {
      this.scene.remove(this.landingGate);
      this.landingGate = null;
    }
    if (this.destinationPlanet) {
      this.scene.remove(this.destinationPlanet);
      this.destinationPlanet = null;
    }
    if (this.spaceship) {
      this.scene.remove(this.spaceship);
      this.spaceship = null;
    }
    if (this.teleportBeam) {
      this.scene.remove(this.teleportBeam);
      this.teleportBeam = null;
    }
    if (sceneId !== 'cave_ritual') {
      this.clearSprout();
    }

    this.clearObstacles();

    // Build scene-specific visuals
    if (sceneId === 'leg_01_asteroids') {
      this.buildAsteroidFieldVisuals();
      this.buildDestinationPlanet('halley');
    } else if (sceneId === 'leg_02_blackholes') {
      this.buildDestinationPlanet('mars');
    } else if (sceneId === 'leg_03_solarflares') {
      this.buildDestinationPlanet('moon');
    } else if (sceneId === 'leg_04_debris') {
      this.buildDestinationPlanet('earth');
    } else if (sceneId.startsWith('hub_') || sceneId === 'spaceship_hub') {
      this.buildSpaceshipTeleport();
    } else if (sceneId === 'cave_ritual') {
      this.spawnCaveButterflies();
    }
    if (this.ground) {
      (this.ground.material as THREE.MeshStandardMaterial).color.setHex(p.ground);
    }
    if (!this.accentLight) {
      this.accentLight = new THREE.PointLight(p.accent, 0.6, 40);
      this.scene.add(this.accentLight);
    }
    this.accentLight.color.setHex(p.accent);
    this.accentLight.intensity = sceneId === 'cave_ritual' ? 1.2 : 0.55;
    this.setHubDecor(key, sceneId);
    this.setEarthRuins(sceneId === 'earth_walk' || sceneId === 'earth_land');
  }

  setHitFlash(duration: number): void {
    this.hitFlashT = Math.max(this.hitFlashT, duration);
  }

  clearObstacles(): void {
    this.obstacles = [];
  }

  private clearHubDecor(): void {
    if (this.hubDecor) {
      this.scene.remove(this.hubDecor);
      this.hubDecor = null;
    }
  }

  private setHubDecor(theme: keyof typeof PALETTES, sceneId: SceneId): void {
    this.clearHubDecor();
    if (!sceneId.startsWith('hub_') && sceneId !== 'spaceship_hub') return;

    const g = new THREE.Group();
    const accent = PALETTES[theme].accent;
    const rng = (() => { let s = 42; return () => { s = (s * 1664525 + 1013904223) & 0xffffffff; return (s >>> 0) / 0xffffffff; }; })();

    if (theme === 'space') {
      // Energy rings at different tilts
      const ringData = [
        { r: 5.2, thick: 0.05, tiltX: Math.PI/2,  tiltY: 0,    y: 0.1,  op: 0.4 },
        { r: 3.4, thick: 0.04, tiltX: Math.PI/3,  tiltY: 0.4,  y: 1.2,  op: 0.25 },
        { r: 6.8, thick: 0.035,tiltX: Math.PI*0.4, tiltY: 1.1,  y: 0.4,  op: 0.15 },
      ];
      ringData.forEach(d => {
        const ring = new THREE.Mesh(
          new THREE.TorusGeometry(d.r, d.thick, 4, 56),
          new THREE.MeshBasicMaterial({ color: accent, transparent: true, opacity: d.op }),
        );
        ring.rotation.set(d.tiltX, d.tiltY, 0);
        ring.position.y = d.y;
        g.add(ring);
      });
      // 4 tall pylons at corners
      for (let i = 0; i < 4; i++) {
        const angle = (i / 4) * Math.PI * 2 + Math.PI / 4;
        const pylon = new THREE.Mesh(
          new THREE.CylinderGeometry(0.055, 0.09, 3.2, 4, 1),
          new THREE.MeshStandardMaterial({ color: 0x223355, emissive: accent, emissiveIntensity: 0.4, flatShading: true }),
        );
        pylon.position.set(Math.cos(angle) * 6, 1.6, Math.sin(angle) * 6);
        const cap = new THREE.Mesh(
          new THREE.OctahedronGeometry(0.22, 0),
          new THREE.MeshStandardMaterial({ color: accent, emissive: accent, emissiveIntensity: 1.2, flatShading: true }),
        );
        cap.position.set(Math.cos(angle) * 6, 3.4, Math.sin(angle) * 6);
        g.add(pylon, cap);
      }
      // Star Wars-inspired space base structures
      // Main command dome (central building)
      const domeBase = new THREE.Mesh(
        new THREE.CylinderGeometry(1.2, 1.4, 1.8, 8, 3),
        new THREE.MeshStandardMaterial({ color: 0x445566, emissive: 0x223344, emissiveIntensity: 0.3, flatShading: true }),
      );
      domeBase.position.set(-3, 0.9, 6);
      g.add(domeBase);

      const domeCap = new THREE.Mesh(
        new THREE.SphereGeometry(1.2, 8, 6),
        new THREE.MeshStandardMaterial({ color: 0x667799, emissive: accent, emissiveIntensity: 0.5, flatShading: true }),
      );
      domeCap.scale.set(1, 0.8, 1);
      domeCap.position.set(-3, 2.6, 6);
      g.add(domeCap);

      // Landing pad with red light
      const landingPad = new THREE.Mesh(
        new THREE.CylinderGeometry(1.8, 1.8, 0.15, 8, 1),
        new THREE.MeshStandardMaterial({ color: 0x334455, emissive: 0xaa4422, emissiveIntensity: 0.4, flatShading: true }),
      );
      landingPad.position.set(3, -0.05, 7);
      g.add(landingPad);

      // Storage silos (cylindrical towers)
      for (let i = 0; i < 3; i++) {
        const silo = new THREE.Mesh(
          new THREE.CylinderGeometry(0.35, 0.4, 2.2, 6, 2),
          new THREE.MeshStandardMaterial({ color: 0x556677 + (i * 0x111111), emissive: 0x223344, emissiveIntensity: 0.2, flatShading: true }),
        );
        silo.position.set(-4.5 + i * 1.5, 1.1, 4.5);
        g.add(silo);

        // Silo caps
        const cap = new THREE.Mesh(
          new THREE.ConeGeometry(0.38, 0.4, 6, 1),
          new THREE.MeshStandardMaterial({ color: accent, emissive: accent, emissiveIntensity: 0.8, flatShading: true }),
        );
        cap.position.set(-4.5 + i * 1.5, 2.45, 4.5);
        g.add(cap);
      }

      // Modular building blocks
      const blockColors = [0x445566, 0x556677, 0x667788];
      for (let i = 0; i < 4; i++) {
        const block = new THREE.Mesh(
          new THREE.BoxGeometry(0.6, 0.8, 0.6),
          new THREE.MeshStandardMaterial({ color: blockColors[i % 3], emissive: 0x223344, emissiveIntensity: 0.25, flatShading: true }),
        );
        block.position.set(2.5 - i * 0.8, 0.4 + (i % 2) * 0.8, 4.5);
        g.add(block);

        // Window lights on blocks
        const window = new THREE.Mesh(
          new THREE.BoxGeometry(0.15, 0.15, 0.08),
          new THREE.MeshStandardMaterial({ color: 0xffaa44, emissive: 0xffaa44, emissiveIntensity: 1.2, flatShading: true }),
        );
        window.position.set(2.5 - i * 0.8, 0.6 + (i % 2) * 0.8, 4.65);
        g.add(window);
      }

      // Solar panel arrays
      for (let i = 0; i < 2; i++) {
        const panel = new THREE.Mesh(
          new THREE.BoxGeometry(1.8, 0.08, 1.0),
          new THREE.MeshStandardMaterial({ color: 0x2a5a9a, emissive: 0x1a3a5a, emissiveIntensity: 0.6, flatShading: true }),
        );
        panel.position.set(-5 + i * 3.5, 3.0, 6.5);
        panel.rotation.z = 0.3;
        g.add(panel);
      }

      // Communications antenna tower
      const antenna = new THREE.Mesh(
        new THREE.CylinderGeometry(0.08, 0.1, 2.5, 4, 1),
        new THREE.MeshStandardMaterial({ color: 0x334455, emissive: 0x112233, emissiveIntensity: 0.3, flatShading: true }),
      );
      antenna.position.set(4.5, 2.2, 5);
      g.add(antenna);

      const antennaTop = new THREE.Mesh(
        new THREE.ConeGeometry(0.25, 0.6, 4, 1),
        new THREE.MeshStandardMaterial({ color: accent, emissive: accent, emissiveIntensity: 1.0, flatShading: true }),
      );
      antennaTop.position.set(4.5, 3.7, 5);
      g.add(antennaTop);

      // Scattered floating asteroids
      for (let i = 0; i < 8; i++) {
        const angle = rng() * Math.PI * 2;
        const radius = 7 + rng() * 5;
        const rock = new THREE.Mesh(
          new THREE.IcosahedronGeometry(0.12 + rng() * 0.25, 0),
          new THREE.MeshStandardMaterial({ color: 0x334455, emissive: 0x112233, emissiveIntensity: 0.2, flatShading: true }),
        );
        rock.position.set(Math.cos(angle) * radius, 0.3 + rng() * 2.2, Math.sin(angle) * radius - 4);
        rock.rotation.set(rng() * Math.PI, rng() * Math.PI, rng() * Math.PI);
        g.add(rock);
      }

    } else if (theme === 'halley') {
      // Dense ice crystal forest
      const iceMat = new THREE.MeshStandardMaterial({ color: 0x99ccee, emissive: 0x224466, emissiveIntensity: 0.35, roughness: 0.15, flatShading: true });
      const goldIce = new THREE.MeshStandardMaterial({ color: 0xaaddff, emissive: 0x3366aa, emissiveIntensity: 0.5, roughness: 0.1, flatShading: true });
      const positions = [
        [-7,0,-9],[-5,0,-13],[-3,0,-8],[-1,0,-11],[1,0,-9],[3,0,-14],[5,0,-10],[7,0,-8],
        [-6,0,-6],[-4,0,-16],[4,0,-16],[6,0,-6],[0,0,-17],[2,0,-7],[-2,0,-7],
      ] as Array<[number,number,number]>;
      positions.forEach(([x,,z], i) => {
        const h = 0.5 + rng() * 2.0;
        const spike = new THREE.Mesh(new THREE.ConeGeometry(0.1 + rng() * 0.12, h, 4 + (i % 2), 1), i % 4 === 0 ? goldIce : iceMat);
        spike.position.set(x + rng() * 0.4, h / 2, z + rng() * 0.4);
        // Side shard
        const shard = new THREE.Mesh(new THREE.ConeGeometry(0.05, h * 0.6, 3, 1), iceMat);
        shard.position.set(x + 0.3 + rng() * 0.3, h * 0.3, z + 0.2);
        shard.rotation.z = 0.35 + rng() * 0.3;
        g.add(spike, shard);
      });
      // Hexagonal ice platforms at various z depths
      for (let i = 0; i < 4; i++) {
        const hex = new THREE.Mesh(
          new THREE.CylinderGeometry(1.2 + i * 0.4, 1.3 + i * 0.4, 0.12, 6, 1),
          new THREE.MeshStandardMaterial({ color: 0x88bbdd, emissive: 0x224466, emissiveIntensity: 0.18, transparent: true, opacity: 0.75, flatShading: true }),
        );
        hex.position.set(-5 + i * 3.2, -0.2, -7 - i * 2.5);
        g.add(hex);
      }
      // Icy arch
      const arch = new THREE.Mesh(
        new THREE.TorusGeometry(2.8, 0.14, 5, 12, Math.PI),
        new THREE.MeshStandardMaterial({ color: 0xbbddff, emissive: 0x3366cc, emissiveIntensity: 0.3, flatShading: true }),
      );
      arch.rotation.z = Math.PI;
      arch.position.set(0, 2.8, -14);
      g.add(arch);

    } else if (theme === 'mars') {
      const stoneMat = new THREE.MeshStandardMaterial({ color: 0xaa4422, emissive: 0x661100, emissiveIntensity: 0.12, roughness: 0.9, flatShading: true });
      const metalMat = new THREE.MeshStandardMaterial({ color: 0x884422, emissive: accent, emissiveIntensity: 0.2, roughness: 0.4, metalness: 0.5, flatShading: true });
      // Monolith pillars
      const monolithPositions: Array<[number, number]> = [[-7,-8],[-5,-14],[5,-12],[7,-9],[0,-18],[3,-7],[-3,-7]];
      monolithPositions.forEach(([x, z]) => {
        const h = 1.8 + rng() * 3.2;
        const w = 0.25 + rng() * 0.35;
        const mono = new THREE.Mesh(new THREE.BoxGeometry(w, h, w * 0.6), stoneMat);
        mono.position.set(x, h / 2, z);
        mono.rotation.y = rng() * 0.5;
        g.add(mono);
      });
      // Arched ruins
      for (let i = 0; i < 3; i++) {
        const arch = new THREE.Mesh(
          new THREE.TorusGeometry(1.1 + i * 0.35, 0.13, 4, 8, Math.PI),
          metalMat,
        );
        arch.rotation.z = Math.PI;
        arch.position.set(-4 + i * 3.8, 1.1 + i * 0.35, -11 - i * 2);
        g.add(arch);
      }
      // Mesa formations (cylinder + flat top)
      for (let i = 0; i < 3; i++) {
        const baseH = 0.6 + rng() * 0.8;
        const r = 1.0 + rng() * 0.8;
        const mesa = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.7, r, baseH, 5, 1), stoneMat);
        mesa.position.set(-8 + i * 7, baseH / 2 - 0.3, -6 - i * 3);
        const cap = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.75, r * 0.75, 0.18, 5, 1), stoneMat);
        cap.position.set(-8 + i * 7, baseH - 0.1, -6 - i * 3);
        g.add(mesa, cap);
      }
      // Scattered boulders
      for (let i = 0; i < 8; i++) {
        const boulder = new THREE.Mesh(
          new THREE.IcosahedronGeometry(0.2 + rng() * 0.45, 0),
          stoneMat,
        );
        boulder.position.set((rng() - 0.5) * 14, 0.1 + rng() * 0.2, -5 - rng() * 12);
        boulder.rotation.set(rng() * Math.PI, rng() * Math.PI, 0);
        g.add(boulder);
      }

    } else if (theme === 'moon') {
      const regolithMat = new THREE.MeshStandardMaterial({ color: 0x555568, roughness: 0.98, flatShading: true });
      const rimMat      = new THREE.MeshStandardMaterial({ color: 0x666678, emissive: 0x222230, emissiveIntensity: 0.15, roughness: 0.95, flatShading: true });
      // Large craters with polygon rim walls
      const craterData: Array<[number,number,number,number]> = [[-5,-9,2.2,0.35],[ 4,-13,1.6,0.28],[-2,-17,2.8,0.42],[ 6,-7,1.4,0.22]];
      craterData.forEach(([x,z,r,depth]) => {
        const rim = new THREE.Mesh(new THREE.TorusGeometry(r, 0.22, 5, 12), rimMat);
        rim.rotation.x = Math.PI / 2;
        rim.position.set(x, 0.12, z);
        const floor = new THREE.Mesh(new THREE.CircleGeometry(r * 0.7, 8), regolithMat);
        floor.rotation.x = -Math.PI / 2;
        floor.position.set(x, -depth, z);
        g.add(rim, floor);
      });
      // Moon rocks (irregular boulders)
      for (let i = 0; i < 12; i++) {
        const rock = new THREE.Mesh(
          new THREE.IcosahedronGeometry(0.15 + rng() * 0.55, 0),
          regolithMat,
        );
        rock.scale.set(1, 0.55 + rng() * 0.35, 1);
        rock.position.set((rng() - 0.5) * 16, 0.05, -4 - rng() * 14);
        rock.rotation.set(rng() * Math.PI, rng() * Math.PI, 0);
        g.add(rock);
      }
      // Comm antenna
      const antBase = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 2.8, 4, 1), rimMat);
      antBase.position.set(-6.5, 1.4, -11);
      const dish = new THREE.Mesh(new THREE.SphereGeometry(0.65, 6, 4, 0, Math.PI * 2, 0, Math.PI * 0.5), rimMat);
      dish.rotation.x = Math.PI * 0.7;
      dish.position.set(-6.5, 2.9, -11);
      g.add(antBase, dish);

      // American flag - planted on the Moon
      const flagPole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 1.9, 6, 1), rimMat);
      flagPole.position.set(4.5, 0.95, -9);
      g.add(flagPole);

      // Flag cloth - improved design with proper proportions
      const flagGroup = new THREE.Group();
      const flagWidth = 0.7;
      const flagHeight = 0.42;
      const cantonWidth = flagWidth * 0.38;
      const cantonHeight = flagHeight * 0.54;

      // Red and white horizontal stripes (13 total: 7 red, 6 white)
      const stripeHeight = flagHeight / 13;
      const redMat = new THREE.MeshStandardMaterial({ color: 0xB22234, side: THREE.DoubleSide, roughness: 0.6, flatShading: true });
      const whiteMat = new THREE.MeshStandardMaterial({ color: 0xFFFFFF, side: THREE.DoubleSide, roughness: 0.6, flatShading: true });

      for (let i = 0; i < 13; i++) {
        const isRed = i % 2 === 0;
        const stripe = new THREE.Mesh(new THREE.PlaneGeometry(flagWidth, stripeHeight), isRed ? redMat : whiteMat);
        stripe.position.y = flagHeight / 2 - i * stripeHeight - stripeHeight / 2;
        stripe.position.z = 0.02;
        stripe.rotation.y = Math.PI * 0.08; // Slight wave
        flagGroup.add(stripe);
      }

      // Blue canton (upper left)
      const cantonMat = new THREE.MeshStandardMaterial({ color: 0x3C3B6B, side: THREE.DoubleSide, roughness: 0.6, flatShading: true });
      const canton = new THREE.Mesh(new THREE.PlaneGeometry(cantonWidth, cantonHeight), cantonMat);
      canton.position.y = flagHeight / 2 - cantonHeight / 2;
      canton.position.z = 0.03;
      canton.position.x = -flagWidth / 2 + cantonWidth / 2;
      canton.rotation.y = Math.PI * 0.08;
      flagGroup.add(canton);

      // Stars in canton (50 stars pattern - simplified grid)
      const starMat = new THREE.MeshStandardMaterial({ color: 0xFFFFFF, emissive: 0xFFFFFF, emissiveIntensity: 0.4, flatShading: true });
      const starSize = 0.025;
      for (let row = 0; row < 9; row++) {
        for (let col = 0; col < 6; col++) {
          const star = new THREE.Mesh(new THREE.BoxGeometry(starSize, starSize, starSize * 0.2), starMat);
          const xOffset = -cantonWidth / 2 + cantonWidth * 0.15 + col * (cantonWidth * 0.14);
          const yOffset = cantonHeight / 2 - cantonHeight * 0.12 - row * (cantonHeight * 0.12);
          star.position.set(xOffset, yOffset, 0.04);
          flagGroup.add(star);
        }
      }

      flagGroup.position.set(4.5, 1.9, -9);
      g.add(flagGroup);

      // NASA Space Shuttle next to flag
      const shuttle = new THREE.Group();

      // Fuselage (main body)
      const fuselage = new THREE.Mesh(
        new THREE.ConeGeometry(0.15, 1.2, 6, 2),
        new THREE.MeshStandardMaterial({ color: 0xF5F5F5, emissive: 0xCCCCCC, emissiveIntensity: 0.2, flatShading: true })
      );
      fuselage.rotation.z = Math.PI / 2;
      fuselage.position.set(0, 0, 0);
      shuttle.add(fuselage);

      // Cargo bay doors
      const cargoMat = new THREE.MeshStandardMaterial({ color: 0x888888, flatShading: true });
      const cargoDoor1 = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.5, 0.12), cargoMat);
      cargoDoor1.position.set(0.05, 0, 0);
      shuttle.add(cargoDoor1);
      const cargoDoor2 = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.5, 0.12), cargoMat);
      cargoDoor2.position.set(-0.05, 0, 0);
      shuttle.add(cargoDoor2);

      // Wings (delta wings)
      const wingMat = new THREE.MeshStandardMaterial({ color: 0xE0E0E0, flatShading: true });
      const wing1Geo = new THREE.ConeGeometry(0.35, 0.15, 3, 1);
      const wing1 = new THREE.Mesh(wing1Geo, wingMat);
      wing1.rotation.z = Math.PI / 2;
      wing1.position.set(-0.1, 0.08, 0);
      shuttle.add(wing1);
      const wing2 = new THREE.Mesh(wing1Geo, wingMat);
      wing2.rotation.z = Math.PI / 2;
      wing2.scale.x = -1;
      wing2.position.set(-0.1, -0.08, 0);
      shuttle.add(wing2);

      // Vertical stabilizer
      const stabilizer = new THREE.Mesh(
        new THREE.ConeGeometry(0.15, 0.25, 3, 1),
        wingMat
      );
      stabilizer.rotation.x = Math.PI / 2;
      stabilizer.position.set(-0.15, 0, 0.08);
      shuttle.add(stabilizer);

      // Landing gear pods
      const gearMat = new THREE.MeshStandardMaterial({ color: 0x444444, flatShading: true });
      for (let i = -1; i <= 1; i++) {
        const gear = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 0.12, 4, 1), gearMat);
        gear.position.set(i * 0.12, -0.12, 0);
        shuttle.add(gear);
      }

      shuttle.position.set(7.5, 1.8, -9);
      shuttle.scale.set(1.5, 1.5, 1.5);
      g.add(shuttle);
    }

    this.hubDecor = g;
    this.scene.add(g);
  }

  private setEarthRuins(visible: boolean): void {
    if (!visible) {
      if (this.earthRuins) this.earthRuins.visible = false;
      return;
    }
    if (!this.earthRuins) {
      this.earthRuins = new THREE.Group();
      const rng = (() => { let s = 777; return () => { s = (s * 1664525 + 1013904223) & 0xffffffff; return (s >>> 0) / 0xffffffff; }; })();
      // Spread across the walkable strip the player actually travels (x: ±22, z: 6 down to -34)
      const spanX = () => (rng() - 0.5) * 44;
      const spanZ = () => 6 - rng() * 40;

      // Dead cone-shaped trees with thin trunks
      for (let i = 0; i < 60; i++) {
        const x = spanX();
        const z = spanZ();
        const treeHeight = 0.5 + rng() * 0.6;
        const treeRadius = 0.1 + rng() * 0.08;
        const deadTree = new THREE.Mesh(
          new THREE.ConeGeometry(treeRadius, treeHeight, 8, 2),
          new THREE.MeshStandardMaterial({
            color: 0x4a3a2a + Math.floor(rng() * 0x2a2020),
            roughness: 0.92,
            flatShading: true
          }),
        );
        deadTree.castShadow = true;
        deadTree.receiveShadow = true;
        deadTree.position.set(x, treeHeight / 2, z);
        deadTree.rotation.z = (rng() - 0.5) * 0.35;
        this.earthRuins.add(deadTree);

        const trunk = new THREE.Mesh(
          new THREE.CylinderGeometry(0.04, 0.05, treeHeight * 0.3, 4),
          new THREE.MeshStandardMaterial({ color: 0x3a2a1a, roughness: 0.88, flatShading: true }),
        );
        trunk.position.set(x, treeHeight * 0.15, z);
        this.earthRuins.add(trunk);
      }

      // Scattered bones
      for (let i = 0; i < 50; i++) {
        const bone = new THREE.Mesh(
          new THREE.CapsuleGeometry(0.05 + rng() * 0.03, 0.18 + rng() * 0.12, 3, 4),
          new THREE.MeshStandardMaterial({
            color: 0xefefd5 + Math.floor(rng() * 0x151510),
            roughness: 0.88,
            flatShading: true
          }),
        );
        bone.castShadow = true;
        bone.receiveShadow = true;
        bone.position.set(spanX(), 0.05, spanZ());
        bone.rotation.set(rng() * Math.PI, rng() * Math.PI, rng() * Math.PI);
        this.earthRuins.add(bone);
      }

      // Rocks and boulders
      for (let i = 0; i < 40; i++) {
        const rockSize = 0.15 + rng() * 0.35;
        const rock = new THREE.Mesh(
          new THREE.IcosahedronGeometry(rockSize, 1),
          new THREE.MeshStandardMaterial({
            color: 0x6a5a4a + Math.floor(rng() * 0x3a2a2a),
            roughness: 0.88,
            flatShading: true
          }),
        );
        rock.castShadow = true;
        rock.receiveShadow = true;
        rock.position.set(spanX(), rockSize * 0.4, spanZ());
        rock.rotation.set(rng() * Math.PI, rng() * Math.PI, rng() * Math.PI);
        this.earthRuins.add(rock);
      }

      // Small debris and twigs on the forest floor
      for (let i = 0; i < 60; i++) {
        const debrisSize = 0.03 + rng() * 0.12;
        const debris = new THREE.Mesh(
          new THREE.IcosahedronGeometry(debrisSize, 0),
          new THREE.MeshStandardMaterial({
            color: 0x4a3a2a + Math.floor(rng() * 0x2a1a1a),
            roughness: 0.95,
            flatShading: true
          }),
        );
        debris.castShadow = true;
        debris.receiveShadow = true;
        debris.position.set(spanX(), debrisSize * 0.4, spanZ());
        debris.rotation.set(rng() * Math.PI, rng() * Math.PI, rng() * Math.PI);
        this.earthRuins.add(debris);
      }

      this.scene.add(this.earthRuins);
    }
    this.earthRuins.visible = true;
  }

  // ── Sky gradient dome ────────────────────────────────────────────────────
  private buildSkyDome(): void {
    this.skyMat = new THREE.ShaderMaterial({
      uniforms: {
        colorZenith : { value: new THREE.Color(0x04020c) },
        colorMid    : { value: new THREE.Color(0x0a0520) },
        colorHorizon: { value: new THREE.Color(0x100830) },
      },
      vertexShader: `
        varying float vY;
        void main() {
          vY = normalize(position).y;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform vec3 colorZenith;
        uniform vec3 colorMid;
        uniform vec3 colorHorizon;
        varying float vY;
        void main() {
          float t = clamp(vY * 0.5 + 0.5, 0.0, 1.0);
          float horizon = 1.0 - abs(vY + 0.05) * 6.0;
          horizon = clamp(horizon, 0.0, 1.0);
          vec3 col = mix(colorHorizon, colorZenith, t * t);
          col = mix(col, colorMid, horizon * 0.6);
          gl_FragColor = vec4(col, 1.0);
        }
      `,
      side: THREE.BackSide,
      depthWrite: false,
    });
    const dome = new THREE.Mesh(new THREE.SphereGeometry(180, 20, 12), this.skyMat);
    this.scene.add(dome);
  }

  private setSkyColors(zenith: number, mid: number, horizon: number): void {
    if (!this.skyMat) return;
    (this.skyMat.uniforms['colorZenith'].value  as THREE.Color).setHex(zenith);
    (this.skyMat.uniforms['colorMid'].value     as THREE.Color).setHex(mid);
    (this.skyMat.uniforms['colorHorizon'].value as THREE.Color).setHex(horizon);
  }

  // ── Relic menu previews ──────────────────────────────────────────────────
  initRelicPreviews(): void {
    if (this.relicPrevInited) return;
    this.relicPrevInited = true;
    this.relicPrevCam.position.set(0, 0.9, 2.9);
    this.relicPrevCam.lookAt(0, 0, 0);
    const types: Array<'water' | 'fire' | 'moon'> = ['water', 'fire', 'moon'];
    const ids = ['relic-canvas-water', 'relic-canvas-fire', 'relic-canvas-moon'];
    types.forEach((type, i) => {
      const canvas = document.getElementById(ids[i]) as HTMLCanvasElement | null;
      if (!canvas) return;
      const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      renderer.setSize(80, 80, false);
      renderer.setClearColor(0x000000, 0);
      const scene = new THREE.Scene();
      scene.add(new THREE.AmbientLight(0xffffff, 0.7));
      const dl = new THREE.DirectionalLight(0xffffff, 2.2);
      dl.position.set(2, 4, 3);
      scene.add(dl);
      const dl2 = new THREE.DirectionalLight(0x3355ff, 0.45);
      dl2.position.set(-3, -1, -2);
      scene.add(dl2);
      const mesh = this.buildRelic(type);
      scene.add(mesh);
      this.relicPrevRenderers.push(renderer);
      this.relicPrevScenes.push(scene);
      this.relicPrevMeshes.push(mesh);
    });
  }

  renderRelicPreviews(t: number, collected: { water: boolean; fire: boolean; moon: boolean; earth: boolean }): void {
    const types: Array<'water' | 'fire' | 'moon' | 'earth'> = ['water', 'fire', 'moon', 'earth'];
    this.relicPrevRenderers.forEach((renderer, i) => {
      if (!collected[types[i]]) return;
      this.relicPrevMeshes[i].rotation.y = t * 1.15;
      this.relicPrevMeshes[i].rotation.x = Math.sin(t * 0.55) * 0.14;
      renderer.render(this.relicPrevScenes[i], this.relicPrevCam);
    });
  }

  initEndingRelics(): void {
    if (this.endingRelicInited) return;
    this.endingRelicInited = true;

    const orbTypes: Array<'water' | 'fire' | 'moon' | 'earth'> = ['water', 'fire', 'moon', 'earth'];

    for (let i = 0; i < 4; i++) {
      const canvas = document.getElementById(`ending-relic-canvas-${orbTypes[i]}`) as HTMLCanvasElement;
      if (!canvas) continue;

      const w = canvas.clientWidth || 80;
      const h = canvas.clientHeight || 80;

      const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      renderer.setSize(w, h, false);
      renderer.setClearColor(0x000000, 0);

      const scene = new THREE.Scene();
      scene.add(new THREE.AmbientLight(0xffffff, 0.8));
      const dl = new THREE.DirectionalLight(0xffffff, 2.4);
      dl.position.set(2, 3, 2.5);
      scene.add(dl);

      this.endingRelicCam.position.set(0, 0.3, 1.8);
      this.endingRelicCam.lookAt(0, 0.1, 0);

      const mesh = this.buildRelic(orbTypes[i]);
      scene.add(mesh);

      this.endingRelicRenderers.push(renderer);
      this.endingRelicScenes.push(scene);
      this.endingRelicMeshes.push(mesh);
    }
  }

  renderEndingRelics(): void {
    if (!this.endingRelicInited) this.initEndingRelics();

    this.endingRelicRenderers.forEach((renderer, i) => {
      this.endingRelicMeshes[i].rotation.y = this.animT * 1.15;
      this.endingRelicMeshes[i].rotation.x = Math.sin(this.animT * 0.55) * 0.14;
      renderer.render(this.endingRelicScenes[i], this.endingRelicCam);
    });
  }

  renderRelicPreview(canvas: HTMLCanvasElement, orbType: 'water' | 'fire' | 'moon' | 'earth'): void {
    const w = canvas.clientWidth || 80;
    const h = canvas.clientHeight || 80;

    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(w, h, false);
    renderer.setClearColor(0x000000, 0);

    const scene = new THREE.Scene();
    scene.add(new THREE.AmbientLight(0xffffff, 0.7));
    const dl = new THREE.DirectionalLight(0xffffff, 2.2);
    dl.position.set(2, 3, 2.5);
    scene.add(dl);

    const cam = new THREE.PerspectiveCamera(45, w / h, 0.1, 20);
    cam.position.set(0, 0.3, 1.8);
    cam.lookAt(0, 0.1, 0);

    const mesh = this.buildRelic(orbType);
    mesh.rotation.y = this.animT * 1.15;
    mesh.rotation.x = Math.sin(this.animT * 0.55) * 0.14;
    scene.add(mesh);

    renderer.render(scene, cam);
  }

  initRelicModal(type: 'water' | 'fire' | 'moon' | 'earth'): void {
    const canvas = document.getElementById('relic-modal-canvas') as HTMLCanvasElement | null;
    if (!canvas) return;

    const w = canvas.clientWidth || 200;
    const h = canvas.clientHeight || 200;

    // Clean up previous modal if it exists
    if (this.relicModalMesh && this.relicModalScene) {
      this.relicModalScene.remove(this.relicModalMesh);
    }

    // Initialize renderer only once
    if (!this.relicModalRenderer) {
      this.relicModalRenderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
      this.relicModalRenderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      this.relicModalRenderer.setSize(w, h, false);
      this.relicModalRenderer.setClearColor(0x000000, 0);

      this.relicModalScene = new THREE.Scene();
      this.relicModalScene.add(new THREE.AmbientLight(0xffffff, 0.85));
      const dl = new THREE.DirectionalLight(0xffffff, 2.8);
      dl.position.set(3, 5, 4);
      this.relicModalScene.add(dl);
      const dl2 = new THREE.DirectionalLight(0x4466ff, 0.6);
      dl2.position.set(-4, -2, -3);
      this.relicModalScene.add(dl2);

      this.relicModalCam = new THREE.PerspectiveCamera(50, w / h, 0.1, 20);
      this.relicModalCam.position.set(0, 0.6, 2.2);
      this.relicModalCam.lookAt(0, 0.2, 0);
    }

    // Always create new gem mesh for the correct relic type
    this.relicModalMesh = this.buildRelic(type);
    this.relicModalScene!.add(this.relicModalMesh);
  }

  renderRelicModal(t: number): void {
    if (!this.relicModalRenderer || !this.relicModalScene || !this.relicModalMesh || !this.relicModalCam) return;
    this.relicModalMesh.rotation.y = t * 1.15;
    this.relicModalMesh.rotation.x = Math.sin(t * 0.55) * 0.14;
    this.relicModalRenderer.render(this.relicModalScene, this.relicModalCam);
  }

  setGround(size = 80, visible = true): void {
    this.isSphericalWorld = false;
    if (this.ground) this.scene.remove(this.ground);
    const segs = 28;
    const geo = new THREE.PlaneGeometry(size, size, segs, segs);
    const pos = geo.attributes['position'] as THREE.BufferAttribute;
    const colors: number[] = [];
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i); const y = pos.getY(i);
      const h = Math.sin(x * 0.38) * Math.cos(y * 0.31) * 0.18 + Math.sin(x * 0.9 + y * 0.6) * 0.07;
      pos.setZ(i, h);
      const d = Math.sqrt((x / size) ** 2 + (y / size) ** 2);
      const b = 0.88 - d * 0.35;
      colors.push(b, b * 1.01, b * 1.04);
    }
    pos.needsUpdate = true;
    geo.computeVertexNormals();
    geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(colors), 3));
    this.ground = new THREE.Mesh(
      geo,
      new THREE.MeshStandardMaterial({
        vertexColors: true,
        roughness: 0.88,
        metalness: 0.05,
        flatShading: true,
      }),
    );
    this.ground.castShadow = true;
    this.ground.receiveShadow = true;
    this.ground.rotation.x = -Math.PI / 2;
    this.ground.position.y = -0.6;
    this.ground.visible    = visible;
    this.scene.add(this.ground);
  }

  setSphericalWorld(sceneId: SceneId): void {
    this.isSphericalWorld = true;
    if (this.ground) this.scene.remove(this.ground);
    const r = this.sphereRadius;
    const geo = new THREE.IcosahedronGeometry(r, 4);

    // Apply theme-specific appearance
    const pos = geo.attributes['position'] as THREE.BufferAttribute;
    const colors: number[] = [];
    const rng = (() => { let s = Math.random() * 1000; return () => { s = (s * 1664525 + 1013904223) & 0xffffffff; return (s >>> 0) / 0xffffffff; }; })();

    const themes: Record<string, { baseCol: [number, number, number]; accentCol: [number, number, number]; detailFn: (x: number, _y: number, z: number) => number }> = {
      halley: { baseCol: [0.7, 0.85, 0.95], accentCol: [0.4, 0.6, 0.8], detailFn: (x, _y, z) => Math.sin(x * 0.4) * 0.3 + Math.cos(z * 0.35) * 0.2 },
      mars: { baseCol: [0.9, 0.55, 0.35], accentCol: [0.8, 0.4, 0.2], detailFn: (x, _y, z) => Math.sin(x * 0.5 + z * 0.3) * 0.4 },
      moon: { baseCol: [0.85, 0.85, 0.9], accentCol: [0.6, 0.6, 0.7], detailFn: (x, _y, z) => Math.sin(x * 0.6) * Math.cos(z * 0.4) * 0.35 },
      earth: { baseCol: [0.35, 0.32, 0.28], accentCol: [0.25, 0.22, 0.18], detailFn: (x, _y, z) => Math.sin(x * 0.45) * 0.25 + Math.cos(z * 0.38) * 0.2 },
      cave: { baseCol: [0.2, 0.18, 0.16], accentCol: [0.12, 0.1, 0.08], detailFn: (x, _y, z) => Math.sin(x * 0.6) * 0.3 + Math.cos(z * 0.5) * 0.25 },
    };

    const key = sceneId.includes('halley') ? 'halley' : sceneId.includes('mars') ? 'mars' : sceneId.includes('moon') ? 'moon' : sceneId.includes('cave') ? 'cave' : 'earth';
    const theme = themes[key] || themes.earth;

    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i); const y = pos.getY(i); const z = pos.getZ(i);
      const detail = theme.detailFn(x, y, z) * rng();
      const len = Math.hypot(Math.hypot(x, y), z);
      const adj = 1 + detail * 0.08;
      pos.setXYZ(i, (x / len) * r * adj, (y / len) * r * adj, (z / len) * r * adj);

      const band = Math.abs(y) / r;
      const blend = band < 0.4 ? 1 : band > 0.7 ? 0.3 : 0.6;
      colors.push(
        theme.baseCol[0] * blend + theme.accentCol[0] * (1 - blend),
        theme.baseCol[1] * blend + theme.accentCol[1] * (1 - blend),
        theme.baseCol[2] * blend + theme.accentCol[2] * (1 - blend),
      );
    }
    pos.needsUpdate = true;
    geo.computeVertexNormals();
    geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(colors), 3));

    this.ground = new THREE.Mesh(
      geo,
      new THREE.MeshStandardMaterial({
        vertexColors: true,
        roughness: 0.75,
        metalness: 0.08,
        flatShading: true,
      }),
    );
    this.ground.castShadow = true;
    this.ground.receiveShadow = true;
    this.scene.add(this.ground);

    // Add surface detail objects per theme
    this.addSphereSurfaceDetails(key);
  }

  private addSphereSurfaceDetails(theme: string): void {
    const rng = (() => { let s = 42; return () => { s = (s * 1664525 + 1013904223) & 0xffffffff; return (s >>> 0) / 0xffffffff; }; })();
    const r = this.sphereRadius;

    if (theme === 'halley') {
      // Large ice spikes
      for (let i = 0; i < 18; i++) {
        const lat = (rng() - 0.5) * Math.PI;
        const lon = rng() * Math.PI * 2;
        const x = Math.cos(lat) * Math.cos(lon) * r;
        const y = Math.sin(lat) * r;
        const z = Math.cos(lat) * Math.sin(lon) * r;
        const spikeRadius = 0.12 + rng() * 0.08;
        const spike = new THREE.Mesh(
          new THREE.ConeGeometry(spikeRadius, 0.5 + rng() * 0.4, 5, 1),
          new THREE.MeshStandardMaterial({ color: 0xaabbdd, emissive: 0x5599bb, emissiveIntensity: 0.2, roughness: 0.4, flatShading: true }),
        );
        spike.castShadow = true;
        spike.receiveShadow = true;
        spike.position.set(x, y, z);
        spike.lookAt(x * 1.2, y * 1.2, z * 1.2);
        this.scene.add(spike);
        this.obstacles.push({ mesh: spike, radius: spikeRadius });
      }
      // Small rocks scattered
      for (let i = 0; i < 40; i++) {
        const lat = (rng() - 0.5) * Math.PI;
        const lon = rng() * Math.PI * 2;
        const x = Math.cos(lat) * Math.cos(lon) * r;
        const y = Math.sin(lat) * r;
        const z = Math.cos(lat) * Math.sin(lon) * r;
        const rock = new THREE.Mesh(
          new THREE.IcosahedronGeometry(0.08 + rng() * 0.15, 0),
          new THREE.MeshStandardMaterial({ color: 0x99aadd, roughness: 0.7, flatShading: true }),
        );
        rock.castShadow = true;
        rock.receiveShadow = true;
        rock.position.set(x, y, z);
        rock.rotation.set(rng() * Math.PI, rng() * Math.PI, rng() * Math.PI);
        this.scene.add(rock);
      }
    } else if (theme === 'mars') {
      // Mars-inspired crater formations with layered detail from SVG design
      // Large multi-layered craters with depth
      for (let i = 0; i < 18; i++) {
        const lat = (rng() - 0.5) * Math.PI;
        const lon = rng() * Math.PI * 2;
        const x = Math.cos(lat) * Math.cos(lon) * r;
        const y = Math.sin(lat) * r;
        const z = Math.cos(lat) * Math.sin(lon) * r;
        const craterRadius = 0.8 + rng() * 1.5;

        // Outer crater rim (brightest layer)
        const rimOuter = new THREE.Mesh(
          new THREE.TorusGeometry(craterRadius, craterRadius * 0.25, 8, 32),
          new THREE.MeshStandardMaterial({
            color: 0xb84030 + Math.floor(rng() * 0x200000),
            emissive: 0x804020,
            emissiveIntensity: 0.2,
            roughness: 0.75,
            flatShading: true,
          }),
        );
        rimOuter.castShadow = true;
        rimOuter.receiveShadow = true;
        rimOuter.position.set(x, y, z);
        rimOuter.lookAt(x * 1.15, y * 1.15, z * 1.15);
        this.scene.add(rimOuter);

        // Inner crater rim (darker)
        const rimInner = new THREE.Mesh(
          new THREE.TorusGeometry(craterRadius * 0.7, craterRadius * 0.18, 8, 32),
          new THREE.MeshStandardMaterial({
            color: 0x8a2818,
            roughness: 0.85,
            flatShading: true,
          }),
        );
        rimInner.castShadow = true;
        rimInner.receiveShadow = true;
        rimInner.position.set(x, y, z);
        rimInner.lookAt(x * 1.15, y * 1.15, z * 1.15);
        this.scene.add(rimInner);

        // Crater floor (very dark)
        const floor = new THREE.Mesh(
          new THREE.SphereGeometry(craterRadius * 0.6, 8, 8),
          new THREE.MeshStandardMaterial({
            color: 0x3a2a1a,
            roughness: 0.95,
            flatShading: true,
          }),
        );
        floor.scale.setScalar(0.9);
        floor.castShadow = true;
        floor.receiveShadow = true;
        floor.position.set(x, y, z);
        this.scene.add(floor);
      }

      // Large boulders (enhanced with SVG color palette)
      for (let i = 0; i < 45; i++) {
        const lat = (rng() - 0.5) * Math.PI;
        const lon = rng() * Math.PI * 2;
        const x = Math.cos(lat) * Math.cos(lon) * r;
        const y = Math.sin(lat) * r;
        const z = Math.cos(lat) * Math.sin(lon) * r;
        const size = 0.15 + rng() * 0.55;

        // Use Mars SVG colors: rusty reds and browns
        const marsColors = [0xb84030, 0xc04830, 0xa03420, 0xd05c3c, 0xca5038, 0x884422, 0x664422, 0x775544];
        const color = marsColors[Math.floor(rng() * marsColors.length)];

        const boulder = new THREE.Mesh(
          new THREE.IcosahedronGeometry(size, 1),
          new THREE.MeshStandardMaterial({
            color: color,
            roughness: 0.8,
            flatShading: true,
            emissive: 0x402010,
            emissiveIntensity: 0.15,
          }),
        );
        boulder.castShadow = true;
        boulder.receiveShadow = true;
        boulder.position.set(x, y, z);
        boulder.rotation.set(rng() * Math.PI, rng() * Math.PI, rng() * Math.PI);
        this.scene.add(boulder);
      }

      // Small scattered rocks and pebbles (dust-like distribution)
      for (let i = 0; i < 80; i++) {
        const lat = (rng() - 0.5) * Math.PI;
        const lon = rng() * Math.PI * 2;
        const x = Math.cos(lat) * Math.cos(lon) * r;
        const y = Math.sin(lat) * r;
        const z = Math.cos(lat) * Math.sin(lon) * r;
        const pebble = new THREE.Mesh(
          new THREE.IcosahedronGeometry(0.03 + rng() * 0.15, 0),
          new THREE.MeshStandardMaterial({
            color: 0x6a4428 + Math.floor(rng() * 0x300000),
            roughness: 0.95,
            flatShading: true,
          }),
        );
        pebble.castShadow = true;
        pebble.receiveShadow = true;
        pebble.position.set(x, y, z);
        this.scene.add(pebble);
      }

      // Dust/sand layering (semi-transparent overlays)
      for (let i = 0; i < 12; i++) {
        const lat = (rng() - 0.5) * Math.PI;
        const lon = rng() * Math.PI * 2;
        const x = Math.cos(lat) * Math.cos(lon) * r;
        const y = Math.sin(lat) * r;
        const z = Math.cos(lat) * Math.sin(lon) * r;
        const dustSize = 0.6 + rng() * 1.2;

        const dust = new THREE.Mesh(
          new THREE.SphereGeometry(dustSize, 6, 6),
          new THREE.MeshStandardMaterial({
            color: 0xc05030,
            transparent: true,
            opacity: 0.2 + rng() * 0.15,
            roughness: 0.99,
            flatShading: true,
          }),
        );
        dust.castShadow = false;
        dust.receiveShadow = true;
        dust.position.set(x, y, z);
        this.scene.add(dust);
      }

      this.spawnMarsAliens(5);
    } else if (theme === 'moon') {
      // Large crater rims (holes)
      for (let i = 0; i < 25; i++) {
        const lat = (rng() - 0.5) * Math.PI;
        const lon = rng() * Math.PI * 2;
        const x = Math.cos(lat) * Math.cos(lon) * r;
        const y = Math.sin(lat) * r;
        const z = Math.cos(lat) * Math.sin(lon) * r;
        const radius = 0.6 + rng() * 1.8;
        const depth = 0.2 + rng() * 0.3;
        const rim = new THREE.Mesh(
          new THREE.TorusGeometry(radius, radius * 0.25, 8, 32),
          new THREE.MeshStandardMaterial({ color: 0x555566, roughness: 0.95, flatShading: true }),
        );
        rim.castShadow = true;
        rim.receiveShadow = true;
        rim.position.set(x, y, z);
        rim.lookAt(x * 1.1, y * 1.1, z * 1.1);
        this.scene.add(rim);

        // Add crater floor (darker hole)
        const floor = new THREE.Mesh(
          new THREE.SphereGeometry(radius * 0.7, 8, 8),
          new THREE.MeshStandardMaterial({ color: 0x2a2a35, roughness: 0.98, flatShading: true }),
        );
        floor.scale.setScalar(0.95);
        floor.position.set(x, y, z);
        floor.position.copy(floor.position.addScaledVector(new THREE.Vector3(x, y, z).normalize(), -depth));
        this.scene.add(floor);
      }
      // Scattered rocks and boulders
      for (let i = 0; i < 60; i++) {
        const lat = (rng() - 0.5) * Math.PI;
        const lon = rng() * Math.PI * 2;
        const x = Math.cos(lat) * Math.cos(lon) * r;
        const y = Math.sin(lat) * r;
        const z = Math.cos(lat) * Math.sin(lon) * r;
        const rock = new THREE.Mesh(
          new THREE.IcosahedronGeometry(0.06 + rng() * 0.25, 0),
          new THREE.MeshStandardMaterial({ color: 0x666677 + Math.floor(rng() * 0x111111), roughness: 0.92, flatShading: true }),
        );
        rock.castShadow = true;
        rock.receiveShadow = true;
        rock.position.set(x, y, z);
        rock.rotation.set(rng() * Math.PI, rng() * Math.PI, rng() * Math.PI);
        this.scene.add(rock);
      }
    } else if (theme === 'cave') {
      // Mystical cave with stalactites, stalagmites, and cosmic space effects

      // Add cosmic/space stars in the background
      const starGeo = new THREE.BufferGeometry();
      const starPositions: number[] = [];
      for (let i = 0; i < 300; i++) {
        starPositions.push(
          (Math.random() - 0.5) * 60,
          (Math.random() - 0.5) * 60,
          (Math.random() - 0.5) * 60
        );
      }
      starGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(starPositions), 3));
      const starMat = new THREE.PointsMaterial({ color: 0xccccff, size: 0.15, sizeAttenuation: true });
      const stars = new THREE.Points(starGeo, starMat);
      this.scene.add(stars);

      // Stalactites from ceiling
      for (let i = 0; i < 25; i++) {
        const lon = rng() * Math.PI * 2;
        const x = Math.cos(lon) * (10 + rng() * 2);
        const z = Math.sin(lon) * (10 + rng() * 2);
        const stalactiteLength = 2 + rng() * 2;

        const stalactite = new THREE.Mesh(
          new THREE.ConeGeometry(0.15 + rng() * 0.1, stalactiteLength, 8, 1),
          new THREE.MeshStandardMaterial({
            color: 0x3a3a42 + Math.floor(rng() * 0x1a1a1a),
            roughness: 0.95,
            flatShading: true
          }),
        );
        stalactite.castShadow = true;
        stalactite.receiveShadow = true;
        stalactite.position.set(x, 11 - stalactiteLength * 0.5, z);
        this.scene.add(stalactite);
      }

      // Stalagmites from ground
      for (let i = 0; i < 20; i++) {
        const lon = rng() * Math.PI * 2;
        const x = Math.cos(lon) * (8 + rng() * 3);
        const z = Math.sin(lon) * (8 + rng() * 3);
        const stalagmiteLength = 1.5 + rng() * 1.8;

        const stalagmite = new THREE.Mesh(
          new THREE.ConeGeometry(0.12 + rng() * 0.08, stalagmiteLength, 6, 1),
          new THREE.MeshStandardMaterial({
            color: 0x4a4a52 + Math.floor(rng() * 0x1a1a1a),
            roughness: 0.92,
            flatShading: true
          }),
        );
        stalagmite.castShadow = true;
        stalagmite.receiveShadow = true;
        stalagmite.rotation.z = Math.PI;
        stalagmite.position.set(x, -11 + stalagmiteLength * 0.5, z);
        this.scene.add(stalagmite);
      }

      // Stone altar in center
      const altarBase = new THREE.Mesh(
        new THREE.CylinderGeometry(1.2, 1.4, 0.6, 8),
        new THREE.MeshStandardMaterial({
          color: 0x5a5a62,
          roughness: 0.85,
          flatShading: true
        }),
      );
      altarBase.castShadow = true;
      altarBase.receiveShadow = true;
      altarBase.position.y = -0.3;
      this.scene.add(altarBase);

      // Altar platform top
      const altarTop = new THREE.Mesh(
        new THREE.CylinderGeometry(1.0, 1.0, 0.3, 8),
        new THREE.MeshStandardMaterial({
          color: 0x6a6a72,
          roughness: 0.8,
          flatShading: true,
          emissive: 0x444450,
          emissiveIntensity: 0.15
        }),
      );
      altarTop.castShadow = true;
      altarTop.receiveShadow = true;
      altarTop.position.y = 0.15;
      this.scene.add(altarTop);

      // Glowing crystals around altar
      const crystalColors = [0x7744ff, 0x44ff99, 0xffaa44];
      for (let i = 0; i < 6; i++) {
        const angle = (i / 6) * Math.PI * 2;
        const crystalX = Math.cos(angle) * 1.8;
        const crystalZ = Math.sin(angle) * 1.8;

        const crystal = new THREE.Mesh(
          new THREE.OctahedronGeometry(0.25, 1),
          new THREE.MeshStandardMaterial({
            color: crystalColors[i % 3],
            emissive: crystalColors[i % 3],
            emissiveIntensity: 0.6,
            roughness: 0.3,
            metalness: 0.4,
            flatShading: true
          }),
        );
        crystal.castShadow = true;
        crystal.receiveShadow = true;
        crystal.position.set(crystalX, 0.5, crystalZ);
        crystal.scale.y *= 1.5;
        this.scene.add(crystal);
      }

      // Overhead light source (creating dramatic cave lighting)
      const caveLight = new THREE.SpotLight(0xffffdd, 1.5, 50, Math.PI * 0.3, 0.5, 1.5);
      caveLight.position.set(0, 9, 0);
      caveLight.target.position.set(0, 0, 0);
      caveLight.castShadow = true;
      caveLight.shadow.mapSize.width = 2048;
      caveLight.shadow.mapSize.height = 2048;
      this.scene.add(caveLight);
      this.scene.add(caveLight.target);
    }
  }

  private spawnCaveButterflies(): void {
    if (this.caveButterflies) this.scene.remove(this.caveButterflies);
    this.caveButterflies = new THREE.Group();

    const butterflySizes = [0.3, 0.4, 0.35, 0.45, 0.35, 0.4, 0.38, 0.42];
    const colors = [
      { wing: 0xff6b9d, body: 0x1a1a1a },
      { wing: 0xffaa00, body: 0x1a1a1a },
      { wing: 0xff00ff, body: 0x1a1a1a },
      { wing: 0x00ffff, body: 0x1a1a1a },
      { wing: 0xffa500, body: 0x1a1a1a },
      { wing: 0xff6b35, body: 0x1a1a1a },
      { wing: 0x88ff88, body: 0x1a1a1a },
      { wing: 0xffff88, body: 0x1a1a1a },
    ];

    for (let i = 0; i < 8; i++) {
      const size = butterflySizes[i];
      const color = colors[i];

      // Butterfly body
      const body = new THREE.Mesh(
        new THREE.SphereGeometry(size * 0.08, 4, 4),
        new THREE.MeshStandardMaterial({
          color: color.body,
          roughness: 0.6,
          flatShading: true
        }),
      );

      // Left wing
      const leftWing = new THREE.Mesh(
        new THREE.PlaneGeometry(size * 0.4, size * 0.5),
        new THREE.MeshStandardMaterial({
          color: color.wing,
          emissive: color.wing,
          emissiveIntensity: 0.3,
          side: THREE.DoubleSide,
          roughness: 0.4,
          metalness: 0.2,
          flatShading: true,
        }),
      );
      leftWing.position.set(-size * 0.15, 0, 0);

      // Right wing
      const rightWing = new THREE.Mesh(
        new THREE.PlaneGeometry(size * 0.4, size * 0.5),
        new THREE.MeshStandardMaterial({
          color: color.wing,
          emissive: color.wing,
          emissiveIntensity: 0.3,
          side: THREE.DoubleSide,
          roughness: 0.4,
          metalness: 0.2,
          flatShading: true,
        }),
      );
      rightWing.position.set(size * 0.15, 0, 0);

      const butterfly = new THREE.Group();
      butterfly.add(body);
      butterfly.add(leftWing);
      butterfly.add(rightWing);

      const startAngle = (i / 8) * Math.PI * 2;
      butterfly.position.set(
        Math.cos(startAngle) * 4,
        1 + Math.random() * 3,
        Math.sin(startAngle) * 4
      );

      butterfly.userData = {
        phase: Math.random() * Math.PI * 2,
        speed: 0.8 + Math.random() * 0.6,
        angle: startAngle,
        radius: 3 + Math.random() * 2,
        height: 1 + Math.random() * 3,
      };

      this.caveButterflies.add(butterfly);
    }

    this.scene.add(this.caveButterflies);
  }

  setWalkMode(on: boolean): void {
    this.mode = on ? 'walk' : 'ship';
    this.ship.visible     = !on;
    this.traveler.visible = on;
  }

  /** Altitude offset (above the normal hover height) used during the Earth-landing cinematic. */
  setShipLandingAltitude(alt: number): void {
    this.shipLandingAlt = alt;
    this.ship.rotation.x = -Math.min(0.18, alt * 0.03);
  }

  private spawnMarsAliens(count: number): void {
    if (this.marsAliensGroup) this.scene.remove(this.marsAliensGroup);
    this.marsAliensGroup = new THREE.Group();
    this.marsAliens = [];
    const rng = (() => { let s = 999; return () => { s = (s * 1664525 + 1013904223) & 0xffffffff; return (s >>> 0) / 0xffffffff; }; })();

    for (let i = 0; i < count; i++) {
      const lon = rng() * Math.PI * 2;
      const x = Math.cos(lon) * 8;
      const z = Math.sin(lon) * 8;
      const alien = this.buildAlien();
      this.marsAliens.push({ mesh: alien, x, z, vx: (rng() - 0.5) * 0.5, vz: (rng() - 0.5) * 0.5, anim: Math.random() * Math.PI * 2 });
      this.marsAliensGroup.add(alien);
    }
    this.scene.add(this.marsAliensGroup);
  }

  private buildAlien(): THREE.Group {
    const g = new THREE.Group();
    const skin = new THREE.MeshStandardMaterial({ color: 0xcc6644, roughness: 0.6, flatShading: true });

    // Tall thin body
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.12, 0.5, 4, 8), skin);
    body.position.y = 0.35;
    g.add(body);

    // Head (small)
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.15, 6, 6), skin);
    head.position.y = 0.75;
    g.add(head);

    // Three eyes
    const eyeMat = new THREE.MeshStandardMaterial({ color: 0x00ff00, emissive: 0x00ff00, emissiveIntensity: 0.8 });
    for (let i = 0; i < 3; i++) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.045, 4, 4), eyeMat);
      eye.position.set((i - 1) * 0.08, 0.8, 0.12);
      g.add(eye);
    }

    // Antennae
    for (let i = 0; i < 2; i++) {
      const antenna = new THREE.Mesh(new THREE.ConeGeometry(0.02, 0.3, 4), skin);
      antenna.position.set((i === 0 ? -0.06 : 0.06), 0.95, 0);
      antenna.rotation.z = 0.3;
      g.add(antenna);
    }

    // Legs (4)
    for (let i = 0; i < 4; i++) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.35, 0.03), skin);
      leg.position.set((i < 2 ? -0.1 : 0.1), 0.1, (i % 2 === 0 ? -0.08 : 0.08));
      g.add(leg);
    }

    return g;
  }

  private buildProjectileMesh(): THREE.Object3D {
    const g = new THREE.Group();
    const mat = new THREE.MeshStandardMaterial({
      color: 0xff5555,
      emissive: 0xff3333,
      emissiveIntensity: 0.6,
      metalness: 0.4,
      roughness: 0.3,
    });
    const core = new THREE.Mesh(new THREE.SphereGeometry(0.15, 8, 8), mat);
    core.castShadow = true;
    core.receiveShadow = true;
    g.add(core);

    const glowMat = new THREE.MeshStandardMaterial({
      color: 0xff6666,
      emissive: 0xff4444,
      emissiveIntensity: 0.4,
      wireframe: true,
    });
    const glow = new THREE.Mesh(new THREE.SphereGeometry(0.25, 8, 8), glowMat);
    glow.castShadow = true;
    g.add(glow);

    return g;
  }

  private buildUFOMesh(): THREE.Object3D {
    const g = new THREE.Group();

    // Main disc
    const discMat = new THREE.MeshStandardMaterial({
      color: 0x2a4a7f,
      emissive: 0x1a3a6f,
      emissiveIntensity: 0.3,
      metalness: 0.7,
      roughness: 0.3,
    });
    const disc = new THREE.Mesh(new THREE.ConeGeometry(0.6, 0.25, 16), discMat);
    disc.castShadow = true;
    disc.receiveShadow = true;
    g.add(disc);

    // Dome
    const domeMat = new THREE.MeshStandardMaterial({
      color: 0x4488ff,
      emissive: 0x2266ff,
      emissiveIntensity: 0.2,
      metalness: 0.4,
      roughness: 0.4,
    });
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.35, 12, 6), domeMat);
    dome.castShadow = true;
    dome.receiveShadow = true;
    dome.position.y = 0.15;
    dome.scale.y = 0.6;
    g.add(dome);

    // Windows (small glowing circles)
    const windowMat = new THREE.MeshStandardMaterial({
      color: 0xffff88,
      emissive: 0xffff44,
      emissiveIntensity: 0.5,
    });
    for (let i = 0; i < 3; i++) {
      const window = new THREE.Mesh(new THREE.SphereGeometry(0.08, 6, 6), windowMat);
      window.castShadow = true;
      const angle = (i / 3) * Math.PI * 2;
      window.position.x = Math.cos(angle) * 0.3;
      window.position.z = Math.sin(angle) * 0.3;
      window.position.y = 0.1;
      g.add(window);
    }

    // Bottom lights
    const lightMat = new THREE.MeshStandardMaterial({
      color: 0xff7722,
      emissive: 0xff5500,
      emissiveIntensity: 0.6,
    });
    const light1 = new THREE.Mesh(new THREE.SphereGeometry(0.06, 6, 6), lightMat);
    light1.castShadow = true;
    light1.position.set(-0.2, -0.15, 0);
    g.add(light1);
    const light2 = new THREE.Mesh(new THREE.SphereGeometry(0.06, 6, 6), lightMat);
    light2.castShadow = true;
    light2.position.set(0.2, -0.15, 0);
    g.add(light2);

    return g;
  }

  syncProjectiles(projectiles: Projectile[]): void {
    const alive = new Set<string>();
    for (const p of projectiles) {
      alive.add(p.id);
      let mesh = this.projectileMeshes.get(p.id);
      if (!mesh) {
        mesh = this.buildProjectileMesh();
        this.projectileMeshes.set(p.id, mesh);
        this.scene.add(mesh);
      }
      mesh.position.set(p.x, 0.5, p.z);
      const angle = Math.atan2(p.vz, p.vx);
      mesh.rotation.z = angle;
    }

    for (const [id, mesh] of this.projectileMeshes) {
      if (!alive.has(id)) {
        this.scene.remove(mesh);
        this.projectileMeshes.delete(id);
      }
    }
  }

  syncAlienUFOs(ufos: AlienUFO[]): void {
    if (!this.ufoGroup) {
      this.ufoGroup = new THREE.Group();
      this.scene.add(this.ufoGroup);
    }

    const alive = new Set<string>();
    for (const ufo of ufos) {
      alive.add(ufo.id);
      let mesh = this.ufoMeshes.get(ufo.id);
      if (!mesh) {
        mesh = this.buildUFOMesh();
        this.ufoMeshes.set(ufo.id, mesh);
        this.ufoGroup.add(mesh);
      }
      mesh.position.set(ufo.x, ufo.y, ufo.z);
      mesh.rotation.y += 0.01;
    }

    for (const [id, mesh] of this.ufoMeshes) {
      if (!alive.has(id)) {
        this.ufoGroup!.remove(mesh);
        this.ufoMeshes.delete(id);
      }
    }
  }

  updateMarsAliens(dt: number): void {
    if (!this.marsAliensGroup) return;
    for (const alien of this.marsAliens) {
      alien.anim += dt * 2;
      alien.vx += (Math.random() - 0.5) * 0.1 * dt;
      alien.vz += (Math.random() - 0.5) * 0.1 * dt;
      const speed = Math.hypot(alien.vx, alien.vz);
      if (speed > 1) {
        alien.vx = (alien.vx / speed) * 0.8;
        alien.vz = (alien.vz / speed) * 0.8;
      }
      alien.x += alien.vx * dt;
      alien.z += alien.vz * dt;
      const dist = Math.hypot(alien.x, alien.z);
      if (dist > 10) {
        const scale = 10 / dist;
        alien.x *= scale;
        alien.z *= scale;
      }
      const pos = new THREE.Vector3(alien.x, 0, alien.z).normalize().multiplyScalar(this.sphereRadius);
      const offset = pos.clone().normalize().multiplyScalar(0.6);
      alien.mesh.position.copy(pos).add(offset);
      alien.mesh.lookAt(pos);
      alien.mesh.rotation.x += Math.sin(alien.anim) * 0.01;
    }
  }

  syncPickups(pickups: Pickup[]): void {
    const alive = new Set<string>();
    for (const p of pickups) {
      if (p.collected) continue;
      alive.add(p.id);
      let mesh = this.pickupMeshes.get(p.id);
      if (!mesh) {
        mesh = this.createPickupMesh(p);
        this.pickupMeshes.set(p.id, mesh);
        this.scene.add(mesh);

        // Add glow light for orbs, hearts, and fuel pickups
        if (p.kind === 'orb') {
          const lightColor = p.orbType === 'water' ? 0x2299ff : p.orbType === 'fire' ? 0xff8800 : p.orbType === 'earth' ? 0x66cc88 : 0x9933ff;
          const light = new THREE.PointLight(lightColor, 1.2, 8);
          this.pickupLights.set(p.id, light);
          this.scene.add(light);
        } else if (p.kind === 'heart') {
          const light = new THREE.PointLight(0xff3355, 0.9, 6);
          this.pickupLights.set(p.id, light);
          this.scene.add(light);
        } else if (p.kind === 'battery' || p.kind === 'fuel') {
          const light = new THREE.PointLight(0x44ddff, 0.8, 7);
          this.pickupLights.set(p.id, light);
          this.scene.add(light);

          // Create sparkle effect for fuel/battery
          const sparkleGroup = new THREE.Group();
          for (let i = 0; i < 8; i++) {
            const sparkle = new THREE.Mesh(
              new THREE.OctahedronGeometry(0.05, 0),
              new THREE.MeshBasicMaterial({ color: 0x44ddff, transparent: true, opacity: 0.8 })
            );
            sparkle.userData.angle = (i / 8) * Math.PI * 2;
            sparkle.userData.radius = 0.4;
            sparkleGroup.add(sparkle);
          }
          this.pickupSparkles.set(p.id, sparkleGroup);
          this.scene.add(sparkleGroup);
        }
      }

      // For spherical worlds, place pickup on sphere surface
      if (this.isSphericalWorld) {
        this.tempVec3.set(p.x, 0, p.z).normalize().multiplyScalar(this.sphereRadius);
        const surfaceNormal = this.tempVec3.clone().normalize();
        mesh.position.copy(this.tempVec3).add(surfaceNormal.multiplyScalar(0.5));
        const bob = Math.sin(this.animT * 2.2 + p.x * 0.5) * 0.12;
        mesh.position.addScaledVector(surfaceNormal, bob);
      } else {
        mesh.position.set(p.x, p.kind === 'orb' ? 0.5 : 0.35, p.z);
        const bob = Math.sin(this.animT * 2.2 + p.x * 0.5) * 0.08;
        mesh.position.y += bob;
      }

      mesh.visible = true;
      if (p.kind === 'orb') mesh.rotation.y = this.animT * 0.6;

      // Update light position and sparkles for orbs and fuel pickups
      const light = this.pickupLights.get(p.id);
      if (light) {
        light.position.copy(mesh.position);
      }

      // Animate sparkles around fuel/battery pickups
      const sparkleGroup = this.pickupSparkles.get(p.id);
      if (sparkleGroup) {
        sparkleGroup.position.copy(mesh.position);
        for (let i = 0; i < sparkleGroup.children.length; i++) {
          const sparkle = sparkleGroup.children[i];
          const angle = sparkle.userData.angle + this.animT * 2.0;
          const radius = sparkle.userData.radius;
          sparkle.position.x = Math.cos(angle) * radius;
          sparkle.position.z = Math.sin(angle) * radius;
          sparkle.position.y = Math.sin(this.animT * 3.0 + i * 0.5) * 0.15;
        }
      }
    }
    for (const [id, mesh] of this.pickupMeshes) {
      if (!alive.has(id)) {
        mesh.visible = false;
        const light = this.pickupLights.get(id);
        if (light) {
          this.scene.remove(light);
          this.pickupLights.delete(id);
        }
        const sparkles = this.pickupSparkles.get(id);
        if (sparkles) {
          this.scene.remove(sparkles);
          this.pickupSparkles.delete(id);
        }
      }
    }
  }

  private createPickupMesh(p: Pickup): THREE.Object3D {
    if (p.kind === 'orb') {
      const relic = this.buildRelic(p.orbType ?? 'water');
      relic.castShadow = true;
      relic.receiveShadow = true;
      return relic;
    }
    const supplyColors: Record<string, { color: number; emissive: number; size: number }> = {
      battery: { color: 0x44ddff, emissive: 0x44ddff, size: 0.28 },
      fuel: { color: 0x44ddff, emissive: 0x44ddff, size: 0.27 },
      strawberry: { color: 0xff4466, emissive: 0xff2244, size: 0.22 },
      metal: { color: 0xaaaaaa, emissive: 0x888888, size: 0.26 },
      rocket: { color: 0xff8800, emissive: 0xff6600, size: 0.24 },
      heart: { color: 0xff3355, emissive: 0xff0033, size: 0.25 },
    };
    const supply = supplyColors[p.kind] || { color: 0xffeeaa, emissive: 0xffeeaa, size: 0.18 };
    const mesh = new THREE.Mesh(
      new THREE.OctahedronGeometry(supply.size, 0),
      new THREE.MeshStandardMaterial({
        color: supply.color, emissive: supply.emissive, emissiveIntensity: 0.6, transparent: true, opacity: 0.9,
      }),
    );
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return mesh;
  }

  private buildRelic(orbType: 'water' | 'fire' | 'moon' | 'earth'): THREE.Group {
    const g = new THREE.Group();
    const gold = new THREE.MeshStandardMaterial({
      color: 0xffd060, emissive: 0xaa8800, emissiveIntensity: 0.3,
      roughness: 0.18, metalness: 0.8, flatShading: true,
    });

    if (orbType === 'water') {
      // ── Blue teardrop gem in pointed diamond frame ──
      const gem = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.25, 0),
        new THREE.MeshStandardMaterial({
          color: 0x2299ff, emissive: 0x0055cc, emissiveIntensity: 0.5,
          roughness: 0.12, metalness: 0.15, flatShading: true,
        }),
      );
      gem.scale.set(1.0, 1.55, 0.72);

      // Top spike
      const topSpike = new THREE.Mesh(new THREE.ConeGeometry(0.10, 0.32, 4, 1), gold);
      topSpike.position.y = 0.55;
      // Bottom spike
      const botSpike = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.24, 4, 1), gold);
      botSpike.rotation.z = Math.PI;
      botSpike.position.y = -0.48;
      // Left frame bar
      const barL = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.52, 0.065), gold);
      barL.position.set(-0.27, 0.06, 0);
      barL.rotation.z = 0.52;
      // Right frame bar
      const barR = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.52, 0.065), gold);
      barR.position.set(0.27, 0.06, 0);
      barR.rotation.z = -0.52;

      g.add(gem, topSpike, botSpike, barL, barR);

    } else if (orbType === 'fire') {
      // ── Amber flame gem with gold spike corona ──
      const gem = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.24, 0),
        new THREE.MeshStandardMaterial({
          color: 0xff8800, emissive: 0xff4400, emissiveIntensity: 0.65,
          roughness: 0.18, flatShading: true,
        }),
      );
      gem.scale.set(0.9, 1.6, 0.72);
      g.add(gem);

      // Flame spikes — 5 cones fanned around the top
      const spikeX   = [-0.38, -0.18, 0.0,  0.18, 0.38];
      const spikeY   = [0.52,  0.66,  0.72, 0.66, 0.52];
      const spikeRot = [0.55,  0.22,  0.0, -0.22, -0.55];
      for (let i = 0; i < 5; i++) {
        const spike = new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.30, 3, 1), gold);
        spike.position.set(spikeX[i], spikeY[i], 0);
        spike.rotation.z = spikeRot[i];
        g.add(spike);
      }

      // Bottom base shield
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.18, 0.10, 4, 1), gold);
      base.position.y = -0.46;
      base.rotation.y = Math.PI / 4;
      const baseTip = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.18, 4, 1), gold);
      baseTip.rotation.z = Math.PI;
      baseTip.position.y = -0.58;
      g.add(base, baseTip);

    } else if (orbType === 'moon') {
      // ── Purple faceted gem in low-poly ring with ribbon knots ──
      const gem = new THREE.Mesh(
        new THREE.IcosahedronGeometry(0.30, 0),
        new THREE.MeshStandardMaterial({
          color: 0x9933ff, emissive: 0x6611cc, emissiveIntensity: 0.5,
          roughness: 0.15, metalness: 0.2, flatShading: true,
        }),
      );
      g.add(gem);

      // Low-poly ring (4-sided cross-section, 10 segments)
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.50, 0.058, 4, 10), gold);
      ring.rotation.x = Math.PI * 0.12; // slight iso tilt
      g.add(ring);

      // 4 decorative knot squares at cardinal points on the ring
      for (let i = 0; i < 4; i++) {
        const knot = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.09, 0.09), gold);
        const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
        knot.position.set(Math.cos(a) * 0.50, Math.sin(a) * 0.50 * 0.88, 0);
        g.add(knot);
      }

      // Tail ribbon — two small elongated boxes curling away from bottom
      const rib1 = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.28, 0.06), gold);
      rib1.position.set(-0.18, -0.58, 0);
      rib1.rotation.z = 0.45;
      const rib2 = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.18, 0.05), gold);
      rib2.position.set(-0.32, -0.72, 0);
      rib2.rotation.z = -0.3;
      g.add(rib1, rib2);

    } else {
      // ── Green leafy orb with gold vine frame ── (earth)
      const gem = new THREE.Mesh(
        new THREE.IcosahedronGeometry(0.28, 0),
        new THREE.MeshStandardMaterial({
          color: 0x66cc88, emissive: 0x44aa66, emissiveIntensity: 0.5,
          roughness: 0.18, metalness: 0.1, flatShading: true,
        }),
      );
      g.add(gem);

      // Vine-like gold frame wrapping around
      const vine = new THREE.Mesh(new THREE.TorusGeometry(0.48, 0.048, 4, 12), gold);
      vine.rotation.x = Math.PI * 0.25;
      vine.rotation.z = Math.PI * 0.15;
      g.add(vine);

      // 6 small leaf-like protrusions
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const leafGeo = new THREE.ConeGeometry(0.08, 0.20, 3, 1);
        const leafMat = new THREE.MeshStandardMaterial({
          color: 0x55bb77, emissive: 0x449966, emissiveIntensity: 0.4,
          roughness: 0.2, flatShading: true,
        });
        const leaf = new THREE.Mesh(leafGeo, leafMat);
        leaf.position.set(Math.cos(a) * 0.42, 0, Math.sin(a) * 0.42);
        leaf.rotation.z = a + Math.PI / 2;
        leaf.rotation.y = Math.sin(a) * 0.3;
        g.add(leaf);
      }

      // Bottom acorn-like base
      const base = new THREE.Mesh(new THREE.SphereGeometry(0.15, 4, 4), gold);
      base.position.y = -0.50;
      g.add(base);
    }

    return g;
  }

  syncHazards(hazards: Hazard[]): void {
    const alive = new Set<string>();
    for (const h of hazards) {
      alive.add(h.id);
      let mesh = this.hazardMeshes.get(h.id);
      if (!mesh) {
        mesh = this.createHazardMesh(h);
        this.hazardMeshes.set(h.id, mesh);
        this.scene.add(mesh);
      }
      mesh.position.set(h.x, h.kind === 'flare' ? 0.2 : 0, h.z);
      if (h.kind === 'blackhole') {
        const scale = 1 + Math.sin(this.animT * 3.2) * 0.05;
        mesh.scale.setScalar(scale);
      }
      if (h.kind === 'flare') {
        const mat = (mesh as THREE.Mesh).material as THREE.MeshBasicMaterial;
        const te  = h.telegraph ?? 0;
        mat.opacity = h.active ? 0.9 : Math.max(0.15, 0.15 + (1.5 - te) * 0.3);
      }
      mesh.visible = h.kind !== 'flare' || (h.telegraph ?? 0) < 1.5 || !!h.active;
    }
    for (const [id, mesh] of this.hazardMeshes) {
      if (!alive.has(id)) mesh.visible = false;
    }
  }

  private createHazardMesh(h: Hazard): THREE.Object3D {
    if (h.kind === 'blackhole') {
      const g    = new THREE.Group();
      const core = new THREE.Mesh(
        new THREE.SphereGeometry(h.radius * 0.5, 16, 16),
        new THREE.MeshBasicMaterial({ color: 0x050508 }),
      );
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(h.radius, 0.08, 8, 32),
        new THREE.MeshBasicMaterial({ color: 0x8844ff, transparent: true, opacity: 0.7 }),
      );
      ring.rotation.x = Math.PI / 2;

      // Add purple glow aura
      const glowSphere = new THREE.Mesh(
        new THREE.SphereGeometry(h.radius * 1.8, 32, 32),
        new THREE.MeshBasicMaterial({ color: 0x9955ff, transparent: true, opacity: 0.15, side: THREE.BackSide }),
      );

      // Add point light for glow
      const glowLight = new THREE.PointLight(0x9955ff, 1.5, h.radius * 4);
      glowLight.position.set(0, 0, 0);

      g.add(core, ring, glowSphere, glowLight);
      return g;
    }
    if (h.kind === 'flare') {
      return new THREE.Mesh(
        new THREE.BoxGeometry(h.radius * 2, 0.15, 0.8),
        new THREE.MeshBasicMaterial({ color: 0xffaa44, transparent: true, opacity: 0.2 }),
      );
    }
    const geo   = h.kind === 'asteroid'
      ? new THREE.DodecahedronGeometry(h.radius, 0)
      : new THREE.BoxGeometry(h.radius * 1.2, h.radius * 0.4, h.radius * 2);
    const color = h.kind === 'debris' ? 0x666655 : 0x887766;
    const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color, roughness: 0.85, flatShading: true }));
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return mesh;
  }

  setGate(x: number, z: number, open: boolean): void {
    if (!this.gateGroup) {
      const g = new THREE.Group();

      // Inner solid ring
      this.gateMesh = new THREE.Mesh(
        new THREE.TorusGeometry(1.4, 0.10, 8, 40),
        new THREE.MeshStandardMaterial({ color: 0x66ffaa, emissive: 0x22aa66, emissiveIntensity: 0.15, transparent: true, opacity: 0.4 }),
      );
      this.gateMesh.rotation.x = Math.PI / 2;
      this.gateMesh.name = 'inner';
      g.add(this.gateMesh);

      // Outer spinning ring
      const outer = new THREE.Mesh(
        new THREE.TorusGeometry(2.2, 0.045, 4, 48),
        new THREE.MeshBasicMaterial({ color: 0x44ffcc, transparent: true, opacity: 0.12 }),
      );
      outer.rotation.x = Math.PI / 2;
      outer.name = 'outer';
      g.add(outer);

      // Ground disc glow
      const floor = new THREE.Mesh(
        new THREE.CircleGeometry(1.4, 40),
        new THREE.MeshBasicMaterial({ color: 0x44ffaa, transparent: true, opacity: 0.05, side: THREE.DoubleSide }),
      );
      floor.rotation.x = -Math.PI / 2;
      floor.position.y = -0.78;
      floor.name = 'floor';
      g.add(floor);

      // Vertical beam — only visible when open
      const beam = new THREE.Mesh(
        new THREE.CylinderGeometry(0.08, 0.8, 5, 12, 1, true),
        new THREE.MeshBasicMaterial({ color: 0x88ffcc, transparent: true, opacity: 0, side: THREE.DoubleSide }),
      );
      beam.position.y = 1.8;
      beam.name = 'beam';
      g.add(beam);

      // Gate light
      const light = new THREE.PointLight(0x44ffaa, 0, 10);
      light.name = 'gatelight';
      g.add(light);

      this.gateGroup = g;
      this.scene.add(g);
    }

    this.gateGroup.position.set(x, 0.8, z);

    const inner = this.gateGroup.getObjectByName('inner') as THREE.Mesh;
    const outer = this.gateGroup.getObjectByName('outer') as THREE.Mesh;
    const floor = this.gateGroup.getObjectByName('floor') as THREE.Mesh;
    const beam  = this.gateGroup.getObjectByName('beam')  as THREE.Mesh;
    const light = this.gateGroup.getObjectByName('gatelight') as THREE.PointLight;

    const pulse = 0.5 + Math.sin(this.animT * 3.2) * 0.5;
    if (open) {
      (inner.material as THREE.MeshStandardMaterial).emissiveIntensity = 1.2 + pulse * 0.5;
      (inner.material as THREE.MeshStandardMaterial).opacity = 0.9 + pulse * 0.1;
      (outer.material as THREE.MeshBasicMaterial).opacity = 0.25 + pulse * 0.12;
      (floor.material as THREE.MeshBasicMaterial).opacity = 0.18 + pulse * 0.06;
      (beam.material  as THREE.MeshBasicMaterial).opacity = 0.12 + pulse * 0.08;
      light.intensity = 1.5 + pulse * 0.6;
      outer.rotation.z = this.animT * 0.7;
    } else {
      (inner.material as THREE.MeshStandardMaterial).emissiveIntensity = 0.15;
      (inner.material as THREE.MeshStandardMaterial).opacity = 0.35;
      (outer.material as THREE.MeshBasicMaterial).opacity = 0.06;
      (floor.material as THREE.MeshBasicMaterial).opacity = 0.03;
      (beam.material  as THREE.MeshBasicMaterial).opacity = 0;
      light.intensity = 0;
    }
  }

  setGuideLight(x: number, z: number, visible: boolean): void {
    if (!this.guideLight) {
      this.guideLight = new THREE.PointLight(0xaaffcc, 2, 12);
      const orb = new THREE.Mesh(
        new THREE.SphereGeometry(0.25, 12, 12),
        new THREE.MeshBasicMaterial({ color: 0xccffee }),
      );
      this.guideLight.add(orb);
      this.scene.add(this.guideLight);
    }
    this.guideLight.visible = visible;
    this.guideLight.position.set(x, 1.2 + Math.sin(Date.now() * 0.003) * 0.15, z);
  }

  clearSprout(): void {
    if (this.sprout) {
      this.scene.remove(this.sprout);
      this.sprout = undefined;
    }
  }

  setSprout(scale: number): void {
    if (!this.sprout) {
      this.sprout = new THREE.Group();

      // Main trunk — clearly visible column below the canopy
      const trunkMat = new THREE.MeshStandardMaterial({ color: 0x4a3a2a, roughness: 0.85, flatShading: true });
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.18, 0.9, 9), trunkMat);
      trunk.castShadow = true;
      trunk.receiveShadow = true;
      trunk.position.y = 0.45;
      this.sprout.add(trunk);

      // Root flare at the base for a grounded look
      const rootFlare = new THREE.Mesh(new THREE.ConeGeometry(0.26, 0.22, 9), trunkMat);
      rootFlare.position.y = 0.08;
      rootFlare.castShadow = true;
      rootFlare.receiveShadow = true;
      this.sprout.add(rootFlare);

      // Branches: real start→end limbs from the upper trunk out into the canopy,
      // oriented with a quaternion so they actually connect trunk to foliage.
      const branchMat = new THREE.MeshStandardMaterial({ color: 0x5a4a3a, roughness: 0.88, flatShading: true });
      const limbCount = 6;
      const limbEnds: THREE.Vector3[] = [];
      for (let i = 0; i < limbCount; i++) {
        const angle = (i / limbCount) * Math.PI * 2 + (i % 2) * 0.35;
        const start = new THREE.Vector3(Math.cos(angle) * 0.09, 0.62 + (i % 3) * 0.06, Math.sin(angle) * 0.09);
        const endRadius = 0.32 + Math.random() * 0.16;
        const endY = 1.05 + Math.random() * 0.35;
        const end = new THREE.Vector3(Math.cos(angle) * endRadius, endY, Math.sin(angle) * endRadius);
        limbEnds.push(end);

        const dir = end.clone().sub(start);
        const len = dir.length();
        const branch = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.075, len, 6), branchMat);
        branch.castShadow = true;
        branch.receiveShadow = true;
        branch.position.copy(start).add(end).multiplyScalar(0.5);
        branch.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
        this.sprout.add(branch);
      }

      // Canopy — foliage clusters gathered above the trunk top, roughly at/around
      // each branch tip, plus a rounded apex cluster to close off the crown.
      const foliagePositions: Array<{ x: number; y: number; z: number; size: number }> = [];
      limbEnds.forEach((end) => {
        foliagePositions.push({ x: end.x * 1.15, y: end.y + 0.12, z: end.z * 1.15, size: 0.36 + Math.random() * 0.14 });
        // secondary smaller puff near the same limb for fullness
        foliagePositions.push({
          x: end.x * 0.7 + (Math.random() - 0.5) * 0.15,
          y: end.y - 0.08 + Math.random() * 0.15,
          z: end.z * 0.7 + (Math.random() - 0.5) * 0.15,
          size: 0.26 + Math.random() * 0.12,
        });
      });
      // Apex cluster to round out the top of the crown
      foliagePositions.push({ x: 0, y: 1.55, z: 0, size: 0.4 });
      foliagePositions.push({ x: 0.15, y: 1.42, z: -0.1, size: 0.3 });
      foliagePositions.push({ x: -0.15, y: 1.4, z: 0.12, size: 0.3 });

      foliagePositions.forEach((pos, idx) => {
        const foliage = new THREE.Mesh(
          new THREE.IcosahedronGeometry(pos.size, 2),
          new THREE.MeshStandardMaterial({
            color: 0x4aaa4a + Math.floor(Math.random() * 0x2a4a2a),
            emissive: 0x2a7a2a,
            emissiveIntensity: 0.35,
            roughness: 0.7,
            flatShading: true,
          }),
        );
        foliage.castShadow = true;
        foliage.receiveShadow = true;
        foliage.position.set(pos.x, pos.y, pos.z);
        foliage.name = `foliage${idx}`;
        this.sprout!.add(foliage);
      });
      this.sprout.userData.foliageCount = foliagePositions.length;

      // Flowers throughout the canopy (appear at 70% growth)
      const flowerCount = 12;
      for (let i = 0; i < flowerCount; i++) {
        const angle = Math.random() * Math.PI * 2;
        const height = 1.05 + Math.random() * 0.65;
        const radius = 0.15 + Math.random() * 0.4;
        const flowerX = Math.cos(angle) * radius;
        const flowerZ = Math.sin(angle) * radius;

        const flower = new THREE.Mesh(
          new THREE.OctahedronGeometry(0.08, 1),
          new THREE.MeshStandardMaterial({
            color: [0xff6b9d, 0xffaa00, 0xff6b35, 0xffa500, 0xff00ff][Math.floor(Math.random() * 5)],
            emissive: [0xff6b9d, 0xffaa00, 0xff6b35, 0xffa500, 0xff00ff][Math.floor(Math.random() * 5)],
            emissiveIntensity: 0,
            metalness: 0.3,
            roughness: 0.4,
            flatShading: true
          }),
        );
        flower.castShadow = true;
        flower.receiveShadow = true;
        flower.position.set(flowerX, height, flowerZ);
        flower.userData.minScale = 0.7;
        flower.name = `flower${i}`;
        this.sprout.add(flower);
      }
      this.sprout.userData.flowerCount = flowerCount;

      // Medium ethereal glow aura, centered on the canopy
      const glowGeo = new THREE.SphereGeometry(1.0, 24, 24);
      const glowMat = new THREE.MeshBasicMaterial({
        color: 0x88ff88,
        transparent: true,
        opacity: 0,
        side: THREE.BackSide,
        depthWrite: false
      });
      const glow = new THREE.Mesh(glowGeo, glowMat);
      glow.name = 'glow';
      glow.position.y = 1.3;
      this.sprout.add(glow);

      // Sparkle particles around the canopy
      const sparkleGeo = new THREE.BufferGeometry();
      const sparklePositions: number[] = [];
      for (let i = 0; i < 150; i++) {
        const angle = Math.random() * Math.PI * 2;
        const height = 0.9 + Math.random() * 1.1;
        const radius = 0.5 + Math.random() * 0.7;
        sparklePositions.push(
          Math.cos(angle) * radius,
          height,
          Math.sin(angle) * radius
        );
      }
      sparkleGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(sparklePositions), 3));
      const sparkleMat = new THREE.PointsMaterial({
        color: 0xffff88,
        size: 0.06,
        transparent: true,
        opacity: 0,
        sizeAttenuation: true
      });
      const sparkles = new THREE.Points(sparkleGeo, sparkleMat);
      sparkles.name = 'sparkles';
      this.sprout.add(sparkles);

      this.scene.add(this.sprout);
    }

    // Scale the entire tree 2x the base size (realistic character proportions)
    this.sprout.scale.setScalar(Math.max(0.3, scale) * 2);

    // Update canopy foliage visibility and glow (grows in with ritual progress)
    const foliageCount = (this.sprout.userData.foliageCount as number) ?? 0;
    for (let i = 0; i < foliageCount; i++) {
      const foliage = this.sprout.getObjectByName(`foliage${i}`) as THREE.Mesh;
      if (foliage && foliage.material instanceof THREE.MeshStandardMaterial) {
        foliage.visible = scale >= 0.3;
        foliage.material.emissiveIntensity = 0.3 + scale * 0.6;
      }
    }

    // Update flowers visibility and glow
    const flowerCount = (this.sprout.userData.flowerCount as number) ?? 0;
    for (let i = 0; i < flowerCount; i++) {
      const flower = this.sprout.getObjectByName(`flower${i}`) as THREE.Mesh;
      if (flower && flower.material instanceof THREE.MeshStandardMaterial) {
        flower.visible = scale >= 0.7;
        flower.material.emissiveIntensity = scale >= 0.7 ? (0.4 + (scale - 0.7) * 2.5) : 0;
      }
    }

    // Update main glow aura
    const glow = this.sprout.getObjectByName('glow') as THREE.Mesh;
    if (glow && glow.material instanceof THREE.MeshBasicMaterial) {
      glow.material.opacity = Math.max(0, (scale - 0.4) * 0.8);
      if (scale >= 0.7) {
        glow.material.color.setHex(0xffff99);
      }
    }

    // Update sparkles
    const sparkles = this.sprout.getObjectByName('sparkles') as THREE.Points;
    if (sparkles && sparkles.material instanceof THREE.PointsMaterial) {
      sparkles.material.opacity = Math.max(0, (scale - 0.4) * 1.2);
      // Animate sparkles with pulsing
      (sparkles.material as any).size = 0.08 * (0.8 + Math.sin(this.animT * 3) * 0.5);
    }
  }

  updateCamera(player: PlayerState, _scrollZ = 0, jumpTimer = 0): void {
    const target = this.mode === 'ship' ? this.ship : this.traveler;

    // Calculate jump height using parabolic trajectory
    let jumpHeight = 0;
    if (jumpTimer > 0) {
      const jumpProgress = 1 - jumpTimer / 0.6;
      jumpHeight = Math.sin(jumpProgress * Math.PI) * 2;
    }

    target.position.set(player.x, jumpHeight, player.z);
    target.position.y += this.mode === 'ship' ? 0.2 + this.shipLandingAlt : 0;

    // UFO movement trail — soft glowing effect
    if (this.mode === 'ship') {
      const dx = player.x - this.prevShipX;
      const dz = player.z - this.prevShipZ;
      if (Math.hypot(dx, dz) > 0.008) {
        const mat = new THREE.MeshBasicMaterial({
          color: 0x44ddff,
          transparent: true,
          opacity: 0.52,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        });
        const mesh = new THREE.Mesh(this.trailRingGeo, mat);
        mesh.rotation.x = Math.PI / 2;
        mesh.position.set(player.x, 0.08 + jumpHeight, player.z);
        this.scene.add(mesh);
        this.shipTrail.push({ mat, mesh, age: 0 });
      }
      this.prevShipX = player.x;
      this.prevShipZ = player.z;
    }
    if (this.hitFlashT > 0) {
      this.hitFlashT = Math.max(0, this.hitFlashT - 0.016);
      const flash = this.hitFlashT / 1.2;
      this.ship.traverse((child) => {
        if (child instanceof THREE.Mesh && child.material instanceof THREE.MeshStandardMaterial) {
          if (flash > 0) {
            child.material.emissiveIntensity = 0.22 + flash * 1.8;
            child.material.emissive.setHex(0xff4466);
          } else {
            child.material.emissive.setHex(child === this.ship.children[0] ? 0x2244aa : 0x3355aa);
            child.material.emissiveIntensity = child === this.ship.children[0] ? 0.22 : 0.4;
          }
        }
      });
    }
    // 3rd-person camera: for spheres, look inward from outside; for flat, behind and above
    const isSpherical = this.ground && (this.ground.geometry as THREE.IcosahedronGeometry).type === 'IcosahedronGeometry';
    if (isSpherical) {
      // Spherical world: position camera outside sphere looking inward
      const playerPosFlat = new THREE.Vector3(player.x, 0, player.z);
      if (playerPosFlat.length() < 0.1) {
        // Player at origin, use default position
        playerPosFlat.set(0, 0, this.sphereRadius);
      } else {
        playerPosFlat.normalize().multiplyScalar(this.sphereRadius);
      }
      const outDir = playerPosFlat.clone().normalize();
      const camDist = 8;
      this.camera.position.copy(outDir).multiplyScalar(this.sphereRadius + camDist);
      this.camera.lookAt(player.x, 0, player.z);
    } else {
      // Flat world: traditional 3rd-person
      this.camera.position.set(player.x, 9, player.z + 9);
      this.camera.lookAt(player.x, 1.2, player.z);
    }
    if (this.accentLight) {
      this.accentLight.position.set(player.x, 4, player.z - 6);
    }
    if (this.stars) {
      this.stars.position.set(player.x * 0.05, 0, player.z * 0.02);
    }
  }

  render(): void {
    this.animT += 0.016;

    // Ship trail fade
    for (let i = this.shipTrail.length - 1; i >= 0; i--) {
      const p = this.shipTrail[i];
      p.age += 0.016;
      const duration = 0.85;
      if (p.age >= duration) {
        this.scene.remove(p.mesh);
        p.mat.dispose();
        this.shipTrail.splice(i, 1);
        continue;
      }
      const progress = p.age / duration;
      // Smooth fade-out curve for ethereal feel
      const fadeAlpha = Math.pow(1 - progress, 1.5);
      p.mat.opacity = fadeAlpha * 0.52;
      // Soft expansion and fade
      p.mesh.scale.setScalar(1 + progress * 1.2);
    }

    // Animate asteroid field dust
    if (this.dustParticles) {
      this.dustParticles.rotation.x += 0.0001;
      this.dustParticles.rotation.y += 0.00015;
      const positions = this.dustParticles.geometry.getAttribute('position') as THREE.BufferAttribute;
      const posArray = positions.array as Float32Array;
      for (let i = 0; i < posArray.length; i += 3) {
        posArray[i] += Math.sin(this.animT * 0.5 + i) * 0.001; // Subtle drift
      }
      positions.needsUpdate = true;
    }

    // Animate landing gate
    if (this.landingGate) {
      this.landingGate.rotation.z += 0.005; // Slow rotation
      this.landingGate.children.forEach(child => {
        if (child instanceof THREE.Light) {
          const light = child as THREE.PointLight;
          light.intensity = 2 + Math.sin(this.animT * 2) * 0.5; // Pulsing glow
        }
      });
    }

    // Animate destination planet
    if (this.destinationPlanet) {
      this.destinationPlanet.rotation.y += 0.001; // Slow rotation
      this.destinationPlanet.rotation.x += 0.0005; // Subtle tilt
      // Gentle bob up/down
      this.destinationPlanet.position.y = Math.sin(this.animT * 0.5) * 1.5;
    }

    // Animate spaceship
    if (this.spaceship) {
      this.spaceship.rotation.z += 0.01; // Rotating
      // Hover up/down
      this.spaceship.position.y = 3 + Math.sin(this.animT * 1.2) * 0.3;
      // Teleport beam pulse
      if (this.teleportBeam && this.teleportBeam.material instanceof THREE.MeshStandardMaterial) {
        const mat = this.teleportBeam.material;
        mat.emissiveIntensity = 0.7 + Math.sin(this.animT * 3) * 0.3;
      }
    }

    this.updateCaveButterflies();
    this.updateMarsAliens(0.016);
    this.updateStarTwinkle();
    this.renderer.render(this.scene, this.camera);
  }

  private updateCaveButterflies(): void {
    if (!this.caveButterflies) return;

    this.caveButterflies.children.forEach((butterfly) => {
      const data = butterfly.userData;
      data.phase += data.speed * 0.016;

      // Orbital motion around tree
      const orbitX = Math.cos(data.angle + data.phase * 0.3) * data.radius;
      const orbitZ = Math.sin(data.angle + data.phase * 0.3) * data.radius;
      const floatY = data.height + Math.sin(data.phase * 0.8) * 1.5;

      butterfly.position.set(orbitX, floatY, orbitZ);

      // Wing flapping
      const leftWing = butterfly.children[1] as THREE.Mesh;
      const rightWing = butterfly.children[2] as THREE.Mesh;
      if (leftWing && rightWing) {
        const wingFlap = Math.sin(data.phase * 12) * 0.6;
        leftWing.rotation.z = -0.4 + wingFlap * 0.5;
        rightWing.rotation.z = 0.4 + wingFlap * 0.5;
      }

      // Look toward center (tree)
      butterfly.lookAt(0, butterfly.position.y * 0.8, 0);
    });
  }

  private updateStarTwinkle(): void {
    const mediumStars = (this as any).mediumStars;
    if (!mediumStars) return;

    const opacityAttr = mediumStars.geometry.getAttribute('opacity') as THREE.BufferAttribute;
    const speeds = (mediumStars as any).twinkleSpeeds as Float32Array;
    const phases = (mediumStars as any).twinklePhases as Float32Array;
    const baseOpacities = (mediumStars as any).mediumOpacities as Float32Array;

    for (let i = 0; i < speeds.length; i++) {
      phases[i] += speeds[i] * 0.016;
      const twinkle = 0.5 + Math.sin(phases[i]) * 0.5;
      opacityAttr.array[i] = baseOpacities[i] * (0.3 + twinkle * 0.7);
    }
    opacityAttr.needsUpdate = true;
    (mediumStars.material as THREE.PointsMaterial).opacity = 0.8;

    // Update pulsing colored stars (pulsars)
    this.scene.traverse((obj) => {
      if ((obj as any).pulsePhase !== undefined) {
        (obj as any).pulsePhase += (obj as any).pulseSpeed * 0.016;
        const pulse = 0.5 + Math.sin((obj as any).pulsePhase) * 0.5;
        if (obj instanceof THREE.Mesh && obj.material instanceof THREE.MeshBasicMaterial) {
          const baseMat = obj.material as THREE.MeshBasicMaterial;
          baseMat.opacity = (0.4 + pulse * 0.5);
        }
      }
    });
  }

  private buildDestinationPlanet(type: 'halley' | 'mars' | 'moon' | 'earth'): void {
    this.destinationPlanet = new THREE.Group();
    this.destinationPlanet.position.z = -240; // Far ahead, as destination

    const colors: Record<string, { sphere: number; glow: number }> = {
      halley: { sphere: 0x4488ff, glow: 0x2266ff },
      mars: { sphere: 0xff6633, glow: 0xff4411 },
      moon: { sphere: 0xccccdd, glow: 0xaaaacc },
      earth: { sphere: 0x33aa88, glow: 0x22cc99 },
    };
    const color = colors[type] || colors.halley;

    // Planet sphere
    const planetGeo = new THREE.IcosahedronGeometry(8, 3);
    const planetMat = new THREE.MeshStandardMaterial({
      color: color.sphere,
      emissive: color.glow,
      emissiveIntensity: 0.4,
      metalness: 0.1,
      roughness: 0.6,
    });
    const planet = new THREE.Mesh(planetGeo, planetMat);
    planet.castShadow = true;
    planet.receiveShadow = true;
    this.destinationPlanet.add(planet);

    // Glowing atmosphere
    const atmosphereGeo = new THREE.IcosahedronGeometry(8.5, 2);
    const atmosphereMat = new THREE.MeshStandardMaterial({
      color: color.glow,
      emissive: color.glow,
      emissiveIntensity: 0.3,
      transparent: true,
      opacity: 0.2,
      side: THREE.BackSide,
    });
    const atmosphere = new THREE.Mesh(atmosphereGeo, atmosphereMat);
    this.destinationPlanet.add(atmosphere);

    // Glowing light
    const light = new THREE.PointLight(color.glow, 3, 60);
    this.destinationPlanet.add(light);

    this.scene.add(this.destinationPlanet);
  }

  private buildSpaceshipTeleport(): void {
    this.spaceship = new THREE.Group();
    this.spaceship.position.set(0, 3, 5); // Near player at each location

    // Spaceship body (simple geometric form)
    const bodyGeo = new THREE.ConeGeometry(0.8, 2, 8);
    const bodyMat = new THREE.MeshStandardMaterial({
      color: 0xcccccc,
      emissive: 0x444444,
      metalness: 0.7,
      roughness: 0.3,
    });
    const body = new THREE.Mesh(bodyGeo, bodyMat);
    body.castShadow = true;
    body.receiveShadow = true;
    body.position.y = 1;
    this.spaceship.add(body);

    // Cockpit window
    const windowGeo = new THREE.SphereGeometry(0.3, 8, 8);
    const windowMat = new THREE.MeshStandardMaterial({
      color: 0x2288ff,
      emissive: 0x4499ff,
      emissiveIntensity: 0.8,
      metalness: 0.9,
    });
    const window1 = new THREE.Mesh(windowGeo, windowMat);
    window1.position.set(-0.3, 2.2, 0.2);
    window1.scale.setScalar(0.25);
    this.spaceship.add(window1);

    const window2 = new THREE.Mesh(windowGeo, windowMat);
    window2.position.set(0.3, 2.2, 0.2);
    window2.scale.setScalar(0.25);
    this.spaceship.add(window2);

    // Thruster rings (3)
    for (let i = 0; i < 3; i++) {
      const ringGeo = new THREE.TorusGeometry(0.6, 0.1, 8, 32);
      const ringMat = new THREE.MeshStandardMaterial({
        color: 0xff8844,
        emissive: 0xff6633,
        emissiveIntensity: 0.6,
        metalness: 0.8,
      });
      const ring = new THREE.Mesh(ringGeo, ringMat);
      ring.rotation.x = Math.PI / 2;
      ring.position.y = 0.2 - i * 0.5;
      this.spaceship.add(ring);
    }

    // Teleport beam (cylinder with glow)
    const beamGeo = new THREE.CylinderGeometry(3, 3, 0.2, 32);
    const beamMat = new THREE.MeshStandardMaterial({
      color: 0x44ddff,
      emissive: 0x2288ff,
      emissiveIntensity: 0.9,
      transparent: true,
      opacity: 0.4,
      side: THREE.DoubleSide,
    });
    this.teleportBeam = new THREE.Mesh(beamGeo, beamMat);
    this.teleportBeam.position.y = -1.5;
    this.spaceship.add(this.teleportBeam);

    // Spaceship light
    const light = new THREE.PointLight(0x44ddff, 2, 20);
    light.position.y = 1;
    this.spaceship.add(light);

    this.scene.add(this.spaceship);
  }

  private buildAsteroidFieldVisuals(): void {
    // Create dust particles for visual noise
    const dustCount = 400;
    const dustPos = new Float32Array(dustCount * 3);
    for (let i = 0; i < dustCount; i++) {
      dustPos[i * 3]     = (Math.random() - 0.5) * 40;
      dustPos[i * 3 + 1] = (Math.random() - 0.5) * 30;
      dustPos[i * 3 + 2] = (Math.random() - 0.5) * 200 - 10;
    }
    const dustGeo = new THREE.BufferGeometry();
    dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
    this.dustParticles = new THREE.Points(
      dustGeo,
      new THREE.PointsMaterial({
        color: 0x888888,
        size: 0.05,
        transparent: true,
        opacity: 0.3,
        sizeAttenuation: true,
      }),
    );
    this.scene.add(this.dustParticles);

    // Create landing gate/entrance line (marks arrival at Halley's Comet)
    this.landingGate = new THREE.Group();

    // Gate frame - a large glowing ring
    const gateGeometry = new THREE.TorusGeometry(5, 0.3, 16, 100);
    const gateMaterial = new THREE.MeshStandardMaterial({
      color: 0x44ddff,
      emissive: 0x2288ff,
      emissiveIntensity: 0.8,
      metalness: 0.6,
      roughness: 0.2,
    });
    const gateRing = new THREE.Mesh(gateGeometry, gateMaterial);
    gateRing.position.z = -220; // Far ahead, as destination
    gateRing.rotation.x = Math.PI / 4; // Tilt for visual interest
    this.landingGate.add(gateRing);

    // Glowing lines radiating from gate center
    const lineGeometry = new THREE.BufferGeometry();
    const linePositions = new Float32Array(6 * 2 * 3); // 6 lines, 2 points each, 3 coords
    for (let i = 0; i < 6; i++) {
      const angle = (i / 6) * Math.PI * 2;
      const x1 = Math.cos(angle) * 0;
      const y1 = Math.sin(angle) * 0;
      const x2 = Math.cos(angle) * 6.5;
      const y2 = Math.sin(angle) * 6.5;

      linePositions[i * 6]     = x1;
      linePositions[i * 6 + 1] = y1;
      linePositions[i * 6 + 2] = 0;
      linePositions[i * 6 + 3] = x2;
      linePositions[i * 6 + 4] = y2;
      linePositions[i * 6 + 5] = 0;
    }
    lineGeometry.setAttribute('position', new THREE.BufferAttribute(linePositions, 3));
    const lineMaterial = new THREE.LineBasicMaterial({
      color: 0x44ddff,
      linewidth: 2,
      transparent: true,
      opacity: 0.6,
    });
    const lines = new THREE.LineSegments(lineGeometry, lineMaterial);
    lines.position.z = gateRing.position.z;
    lines.rotation.x = gateRing.rotation.x;
    this.landingGate.add(lines);

    // Pulsing core light
    const gateLight = new THREE.PointLight(0x2288ff, 2, 50);
    gateLight.position.z = -220;
    this.landingGate.add(gateLight);

    this.scene.add(this.landingGate);
  }
}
