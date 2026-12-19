// audio.js — every sound is synthesised live: a puttering radial engine whose
// note follows the throttle, wind that rises with airspeed, a chime for a
// clean ring, a thud for a hard arrival. No audio files, no network.

export class FlightAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }
  ensure() {
    if (this.ctx) { if (this.ctx.state === "suspended") this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    const ctx = this.ctx;
    this.master = ctx.createGain();
    this.master.gain.value = 0.5;
    this.master.connect(ctx.destination);
    // Engine: two detuned saws through a low-pass, pitch from throttle.
    this.engineOsc = ctx.createOscillator(); this.engineOsc.type = "sawtooth";
    this.engineOsc2 = ctx.createOscillator(); this.engineOsc2.type = "square";
    this.engineFilter = ctx.createBiquadFilter();
    this.engineFilter.type = "lowpass"; this.engineFilter.frequency.value = 420;
    this.engineGain = ctx.createGain(); this.engineGain.gain.value = 0.0;
    this.engineOsc.connect(this.engineFilter);
    this.engineOsc2.connect(this.engineFilter);
    this.engineFilter.connect(this.engineGain).connect(this.master);
    this.engineOsc.start(); this.engineOsc2.start();
    // Wind: filtered noise, gain from airspeed.
    const len = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    this.wind = ctx.createBufferSource(); this.wind.buffer = buffer; this.wind.loop = true;
    this.windFilter = ctx.createBiquadFilter();
    this.windFilter.type = "bandpass"; this.windFilter.frequency.value = 700;
    this.windGain = ctx.createGain(); this.windGain.gain.value = 0.0;
    this.wind.connect(this.windFilter).connect(this.windGain).connect(this.master);
    this.wind.start();
  }
  update(plane) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const rpm = 42 + plane.throttle * 88 + plane.speed * 0.22;
    this.engineOsc.frequency.setTargetAtTime(rpm, t, 0.08);
    this.engineOsc2.frequency.setTargetAtTime(rpm * 1.5 + 3, t, 0.08);
    this.engineFilter.frequency.setTargetAtTime(300 + plane.throttle * 900, t, 0.1);
    this.engineGain.gain.setTargetAtTime(plane.fuel > 0 ? 0.05 + plane.throttle * 0.075 : 0.012, t, 0.1);
    this.windGain.gain.setTargetAtTime(Math.min(0.16, plane.speed / 700), t, 0.15);
    this.windFilter.frequency.setTargetAtTime(420 + plane.speed * 7, t, 0.15);
  }
  tone(freq, dur, type = "sine", gain = 0.16, when = 0) {
    if (!this.ctx || this.muted) return;
    const ctx = this.ctx, t = ctx.currentTime + when;
    const osc = ctx.createOscillator(), g = ctx.createGain();
    osc.type = type; osc.frequency.value = freq;
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(g).connect(this.master);
    osc.start(t); osc.stop(t + dur + 0.05);
  }
  ringChime(centred) { this.tone(880, 0.35); this.tone(centred ? 1568 : 1175, 0.5, "sine", 0.14, 0.09); }
  thud() { this.tone(64, 0.4, "triangle", 0.4); this.tone(41, 0.55, "sine", 0.35, 0.02); }
  fanfare() { [523, 659, 784, 1047].forEach((f, i) => this.tone(f, 0.55, "triangle", 0.16, i * 0.13)); }
  warning() { this.tone(1180, 0.14, "square", 0.05); }
  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.5;
    return this.muted;
  }
}
