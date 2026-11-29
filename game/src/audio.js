// WebAudio synth sound effects — no audio files, everything is a short
// oscillator/noise blip built at call time. Silent until the first user
// gesture creates the audio context, and M toggles mute.

export class Sound {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }

  ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') void this.ctx.resume();
      return;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
    } catch {
      this.ctx = null;
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    return this.muted;
  }

  tone({ type = 'square', from = 440, to = null, seconds = 0.08, gain = 0.12, when = 0 }) {
    if (this.muted || !this.ctx) return;
    const ctx = this.ctx;
    const t0 = ctx.currentTime + when;
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(from, t0);
    if (to !== null) osc.frequency.exponentialRampToValueAtTime(Math.max(1, to), t0 + seconds);
    amp.gain.setValueAtTime(gain, t0);
    amp.gain.exponentialRampToValueAtTime(0.0001, t0 + seconds);
    osc.connect(amp);
    amp.connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + seconds + 0.02);
  }

  noise({ seconds = 0.08, gain = 0.1, lowpass = 1200 }) {
    if (this.muted || !this.ctx) return;
    const ctx = this.ctx;
    const t0 = ctx.currentTime;
    const len = Math.max(1, Math.floor(ctx.sampleRate * seconds));
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = lowpass;
    const amp = ctx.createGain();
    amp.gain.setValueAtTime(gain, t0);
    amp.gain.exponentialRampToValueAtTime(0.0001, t0 + seconds);
    src.connect(filter);
    filter.connect(amp);
    amp.connect(ctx.destination);
    src.start(t0);
  }

  jab() { this.tone({ type: 'square', from: 320, to: 180, seconds: 0.07, gain: 0.1 }); }
  kick() { this.tone({ type: 'triangle', from: 180, to: 60, seconds: 0.12, gain: 0.16 }); this.noise({ seconds: 0.06, gain: 0.08, lowpass: 800 }); }
  blast() { this.tone({ type: 'sawtooth', from: 220, to: 880, seconds: 0.18, gain: 0.09 }); }
  block() { this.tone({ type: 'square', from: 900, to: 700, seconds: 0.05, gain: 0.07 }); }
  jump() { this.tone({ type: 'sine', from: 300, to: 620, seconds: 0.1, gain: 0.07 }); }
  dash() { this.noise({ seconds: 0.12, gain: 0.06, lowpass: 2400 }); }
  ko() { this.tone({ type: 'sawtooth', from: 420, to: 70, seconds: 0.5, gain: 0.14 }); }
  bell() {
    this.tone({ type: 'sine', from: 1240, seconds: 0.5, gain: 0.12 });
    this.tone({ type: 'sine', from: 1860, seconds: 0.35, gain: 0.05 });
  }
}
