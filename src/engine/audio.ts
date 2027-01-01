/** Small synthesized sounds; no audio files are loaded. */
export class Sound {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private noise: AudioBuffer | null = null;
  volume = 0.35;

  /** Browsers allow audio only after a user gesture. */
  unlock(): void {
    if (this.ctx || typeof AudioContext === 'undefined') return;
    const c = (this.ctx = new AudioContext());
    this.master = c.createGain();
    const comp = c.createDynamicsCompressor();
    this.master.connect(comp).connect(c.destination);
    this.noise = c.createBuffer(1, c.sampleRate, c.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }

  private burst(gain: number, decay: number, freq: number, q: number, type: BiquadFilterType, pan = 0, delay = 0): void {
    const c = this.ctx;
    if (!c || !this.master || this.volume === 0) return;
    this.master.gain.value = this.volume;
    const t = c.currentTime + delay, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), p = c.createStereoPanner();
    s.buffer = this.noise; f.type = type; f.frequency.setValueAtTime(freq, t); f.frequency.exponentialRampToValueAtTime(Math.max(60, freq * 0.25), t + decay); f.Q.value = q;
    g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.0008, t + decay); p.pan.value = pan;
    s.connect(f).connect(g).connect(p).connect(this.master); s.start(t, Math.random() * 0.5, decay + 0.05);
  }

  shot(distance: number, pan: number): void {
    const k = 1 / (1 + distance * 0.09);
    this.burst(0.9 * k, 0.16 + distance * 0.004, 5200 * k + 400, 0.6, 'lowpass', pan, distance / 340);
    this.burst(0.6 * k, 0.34, 320, 0.8, 'lowpass', pan, distance / 340);
  }
  hit(head: boolean): void { this.burst(0.35, 0.05, head ? 5200 : 2600, 6, 'bandpass'); }
  click(at = 0): void { this.burst(0.3, 0.045, 2400, 3, 'bandpass', 0.1, at); }
  reload(): void { this.click(0.25); this.click(0.95); this.click(1.1); this.click(1.72); }
  hurt(): void { this.burst(0.5, 0.18, 300, 1, 'lowpass'); }
}
