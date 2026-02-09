/**
 * Markdown台本 → Episode Spec(JSON) 変換スクリプト
 *
 * 使い方:
 *   npx ts-node scripts/md-to-episode.ts <エピソードID>
 *   npm run generate -- 001
 *
 * 入力:
 *   - content/episodes/{id}/script.md
 *   - public/audio/{id}/*.wav (音声ファイル)
 *
 * 出力:
 *   - content/episodes/{id}/episode.json
 *
 * 対応音声ファイル形式:
 *   - AI.VOICE2系: {yyyyMMdd}-{HHmmss}-{Number}-{Character}-{Text}.wav
 *     例: 20260117-183446-001-琴葉 葵(NV)_システム開発ラジオ-これはテストだよ.wav
 *   - VOICEBOX系: {日付}-HHmmss-{連番}-{キャラ}（{スタイル}）-{テキスト}.wav
 *     例: 20260117-HHmmss-001-ずんだもん（ノーマル）-こんにちは.wav
 */

import * as fs from "fs";
import * as path from "path";

// キャラクター名 → 内部ID マッピング
const CHARACTER_TO_ID: Record<string, string> = {
  // AI.VOICE2系
  "琴葉 葵": "aoi",
  "琴葉 茜": "akane",
  "結月ゆかり": "yukari",
  琴葉葵: "aoi",
  琴葉茜: "akane",
  葵: "aoi",
  茜: "akane",
  aoi: "aoi",
  akane: "akane",
  yukari: "yukari",
  // VOICEBOX系
  ずんだもん: "zundamon",
  四国めたん: "metan",
  春日部つむぎ: "tsumugi",
  あんこもん: "ankomon",
  zundamon: "zundamon",
  metan: "metan",
  tsumugi: "tsumugi",
  ankomon: "ankomon",
  ずんこ: "zunko",
  zunko: "zunko",
};

// 内部ID → 表示名 マッピング（台本パース用）
const SPEAKER_MAP: Record<string, string> = {
  葵: "aoi",
  茜: "akane",
  ゆかり: "yukari",
  結月ゆかり: "yukari",
  ずんだもん: "zundamon",
  四国めたん: "metan",
  春日部つむぎ: "tsumugi",
  あんこもん: "ankomon",
  ずんこ: "zunko",
  aoi: "aoi",
  akane: "akane",
  yukari: "yukari",
  zundamon: "zundamon",
  metan: "metan",
  tsumugi: "tsumugi",
  ankomon: "ankomon",
  zunko: "zunko",
};

interface AudioFile {
  filename: string;
  number: string;
  character: string;
  speakerId: string;
  text: string;
  fullPath: string;
  localPath: string;
  durationInSeconds: number;
}

interface Image {
  src: string;
  position?: "center" | "left" | "right" | "background";
  scale?: number;
  zIndex?: number;
}

interface Line {
  id: string;
  speaker: string;
  text: string;
  audio: string;
  durationInSeconds: number;
  pauseAfter?: number;
  image?: Image;
}

interface SceneImage {
  src: string;
  startLineId: string;
  endLineId: string;
  position?: "center" | "left" | "right" | "background";
  scale?: number;
  zIndex?: number;
}

interface SubtitleConfig {
  position?: "top" | "bottom";
  paddingBottom?: number;
  paddingTop?: number;
  maxWidth?: string;
  backgroundColor?: string;
  paddingVertical?: number;
  paddingHorizontal?: number;
  borderRadius?: number;
  fontFamily?: string;
  fontSize?: number;
  textColor?: string;
  lineHeight?: number;
  showSpeakerName?: boolean;
  speakerFontSize?: number;
  speakerMarginBottom?: number;
}

interface Style {
  backgroundColor?: string;
  backgroundImage?: string;
  subtitle?: SubtitleConfig;
}

interface SpringConfig {
  damping?: number;
  stiffness?: number;
  mass?: number;
}

interface PropertyAnimation {
  property: "x" | "y" | "scale" | "opacity" | "rotation";
  from: number;
  to: number;
  easing?: "linear" | "easeIn" | "easeOut" | "easeInOut" | "spring";
  springConfig?: SpringConfig;
}

interface AnimationTiming {
  startLineId: string;
  endLineId?: string;
  startOffset?: number;
  durationInSeconds?: number;
}

interface AnimationTarget {
  type: "character" | "sceneImage" | "lineImage";
  characterId?: string;
  sceneImageIndex?: number;
  lineId?: string;
}

interface Animation {
  id: string;
  target: AnimationTarget;
  timing: AnimationTiming;
  properties: PropertyAnimation[];
}

interface TitleScreen {
  enabled: boolean;
  durationInSeconds: number;
  subtitle?: string;
  backgroundImage?: string;
}

interface Ending {
  enabled: boolean;
  durationInSeconds: number;
  text: string;
  backgroundImage?: string;
}

interface EpisodeSpec {
  meta: {
    episodeId: string;
    title: string;
  };
  fps: number;
  resolution: {
    width: number;
    height: number;
  };
  lines: Line[];
  sceneImages?: SceneImage[];
  titleScreen?: TitleScreen;
  ending?: Ending;
  style?: Style;
  animations?: Animation[];
}

/**
 * テキストの長さから推定再生時間を計算（日本語対応）
 * 日本語: 約5-7文字/秒、最低2秒
 */
function estimateDuration(text: string): number {
  const charCount = text.length;
  const charsPerSecond = 6;
  const duration = charCount / charsPerSecond;
  return Math.max(2, Math.round(duration * 10) / 10);
}

/**
 * WAVファイルから再生時間を取得（秒）
 * WAVファイルのヘッダーを解析して正確な長さを計算
 */
function getWavDuration(filePath: string): number | null {
  try {
    const buffer = fs.readFileSync(filePath);

    // RIFFヘッダーの確認
    const riff = buffer.toString("ascii", 0, 4);
    const wave = buffer.toString("ascii", 8, 12);

    if (riff !== "RIFF" || wave !== "WAVE") {
      console.warn(`警告: ${filePath} は有効なWAVファイルではありません`);
      return null;
    }

    // チャンクを探索
    let offset = 12;
    let sampleRate = 0;
    let byteRate = 0;
    let dataSize = 0;

    while (offset < buffer.length - 8) {
      const chunkId = buffer.toString("ascii", offset, offset + 4);
      const chunkSize = buffer.readUInt32LE(offset + 4);

      if (chunkId === "fmt ") {
        // フォーマットチャンク
        // audioFormat = buffer.readUInt16LE(offset + 8);  // PCM = 1
        // numChannels = buffer.readUInt16LE(offset + 10);
        sampleRate = buffer.readUInt32LE(offset + 12);
        byteRate = buffer.readUInt32LE(offset + 16);
        // blockAlign = buffer.readUInt16LE(offset + 20);
        // bitsPerSample = buffer.readUInt16LE(offset + 22);
      } else if (chunkId === "data") {
        // データチャンク
        dataSize = chunkSize;
        break;
      }

      offset += 8 + chunkSize;
      // 奇数サイズの場合はパディング
      if (chunkSize % 2 !== 0) {
        offset += 1;
      }
    }

    if (byteRate === 0 || dataSize === 0) {
      console.warn(`警告: ${filePath} のヘッダー解析に失敗しました`);
      return null;
    }

    const duration = dataSize / byteRate;
    // 小数点以下2桁に丸める
    return Math.round(duration * 100) / 100;
  } catch (error) {
    console.warn(`警告: ${filePath} の読み込みに失敗しました:`, error);
    return null;
  }
}

/**
 * 音声ファイル名からキャラクターIDを抽出
 */
function extractSpeakerId(characterPart: string): string {
  // AI.VOICE2形式: "琴葉 葵(NV)_システム開発ラジオ" → "琴葉 葵"
  // VOICEBOX形式: "ずんだもん（ノーマル）" → "ずんだもん"

  let characterName = characterPart;

  // (NV)_プリセット名 を除去
  characterName = characterName.replace(/\(.*?\)_.*$/, "").trim();

  // （スタイル） を除去
  characterName = characterName.replace(/（.*?）$/, "").trim();

  // マッピングから検索
  for (const [name, id] of Object.entries(CHARACTER_TO_ID)) {
    if (characterName.includes(name)) {
      return id;
    }
  }

  // 見つからない場合は元の名前をそのまま返す
  return characterName.toLowerCase().replace(/\s+/g, "_");
}

/**
 * 音声ファイルをパース
 *
 * 対応形式:
 * - AI.VOICE2: 20260117-183446-001-琴葉 葵(NV)_システム開発ラジオ-これはテストだよ.wav
 * - VOICEBOX: 20260117-HHmmss-001-ずんだもん（ノーマル）-こんにちは.wav
 */
function parseAudioFilename(filename: string): AudioFile | null {
  // .wavを除去
  const baseName = filename.replace(/\.wav$/i, "");

  // パターン: {日付}-{時刻/HHmmss}-{連番}-{キャラ}-{テキスト}
  // 最初の3つのハイフン区切りは固定、残りはキャラとテキスト
  const parts = baseName.split("-");

  if (parts.length < 5) {
    return null;
  }

  const date = parts[0]; // 20260117
  const time = parts[1]; // 183446 or HHmmss
  const number = parts[2]; // 001

  // 連番が数字でなければスキップ
  if (!/^\d+$/.test(number)) {
    return null;
  }

  // 残りの部分からキャラとテキストを分離
  // キャラ名にハイフンが含まれる可能性があるため、最後のハイフンでテキストを分離
  const rest = parts.slice(3).join("-");

  // キャラとテキストの分離
  // AI.VOICE2: "琴葉 葵(NV)_システム開発ラジオ-これはテストだよ"
  // VOICEBOX: "ずんだもん（ノーマル）-こんにちは"
  let character: string;
  let text: string;

  // AI.VOICE2形式の検出（括弧とアンダースコアがある）
  const aiVoiceMatch = rest.match(/^(.+?\)_.+?)-(.+)$/);
  if (aiVoiceMatch) {
    character = aiVoiceMatch[1];
    text = aiVoiceMatch[2];
  } else {
    // VOICEBOX形式または単純な形式
    const voiceboxMatch = rest.match(/^(.+?）)-(.+)$/);
    if (voiceboxMatch) {
      character = voiceboxMatch[1];
      text = voiceboxMatch[2];
    } else {
      // 最後のハイフンで分割
      const lastHyphen = rest.lastIndexOf("-");
      if (lastHyphen === -1) {
        return null;
      }
      character = rest.substring(0, lastHyphen);
      text = rest.substring(lastHyphen + 1);
    }
  }

  // テキストから末尾の空白や省略記号を除去
  text = text.replace(/[… ]+$/, "").trim();

  const speakerId = extractSpeakerId(character);

  return {
    filename,
    number,
    character,
    speakerId,
    text,
    fullPath: "",
    localPath: "",
    durationInSeconds: 0,
  };
}

/**
 * public/audio/{episodeId}/ から音声ファイルを読み込み
 */
function loadAudioFiles(episodeId: string): AudioFile[] {
  const audioDir = path.join("public", "audio", episodeId);

  if (!fs.existsSync(audioDir)) {
    console.log(`音声フォルダが見つかりません: ${audioDir}`);
    console.log("音声ファイルなしでepisode.jsonを生成します。");
    return [];
  }

  const files = fs.readdirSync(audioDir);
  const audioFiles: AudioFile[] = [];

  for (const file of files) {
    if (!file.toLowerCase().endsWith(".wav")) {
      continue;
    }

    const parsed = parseAudioFilename(file);
    if (parsed) {
      parsed.fullPath = `/audio/${episodeId}/${file}`;
      parsed.localPath = path.join(audioDir, file);

      // WAVファイルから実際の長さを取得
      const duration = getWavDuration(parsed.localPath);
      if (duration !== null) {
        parsed.durationInSeconds = duration;
      } else {
        // 取得できなかった場合はテキストから推定
        parsed.durationInSeconds = estimateDuration(parsed.text);
      }

      audioFiles.push(parsed);
    }
  }

  // 連番でソート
  audioFiles.sort((a, b) => {
    const numA = parseInt(a.number, 10);
    const numB = parseInt(b.number, 10);
    return numA - numB;
  });

  return audioFiles;
}

/**
 * セクションの内容を抽出
 */
function extractSection(content: string, sectionName: string): string[] {
  const lines = content.split("\n");
  const result: string[] = [];
  let inSection = false;

  for (const line of lines) {
    const trimmed = line.trim();

    // セクション開始を検出
    if (trimmed.match(new RegExp(`^##\\s*${sectionName}\\s*$`, "i"))) {
      inSection = true;
      continue;
    }

    // 別のセクションが始まったら終了
    if (inSection && trimmed.match(/^##\s+/)) {
      break;
    }

    if (inSection && trimmed) {
      result.push(trimmed);
    }
  }

  return result;
}

/**
 * 設定セクションをパース
 */
function parseSettings(content: string): {
  episodeId?: string;
  resolution?: { width: number; height: number };
  fps?: number;
  backgroundColor?: string;
  backgroundImage?: string;
} {
  const lines = extractSection(content, "設定");
  const result: {
    episodeId?: string;
    resolution?: { width: number; height: number };
    fps?: number;
    backgroundColor?: string;
    backgroundImage?: string;
  } = {};

  for (const line of lines) {
    const match = line.match(/^[-*]?\s*(.+?)[：:]\s*(.+)$/);
    if (!match) continue;

    const key = match[1].trim();
    const value = match[2].trim();

    switch (key) {
      case "エピソードID":
        result.episodeId = value;
        break;
      case "解像度": {
        const resMatch = value.match(/(\d+)\s*[xX×]\s*(\d+)/);
        if (resMatch) {
          result.resolution = {
            width: parseInt(resMatch[1], 10),
            height: parseInt(resMatch[2], 10),
          };
        }
        break;
      }
      case "FPS":
        result.fps = parseInt(value, 10);
        break;
      case "背景色":
        result.backgroundColor = value;
        break;
      case "背景画像":
        result.backgroundImage = value;
        break;
    }
  }

  return result;
}

/**
 * 字幕設定セクションをパース
 */
function parseSubtitleConfig(content: string): SubtitleConfig | undefined {
  const lines = extractSection(content, "字幕設定");
  if (lines.length === 0) return undefined;

  const config: SubtitleConfig = {};

  for (const line of lines) {
    const match = line.match(/^[-*]?\s*(.+?)[：:]\s*(.+)$/);
    if (!match) continue;

    const key = match[1].trim();
    const value = match[2].trim();

    switch (key) {
      case "位置":
        config.position = value === "上" ? "top" : "bottom";
        break;
      case "下余白":
        config.paddingBottom = parseInt(value, 10);
        break;
      case "上余白":
        config.paddingTop = parseInt(value, 10);
        break;
      case "最大幅":
        config.maxWidth = value;
        break;
      case "背景色":
        config.backgroundColor = value;
        break;
      case "上下パディング":
        config.paddingVertical = parseInt(value, 10);
        break;
      case "左右パディング":
        config.paddingHorizontal = parseInt(value, 10);
        break;
      case "角丸":
        config.borderRadius = parseInt(value, 10);
        break;
      case "フォント":
        config.fontFamily = value;
        break;
      case "文字サイズ":
        config.fontSize = parseInt(value, 10);
        break;
      case "文字色":
        config.textColor = value;
        break;
      case "行の高さ":
        config.lineHeight = parseFloat(value);
        break;
      case "話者名表示":
        config.showSpeakerName = value === "あり";
        break;
      case "話者名サイズ":
        config.speakerFontSize = parseInt(value, 10);
        break;
      case "話者名余白":
        config.speakerMarginBottom = parseInt(value, 10);
        break;
    }
  }

  return Object.keys(config).length > 0 ? config : undefined;
}

/**
 * タイトル画面セクションをパース
 */
function parseTitleScreen(content: string): TitleScreen | undefined {
  const lines = extractSection(content, "タイトル画面");
  if (lines.length === 0) return undefined;

  const config: TitleScreen = {
    enabled: true,
    durationInSeconds: 3,
  };

  for (const line of lines) {
    const match = line.match(/^[-*]?\s*(.+?)[：:]\s*(.+)$/);
    if (!match) continue;

    const key = match[1].trim();
    const value = match[2].trim();

    switch (key) {
      case "表示":
        config.enabled = value === "あり";
        break;
      case "時間": {
        const timeMatch = value.match(/(\d+(?:\.\d+)?)/);
        if (timeMatch) {
          config.durationInSeconds = parseFloat(timeMatch[1]);
        }
        break;
      }
      case "サブタイトル":
        config.subtitle = value;
        break;
      case "背景画像":
        config.backgroundImage = value;
        break;
    }
  }

  return config;
}

/**
 * エンディングセクションをパース
 */
function parseEnding(content: string): Ending | undefined {
  const lines = extractSection(content, "エンディング");
  if (lines.length === 0) return undefined;

  const config: Ending = {
    enabled: true,
    durationInSeconds: 3,
    text: "ご視聴ありがとうございました",
  };

  for (const line of lines) {
    const match = line.match(/^[-*]?\s*(.+?)[：:]\s*(.+)$/);
    if (!match) continue;

    const key = match[1].trim();
    const value = match[2].trim();

    switch (key) {
      case "表示":
        config.enabled = value === "あり";
        break;
      case "時間": {
        const timeMatch = value.match(/(\d+(?:\.\d+)?)/);
        if (timeMatch) {
          config.durationInSeconds = parseFloat(timeMatch[1]);
        }
        break;
      }
      case "テキスト":
        config.text = value;
        break;
      case "背景画像":
        config.backgroundImage = value;
        break;
    }
  }

  return config;
}

/**
 * アニメーションセクションをパース
 *
 * 形式:
 * - アニメーション名: キャラ=aoi, 開始=001, 時間=0.5秒, x=-600→-200(spring), opacity=0→1(easeOut)
 */
function parseAnimations(content: string): Animation[] {
  const lines = extractSection(content, "アニメーション");
  const animations: Animation[] = [];

  for (const line of lines) {
    // コメント行をスキップ
    if (line.startsWith("#")) continue;

    // "- アニメーション名: パラメータ..." の形式をパース
    const mainMatch = line.match(/^[-*]?\s*(.+?)[：:]\s*(.+)$/);
    if (!mainMatch) continue;

    const animationId = mainMatch[1].trim();
    const params = mainMatch[2].trim();

    // パラメータをパース
    const animation: Animation = {
      id: animationId,
      target: { type: "character" },
      timing: { startLineId: "001" },
      properties: [],
    };

    // カンマ区切りでパラメータを分割（ただしカッコ内のカンマは除外）
    const paramParts = params.split(/,\s*(?![^()]*\))/);

    for (const part of paramParts) {
      const trimmedPart = part.trim();

      // ターゲット: キャラ=xxx または character=xxx
      const charMatch = trimmedPart.match(/^(?:キャラ|character)\s*=\s*(.+)$/i);
      if (charMatch) {
        animation.target = { type: "character", characterId: charMatch[1].trim() };
        continue;
      }

      // ターゲット: シーン画像=N または sceneImage=N
      const sceneMatch = trimmedPart.match(/^(?:シーン画像|sceneImage)\s*=\s*(\d+)$/i);
      if (sceneMatch) {
        animation.target = { type: "sceneImage", sceneImageIndex: parseInt(sceneMatch[1], 10) };
        continue;
      }

      // ターゲット: セリフ画像=xxx または lineImage=xxx
      const lineImgMatch = trimmedPart.match(/^(?:セリフ画像|lineImage)\s*=\s*(.+)$/i);
      if (lineImgMatch) {
        animation.target = { type: "lineImage", lineId: lineImgMatch[1].trim() };
        continue;
      }

      // タイミング: 開始=xxx または start=xxx
      const startMatch = trimmedPart.match(/^(?:開始|start)\s*=\s*(.+)$/i);
      if (startMatch) {
        animation.timing.startLineId = startMatch[1].trim();
        continue;
      }

      // タイミング: 終了=xxx または end=xxx
      const endMatch = trimmedPart.match(/^(?:終了|end)\s*=\s*(.+)$/i);
      if (endMatch) {
        animation.timing.endLineId = endMatch[1].trim();
        continue;
      }

      // タイミング: 時間=X秒 または duration=X
      const durationMatch = trimmedPart.match(/^(?:時間|duration)\s*=\s*(\d+(?:\.\d+)?)/i);
      if (durationMatch) {
        animation.timing.durationInSeconds = parseFloat(durationMatch[1]);
        continue;
      }

      // タイミング: オフセット=X秒 または offset=X
      const offsetMatch = trimmedPart.match(/^(?:オフセット|offset)\s*=\s*(\d+(?:\.\d+)?)/i);
      if (offsetMatch) {
        animation.timing.startOffset = parseFloat(offsetMatch[1]);
        continue;
      }

      // プロパティ: x=-600→-200(spring:damping=80,stiffness=150)
      const propMatch = trimmedPart.match(
        /^(x|y|scale|opacity|rotation)\s*=\s*(-?\d+(?:\.\d+)?)\s*[→>-]+\s*(-?\d+(?:\.\d+)?)(?:\((.+?)\))?$/i
      );
      if (propMatch) {
        const prop: PropertyAnimation = {
          property: propMatch[1].toLowerCase() as PropertyAnimation["property"],
          from: parseFloat(propMatch[2]),
          to: parseFloat(propMatch[3]),
        };

        // イージングとスプリング設定をパース
        if (propMatch[4]) {
          const easingPart = propMatch[4];

          // spring:damping=80,stiffness=150,mass=0.8 形式
          const springMatch = easingPart.match(/^spring(?::(.+))?$/i);
          if (springMatch) {
            prop.easing = "spring";
            if (springMatch[1]) {
              const springConfig: SpringConfig = {};
              const springParams = springMatch[1].split(",");
              for (const sp of springParams) {
                const [key, val] = sp.split("=").map((s) => s.trim());
                if (key === "damping") springConfig.damping = parseFloat(val);
                else if (key === "stiffness") springConfig.stiffness = parseFloat(val);
                else if (key === "mass") springConfig.mass = parseFloat(val);
              }
              if (Object.keys(springConfig).length > 0) {
                prop.springConfig = springConfig;
              }
            }
          } else {
            // 通常のイージング
            const easing = easingPart.toLowerCase();
            if (["linear", "easein", "easeout", "easeinout"].includes(easing)) {
              prop.easing = easing === "easein" ? "easeIn" :
                           easing === "easeout" ? "easeOut" :
                           easing === "easeinout" ? "easeInOut" : "linear";
            }
          }
        }

        animation.properties.push(prop);
      }
    }

    // プロパティが1つ以上あれば追加
    if (animation.properties.length > 0) {
      animations.push(animation);
    }
  }

  return animations;
}

/**
 * セリフ行から画像情報を抽出
 * 形式: [画像: /path/to/image.png, 位置: center, 拡大: 1.5]
 */
function parseLineImage(text: string): { cleanText: string; image?: Image } {
  const imageMatch = text.match(/\[画像[：:]\s*([^\],]+)(?:,\s*(.+?))?\]/);

  if (!imageMatch) {
    return { cleanText: text };
  }

  const cleanText = text.replace(/\s*\[画像[：:].*?\]/, "").trim();
  const image: Image = {
    src: imageMatch[1].trim(),
  };

  // 追加パラメータをパース
  if (imageMatch[2]) {
    const params = imageMatch[2].split(",");
    for (const param of params) {
      const [key, value] = param.split(/[：:]/).map((s) => s.trim());
      switch (key) {
        case "位置":
        case "position":
          if (["center", "left", "right", "background"].includes(value)) {
            image.position = value as Image["position"];
          }
          break;
        case "拡大":
        case "scale":
          image.scale = parseFloat(value);
          break;
        case "zIndex":
          image.zIndex = parseInt(value, 10);
          break;
      }
    }
  }

  return { cleanText, image };
}

/**
 * シーン画像のマーカーを検出してパース
 * [シーン画像開始: /path/to/image.png, 位置: center]
 * ...セリフ...
 * [シーン画像終了]
 */
interface SceneImageMarker {
  src: string;
  position?: "center" | "left" | "right" | "background";
  scale?: number;
  zIndex?: number;
  startLineIndex: number;
  endLineIndex: number;
}

function parseSceneImageMarkers(
  content: string
): { cleanContent: string; markers: SceneImageMarker[] } {
  const lines = content.split("\n");
  const markers: SceneImageMarker[] = [];
  let currentMarker: Partial<SceneImageMarker> | null = null;
  let lineCounter = 0;
  const cleanLines: string[] = [];

  for (const line of lines) {
    const trimmed = line.trim();

    // シーン画像開始マーカー
    const startMatch = trimmed.match(/^\[シーン画像開始[：:]\s*([^\],]+)(?:,\s*(.+?))?\]$/);
    if (startMatch) {
      currentMarker = {
        src: startMatch[1].trim(),
        startLineIndex: lineCounter,
      };

      // 追加パラメータをパース
      if (startMatch[2]) {
        const params = startMatch[2].split(",");
        for (const param of params) {
          const [key, value] = param.split(/[：:]/).map((s) => s.trim());
          switch (key) {
            case "位置":
            case "position":
              if (["center", "left", "right", "background"].includes(value)) {
                currentMarker.position = value as SceneImageMarker["position"];
              }
              break;
            case "拡大":
            case "scale":
              currentMarker.scale = parseFloat(value);
              break;
            case "zIndex":
              currentMarker.zIndex = parseInt(value, 10);
              break;
          }
        }
      }
      continue;
    }

    // シーン画像終了マーカー
    if (trimmed === "[シーン画像終了]" && currentMarker) {
      currentMarker.endLineIndex = lineCounter - 1;
      markers.push(currentMarker as SceneImageMarker);
      currentMarker = null;
      continue;
    }

    cleanLines.push(line);

    // セリフ行をカウント（有効な話者を持つ行のみ）
    const speakerPatterns = [
      /^[-*]\s*(.+?)[：:]\s*(.+)$/,
      /^(.+?)[：:]\s*(.+)$/,
      /^(.+?)「(.+?)」$/,
      /^(.+?)『(.+?)』$/,
    ];
    for (const pattern of speakerPatterns) {
      const match = trimmed.match(pattern);
      if (match) {
        const speakerRaw = match[1].trim();
        // SPEAKER_MAPに存在する話者のみカウント
        if (SPEAKER_MAP[speakerRaw]) {
          lineCounter++;
        }
        break;
      }
    }
  }

  return { cleanContent: cleanLines.join("\n"), markers };
}

/**
 * Markdownをパースしてセリフを抽出
 *
 * 対応フォーマット:
 *   - 葵: セリフ
 *   - 茜: セリフ
 *   葵「セリフ」
 *   茜「セリフ」
 */
function parseMarkdown(content: string): {
  title: string;
  lines: Array<{ speaker: string; text: string; image?: Image }>;
} {
  const lines: Array<{ speaker: string; text: string; image?: Image }> = [];
  const mdLines = content.split("\n");

  let title = "";

  // セリフパターン
  const patterns = [
    /^[-*]\s*(.+?)[：:]\s*(.+)$/, // - 葵: セリフ or - 葵：セリフ
    /^(.+?)[：:]\s*(.+)$/, // 葵: セリフ（箇条書きなし）
    /^(.+?)「(.+?)」$/, // 葵「セリフ」
    /^(.+?)『(.+?)』$/, // 葵『セリフ』
  ];

  for (const line of mdLines) {
    const trimmed = line.trim();

    // タイトル抽出（最初の # 見出し）
    if (!title && trimmed.startsWith("# ")) {
      title = trimmed.replace(/^#\s*/, "").trim();
      // エピソード番号を除去（例: "エピソード001: タイトル" → "タイトル"）
      title = title.replace(/^エピソード[^：:]+[：:]\s*/, "");
      continue;
    }

    // 空行・見出し・マーカー行はスキップ
    if (!trimmed || trimmed.startsWith("#") || trimmed.startsWith("[シーン画像")) {
      continue;
    }

    // パターンマッチング
    for (const pattern of patterns) {
      const match = trimmed.match(pattern);
      if (match) {
        const speakerRaw = match[1].trim();
        let text = match[2].trim();

        // 話者IDに変換
        const speaker = SPEAKER_MAP[speakerRaw];
        if (speaker && text) {
          // 画像情報を抽出
          const { cleanText, image } = parseLineImage(text);

          lines.push({ speaker, text: cleanText, image });
          break;
        }
      }
    }
  }

  return { title: title || "無題", lines };
}

/**
 * テキストのマッチングスコアを計算
 * スコアが高いほど良いマッチ
 */
function calculateMatchScore(scriptText: string, audioText: string): number {
  // 完全一致
  if (scriptText === audioText) {
    return 100;
  }

  // script.mdのテキストが音声ファイルのテキストを含む（音声が省略されている場合）
  if (scriptText.startsWith(audioText)) {
    return 90 + (audioText.length / scriptText.length) * 10;
  }

  // 音声ファイルのテキストがscript.mdのテキストを含む
  if (audioText.startsWith(scriptText)) {
    return 80 + (scriptText.length / audioText.length) * 10;
  }

  // 先頭N文字が一致
  const compareLength = Math.min(10, scriptText.length, audioText.length);
  const scriptStart = scriptText.substring(0, compareLength);
  const audioStart = audioText.substring(0, compareLength);

  if (scriptStart === audioStart) {
    return 70 + compareLength;
  }

  // 部分一致
  if (scriptText.includes(audioText) || audioText.includes(scriptText)) {
    return 50;
  }

  return 0;
}

/**
 * 台本のセリフと音声ファイルをマッチング（順序非依存）
 */
function matchLinesWithAudio(
  scriptLines: Array<{ speaker: string; text: string; image?: Image }>,
  audioFiles: AudioFile[],
  episodeId: string
): Line[] {
  const result: Line[] = [];

  if (audioFiles.length === 0) {
    // 音声ファイルがない場合は従来の形式で生成
    let lineCounter = 0;
    for (const scriptLine of scriptLines) {
      lineCounter++;
      const lineId = String(lineCounter).padStart(3, "0");
      const line: Line = {
        id: lineId,
        speaker: scriptLine.speaker,
        text: scriptLine.text,
        audio: `/audio/${episodeId}/${episodeId}_${scriptLine.speaker}_${lineId}.wav`,
        durationInSeconds: estimateDuration(scriptLine.text),
      };
      if (scriptLine.image) {
        line.image = scriptLine.image;
      }
      result.push(line);
    }
    return result;
  }

  // 使用済み音声ファイルを追跡
  const usedAudioFiles = new Set<string>();

  // 各台本セリフに対して最適な音声ファイルを探す（順序非依存）
  for (let i = 0; i < scriptLines.length; i++) {
    const scriptLine = scriptLines[i];
    const lineId = String(i + 1).padStart(3, "0");

    // 全ての未使用音声ファイルから最適なマッチを探す
    let bestMatch: AudioFile | null = null;
    let bestScore = 0;

    for (const audio of audioFiles) {
      // 既に使用済みならスキップ
      if (usedAudioFiles.has(audio.fullPath)) {
        continue;
      }

      // speakerが一致するか確認
      if (audio.speakerId !== scriptLine.speaker) {
        continue;
      }

      // テキストのマッチングスコアを計算
      const score = calculateMatchScore(scriptLine.text, audio.text);

      if (score > bestScore) {
        bestScore = score;
        bestMatch = audio;
      }
    }

    if (bestMatch && bestScore > 0) {
      usedAudioFiles.add(bestMatch.fullPath);
      const line: Line = {
        id: lineId,
        speaker: scriptLine.speaker,
        text: scriptLine.text,
        audio: bestMatch.fullPath,
        durationInSeconds: bestMatch.durationInSeconds,
      };
      if (scriptLine.image) {
        line.image = scriptLine.image;
      }
      result.push(line);
    } else {
      // マッチしない場合はプレースホルダー
      const line: Line = {
        id: lineId,
        speaker: scriptLine.speaker,
        text: scriptLine.text,
        audio: `/audio/${episodeId}/MISSING_${lineId}_${scriptLine.speaker}.wav`,
        durationInSeconds: estimateDuration(scriptLine.text),
      };
      if (scriptLine.image) {
        line.image = scriptLine.image;
      }
      result.push(line);
      console.warn(`警告: 音声ファイルが見つかりません - Line ${lineId}: ${scriptLine.text.substring(0, 20)}...`);
    }
  }

  return result;
}

/**
 * 音声ファイルのみからepisode.jsonを生成（script.mdなしの場合）
 */
function generateFromAudioOnly(audioFiles: AudioFile[], episodeId: string): Line[] {
  return audioFiles.map((audio, index) => ({
    id: String(index + 1).padStart(3, "0"),
    speaker: audio.speakerId,
    text: audio.text,
    audio: audio.fullPath,
    durationInSeconds: audio.durationInSeconds,
  }));
}

/**
 * シーン画像マーカーをSceneImage配列に変換
 */
function convertSceneImageMarkers(markers: SceneImageMarker[], lines: Line[]): SceneImage[] {
  return markers.map((marker) => {
    const startLineId = lines[marker.startLineIndex]?.id || "001";
    const endLineId = lines[marker.endLineIndex]?.id || startLineId;

    const sceneImage: SceneImage = {
      src: marker.src,
      startLineId,
      endLineId,
    };

    if (marker.position) sceneImage.position = marker.position;
    if (marker.scale !== undefined) sceneImage.scale = marker.scale;
    if (marker.zIndex !== undefined) sceneImage.zIndex = marker.zIndex;

    return sceneImage;
  });
}

/**
 * メイン処理
 */
function main() {
  const args = process.argv.slice(2);

  if (args.length === 0) {
    console.error("使い方: npx ts-node scripts/md-to-episode.ts <エピソードID>");
    console.error("例: npx ts-node scripts/md-to-episode.ts 001");
    process.exit(1);
  }

  const episodeId = args[0];
  const episodeDir = path.join("content", "episodes", episodeId);
  const scriptPath = path.join(episodeDir, "script.md");
  const outputPath = path.join(episodeDir, "episode.json");

  // ディレクトリがなければ作成
  if (!fs.existsSync(episodeDir)) {
    fs.mkdirSync(episodeDir, { recursive: true });
  }

  // 音声ファイルを読み込み
  const audioFiles = loadAudioFiles(episodeId);
  console.log(`音声ファイル: ${audioFiles.length}件検出`);

  let title = "無題";
  let lines: Line[];
  let sceneImages: SceneImage[] = [];
  let animations: Animation[] = [];
  let settings: ReturnType<typeof parseSettings> = {};
  let subtitleConfig: SubtitleConfig | undefined;
  let titleScreen: TitleScreen | undefined;
  let ending: Ending | undefined;

  // script.mdの存在確認
  if (fs.existsSync(scriptPath)) {
    // script.mdがある場合
    const rawContent = fs.readFileSync(scriptPath, "utf-8");

    // シーン画像マーカーを処理
    const { cleanContent, markers } = parseSceneImageMarkers(rawContent);

    // 各種セクションをパース
    settings = parseSettings(rawContent);
    subtitleConfig = parseSubtitleConfig(rawContent);
    titleScreen = parseTitleScreen(rawContent);
    ending = parseEnding(rawContent);
    animations = parseAnimations(rawContent);

    // セリフをパース
    const parsed = parseMarkdown(cleanContent);
    title = parsed.title;

    if (parsed.lines.length === 0) {
      console.error("警告: script.mdにセリフが見つかりませんでした");
      if (audioFiles.length > 0) {
        console.log("音声ファイルからepisode.jsonを生成します。");
        lines = generateFromAudioOnly(audioFiles, episodeId);
      } else {
        console.error("音声ファイルもありません。終了します。");
        process.exit(1);
      }
    } else {
      console.log(`台本セリフ: ${parsed.lines.length}件検出`);
      lines = matchLinesWithAudio(parsed.lines, audioFiles, episodeId);
    }

    // シーン画像マーカーを変換
    if (markers.length > 0) {
      sceneImages = convertSceneImageMarkers(markers, lines);
      console.log(`シーン画像: ${sceneImages.length}件検出`);
    }

    // アニメーション検出のログ
    if (animations.length > 0) {
      console.log(`アニメーション: ${animations.length}件検出`);
    }
  } else if (audioFiles.length > 0) {
    // script.mdがないが音声ファイルがある場合
    console.log(`${scriptPath} が見つかりません。音声ファイルからepisode.jsonを生成します。`);
    lines = generateFromAudioOnly(audioFiles, episodeId);
  } else {
    console.error(`エラー: ${scriptPath} も音声ファイルも見つかりません`);
    process.exit(1);
  }

  // Episode Specを生成
  const episodeSpec: EpisodeSpec = {
    meta: {
      episodeId: settings.episodeId || episodeId,
      title,
    },
    fps: settings.fps || 30,
    resolution: settings.resolution || {
      width: 1920,
      height: 1080,
    },
    lines,
  };

  // シーン画像を追加
  if (sceneImages.length > 0) {
    episodeSpec.sceneImages = sceneImages;
  }

  // タイトル画面を追加
  episodeSpec.titleScreen = titleScreen || {
    enabled: true,
    durationInSeconds: 3,
  };

  // エンディングを追加
  episodeSpec.ending = ending || {
    enabled: true,
    durationInSeconds: 3,
    text: "ご視聴ありがとうございました",
  };

  // スタイル設定を追加
  if (settings.backgroundColor || settings.backgroundImage || subtitleConfig) {
    const style: Style = {};
    if (settings.backgroundColor) style.backgroundColor = settings.backgroundColor;
    if (settings.backgroundImage) style.backgroundImage = settings.backgroundImage;
    if (subtitleConfig) style.subtitle = subtitleConfig;
    episodeSpec.style = style;
  }

  // アニメーションを追加
  if (animations.length > 0) {
    episodeSpec.animations = animations;
  }

  // JSONを出力
  fs.writeFileSync(outputPath, JSON.stringify(episodeSpec, null, 2), "utf-8");

  console.log("");
  console.log(`✓ ${outputPath} を生成しました`);
  console.log(`  タイトル: ${title}`);
  console.log(`  セリフ数: ${lines.length}`);

  // 音声ファイルの状況を表示
  const missingCount = lines.filter((l) => l.audio.includes("MISSING_")).length;
  if (missingCount > 0) {
    console.log(`  警告: ${missingCount}件の音声ファイルが見つかりませんでした`);
  }

  // 追加情報の表示
  if (sceneImages.length > 0) {
    console.log(`  シーン画像: ${sceneImages.length}件`);
  }
  if (animations.length > 0) {
    console.log(`  アニメーション: ${animations.length}件`);
  }
  if (subtitleConfig) {
    console.log(`  字幕設定: カスタム`);
  }

  console.log("");
  console.log("次のステップ:");
  if (audioFiles.length === 0) {
    console.log(`  1. 音声ファイルを public/audio/${episodeId}/ に配置`);
    console.log(`  2. npm run generate -- ${episodeId} を再実行`);
  } else {
    console.log(`  1. npm run dev でプレビュー確認`);
    console.log(`  2. npm run build:episode`);
  }
}

main();
