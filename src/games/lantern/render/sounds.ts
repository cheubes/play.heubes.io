import type { GameAudio } from '../../shell/types';
import type { Item } from '../logic/types';

const NOISE_DURATION = 1;
const PINK_DURATION = 2;
const LOOP_FADE = 0.08;
const FLAME_LEVEL = 0.03;
const WHISPER_LEVEL = 0.16;
const WHISPER_RATE = 5;
const WHISPER_DEPTH = 0.4;
const STEP_DURATION = 0.05;
const SHUTTER_DURATION = 0.05;
const BRAZIER_DURATION = 0.6;
const BRAZIER_RISE = 0.25;
const CRACKLES = 7;
const CRATE_DURATION = 0.2;
const CRATE_RATE = 34;
const CAPTURE_DURATION = 0.4;
const LOW_OIL_PITCHES = [196, 147];
const LOW_OIL_NOTE = 0.17;
const TINKLE_DURATION = 0.2;
const TINKLE_PITCHES: Record<Exclude<Item, 'shard'>, readonly number[]> = {
  oil: [1175, 1760],
  wick: [1175, 1760],
  key: [587, 880],
  'great-key': [392, 587],
};
const CHIME_PITCHES = [1319, 1760, 2637];
const CHIME_GAP = 0.07;
const CHIME_DURATION = 0.5;
const CREAK_DURATION = 0.26;
const CREAK_DURATION_HEAVY = 0.42;
const LATCH_DURATION = 0.03;
const VICTORY_PITCHES = [196, 293.66, 392, 493.88, 587.33];
const VICTORY_NOTE_GAP = 0.12;
const VICTORY_DURATION = 1.5;
const VICTORY_CRACKLES = 16;

export interface LanternSounds {
  step(): void;
  // The breath of the flame, on while the lantern is lit.
  flame(active: boolean): void;
  shutter(): void;
  brazier(): void;
  item(item: Item): void;
  door(heavy: boolean): void;
  crate(): void;
  // The murmur of the shadows in chase: 0 when none is, up to 1 when one is at the explorer's feet.
  whisper(closeness: number): void;
  capture(): void;
  lowOil(): void;
  victory(): void;
  // Ends the continuous sounds.
  stop(): void;
}

interface Loop {
  sources: AudioScheduledSourceNode[];
  level: GainNode;
}

export function createSounds(audio: GameAudio): LanternSounds {
  let noise: AudioBuffer | undefined;
  let pink: AudioBuffer | undefined;
  let flameLoop: Loop | undefined;
  let whisperLoop: Loop | undefined;

  function noiseBuffer(audioContext: AudioContext): AudioBuffer {
    if (noise?.sampleRate !== audioContext.sampleRate) {
      noise = audioContext.createBuffer(1, Math.ceil(audioContext.sampleRate * NOISE_DURATION), audioContext.sampleRate);
      const samples = noise.getChannelData(0);
      for (let index = 0; index < samples.length; index++) {
        samples[index] = Math.random() * 2 - 1;
      }
    }
    return noise;
  }

  // Pink noise, by Paul Kellet's economy filter: white noise through three leaky integrators.
  function pinkBuffer(audioContext: AudioContext): AudioBuffer {
    if (pink?.sampleRate !== audioContext.sampleRate) {
      pink = audioContext.createBuffer(1, Math.ceil(audioContext.sampleRate * PINK_DURATION), audioContext.sampleRate);
      const samples = pink.getChannelData(0);
      let low = 0;
      let middle = 0;
      let high = 0;
      for (let index = 0; index < samples.length; index++) {
        const white = Math.random() * 2 - 1;
        low = 0.99765 * low + white * 0.099046;
        middle = 0.963 * middle + white * 0.2965164;
        high = 0.57 * high + white * 1.0526913;
        samples[index] = (low + middle + high + white * 0.1848) * 0.2;
      }
    }
    return pink;
  }

  function envelope(
    audioContext: AudioContext,
    output: AudioNode,
    start: number,
    duration: number,
    peak: number,
    attack = 0.004,
  ): GainNode {
    const gain = audioContext.createGain();
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(peak, start + attack);
    gain.gain.exponentialRampToValueAtTime(0.001, start + duration);
    gain.connect(output);
    return gain;
  }

  function tone(
    audioContext: AudioContext,
    output: AudioNode,
    frequency: number,
    start: number,
    duration: number,
    peak: number,
    type: OscillatorType = 'sine',
  ): OscillatorNode {
    const oscillator = audioContext.createOscillator();
    oscillator.type = type;
    oscillator.frequency.value = frequency;
    oscillator.connect(envelope(audioContext, output, start, duration, peak));
    oscillator.start(start);
    oscillator.stop(start + duration);
    return oscillator;
  }

  function createFilter(audioContext: AudioContext, type: BiquadFilterType, frequency: number, q = 1): BiquadFilterNode {
    const filter = audioContext.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = frequency;
    filter.Q.value = q;
    return filter;
  }

  function filteredNoise(
    audioContext: AudioContext,
    filter: BiquadFilterNode,
    destination: AudioNode,
    start: number,
    duration: number,
  ): void {
    const source = audioContext.createBufferSource();
    source.buffer = noiseBuffer(audioContext);
    source.loop = true;
    source.connect(filter).connect(destination);
    source.start(start);
    source.stop(start + duration);
  }

  function crackles(audioContext: AudioContext, output: AudioNode, start: number, span: number, count: number, peak: number): void {
    for (let index = 0; index < count; index++) {
      const at = start + Math.random() * span;
      const filter = createFilter(audioContext, 'bandpass', 1800 + Math.random() * 2600, 3);
      filteredNoise(audioContext, filter, envelope(audioContext, output, at, 0.03, peak, 0.001), at, 0.03);
    }
  }

  function play(render: (audioContext: AudioContext, output: AudioNode, start: number) => void): void {
    const audioContext = audio.context();
    const output = audio.output();
    if (audioContext && output) {
      render(audioContext, output, audioContext.currentTime);
    }
  }

  function endLoop(loop: Loop | undefined): void {
    const audioContext = audio.context();
    if (!audioContext || !loop) {
      return;
    }
    const now = audioContext.currentTime;
    loop.level.gain.cancelScheduledValues(now);
    loop.level.gain.setValueAtTime(loop.level.gain.value, now);
    loop.level.gain.linearRampToValueAtTime(0, now + LOOP_FADE);
    for (const source of loop.sources) {
      source.stop(now + LOOP_FADE);
    }
  }

  function startFlame(audioContext: AudioContext, output: AudioNode): Loop {
    const start = audioContext.currentTime;
    const source = audioContext.createBufferSource();
    const level = audioContext.createGain();
    source.buffer = pinkBuffer(audioContext);
    source.loop = true;
    level.gain.setValueAtTime(0, start);
    level.gain.linearRampToValueAtTime(FLAME_LEVEL, start + LOOP_FADE);
    source
      .connect(createFilter(audioContext, 'lowpass', 900))
      .connect(level)
      .connect(output);
    source.start(start);
    return { sources: [source], level };
  }

  function startWhisper(audioContext: AudioContext, output: AudioNode): Loop {
    const start = audioContext.currentTime;
    const source = audioContext.createBufferSource();
    const tremolo = audioContext.createGain();
    const rate = audioContext.createOscillator();
    const depth = audioContext.createGain();
    const level = audioContext.createGain();
    source.buffer = noiseBuffer(audioContext);
    source.loop = true;
    tremolo.gain.value = 1 - WHISPER_DEPTH;
    rate.frequency.value = WHISPER_RATE;
    depth.gain.value = WHISPER_DEPTH;
    rate.connect(depth).connect(tremolo.gain);
    level.gain.value = 0;
    source
      .connect(createFilter(audioContext, 'lowpass', 240))
      .connect(tremolo)
      .connect(level)
      .connect(output);
    source.start(start);
    rate.start(start);
    return { sources: [source, rate], level };
  }

  return {
    step() {
      play((audioContext, output, start) => {
        filteredNoise(
          audioContext,
          createFilter(audioContext, 'bandpass', 900, 0.8),
          envelope(audioContext, output, start, STEP_DURATION, 0.05),
          start,
          STEP_DURATION,
        );
      });
    },
    flame(active) {
      const audioContext = audio.context();
      const output = audio.output();
      if (!audioContext || !output || active === (flameLoop !== undefined)) {
        return;
      }
      if (active) {
        flameLoop = startFlame(audioContext, output);
      } else {
        endLoop(flameLoop);
        flameLoop = undefined;
      }
    },
    shutter() {
      play((audioContext, output, start) => {
        tone(audioContext, output, 1850, start, SHUTTER_DURATION, 0.05, 'square');
        tone(audioContext, output, 2940, start + 0.012, SHUTTER_DURATION, 0.03, 'square');
      });
    },
    brazier() {
      play((audioContext, output, start) => {
        const filter = createFilter(audioContext, 'lowpass', 300);
        filter.frequency.setValueAtTime(300, start);
        filter.frequency.exponentialRampToValueAtTime(3200, start + BRAZIER_RISE);
        filteredNoise(
          audioContext,
          filter,
          envelope(audioContext, output, start, BRAZIER_DURATION, 0.2, BRAZIER_RISE),
          start,
          BRAZIER_DURATION,
        );
        crackles(audioContext, output, start + BRAZIER_RISE, BRAZIER_DURATION - BRAZIER_RISE, CRACKLES, 0.09);
      });
    },
    item(item) {
      play((audioContext, output, start) => {
        if (item === 'shard') {
          CHIME_PITCHES.forEach((pitch, index) => {
            tone(audioContext, output, pitch, start + index * CHIME_GAP, CHIME_DURATION, 0.07);
          });
          return;
        }
        for (const pitch of TINKLE_PITCHES[item]) {
          tone(audioContext, output, pitch, start, TINKLE_DURATION, 0.08);
        }
      });
    },
    door(heavy) {
      play((audioContext, output, start) => {
        const duration = heavy ? CREAK_DURATION_HEAVY : CREAK_DURATION;
        const low = heavy ? 62 : 110;
        const creak = audioContext.createOscillator();
        creak.type = 'sawtooth';
        creak.frequency.setValueAtTime(low * 1.5, start);
        creak.frequency.linearRampToValueAtTime(low, start + duration);
        creak
          .connect(createFilter(audioContext, 'lowpass', 700))
          .connect(envelope(audioContext, output, start, duration, heavy ? 0.13 : 0.08, 0.03));
        creak.start(start);
        creak.stop(start + duration);
        const latch = start + duration;
        filteredNoise(
          audioContext,
          createFilter(audioContext, 'bandpass', heavy ? 900 : 2400, 4),
          envelope(audioContext, output, latch, LATCH_DURATION, heavy ? 0.5 : 0.3, 0.001),
          latch,
          LATCH_DURATION,
        );
      });
    },
    crate() {
      play((audioContext, output, start) => {
        const scrape = audioContext.createGain();
        const rate = audioContext.createOscillator();
        const depth = audioContext.createGain();
        scrape.gain.value = 0.5;
        rate.type = 'square';
        rate.frequency.value = CRATE_RATE;
        depth.gain.value = 0.5;
        rate.connect(depth).connect(scrape.gain);
        rate.start(start);
        rate.stop(start + CRATE_DURATION);
        scrape.connect(envelope(audioContext, output, start, CRATE_DURATION, 0.3, 0.02));
        filteredNoise(audioContext, createFilter(audioContext, 'bandpass', 320, 1.2), scrape, start, CRATE_DURATION);
      });
    },
    whisper(closeness) {
      const audioContext = audio.context();
      const output = audio.output();
      if (!audioContext || !output) {
        return;
      }
      if (closeness <= 0) {
        endLoop(whisperLoop);
        whisperLoop = undefined;
        return;
      }
      whisperLoop ??= startWhisper(audioContext, output);
      whisperLoop.level.gain.setTargetAtTime(WHISPER_LEVEL * closeness, audioContext.currentTime, LOOP_FADE);
    },
    capture() {
      play((audioContext, output, start) => {
        const filter = createFilter(audioContext, 'lowpass', 1800);
        filter.frequency.setValueAtTime(1800, start);
        filter.frequency.exponentialRampToValueAtTime(120, start + CAPTURE_DURATION);
        filteredNoise(audioContext, filter, envelope(audioContext, output, start, CAPTURE_DURATION, 0.3, 0.02), start, CAPTURE_DURATION);
      });
    },
    lowOil() {
      play((audioContext, output, start) => {
        LOW_OIL_PITCHES.forEach((pitch, index) => {
          tone(audioContext, output, pitch, start + index * LOW_OIL_NOTE, LOW_OIL_NOTE, 0.14, 'triangle');
        });
      });
    },
    victory() {
      play((audioContext, output, start) => {
        VICTORY_PITCHES.forEach((pitch, index) => {
          const offset = index * VICTORY_NOTE_GAP;
          tone(audioContext, output, pitch, start + offset, VICTORY_DURATION - offset, 0.07);
        });
        crackles(audioContext, output, start, VICTORY_DURATION, VICTORY_CRACKLES, 0.07);
      });
    },
    stop() {
      endLoop(flameLoop);
      endLoop(whisperLoop);
      flameLoop = undefined;
      whisperLoop = undefined;
    },
  };
}
