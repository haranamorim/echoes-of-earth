import * as THREE from 'three';
import type { Hazard, Pickup, PlayerState, SceneId } from './types';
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
  private hazardMeshes  = new Map<string, THREE.Object3D>();
  private gateMesh?  : THREE.Mesh;
  private guideLight?: THREE.PointLight;
  private sprout?    : THREE.Group;
  private mode       : 'ship' | 'walk' = 'ship';
  private hubDecor   : THREE.Group | null = null;
  private earthRuins : THREE.Group | null = null;
  private gateGroup? : THREE.Group;
  private hitFlashT  = 0;
  private animT      = 0;
  private accentLight: THREE.PointLight | null = null;
  private skyMat?    : THREE.ShaderMaterial;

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

  // ── Constructor ─────────────────────────────────────────────────────────
  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setClearColor(0x121212);

    // Game scene lighting
    this.scene.add(new THREE.AmbientLight(0xffffff, 0.45));
    const dir = new THREE.DirectionalLight(0xffffff, 0.9);
    dir.position.set(4, 8, 6);
    this.scene.add(dir);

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
    const count = 3500;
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
      this.nextShootingStarT = t + 1.2 + Math.random() * 2.8;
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
    const count = 500;
    const pos   = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      pos[i * 3]     = (Math.random() - 0.5) * 200;
      pos[i * 3 + 1] = (Math.random() - 0.5) * 120 + 20;
      pos[i * 3 + 2] = (Math.random() - 0.5) * 200 - 40;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.stars = new THREE.Points(
      geo,
      new THREE.PointsMaterial({ color: 0xffffff, size: 0.15, transparent: true, opacity: 0.7 }),
    );
    this.scene.add(this.stars);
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
    this.scene.fog = new THREE.Fog(p.fog, 14, 85);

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
      // Scattered floating asteroids
      for (let i = 0; i < 10; i++) {
        const angle = rng() * Math.PI * 2;
        const radius = 7 + rng() * 5;
        const rock = new THREE.Mesh(
          new THREE.IcosahedronGeometry(0.18 + rng() * 0.38, 0),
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
      const mat = new THREE.MeshStandardMaterial({
        color: 0xeeddcc, emissive: 0xffeedd, emissiveIntensity: 0.35,
        roughness: 0.9, flatShading: true,
      });
      const shapes: Array<{ mesh: THREE.Mesh; y: number }> = [
        { mesh: new THREE.Mesh(new THREE.BoxGeometry(1.2, 2.4, 0.4), mat), y: 1.2 },
        { mesh: new THREE.Mesh(new THREE.BoxGeometry(0.8, 1.6, 0.35), mat), y: 0.8 },
        { mesh: new THREE.Mesh(new THREE.ConeGeometry(0.9, 2.2, 3, 1), mat), y: 1.1 },
        { mesh: new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.6, 1.6), mat), y: 0.3 },
        { mesh: new THREE.Mesh(new THREE.BoxGeometry(0.5, 3.2, 0.3), mat), y: 1.6 },
      ];
      const positions = [
        { x: -5, z: -8 }, { x: 4, z: -12 }, { x: -2, z: -16 }, { x: 6, z: -18 }, { x: 0, z: -22 },
      ];
      shapes.forEach((s, i) => {
        s.mesh.position.set(positions[i].x, s.y, positions[i].z);
        this.earthRuins!.add(s.mesh);
      });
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

  renderRelicPreviews(t: number, collected: { water: boolean; fire: boolean; moon: boolean }): void {
    const types: Array<'water' | 'fire' | 'moon'> = ['water', 'fire', 'moon'];
    this.relicPrevRenderers.forEach((renderer, i) => {
      if (!collected[types[i]]) return;
      this.relicPrevMeshes[i].rotation.y = t * 1.15;
      this.relicPrevMeshes[i].rotation.x = Math.sin(t * 0.55) * 0.14;
      renderer.render(this.relicPrevScenes[i], this.relicPrevCam);
    });
  }

  initRelicModal(type: 'water' | 'fire' | 'moon'): void {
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
      new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88, flatShading: true }),
    );
    this.ground.rotation.x = -Math.PI / 2;
    this.ground.position.y = -0.6;
    this.ground.visible    = visible;
    this.scene.add(this.ground);
  }

  setSphericalWorld(sceneId: SceneId): void {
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
      earth: { baseCol: [0.3, 0.7, 0.4], accentCol: [0.2, 0.5, 0.3], detailFn: (x, _y, z) => Math.sin(x * 0.45) * 0.25 + Math.cos(z * 0.38) * 0.2 },
    };

    const key = sceneId.includes('halley') ? 'halley' : sceneId.includes('mars') ? 'mars' : sceneId.includes('moon') ? 'moon' : 'earth';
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
      new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, flatShading: true }),
    );
    this.scene.add(this.ground);

    // Add surface detail objects per theme
    this.addSphereSurfaceDetails(key);
  }

  private addSphereSurfaceDetails(theme: string): void {
    const rng = (() => { let s = 42; return () => { s = (s * 1664525 + 1013904223) & 0xffffffff; return (s >>> 0) / 0xffffffff; }; })();
    const r = this.sphereRadius;

    if (theme === 'halley') {
      for (let i = 0; i < 12; i++) {
        const lat = (rng() - 0.5) * Math.PI;
        const lon = rng() * Math.PI * 2;
        const x = Math.cos(lat) * Math.cos(lon) * r;
        const y = Math.sin(lat) * r;
        const z = Math.cos(lat) * Math.sin(lon) * r;
        const spike = new THREE.Mesh(
          new THREE.ConeGeometry(0.15, 0.6, 6, 1),
          new THREE.MeshStandardMaterial({ color: 0xaabbdd, emissive: 0x5599bb, emissiveIntensity: 0.2, flatShading: true }),
        );
        spike.position.set(x, y, z);
        spike.lookAt(x * 1.2, y * 1.2, z * 1.2);
        this.scene.add(spike);
      }
    } else if (theme === 'mars') {
      for (let i = 0; i < 15; i++) {
        const lat = (rng() - 0.5) * Math.PI;
        const lon = rng() * Math.PI * 2;
        const x = Math.cos(lat) * Math.cos(lon) * r;
        const y = Math.sin(lat) * r;
        const z = Math.cos(lat) * Math.sin(lon) * r;
        const boulder = new THREE.Mesh(
          new THREE.IcosahedronGeometry(0.25 + rng() * 0.35, 0),
          new THREE.MeshStandardMaterial({ color: 0x8866440, roughness: 0.9, flatShading: true }),
        );
        boulder.position.set(x, y, z);
        boulder.rotation.set(rng() * Math.PI, rng() * Math.PI, rng() * Math.PI);
        this.scene.add(boulder);
      }
      this.spawnMarsAliens(5);
    } else if (theme === 'moon') {
      for (let i = 0; i < 8; i++) {
        const lat = (rng() - 0.5) * Math.PI;
        const lon = rng() * Math.PI * 2;
        const x = Math.cos(lat) * Math.cos(lon) * r;
        const y = Math.sin(lat) * r;
        const z = Math.cos(lat) * Math.sin(lon) * r;
        const radius = 0.8 + rng() * 1.2;
        const rim = new THREE.Mesh(
          new THREE.CylinderGeometry(radius, radius * 0.8, 0.3, 20, 1),
          new THREE.MeshStandardMaterial({ color: 0x666677, roughness: 0.92, flatShading: true }),
        );
        rim.position.set(x, y, z);
        rim.lookAt(x * 1.1, y * 1.1, z * 1.1);
        this.scene.add(rim);
      }
    } else if (theme === 'earth') {
      for (let i = 0; i < 10; i++) {
        const lat = (rng() - 0.5) * Math.PI * 0.6;
        const lon = rng() * Math.PI * 2;
        const x = Math.cos(lat) * Math.cos(lon) * r;
        const y = Math.sin(lat) * r;
        const z = Math.cos(lat) * Math.sin(lon) * r;
        const tree = new THREE.Mesh(
          new THREE.ConeGeometry(0.22, 0.8, 8, 1),
          new THREE.MeshStandardMaterial({ color: 0x3d6b2c, emissive: 0x1a3a15, emissiveIntensity: 0.15, flatShading: true }),
        );
        tree.position.set(x, y, z);
        tree.lookAt(x * 1.15, y * 1.15, z * 1.15);
        this.scene.add(tree);
      }
    }
  }

  setWalkMode(on: boolean): void {
    this.mode = on ? 'walk' : 'ship';
    this.ship.visible     = !on;
    this.traveler.visible = on;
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

        // Add glow light for orbs
        if (p.kind === 'orb') {
          const lightColor = p.orbType === 'water' ? 0x2299ff : p.orbType === 'fire' ? 0xff8800 : 0x9933ff;
          const light = new THREE.PointLight(lightColor, 1.2, 8);
          this.pickupLights.set(p.id, light);
          this.scene.add(light);
        }
      }

      // For spherical worlds, place pickup on sphere surface
      const isSpherical = this.ground && (this.ground.geometry as THREE.IcosahedronGeometry).type === 'IcosahedronGeometry';
      if (isSpherical) {
        const pos = new THREE.Vector3(p.x, 0, p.z).normalize().multiplyScalar(this.sphereRadius);
        const surfaceNormal = pos.clone().normalize();
        const offset = surfaceNormal.multiplyScalar(0.5);
        mesh.position.copy(pos).add(offset);
        const bob = Math.sin(this.animT * 2.2 + p.x * 0.5) * 0.12;
        mesh.position.addScaledVector(surfaceNormal, bob);
      } else {
        mesh.position.set(p.x, p.kind === 'orb' ? 0.5 : 0.35, p.z);
        const bob = Math.sin(this.animT * 2.2 + p.x * 0.5) * 0.08;
        mesh.position.y += bob;
      }

      mesh.visible = true;
      if (p.kind === 'orb') mesh.rotation.y = this.animT * 0.6;

      // Update light position for orbs
      const light = this.pickupLights.get(p.id);
      if (light) {
        light.position.copy(mesh.position);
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
      }
    }
  }

  private createPickupMesh(p: Pickup): THREE.Object3D {
    if (p.kind === 'orb') return this.buildRelic(p.orbType ?? 'water');
    const color = p.kind === 'battery' ? 0x44ddff : 0xffeeaa;
    return new THREE.Mesh(
      new THREE.OctahedronGeometry(p.kind === 'battery' ? 0.28 : 0.18, 0),
      new THREE.MeshStandardMaterial({
        color, emissive: color, emissiveIntensity: 0.6, transparent: true, opacity: 0.9,
      }),
    );
  }

  private buildRelic(orbType: 'water' | 'fire' | 'moon'): THREE.Group {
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

    } else {
      // ── Purple faceted gem in low-poly ring with ribbon knots ── (moon)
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
        const scale = 1 + Math.sin(Date.now() * 0.004) * 0.05;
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
      g.add(core, ring);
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
    return new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color, roughness: 0.85, flatShading: true }));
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

  setSprout(scale: number): void {
    if (!this.sprout) {
      this.sprout = new THREE.Group();
      const stem = new THREE.Mesh(
        new THREE.CylinderGeometry(0.05, 0.08, 0.4, 8),
        new THREE.MeshStandardMaterial({ color: 0x3a5a30 }),
      );
      stem.position.y = 0.2;
      const leaf = new THREE.Mesh(
        new THREE.SphereGeometry(0.2, 8, 8),
        new THREE.MeshStandardMaterial({ color: 0x55cc66, emissive: 0x224422, emissiveIntensity: 0.3 }),
      );
      leaf.position.y = 0.45;
      leaf.name = 'leaf';
      this.sprout.add(stem, leaf);
      this.scene.add(this.sprout);
    }
    this.sprout.scale.setScalar(Math.max(0.3, scale));
    const leaf = this.sprout.getObjectByName('leaf') as THREE.Mesh;
    if (leaf) {
      (leaf.material as THREE.MeshStandardMaterial).emissiveIntensity = 0.3 + scale * 0.7;
    }
  }

  updateCamera(player: PlayerState, _scrollZ = 0): void {
    const target = this.mode === 'ship' ? this.ship : this.traveler;
    target.position.set(player.x, 0, player.z);
    target.position.y = this.mode === 'ship' ? 0.2 : 0;

    // UFO movement trail — soft glowing effect
    if (this.mode === 'ship') {
      const dx = player.x - this.prevShipX;
      const dz = player.z - this.prevShipZ;
      if (Math.hypot(dx, dz) > 0.018) {
        const mat = new THREE.MeshBasicMaterial({
          color: 0x44ddff,
          transparent: true,
          opacity: 0.52,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        });
        const mesh = new THREE.Mesh(this.trailRingGeo, mat);
        mesh.rotation.x = Math.PI / 2;
        mesh.position.set(player.x, 0.08, player.z);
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

    this.updateMarsAliens(0.016);
    this.renderer.render(this.scene, this.camera);
  }
}
