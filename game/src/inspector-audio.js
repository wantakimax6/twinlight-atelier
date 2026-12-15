// Synthesised sound for TWINLIGHT ATELIER — WebAudio only, no files.
//
// A soft gallery ambience pad under everything, glassy chimes when a
// difference is found (rising with the combo), a muted thud and a clock
// tick for mistakes, a shimmer for hints, and a small fanfare or a low
// bell at the end of a level. The context is created lazily on the first
// user gesture, as browsers require, and a mute toggle silences it all.

export class InspectorAudio {
  constructor() {
    this.context = null;
    this.master = null;
    this.muted = false;
    this.padNodes = null;
  }

  /** Create/resume the context; call from any user gesture. */
  unlock() {
    if (!this.context) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.context = new AC();
      this.master = this.context.createGain();
      this.master.gain.value = this.muted ? 0 : 0.9;
      this.master.connect(this.context.destination);
      this.startPad();
    }
    if (this.context.state === 'suspended') this.context.resume();
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.master && this.context) {
      this.master.gain.setTargetAtTime(muted ? 0 : 0.9, this.context.currentTime, 0.05);
    }
  }

  /** Two detuned triangle oscillators through a slow filter LFO: the room. */
  startPad() {
    const ctx = this.context;
    const gain = ctx.createGain();
    gain.gain.value = 0.035;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 620;
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.07;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 220;
    lfo.connect(lfoGain).connect(filter.frequency);
    for (const freq of [196, 294, 392]) {
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.value = freq;
      osc.detune.value = (freq % 7) - 3;
      osc.connect(filter);
      osc.start();
    }
    filter.connect(gain).connect(this.master);
    lfo.start();
    this.padNodes = { gain, filter };
  }

  tone(freq, { type = 'sine', at = 0, dur = 0.35, vol = 0.16, slide = 0 } = {}) {
    if (!this.context) return;
    const ctx = this.context;
    const start = ctx.currentTime + at;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), start + dur);
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(vol, start + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    osc.connect(gain).connect(this.master);
    osc.start(start);
    osc.stop(start + dur + 0.05);
  }

  /** Found a difference: a chime that climbs with the combo multiplier. */
  found(combo = 1) {
    const base = 660 * Math.pow(1.122, Math.min(combo - 1, 8));
    this.tone(base, { type: 'sine', dur: 0.5, vol: 0.18 });
    this.tone(base * 1.5, { type: 'sine', at: 0.07, dur: 0.55, vol: 0.14 });
    this.tone(base * 2, { type: 'triangle', at: 0.14, dur: 0.6, vol: 0.08 });
  }

  /** Wrong click: a soft thud and the clock stealing ten seconds. */
  mistake() {
    this.tone(140, { type: 'sine', dur: 0.32, vol: 0.22, slide: -70 });
    this.tone(90, { type: 'triangle', at: 0.02, dur: 0.3, vol: 0.14, slide: -30 });
  }

  /** Hint shimmer, narrower each press. */
  hint(stage = 1) {
    const base = 880 + stage * 160;
    this.tone(base, { type: 'sine', dur: 0.4, vol: 0.1 });
    this.tone(base * 1.335, { type: 'sine', at: 0.09, dur: 0.45, vol: 0.09 });
    this.tone(base * 1.78, { type: 'sine', at: 0.18, dur: 0.5, vol: 0.07 });
  }

  /** Loupe raised / lowered. */
  loupe(on) {
    this.tone(on ? 520 : 380, { type: 'triangle', dur: 0.18, vol: 0.08, slide: on ? 240 : -160 });
  }

  /** Last ten seconds: a dry tick each second. */
  tick() {
    this.tone(1180, { type: 'square', dur: 0.05, vol: 0.045 });
  }

  /** Level complete: a rising gallery fanfare, richer with more stars. */
  complete(stars = 3) {
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5];
    notes.slice(0, 2 + stars).forEach((freq, i) => {
      this.tone(freq, { type: 'triangle', at: i * 0.13, dur: 0.7, vol: 0.16 });
      this.tone(freq * 2, { type: 'sine', at: i * 0.13, dur: 0.5, vol: 0.05 });
    });
  }

  /** Level failed: a low bell, twice. */
  fail() {
    this.tone(196, { type: 'sine', dur: 1.1, vol: 0.2 });
    this.tone(147, { type: 'sine', at: 0.35, dur: 1.3, vol: 0.18 });
  }

  /** Button press. */
  click() {
    this.tone(740, { type: 'triangle', dur: 0.09, vol: 0.07 });
  }
}
