export class AudioManager {
  private ctx: AudioContext | null = null;
  private backgroundMusic: HTMLAudioElement | null = null;
  private currentTrack: string | null = null;

  private ensure(): AudioContext {
    if (!this.ctx) this.ctx = new AudioContext();
    return this.ctx;
  }

  resume(): void {
    const ctx = this.ensure();
    if (ctx.state === 'suspended') void ctx.resume();
    if (this.backgroundMusic?.paused && this.currentTrack) {
      void this.backgroundMusic.play();
    }
  }

  playBackgroundMusic(trackName: string): void {
    if (this.currentTrack === trackName && this.backgroundMusic && !this.backgroundMusic.paused) {
      return;
    }

    if (this.backgroundMusic) {
      this.fadeOutMusic();
    }

    const audio = new Audio(`/audio/${trackName}.mp3`);
    audio.loop = true;
    audio.volume = 0.4;
    void audio.play().catch(() => {
      console.warn(`Failed to play background music: ${trackName}`);
    });

    this.backgroundMusic = audio;
    this.currentTrack = trackName;
  }

  stopBackgroundMusic(): void {
    if (this.backgroundMusic) {
      this.fadeOutMusic();
    }
  }

  private fadeOutMusic(): void {
    if (!this.backgroundMusic) return;
    const steps = 20;
    const startVolume = this.backgroundMusic.volume;
    let step = 0;
    const interval = setInterval(() => {
      step++;
      if (this.backgroundMusic) {
        this.backgroundMusic.volume = startVolume * (1 - step / steps);
      }
      if (step >= steps && this.backgroundMusic) {
        this.backgroundMusic.pause();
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

  ritual(kind: 'water' | 'fire' | 'moon'): void {
    const map = { water: 392, fire: 294, moon: 523 };
    this.tone(map[kind], 0.5, 'sine', 0.1);
  }

  signal(): void {
    this.tone(660, 0.6, 'sine', 0.06);
    setTimeout(() => this.tone(880, 0.8, 'sine', 0.05), 300);
  }
}
