// Audio is optional; visual warnings remain authoritative.
export function createInspectionAudio() {
  let context: AudioContext | undefined;
  let available = true;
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
    warn(stage: number) {
      if (!available || !context || context.state !== "running") return false;
      try {
        const tone = context.createOscillator();
        const gain = context.createGain();
        tone.frequency.value = stage === 8 ? 660 : 880;
        gain.gain.setValueAtTime(0.06, context.currentTime);
        gain.gain.exponentialRampToValueAtTime(
          0.001,
          context.currentTime + 0.15,
        );
        tone.connect(gain);
        gain.connect(context.destination);
        tone.start();
        tone.stop(context.currentTime + 0.16);
        return true;
      } catch {
        available = false;
        return false;
      }
    },
    dispose() {
      if (context) void context.close().catch(() => {});
    },
  };
}
