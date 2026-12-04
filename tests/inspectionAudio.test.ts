import { afterEach, describe, expect, it, vi } from "vitest";
import {
  createInspectionAudio,
  DEFAULT_WARNING_VOLUME,
  volumeToPeakGain,
} from "../src/core/inspectionAudio";

class FakeGainNode {
  gain = {
    value: 0,
    setValueAtTime: vi.fn((v: number) => {
      this.gain.value = v;
    }),
    linearRampToValueAtTime: vi.fn((v: number) => {
      this.gain.value = v;
    }),
    exponentialRampToValueAtTime: vi.fn((v: number) => {
      this.gain.value = v;
    }),
    cancelScheduledValues: vi.fn(),
  };
  connect = vi.fn();
  disconnect = vi.fn();
}

class FakeOscillatorNode {
  type = "sine";
  frequency = { setValueAtTime: vi.fn() };
  onended: (() => void) | null = null;
  connect = vi.fn();
  disconnect = vi.fn();
  start = vi.fn();
  stop = vi.fn();
}

function installFakeAudioContext(state: AudioContextState = "running") {
  const oscs: FakeOscillatorNode[] = [];
  const gains: FakeGainNode[] = [];
  class FakeAudioContext {
    state = state;
    currentTime = 1.0;
    destination = {};
    resume = vi.fn(async () => {
      this.state = "running";
    });
    close = vi.fn(async () => {});
    createOscillator() {
      const osc = new FakeOscillatorNode();
      oscs.push(osc);
      return osc;
    }
    createGain() {
      const gain = new FakeGainNode();
      gains.push(gain);
      return gain;
    }
  }
  vi.stubGlobal("AudioContext", FakeAudioContext);
  return { oscs, gains };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("inspectionAudio", () => {
  it("uses a moderately louder bounded default and silent 0%", () => {
    expect(DEFAULT_WARNING_VOLUME).toBe(80);
    expect(volumeToPeakGain(0)).toBe(0);
    expect(volumeToPeakGain(-10)).toBe(0);
    expect(volumeToPeakGain(80)).toBeGreaterThan(0.2);
    expect(volumeToPeakGain(100)).toBeLessThanOrEqual(0.45);
  });

  it("distinguishes 8s single chime vs 12s double chime and stays silent at 0%", () => {
    const { oscs, gains } = installFakeAudioContext("running");
    const audio = createInspectionAudio();
    audio.unlock();

    expect(audio.warn(8, 80)).toBe(true);
    expect(oscs).toHaveLength(1);
    expect(oscs[0].frequency.setValueAtTime).toHaveBeenCalledWith(660, 1.0);
    expect(gains[0].gain.linearRampToValueAtTime).toHaveBeenCalledWith(
      volumeToPeakGain(80),
      expect.any(Number),
    );

    expect(audio.warn(12, 80)).toBe(true);
    expect(oscs).toHaveLength(3);
    expect(oscs[1].frequency.setValueAtTime).toHaveBeenCalledWith(880, 1.0);
    expect(oscs[2].frequency.setValueAtTime).toHaveBeenCalledWith(880, 1.155);

    // 0% is silent and schedules no new oscillators
    expect(audio.warn(8, 0)).toBe(true);
    expect(oscs).toHaveLength(3);
  });

  it("cancels prior active preview before playing a new one", async () => {
    const { oscs, gains } = installFakeAudioContext("suspended");
    const audio = createInspectionAudio();

    await audio.preview(50, 8);
    expect(oscs).toHaveLength(1);

    await audio.preview(90, 8);
    expect(oscs).toHaveLength(2);
    expect(gains[0].gain.cancelScheduledValues).toHaveBeenCalled();
    expect(oscs[0].stop).toHaveBeenCalledTimes(2);
  });
});
