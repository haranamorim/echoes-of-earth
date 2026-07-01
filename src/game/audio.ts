export const SOUNDTRACK = {
  startScreen: 'Home screen',
  location: 'Location',
  travel: 'Space Travel',
  rebirth: 'Rebirth',
} as const;

export type SoundtrackId = (typeof SOUNDTRACK)[keyof typeof SOUNDTRACK];

export class AudioManager {
  private ctx: AudioContext | null = null;
  private backgroundMusic: HTMLAudioElement | null = null;
  private currentTrack: SoundtrackId | null = null;
  private isMuted = false;
  private audioUnlocked = false;
  private pendingTrack: SoundtrackId | null = null;

  private ensure(): AudioContext {
    if (!this.ctx) this.ctx = new AudioContext();
    return this.ctx;
  }

  unlockAudio(): void {
    this.audioUnlocked = true;
    const ctx = this.ensure();
    if (ctx.state === 'suspended') void ctx.resume();
    // Play pending track if any
    if (this.pendingTrack) {
      const pending = this.pendingTrack;
      this.pendingTrack = null;
      this.startTrack(pending);
    }
  }

  resume(): void {
    const ctx = this.ensure();
    if (ctx.state === 'suspended') void ctx.resume();
    if (this.backgroundMusic?.paused && this.currentTrack) {
      void this.backgroundMusic.play();
    }
  }

  playBackgroundMusic(trackName: SoundtrackId): void {
    if (this.currentTrack === trackName && this.backgroundMusic && !this.backgroundMusic.paused) {
      return;
    }

    // If audio not yet unlocked, save as pending and return
    if (!this.audioUnlocked) {
      this.pendingTrack = trackName;
      return;
    }

    // If there's existing music, fade it out before playing new track
    if (this.backgroundMusic) {
      this.fadeOutMusic();
      // Wait for fade to complete before starting new track
      setTimeout(() => this.startTrack(trackName), 1000);
      return;
    }

    this.startTrack(trackName);
  }

  private startTrack(trackName: SoundtrackId): void {
    const audio = new Audio(`${import.meta.env.BASE_URL}${trackName}.mp3`);
    audio.loop = true;
    audio.volume = 0; // Start at 0 for fade in
    void audio.play().catch(() => {
      console.warn(`Failed to play background music: ${trackName}`);
    });

    // Fade in the new track
    const steps = 20;
    let step = 0;
    const targetVolume = 0.2; // 20% volume
    const interval = setInterval(() => {
      step++;
      audio.volume = (step / steps) * targetVolume;
      if (step >= steps) {
        audio.volume = targetVolume;
        clearInterval(interval);
      }
    }, 50);

    this.backgroundMusic = audio;
    this.currentTrack = trackName;
  }

  stopBackgroundMusic(): void {
    if (this.backgroundMusic) {
      this.fadeOutMusic();
    }
  }

  toggleMute(): boolean {
    this.isMuted = !this.isMuted;
    if (this.backgroundMusic) {
      this.backgroundMusic.volume = this.isMuted ? 0 : 0.2;
    }
    return this.isMuted;
  }

  isMusicMuted(): boolean {
    return this.isMuted;
  }

  private fadeOutMusic(): void {
    const track = this.backgroundMusic;
    if (!track) return;
    const steps = 20;
    const startVolume = track.volume;
    let step = 0;
    const interval = setInterval(() => {
      step++;
      track.volume = startVolume * (1 - step / steps);
      if (step >= steps) {
        track.pause();
        clearInterval(interval);
      }
    }, 50);
  }

  tone(freq: number, duration: number, type: OscillatorType = 'sine', gain = 0.08): void {
    const ctx = this.ensure();
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    g.gain.value = gain;
    osc.connect(g);
    g.connect(ctx.destination);
    const t = ctx.currentTime;
    g.gain.exponentialRampToValueAtTime(0.001, t + duration);
    osc.start(t);
    osc.stop(t + duration);
  }

  collect(): void {
    this.tone(880, 0.15, 'triangle', 0.1);
    setTimeout(() => this.tone(1320, 0.1, 'square', 0.04), 50);
  }

  orb(): void {
    this.tone(440, 0.3, 'sine', 0.12);
    setTimeout(() => this.tone(660, 0.4, 'triangle', 0.1), 120);
  }

  hit(): void {
    this.tone(120, 0.25, 'sawtooth', 0.12);
  }

  fuelLow(): void {
    this.tone(220, 0.1, 'sine', 0.05);
  }

  gate(): void {
    this.tone(523, 0.2, 'triangle', 0.08);
    setTimeout(() => this.tone(784, 0.3, 'triangle', 0.08), 100);
  }

  gateUnlock(): void {
    // Ethereal shimmer: ascending harmonic sweep
    this.tone(740, 0.4, 'sine', 0.06);
    setTimeout(() => this.tone(988, 0.4, 'sine', 0.07), 100);
    setTimeout(() => this.tone(1480, 0.5, 'sine', 0.08), 200);
    setTimeout(() => this.tone(1975, 0.6, 'sine', 0.06), 350);
  }

  ethereal(): void {
    // Deep ethereal hum - meditative cosmic sound
    this.tone(110, 1.2, 'sine', 0.15);
    setTimeout(() => this.tone(165, 1.2, 'sine', 0.12), 400);
    setTimeout(() => this.tone(220, 1.2, 'sine', 0.1), 800);
  }

  spiritChime(): void {
    // Magical chiming sequence
    this.tone(1046, 0.3, 'sine', 0.1);
    setTimeout(() => this.tone(1318, 0.3, 'sine', 0.08), 150);
    setTimeout(() => this.tone(1568, 0.4, 'sine', 0.12), 300);
    setTimeout(() => this.tone(1976, 0.5, 'sine', 0.1), 450);
  }

  ritual(kind: 'water' | 'fire' | 'moon'): void {
    const map = { water: 392, fire: 294, moon: 523 };
    this.tone(map[kind], 0.5, 'sine', 0.1);
  }

  signal(): void {
    this.tone(660, 0.6, 'sine', 0.06);
    setTimeout(() => this.tone(880, 0.8, 'sine', 0.05), 300);
  }
}
