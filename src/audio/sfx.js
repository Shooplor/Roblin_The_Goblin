// PLACEHOLDER sound effects synthesised with the Web Audio API. Every sound is a named event
// (play('ui')), so recordings can replace them one by one later. Every action gets its own sound
// (the designer's rule from the earlier games).
//
// Also here: the music (CONFIG.audio.music; the designer's tracks). In the single-file build files come as data: URLs,
// which the artifact's sandbox may NOT fetch(): they are unpacked with atob (bytesOf). A whole build of
// an earlier game once shipped silent because of this.
import { CONFIG } from '../config.js';

export class Sfx {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.volume = CONFIG.audio.masterVolume;
    this.noiseBuf = null;
    this.musicWant = null; this.musicLevel = 1; // (the track that should be heard now, and how loud)
  }

  // Must be called from a user gesture (click / key): browsers only let a page make sound after one.
  // (ctx: a context to play into instead - an OfflineAudioContext renders the game's sound to a file,
  // the way an earlier game let the designer hear it in a video: Claude can't hear)
  unlock(ctx = null) {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    try { this.ctx = ctx || new (window.AudioContext || window.webkitAudioContext)(); } catch { return; }
    this.master = this.ctx.createGain();
    this.master.gain.value = this.volume;
    // (a guard on the way out: loud moments together went over full scale and crackled on an earlier
    // game; it holds only what passes -3 dB and leaves the rest alone)
    const guard = this.ctx.createDynamicsCompressor();
    guard.threshold.value = -3; guard.knee.value = 0; guard.ratio.value = 20; guard.attack.value = 0.002; guard.release.value = 0.12;
    this.master.connect(guard); guard.connect(this.ctx.destination);
    // (the music on its own way out, past the sounds' volume: the settings set each)
    this.musicBus = this.ctx.createGain();
    this.musicBus.gain.value = this.musicVolume ?? 1;
    // (far off, a sound is duller as well as quieter: the music goes out through this - musicFar)
    this.musicTone = this.ctx.createBiquadFilter(); this.musicTone.type = 'lowpass'; this.musicTone.Q.value = 0.5;
    this.musicTone.frequency.value = this.toneOf(this.musicFarK ?? 0);
    this.musicBus.connect(this.musicTone); this.musicTone.connect(guard);
    const len = this.ctx.sampleRate;
    this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = this.noiseBuf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    this.loadMusic();
    if (this.musicWant) this.music(this.musicWant, this.musicLevel);
  }

  // How far off the music is: 0 here (all of it) .. 1 as far as the splash is from the ship (only what is under
  // CONFIG.audio.music.muffle Hz comes through). How LOUD it is, is music()'s level.
  musicFar(k) {
    k = Math.max(0, Math.min(1, k));
    if (k === this.musicFarK) return;
    this.musicFarK = k;
    if (this.musicTone) this.musicTone.frequency.setTargetAtTime(this.toneOf(k), this.ctx.currentTime, 0.08);
  }
  toneOf(k) { const top = 20000; return top * (CONFIG.audio.music.muffle / top) ** k; }
  setVolume(v) { this.volume = v; if (this.master) this.master.gain.value = v; }
  setMusicVolume(v) { this.musicVolume = v; if (this.musicBus) this.musicBus.gain.value = v; }

  env(node, t, a, peak, dec) {
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + dec);
    node.connect(g);
    g.connect(this.master);
    return g;
  }
  noise(t, dur, filterFreq, type = 'lowpass', peak = 0.5, q = 1) {
    const src = this.ctx.createBufferSource(), f = this.ctx.createBiquadFilter();
    src.buffer = this.noiseBuf;
    f.type = type; f.frequency.value = filterFreq; f.Q.value = q;
    src.connect(f);
    this.env(f, t, 0.004, peak, dur);
    src.start(t, Math.random() * 0.5);
    src.stop(t + dur + 0.05);
  }
  tone(t, freq, toFreq, dur, type = 'sine', peak = 0.4) {
    const o = this.ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(20, toFreq), t + dur);
    this.env(o, t, 0.005, peak, dur);
    o.start(t);
    o.stop(t + dur + 0.05);
  }

  play(name) {
    this.onPlay?.(name); // (the tests listen here)
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.last ||= {};
    if (t - (this.last[name] ?? -1) < CONFIG.audio.gap) return; // (one of a kind at a time)
    this.last[name] = t;
    switch (name) {
      case 'ui': // a button: a short dull click
        this.noise(t, 0.04, 1800, 'bandpass', 0.18, 1.2);
        this.tone(t, 420, 300, 0.05, 'square', 0.04);
        break;
      case 'hover': // the cursor over something that can be worked: a faint tick
        this.noise(t, 0.02, 3200, 'bandpass', 0.05, 2);
        break;
      case 'deny': // what can't be done: two low notes down
        this.tone(t, 180, 150, 0.09, 'square', 0.06);
        this.tone(t + 0.1, 150, 120, 0.12, 'square', 0.06);
        break;
      case 'step': // a footstep on stone
        this.noise(t, 0.06, 700 + Math.random() * 300, 'lowpass', 0.12, 0.8);
        break;
      case 'shot': // the gun: a short bright zap with a thump under it
        this.tone(t, 900, 260, 0.07, 'sawtooth', 0.07);
        this.noise(t, 0.04, 2600, 'bandpass', 0.1, 1.2);
        this.tone(t, 140, 70, 0.06, 'sine', 0.12);
        break;
      case 'swing': // the melee swing through the air: a quick whoosh
        this.noise(t, 0.16, 700, 'bandpass', 0.2, 0.9);
        break;
      case 'strike': // the swing landing on something: a dull crack
        this.tone(t, 160, 60, 0.12, 'square', 0.14);
        this.noise(t, 0.07, 1500, 'bandpass', 0.2, 1);
        break;
      case 'hit': // a shot landing: a small wet tick
        this.noise(t, 0.04, 1100, 'bandpass', 0.12, 1.4);
        break;
      case 'kill': // an enemy down: a low pop
        this.tone(t, 220, 50, 0.18, 'triangle', 0.16);
        this.noise(t, 0.1, 500, 'lowpass', 0.14, 0.8);
        break;
      case 'pop': // a dead Gnawer's belly bursts: a wet burst
        this.noise(t, 0.14, 800, 'bandpass', 0.24, 0.7);
        this.tone(t, 320, 70, 0.12, 'sine', 0.16);
        this.noise(t + 0.02, 0.08, 2600, 'highpass', 0.06, 0.8);
        break;
      case 'gem': // a gem taken: a small bright ping, two notes up
        this.tone(t, 1320, 1400, 0.07, 'triangle', 0.06);
        this.tone(t + 0.05, 1980, 2100, 0.14, 'sine', 0.05);
        break;
      // (the upgrade cards after a wave: stand-ins, as all of these)
      case 'crate': // the scrap crate comes up and its latch falls: a heavy clank, a creak
        this.tone(t, 110, 48, 0.22, 'square', 0.12);
        this.noise(t, 0.12, 900, 'bandpass', 0.2, 1.4);
        this.noise(t + 0.3, 0.07, 2400, 'bandpass', 0.14, 3);
        this.tone(t + 0.42, 240, 330, 0.3, 'sawtooth', 0.03);
        break;
      case 'knock': // something knocks against the crate from inside: a dull thud, a rattle
        this.tone(t, 130, 55, 0.11, 'sine', 0.22);
        this.noise(t, 0.06, 1400, 'bandpass', 0.14, 2.5);
        break;
      case 'crateBurst': // the crate bursts open in light: a crack, a rush up
        this.noise(t, 0.3, 3200, 'highpass', 0.2, 0.7);
        this.tone(t, 90, 40, 0.25, 'square', 0.14);
        this.tone(t, 300, 1500, 0.28, 'sawtooth', 0.05);
        break;
      case 'cards': // the cards fan out into their row: three flicks
        for (let i = 0; i < 3; i++) this.noise(t + i * 0.07, 0.05, 2600 + i * 500, 'bandpass', 0.1, 2);
        break;
      case 'card': // a card is taken: a punch and two notes up
        this.tone(t, 150, 70, 0.1, 'square', 0.12);
        this.tone(t + 0.1, 520, 540, 0.09, 'triangle', 0.08);
        this.tone(t + 0.19, 780, 800, 0.2, 'triangle', 0.08);
        break;
      // (the menus' and the hub's: stand-ins, as all of these)
      case 'success': // something bought or opened: two notes up
        this.tone(t, 440, 460, 0.08, 'square', 0.05);
        this.tone(t + 0.08, 660, 700, 0.14, 'square', 0.05);
        break;
      case 'rise': // the XP bar filling: one note sliding up
        this.tone(t, 180, 620, 0.9, 'triangle', 0.06);
        break;
      case 'levelUp': // a level reached: three notes up, the last held
        this.tone(t, 392, 392, 0.1, 'square', 0.06);
        this.tone(t + 0.1, 523, 523, 0.1, 'square', 0.06);
        this.tone(t + 0.2, 784, 784, 0.4, 'square', 0.07);
        break;
      case 'slotDelete': // a save slot wiped: a low crunch
        this.noise(t, 0.25, 400, 'lowpass', 0.25, 0.8);
        this.tone(t, 120, 40, 0.3, 'sawtooth', 0.08);
        break;
      case 'pause':
        this.tone(t, 300, 200, 0.12, 'triangle', 0.08);
        break;
      // (the ship's and the way down to the planet: stand-ins, as all of these)
      case 'near': // he has come to a spot that works: a soft blip up
        this.tone(t, 520, 700, 0.07, 'triangle', 0.05);
        break;
      case 'use': // E at a spot: a firm click and a note
        this.noise(t, 0.04, 1500, 'bandpass', 0.16, 1.2);
        this.tone(t, 330, 440, 0.09, 'square', 0.05);
        break;
      case 'travel': // the camera going in to the window, and back: a soft sweep
        this.noise(t, 0.5, 900, 'bandpass', 0.1, 0.7);
        this.tone(t, 140, 260, 0.5, 'sine', 0.06);
        break;
      case 'warp': // the light-travel: a long rush that climbs
        this.noise(t, 3.2, 1400, 'bandpass', 0.12, 0.5);
        this.tone(t, 60, 420, 3.2, 'sawtooth', 0.035);
        this.tone(t, 90, 640, 3.2, 'sine', 0.05);
        break;
      case 'arrive': // she is there, the door's light comes on: three beeps
        for (let i = 0; i < 3; i++) this.tone(t + i * 0.16, 880, 880, 0.08, 'square', 0.05);
        break;
      case 'sleep': // his eyes closing: a long breath down
        this.noise(t, 1.4, 500, 'lowpass', 0.07, 0.6);
        this.tone(t, 220, 110, 1.4, 'sine', 0.05);
        break;
      case 'tvOff': // the old TV going off: a zap down and its click
        this.tone(t, 2400, 80, 0.3, 'sawtooth', 0.07);
        this.noise(t, 0.05, 3000, 'highpass', 0.2, 1);
        this.tone(t + 0.3, 70, 40, 0.12, 'sine', 0.18);
        break;
      case 'tvOn': // and on again: a thump, the whine climbing
        this.tone(t, 60, 45, 0.12, 'sine', 0.2);
        this.tone(t + 0.03, 120, 2600, 0.3, 'sawtooth', 0.05);
        this.noise(t + 0.05, 0.25, 4000, 'highpass', 0.08, 1);
        break;
      case 'teleport': // the beam striking the ground with him in it: a shimmer up over a deep thud
        this.tone(t, 300, 1800, 0.45, 'triangle', 0.09);
        this.tone(t + 0.05, 450, 2700, 0.4, 'sine', 0.06);
        this.noise(t, 0.5, 2400, 'bandpass', 0.14, 0.8);
        this.tone(t, 110, 40, 0.35, 'sine', 0.22);
        break;
      case 'burst': // something breaking out of the ground: a thud of earth and its crumbling
        this.tone(t, 130, 45, 0.16, 'sine', 0.2);
        this.noise(t, 0.12, 380, 'lowpass', 0.3, 0.8);
        this.noise(t + 0.06, 0.3, 1300, 'bandpass', 0.09, 0.7);
        break;
      case 'hurt': // a bite lands on him: a wet thud, and the screen's crackle
        this.tone(t, 150, 60, 0.14, 'sine', 0.26);
        this.noise(t, 0.09, 900, 'lowpass', 0.3, 0.9);
        this.noise(t + 0.02, 0.16, 4200, 'bandpass', 0.1, 3);
        break;
      case 'death': // he falls: a long low drop, the screen's static rising over it
        this.tone(t, 220, 38, 1.1, 'sawtooth', 0.12);
        this.tone(t, 110, 30, 1.4, 'sine', 0.25);
        this.noise(t + 0.1, 1.3, 3000, 'bandpass', 0.12, 0.6);
        break;
      case 'cleared': // the wave's last one dead: three notes up
        this.tone(t, 294, 294, 0.12, 'square', 0.05);
        this.tone(t + 0.12, 392, 392, 0.12, 'square', 0.05);
        this.tone(t + 0.24, 587, 587, 0.4, 'square', 0.06);
        break;
      case 'wave': // a wave begins: two notes of a horn
        this.tone(t, 196, 196, 0.22, 'sawtooth', 0.06);
        this.tone(t + 0.22, 294, 294, 0.5, 'sawtooth', 0.07);
        break;
      default: // (an unknown name: nothing, so a typo is heard as silence and found by the tests)
        break;
    }
  }

  // The wind of a sandstorm: one long sound, made the first time it is asked for and then only turned up
  // and down (level 0..1; called every frame). Noise through a low band (the wind's body, which rises
  // in pitch as it blows harder) and a high one (the hiss of the sand).
  wind(level) {
    if (!this.ctx) return;
    if (!this.windOut) {
      if (level <= 0) return;
      const src = this.ctx.createBufferSource(), low = this.ctx.createBiquadFilter(), high = this.ctx.createBiquadFilter(), hiss = this.ctx.createGain(), out = this.ctx.createGain();
      src.buffer = this.noiseBuf; src.loop = true;
      low.type = 'bandpass'; low.frequency.value = 320; low.Q.value = 0.6;
      high.type = 'highpass'; high.frequency.value = 3800;
      hiss.gain.value = 0.18; out.gain.value = 0;
      src.connect(low); low.connect(out); src.connect(high); high.connect(hiss); hiss.connect(out); out.connect(this.master);
      src.start();
      this.windOut = out; this.windBand = low;
    }
    const t = this.ctx.currentTime;
    this.windOut.gain.setTargetAtTime(Math.max(0, level), t, 0.12);
    this.windBand.frequency.setTargetAtTime(280 + 900 * Math.min(1, level), t, 0.3);
  }

  // The music: the designer's tracks and the placeholder's layers (CONFIG.audio.music.tracks), each played
  // round and round. music(name) says which one should be heard now (null: none) and how loud (level 0..1 of
  // its own gain: the pause menu turns it down). The one playing fades out, the new one fades in from its
  // beginning. It may be called before there is sound at all, or before the track is unpacked: what is wanted
  // is remembered and begins as soon as it can.
  // A track in LAYERS (the battle's) is several loops begun in the same instant, so they stay in step; which of
  // them are heard is its stage (musicStage: the wave, from 1) - the rest play on silently, ready to come in.
  music(name, level = 1) {
    const M = CONFIG.audio.music;
    if (name && !M.tracks[name]) name = null;
    if (name !== this.musicWant) this.onMusic?.(name); // (the tests listen here)
    this.musicWant = name; this.musicLevel = level;
    if (!this.ctx) return;
    this.loadMusic();
    const t = this.ctx.currentTime, now = this.musicNow;
    if (now && now.name !== name) { // the old one out, and stopped once it is silent
      now.gain.gain.cancelScheduledValues(t);
      now.gain.gain.setTargetAtTime(0, t, M.fade / 3);
      for (const src of now.srcs) src.stop(t + M.fade * 2);
      this.musicNow = null;
    }
    if (!name) return;
    const tr = M.tracks[name];
    if (this.musicNow) { this.musicNow.gain.gain.setTargetAtTime(tr.gain * level, t, M.duck / 3); return; }
    const bufs = this.musicBuf?.[name], parts = this.layersOf(tr);
    if (!bufs || Object.keys(bufs).length < Object.keys(parts).length) return; // (not unpacked yet: loadMusic calls again when it is)
    const gain = this.ctx.createGain(), srcs = [], layers = {}, mix = this.stageOf(tr);
    gain.gain.value = 0;
    gain.gain.setTargetAtTime(tr.gain * level, t, M.fade / 3);
    gain.connect(this.musicBus);
    const at = t + 0.05; // (all layers from the same instant, a moment ahead so none is late)
    for (const [key, part] of Object.entries(parts)) {
      const src = this.ctx.createBufferSource(), g = this.ctx.createGain();
      src.buffer = bufs[key]; src.loop = true;
      if (part.loop) { src.loopStart = 0; src.loopEnd = part.loop; } // (its length said, so every layer's round is exactly as long)
      g.gain.value = mix ? mix[key] ?? 0 : 1;
      src.connect(g); g.connect(gain);
      src.start(at);
      srcs.push(src); layers[key] = g;
    }
    this.musicNow = { name, srcs, gain, layers };
  }
  // which stage of a layered track is heard (n from 1: the wave; past the last stage it stays the last). The
  // layers come and go over CONFIG.audio.music.stageFade seconds.
  musicStage(n) {
    n = Math.max(1, Math.floor(n) || 1);
    if (n === this.musicStageNow) return;
    this.musicStageNow = n;
    const now = this.musicNow, tr = now && CONFIG.audio.music.tracks[now.name], mix = tr && this.stageOf(tr);
    if (!mix) return;
    for (const [key, g] of Object.entries(now.layers)) g.gain.setTargetAtTime(mix[key] ?? 0, this.ctx.currentTime, CONFIG.audio.music.stageFade / 3);
  }
  stageOf(tr) { return tr.stages ? tr.stages[Math.min(tr.stages.length, this.musicStageNow || 1) - 1] : null; }
  layersOf(tr) { return tr.layers || { all: { file: tr.file } }; }
  // (every track unpacked once, off the main thread, from the first click on)
  loadMusic() {
    if (this.musicBuf || !this.ctx) return;
    this.musicBuf = {};
    for (const [name, tr] of Object.entries(CONFIG.audio.music.tracks)) {
      this.musicBuf[name] = {};
      for (const [key, part] of Object.entries(this.layersOf(tr))) {
        if (!part.file) continue;
        this.bytesOf(this.urlOf(part.file)).then((b) => this.ctx.decodeAudioData(b)).then((buf) => {
          this.musicBuf[name][key] = buf;
          if (this.musicWant === name) this.music(name, this.musicLevel);
        }).catch((err) => console.warn('music not loaded:', name, key, err?.message || err));
      }
    }
  }

  // (the tests: how loud the music is coming out right now, 0..1 - Claude can't hear, a meter can)
  musicPeak() {
    if (!this.ctx) return 0;
    if (!this.meter) { this.meter = this.ctx.createAnalyser(); this.meter.fftSize = 2048; this.musicBus.connect(this.meter); this.meterBuf = new Float32Array(2048); }
    this.meter.getFloatTimeDomainData(this.meterBuf);
    let m = 0; for (const v of this.meterBuf) m = Math.max(m, Math.abs(v));
    return m;
  }

  // (the single-file build carries its files in window.__ART__)
  urlOf(file) { return (typeof window !== 'undefined' && window.__ART__?.[file]) || file; }
  async bytesOf(url) {
    if (!url.startsWith('data:')) return (await fetch(url)).arrayBuffer();
    const bin = atob(url.slice(url.indexOf(',') + 1)), bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return bytes.buffer;
  }
}
