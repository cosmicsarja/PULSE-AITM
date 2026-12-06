type WebkitWindow = Window & {
  webkitAudioContext?: typeof AudioContext;
};

export interface StartupAudioController {
  tryAutoPlay: () => Promise<"playing" | "blocked" | "unsupported">;
  unlockAndPlay: () => Promise<boolean>;
  stop: () => void;
}

/**
 * Synthesizes a mild, warm ambient startup chord + soft glass chime using Web Audio API.
 * Gracefully handles browser autoplay locks without external media requests.
 */
export function createStartupAudio(): StartupAudioController {
  let ctx: AudioContext | null = null;
  let master: GainNode | null = null;
  let started = false;
  let closed = false;

  const ensureContext = (): AudioContext | null => {
    if (closed || typeof window === "undefined") return null;
    if (ctx) return ctx;
    const AudioCtor = window.AudioContext ?? (window as WebkitWindow).webkitAudioContext;
    if (!AudioCtor) return null;
    try {
      ctx = new AudioCtor();
      master = ctx.createGain();
      master.gain.setValueAtTime(0.0001, ctx.currentTime);
      master.connect(ctx.destination);
      return ctx;
    } catch {
      return null;
    }
  };

  const scheduleAmbientMotif = (audioCtx: AudioContext, masterGain: GainNode) => {
    if (started || closed) return;
    started = true;

    const now = audioCtx.currentTime;
    masterGain.gain.cancelScheduledValues(now);
    masterGain.gain.setValueAtTime(0.0001, now);
    masterGain.gain.linearRampToValueAtTime(0.9, now + 0.35);
    masterGain.gain.setValueAtTime(0.9, now + 1.9);
    masterGain.gain.exponentialRampToValueAtTime(0.0001, now + 3.1);

    // Warm low-pass filter so harmonics stay silky and mild
    const filter = audioCtx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(820, now);
    filter.Q.setValueAtTime(0.7, now);
    filter.connect(masterGain);

    // 1. Warm velvet ambient pad chord (C4 - G4 - D5)
    const padNotes = [261.63, 392.0, 587.33];
    for (const freq of padNotes) {
      const osc = audioCtx.createOscillator();
      const noteGain = audioCtx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, now);

      noteGain.gain.setValueAtTime(0.0001, now);
      noteGain.gain.linearRampToValueAtTime(0.038, now + 0.55);
      noteGain.gain.exponentialRampToValueAtTime(0.0001, now + 2.95);

      osc.connect(noteGain);
      noteGain.connect(filter);
      osc.start(now);
      osc.stop(now + 3.05);
    }

    // 2. Gentle crystalline chime notes synced to team reveal (E5 - G5 - B5 - D6)
    const chimes: readonly { freq: number; offset: number }[] = [
      { freq: 659.25, offset: 0.2 },
      { freq: 783.99, offset: 0.52 },
      { freq: 987.77, offset: 0.84 },
      { freq: 1174.66, offset: 1.16 },
    ];

    for (const chime of chimes) {
      const startAt = now + chime.offset;
      const osc = audioCtx.createOscillator();
      const bellGain = audioCtx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(chime.freq, startAt);

      bellGain.gain.setValueAtTime(0.0001, startAt);
      bellGain.gain.linearRampToValueAtTime(0.022, startAt + 0.04);
      bellGain.gain.exponentialRampToValueAtTime(0.0001, startAt + 1.15);

      osc.connect(bellGain);
      bellGain.connect(masterGain);
      osc.start(startAt);
      osc.stop(startAt + 1.2);
    }
  };

  return {
    tryAutoPlay: async () => {
      const audioCtx = ensureContext();
      if (!audioCtx || !master) return "unsupported";
      if (audioCtx.state === "suspended") {
        try {
          await audioCtx.resume();
        } catch {
          return "blocked";
        }
      }
      if (audioCtx.state === "running") {
        scheduleAmbientMotif(audioCtx, master);
        return "playing";
      }
      return "blocked";
    },
    unlockAndPlay: async () => {
      const audioCtx = ensureContext();
      if (!audioCtx || !master) return false;
      try {
        if (audioCtx.state !== "running") {
          await audioCtx.resume();
        }
        if (audioCtx.state === "running") {
          scheduleAmbientMotif(audioCtx, master);
          return true;
        }
      } catch {
        return false;
      }
      return false;
    },
    stop: () => {
      closed = true;
      if (ctx && master) {
        try {
          const now = ctx.currentTime;
          master.gain.cancelScheduledValues(now);
          master.gain.setValueAtTime(Math.max(0.0001, master.gain.value), now);
          master.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);
          const toClose = ctx;
          window.setTimeout(() => {
            void toClose.close().catch(() => {});
          }, 200);
        } catch {
          void ctx.close().catch(() => {});
        }
      }
      ctx = null;
      master = null;
    },
  };
}
