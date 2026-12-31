import { clamp } from '../core/math';

export interface AudioMotionState {
  speed: number;
  grounded: boolean;
  sprinting: boolean;
  wading: boolean;
}

export interface AudioSystem {
  unlock(): Promise<void>;
  setEnabled(enabled: boolean): void;
  isEnabled(): boolean;
  getContextState(): string;
  setGateAwake(level: number): void;
  setNightAmbience(factor: number): void;
  /** Phase 09-C: light wind bed for Frostveil cold-wind / salt-dust events. */
  setWeatherAmbience(kind: 'calm' | 'cold-wind' | 'salt-dust', proximity?: number): void;
  /** Phase 10-C: subtle biome ambience bias (wetland reeds/night, frostveil wind). */
  setBiomeAmbience(biome: 'xinglan' | 'wetland' | 'frostveil'): void;
  update(time: number, dt: number, motion: AudioMotionState): void;
  playUiClick(): void;
  playInteract(): void;
  playBeaconChime(order: number): void;
  playGateReject(remaining: number): void;
  playGateComplete(): void;
  /** Phase 14-C: low impact + rising interval for boss phase-two transition. */
  playBossPhase(): void;
  /** Phase 14-D: soft sustained dawn swell layered after the gate chord. */
  playEndingDawn(): void;
  playJump(): void;
  playLand(speed: number): void;
  playSwing(heavy?: boolean): void;
  playHit(critical?: boolean): void;
  playPlayerHurt(): void;
  playDodge(): void;
  playEnemyAlert(): void;
  playEnemyDeath(): void;
  playProjectile(): void;
  playCampCleared(): void;
  playGatherStart(): void;
  playGatherComplete(): void;
  playCraft(): void;
  playItemUse(healing?: boolean): void;
  playEquip(): void;
  playRest(): void;
  playDenied(): void;
  /** Phase 16: independent master / music / sfx bus gains (0..1); voice is handled by VoiceManager. */
  setBusVolume(volume: { master: number; music: number; sfx: number }): void;
  getBusVolume(): { master: number; music: number; sfx: number };
  /** Phase 16: layered heavy/counter hit accents. */
  playHitHeavy(): void;
  playDodgeCounter(): void;
  /** Phase 16: two-/three-layer death accents per enemy theme. */
  playEliteDeath(theme: 'moss' | 'mire' | 'frost' | 'star'): void;
  playBossDeath(theme: 'moss' | 'mire' | 'frost' | 'star'): void;
  playVictorySting(): void;
  dispose(): void;
}

const PENTATONIC = [
  293.66, 329.63, 369.99, 440.0, 493.88, 587.33, 659.25, 739.99, 880.0, 987.77, 1174.66,
];

export function createAudio(): AudioSystem {
  let context: AudioContext | null = null;
  let master: GainNode | null = null;
  let ambientBus: GainNode | null = null;
  let sfxBus: GainNode | null = null;
  let musicSend: GainNode | null = null;
  let delayNode: DelayNode | null = null;
  let noiseBuffer: AudioBuffer | null = null;
  let windFilter: BiquadFilterNode | null = null;
  let windGain: GainNode | null = null;
  let weatherProximity = 1;
  let biomeAmbience: 'xinglan' | 'wetland' | 'frostveil' = 'xinglan';
  let rustleGain: GainNode | null = null;
  let nightGain: GainNode | null = null;
  let padFilter: BiquadFilterNode | null = null;
  let padGain: GainNode | null = null;
  let shimmerGain: GainNode | null = null;
  let started = false;
  let enabled = true;
  let gateAwake = 0;
  let nightAmbience = 0;
  let weatherAmbience: 'calm' | 'cold-wind' | 'salt-dust' = 'calm';
  let stepTimer = 0.25;
  let wadeTimer = 0;
  // Phase 16: bus gains mirror the persisted volume settings (defaults match voice.ts).
  const busVolume = { master: 0.8, music: 0.65, sfx: 0.85 };

  function applyBusGains(): void {
    if (!context) return;
    const now = context.currentTime;
    if (master) master.gain.setTargetAtTime(enabled ? 0.55 * (busVolume.master / 0.8) : 0, now, 0.06);
    const musicScale = busVolume.music / 0.65;
    if (ambientBus) ambientBus.gain.setTargetAtTime(0.9 * musicScale, now, 0.08);
    if (musicSend) musicSend.gain.setTargetAtTime(musicScale, now, 0.08);
    if (sfxBus) sfxBus.gain.setTargetAtTime(busVolume.sfx / 0.85, now, 0.05);
  }

  function init(): void {
    if (context) return;
    const Ctor = window.AudioContext;
    if (!Ctor) return;
    try {
      context = new Ctor();
    } catch {
      context = null;
      return;
    }

    master = context.createGain();
    master.gain.value = enabled ? 0.55 : 0;
    master.connect(context.destination);

    ambientBus = context.createGain();
    ambientBus.gain.value = 0.9;
    ambientBus.connect(master);

    sfxBus = context.createGain();
    sfxBus.gain.value = 1;
    sfxBus.connect(master);

    musicSend = context.createGain();
    musicSend.gain.value = 1;

    delayNode = context.createDelay(1.2);
    delayNode.delayTime.value = 0.34;
    const feedback = context.createGain();
    feedback.gain.value = 0.36;
    const delayFilter = context.createBiquadFilter();
    delayFilter.type = 'lowpass';
    delayFilter.frequency.value = 2600;
    musicSend.connect(delayNode);
    delayNode.connect(delayFilter);
    delayFilter.connect(feedback);
    feedback.connect(delayNode);
    delayFilter.connect(master);

    const sampleRate = context.sampleRate;
    noiseBuffer = context.createBuffer(1, sampleRate * 2, sampleRate);
    const noiseData = noiseBuffer.getChannelData(0);
    for (let i = 0; i < noiseData.length; i += 1) {
      noiseData[i] = Math.random() * 2 - 1;
    }
    applyBusGains();
  }

  function startAmbient(): void {
    if (started || !context || !noiseBuffer || !ambientBus) return;
    started = true;
    const ctx = context;

    // Wind body: looping filtered noise with low frequency movement.
    const windSource = ctx.createBufferSource();
    windSource.buffer = noiseBuffer;
    windSource.loop = true;
    windFilter = ctx.createBiquadFilter();
    windFilter.type = 'bandpass';
    windFilter.frequency.value = 420;
    windFilter.Q.value = 0.65;
    windGain = ctx.createGain();
    windGain.gain.value = 0.055;
    windSource.connect(windFilter);
    windFilter.connect(windGain);
    windGain.connect(ambientBus);
    windSource.start();

    // Leaf / canopy rustle: brighter, quieter noise layer.
    const rustleSource = ctx.createBufferSource();
    rustleSource.buffer = noiseBuffer;
    rustleSource.loop = true;
    rustleSource.playbackRate.value = 1.27;
    const rustleFilter = ctx.createBiquadFilter();
    rustleFilter.type = 'highpass';
    rustleFilter.frequency.value = 1450;
    const rustleShape = ctx.createBiquadFilter();
    rustleShape.type = 'lowpass';
    rustleShape.frequency.value = 4800;
    rustleGain = ctx.createGain();
    rustleGain.gain.value = 0.013;
    rustleSource.connect(rustleFilter);
    rustleFilter.connect(rustleShape);
    rustleShape.connect(rustleGain);
    rustleGain.connect(ambientBus);
    rustleSource.start();

    // West-meets-East drone bed built from an open fifths stack.
    padFilter = ctx.createBiquadFilter();
    padFilter.type = 'lowpass';
    padFilter.frequency.value = 560;
    padFilter.Q.value = 0.8;
    padGain = ctx.createGain();
    padGain.gain.value = 0.055;
    padFilter.connect(padGain);
    padGain.connect(ambientBus);

    const droneNotes: [number, OscillatorType, number][] = [
      [73.42, 'sine', 0.55],
      [110.0, 'sine', 0.34],
      [146.83, 'triangle', 0.22],
      [220.0, 'sine', 0.18],
      [329.63, 'sine', 0.06],
    ];
    droneNotes.forEach(([frequency, type, level], index) => {
      const oscillator = ctx.createOscillator();
      oscillator.type = type;
      oscillator.frequency.value = frequency;
      oscillator.detune.value = index % 2 === 0 ? -4 : 4;
      const gain = ctx.createGain();
      gain.gain.value = level;
      oscillator.connect(gain);
      gain.connect(padFilter!);
      oscillator.start();
    });

    // High airy shimmer that blooms as the astral gate wakes.
    const shimmerOsc = ctx.createOscillator();
    shimmerOsc.type = 'triangle';
    shimmerOsc.frequency.value = 587.33;
    shimmerGain = ctx.createGain();
    shimmerGain.gain.value = 0.004;
    const shimmerFilter = ctx.createBiquadFilter();
    shimmerFilter.type = 'bandpass';
    shimmerFilter.frequency.value = 1200;
    shimmerFilter.Q.value = 1.4;
    shimmerOsc.connect(shimmerFilter);
    shimmerFilter.connect(shimmerGain);
    shimmerGain.connect(ambientBus);
    shimmerOsc.start();

    // Night air layer: soft high-band noise + slow breathing, faded in after dusk.
    const nightSource = ctx.createBufferSource();
    nightSource.buffer = noiseBuffer;
    nightSource.loop = true;
    nightSource.playbackRate.value = 0.72;
    const nightFilter = ctx.createBiquadFilter();
    nightFilter.type = 'highpass';
    nightFilter.frequency.value = 2800;
    const nightShape = ctx.createBiquadFilter();
    nightShape.type = 'lowpass';
    nightShape.frequency.value = 6200;
    nightGain = ctx.createGain();
    nightGain.gain.value = 0;
    nightSource.connect(nightFilter);
    nightFilter.connect(nightShape);
    nightShape.connect(nightGain);
    nightGain.connect(ambientBus);
    nightSource.start();
  }

  function playTone(
    frequency: number,
    startOffset: number,
    duration: number,
    type: OscillatorType,
    peak: number,
    destination: AudioNode | null,
    detune = 0,
    sendToDelay = false,
  ): void {
    if (!context || !sfxBus || !master) return;
    const ctx = context;
    const start = ctx.currentTime + startOffset;
    const oscillator = ctx.createOscillator();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, start);
    oscillator.detune.value = detune;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(Math.max(peak, 0.0002), start + Math.min(0.025, duration * 0.2));
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    oscillator.connect(gain);
    gain.connect(destination ?? sfxBus);
    if (sendToDelay && musicSend) gain.connect(musicSend);
    oscillator.start(start);
    oscillator.stop(start + duration + 0.05);
  }

  function playNoiseBurst(
    startOffset: number,
    duration: number,
    filterType: BiquadFilterType,
    frequency: number,
    q: number,
    peak: number,
  ): void {
    if (!context || !sfxBus || !noiseBuffer) return;
    const ctx = context;
    const start = ctx.currentTime + startOffset;
    const source = ctx.createBufferSource();
    source.buffer = noiseBuffer;
    source.playbackRate.value = 0.8 + Math.random() * 0.5;
    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(frequency, start);
    filter.Q.value = q;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(Math.max(peak, 0.0002), start + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(sfxBus);
    source.start(start, Math.random() * 1.2, duration + 0.05);
  }

  function playFootstep(): void {
    if (!context) return;
    const wading = wadeTimer > 0;
    const baseFreq = 150 + Math.random() * 90;
    playNoiseBurst(0, wading ? 0.18 : 0.1, 'bandpass', wading ? 900 + Math.random() * 500 : baseFreq, wading ? 0.7 : 1.0, wading ? 0.055 : 0.085);
    if (wading) {
      playNoiseBurst(0.01, 0.2, 'highpass', 1600, 0.5, 0.04);
    } else {
      playTone(62 + Math.random() * 16, 0, 0.09, 'sine', 0.05, sfxBus);
    }
  }

  const system: AudioSystem = {
    async unlock() {
      init();
      startAmbient();
      if (context && context.state === 'suspended') {
        try {
          await context.resume();
        } catch {
          // Browser may deny resume outside a user gesture; next interaction retries.
        }
      }
    },
    setEnabled(value) {
      enabled = value;
      applyBusGains();
    },
    setBusVolume(volume) {
      busVolume.master = clamp(volume.master, 0, 1);
      busVolume.music = clamp(volume.music, 0, 1);
      busVolume.sfx = clamp(volume.sfx, 0, 1);
      applyBusGains();
    },
    getBusVolume() {
      return { ...busVolume };
    },
    isEnabled() {
      return enabled;
    },
    getContextState() {
      return context ? context.state : 'uninitialized';
    },
    setGateAwake(level) {
      gateAwake = clamp(level, 0, 1);
    },
    setNightAmbience(factor) {
      nightAmbience = clamp(factor, 0, 1);
    },
    setWeatherAmbience(kind, proximity) {
      weatherAmbience = kind === 'cold-wind' || kind === 'salt-dust' ? kind : 'calm';
      weatherProximity = Math.max(0.35, Math.min(1.2, proximity ?? 1));
    },
    setBiomeAmbience(biome) {
      biomeAmbience = biome;
    },
    update(time, dt, motion) {
      if (!context || context.state !== 'running') return;
      const night = nightAmbience;
      const rawWeatherWind = weatherAmbience === 'cold-wind' ? 1 : weatherAmbience === 'salt-dust' ? 0.55 : 0;
      const weatherWind = rawWeatherWind * weatherProximity;
      const wetland = biomeAmbience === 'wetland' ? 1 : 0;
      const frostveil = biomeAmbience === 'frostveil' ? 1 : 0;
      if (windFilter && windGain) {
        windFilter.frequency.setTargetAtTime(400 + Math.sin(time * 0.13) * 150 + gateAwake * 180 - night * 90 + weatherWind * 170 + frostveil * 90, context.currentTime, 0.25);
        windGain.gain.setTargetAtTime(0.048 + Math.sin(time * 0.21) * 0.012 + gateAwake * 0.01 - night * 0.012 + weatherWind * 0.05 + frostveil * 0.016, context.currentTime, 0.3);
      }
      if (rustleGain) {
        rustleGain.gain.setTargetAtTime(0.011 + Math.sin(time * 0.37 + 1.2) * 0.004 - night * 0.005 + wetland * (0.012 + Math.sin(time * 0.51) * 0.004), context.currentTime, 0.2);
      }
      if (padFilter && padGain && shimmerGain) {
        padFilter.frequency.setTargetAtTime(520 + Math.sin(time * 0.07) * 170 + gateAwake * 520 - night * 140 + wetland * 70, context.currentTime, 0.5);
        padGain.gain.setTargetAtTime(0.052 + gateAwake * 0.022 + night * 0.016 + wetland * 0.008, context.currentTime, 0.5);
        shimmerGain.gain.setTargetAtTime(0.0035 + gateAwake * 0.02 + night * 0.006 + Math.sin(time * 0.6) * 0.0015 + wetland * (night > 0.35 ? 0.006 : 0.0015), context.currentTime, 0.4);
      }
      if (nightGain) {
        nightGain.gain.setTargetAtTime(night * (0.011 + Math.sin(time * 0.33) * 0.003), context.currentTime, 0.45);
      }

      wadeTimer = Math.max(0, wadeTimer - dt);
      if (motion.wading) wadeTimer = 0.2;

      if (motion.speed > 0.4 && motion.grounded) {
        stepTimer -= dt * (motion.sprinting ? 1.48 : 1);
        if (stepTimer <= 0) {
          playFootstep();
          stepTimer = motion.sprinting ? 0.29 : 0.43;
        }
      } else {
        stepTimer = Math.min(stepTimer, 0.2);
      }
    },
    playUiClick() {
      playTone(660, 0, 0.08, 'sine', 0.07, sfxBus);
      playTone(880, 0.045, 0.1, 'sine', 0.045, sfxBus);
    },
    playInteract() {
      playTone(440, 0, 0.2, 'triangle', 0.07, sfxBus, 0, true);
      playTone(659.25, 0.06, 0.26, 'sine', 0.055, sfxBus, 0, true);
    },
    playBeaconChime(order) {
      const patterns: number[][] = [
        [0, 2, 5, 7, 8],
        [1, 3, 6, 8, 10],
        [2, 4, 7, 9, 11],
      ];
      const pattern = patterns[clamp(order - 1, 0, patterns.length - 1)]!;
      pattern.forEach((noteIndex, i) => {
        const freq = PENTATONIC[Math.min(noteIndex, PENTATONIC.length - 1)]!;
        playTone(freq, i * 0.105, 1.35, 'sine', 0.11, master, 0, true);
        playTone(freq * 2, i * 0.105 + 0.015, 0.7, 'triangle', 0.035, master, 6, true);
      });
      playNoiseBurst(0.02, 0.75, 'bandpass', 1500, 0.8, 0.035);
      playTone(146.83, 0, 1.4, 'sine', 0.09, master, 0, true);
    },
    playGateReject(remaining) {
      playTone(174.61, 0, 0.18, 'triangle', 0.075, sfxBus);
      playTone(remaining <= 1 ? 164.81 : 155.56, 0.15, 0.26, 'triangle', 0.065, sfxBus);
      playNoiseBurst(0, 0.12, 'lowpass', 380, 0.6, 0.04);
    },
    playGateComplete() {
      const chord = [146.83, 220.0, 293.66, 369.99, 440.0, 587.33, 739.99];
      chord.forEach((freq, i) => {
        playTone(freq, 0, 3.9, 'sine', 0.085, master, i % 2 === 0 ? -5 : 5, true);
        playTone(freq * 2, 0.06, 2.4, 'triangle', 0.026, master, 4, true);
      });
      const arp = [2, 4, 5, 7, 8, 10];
      arp.forEach((noteIndex, i) => {
        playTone(PENTATONIC[noteIndex]!, 0.18 + i * 0.13, 1.8, 'sine', 0.085, master, 0, true);
      });
      playNoiseBurst(0, 1.4, 'bandpass', 1900, 0.6, 0.045);
    },
    playBossPhase() {
      playTone(61.74, 0, 0.55, 'sine', 0.16, master);
      playTone(92.5, 0.05, 0.4, 'triangle', 0.08, sfxBus);
      playNoiseBurst(0, 0.35, 'lowpass', 340, 0.8, 0.075);
      [392.0, 523.25, 659.25].forEach((freq, i) => {
        playTone(freq, 0.08 + i * 0.08, 0.85, 'triangle', 0.055, master, 0, true);
      });
    },
    playEndingDawn() {
      [110.0, 164.81, 220.0, 329.63].forEach((freq, i) => {
        playTone(freq, 0.45 + i * 0.12, 4.6, 'sine', 0.05, master, i % 2 === 0 ? -4 : 4, true);
      });
      [5, 7, 9, 10].forEach((noteIndex, i) => {
        playTone(PENTATONIC[noteIndex]!, 0.9 + i * 0.22, 2.6, 'sine', 0.04, master, 0, true);
      });
      playNoiseBurst(0.4, 2.2, 'highpass', 2200, 0.5, 0.018);
    },
    playJump() {
      playNoiseBurst(0, 0.16, 'bandpass', 520, 0.7, 0.045);
    },
    playLand(speed) {
      const weight = clamp(speed / 7.4, 0.3, 1);
      playTone(72, 0, 0.14, 'sine', 0.085 * weight, sfxBus);
      playNoiseBurst(0, 0.12, 'lowpass', 420, 0.7, 0.055 * weight);
    },
    playSwing(heavy = false) {
      playNoiseBurst(0, heavy ? 0.3 : 0.17, 'bandpass', heavy ? 380 : 760, 0.9, heavy ? 0.075 : 0.055);
      playNoiseBurst(0.02, heavy ? 0.2 : 0.12, 'highpass', heavy ? 900 : 1500, 0.6, 0.028);
      playTone(heavy ? 146 : 260, 0, heavy ? 0.22 : 0.12, 'triangle', heavy ? 0.05 : 0.03, sfxBus);
    },
    playHit(critical = false) {
      playTone(84, 0, 0.16, 'sine', 0.12, sfxBus);
      playNoiseBurst(0, 0.12, 'lowpass', critical ? 1400 : 720, 0.8, critical ? 0.085 : 0.06);
      if (critical) {
        playTone(1244.5, 0.01, 0.2, 'triangle', 0.055, sfxBus, 0, true);
        playTone(1661.2, 0.035, 0.26, 'sine', 0.045, sfxBus, 0, true);
      }
    },
    playPlayerHurt() {
      playTone(92, 0, 0.2, 'sine', 0.11, sfxBus);
      playTone(138.6, 0.02, 0.24, 'sawtooth', 0.035, sfxBus);
      playNoiseBurst(0, 0.16, 'bandpass', 520, 0.7, 0.06);
    },
    playDodge() {
      playNoiseBurst(0, 0.22, 'bandpass', 980, 0.65, 0.06);
      playTone(220, 0, 0.16, 'sine', 0.03, sfxBus);
    },
    playEnemyAlert() {
      playTone(392, 0, 0.12, 'triangle', 0.055, sfxBus);
      playTone(523.25, 0.11, 0.18, 'triangle', 0.06, sfxBus);
    },
    playEnemyDeath() {
      playTone(196, 0, 0.28, 'sawtooth', 0.045, sfxBus);
      playTone(146.83, 0.1, 0.42, 'triangle', 0.055, sfxBus, 0, true);
      playNoiseBurst(0, 0.3, 'lowpass', 480, 0.7, 0.055);
    },
    playHitHeavy() {
      // Sub thud + crack + low tail: distinguishes heavy hits from light swings.
      playTone(58.27, 0, 0.3, 'sine', 0.17, sfxBus);
      playTone(87.31, 0.015, 0.22, 'triangle', 0.09, sfxBus);
      playNoiseBurst(0, 0.18, 'bandpass', 520, 0.8, 0.095);
      playNoiseBurst(0.03, 0.12, 'highpass', 1800, 0.6, 0.035);
    },
    playDodgeCounter() {
      playTone(659.25, 0, 0.12, 'triangle', 0.07, sfxBus, 0, true);
      playTone(987.77, 0.035, 0.22, 'sine', 0.06, sfxBus, 0, true);
      playNoiseBurst(0, 0.1, 'highpass', 2200, 0.65, 0.05);
    },
    playEliteDeath(theme) {
      // Three layers: low impact, themed tonal fall, bright release.
      playTone(73.42, 0, 0.5, 'sine', 0.14, sfxBus);
      playNoiseBurst(0, 0.42, 'lowpass', theme === 'frost' ? 900 : 520, 0.75, 0.085);
      if (theme === 'frost') {
        [1318.5, 987.77, 659.25, 440.0].forEach((freq, i) => playTone(freq, 0.08 + i * 0.09, 0.5, 'triangle', 0.06, sfxBus, 3, true));
      } else if (theme === 'mire') {
        [146.83, 123.47, 98.0].forEach((freq, i) => playTone(freq, 0.05 + i * 0.13, 0.6, 'sine', 0.085, sfxBus, 0, true));
      } else if (theme === 'star') {
        [440.0, 587.33, 880.0, 1174.66].forEach((freq, i) => playTone(freq, 0.06 + i * 0.08, 0.55, 'sine', 0.065, sfxBus, 0, true));
      } else {
        [293.66, 392.0, 523.25].forEach((freq, i) => playTone(freq, 0.08 + i * 0.1, 0.5, 'triangle', 0.06, sfxBus, 2, true));
      }
    },
    playBossDeath(theme) {
      // Long layered defeat swell: sub drop → themed arpeggio → airy release.
      playTone(49.0, 0, 1.5, 'sine', 0.19, master);
      playTone(73.42, 0.08, 1.1, 'triangle', 0.1, master);
      playNoiseBurst(0, 1.2, 'lowpass', 620, 0.75, 0.075);
      const notes = theme === 'frost'
        ? [1318.5, 987.77, 739.99, 554.37, 440.0, 329.63]
        : theme === 'mire'
          ? [110.0, 130.81, 98.0, 82.41, 61.74]
          : theme === 'star'
            ? [440.0, 587.33, 739.99, 880.0, 1108.73, 1318.5]
            : [293.66, 369.99, 440.0, 587.33];
      notes.forEach((freq, i) => {
        playTone(freq, 0.25 + i * 0.14, 1.4, theme === 'frost' || theme === 'star' ? 'sine' : 'triangle', 0.07, master, i % 2 === 0 ? -4 : 4, true);
      });
      playNoiseBurst(0.5, 1.6, 'highpass', 2400, 0.5, 0.02);
    },
    playVictorySting() {
      [293.66, 369.99, 440.0, 587.33, 739.99].forEach((freq, i) => {
        playTone(freq, i * 0.11, 1.5, 'sine', 0.075, master, 0, true);
      });
      playTone(146.83, 0, 1.4, 'sine', 0.085, master);
    },
    playProjectile() {
      playTone(880, 0, 0.18, 'sine', 0.045, sfxBus, 0, true);
      playTone(1174.66, 0.04, 0.24, 'triangle', 0.03, sfxBus, 0, true);
    },
    playCampCleared() {
      const notes = [293.66, 369.99, 440.0, 587.33];
      notes.forEach((freq, i) => {
        playTone(freq, i * 0.13, 1.1, 'sine', 0.07, master, 0, true);
        playTone(freq * 2, i * 0.13 + 0.02, 0.7, 'triangle', 0.025, master, 0, true);
      });
    },
    playGatherStart() {
      playNoiseBurst(0, 0.16, 'bandpass', 1350, 0.65, 0.045);
      playNoiseBurst(0.07, 0.12, 'highpass', 2100, 0.5, 0.022);
    },
    playGatherComplete() {
      playTone(587.33, 0, 0.16, 'triangle', 0.065, sfxBus, 0, true);
      playTone(739.99, 0.07, 0.2, 'triangle', 0.06, sfxBus, 0, true);
      playTone(987.77, 0.15, 0.34, 'sine', 0.055, sfxBus, 0, true);
      playNoiseBurst(0.01, 0.18, 'bandpass', 1800, 0.7, 0.03);
    },
    playCraft() {
      playTone(168, 0, 0.12, 'triangle', 0.075, sfxBus);
      playNoiseBurst(0, 0.1, 'bandpass', 900, 0.8, 0.05);
      playTone(659.25, 0.11, 0.28, 'sine', 0.055, sfxBus, 0, true);
      playTone(880, 0.2, 0.4, 'sine', 0.05, sfxBus, 0, true);
    },
    playItemUse(healing = false) {
      if (healing) {
        playTone(440, 0, 0.32, 'sine', 0.06, sfxBus, 0, true);
        playTone(659.25, 0.08, 0.42, 'sine', 0.055, sfxBus, 0, true);
        playTone(880, 0.16, 0.46, 'triangle', 0.035, sfxBus, 0, true);
      } else {
        playTone(392, 0, 0.2, 'triangle', 0.06, sfxBus, 0, true);
        playTone(587.33, 0.06, 0.24, 'sine', 0.045, sfxBus, 0, true);
        playNoiseBurst(0, 0.14, 'bandpass', 1400, 0.6, 0.028);
      }
    },
    playEquip() {
      playTone(1180, 0, 0.1, 'triangle', 0.055, sfxBus, 0, true);
      playTone(1567.98, 0.055, 0.22, 'sine', 0.05, sfxBus, 0, true);
      playNoiseBurst(0, 0.08, 'highpass', 2400, 0.7, 0.03);
    },
    playRest() {
      const chord = [220.0, 293.66, 369.99, 440.0];
      chord.forEach((freq, i) => {
        playTone(freq, i * 0.12, 1.6, 'sine', 0.065, master, 0, true);
      });
      playNoiseBurst(0, 1.1, 'bandpass', 700, 0.5, 0.03);
    },
    playDenied() {
      playTone(155.56, 0, 0.12, 'triangle', 0.06, sfxBus);
      playTone(138.59, 0.1, 0.16, 'triangle', 0.05, sfxBus);
    },
    dispose() {
      if (context) {
        void context.close();
        context = null;
      }
    },
  };

  return system;
}