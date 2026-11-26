// Ridge Runner — synthesized sound, WebAudio only.
// Engine hum from two detuned oscillators, wind from filtered noise, and a
// two-note chime when a ring is flown. No audio files, nothing fetched.
// Everything is guarded: no AudioContext exists until the pilot's first
// gesture, and a failure to create one silences the game instead of
// breaking it.

export function createAudio() {
  const audio = {
    ctx: null,
    engineOsc: null,
    engineOsc2: null,
    engineGain: null,
    windSource: null,
    windGain: null,
    windFilter: null,
    started: false,
  };

  audio.ensure = function ensure() {
    if (audio.started) return;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      const ctx = new AC();
      audio.ctx = ctx;
      // Engine: a low sawtooth plus a fifth above it, through a lowpass.
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 420;
      audio.engineGain = ctx.createGain();
      audio.engineGain.gain.value = 0;
      audio.engineOsc = ctx.createOscillator();
      audio.engineOsc.type = 'sawtooth';
      audio.engineOsc.frequency.value = 62;
      audio.engineOsc2 = ctx.createOscillator();
      audio.engineOsc2.type = 'sawtooth';
      audio.engineOsc2.frequency.value = 93;
      const g2 = ctx.createGain();
      g2.gain.value = 0.4;
      audio.engineOsc.connect(filter);
      audio.engineOsc2.connect(g2);
      g2.connect(filter);
      filter.connect(audio.engineGain);
      audio.engineGain.connect(ctx.destination);
      audio.engineOsc.start();
      audio.engineOsc2.start();
      // Wind: looped white noise through a bandpass that opens with speed.
      const len = ctx.sampleRate * 2;
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      audio.windSource = ctx.createBufferSource();
      audio.windSource.buffer = buf;
      audio.windSource.loop = true;
      audio.windFilter = ctx.createBiquadFilter();
      audio.windFilter.type = 'bandpass';
      audio.windFilter.frequency.value = 700;
      audio.windFilter.Q.value = 0.6;
      audio.windGain = ctx.createGain();
      audio.windGain.gain.value = 0;
      audio.windSource.connect(audio.windFilter);
      audio.windFilter.connect(audio.windGain);
      audio.windGain.connect(ctx.destination);
      audio.windSource.start();
      audio.started = true;
    } catch (err) {
      audio.started = false;
    }
  };

  // Called every frame with the flight state; volumes follow throttle
  // and airspeed, the engine note rises with the throttle.
  audio.update = function update(state) {
    if (!audio.started || !audio.ctx) return;
    try {
      if (audio.ctx.state === 'suspended') audio.ctx.resume();
      const t = state.throttle;
      const speed01 = Math.min(1, state.speed / 66);
      const base = 52 + t * 78;
      audio.engineOsc.frequency.setTargetAtTime(base, audio.ctx.currentTime, 0.1);
      audio.engineOsc2.frequency.setTargetAtTime(base * 1.5, audio.ctx.currentTime, 0.1);
      const vol = state.airborne || state.speed > 4 ? 0.05 + t * 0.09 : 0.015;
      audio.engineGain.gain.setTargetAtTime(vol, audio.ctx.currentTime, 0.15);
      audio.windGain.gain.setTargetAtTime(speed01 * speed01 * 0.11, audio.ctx.currentTime, 0.2);
      audio.windFilter.frequency.setTargetAtTime(500 + speed01 * 1400, audio.ctx.currentTime, 0.2);
    } catch (err) {
      // Sound is garnish; never let it stop the game.
    }
  };

  // Two-note chime for a flown ring.
  audio.chime = function chime() {
    if (!audio.started || !audio.ctx) return;
    try {
      const ctx = audio.ctx;
      const notes = [660, 990];
      notes.forEach((freq, i) => {
        const osc = ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.value = freq;
        const g = ctx.createGain();
        const t0 = ctx.currentTime + i * 0.09;
        g.gain.setValueAtTime(0, t0);
        g.gain.linearRampToValueAtTime(0.22, t0 + 0.02);
        g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.5);
        osc.connect(g);
        g.connect(ctx.destination);
        osc.start(t0);
        osc.stop(t0 + 0.55);
      });
    } catch (err) {
      // Ignore.
    }
  };

  // Low thud for a hard landing.
  audio.thud = function thud() {
    if (!audio.started || !audio.ctx) return;
    try {
      const ctx = audio.ctx;
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(120, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(38, ctx.currentTime + 0.18);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.3, ctx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.25);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.3);
    } catch (err) {
      // Ignore.
    }
  };

  return audio;
}
