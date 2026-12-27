export class SoundEngine {
  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private muted = false;
  private lastShotTime = 0;
  private lastHitTime = 0;
  private radioDuckUntil = 0;
  private engineNoise: AudioBufferSourceNode | null = null;
  private engineFilter: BiquadFilterNode | null = null;
  private engineGain: GainNode | null = null;
  private turbineOsc: OscillatorNode | null = null;
  private turbineGain: GainNode | null = null;
  private preferredVoice: SpeechSynthesisVoice | null = null;
  private preferredVoiceIsMale = false;
  private pendingSpeechTimeout: number | null = null;

  constructor() {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      this.refreshPreferredVoice();
      window.speechSynthesis.addEventListener?.(
        'voiceschanged',
        this.refreshPreferredVoice,
      );
    }
  }

  private refreshPreferredVoice = (): void => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    try {
      const voices = window.speechSynthesis.getVoices();
      if (!voices || voices.length === 0) return;

      const malePattern =
        /\b(male|man|google uk english male|daniel|alex|aaron|arthur|ryan|guy|andrew|brian|christopher|davis|tony|steffan|eric|roger|mark|david|george|thomas|liam|connor|william|evan|nathan|oliver|sam|lee|tom|eddy|reed|gordon|jason)\b/i;
      const roboticOrChildPattern =
        /\b(espeak|festival|mbrola|robot|eloquence|boy|junior|kid|child|youth|fred|ralph|bruce|albert|bad news|bahh|bells|boing|bubbles|cellos|deranged|good news|hysterical|jester|organ|superstar|trinoids|whisper|wobble|zarvox)\b/i;
      const femalePattern =
        /\b(female|woman|girl|google us english|google uk english female|samantha|victoria|karen|moira|tessa|fiona|kate|serena|allison|ava|aria|jenny|emma|michelle|ana|zira|sonia|libby|hazel|susan|natasha|clara|emily|neerja|raveena|heera|veena|catherine|sara|nicky|shelley|sandy|flo|kathy|grandma)\b/i;

      const scoreVoice = (v: SpeechSynthesisVoice): number => {
        const name = v.name.toLowerCase();
        const lang = v.lang.toLowerCase();
        let score = 0;

        if (!lang.startsWith('en')) return -250;
        if (lang === 'en-us' || lang === 'en-gb') score += 20;
        else score += 10;

        if (roboticOrChildPattern.test(name)) score -= 140;
        if (/natural|neural|enhanced|premium|online/i.test(name)) score += 70;

        if (malePattern.test(name)) score += 120;
        if (femalePattern.test(name) && !malePattern.test(name)) score -= 160;

        if (!v.localService) score += 20;
        if (v.default) score += 2;
        return score;
      };

      let best: SpeechSynthesisVoice | null = null;
      let bestScore = -Infinity;
      for (const v of voices) {
        const s = scoreVoice(v);
        if (s > bestScore) {
          bestScore = s;
          best = v;
        }
      }
      if (best && bestScore > -120) {
        this.preferredVoice = best;
        this.preferredVoiceIsMale = malePattern.test(best.name);
      }
    } catch {
      // Ignore voice enumeration errors
    }
  };

  private ensureContext(): AudioContext | null {
    if (this.muted) return null;
    if (!this.ctx && typeof window !== 'undefined') {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    if (this.ctx && !this.noiseBuffer) {
      const sampleRate = this.ctx.sampleRate;
      const length = sampleRate * 1.5;
      const buffer = this.ctx.createBuffer(1, length, sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      this.noiseBuffer = buffer;
    }
    return this.ctx;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (muted && this.ctx) {
      const now = this.ctx.currentTime;
      this.engineGain?.gain.setTargetAtTime(0, now, 0.05);
      this.turbineGain?.gain.setTargetAtTime(0, now, 0.05);
    }
    if (muted && typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore speech synthesis errors
      }
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public updateEngineSound(
    active: boolean,
    speedRatio: number,
    isBoosting: boolean,
  ): void {
    if (!active || this.muted) {
      if (this.ctx) {
        const now = this.ctx.currentTime;
        this.engineGain?.gain.setTargetAtTime(0, now, 0.08);
        this.turbineGain?.gain.setTargetAtTime(0, now, 0.08);
      }
      return;
    }

    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;

    if (!this.engineNoise) {
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      src.loop = true;

      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 340;
      filter.Q.value = 0.7;

      const gain = ctx.createGain();
      gain.gain.value = 0;

      src.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      src.start();

      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = 165;
      const tGain = ctx.createGain();
      tGain.gain.value = 0;
      osc.connect(tGain);
      tGain.connect(ctx.destination);
      osc.start();

      this.engineNoise = src;
      this.engineFilter = filter;
      this.engineGain = gain;
      this.turbineOsc = osc;
      this.turbineGain = tGain;
    }

    const now = ctx.currentTime;
    const clamped = Math.max(0, Math.min(1, speedRatio));
    const duck = performance.now() < this.radioDuckUntil ? 0.25 : 1.0;
    const targetCutoff = isBoosting ? 820 : 280 + clamped * 320;
    const targetNoiseVol = (isBoosting ? 0.085 : 0.028 + clamped * 0.025) * duck;
    const targetTurbineHz = isBoosting ? 255 : 145 + clamped * 70;
    const targetTurbineVol = (isBoosting ? 0.022 : 0.009 + clamped * 0.008) * duck;

    this.engineFilter?.frequency.setTargetAtTime(targetCutoff, now, 0.12);
    this.engineGain?.gain.setTargetAtTime(targetNoiseVol, now, 0.12);
    this.turbineOsc?.frequency.setTargetAtTime(targetTurbineHz, now, 0.12);
    this.turbineGain?.gain.setTargetAtTime(targetTurbineVol, now, 0.12);
  }

  public playMinigunShot(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;

    const now = ctx.currentTime;
    if (now - this.lastShotTime < 0.04) return;
    this.lastShotTime = now;

    // Sharp punchy mechanical impulse
    const osc = ctx.createOscillator();
    const oscGain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(190 + Math.random() * 35, now);
    osc.frequency.exponentialRampToValueAtTime(52, now + 0.045);

    oscGain.gain.setValueAtTime(0.11, now);
    oscGain.gain.exponentialRampToValueAtTime(0.001, now + 0.048);

    osc.connect(oscGain);
    oscGain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.05);

    // Filtered muzzle crack
    const noise = ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1600, now);
    filter.Q.setValueAtTime(1.1, now);

    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.09, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.04);

    noise.connect(filter);
    filter.connect(nGain);
    nGain.connect(ctx.destination);
    noise.start(now);
    noise.stop(now + 0.045);
  }

  public playMissileLaunch(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;

    // Rocket ignition whoosh
    const noise = ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(550, now);
    filter.frequency.exponentialRampToValueAtTime(2200, now + 0.18);
    filter.frequency.exponentialRampToValueAtTime(420, now + 0.6);
    filter.Q.setValueAtTime(0.9, now);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.01, now);
    gain.gain.linearRampToValueAtTime(0.24, now + 0.05);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.62);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    noise.start(now);
    noise.stop(now + 0.64);

    // Tube release thump
    const osc = ctx.createOscillator();
    const oGain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(280, now);
    osc.frequency.exponentialRampToValueAtTime(70, now + 0.14);
    oGain.gain.setValueAtTime(0.18, now);
    oGain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
    osc.connect(oGain);
    oGain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.16);
  }

  public playThunder(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;

    // Deep sub-bass rumble roll
    const sub = ctx.createOscillator();
    const subGain = ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(65, now);
    sub.frequency.exponentialRampToValueAtTime(20, now + 2.5);
    subGain.gain.setValueAtTime(0.35, now);
    subGain.gain.exponentialRampToValueAtTime(0.001, now + 2.8);
    sub.connect(subGain);
    subGain.connect(ctx.destination);
    sub.start(now);
    sub.stop(now + 3.0);

    // Filtered thunder crack and rolling noise
    const noise = ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(800, now);
    filter.frequency.exponentialRampToValueAtTime(120, now + 2.5);

    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.3, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 3.0);

    noise.connect(filter);
    filter.connect(nGain);
    nGain.connect(ctx.destination);
    noise.start(now);
    noise.stop(now + 3.2);
  }

  public playFlarePop(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;

    // Cartridge pop thump
    const osc = ctx.createOscillator();
    const oGain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(240 + Math.random() * 40, now);
    osc.frequency.exponentialRampToValueAtTime(75, now + 0.08);
    oGain.gain.setValueAtTime(0.14, now);
    oGain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    osc.connect(oGain);
    oGain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.1);

    // Magnesium sizzle burst
    const noise = ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(2400, now);
    filter.Q.setValueAtTime(0.85, now);

    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.12, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);

    noise.connect(filter);
    filter.connect(nGain);
    nGain.connect(ctx.destination);
    noise.start(now);
    noise.stop(now + 0.24);
  }

  public playBarrelRoll(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;

    // Aerodynamic airframe rush as wings slice through a high-G barrel roll
    const noise = ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(280, now);
    filter.frequency.exponentialRampToValueAtTime(920, now + 0.34);
    filter.frequency.exponentialRampToValueAtTime(240, now + 0.72);
    filter.Q.setValueAtTime(0.95, now);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.11, now + 0.18);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.74);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    noise.start(now);
    noise.stop(now + 0.76);
  }

  public playExplosion(scale = 1): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;
    const dur = Math.min(1.1, 0.45 + scale * 0.3);

    // Sub-bass shockwave
    const sub = ctx.createOscillator();
    const subGain = ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(115, now);
    sub.frequency.exponentialRampToValueAtTime(26, now + dur * 0.8);
    subGain.gain.setValueAtTime(Math.min(0.32, 0.2 * scale), now);
    subGain.gain.exponentialRampToValueAtTime(0.001, now + dur * 0.85);
    sub.connect(subGain);
    subGain.connect(ctx.destination);
    sub.start(now);
    sub.stop(now + dur);

    // Crackle debris noise
    const noise = ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1400, now);
    filter.frequency.exponentialRampToValueAtTime(140, now + dur);

    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(Math.min(0.28, 0.18 * scale), now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + dur);

    noise.connect(filter);
    filter.connect(nGain);
    nGain.connect(ctx.destination);
    noise.start(now);
    noise.stop(now + dur);
  }

  public playTreeBreak(
    species: 'pine' | 'broadleaf' | 'palm' = 'pine',
    impactSpeedRatio = 0.6,
  ): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;
    const intensity = Math.max(0.45, Math.min(1.15, 0.55 + impactSpeedRatio * 0.55));

    // 1. Hollow trunk impact thump
    const thump = ctx.createOscillator();
    const thumpGain = ctx.createGain();
    thump.type = 'triangle';
    const baseHz = species === 'palm' ? 132 : species === 'broadleaf' ? 98 : 112;
    thump.frequency.setValueAtTime(baseHz, now);
    thump.frequency.exponentialRampToValueAtTime(34, now + 0.2);
    thumpGain.gain.setValueAtTime(0.22 * intensity, now);
    thumpGain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    thump.connect(thumpGain);
    thumpGain.connect(ctx.destination);
    thump.start(now);
    thump.stop(now + 0.24);

    // 2. Crisp multi-burst wood fiber snapping / splintering cracks
    const crackOffsets = [0, 0.032, 0.068, 0.115];
    crackOffsets.forEach((offset, idx) => {
      const t = now + offset + Math.random() * 0.012;
      const crack = ctx.createBufferSource();
      crack.buffer = this.noiseBuffer;

      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      const freq =
        (species === 'palm' ? 1250 : 920) + idx * 240 + Math.random() * 260;
      bp.frequency.setValueAtTime(freq, t);
      bp.frequency.exponentialRampToValueAtTime(freq * 0.48, t + 0.075);
      bp.Q.setValueAtTime(1.8 + idx * 0.4, t);

      const cGain = ctx.createGain();
      const peak = (idx === 0 ? 0.24 : 0.15 - idx * 0.022) * intensity;
      cGain.gain.setValueAtTime(0.001, t);
      cGain.gain.linearRampToValueAtTime(peak, t + 0.005);
      cGain.gain.exponentialRampToValueAtTime(0.001, t + 0.095);

      crack.connect(bp);
      bp.connect(cGain);
      cGain.connect(ctx.destination);
      crack.start(t);
      crack.stop(t + 0.1);
    });

    // 3. Foliage / canopy whip rustle whoosh
    const rustle = ctx.createBufferSource();
    rustle.buffer = this.noiseBuffer;
    const rFilter = ctx.createBiquadFilter();
    rFilter.type = 'bandpass';
    rFilter.frequency.setValueAtTime(species === 'palm' ? 2800 : 2100, now + 0.02);
    rFilter.frequency.exponentialRampToValueAtTime(680, now + 0.48);
    rFilter.Q.setValueAtTime(0.75, now + 0.02);

    const rGain = ctx.createGain();
    rGain.gain.setValueAtTime(0.001, now + 0.015);
    rGain.gain.linearRampToValueAtTime(0.14 * intensity, now + 0.06);
    rGain.gain.exponentialRampToValueAtTime(0.001, now + 0.5);

    rustle.connect(rFilter);
    rFilter.connect(rGain);
    rGain.connect(ctx.destination);
    rustle.start(now + 0.015);
    rustle.stop(now + 0.52);
  }

  public playSonicBoom(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;

    // Characteristic double N-wave pressure thump (bow shock + tail shock)
    for (const offset of [0, 0.082]) {
      const t = now + offset;
      const thump = ctx.createOscillator();
      const tGain = ctx.createGain();
      thump.type = 'sine';
      thump.frequency.setValueAtTime(offset === 0 ? 86 : 72, t);
      thump.frequency.exponentialRampToValueAtTime(22, t + 0.34);
      tGain.gain.setValueAtTime(0.32, t);
      tGain.gain.exponentialRampToValueAtTime(0.001, t + 0.38);
      thump.connect(tGain);
      tGain.connect(ctx.destination);
      thump.start(t);
      thump.stop(t + 0.4);
    }

    // Supersonic air-tear crack & pressure wake roar
    const noise = ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(2100, now);
    filter.frequency.exponentialRampToValueAtTime(180, now + 0.48);

    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.28, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.5);

    noise.connect(filter);
    filter.connect(nGain);
    nGain.connect(ctx.destination);
    noise.start(now);
    noise.stop(now + 0.52);
  }

  public playHitMarker(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    if (now - this.lastHitTime < 0.055) return;
    this.lastHitTime = now;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(1350, now);
    osc.frequency.exponentialRampToValueAtTime(760, now + 0.04);
    gain.gain.setValueAtTime(0.07, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.045);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.05);
  }

  public playLockOn(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(880, now);
    osc.frequency.setValueAtTime(1175, now + 0.045);
    gain.gain.setValueAtTime(0.04, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.11);
  }

  public playResupply(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const freqs = [523.25, 659.25, 783.99];
    freqs.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      const t = now + idx * 0.065;
      osc.frequency.setValueAtTime(f, t);
      gain.gain.setValueAtTime(0.08, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.15);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.16);
    });
  }

  public playWaveAlert(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(320, now);
    osc.frequency.linearRampToValueAtTime(460, now + 0.25);
    osc.frequency.linearRampToValueAtTime(320, now + 0.5);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(900, now);

    gain.gain.setValueAtTime(0.06, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.55);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.56);
  }

  public playRadioCallout(spokenText: string): void {
    if (this.muted) return;
    this.radioDuckUntil = performance.now() + 2300;
    const ctx = this.ensureContext();
    let staticGainNode: GainNode | null = null;
    let staticSrc: AudioBufferSourceNode | null = null;

    if (ctx && this.noiseBuffer) {
      const now = ctx.currentTime;

      // 1. Opening loud radio squelch burst + mic click
      const openBurst = ctx.createBufferSource();
      openBurst.buffer = this.noiseBuffer;
      const openFilter = ctx.createBiquadFilter();
      openFilter.type = 'bandpass';
      openFilter.frequency.setValueAtTime(2200, now);
      openFilter.Q.setValueAtTime(1.1, now);
      const openGain = ctx.createGain();
      openGain.gain.setValueAtTime(0.32, now);
      openGain.gain.exponentialRampToValueAtTime(0.08, now + 0.12);
      openBurst.connect(openFilter);
      openFilter.connect(openGain);
      openGain.connect(ctx.destination);
      openBurst.start(now);
      openBurst.stop(now + 0.13);

      const chirp = ctx.createOscillator();
      const cGain = ctx.createGain();
      chirp.type = 'square';
      chirp.frequency.setValueAtTime(1620, now);
      chirp.frequency.setValueAtTime(1180, now + 0.035);
      cGain.gain.setValueAtTime(0.11, now);
      cGain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
      chirp.connect(cGain);
      cGain.connect(ctx.destination);
      chirp.start(now);
      chirp.stop(now + 0.085);

      // 2. Continuous static hiss bed underneath the Leader's voice
      staticSrc = ctx.createBufferSource();
      staticSrc.buffer = this.noiseBuffer;
      staticSrc.loop = true;

      const staticBand = ctx.createBiquadFilter();
      staticBand.type = 'bandpass';
      staticBand.frequency.setValueAtTime(1950, now);
      staticBand.Q.setValueAtTime(1.35, now);

      staticGainNode = ctx.createGain();
      staticGainNode.gain.setValueAtTime(0.001, now);
      staticGainNode.gain.linearRampToValueAtTime(0.065, now + 0.08);
      staticGainNode.gain.setValueAtTime(0.065, now + 1.45);
      staticGainNode.gain.exponentialRampToValueAtTime(0.001, now + 2.2);

      staticSrc.connect(staticBand);
      staticBand.connect(staticGainNode);
      staticGainNode.connect(ctx.destination);
      staticSrc.start(now + 0.05);
      staticSrc.stop(now + 2.25);
    }

    const triggerClosingSquelch = () => {
      this.radioDuckUntil = 0;
      if (!ctx || !this.noiseBuffer || this.muted) return;
      const t = ctx.currentTime;
      if (staticGainNode) {
        staticGainNode.gain.cancelScheduledValues(t);
        staticGainNode.gain.setValueAtTime(0.065, t);
        staticGainNode.gain.exponentialRampToValueAtTime(0.001, t + 0.08);
      }
      const tail = ctx.createBufferSource();
      tail.buffer = this.noiseBuffer;
      const tailFilter = ctx.createBiquadFilter();
      tailFilter.type = 'bandpass';
      tailFilter.frequency.setValueAtTime(2450, t);
      tailFilter.Q.setValueAtTime(1.2, t);
      const tailGain = ctx.createGain();
      tailGain.gain.setValueAtTime(0.22, t);
      tailGain.gain.exponentialRampToValueAtTime(0.001, t + 0.1);
      tail.connect(tailFilter);
      tailFilter.connect(tailGain);
      tailGain.connect(ctx.destination);
      tail.start(t);
      tail.stop(t + 0.11);
    };

    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        if (!this.preferredVoice) {
          this.refreshPreferredVoice();
        }
        if (this.pendingSpeechTimeout !== null) {
          window.clearTimeout(this.pendingSpeechTimeout);
          this.pendingSpeechTimeout = null;
        }
        window.speechSynthesis.cancel();
        const phrase = /[.!?]$/.test(spokenText.trim())
          ? spokenText.trim()
          : `${spokenText.trim()}.`;
        const utter = new SpeechSynthesisUtterance(phrase);
        if (this.preferredVoice) {
          utter.voice = this.preferredVoice;
          utter.lang = this.preferredVoice.lang;
        }
        // Grounded, calm real adult male squadron leader tone
        utter.rate = 0.96;
        utter.pitch = this.preferredVoiceIsMale ? 0.96 : 0.86;
        utter.volume = 1.0;
        utter.onend = () => triggerClosingSquelch();
        utter.onerror = () => triggerClosingSquelch();
        this.pendingSpeechTimeout = window.setTimeout(() => {
          this.pendingSpeechTimeout = null;
          if (!this.muted) {
            window.speechSynthesis.speak(utter);
          }
        }, 65);
      } catch {
        // Ignore speech synthesis failures
      }
    }
  }

  public playBaseHit(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.exponentialRampToValueAtTime(45, now + 0.25);
    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.27);
  }

  public dispose(): void {
    if (this.pendingSpeechTimeout !== null && typeof window !== 'undefined') {
      window.clearTimeout(this.pendingSpeechTimeout);
      this.pendingSpeechTimeout = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.removeEventListener?.(
          'voiceschanged',
          this.refreshPreferredVoice,
        );
        window.speechSynthesis.cancel();
      } catch {
        // Ignore speech synthesis errors
      }
    }
    try {
      this.engineNoise?.stop();
      this.turbineOsc?.stop();
    } catch {
      // Ignore already stopped audio nodes
    }
    this.engineNoise = null;
    this.engineFilter = null;
    this.engineGain = null;
    this.turbineOsc = null;
    this.turbineGain = null;
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
    this.noiseBuffer = null;
  }
}
