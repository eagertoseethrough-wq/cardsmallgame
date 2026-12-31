// Pure Web Audio API procedural sound synthesizer (zero external audio files)

const MUTE_KEY = 'threshold-card-muted';

class SoundEffects {
  private ctx: AudioContext | null = null;
  private muted = false;

  constructor() {
    try {
      this.muted = localStorage.getItem(MUTE_KEY) === '1';
    } catch {
      this.muted = false;
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(value: boolean): void {
    this.muted = value;
    try {
      localStorage.setItem(MUTE_KEY, value ? '1' : '0');
    } catch {
      // ignore storage errors
    }
  }

  public toggleMute(): boolean {
    this.setMuted(!this.muted);
    return this.muted;
  }

  private getContext(): AudioContext | null {
    if (this.muted) return null;
    if (typeof window === 'undefined') return null;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return null;
    if (!this.ctx) {
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  private tone(
    freq: number,
    endFreq: number,
    duration: number,
    type: OscillatorType = 'triangle',
    gainVal = 0.08,
    delay = 0
  ): void {
    const ctx = this.getContext();
    if (!ctx) return;
    const start = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    if (endFreq !== freq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), start + duration);
    }
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.linearRampToValueAtTime(gainVal, start + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(start);
    osc.stop(start + duration + 0.02);
  }

  public click(): void {
    this.tone(520, 420, 0.055, 'sine', 0.04);
  }

  public draw(): void {
    this.tone(360, 540, 0.075, 'triangle', 0.045);
  }

  public playCard(): void {
    this.tone(240, 420, 0.11, 'triangle', 0.07);
    this.tone(480, 620, 0.08, 'sine', 0.04, 0.03);
  }

  public flip(): void {
    this.tone(320, 740, 0.075, 'triangle', 0.065, 0);
    this.tone(620, 960, 0.06, 'sine', 0.045, 0.045);
  }

  public trap(): void {
    this.tone(880, 220, 0.18, 'sawtooth', 0.08, 0);
    this.tone(440, 110, 0.24, 'square', 0.06, 0.05);
  }

  public resetThreshold(): void {
    this.tone(260, 110, 0.18, 'sawtooth', 0.06);
    this.tone(180, 90, 0.2, 'square', 0.04, 0.06);
  }

  public hit(): void {
    this.tone(160, 55, 0.17, 'sawtooth', 0.09);
    this.tone(95, 42, 0.19, 'triangle', 0.08);
  }

  public block(): void {
    this.tone(620, 380, 0.12, 'square', 0.045);
    this.tone(860, 640, 0.09, 'triangle', 0.04, 0.02);
  }

  public destroy(): void {
    this.tone(320, 95, 0.22, 'sawtooth', 0.065);
    this.tone(520, 140, 0.16, 'triangle', 0.045, 0.04);
  }

  public heal(): void {
    this.tone(440, 440, 0.12, 'sine', 0.055, 0);
    this.tone(554.37, 554.37, 0.12, 'sine', 0.055, 0.07);
    this.tone(659.25, 659.25, 0.18, 'sine', 0.06, 0.14);
  }

  public specialTrigger(): void {
    this.tone(587.33, 880, 0.12, 'triangle', 0.075, 0);
    this.tone(880, 1174.66, 0.18, 'sine', 0.07, 0.08);
  }

  public thorns(): void {
    this.tone(720, 220, 0.14, 'sawtooth', 0.06);
  }

  public victory(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, i) => {
      this.tone(n, n, 0.28, 'triangle', 0.07, i * 0.09);
    });
  }

  public defeat(): void {
    const notes = [392, 349.23, 311.13, 261.63];
    notes.forEach((n, i) => {
      this.tone(n, n, 0.3, 'sine', 0.065, i * 0.11);
    });
  }
}

export const sfx = new SoundEffects();
