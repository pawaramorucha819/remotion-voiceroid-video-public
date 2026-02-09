/**
 * ダミーキャラクター素材生成スクリプト
 *
 * 使い方:
 *   npx ts-node --compilerOptions {"module":"CommonJS"} scripts/generate-dummy-assets.ts <characterId>
 *   npm run generate-dummy -- aoi
 *
 * 出力:
 *   public/characters/<characterId>/base.png
 *   public/characters/<characterId>/eyes_open.png
 *   public/characters/<characterId>/eyes_blink.png
 *   public/characters/<characterId>/mouth_close.png
 *   public/characters/<characterId>/mouth_open.png
 */

import * as fs from "fs";
import * as path from "path";

/**
 * 単色PNG画像を生成（Base64エンコード）
 * サイズ: 512x512, 色: 指定された色
 */
function createDummyPNG(color: string): Buffer {
  // 最小限のPNGヘッダー（1x1ピクセル、指定色）
  // 実際のPNG生成は複雑なので、簡易版としてBase64エンコードされたPNGを使用
  // ここでは実際のPNG生成ライブラリを使うか、事前に用意したダミー画像を使う
  
  // 簡易実装: 実際にはsharpやcanvasライブラリを使うべきだが、
  // 今回は既存のダミー画像をコピーする方式にする
  // または、最小限のPNGバイナリを生成
  
  // 最小限の1x1ピクセルPNG（透明）
  // PNGフォーマットの最小構造
  const pngSignature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  
  // 実際のPNG生成は複雑なので、ここでは簡易的に
  // 既存の画像処理ライブラリを使うか、事前に用意した画像を使う
  // 今回は、Node.jsの標準ライブラリのみで実装するため、
  // 実際のPNG生成は後で実装するか、外部ライブラリを使用する
  
  // 暫定: 空のファイルを作成（実際の画像は後で手動で配置）
  return Buffer.alloc(0);
}

/**
 * RGBカラーから16進数文字列に変換
 */
function rgbToHex(r: number, g: number, b: number): string {
  return `#${[r, g, b].map((x) => x.toString(16).padStart(2, "0")).join("")}`;
}

/**
 * キャラクターごとの色定義
 */
const CHARACTER_COLORS: Record<string, { base: string; eyes: string; mouth: string }> = {
  aoi: {
    base: "#E8F4F8", // 薄い青
    eyes: "#4A90D9", // 青
    mouth: "#D94A4A", // 赤
  },
  akane: {
    base: "#F8E8E8", // 薄い赤
    eyes: "#D94A4A", // 赤
    mouth: "#4A90D9", // 青
  },
  zundamon: {
    base: "#E8F8E8", // 薄い緑
    eyes: "#7ED957", // 緑
    mouth: "#D94A4A", // 赤
  },
  metan: {
    base: "#F8E8F8", // 薄いピンク
    eyes: "#E85DA8", // ピンク
    mouth: "#D94A4A", // 赤
  },
  tsumugi: {
    base: "#FFF8E8", // 薄いオレンジ
    eyes: "#F5A623", // オレンジ
    mouth: "#D94A4A", // 赤
  },
  ankomon: {
    base: "#F8F0E8", // 薄い茶
    eyes: "#8B4513", // 茶
    mouth: "#D94A4A", // 赤
  },
};

/**
 * ダミー画像の説明ファイルを生成
 */
function generateReadme(characterId: string, outputDir: string) {
  const colors = CHARACTER_COLORS[characterId] || {
    base: "#CCCCCC",
    eyes: "#000000",
    mouth: "#FF0000",
  };

  const readme = `# ${characterId} キャラクター素材

このフォルダには ${characterId} のキャラクター素材を配置してください。

## 必要なファイル

### 必須
- base.png - ベース画像（頭部・輪郭・髪など固定部分）
- eyes_open.png - 目開き画像
- eyes_blink.png - 瞬き画像
- mouth_close.png - 口閉じ画像
- mouth_open.png - 口開き画像

### 推奨（オプション）
- eyes_half.png - 半目画像
- mouth_small.png - 小さい口画像

## ダミー素材について

現在、このフォルダには実際の画像が配置されていません。
以下の色で512x512pxの画像を作成してください：

- base: ${colors.base}
- eyes: ${colors.eyes}
- mouth: ${colors.mouth}

または、実際のキャラクター画像を配置してください。

## 画像サイズ推奨

- 解像度: 512x512px以上推奨
- 背景: 透明（PNG）
- 形式: PNG（透過対応）
`;

  fs.writeFileSync(path.join(outputDir, "README.md"), readme, "utf-8");
}

/**
 * メイン処理
 */
function main() {
  const args = process.argv.slice(2);

  if (args.length === 0) {
    console.error("使い方: npx ts-node scripts/generate-dummy-assets.ts <characterId>");
    console.error("例: npx ts-node scripts/generate-dummy-assets.ts aoi");
    process.exit(1);
  }

  const characterId = args[0];
  const outputDir = path.join("public", "characters", characterId);

  // ディレクトリ作成
  if (!fs.existsSync(outputDir)) {
    fs.mkdirSync(outputDir, { recursive: true });
  }

  // README生成
  generateReadme(characterId, outputDir);

  // 必須ファイルのプレースホルダー作成
  const requiredFiles = [
    "base.png",
    "eyes_open.png",
    "eyes_blink.png",
    "mouth_close.png",
    "mouth_open.png",
  ];

  const optionalFiles = ["eyes_half.png", "mouth_small.png"];

  console.log(`\n✓ ${outputDir} ディレクトリを作成しました`);
  console.log(`\n必要なファイル:`);
  requiredFiles.forEach((file) => {
    const filePath = path.join(outputDir, file);
    if (!fs.existsSync(filePath)) {
      // 空のファイルを作成（実際の画像は後で配置）
      fs.writeFileSync(filePath, Buffer.alloc(0));
      console.log(`  [未配置] ${file}`);
    } else {
      console.log(`  [✓] ${file}`);
    }
  });

  console.log(`\n推奨ファイル（オプション）:`);
  optionalFiles.forEach((file) => {
    const filePath = path.join(outputDir, file);
    if (fs.existsSync(filePath)) {
      console.log(`  [✓] ${file}`);
    }
  });

  console.log(`\n次のステップ:`);
  console.log(`  1. ${outputDir}/README.md を参照して画像を配置`);
  console.log(`  2. または、実際のキャラクター画像を配置`);
  console.log(`  3. npm run ep dev <episodeId> でプレビュー確認`);
}

main();
