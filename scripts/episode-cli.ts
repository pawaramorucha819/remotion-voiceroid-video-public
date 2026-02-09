/**
 * エピソード操作用CLIヘルパー
 *
 * 使い方:
 *   npm run ep dev 003      → エピソード003のStudioを起動
 *   npm run ep build 003    → エピソード003の動画をレンダリング
 *   npm run ep still 003    → エピソード003のサムネイルを生成
 *   npm run ep generate 003 → エピソード003のepisode.jsonを生成
 */

import { execSync } from "child_process";
import * as fs from "fs";
import * as path from "path";

const EPISODES_DIR = "content/episodes";

function getAvailableEpisodes(): string[] {
  const episodesPath = path.join(process.cwd(), EPISODES_DIR);
  if (!fs.existsSync(episodesPath)) {
    return [];
  }
  return fs
    .readdirSync(episodesPath)
    .filter((name) => /^\d{3}$/.test(name))
    .sort();
}

function validateEpisodeId(id: string): boolean {
  return /^\d{3}$/.test(id);
}

function episodeExists(id: string): boolean {
  const episodePath = path.join(process.cwd(), EPISODES_DIR, id);
  return fs.existsSync(episodePath);
}

function run(command: string) {
  console.log(`> ${command}\n`);
  execSync(command, { stdio: "inherit", shell: "cmd.exe" });
}

function main() {
  const args = process.argv.slice(2);

  if (args.length === 0) {
    showHelp();
    process.exit(0);
  }

  const command = args[0];
  const episodeId = args[1];

  // listコマンドは特別扱い
  if (command === "list") {
    const episodes = getAvailableEpisodes();
    if (episodes.length === 0) {
      console.log("エピソードが見つかりません。");
    } else {
      console.log("利用可能なエピソード:");
      episodes.forEach((ep) => {
        const jsonPath = path.join(EPISODES_DIR, ep, "episode.json");
        const hasJson = fs.existsSync(jsonPath) ? "✓" : "✗";
        console.log(`  ${ep} [episode.json: ${hasJson}]`);
      });
    }
    return;
  }

  // その他のコマンドはエピソードIDが必要
  if (!episodeId) {
    console.error(`エラー: エピソードIDを指定してください`);
    console.error(`例: npm run ep ${command} 003`);
    process.exit(1);
  }

  if (!validateEpisodeId(episodeId)) {
    console.error(`エラー: エピソードIDは3桁の数字で指定してください (例: 001, 002, 003)`);
    process.exit(1);
  }

  const propsPath = `./content/episodes/${episodeId}/episode.json`;
  const outputVideo = `out/${episodeId}.mp4`;
  const outputThumbnail = `out/${episodeId}_thumbnail.png`;

  switch (command) {
    case "dev":
      if (!fs.existsSync(propsPath)) {
        console.error(`エラー: ${propsPath} が見つかりません`);
        console.error(`先に npm run ep generate ${episodeId} を実行してください`);
        process.exit(1);
      }
      run(`npx remotion studio src/index.ts --props=${propsPath}`);
      break;

    case "build":
      if (!fs.existsSync(propsPath)) {
        console.error(`エラー: ${propsPath} が見つかりません`);
        console.error(`先に npm run ep generate ${episodeId} を実行してください`);
        process.exit(1);
      }
      run(`npx remotion render src/index.ts Episode ${outputVideo} --props=${propsPath}`);
      break;

    case "still":
      if (!fs.existsSync(propsPath)) {
        console.error(`エラー: ${propsPath} が見つかりません`);
        console.error(`先に npm run ep generate ${episodeId} を実行してください`);
        process.exit(1);
      }
      run(`npx remotion still src/index.ts Episode ${outputThumbnail} --props=${propsPath}`);
      break;

    case "generate":
      run(`npx ts-node --compilerOptions {\\"module\\":\\"CommonJS\\"} scripts/md-to-episode.ts ${episodeId}`);
      break;

    default:
      console.error(`エラー: 不明なコマンド '${command}'`);
      showHelp();
      process.exit(1);
  }
}

function showHelp() {
  console.log(`
エピソード操作CLI

使い方:
  npm run ep <command> <episodeId>

コマンド:
  dev <id>       Remotion Studioを起動 (プレビュー)
  build <id>     動画をレンダリング (out/<id>.mp4)
  still <id>     サムネイルを生成 (out/<id>_thumbnail.png)
  generate <id>  episode.jsonを生成
  list           利用可能なエピソード一覧を表示

例:
  npm run ep dev 003       # エピソード003のプレビュー
  npm run ep build 003     # エピソード003の動画を生成
  npm run ep generate 003  # エピソード003のJSONを生成
  npm run ep list          # エピソード一覧
`);
}

main();
