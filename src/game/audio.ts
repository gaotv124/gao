// Procedural Web Audio sound engine (zero external audio files)
export class GameAudio {
  private ctx: AudioContext | null = null;
  private muted = false;
  private rainGain: GainNode | null = null;
  private rainSource: AudioBufferSourceNode | null = null;
  private initialized = false;

  public unlock(): void {
    if (this.initialized) {
      if (this.ctx && this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return;
    }
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.startRainAmbience();
      this.initialized = true;
    } catch {
      // Ignore audio errors on restricted devices
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(mute: boolean): void {
    this.muted = mute;
    if (this.rainGain && this.ctx) {
      this.rainGain.gain.setTargetAtTime(mute ? 0 : 0.055, this.ctx.currentTime, 0.15);
    }
  }

  public setRainIntensity(surge: boolean): void {
    if (!this.rainGain || !this.ctx || this.muted) return;
    this.rainGain.gain.setTargetAtTime(surge ? 0.095 : 0.05, this.ctx.currentTime, 0.5);
  }

  private startRainAmbience(): void {
    if (!this.ctx) return;
    const sampleRate = this.ctx.sampleRate;
    const length = sampleRate * 2;
    const buffer = this.ctx.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);
    let lastOut = 0;
    // Soft pink-ish filtered noise for natural rain patter
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      data[i] = (lastOut + 0.04 * white) / 1.04;
      lastOut = data[i];
      data[i] *= 2.8;
    }
    const source = this.ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1150;
    filter.Q.value = 0.65;

    const gain = this.ctx.createGain();
    gain.gain.value = this.muted ? 0 : 0.05;

    source.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    source.start();

    this.rainSource = source;
    this.rainGain = gain;
  }

  private tone(freq: number, dur: number, type: OscillatorType, vol: number, delay = 0): void {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(vol, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  public playBuild(): void {
    this.tone(220, 0.14, 'triangle', 0.12, 0);
    this.tone(330, 0.16, 'sine', 0.1, 0.05);
    this.tone(440, 0.2, 'sine', 0.08, 0.11);
  }

  public playDemolish(): void {
    this.tone(260, 0.12, 'sawtooth', 0.06, 0);
    this.tone(140, 0.18, 'triangle', 0.08, 0.05);
  }

  public playError(): void {
    this.tone(160, 0.12, 'sawtooth', 0.06, 0);
    this.tone(130, 0.14, 'sawtooth', 0.05, 0.1);
  }

  public playMilestone(): void {
    this.tone(523.25, 0.2, 'sine', 0.11, 0);
    this.tone(659.25, 0.22, 'sine', 0.11, 0.09);
    this.tone(783.99, 0.35, 'triangle', 0.1, 0.18);
  }

  public playWin(): void {
    this.tone(523.25, 0.25, 'triangle', 0.12, 0);
    this.tone(659.25, 0.25, 'triangle', 0.12, 0.12);
    this.tone(783.99, 0.25, 'triangle', 0.12, 0.24);
    this.tone(1046.5, 0.55, 'sine', 0.13, 0.36);
  }

  public playLose(): void {
    this.tone(330, 0.28, 'sawtooth', 0.07, 0);
    this.tone(277, 0.28, 'sawtooth', 0.07, 0.22);
    this.tone(220, 0.45, 'triangle', 0.09, 0.44);
  }

  public dispose(): void {
    try {
      this.rainSource?.stop();
      void this.ctx?.close();
    } catch {
      // ignore
    }
    this.ctx = null;
    this.initialized = false;
  }
}
