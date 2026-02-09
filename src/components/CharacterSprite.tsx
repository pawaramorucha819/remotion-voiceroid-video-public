/**
 * キャラクタースプライトコンポーネント
 * base + eyes + mouth のPNGレイヤーを合成して表示
 */

import React from "react";
import { Img, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { Character } from "../schema";
import { MouthState } from "../hooks/useLipSync";
import { EyeState } from "../hooks/useBlink";

interface CharacterSpriteProps {
  character: Character;
  eyeState: EyeState;
  mouthState: MouthState;
  speaking: boolean;
  intensity: number; // 0-1, 話している強度
  zIndex?: number; // 重なり順（オプション、character.layout.zIndexより優先）
  expression?: string; // 表情（neutral, happy, sad, angry, surprised, etc.）
  idleOpacity?: number; // 喋っていない時の透明度（0-1、デフォルト0.6）
}

/**
 * 表情に応じたアセットを取得
 * expressions[expression] > eyes/mouth[expression] > デフォルトの順で探索
 */
function getExpressionAssets(
  character: Character,
  expression?: string
): {
  base?: string;
  eyes: { open: string; blink: string; half?: string };
  mouth: { close: string; open: string; small?: string };
} {
  const { assets } = character;
  const expr = expression || "neutral";

  // 1. expressions[expression] に完全な定義がある場合
  if (assets.expressions?.[expr]) {
    const exprAssets = assets.expressions[expr];
    return {
      base: exprAssets.base,
      eyes: exprAssets.eyes || {
        open: assets.eyes.open,
        blink: assets.eyes.blink,
        half: assets.eyes.half,
      },
      mouth: exprAssets.mouth || {
        close: assets.mouth.close,
        open: assets.mouth.open,
        small: assets.mouth.small,
      },
    };
  }

  // 2. eyes/mouth に個別の表情アセットがある場合
  const eyesRecord = assets.eyes as Record<string, string | undefined>;
  const mouthRecord = assets.mouth as Record<string, string | undefined>;

  return {
    base: undefined, // ベースは変更なし
    eyes: {
      open: eyesRecord[expr] || assets.eyes.open,
      blink: assets.eyes.blink,
      half: assets.eyes.half,
    },
    mouth: {
      close: mouthRecord[expr] || assets.mouth.close,
      open: assets.mouth.open,
      small: assets.mouth.small,
    },
  };
}

/**
 * 目の画像パスを取得
 */
function getEyeImagePath(
  character: Character,
  eyeState: EyeState,
  expression?: string
): string {
  const exprAssets = getExpressionAssets(character, expression);

  switch (eyeState) {
    case "blink":
      return exprAssets.eyes.blink;
    case "half":
      return exprAssets.eyes.half || exprAssets.eyes.open; // fallback
    case "open":
    default:
      return exprAssets.eyes.open;
  }
}

/**
 * 口の画像パスを取得
 */
function getMouthImagePath(
  character: Character,
  mouthState: MouthState,
  expression?: string
): string {
  const exprAssets = getExpressionAssets(character, expression);

  switch (mouthState) {
    case "open":
      return exprAssets.mouth.open;
    case "small":
      return exprAssets.mouth.small || exprAssets.mouth.open; // fallback
    case "close":
    default:
      return exprAssets.mouth.close;
  }
}

/**
 * ベース画像パスを取得（表情による上書きがある場合はそちらを使用）
 */
function getBaseImagePath(character: Character, expression?: string): string {
  const exprAssets = getExpressionAssets(character, expression);
  return exprAssets.base || character.assets.base;
}

export const CharacterSprite: React.FC<CharacterSpriteProps> = ({
  character,
  eyeState,
  mouthState,
  speaking,
  intensity,
  zIndex,
  expression,
  idleOpacity = 0.6,
}) => {
  const frame = useCurrentFrame();
  const { width, height } = useVideoConfig();

  // 話しているときの微振動（breath/bob）
  const bobOffset = speaking
    ? Math.sin((frame / 30) * Math.PI * 2) * intensity * 2
    : 0;

  // 非アクティブ時の暗転/透明度
  const opacity = speaking ? 1.0 : idleOpacity;
  const brightness = speaking ? 1.0 : (idleOpacity < 1.0 ? 0.8 : 1.0);

  // 表情に応じたアセットを取得
  const baseImagePath = getBaseImagePath(character, expression);
  const eyeImagePath = getEyeImagePath(character, eyeState, expression);
  const mouthImagePath = getMouthImagePath(character, mouthState, expression);

  const { anchor, x, y, scale } = character.layout;

  // キャラクター画像のサイズ（スケール適用後）
  const charSize = 300 * (scale || 0.9);

  // アンカーポイントに応じた配置スタイルを計算
  const positionStyle: React.CSSProperties = {
    position: "absolute",
    width: charSize,
    height: charSize,
  };

  switch (anchor) {
    case "topLeft":
      positionStyle.left = x;
      positionStyle.top = y;
      break;
    case "topRight":
      positionStyle.right = x;
      positionStyle.top = y;
      break;
    case "bottomLeft":
      positionStyle.left = x;
      positionStyle.bottom = y;
      break;
    case "bottomRight":
      positionStyle.right = x;
      positionStyle.bottom = y;
      break;
    case "center":
      positionStyle.left = width / 2 - charSize / 2 + x;
      positionStyle.top = height / 2 - charSize / 2 + y;
      break;
  }

  // zIndexの決定: props > character.layout.zIndex > デフォルト(5)
  const effectiveZIndex = zIndex ?? character.layout.zIndex ?? 5;

  return (
    <div
      style={{
        ...positionStyle,
        opacity,
        filter: `brightness(${brightness})`,
        transform: `translateY(${bobOffset}px)`,
        pointerEvents: "none",
        zIndex: effectiveZIndex,
      }}
    >
      {/* ベース画像（表情によって変わる場合がある） */}
      <Img
        src={staticFile(baseImagePath)}
        style={{
          position: "absolute",
          width: "100%",
          height: "100%",
          objectFit: "contain",
        }}
      />

      {/* 目の画像 */}
      <Img
        src={staticFile(eyeImagePath)}
        style={{
          position: "absolute",
          width: "100%",
          height: "100%",
          objectFit: "contain",
        }}
      />

      {/* 口の画像 */}
      <Img
        src={staticFile(mouthImagePath)}
        style={{
          position: "absolute",
          width: "100%",
          height: "100%",
          objectFit: "contain",
        }}
      />
    </div>
  );
};
