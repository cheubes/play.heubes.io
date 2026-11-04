import type { GameAudio } from '../../shell/types';

const NOISE_DURATION = 1;
const AIM_FADE = 0.08;
const AIM_LEVEL = 0.05;
const DASH_DURATION = 0.12;
// Plucked strings climb a major pentatonic scale, from A3, one degree per string cut in the same dash.
const PLUCK_ROOT = 220;
const PENTATONIC = [0, 2, 4, 7, 9];
const PLUCK_DURATION = 0.6;
// Partials of a struck metal plate: inharmonic ratios to the pitch, and share of the peak.
const SHIELD_PITCH = 520;
const SHIELD_PARTIALS: readonly [number, number][] = [
  [1, 1],
  [2.32, 0.6],
  [4.25, 0.35],
  [6.63, 0.2],
];
const SHIELD_DURATION = 0.3;
const CREAK_DURATION = 0.15;
const HIT_DURATION = 0.25;
const KNOCK_DURATION = 0.06;
const KNOCK_GAP = 0.25;
const KNOCKS = 3;
const VICTORY_PITCHES = [523.25, 659.26, 783.99];
const VICTORY_NOTE_GAP = 0.06;
const CHORD_DURATION = 0.9;
const DEFEAT_PITCHES = [110, 130.81, 164.81];

export interface SlashSounds {
  // The breath of the slow motion, on while it lasts.
  aim(active: boolean): void;
  dash(): void;
  // cut: strings already cut in the same dash.
  cut(cut: number): void;
  shield(): void;
  windup(): void;
  hit(): void;
  wave(): void;
  victory(): void;
  defeat(): void;
}

function pluckPitch(cut: number): number {
  const semitones = 12 * Math.floor(cut / PENTATONIC.length) + PENTATONIC[cut % PENTATONIC.length]!;
  return PLUCK_ROOT * 2 ** (semitones / 12);
}

// Karplus-Strong: a burst of noise loops through a delay line one period long, averaged at each pass.
function pluckBuffer(audioContext: AudioContext, pitch: number): AudioBuffer {
  const { sampleRate } = audioContext;
  const buffer = audioContext.createBuffer(1, Math.ceil(sampleRate * PLUCK_DURATION), sampleRate);
  const samples = buffer.getChannelData(0);
  const period = Math.max(2, Math.round(sampleRate / pitch));
  for (let index = 0; index < samples.length; index++) {
    samples[index] =
      index < period ? Math.random() * 2 - 1 : 0.996 * 0.5 * (samples[index - period]! + samples[index - period + 1]!);
  }
  return buffer;
}

export function createSounds(audio: GameAudio): SlashSounds {
  let noise: AudioBuffer | undefined;
  const plucks = new Map<number, AudioBuffer>();
  let breath: { source: AudioBufferSourceNode; gain: GainNode } | undefined;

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

  function envelope(audioContext: AudioContext, output: AudioNode, start: number, duration: number, peak: number, attack = 0.004): GainNode {
    const gain = audioContext.createGain();
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(peak, start + attack);
    gain.gain.exponentialRampToValueAtTime(0.001, start + duration);
    gain.connect(output);
    return gain;
  }

  function tone(audioContext: AudioContext, output: AudioNode, frequency: number, start: number, duration: number, peak: number, type: OscillatorType = 'sine'): OscillatorNode {
    const oscillator = audioContext.createOscillator();
    oscillator.type = type;
    oscillator.frequency.value = frequency;
    oscillator.connect(envelope(audioContext, output, start, duration, peak));
    oscillator.start(start);
    oscillator.stop(start + duration);
    return oscillator;
  }

  function filteredNoise(audioContext: AudioContext, filter: BiquadFilterNode, destination: AudioNode, start: number, duration: number): void {
    const source = audioContext.createBufferSource();
    source.buffer = noiseBuffer(audioContext);
    source.connect(filter).connect(destination);
    source.start(start);
    source.stop(start + duration);
  }

  function play(render: (audioContext: AudioContext, output: AudioNode, start: number) => void): void {
    const audioContext = audio.context();
    const output = audio.output();
    if (audioContext && output) {
      render(audioContext, output, audioContext.currentTime);
    }
  }

  function stopBreath(audioContext: AudioContext): void {
    if (!breath) {
      return;
    }
    const now = audioContext.currentTime;
    breath.gain.gain.cancelScheduledValues(now);
    breath.gain.gain.setValueAtTime(breath.gain.gain.value, now);
    breath.gain.gain.linearRampToValueAtTime(0, now + AIM_FADE);
    breath.source.stop(now + AIM_FADE);
    breath = undefined;
  }

  return {
    aim(active) {
      const audioContext = audio.context();
      const output = audio.output();
      if (!audioContext || !output || active === (breath !== undefined)) {
        return;
      }
      if (!active) {
        stopBreath(audioContext);
        return;
      }
      const start = audioContext.currentTime;
      const source = audioContext.createBufferSource();
      const filter = audioContext.createBiquadFilter();
      const gain = audioContext.createGain();
      source.buffer = noiseBuffer(audioContext);
      source.loop = true;
      filter.type = 'lowpass';
      filter.frequency.value = 300;
      gain.gain.setValueAtTime(0, start);
      gain.gain.linearRampToValueAtTime(AIM_LEVEL, start + AIM_FADE);
      source.connect(filter).connect(gain).connect(output);
      source.start(start);
      breath = { source, gain };
    },
    dash() {
      play((audioContext, output, start) => {
        const filter = audioContext.createBiquadFilter();
        filter.type = 'highpass';
        filter.frequency.setValueAtTime(6000, start);
        filter.frequency.exponentialRampToValueAtTime(1500, start + DASH_DURATION);
        filteredNoise(audioContext, filter, envelope(audioContext, output, start, DASH_DURATION, 0.12), start, DASH_DURATION);
      });
    },
    cut(cut) {
      play((audioContext, output, start) => {
        const pitch = pluckPitch(cut);
        let buffer = plucks.get(pitch);
        if (buffer?.sampleRate !== audioContext.sampleRate) {
          buffer = pluckBuffer(audioContext, pitch);
          plucks.set(pitch, buffer);
        }
        const source = audioContext.createBufferSource();
        const gain = audioContext.createGain();
        source.buffer = buffer;
        gain.gain.value = 0.3;
        source.connect(gain).connect(output);
        source.start(start);
      });
    },
    shield() {
      play((audioContext, output, start) => {
        for (const [ratio, share] of SHIELD_PARTIALS) {
          tone(audioContext, output, SHIELD_PITCH * ratio, start, SHIELD_DURATION, 0.08 * share);
        }
      });
    },
    windup() {
      play((audioContext, output, start) => {
        const oscillator = tone(audioContext, output, 150, start, CREAK_DURATION, 0.025, 'sawtooth');
        oscillator.frequency.setValueAtTime(150, start);
        oscillator.frequency.linearRampToValueAtTime(110, start + CREAK_DURATION);
      });
    },
    hit() {
      play((audioContext, output, start) => {
        const oscillator = tone(audioContext, output, 110, start, HIT_DURATION, 0.2, 'triangle');
        oscillator.frequency.setValueAtTime(110, start);
        oscillator.frequency.exponentialRampToValueAtTime(70, start + HIT_DURATION);
      });
    },
    wave() {
      play((audioContext, output, start) => {
        for (let knock = 0; knock < KNOCKS; knock++) {
          const at = start + knock * KNOCK_GAP;
          const filter = audioContext.createBiquadFilter();
          filter.type = 'bandpass';
          filter.frequency.value = 220;
          filter.Q.value = 4;
          filteredNoise(audioContext, filter, envelope(audioContext, output, at, KNOCK_DURATION, 0.6, 0.002), at, KNOCK_DURATION);
        }
      });
    },
    victory() {
      play((audioContext, output, start) => {
        VICTORY_PITCHES.forEach((pitch, index) => {
          const offset = index * VICTORY_NOTE_GAP;
          tone(audioContext, output, pitch, start + offset, CHORD_DURATION - offset, 0.09);
        });
      });
    },
    defeat() {
      play((audioContext, output, start) => {
        for (const pitch of DEFEAT_PITCHES) {
          tone(audioContext, output, pitch, start, CHORD_DURATION, 0.1, 'triangle');
        }
      });
    },
  };
}
