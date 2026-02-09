/**
 * テンプレートCLI
 *
 * 使い方:
 *   npm run template list                              - テンプレート一覧を表示
 *   npm run template show <type> <name>                - テンプレートの内容を表示
 *   npm run template apply <episodeId> [options]       - テンプレートを適用して新規エピソード作成
 *   npm run template create <episodeId> --from=<name>  - 完全テンプレートから作成
 *   npm run template save <episodeId> --name=<name>    - 現在のエピソードをテンプレートとして保存
 */

import * as fs from "fs";
import * as path from "path";

// パス設定
const TEMPLATES_DIR = path.join(__dirname, "..", "templates");
const CONTENT_DIR = path.join(__dirname, "..", "content", "episodes");

// テンプレートタイプ
type TemplateType = "styles" | "characters" | "animations" | "full";

// テンプレート情報
interface TemplateInfo {
  type: TemplateType;
  name: string;
  filePath: string;
  data: {
    name: string;
    description: string;
    [key: string]: unknown;
  };
}

// テンプレートを読み込む
function loadTemplates(type?: TemplateType): TemplateInfo[] {
  const templates: TemplateInfo[] = [];
  const types: TemplateType[] = type
    ? [type]
    : ["styles", "characters", "animations", "full"];

  for (const t of types) {
    const dir = path.join(TEMPLATES_DIR, t);
    if (!fs.existsSync(dir)) continue;

    const files = fs.readdirSync(dir).filter((f) => f.endsWith(".json"));
    for (const file of files) {
      const filePath = path.join(dir, file);
      try {
        const data = JSON.parse(fs.readFileSync(filePath, "utf8"));
        templates.push({
          type: t,
          name: file.replace(".json", ""),
          filePath,
          data,
        });
      } catch (e) {
        console.error(`Error loading template ${filePath}:`, e);
      }
    }
  }

  return templates;
}

// テンプレート一覧を表示
function listTemplates(): void {
  console.log("\n📁 テンプレート一覧\n");

  const types: TemplateType[] = ["styles", "characters", "animations", "full"];
  const typeNames: Record<TemplateType, string> = {
    styles: "スタイル",
    characters: "キャラクター",
    animations: "アニメーション",
    full: "完全テンプレート",
  };

  for (const type of types) {
    const templates = loadTemplates(type);
    if (templates.length === 0) continue;

    console.log(`━━━ ${typeNames[type]} ━━━`);
    for (const t of templates) {
      console.log(`  ${t.name}`);
      console.log(`    ${t.data.description || "(説明なし)"}`);
    }
    console.log();
  }
}

// テンプレートの詳細を表示
function showTemplate(type: TemplateType, name: string): void {
  const filePath = path.join(TEMPLATES_DIR, type, `${name}.json`);
  if (!fs.existsSync(filePath)) {
    console.error(`❌ テンプレートが見つかりません: ${type}/${name}`);
    process.exit(1);
  }

  const data = JSON.parse(fs.readFileSync(filePath, "utf8"));
  console.log(`\n📄 ${type}/${name}\n`);
  console.log(JSON.stringify(data, null, 2));
}

// テンプレートを適用
function applyTemplates(
  episodeId: string,
  options: {
    style?: string;
    characters?: string;
    animations?: string;
    title?: string;
  }
): void {
  const episodeDir = path.join(CONTENT_DIR, episodeId);
  const episodePath = path.join(episodeDir, "episode.json");

  // ベースとなるepisode.jsonを読み込むか新規作成
  let episode: Record<string, unknown>;
  if (fs.existsSync(episodePath)) {
    episode = JSON.parse(fs.readFileSync(episodePath, "utf8"));
    console.log(`📖 既存のepisode.jsonを読み込みました`);
  } else {
    // 新規作成
    if (!fs.existsSync(episodeDir)) {
      fs.mkdirSync(episodeDir, { recursive: true });
    }
    episode = {
      meta: {
        episodeId,
        title: options.title || `エピソード${episodeId}`,
      },
      fps: 30,
      resolution: {
        width: 1920,
        height: 1080,
      },
      lines: [],
    };
    console.log(`📝 新規episode.jsonを作成します`);
  }

  // スタイルテンプレートを適用
  if (options.style) {
    const stylePath = path.join(TEMPLATES_DIR, "styles", `${options.style}.json`);
    if (fs.existsSync(stylePath)) {
      const styleData = JSON.parse(fs.readFileSync(stylePath, "utf8"));
      if (styleData.style) {
        episode.style = styleData.style;
        console.log(`✓ スタイル "${options.style}" を適用`);
      }
      if (styleData.titleScreen) {
        episode.titleScreen = styleData.titleScreen;
      }
      if (styleData.ending) {
        episode.ending = styleData.ending;
      }
    } else {
      console.error(`⚠️ スタイルテンプレートが見つかりません: ${options.style}`);
    }
  }

  // キャラクターテンプレートを適用
  if (options.characters) {
    const charPath = path.join(TEMPLATES_DIR, "characters", `${options.characters}.json`);
    if (fs.existsSync(charPath)) {
      const charData = JSON.parse(fs.readFileSync(charPath, "utf8"));
      if (charData.characters) {
        episode.characters = charData.characters;
        console.log(`✓ キャラクター "${options.characters}" を適用`);
      }
    } else {
      console.error(`⚠️ キャラクターテンプレートが見つかりません: ${options.characters}`);
    }
  }

  // アニメーションテンプレートを適用（変数は後で手動置換が必要）
  if (options.animations) {
    const animPath = path.join(TEMPLATES_DIR, "animations", `${options.animations}.json`);
    if (fs.existsSync(animPath)) {
      const animData = JSON.parse(fs.readFileSync(animPath, "utf8"));
      if (animData.animations) {
        episode.animations = animData.animations;
        console.log(`✓ アニメーション "${options.animations}" を適用`);
        console.log(`  ⚠️ 変数（{{...}}）は手動で置換してください`);
      }
    } else {
      console.error(`⚠️ アニメーションテンプレートが見つかりません: ${options.animations}`);
    }
  }

  // 保存
  fs.writeFileSync(episodePath, JSON.stringify(episode, null, 2));
  console.log(`\n✅ ${episodePath} に保存しました`);
}

// 完全テンプレートから作成
function createFromTemplate(
  episodeId: string,
  templateName: string,
  title?: string
): void {
  const templatePath = path.join(TEMPLATES_DIR, "full", `${templateName}.json`);
  if (!fs.existsSync(templatePath)) {
    console.error(`❌ テンプレートが見つかりません: full/${templateName}`);
    process.exit(1);
  }

  const template = JSON.parse(fs.readFileSync(templatePath, "utf8"));

  // 変数を置換
  let jsonStr = JSON.stringify(template, null, 2);
  jsonStr = jsonStr.replace(/\{\{episodeId\}\}/g, episodeId);
  jsonStr = jsonStr.replace(/\{\{title\}\}/g, title || `エピソード${episodeId}`);

  const episode = JSON.parse(jsonStr);

  // 保存
  const episodeDir = path.join(CONTENT_DIR, episodeId);
  if (!fs.existsSync(episodeDir)) {
    fs.mkdirSync(episodeDir, { recursive: true });
  }

  const episodePath = path.join(episodeDir, "episode.json");
  fs.writeFileSync(episodePath, JSON.stringify(episode, null, 2));

  console.log(`✅ ${episodePath} を作成しました`);
  console.log(`   テンプレート: ${templateName}`);
  console.log(`   タイトル: ${episode.meta?.title || "(未設定)"}`);
}

// 現在のエピソードをテンプレートとして保存
function saveAsTemplate(
  episodeId: string,
  templateName: string,
  templateType: "styles" | "characters" | "full",
  description?: string
): void {
  const episodePath = path.join(CONTENT_DIR, episodeId, "episode.json");
  if (!fs.existsSync(episodePath)) {
    console.error(`❌ エピソードが見つかりません: ${episodeId}`);
    process.exit(1);
  }

  const episode = JSON.parse(fs.readFileSync(episodePath, "utf8"));
  let template: Record<string, unknown>;

  switch (templateType) {
    case "styles":
      template = {
        name: templateName,
        description: description || `${episodeId}から作成`,
        style: episode.style,
        titleScreen: episode.titleScreen,
        ending: episode.ending,
      };
      break;
    case "characters":
      template = {
        name: templateName,
        description: description || `${episodeId}から作成`,
        characters: episode.characters,
      };
      break;
    case "full":
      // linesを空にして保存
      template = {
        ...episode,
        name: templateName,
        description: description || `${episodeId}から作成`,
        meta: {
          episodeId: "{{episodeId}}",
          title: "{{title}}",
        },
        lines: [],
      };
      break;
    default:
      console.error(`❌ 不明なタイプ: ${templateType}`);
      process.exit(1);
  }

  const templateDir = path.join(TEMPLATES_DIR, templateType);
  if (!fs.existsSync(templateDir)) {
    fs.mkdirSync(templateDir, { recursive: true });
  }

  const templatePath = path.join(templateDir, `${templateName}.json`);
  fs.writeFileSync(templatePath, JSON.stringify(template, null, 2));

  console.log(`✅ テンプレートを保存しました: ${templatePath}`);
}

// 引数パース
function parseArgs(): {
  command: string;
  args: string[];
  options: Record<string, string>;
} {
  const args = process.argv.slice(2);
  const command = args[0] || "list";
  const positionalArgs: string[] = [];
  const options: Record<string, string> = {};

  for (let i = 1; i < args.length; i++) {
    const arg = args[i];
    if (arg.startsWith("--")) {
      const [key, value] = arg.slice(2).split("=");
      options[key] = value || "true";
    } else {
      positionalArgs.push(arg);
    }
  }

  return { command, args: positionalArgs, options };
}

// メイン
function main(): void {
  const { command, args, options } = parseArgs();

  switch (command) {
    case "list":
      listTemplates();
      break;

    case "show":
      if (args.length < 2) {
        console.error("Usage: npm run template show <type> <name>");
        console.error("Types: styles, characters, animations, full");
        process.exit(1);
      }
      showTemplate(args[0] as TemplateType, args[1]);
      break;

    case "apply":
      if (args.length < 1) {
        console.error("Usage: npm run template apply <episodeId> [--style=xxx] [--characters=xxx] [--animations=xxx]");
        process.exit(1);
      }
      applyTemplates(args[0], {
        style: options.style,
        characters: options.characters,
        animations: options.animations,
        title: options.title,
      });
      break;

    case "create":
      if (args.length < 1 || !options.from) {
        console.error("Usage: npm run template create <episodeId> --from=<templateName> [--title=xxx]");
        process.exit(1);
      }
      createFromTemplate(args[0], options.from, options.title);
      break;

    case "save":
      if (args.length < 1 || !options.name) {
        console.error("Usage: npm run template save <episodeId> --name=<templateName> [--type=styles|characters|full] [--description=xxx]");
        process.exit(1);
      }
      saveAsTemplate(
        args[0],
        options.name,
        (options.type as "styles" | "characters" | "full") || "full",
        options.description
      );
      break;

    default:
      console.log(`
テンプレートCLI

使い方:
  npm run template list                                    テンプレート一覧を表示
  npm run template show <type> <name>                      テンプレートの内容を表示
  npm run template apply <episodeId> [options]             テンプレートを適用
  npm run template create <episodeId> --from=<name>        完全テンプレートから作成
  npm run template save <episodeId> --name=<name>          テンプレートとして保存

オプション:
  --style=<name>        スタイルテンプレートを適用
  --characters=<name>   キャラクターテンプレートを適用
  --animations=<name>   アニメーションテンプレートを適用
  --title=<title>       タイトルを指定
  --type=<type>         保存時のタイプ（styles, characters, full）
  --description=<desc>  テンプレートの説明

例:
  npm run template list
  npm run template apply 005 --style=tech-channel --characters=aoi-akane
  npm run template create 006 --from=voiceroid-standard --title="新しいエピソード"
  npm run template save 001 --name=my-template --type=full
`);
  }
}

main();
