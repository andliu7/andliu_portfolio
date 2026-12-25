// Synthesised sound, off until chosen. The DOM button lives in hud.js.
// Nothing is loaded from a file: every sound is built from WebAudio oscillators (pure tones) and
// filtered noise (hiss shaped into a knock, crack or rumble).
//
// Two paths to the speakers:
//  - tone() and the engine hum go straight out, as they always have.
//  - Impact sounds (the bowling ones below) go through a shared bus: bus gain -> compressor ->
//    out. A compressor turns loud moments down automatically, and on top of it voice() keeps a
//    running budget of how loud everything playing right now can add up to (CEILING). So ten pins
//    going over at once get quieter each, or are skipped, instead of adding up to a crackle.
//    The rolling rumble is on the bus too, outside the budget: at most 0.23 more, so the bus
//    never sees more than 0.83 of full scale before the compressor.
export function createSound(){
  let actx = null, on = false, eng = null, bus = null, noiseBuf = null, roll = null;
  const CEILING = 0.6;      // the most the peaks of all bus voices sounding together may add up to
  const MAX_VOICES = 10;    // and never more than this many at once
  let live = [];            // bus voices still sounding: { end, gain }
  const made = { voices:0, skipped:0, peak:0 };   // counters for tests, see stats()

  function init(){
    if(actx){ if(actx.state === 'suspended') void actx.resume(); return; }
    actx = new AudioContext();
    const o = actx.createOscillator(), f = actx.createBiquadFilter(), g = actx.createGain();
    o.type = 'sawtooth'; o.frequency.value = 60; f.type = 'lowpass'; f.frequency.value = 380; g.gain.value = 0;
    o.connect(f); f.connect(g); g.connect(actx.destination); o.start();
    eng = { o, g, f:60, v:0 };
  }
  function tone(freq, dur, type='sine', gain=0.15, slide){
    if(!on || !actx) return;
    const o = actx.createOscillator(), g = actx.createGain(), t = actx.currentTime;
    o.type = type; o.frequency.setValueAtTime(freq, t); if(slide) o.frequency.exponentialRampToValueAtTime(slide, t+dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain, t+0.01); g.gain.exponentialRampToValueAtTime(0.0001, t+dur);
    o.connect(g); g.connect(actx.destination); o.start(t); o.stop(t+dur+0.03);
  }

  /* ---------- the impact bus ---------- */
  function getBus(){
    if(bus) return bus;
    const input = actx.createGain(), comp = actx.createDynamicsCompressor();
    input.gain.value = 1;
    comp.threshold.value = -16; comp.knee.value = 8; comp.ratio.value = 10; comp.attack.value = 0.003; comp.release.value = 0.14;
    input.connect(comp); comp.connect(actx.destination);
    return bus = input;
  }
  // Two seconds of random hiss, made once and reused by every noise sound.
  function getNoise(){
    if(noiseBuf) return noiseBuf;
    noiseBuf = actx.createBuffer(1, actx.sampleRate*2, actx.sampleRate);
    const d = noiseBuf.getChannelData(0); for(let i = 0; i < d.length; i++) d[i] = Math.random()*2 - 1;
    return noiseBuf;
  }
  // Ask for room on the bus for a sound of this peak gain, sounding from `when` for `dur` seconds.
  // Returns the gain it may use (maybe less than asked), or 0 when there is no room. Only voices
  // that overlap the new one in time count against it.
  function claim(gain, dur, when){
    const now = actx.currentTime;
    live = live.filter(v => v.end > now);
    const over = live.filter(v => v.start < when + dur && v.end > when);
    const sum = over.reduce((a, v) => a + v.gain, 0);
    if(over.length >= MAX_VOICES || CEILING - sum < 0.012){ made.skipped++; return 0; }
    const g = Math.min(gain, CEILING - sum);
    live.push({ start:when, end:when + dur, gain:g }); made.voices++; made.peak = Math.max(made.peak, sum + g);
    return g;
  }
  // voice(): one short sound on the bus. noise:{ type, freq, q } is hiss through a filter (the
  // knock or crack), osc:{ type, freq, slide, mix } a pitched body under it; either may be left
  // out. gain is the peak, dur the fade time in seconds, delay starts it later (for little tunes).
  function voice({ gain = 0.1, dur = 0.1, delay = 0, attack = 0.004, noise = null, osc = null }){
    if(!on || !actx) return false;
    const t = actx.currentTime + delay, g = claim(gain, dur, t);
    if(!g) return false;
    const env = actx.createGain();
    env.gain.setValueAtTime(0.0001, t); env.gain.exponentialRampToValueAtTime(g, t + attack); env.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    env.connect(getBus());
    if(noise){
      const src = actx.createBufferSource(), f = actx.createBiquadFilter();
      src.buffer = getNoise(); src.loop = true; f.type = noise.type || 'bandpass'; f.frequency.value = noise.freq; f.Q.value = noise.q ?? 1;
      src.connect(f); f.connect(env); src.start(t, Math.random()*1.5); src.stop(t + dur + 0.03);
    }
    if(osc){
      const o = actx.createOscillator(), og = actx.createGain();
      o.type = osc.type || 'sine'; o.frequency.setValueAtTime(osc.freq, t); if(osc.slide) o.frequency.exponentialRampToValueAtTime(osc.slide, t + dur);
      og.gain.value = osc.mix ?? 0.7; o.connect(og); og.connect(env); o.start(t); o.stop(t + dur + 0.03);
    }
    return true;
  }
  // A little random pitch, so the same knock never sounds twice the same: vary(0.15) is 0.85..1.15.
  const vary = amt => 1 + (Math.random()*2 - 1)*amt;
  const clamp01 = v => Math.max(0, Math.min(1, v));

  // Rolling rumble: looping hiss through a low-pass filter plus a low hum, both following the
  // ball's speed. rumble(speed 0..1, dull) each frame while it rolls; rumble(null) stops it.
  // dull = true is the gutter: lower and more muffled.
  function rumble(speed, dull = false){
    if(!actx) return;
    if(!on || speed == null || speed <= 0.01){
      if(roll && roll.v !== 0){ roll.v = 0; roll.g.gain.setTargetAtTime(0, actx.currentTime, 0.06); roll.hg.gain.setTargetAtTime(0, actx.currentTime, 0.06); }
      return;
    }
    if(!roll){
      const src = actx.createBufferSource(), f = actx.createBiquadFilter(), g = actx.createGain(), hum = actx.createOscillator(), hg = actx.createGain();
      src.buffer = getNoise(); src.loop = true; f.type = 'lowpass'; f.frequency.value = 120; f.Q.value = 0.7; g.gain.value = 0;
      hum.type = 'sine'; hum.frequency.value = 50; hg.gain.value = 0;
      src.connect(f); f.connect(g); g.connect(getBus()); hum.connect(hg); hg.connect(getBus()); src.start(); hum.start();
      roll = { f, g, hum, hg, v:0 };
    }
    const s = clamp01(speed), now = actx.currentTime;
    roll.v = s;
    roll.f.frequency.setTargetAtTime((dull ? 70 : 110) + s*(dull ? 160 : 420), now, 0.05);
    roll.g.gain.setTargetAtTime((dull ? 0.07 : 0.05) + s*0.11, now, 0.05);
    roll.hum.frequency.setTargetAtTime(38 + s*34, now, 0.05);
    roll.hg.gain.setTargetAtTime(0.02 + s*0.05, now, 0.05);
  }

  const sfx = {
    honk(){ tone(415, 0.28, 'square', 0.07); tone(523, 0.28, 'square', 0.06); },
    thud(v){ tone(120 + Math.random()*60, 0.16, 'triangle', Math.min(0.25, 0.04 + v*0.02), 70); },
    clink(v){ tone(900 + Math.random()*400, 0.25, 'sine', Math.min(0.12, 0.03 + v*0.01)); },
    boing(){ tone(280, 0.22, 'sine', 0.12, 720); },
    bump(){ tone(90, 0.2, 'square', 0.08, 50); },
    // Bowling. v is how hard the hit was, 0..1 (more is treated as 1).
    // Ball into a pin: a bright crack of noise over a short woody knock that drops in pitch.
    pinCrack(v){ const k = vary(0.12), s = clamp01(v); return voice({ gain:0.05 + 0.2*s, dur:0.07 + 0.06*s, noise:{ freq:2100*k, q:1.1 }, osc:{ type:'triangle', freq:760*k, slide:380*k, mix:0.8 } }); },
    // Pin into pin: thinner, higher and shorter, the clatter.
    pinClatter(v){ const k = vary(0.2), s = clamp01(v); return voice({ gain:0.03 + 0.1*s, dur:0.045 + 0.04*s, noise:{ freq:3300*k, q:1.6 }, osc:{ type:'sine', freq:1350*k, slide:900*k, mix:0.5 } }); },
    // A pin landing flat on the wood, or hitting a wall: a lower, duller knock.
    pinDrop(v){ const k = vary(0.15), s = clamp01(v); return voice({ gain:0.03 + 0.08*s, dur:0.09, noise:{ type:'lowpass', freq:900*k, q:0.8 }, osc:{ type:'triangle', freq:360*k, slide:220*k, mix:0.6 } }); },
    // The ball dropping into the gutter, or into the padded back wall: a soft low thump.
    gutter(v = 1){ const s = clamp01(v); return voice({ gain:0.1 + 0.12*s, dur:0.26, attack:0.008, noise:{ type:'lowpass', freq:260, q:0.7 }, osc:{ type:'sine', freq:118, slide:52, mix:1 } }); },
    // The ball leaving the hand.
    release(){ return voice({ gain:0.08, dur:0.16, noise:{ type:'bandpass', freq:500, q:0.6 }, osc:{ type:'sine', freq:150, slide:90, mix:0.6 } }); },
    // Strike: a quick run up five notes, then the top chord rings.
    strike(){
      [523, 659, 784, 1047, 1319].forEach((f, i) => voice({ gain:0.09, dur:0.2, delay:0.25 + i*0.075, osc:{ type:'triangle', freq:f, mix:1 } }));
      for(const f of [1047, 1319, 1568]) voice({ gain:0.06, dur:0.75, delay:0.25 + 5*0.075, attack:0.01, osc:{ type:'sine', freq:f, mix:1 } });
    },
  };
  function setOn(v){ on = v; if(!on){ engine(null); rumble(null); } }
  // Engine hum: pass the vehicle speed, or null to silence it. setTargetAtTime glides to the new
  // value over a few hundredths of a second; writing .value directly made the hum jump once per
  // frame, a click whenever the car stopped dead. A new glide is only scheduled when the target
  // has moved, so a parked car costs nothing.
  function engine(speed){
    if(!eng) return;
    const quiet = !on || speed == null;
    const f = quiet ? eng.f : 55 + Math.abs(speed)*7, v = quiet ? 0 : 0.018 + Math.abs(speed)*0.0028;
    const now = actx.currentTime;
    if(Math.abs(f - eng.f) > 0.2){ eng.f = f; eng.o.frequency.setTargetAtTime(f, now, 0.04); }
    if(Math.abs(v - eng.v) > 0.0002 || (v === 0 && eng.v !== 0)){ eng.v = v; eng.g.gain.setTargetAtTime(v, now, 0.04); }
  }
  // For tests: how many bus voices were made or refused, the loudest summed peak ever claimed,
  // and how many are sounding now.
  function stats(){ const t = actx ? actx.currentTime : 0; return { ...made, ceiling:CEILING, maxVoices:MAX_VOICES, live:live.filter(v => v.end > t).length }; }
  document.addEventListener('visibilitychange', () => { if(!actx) return; if(document.hidden) void actx.suspend(); else void actx.resume(); });
  return { init, setOn, get on(){ return on; }, get ctx(){ return actx; }, tone, voice, rumble, stats, sfx, engine };
}
