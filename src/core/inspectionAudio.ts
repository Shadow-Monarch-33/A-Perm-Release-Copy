// Audio is optional; visual warnings remain authoritative.
export const DEFAULT_WARNING_VOLUME = 80;
const MAX_PEAK_GAIN = 0.42;

export function clampWarningVolume(volume: number): number {
  if (!Number.isFinite(volume)) return DEFAULT_WARNING_VOLUME;
  return Math.min(100, Math.max(0, Math.round(volume)));
}

export function volumeToPeakGain(volume: number): number {
  const clamped = clampWarningVolume(volume);
  if (clamped <= 0) return 0;
  return Number(((clamped / 100) * MAX_PEAK_GAIN).toFixed(4));
}

type ActiveTone = {
  osc: OscillatorNode;
  gain: GainNode;
};

export function createInspectionAudio() {
  let context: AudioContext | undefined;
  let available = true;
  let activeTones: ActiveTone[] = [];

  function stopActive() {
    if (!context || activeTones.length === 0) return;
    const now = context.currentTime;
    for (const { osc, gain } of activeTones) {
      try {
        gain.gain.cancelScheduledValues(now);
        gain.gain.setValueAtTime(Math.max(0.0001, gain.gain.value), now);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.015);
        osc.stop(now + 0.02);
      } catch {
        // ignore already-stopped nodes
      }
    }
    activeTones = [];
  }

  function scheduleChime(
    ctx: AudioContext,
    startTime: number,
    freq: number,
    durationSec: number,
    peakGain: number,
  ) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(freq, startTime);

    const attackEnd = startTime + 0.012;
    const releaseEnd = startTime + durationSec;
    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(peakGain, attackEnd);
    gain.gain.exponentialRampToValueAtTime(0.0005, releaseEnd);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(startTime);
    osc.stop(releaseEnd + 0.01);

    const entry: ActiveTone = { osc, gain };
    activeTones.push(entry);
    osc.onended = () => {
      activeTones = activeTones.filter((t) => t !== entry);
      try {
        osc.disconnect();
        gain.disconnect();
      } catch {
        // ignore
      }
    };
  }

  function playStage(ctx: AudioContext, stage: number, volume: number): boolean {
    const peakGain = volumeToPeakGain(volume);
    if (peakGain <= 0) {
      stopActive();
      return true;
    }
    stopActive();
    const now = ctx.currentTime;
    if (stage === 8) {
      scheduleChime(ctx, now, 660, 0.18, peakGain);
    } else {
      // 12s urgent double-chime pattern
      scheduleChime(ctx, now, 880, 0.11, peakGain);
      scheduleChime(ctx, now + 0.155, 880, 0.13, peakGain);
    }
    return true;
  }

  return {
    unlock() {
      try {
        context ??= new AudioContext();
        void context.resume().catch(() => {
          available = false;
        });
      } catch {
        available = false;
      }
    },
    warn(stage: number, volume = DEFAULT_WARNING_VOLUME) {
      const clamped = clampWarningVolume(volume);
      if (clamped <= 0) {
        stopActive();
        return true;
      }
      if (!available || !context || context.state !== "running") return false;
      try {
        return playStage(context, stage, clamped);
      } catch {
        available = false;
        return false;
      }
    },
    async preview(volume = DEFAULT_WARNING_VOLUME, stage = 8) {
      const clamped = clampWarningVolume(volume);
      if (clamped <= 0) {
        stopActive();
        return true;
      }
      try {
        context ??= new AudioContext();
        if (context.state !== "running") {
          await context.resume();
        }
        if (context.state !== "running") return false;
        return playStage(context, stage, clamped);
      } catch {
        available = false;
        return false;
      }
    },
    stopPreview() {
      stopActive();
    },
    dispose() {
      stopActive();
      if (context) void context.close().catch(() => {});
    },
  };
}
