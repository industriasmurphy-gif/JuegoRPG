export type BattleAudioZone = 'cemetery' | 'trial_arena' | 'boss_arena';

class GameAudio {
  private ctx: AudioContext | null = null;
  private muted = false;
  private unlocked = false;

  // Dynamic eerie battle soundtrack nodes & scheduler
  private battleBus: GainNode | null = null;
  private droneFilter: BiquadFilterNode | null = null;
  private droneOscA: OscillatorNode | null = null;
  private droneOscB: OscillatorNode | null = null;
  private droneSub: OscillatorNode | null = null;
  private battleZone: BattleAudioZone = 'cemetery';
  private battleIntensity = 0;
  private battleBossPhase2 = false;
  private battleStep = 0;
  private nextStepTime = 0;

  private ensureContext(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    this.unlocked = true;
    return this.ctx;
  }

  public unlock() {
    this.unlocked = true;
    if (!this.muted) {
      this.ensureContext();
    }
  }

  private ensureBattleRig(ctx: AudioContext) {
    if (this.battleBus) return;

    const bus = ctx.createGain();
    bus.gain.setValueAtTime(0.0001, ctx.currentTime);
    bus.connect(ctx.destination);
    this.battleBus = bus;

    // Continuous eerie dark gothic pipe-organ / haunted cellar drone
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(340, ctx.currentTime);
    filter.Q.setValueAtTime(2.6, ctx.currentTime);
    filter.connect(bus);
    this.droneFilter = filter;

    const dGain = ctx.createGain();
    dGain.gain.setValueAtTime(0.24, ctx.currentTime);
    dGain.connect(filter);

    const oscA = ctx.createOscillator();
    oscA.type = 'sawtooth';
    oscA.frequency.setValueAtTime(73.42, ctx.currentTime); // D2
    oscA.detune.setValueAtTime(-9, ctx.currentTime);
    oscA.connect(dGain);
    oscA.start();
    this.droneOscA = oscA;

    const oscB = ctx.createOscillator();
    oscB.type = 'sawtooth';
    oscB.frequency.setValueAtTime(103.83, ctx.currentTime); // Ab2 (sinister tritone!)
    oscB.detune.setValueAtTime(11, ctx.currentTime);
    oscB.connect(dGain);
    oscB.start();
    this.droneOscB = oscB;

    const sub = ctx.createOscillator();
    sub.type = 'triangle';
    sub.frequency.setValueAtTime(36.71, ctx.currentTime); // D1 sub-rumble
    sub.connect(dGain);
    sub.start();
    this.droneSub = sub;

    this.nextStepTime = ctx.currentTime + 0.05;
    window.setInterval(() => this.tickBattleSequencer(), 85);
  }

  private scheduleBattleNote(
    ctx: AudioContext,
    t: number,
    freq: number,
    dur: number,
    vol: number,
    type: OscillatorType,
    cutoff = 1400,
    detune = 0,
  ) {
    if (!this.battleBus) return;
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (detune !== 0) osc.detune.setValueAtTime(detune, t);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(cutoff, t);
    filter.frequency.exponentialRampToValueAtTime(Math.max(140, cutoff * 0.35), t + dur);

    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(vol, t + 0.018);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.battleBus);

    osc.start(t);
    osc.stop(t + dur + 0.03);
  }

  private scheduleBattleDrum(ctx: AudioContext, t: number, startHz: number, endHz: number, dur: number, vol: number) {
    if (!this.battleBus) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(startHz, t);
    osc.frequency.exponentialRampToValueAtTime(endHz, t + dur);
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(gain);
    gain.connect(this.battleBus);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  private tickBattleSequencer() {
    if (this.muted || !this.ctx || !this.battleBus || this.battleIntensity <= 0.02) return;
    if (this.ctx.state !== 'running') return;

    const ctx = this.ctx;
    const now = ctx.currentTime;
    if (this.nextStepTime < now - 0.2) {
      this.nextStepTime = now + 0.02;
    }

    const stepDur =
      this.battleZone === 'cemetery'
        ? 0.34 // ~88 BPM eerie haunting graveyard pulse
        : this.battleZone === 'trial_arena'
          ? 0.24 // ~125 BPM sinister spectral crypt battle
          : this.battleBossPhase2
            ? 0.19 // ~158 BPM frantic apocalyptic Phase 2 boss theme
            : 0.215; // ~140 BPM heavy gothic colossus boss battle

    while (this.nextStepTime < now + 0.22) {
      const t = this.nextStepTime;
      const s = this.battleStep % 16;

      if (this.battleZone === 'cemetery') {
        // Haunted D-minor / diminished cemetery battle ostinato
        const bassSeq = [73.42, 0, 77.78, 0, 73.42, 0, 103.83, 98.0, 73.42, 0, 87.31, 0, 77.78, 0, 69.3, 0];
        const bellSeq = [293.66, 0, 0, 311.13, 0, 0, 415.3, 0, 293.66, 0, 0, 349.23, 0, 311.13, 0, 277.18];
        if (bassSeq[s] > 0) {
          this.scheduleBattleNote(ctx, t, bassSeq[s], stepDur * 1.45, 0.22, 'sawtooth', 420);
        }
        if (bellSeq[s] > 0) {
          // Ghostly dissonant church-bell chime
          this.scheduleBattleNote(ctx, t, bellSeq[s], stepDur * 2.2, 0.12, 'triangle', 1600, -6);
          this.scheduleBattleNote(ctx, t, bellSeq[s] * 1.503, stepDur * 1.6, 0.045, 'sine', 2200, 8);
        }
        if (s % 4 === 0) {
          this.scheduleBattleDrum(ctx, t, 86, 34, 0.22, 0.24);
        } else if (s % 4 === 2) {
          this.scheduleBattleDrum(ctx, t, 64, 30, 0.15, 0.13);
        }
      } else if (this.battleZone === 'trial_arena') {
        // Sinister F# Phrygian spectral crypt battle theme
        const bassSeq = [92.5, 92.5, 98.0, 92.5, 110.0, 92.5, 98.0, 82.41, 92.5, 92.5, 116.54, 110.0, 98.0, 92.5, 87.31, 82.41];
        const harpSeq = [369.99, 392.0, 440.0, 392.0, 554.37, 440.0, 392.0, 369.99, 369.99, 440.0, 493.88, 440.0, 587.33, 554.37, 440.0, 392.0];
        this.scheduleBattleNote(ctx, t, bassSeq[s], stepDur * 0.92, 0.21, 'sawtooth', 540);
        if (s % 2 === 0 || s === 7 || s === 15) {
          this.scheduleBattleNote(ctx, t, harpSeq[s], stepDur * 1.15, 0.11, 'square', 1450, 5);
        }
        if (s % 4 === 0 || s === 10 || s === 14) {
          this.scheduleBattleDrum(ctx, t, 112, 38, 0.18, 0.28);
        } else if (s % 2 === 1) {
          this.scheduleBattleDrum(ctx, t, 175, 72, 0.08, 0.09);
        }
      } else {
        // Apocalyptic C# Phrygian-Locrian Boss Colossus anthem (intensifies in Phase 2!)
        const bassSeq = [69.3, 69.3, 73.42, 69.3, 98.0, 92.5, 73.42, 69.3, 69.3, 82.41, 73.42, 69.3, 103.83, 98.0, 73.42, 65.41];
        const leadSeq = [277.18, 0, 293.66, 329.63, 392.0, 0, 369.99, 293.66, 277.18, 0, 392.0, 415.3, 440.0, 392.0, 329.63, 293.66];
        this.scheduleBattleNote(
          ctx,
          t,
          bassSeq[s],
          stepDur * 0.96,
          this.battleBossPhase2 ? 0.28 : 0.24,
          'sawtooth',
          this.battleBossPhase2 ? 780 : 580,
        );
        if (leadSeq[s] > 0) {
          const octaveMul = this.battleBossPhase2 ? 2 : 1;
          this.scheduleBattleNote(
            ctx,
            t,
            leadSeq[s] * octaveMul,
            stepDur * 1.4,
            this.battleBossPhase2 ? 0.13 : 0.11,
            'sawtooth',
            this.battleBossPhase2 ? 2400 : 1650,
            -7,
          );
          // Eerie minor-second / tritone dark choir harmony
          this.scheduleBattleNote(
            ctx,
            t,
            leadSeq[s] * 1.498,
            stepDur * 1.5,
            0.065,
            'triangle',
            1300,
            9,
          );
        }
        // Thunderous war timpani & double-time Phase 2 barrage
        if (s % 4 === 0 || s === 6 || s === 10 || s === 14 || (this.battleBossPhase2 && s % 2 === 0)) {
          this.scheduleBattleDrum(ctx, t, 128, 34, 0.2, this.battleBossPhase2 ? 0.34 : 0.29);
        }
        if (s === 4 || s === 12) {
          // Metallic gothic anvil strike accent
          this.scheduleBattleNote(ctx, t, 880, 0.14, 0.06, 'square', 2600, 19);
          this.scheduleBattleNote(ctx, t, 1244.5, 0.12, 0.04, 'triangle', 2800, -14);
        }
      }

      this.battleStep += 1;
      this.nextStepTime += stepDur;
    }
  }

  public updateBattleAmbience(zone: BattleAudioZone, intensity: number, bossPhase2 = false) {
    this.battleZone = zone;
    this.battleIntensity = Math.max(0, Math.min(1, intensity));
    this.battleBossPhase2 = bossPhase2;

    if (this.muted || !this.unlocked) {
      if (this.battleBus && this.ctx) {
        this.battleBus.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.12);
      }
      return;
    }

    const ctx = this.ensureContext();
    if (!ctx) return;
    this.ensureBattleRig(ctx);

    const now = ctx.currentTime;
    const targetVol = this.battleIntensity > 0.02 ? 0.05 + this.battleIntensity * 0.2 : 0.0001;
    this.battleBus?.gain.setTargetAtTime(targetVol, now, this.battleIntensity > 0.02 ? 0.28 : 0.45);

    // Tune the continuous eerie gothic drone to match the current scenario's key & mood
    if (this.droneOscA && this.droneOscB && this.droneSub && this.droneFilter) {
      if (zone === 'cemetery') {
        this.droneOscA.frequency.setTargetAtTime(73.42, now, 0.3); // D2
        this.droneOscB.frequency.setTargetAtTime(103.83, now, 0.3); // Ab2 tritone
        this.droneSub.frequency.setTargetAtTime(36.71, now, 0.3); // D1
        this.droneFilter.frequency.setTargetAtTime(280 + this.battleIntensity * 180, now, 0.3);
      } else if (zone === 'trial_arena') {
        this.droneOscA.frequency.setTargetAtTime(92.5, now, 0.3); // F#2
        this.droneOscB.frequency.setTargetAtTime(130.81, now, 0.3); // C3 tritone
        this.droneSub.frequency.setTargetAtTime(46.25, now, 0.3); // F#1
        this.droneFilter.frequency.setTargetAtTime(340 + this.battleIntensity * 260, now, 0.3);
      } else {
        this.droneOscA.frequency.setTargetAtTime(69.3, now, 0.25); // C#2
        this.droneOscB.frequency.setTargetAtTime(bossPhase2 ? 146.83 : 98.0, now, 0.25); // G2 tritone / D3 screech
        this.droneSub.frequency.setTargetAtTime(34.65, now, 0.25); // C#1 sub-terror
        this.droneFilter.frequency.setTargetAtTime(
          (bossPhase2 ? 620 : 420) + this.battleIntensity * 320,
          now,
          0.25,
        );
      }
    }
  }

  public stopBattleAmbience() {
    this.battleIntensity = 0;
    if (this.battleBus && this.ctx) {
      this.battleBus.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.12);
    }
  }

  public setMuted(muted: boolean) {
    this.muted = muted;
    if (muted && this.battleBus && this.ctx) {
      this.battleBus.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.08);
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public playFootstep() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(115 + Math.random() * 25, now);
    osc.frequency.exponentialRampToValueAtTime(48, now + 0.055);
    gain.gain.setValueAtTime(0.045, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.065);
  }

  public playJump(levitating = false) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = levitating ? 'sine' : 'triangle';
    osc.frequency.setValueAtTime(levitating ? 280 : 180, now);
    osc.frequency.exponentialRampToValueAtTime(levitating ? 540 : 380, now + 0.14);
    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.17);
  }

  public playLand() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(110, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.09);
    gain.gain.setValueAtTime(0.075, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.11);
  }

  public playEquip(isMythicWings = false) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes = isMythicWings ? [523.25, 659.25, 783.99, 1046.5, 1318.5] : [440, 587.33];

    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = isMythicWings ? 'sine' : 'triangle';
      const t = now + idx * (isMythicWings ? 0.065 : 0.045);
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(isMythicWings ? 0.09 : 0.06, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + (isMythicWings ? 0.45 : 0.15));
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + (isMythicWings ? 0.48 : 0.16));
    });
  }

  public playChestOpen() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    // Wood creak low sweep + triumphant arpeggio
    const creak = ctx.createOscillator();
    const creakGain = ctx.createGain();
    creak.type = 'sawtooth';
    creak.frequency.setValueAtTime(95, now);
    creak.frequency.linearRampToValueAtTime(140, now + 0.18);
    creakGain.gain.setValueAtTime(0.04, now);
    creakGain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    creak.connect(creakGain);
    creakGain.connect(ctx.destination);
    creak.start(now);
    creak.stop(now + 0.23);

    const chord = [523.25, 659.25, 783.99, 987.77, 1174.66, 1567.98];
    chord.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      const t = now + 0.12 + i * 0.065;
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.085, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.55);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.58);
    });
  }

  public playKickSwing() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(240, now);
    osc.frequency.exponentialRampToValueAtTime(82, now + 0.14);
    gain.gain.setValueAtTime(0.09, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.16);
  }

  public playWeaponSwing(hasWeapon: boolean) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = hasWeapon ? 'sawtooth' : 'triangle';
    osc.frequency.setValueAtTime(hasWeapon ? 620 : 280, now);
    osc.frequency.exponentialRampToValueAtTime(hasWeapon ? 150 : 95, now + 0.14);
    gain.gain.setValueAtTime(hasWeapon ? 0.06 : 0.075, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.17);
  }

  public playBowShot() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Crisp plucked bowstring twang
    const twang = ctx.createOscillator();
    const twangGain = ctx.createGain();
    twang.type = 'triangle';
    twang.frequency.setValueAtTime(410, now);
    twang.frequency.exponentialRampToValueAtTime(145, now + 0.11);
    twangGain.gain.setValueAtTime(0.095, now);
    twangGain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
    twang.connect(twangGain);
    twangGain.connect(ctx.destination);
    twang.start(now);
    twang.stop(now + 0.14);

    // High-velocity arrow air whistle
    const whoosh = ctx.createOscillator();
    const whooshGain = ctx.createGain();
    whoosh.type = 'sine';
    whoosh.frequency.setValueAtTime(1480, now + 0.015);
    whoosh.frequency.exponentialRampToValueAtTime(520, now + 0.11);
    whooshGain.gain.setValueAtTime(0.045, now + 0.015);
    whooshGain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    whoosh.connect(whooshGain);
    whooshGain.connect(ctx.destination);
    whoosh.start(now + 0.015);
    whoosh.stop(now + 0.13);
  }

  public playRifleShot(oneHanded = false) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // 1. Punchy gunpowder cannon thump (low-end crack)
    const boom = ctx.createOscillator();
    const boomGain = ctx.createGain();
    boom.type = 'sawtooth';
    boom.frequency.setValueAtTime(oneHanded ? 210 : 180, now);
    boom.frequency.exponentialRampToValueAtTime(36, now + 0.14);
    boomGain.gain.setValueAtTime(0.18, now);
    boomGain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    boom.connect(boomGain);
    boomGain.connect(ctx.destination);
    boom.start(now);
    boom.stop(now + 0.17);

    // 2. Sharp crisp gunpowder crack (filtered white noise burst)
    const bufLen = Math.floor(ctx.sampleRate * 0.14);
    const buffer = ctx.createBuffer(1, bufLen, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufLen; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufLen * 0.28));
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(oneHanded ? 1650 : 1320, now);
    filter.Q.setValueAtTime(0.9, now);
    const noiseGain = ctx.createGain();
    noiseGain.gain.setValueAtTime(0.22, now);
    noiseGain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
    noise.connect(filter);
    filter.connect(noiseGain);
    noiseGain.connect(ctx.destination);
    noise.start(now);
    noise.stop(now + 0.14);

    // 3. Arcane runic energy ring (gives the shot a magical gem-powered whistle)
    const rune = ctx.createOscillator();
    const runeGain = ctx.createGain();
    rune.type = 'triangle';
    rune.frequency.setValueAtTime(oneHanded ? 1280 : 1040, now);
    rune.frequency.exponentialRampToValueAtTime(420, now + 0.11);
    runeGain.gain.setValueAtTime(0.075, now);
    runeGain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    rune.connect(runeGain);
    runeGain.connect(ctx.destination);
    rune.start(now);
    rune.stop(now + 0.13);
  }

  public playHitImpact(isKick: boolean, isCrit = false) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Punchy low impact thud
    const thud = ctx.createOscillator();
    const thudGain = ctx.createGain();
    thud.type = isKick ? 'sine' : 'triangle';
    thud.frequency.setValueAtTime(isKick ? 155 : 220, now);
    thud.frequency.exponentialRampToValueAtTime(38, now + 0.12);
    thudGain.gain.setValueAtTime(isCrit ? 0.16 : 0.12, now);
    thudGain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    thud.connect(thudGain);
    thudGain.connect(ctx.destination);
    thud.start(now);
    thud.stop(now + 0.15);

    // Metallic/armor clang or critical chime
    const ring = ctx.createOscillator();
    const ringGain = ctx.createGain();
    ring.type = isCrit ? 'triangle' : 'square';
    ring.frequency.setValueAtTime(isCrit ? 980 : isKick ? 340 : 720, now);
    ring.frequency.exponentialRampToValueAtTime(isCrit ? 1420 : 280, now + 0.11);
    ringGain.gain.setValueAtTime(isCrit ? 0.07 : 0.035, now);
    ringGain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
    ring.connect(ringGain);
    ringGain.connect(ctx.destination);
    ring.start(now);
    ring.stop(now + 0.14);
  }

  public playPortalWarp() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const sweep = ctx.createOscillator();
    const sweepGain = ctx.createGain();
    sweep.type = 'sine';
    sweep.frequency.setValueAtTime(190, now);
    sweep.frequency.exponentialRampToValueAtTime(780, now + 0.34);
    sweep.frequency.exponentialRampToValueAtTime(320, now + 0.52);
    sweepGain.gain.setValueAtTime(0.01, now);
    sweepGain.gain.linearRampToValueAtTime(0.11, now + 0.14);
    sweepGain.gain.exponentialRampToValueAtTime(0.001, now + 0.56);
    sweep.connect(sweepGain);
    sweepGain.connect(ctx.destination);
    sweep.start(now);
    sweep.stop(now + 0.58);

    [523.25, 783.99, 1046.5].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      const t = now + 0.06 + i * 0.07;
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.055, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.38);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.4);
    });
  }

  public playQuestComplete() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const fanfare = [523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98];
    fanfare.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = idx >= 4 ? 'sine' : 'triangle';
      const t = now + idx * 0.075;
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.095, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.65);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.68);
    });
  }

  public playEnemyRally() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    [220, 277.18, 329.63].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      const t = now + i * 0.055;
      osc.frequency.setValueAtTime(freq, t);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.18, t + 0.34);
      gain.gain.setValueAtTime(0.045, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.38);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.4);
    });
  }

  public playPlayerDamaged() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(165, now);
    osc.frequency.exponentialRampToValueAtTime(52, now + 0.16);
    gain.gain.setValueAtTime(0.11, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.19);
  }

  public playShieldBlock(fullBlock: boolean) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const freqs = fullBlock ? [520, 780, 1180] : [340, 510];
    freqs.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = idx === 0 ? 'triangle' : 'sine';
      const t = now + idx * 0.014;
      osc.frequency.setValueAtTime(freq, t);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.72, t + 0.22);
      gain.gain.setValueAtTime(fullBlock ? 0.12 : 0.085, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.26);
    });
  }
}

export const gameAudio = new GameAudio();
