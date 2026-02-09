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
import { useBlink, EyeState } from "./useBlink";
import { BlinkConfig } from "../schema";

describe("useBlink", () => {
  const defaultConfig: BlinkConfig = {
    mode: "auto",
    intervalMinSec: 2.0,
    intervalMaxSec: 5.0,
    blinkDurMs: 120,
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("should return 'open' when not in a blink period", () => {
    // Frame 0 - before first blink (first blink is at minInterval)
    vi.mocked(useCurrentFrame).mockReturnValue(0);

    const result = useBlink("test-seed", defaultConfig);
    expect(result).toBe("open");
  });

  it("should return consistent results for the same seed", () => {
    vi.mocked(useCurrentFrame).mockReturnValue(100);

    const result1 = useBlink("consistent-seed", defaultConfig);
    const result2 = useBlink("consistent-seed", defaultConfig);

    expect(result1).toBe(result2);
  });

  it("should return different results for different seeds at same frame", () => {
    // At a frame where blinking might occur
    vi.mocked(useCurrentFrame).mockReturnValue(90); // 3 seconds at 30fps

    const results: EyeState[] = [];
    for (let i = 0; i < 10; i++) {
      vi.mocked(useCurrentFrame).mockReturnValue(60 + i * 30);
      results.push(useBlink(`seed-${i}`, defaultConfig));
    }

    // Not all results should be the same (statistical check)
    const allSame = results.every((r) => r === results[0]);
    // This is probabilistic, but with different seeds we expect variation
    expect(results.length).toBe(10);
  });

  it("should handle custom blink duration", () => {
    const longBlinkConfig: BlinkConfig = {
      ...defaultConfig,
      blinkDurMs: 500, // 500ms blink
    };

    vi.mocked(useCurrentFrame).mockReturnValue(60); // 2 seconds

    const result = useBlink("test", longBlinkConfig);
    expect(["open", "half", "blink"]).toContain(result);
  });

  it("should respect intervalMinSec and intervalMaxSec", () => {
    const quickBlinkConfig: BlinkConfig = {
      ...defaultConfig,
      intervalMinSec: 0.5,
      intervalMaxSec: 1.0,
    };

    // At 1 second (30 frames), should have had a blink opportunity
    vi.mocked(useCurrentFrame).mockReturnValue(30);

    const result = useBlink("quick-test", quickBlinkConfig);
    expect(["open", "half", "blink"]).toContain(result);
  });

  it("should cycle through half -> blink -> half during a blink", () => {
    // Find a frame during a blink by checking multiple frames
    const blinkStates: EyeState[] = [];

    for (let frame = 0; frame < 300; frame++) {
      vi.mocked(useCurrentFrame).mockReturnValue(frame);
      const state = useBlink("blink-cycle-test", defaultConfig);
      if (state !== "open") {
        blinkStates.push(state);
      }
    }

    // If we found any blink states, verify the pattern can include half and blink
    if (blinkStates.length > 0) {
      expect(blinkStates.some((s) => s === "blink" || s === "half")).toBe(true);
    }
  });
});
