import { describe, it, expect, vi, beforeEach } from "vitest";

// Mock remotion
vi.mock("remotion", () => ({
  useCurrentFrame: vi.fn(),
  useVideoConfig: vi.fn(() => ({
    fps: 30,
    durationInFrames: 300,
    width: 1920,
    height: 1080,
  })),
}));

import { useCurrentFrame } from "remotion";
import { useLipSync, amplitudeToMouthState, MouthState } from "./useLipSync";
import { LipSyncConfig } from "../schema";

describe("amplitudeToMouthState", () => {
  const defaultConfig: LipSyncConfig = {
    mode: "amplitude",
    sensitivity: 1.0,
    openThreshold: 0.6,
    smallThreshold: 0.3,
  };

  it("should return 'close' for low amplitude", () => {
    expect(amplitudeToMouthState(0.1, defaultConfig)).toBe("close");
    expect(amplitudeToMouthState(0.0, defaultConfig)).toBe("close");
    expect(amplitudeToMouthState(0.29, defaultConfig)).toBe("close");
  });

  it("should return 'small' for medium amplitude", () => {
    expect(amplitudeToMouthState(0.3, defaultConfig)).toBe("small");
    expect(amplitudeToMouthState(0.45, defaultConfig)).toBe("small");
    expect(amplitudeToMouthState(0.59, defaultConfig)).toBe("small");
  });

  it("should return 'open' for high amplitude", () => {
    expect(amplitudeToMouthState(0.6, defaultConfig)).toBe("open");
    expect(amplitudeToMouthState(0.8, defaultConfig)).toBe("open");
    expect(amplitudeToMouthState(1.0, defaultConfig)).toBe("open");
  });

  it("should respect sensitivity setting", () => {
    const lowSensitivity: LipSyncConfig = {
      ...defaultConfig,
      sensitivity: 0.5,
    };

    // With 0.5 sensitivity, 0.8 amplitude becomes 0.4 (small)
    expect(amplitudeToMouthState(0.8, lowSensitivity)).toBe("small");

    const highSensitivity: LipSyncConfig = {
      ...defaultConfig,
      sensitivity: 2.0,
    };

    // With 2.0 sensitivity, 0.4 amplitude becomes 0.8 (open)
    expect(amplitudeToMouthState(0.4, highSensitivity)).toBe("open");
  });

  it("should respect custom thresholds", () => {
    const customThresholds: LipSyncConfig = {
      ...defaultConfig,
      openThreshold: 0.8,
      smallThreshold: 0.5,
    };

    expect(amplitudeToMouthState(0.4, customThresholds)).toBe("close");
    expect(amplitudeToMouthState(0.6, customThresholds)).toBe("small");
    expect(amplitudeToMouthState(0.9, customThresholds)).toBe("open");
  });
});

describe("useLipSync", () => {
  const defaultConfig: LipSyncConfig = {
    mode: "amplitude",
    sensitivity: 1.0,
    openThreshold: 0.6,
    smallThreshold: 0.3,
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("should return 'close' when not speaking", () => {
    vi.mocked(useCurrentFrame).mockReturnValue(0);

    const result = useLipSync(false, defaultConfig);
    expect(result).toBe("close");
  });

  it("should return 'close' when not speaking, regardless of frame", () => {
    vi.mocked(useCurrentFrame).mockReturnValue(100);

    const result = useLipSync(false, defaultConfig);
    expect(result).toBe("close");
  });

  it("should use amplitude value when provided", () => {
    vi.mocked(useCurrentFrame).mockReturnValue(0);

    expect(useLipSync(true, defaultConfig, 0.1)).toBe("close");
    expect(useLipSync(true, defaultConfig, 0.4)).toBe("small");
    expect(useLipSync(true, defaultConfig, 0.8)).toBe("open");
  });

  it("should use frame-based animation when speaking without amplitude", () => {
    const states: MouthState[] = [];

    // Collect states over multiple frames
    for (let frame = 0; frame < 60; frame++) {
      vi.mocked(useCurrentFrame).mockReturnValue(frame);
      states.push(useLipSync(true, defaultConfig));
    }

    // Should have variation in states (not all the same)
    const hasVariation = states.some((s) => s !== states[0]);
    expect(hasVariation).toBe(true);
  });

  it("should respect smoothingFrames for animation speed", () => {
    const slowConfig: LipSyncConfig = {
      ...defaultConfig,
      smoothingFrames: 15, // Slower animation
    };

    const fastConfig: LipSyncConfig = {
      ...defaultConfig,
      smoothingFrames: 4, // Faster animation
    };

    // Count state changes over 30 frames
    let slowChanges = 0;
    let fastChanges = 0;
    let prevSlow: MouthState | null = null;
    let prevFast: MouthState | null = null;

    for (let frame = 0; frame < 30; frame++) {
      vi.mocked(useCurrentFrame).mockReturnValue(frame);

      const slow = useLipSync(true, slowConfig);
      const fast = useLipSync(true, fastConfig);

      if (prevSlow !== null && slow !== prevSlow) slowChanges++;
      if (prevFast !== null && fast !== prevFast) fastChanges++;

      prevSlow = slow;
      prevFast = fast;
    }

    // Fast config should have more or equal state changes
    expect(fastChanges).toBeGreaterThanOrEqual(slowChanges);
  });
});
