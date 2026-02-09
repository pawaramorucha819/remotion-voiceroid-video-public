/**
 * バッチレンダリングCLI
 *
 * 使い方:
 *   npm run batch                              - ヘルプ表示
 *   npm run batch all                          - 全エピソードをレンダリング
 *   npm run batch 001 002 003                  - 指定エピソードをレンダリング
 *   npm run batch 001-010                      - 範囲指定でレンダリング
 *   npm run batch all --parallel=4             - 並列数を指定
 *   npm run batch all --with-thumbnail         - サムネイルも生成
 *   npm run batch all --dry-run                - ドライラン
 *   npm run batch all --continue-on-error      - エラー時も継続
 */

import { spawn, ChildProcess } from "child_process";
import * as fs from "fs";
import * as path from "path";

// パス設定
const CONTENT_DIR = path.join(__dirname, "..", "content", "episodes");
const OUTPUT_DIR = path.join(__dirname, "..", "out");
const SRC_INDEX = path.join(__dirname, "..", "src", "index.ts");

// レンダリング結果
interface RenderResult {
  episodeId: string;
  title: string;
  success: boolean;
  outputPath?: string;
  thumbnailPath?: string;
  error?: string;
  durationMs: number;
}

// バッチ設定
interface BatchConfig {
  episodes: string[];
  parallel: number;
  withThumbnail: boolean;
  continueOnError: boolean;
  dryRun: boolean;
  outputDir: string;
}

// 進捗状態
interface ProgressState {
  total: number;
  completed: number;
  failed: number;
  inProgress: string[];
  startTime: number;
}

// 利用可能なエピソードを取得
function getAvailableEpisodes(): string[] {
  if (!fs.existsSync(CONTENT_DIR)) {
    return [];
  }

  return fs
    .readdirSync(CONTENT_DIR)
    .filter((dir) => {
      const episodePath = path.join(CONTENT_DIR, dir, "episode.json");
      return fs.existsSync(episodePath);
    })
    .sort();
}

// エピソード範囲を展開（例: "001-005" → ["001", "002", "003", "004", "005"]）
function expandRange(range: string): string[] {
  const match = range.match(/^(\d+)-(\d+)$/);
  if (!match) return [range];

  const start = parseInt(match[1], 10);
  const end = parseInt(match[2], 10);
  const width = match[1].length;

  const episodes: string[] = [];
  for (let i = start; i <= end; i++) {
    episodes.push(i.toString().padStart(width, "0"));
  }
  return episodes;
}

// エピソードのタイトルを取得
function getEpisodeTitle(episodeId: string): string {
  const episodePath = path.join(CONTENT_DIR, episodeId, "episode.json");
  try {
    const data = JSON.parse(fs.readFileSync(episodePath, "utf8"));
    return data.meta?.title || "(タイトルなし)";
  } catch {
    return "(読み込みエラー)";
  }
}

// 進捗バーを描画
function drawProgressBar(progress: number, width: number = 40): string {
  const filled = Math.round(progress * width);
  const empty = width - filled;
  return "█".repeat(filled) + "░".repeat(empty);
}

// 時間をフォーマット
function formatDuration(ms: number): string {
  const seconds = Math.floor(ms / 1000);
  const minutes = Math.floor(seconds / 60);
  const hours = Math.floor(minutes / 60);

  if (hours > 0) {
    return `${hours}:${(minutes % 60).toString().padStart(2, "0")}:${(seconds % 60).toString().padStart(2, "0")}`;
  }
  return `${minutes.toString().padStart(2, "0")}:${(seconds % 60).toString().padStart(2, "0")}`;
}

// 進捗を表示
function displayProgress(state: ProgressState, results: RenderResult[]): void {
  // 画面クリア（ANSIエスケープ）
  process.stdout.write("\x1b[2J\x1b[H");

  console.log("🎬 バッチレンダリング");
  console.log("━".repeat(60));
  console.log();

  // 各エピソードの状態を表示
  for (const result of results) {
    const status = result.success
      ? "✓"
      : result.error
        ? "✗"
        : state.inProgress.includes(result.episodeId)
          ? "🔄"
          : "⏳";

    const progress = result.success || result.error ? 1 : 0;
    const bar = result.success || result.error
      ? drawProgressBar(progress, 30)
      : state.inProgress.includes(result.episodeId)
        ? "処理中..."
        : "待機中";

    const duration = result.durationMs > 0 ? ` (${formatDuration(result.durationMs)})` : "";

    console.log(`[${result.episodeId}] ${result.title.slice(0, 20).padEnd(20)} ${status}`);
    console.log(`  ${bar}${duration}`);
    if (result.error) {
      console.log(`  ❌ ${result.error}`);
    }
  }

  console.log();
  console.log("━".repeat(60));

  // サマリー
  const elapsed = Date.now() - state.startTime;
  const avgTime = state.completed > 0 ? elapsed / state.completed : 0;
  const remaining = state.total - state.completed - state.failed;
  const estimatedRemaining = avgTime * remaining;

  console.log(
    `完了: ${state.completed}/${state.total}  失敗: ${state.failed}  残り: ${remaining}`
  );
  console.log(
    `経過時間: ${formatDuration(elapsed)}  推定残り時間: ${remaining > 0 ? formatDuration(estimatedRemaining) : "--:--"}`
  );
}

// Remotionレンダリングを実行
function runRemotion(
  episodeId: string,
  outputPath: string,
  isStill: boolean = false
): Promise<{ success: boolean; error?: string }> {
  return new Promise((resolve) => {
    const episodePath = path.join(CONTENT_DIR, episodeId, "episode.json");
    const args = isStill
      ? [
          "remotion",
          "still",
          SRC_INDEX,
          "Episode",
          outputPath,
          `--props=${episodePath}`,
        ]
      : [
          "remotion",
          "render",
          SRC_INDEX,
          "Episode",
          outputPath,
          `--props=${episodePath}`,
        ];

    const child: ChildProcess = spawn("npx", args, {
      shell: true,
      stdio: ["ignore", "pipe", "pipe"],
    });

    let stderr = "";

    child.stderr?.on("data", (data) => {
      stderr += data.toString();
    });

    child.on("close", (code) => {
      if (code === 0) {
        resolve({ success: true });
      } else {
        resolve({
          success: false,
          error: stderr.split("\n").slice(-5).join(" ").slice(0, 100),
        });
      }
    });

    child.on("error", (err) => {
      resolve({ success: false, error: err.message });
    });
  });
}

// 単一エピソードをレンダリング
async function renderEpisode(
  episodeId: string,
  config: BatchConfig
): Promise<RenderResult> {
  const startTime = Date.now();
  const title = getEpisodeTitle(episodeId);
  const outputPath = path.join(config.outputDir, `${episodeId}.mp4`);
  const thumbnailPath = path.join(config.outputDir, `${episodeId}_thumbnail.png`);

  // ドライラン
  if (config.dryRun) {
    return {
      episodeId,
      title,
      success: true,
      outputPath,
      thumbnailPath: config.withThumbnail ? thumbnailPath : undefined,
      durationMs: 0,
    };
  }

  // 動画レンダリング
  const videoResult = await runRemotion(episodeId, outputPath);
  if (!videoResult.success) {
    return {
      episodeId,
      title,
      success: false,
      error: videoResult.error,
      durationMs: Date.now() - startTime,
    };
  }

  // サムネイル生成
  let thumbnailGenerated = false;
  if (config.withThumbnail) {
    const thumbResult = await runRemotion(episodeId, thumbnailPath, true);
    thumbnailGenerated = thumbResult.success;
  }

  return {
    episodeId,
    title,
    success: true,
    outputPath,
    thumbnailPath: thumbnailGenerated ? thumbnailPath : undefined,
    durationMs: Date.now() - startTime,
  };
}

// バッチレンダリングを実行
async function batchRender(config: BatchConfig): Promise<RenderResult[]> {
  const results: RenderResult[] = config.episodes.map((id) => ({
    episodeId: id,
    title: getEpisodeTitle(id),
    success: false,
    durationMs: 0,
  }));

  const state: ProgressState = {
    total: config.episodes.length,
    completed: 0,
    failed: 0,
    inProgress: [],
    startTime: Date.now(),
  };

  // 出力ディレクトリ作成
  if (!fs.existsSync(config.outputDir)) {
    fs.mkdirSync(config.outputDir, { recursive: true });
  }

  // ドライランの場合は即座に結果を返す
  if (config.dryRun) {
    console.log("\n🔍 ドライラン - 以下のエピソードがレンダリング対象です:\n");
    for (const id of config.episodes) {
      console.log(`  [${id}] ${getEpisodeTitle(id)}`);
    }
    console.log(`\n合計: ${config.episodes.length} エピソード`);
    console.log(`並列数: ${config.parallel}`);
    console.log(`サムネイル: ${config.withThumbnail ? "生成する" : "生成しない"}`);
    console.log(`出力先: ${config.outputDir}`);
    return results;
  }

  // キューとアクティブタスク管理
  const queue = [...config.episodes];
  const activePromises: Map<string, Promise<RenderResult>> = new Map();

  // 進捗表示を開始
  const displayInterval = setInterval(() => {
    displayProgress(state, results);
  }, 500);

  try {
    while (queue.length > 0 || activePromises.size > 0) {
      // 並列数まで追加
      while (activePromises.size < config.parallel && queue.length > 0) {
        const episodeId = queue.shift()!;
        state.inProgress.push(episodeId);

        const promise = renderEpisode(episodeId, config).then((result) => {
          // 結果を更新
          const idx = results.findIndex((r) => r.episodeId === episodeId);
          if (idx !== -1) {
            results[idx] = result;
          }

          // 状態更新
          state.inProgress = state.inProgress.filter((id) => id !== episodeId);
          if (result.success) {
            state.completed++;
          } else {
            state.failed++;
            if (!config.continueOnError) {
              throw new Error(`レンダリング失敗: ${episodeId}`);
            }
          }

          activePromises.delete(episodeId);
          return result;
        });

        activePromises.set(episodeId, promise);
      }

      // いずれかの完了を待つ
      if (activePromises.size > 0) {
        await Promise.race(activePromises.values());
      }
    }
  } finally {
    clearInterval(displayInterval);
  }

  // 最終結果を表示
  displayProgress(state, results);

  return results;
}

// レポートを生成
function generateReport(results: RenderResult[], config: BatchConfig): void {
  const reportPath = path.join(
    config.outputDir,
    `batch-report-${new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19)}.json`
  );

  const report = {
    timestamp: new Date().toISOString(),
    config: {
      parallel: config.parallel,
      withThumbnail: config.withThumbnail,
      continueOnError: config.continueOnError,
      episodes: config.episodes,
    },
    results,
    summary: {
      total: results.length,
      success: results.filter((r) => r.success).length,
      failed: results.filter((r) => !r.success).length,
      totalDurationMs: results.reduce((sum, r) => sum + r.durationMs, 0),
    },
  };

  fs.writeFileSync(reportPath, JSON.stringify(report, null, 2));
  console.log(`\n📊 レポート: ${reportPath}`);
}

// 引数パース
function parseArgs(): BatchConfig {
  const args = process.argv.slice(2);

  // デフォルト設定
  const config: BatchConfig = {
    episodes: [],
    parallel: 2,
    withThumbnail: false,
    continueOnError: false,
    dryRun: false,
    outputDir: OUTPUT_DIR,
  };

  const positionalArgs: string[] = [];

  for (const arg of args) {
    if (arg.startsWith("--")) {
      const [key, value] = arg.slice(2).split("=");
      switch (key) {
        case "parallel":
          config.parallel = parseInt(value, 10) || 2;
          break;
        case "with-thumbnail":
          config.withThumbnail = true;
          break;
        case "continue-on-error":
          config.continueOnError = true;
          break;
        case "dry-run":
          config.dryRun = true;
          break;
        case "output":
          config.outputDir = value;
          break;
      }
    } else {
      positionalArgs.push(arg);
    }
  }

  // エピソードリスト構築
  if (positionalArgs.length === 0 || positionalArgs[0] === "help") {
    // ヘルプを表示
    return config;
  }

  if (positionalArgs[0] === "all") {
    config.episodes = getAvailableEpisodes();
  } else {
    // 各引数を処理（範囲展開）
    for (const arg of positionalArgs) {
      config.episodes.push(...expandRange(arg));
    }

    // 重複除去＆存在確認
    const available = new Set(getAvailableEpisodes());
    config.episodes = [...new Set(config.episodes)].filter((id) => {
      if (!available.has(id)) {
        console.warn(`⚠️ エピソード ${id} が見つかりません（スキップ）`);
        return false;
      }
      return true;
    });
  }

  return config;
}

// ヘルプを表示
function showHelp(): void {
  console.log(`
バッチレンダリングCLI

使い方:
  npm run batch all                       全エピソードをレンダリング
  npm run batch 001 002 003               指定エピソードをレンダリング
  npm run batch 001-010                   範囲指定でレンダリング
  npm run batch all -- --parallel=4       並列数を指定（デフォルト: 2）
  npm run batch all -- --with-thumbnail   サムネイルも生成
  npm run batch all -- --dry-run          ドライラン（実行せず対象確認）
  npm run batch all -- --continue-on-error エラー時も継続

オプション:
  --parallel=<n>        並列実行数（デフォルト: 2）
  --with-thumbnail      サムネイルも生成
  --continue-on-error   エラー時も継続
  --dry-run             ドライラン
  --output=<path>       出力ディレクトリ

例:
  npm run batch all -- --parallel=4 --with-thumbnail
  npm run batch 001-005 -- --dry-run
`);

  // 利用可能なエピソード一覧
  const episodes = getAvailableEpisodes();
  if (episodes.length > 0) {
    console.log("利用可能なエピソード:");
    for (const id of episodes) {
      console.log(`  [${id}] ${getEpisodeTitle(id)}`);
    }
  }
}

// メイン
async function main(): Promise<void> {
  const config = parseArgs();

  if (config.episodes.length === 0) {
    showHelp();
    return;
  }

  console.log(`\n🎬 バッチレンダリング開始`);
  console.log(`   エピソード数: ${config.episodes.length}`);
  console.log(`   並列数: ${config.parallel}`);
  console.log(`   サムネイル: ${config.withThumbnail ? "生成する" : "生成しない"}`);
  console.log(`   出力先: ${config.outputDir}`);
  console.log();

  const results = await batchRender(config);

  // レポート生成（ドライラン以外）
  if (!config.dryRun) {
    generateReport(results, config);
  }

  // 終了
  const failed = results.filter((r) => !r.success).length;
  if (failed > 0) {
    console.log(`\n⚠️ ${failed}件のエピソードでエラーが発生しました`);
    process.exit(1);
  } else {
    console.log(`\n✅ すべてのレンダリングが完了しました`);
  }
}

main().catch((err) => {
  console.error("エラー:", err.message);
  process.exit(1);
});
