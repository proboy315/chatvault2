import React, { useState, useEffect, useRef } from "react";
import { Play, Pause, Music, Volume2, Sparkles, SkipForward, Coffee, Heart, Radio } from "lucide-react";
import TiltCard from "./TiltCard";

interface SoundPreset {
  name: string;
  description: string;
  emoji: string;
  color: string;
  subColor: string;
}

const PRESETS: SoundPreset[] = [
  {
    name: "Deep Heartbeat Pad",
    description: "Deep soothing heartbeat coupled with a warm, romantic, ambient synthesizer breeze.",
    emoji: "💖",
    color: "from-rose-500 to-pink-600",
    subColor: "rgba(244, 63, 94, 0.2)",
  },
  {
    name: "Romantic Rain Chimes",
    description: "Gentle procedural rain falls softly over randomly generated high-resonance glass wind-chimes.",
    emoji: "🌧️",
    color: "from-sky-400 to-blue-500",
    subColor: "rgba(56, 189, 248, 0.2)",
  },
  {
    name: "Cozy Coffee Piano",
    description: "Retro acoustic warmth (vinyl dust) blended with sweet pentatonic major-7th chime progressions.",
    emoji: "☕",
    color: "from-amber-500 to-amber-700",
    subColor: "rgba(245, 158, 11, 0.2)",
  },
  {
    name: "Cosmic Starry Pulse",
    description: "Slow-pulsing galactic frequency-modulated waves representing our endless infinite bond.",
    emoji: "✨",
    color: "from-purple-500 to-indigo-600",
    subColor: "rgba(168, 85, 247, 0.2)",
  },
];

export default function LoveMusicPlayer() {
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentPreset, setCurrentPreset] = useState(0);
  const [tempo, setTempo] = useState(70); // BPM
  const [volume, setVolume] = useState(0.35);

  const audioCtxRef = useRef<AudioContext | null>(null);
  const masterGainRef = useRef<GainNode | null>(null);
  const schedulerTimerRef = useRef<number | null>(null);
  const isPlayingRef = useRef(false);

  // Keep ref updated to avoid closure issues in callbacks
  isPlayingRef.current = isPlaying;

  const currentPresetRef = useRef(0);
  currentPresetRef.current = currentPreset;

  const volumeRef = useRef(0.35);
  volumeRef.current = volume;

  const tempoRef = useRef(70);
  tempoRef.current = tempo;

  // Initialize Audio Context on demand
  const initAudio = () => {
    if (!audioCtxRef.current) {
      const AudioCtxClass = window.AudioContext || (window as any).webkitAudioContext;
      const ctx = new AudioCtxClass();
      const masterGain = ctx.createGain();
      masterGain.gain.setValueAtTime(volume, ctx.currentTime);
      masterGain.connect(ctx.destination);

      audioCtxRef.current = ctx;
      masterGainRef.current = masterGain;
    }

    if (audioCtxRef.current.state === "suspended") {
      audioCtxRef.current.resume();
    }
  };

  // Adjust volume dynamically
  useEffect(() => {
    if (masterGainRef.current && audioCtxRef.current) {
      masterGainRef.current.gain.linearRampToValueAtTime(
        volume,
        audioCtxRef.current.currentTime + 0.1
      );
    }
  }, [volume]);

  // Scheduler loops for procedural generation
  useEffect(() => {
    let nextNoteTime = 0;
    const scheduleAheadTime = 0.25; // How far ahead to schedule audio (seconds)
    const lookahead = 40; // How frequently to call scheduler (ms)

    const playHeartbeat = (time: number, ctx: AudioContext, destination: AudioNode) => {
      // Create heartbeat bass pulse
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(55, time); // A1 bass
      osc.frequency.exponentialRampToValueAtTime(10, time + 0.3);

      gain.gain.setValueAtTime(0, time);
      gain.gain.linearRampToValueAtTime(0.8, time + 0.05);
      gain.gain.exponentialRampToValueAtTime(0.001, time + 0.45);

      osc.connect(gain);
      gain.connect(destination);

      osc.start(time);
      osc.stop(time + 0.5);

      // Heart double beat
      const secondBeatTime = time + 0.22;
      const osc2 = ctx.createOscillator();
      const gain2 = ctx.createGain();
      osc2.type = "sine";
      osc2.frequency.setValueAtTime(52, secondBeatTime);
      osc2.frequency.exponentialRampToValueAtTime(10, secondBeatTime + 0.25);

      gain2.gain.setValueAtTime(0, secondBeatTime);
      gain2.gain.linearRampToValueAtTime(0.6, secondBeatTime + 0.04);
      gain2.gain.exponentialRampToValueAtTime(0.001, secondBeatTime + 0.4);

      osc2.connect(gain2);
      gain2.connect(destination);

      osc2.start(secondBeatTime);
      osc2.stop(secondBeatTime + 0.45);

      // Cozy soft drone pad in the background
      if (Math.random() > 0.6) {
        const chord = [220, 261.63, 329.63, 392.0]; // Am7 chord
        const note = chord[Math.floor(Math.random() * chord.length)];
        const padOsc = ctx.createOscillator();
        const padFilter = ctx.createBiquadFilter();
        const padGain = ctx.createGain();

        padOsc.type = "triangle";
        padOsc.frequency.setValueAtTime(note, time);

        padFilter.type = "lowpass";
        padFilter.frequency.setValueAtTime(400, time);
        padFilter.Q.setValueAtTime(4, time);

        padGain.gain.setValueAtTime(0, time);
        padGain.gain.linearRampToValueAtTime(0.2, time + 0.8);
        padGain.gain.exponentialRampToValueAtTime(0.001, time + 3.5);

        padOsc.connect(padFilter);
        padFilter.connect(padGain);
        padGain.connect(destination);

        padOsc.start(time);
        padOsc.stop(time + 4.0);
      }
    };

    const playRainChimes = (time: number, ctx: AudioContext, destination: AudioNode) => {
      // 1. Procedural Soft Rain (filtered pinkish noise)
      const bufferSize = ctx.sampleRate * 2;
      const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const output = noiseBuffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        output[i] = Math.random() * 2 - 1;
      }

      const noiseNode = ctx.createBufferSource();
      noiseNode.buffer = noiseBuffer;
      noiseNode.loop = true;

      const rainFilter = ctx.createBiquadFilter();
      rainFilter.type = "bandpass";
      rainFilter.frequency.setValueAtTime(800, time);
      rainFilter.Q.setValueAtTime(1.2, time);

      const rainGain = ctx.createGain();
      rainGain.gain.setValueAtTime(0, time);
      rainGain.gain.linearRampToValueAtTime(0.12, time + 0.2);
      rainGain.gain.exponentialRampToValueAtTime(0.001, time + 2.0);

      noiseNode.connect(rainFilter);
      rainFilter.connect(rainGain);
      rainGain.connect(destination);

      noiseNode.start(time);
      noiseNode.stop(time + 2.1);

      // 2. Crystalline wind chimes (random sweet pentatonic high notes)
      if (Math.random() > 0.2) {
        const pentatonicChimes = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5]; // C5 to C6 pentatonic
        const freq = pentatonicChimes[Math.floor(Math.random() * pentatonicChimes.length)];

        const osc = ctx.createOscillator();
        const chimeGain = ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(freq, time);

        chimeGain.gain.setValueAtTime(0, time);
        chimeGain.gain.linearRampToValueAtTime(0.28, time + 0.05);
        chimeGain.gain.exponentialRampToValueAtTime(0.001, time + 2.8);

        osc.connect(chimeGain);
        chimeGain.connect(destination);

        osc.start(time);
        osc.stop(time + 3.0);
      }
    };

    const playCoffeePiano = (time: number, ctx: AudioContext, destination: AudioNode) => {
      // Vinyl crackle static sound
      const bufferSize = ctx.sampleRate * 0.5;
      const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const output = noiseBuffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        // Random clicks and dust crackle
        output[i] = Math.random() > 0.992 ? (Math.random() * 0.4 - 0.2) : 0;
      }
      const crackleNode = ctx.createBufferSource();
      crackleNode.buffer = noiseBuffer;
      crackleNode.loop = true;

      const crackleGain = ctx.createGain();
      crackleGain.gain.setValueAtTime(0.08, time);

      crackleNode.connect(crackleGain);
      crackleGain.connect(destination);
      crackleNode.start(time);
      crackleNode.stop(time + 1.5);

      // Soft jazz piano chord note
      const pianoFreqs = [261.63, 311.13, 392.0, 466.16]; // Cm7 notes (C, Eb, G, Bb)
      const f = pianoFreqs[Math.floor(Math.random() * pianoFreqs.length)];

      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const pianoGain = ctx.createGain();

      osc1.type = "sine";
      osc1.frequency.setValueAtTime(f, time);

      osc2.type = "triangle";
      osc2.frequency.setValueAtTime(f * 2, time); // Octave overtone

      pianoGain.gain.setValueAtTime(0, time);
      pianoGain.gain.linearRampToValueAtTime(0.18, time + 0.08);
      pianoGain.gain.exponentialRampToValueAtTime(0.001, time + 2.2);

      osc1.connect(pianoGain);
      osc2.connect(pianoGain);
      pianoGain.connect(destination);

      osc1.start(time);
      osc2.start(time);
      osc1.stop(time + 2.5);
      osc2.stop(time + 2.5);
    };

    const playCosmicStarry = (time: number, ctx: AudioContext, destination: AudioNode) => {
      // Space frequency modulation (FM) wave pulse
      const carrier = ctx.createOscillator();
      const modulator = ctx.createOscillator();
      const modGain = ctx.createGain();
      const filter = ctx.createBiquadFilter();
      const master = ctx.createGain();

      const freqs = [293.66, 349.23, 440.0, 523.25]; // Dm7 (D, F, A, C)
      const f = freqs[Math.floor(Math.random() * freqs.length)];

      carrier.type = "sine";
      carrier.frequency.setValueAtTime(f, time);

      modulator.type = "sine";
      modulator.frequency.setValueAtTime(f * 0.5, time); // Half frequency modulation
      modGain.gain.setValueAtTime(250, time); // Depth of FM

      filter.type = "lowpass";
      filter.frequency.setValueAtTime(650, time);

      master.gain.setValueAtTime(0, time);
      master.gain.linearRampToValueAtTime(0.2, time + 0.5);
      master.gain.exponentialRampToValueAtTime(0.001, time + 4.0);

      modulator.connect(modGain);
      modGain.connect(carrier.frequency);
      carrier.connect(filter);
      filter.connect(master);
      master.connect(destination);

      modulator.start(time);
      carrier.start(time);
      modulator.stop(time + 4.5);
      carrier.stop(time + 4.5);
    };

    const scheduler = () => {
      const ctx = audioCtxRef.current;
      const gain = masterGainRef.current;
      if (!ctx || !gain || !isPlayingRef.current) return;

      while (nextNoteTime < ctx.currentTime + scheduleAheadTime) {
        const currentPresetIdx = currentPresetRef.current;

        // Route call based on active sound preset
        if (currentPresetIdx === 0) {
          playHeartbeat(nextNoteTime, ctx, gain);
        } else if (currentPresetIdx === 1) {
          playRainChimes(nextNoteTime, ctx, gain);
        } else if (currentPresetIdx === 2) {
          playCoffeePiano(nextNoteTime, ctx, gain);
        } else if (currentPresetIdx === 3) {
          playCosmicStarry(nextNoteTime, ctx, gain);
        }

        // Calculate next beat time
        const secondsPerBeat = 60.0 / tempoRef.current;
        nextNoteTime += secondsPerBeat * (currentPresetIdx === 0 ? 1 : 2); // change pacing based on track
      }

      schedulerTimerRef.current = window.setTimeout(scheduler, lookahead);
    };

    if (isPlaying) {
      initAudio();
      nextNoteTime = audioCtxRef.current!.currentTime + 0.05;
      scheduler();
    } else {
      if (schedulerTimerRef.current) {
        clearTimeout(schedulerTimerRef.current);
      }
    }

    return () => {
      if (schedulerTimerRef.current) {
        clearTimeout(schedulerTimerRef.current);
      }
    };
  }, [isPlaying, currentPreset]);

  const handlePlayToggle = () => {
    initAudio();
    setIsPlaying(!isPlaying);
  };

  const handleNextPreset = () => {
    setCurrentPreset((prev) => (prev + 1) % PRESETS.length);
  };

  const active = PRESETS[currentPreset];

  return (
    <div className="w-full select-none px-4 py-2 relative z-30">
      <TiltCard
        maxTilt={8}
        scale={1.025}
        className="relative overflow-hidden rounded-[24px] border border-[var(--border-color)] p-4 bg-[var(--panel-bg)]/85 backdrop-blur-2xl shadow-lg transition-all"
      >
        {/* Background glowing particles or soft glow representing the sound */}
        <div
          className={`absolute -right-6 -top-6 w-24 h-24 rounded-full blur-2xl opacity-40 transition-all duration-700 bg-gradient-to-tr ${active.color}`}
        />

        <div className="flex items-center gap-4">
          {/* Left Area: Dynamic 3D Spinning Record CD player */}
          <div className="relative group shrink-0">
            <div
              className={`w-14 h-14 rounded-full bg-slate-900 border-2 border-slate-700 shadow-md relative flex items-center justify-center transition-transform duration-500 overflow-hidden ${
                isPlaying ? "animate-spin" : "group-hover:rotate-12"
              }`}
              style={{ animationDuration: "3.5s" }}
            >
              {/* Grooves on record */}
              <div className="absolute inset-1 rounded-full border border-slate-800/60 opacity-60" />
              <div className="absolute inset-2.5 rounded-full border border-slate-800/40 opacity-50" />
              <div className="absolute inset-4 rounded-full border border-slate-800/30 opacity-40" />

              {/* Album art cover (heart or sparkles) */}
              <div className={`w-6 h-6 rounded-full bg-gradient-to-tr ${active.color} flex items-center justify-center relative shadow-inner`}>
                <span className="text-xs">{active.emoji}</span>
              </div>
              <div className="w-1 h-1 rounded-full bg-white absolute" />
            </div>

            {/* Glowing active state indicator */}
            {isPlaying && (
              <span className="absolute -bottom-1 -right-1 flex h-3 w-3">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-rose-400 opacity-75" />
                <span className="relative inline-flex rounded-full h-3 w-3 bg-rose-500" />
              </span>
            )}
          </div>

          {/* Center Area: Track Details */}
          <div className="flex-1 min-w-0 text-left">
            <div className="flex items-center gap-1.5">
              <Radio className="w-3.5 h-3.5 text-rose-500 animate-pulse" />
              <span className="text-[10px] font-bold text-rose-500 tracking-wider uppercase">
                Interactive Synth
              </span>
            </div>
            <h4 className="text-xs font-black text-[var(--text-main)] truncate mt-0.5">
              {active.name}
            </h4>
            <p className="text-[9px] text-[var(--text-muted)] leading-tight line-clamp-2 mt-0.5 font-medium">
              {active.description}
            </p>
          </div>

          {/* Right Area: Player Action Controls */}
          <div className="flex flex-col gap-2 shrink-0">
            <div className="flex items-center gap-1.5">
              <button
                onClick={handlePlayToggle}
                className={`w-8 h-8 rounded-full flex items-center justify-center cursor-pointer transition-all ${
                  isPlaying
                    ? "bg-rose-500 text-white shadow-md shadow-rose-500/20 scale-105"
                    : "bg-[var(--panel-bg)] hover:bg-[var(--border-color)] border border-[var(--border-color)] text-[var(--text-main)] neumorph-btn"
                }`}
                title={isPlaying ? "Pause Ambient" : "Play Procedural Ambient Music"}
              >
                {isPlaying ? (
                  <Pause className="w-3.5 h-3.5 fill-current text-white" />
                ) : (
                  <Play className="w-3.5 h-3.5 fill-current text-[var(--accent-color)] ml-0.5" />
                )}
              </button>

              <button
                onClick={handleNextPreset}
                className="w-8 h-8 rounded-full bg-[var(--panel-bg)] hover:bg-[var(--border-color)] border border-[var(--border-color)] text-[var(--text-main)] flex items-center justify-center cursor-pointer neumorph-btn"
                title="Next Sound Preset"
              >
                <SkipForward className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>

        {/* Sliders: Volume & Tempo controls for extreme interactivity */}
        <div className="flex items-center gap-4 mt-3 pt-2.5 border-t border-[var(--border-color)]/50 text-[9px] font-bold text-[var(--text-muted)]">
          <div className="flex items-center gap-1.5 flex-1 min-w-0">
            <Volume2 className="w-3 h-3 text-[var(--text-muted)]" />
            <input
              type="range"
              min="0"
              max="1"
              step="0.05"
              value={volume}
              onChange={(e) => setVolume(parseFloat(e.target.value))}
              className="w-full accent-rose-500 cursor-pointer h-1 rounded-lg bg-zinc-200 dark:bg-zinc-700 outline-none"
              title="Volume"
            />
          </div>

          <div className="flex items-center gap-1.5 flex-1 min-w-0">
            <Sparkles className="w-3 h-3 text-[var(--text-muted)]" />
            <span className="shrink-0 font-mono text-[8px] bg-[var(--border-color)] px-1 py-0.5 rounded">
              {tempo} BPM
            </span>
            <input
              type="range"
              min="40"
              max="160"
              step="5"
              value={tempo}
              onChange={(e) => setTempo(parseInt(e.target.value))}
              className="w-full accent-rose-500 cursor-pointer h-1 rounded-lg bg-zinc-200 dark:bg-zinc-700 outline-none"
              title="Tempo (BPM)"
            />
          </div>
        </div>
      </TiltCard>
    </div>
  );
}
