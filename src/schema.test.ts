import { describe, it, expect } from "vitest";
import {
  StyleSchema,
  EpisodePropsSchema,
  BlinkConfigSchema,
  LipSyncConfigSchema,
  CharacterSchema,
  parseEpisodeProps,
  safeParseEpisodeProps,
} from "./schema";

describe("StyleSchema", () => {
  it("should use default backgroundColor when not provided", () => {
    const result = StyleSchema.parse({});
    expect(result.backgroundColor).toBe("#1a1a2e");
  });

  it("should accept custom backgroundColor", () => {
    const result = StyleSchema.parse({ backgroundColor: "#FFFFFF" });
    expect(result.backgroundColor).toBe("#FFFFFF");
  });

  it("should accept rgba colors", () => {
    const result = StyleSchema.parse({
      backgroundColor: "rgba(255, 255, 255, 0.5)",
    });
    expect(result.backgroundColor).toBe("rgba(255, 255, 255, 0.5)");
  });

  it("should accept backgroundImage", () => {
    const result = StyleSchema.parse({
      backgroundImage: "/images/bg.png",
    });
    expect(result.backgroundImage).toBe("/images/bg.png");
  });
});

describe("BlinkConfigSchema", () => {
  it("should use default values", () => {
    const result = BlinkConfigSchema.parse({});
    expect(result.mode).toBe("auto");
    expect(result.intervalMinSec).toBe(2.0);
    expect(result.intervalMaxSec).toBe(5.0);
    expect(result.blinkDurMs).toBe(120);
  });

  it("should accept custom values", () => {
    const result = BlinkConfigSchema.parse({
      mode: "track",
      intervalMinSec: 1.0,
      intervalMaxSec: 3.0,
      blinkDurMs: 200,
      seed: "custom-seed",
    });
    expect(result.mode).toBe("track");
    expect(result.intervalMinSec).toBe(1.0);
    expect(result.seed).toBe("custom-seed");
  });
});

describe("LipSyncConfigSchema", () => {
  it("should use default values", () => {
    const result = LipSyncConfigSchema.parse({});
    expect(result.mode).toBe("amplitude");
    expect(result.sensitivity).toBe(1.0);
  });

  it("should accept custom thresholds", () => {
    const result = LipSyncConfigSchema.parse({
      openThreshold: 0.7,
      smallThreshold: 0.4,
      smoothingFrames: 10,
    });
    expect(result.openThreshold).toBe(0.7);
    expect(result.smallThreshold).toBe(0.4);
    expect(result.smoothingFrames).toBe(10);
  });

  it("should reject invalid sensitivity", () => {
    expect(() =>
      LipSyncConfigSchema.parse({ sensitivity: 3.0 })
    ).toThrow();
  });
});

describe("CharacterSchema", () => {
  const validCharacter = {
    id: "aoi",
    displayName: "琴葉葵",
    assets: {
      base: "/characters/aoi/base.png",
      eyes: {
        open: "/characters/aoi/eyes_open.png",
        blink: "/characters/aoi/eyes_blink.png",
      },
      mouth: {
        close: "/characters/aoi/mouth_close.png",
        open: "/characters/aoi/mouth_open.png",
      },
    },
  };

  it("should parse valid character", () => {
    const result = CharacterSchema.parse(validCharacter);
    expect(result.id).toBe("aoi");
    expect(result.displayName).toBe("琴葉葵");
  });

  it("should use default layout values", () => {
    const result = CharacterSchema.parse(validCharacter);
    expect(result.layout.anchor).toBe("bottomLeft");
    expect(result.layout.scale).toBe(0.9);
  });

  it("should use default animation settings", () => {
    const result = CharacterSchema.parse(validCharacter);
    expect(result.defaults.expression).toBe("neutral");
    expect(result.defaults.blink.mode).toBe("auto");
    expect(result.defaults.lipSync.mode).toBe("amplitude");
  });

  it("should accept optional half-open eyes", () => {
    const withHalf = {
      ...validCharacter,
      assets: {
        ...validCharacter.assets,
        eyes: {
          ...validCharacter.assets.eyes,
          half: "/characters/aoi/eyes_half.png",
        },
      },
    };
    const result = CharacterSchema.parse(withHalf);
    expect(result.assets.eyes.half).toBe("/characters/aoi/eyes_half.png");
  });
});

describe("EpisodePropsSchema with style", () => {
  const minimalEpisode = {
    meta: { episodeId: "001", title: "Test Episode" },
    resolution: { width: 1920, height: 1080 },
    lines: [
      {
        id: "001",
        speaker: "aoi",
        text: "Hello",
        audio: "/audio/001/test.wav",
        durationInSeconds: 2.0,
      },
    ],
  };

  it("should parse episode without style", () => {
    const result = EpisodePropsSchema.parse(minimalEpisode);
    expect(result.style).toBeUndefined();
  });

  it("should parse episode with style", () => {
    const withStyle = {
      ...minimalEpisode,
      style: {
        backgroundColor: "#FFFFFF",
        backgroundImage: "/images/bg.png",
      },
    };
    const result = EpisodePropsSchema.parse(withStyle);
    expect(result.style?.backgroundColor).toBe("#FFFFFF");
    expect(result.style?.backgroundImage).toBe("/images/bg.png");
  });

  it("should parse episode with characters", () => {
    const withCharacters = {
      ...minimalEpisode,
      characters: [
        {
          id: "aoi",
          displayName: "琴葉葵",
          assets: {
            base: "/characters/aoi/base.png",
            eyes: {
              open: "/characters/aoi/eyes_open.png",
              blink: "/characters/aoi/eyes_blink.png",
            },
            mouth: {
              close: "/characters/aoi/mouth_close.png",
              open: "/characters/aoi/mouth_open.png",
            },
          },
        },
      ],
    };
    const result = EpisodePropsSchema.parse(withCharacters);
    expect(result.characters?.length).toBe(1);
    expect(result.characters?.[0].id).toBe("aoi");
  });
});

describe("parseEpisodeProps", () => {
  it("should parse valid episode", () => {
    const episode = {
      meta: { episodeId: "001", title: "Test" },
      resolution: { width: 1920, height: 1080 },
      lines: [
        {
          id: "001",
          speaker: "aoi",
          text: "Hello",
          audio: "/audio/test.wav",
          durationInSeconds: 2.0,
        },
      ],
    };
    const result = parseEpisodeProps(episode);
    expect(result.meta.episodeId).toBe("001");
  });

  it("should throw on invalid episode", () => {
    expect(() => parseEpisodeProps({})).toThrow();
  });
});

describe("safeParseEpisodeProps", () => {
  it("should return parsed episode on valid input", () => {
    const episode = {
      meta: { episodeId: "001", title: "Test" },
      resolution: { width: 1920, height: 1080 },
      lines: [
        {
          id: "001",
          speaker: "aoi",
          text: "Hello",
          audio: "/audio/test.wav",
          durationInSeconds: 2.0,
        },
      ],
    };
    const result = safeParseEpisodeProps(episode);
    expect(result).not.toBeNull();
    expect(result?.meta.episodeId).toBe("001");
  });

  it("should return null on invalid input", () => {
    const result = safeParseEpisodeProps({});
    expect(result).toBeNull();
  });
});
