#!/usr/bin/env node
/**
 * apply-expressions.js - エピソードJSONにキャラクター表情を適用するスクリプト
 *
 * 使い方:
 *   node scripts/apply-expressions.js <episodeId> [options]
 *
 * オプション:
 *   --auto          セリフ内容から自動で表情を推測して適用（既存設定はスキップ）
 *   --overwrite     既存の表情設定も上書きする（--autoと併用）
 *   --clear         既存の表情設定をクリア
 *   --dry-run       変更をプレビューのみ（保存しない）
 *
 * 例:
 *   node scripts/apply-expressions.js 005 --auto
 *   node scripts/apply-expressions.js SIer01 --auto --overwrite
 *   node scripts/apply-expressions.js 005 --auto --dry-run
 *   node scripts/apply-expressions.js 005 --clear
 */

const fs = require('fs');
const path = require('path');

// Parse arguments
const args = process.argv.slice(2);
const episodeId = args.find(a => !a.startsWith('--'));

if (!episodeId) {
  console.log('Usage: node scripts/apply-expressions.js <episodeId> [--auto] [--overwrite] [--clear] [--dry-run]');
  console.log('\nExamples:');
  console.log('  node scripts/apply-expressions.js 005 --auto');
  console.log('  node scripts/apply-expressions.js SIer01 --auto --overwrite');
  console.log('  node scripts/apply-expressions.js 005 --auto --dry-run');
  console.log('  node scripts/apply-expressions.js 005 --clear');
  process.exit(1);
}

const options = {
  auto: args.includes('--auto'),
  overwrite: args.includes('--overwrite'),
  clear: args.includes('--clear'),
  dryRun: args.includes('--dry-run'),
};

// Find episode.json
let episodePath = `content/episodes/${episodeId}/episode.json`;
if (!fs.existsSync(episodePath)) {
  // Try to find by meta.episodeId
  const episodesDir = 'content/episodes';
  const folders = fs.readdirSync(episodesDir);
  for (const folder of folders) {
    const testPath = path.join(episodesDir, folder, 'episode.json');
    if (fs.existsSync(testPath)) {
      const testEpisode = JSON.parse(fs.readFileSync(testPath, 'utf8'));
      if (testEpisode.meta?.episodeId === episodeId) {
        episodePath = testPath;
        break;
      }
    }
  }
}

if (!fs.existsSync(episodePath)) {
  console.error(`Error: Episode not found: ${episodeId}`);
  console.error(`Searched: content/episodes/${episodeId}/episode.json`);
  process.exit(1);
}

console.log(`\n📁 Episode: ${episodePath}`);
console.log(`Options: auto=${options.auto}, overwrite=${options.overwrite}, clear=${options.clear}, dryRun=${options.dryRun}\n`);

// Load episode
const episode = JSON.parse(fs.readFileSync(episodePath, 'utf8'));

// Get available expressions for each character
function getAvailableExpressions(characters) {
  const expressionMap = {};
  for (const char of characters || []) {
    const expressions = ['neutral'];
    if (char.assets?.expressions) {
      expressions.push(...Object.keys(char.assets.expressions));
    }
    expressionMap[char.id] = expressions;
  }
  return expressionMap;
}

// Expression detection keywords (Japanese)
const expressionKeywords = {
  happy: [
    'うれしい', '嬉しい', 'よかった', 'いいね', 'すごい', 'やった',
    '楽しい', 'ありがとう', 'うんうん', 'なるほど', '理解', '納得',
    'お願い', 'ばいばい', 'バイバイ', '！', 'おすすめ', '推し',
    'ポイント', 'メリット', '便利', '最高', '完璧', 'いい感じ',
  ],
  surprised: [
    '驚', 'えっ', 'え！', 'え、', 'うわ', 'まじ', 'マジ', '本当',
    '無理', 'どゆこと', '困', 'やばい', 'ヤバい', '全部見た',
    'うっ', 'ショック', '気づ', 'しまった', 'かも',
  ],
  thinking: [
    '考え', 'なぜ', 'どう', 'どんな', '？', 'かな', 'だろう',
    '質問', '疑問', 'なんで', 'でも', 'ただ', 'ちなみに',
    '具体的', '例えば', 'つまり', '要は', '結局', 'ポイント',
    'コツ', '使い分け', '見極め', '今後',
  ],
  smug: [
    '自信', 'やっぱり', '当然', 'もちろん', '簡単', 'まずは',
    '品質の高い', '最初から', 'だけや', 'だけ！',
  ],
};

// Detect expression from text content
function detectExpression(text, speaker, availableExpressions) {
  const charExpressions = availableExpressions[speaker] || ['neutral'];

  // Check each expression type
  for (const [expr, keywords] of Object.entries(expressionKeywords)) {
    if (!charExpressions.includes(expr)) continue;

    for (const keyword of keywords) {
      if (text.includes(keyword)) {
        return expr;
      }
    }
  }

  // Default: no expression change (let character use default)
  return null;
}

// Stats
const stats = {
  added: 0,
  removed: 0,
  unchanged: 0,
};

const availableExpressions = getAvailableExpressions(episode.characters);

console.log('📝 Available expressions per character:');
for (const [charId, exprs] of Object.entries(availableExpressions)) {
  console.log(`  ${charId}: ${exprs.join(', ')}`);
}
console.log('');

// Process lines
if (options.clear) {
  console.log('🧹 Clearing expressions...');
  for (const line of episode.lines) {
    if (line.expression) {
      console.log(`  Line ${line.id}: Removing expression`);
      if (!options.dryRun) {
        delete line.expression;
      }
      stats.removed++;
    }
  }
} else if (options.auto) {
  console.log('🎭 Auto-detecting expressions...');
  if (!options.overwrite) {
    console.log('   (既存の表情設定はスキップ。上書きするには --overwrite を使用)\n');
  }
  for (const line of episode.lines) {
    const currentExpr = line.expression?.[line.speaker];

    // Skip lines with existing expressions unless overwrite is set
    if (currentExpr && !options.overwrite) {
      stats.unchanged++;
      continue;
    }

    const detectedExpr = detectExpression(line.text, line.speaker, availableExpressions);

    if (detectedExpr) {
      const newExpression = { [line.speaker]: detectedExpr };

      if (currentExpr !== detectedExpr) {
        console.log(`  Line ${line.id} (${line.speaker}): ${currentExpr || 'neutral'} → ${detectedExpr}`);
        if (!options.dryRun) {
          line.expression = newExpression;
        }
        stats.added++;
      } else {
        stats.unchanged++;
      }
    } else {
      stats.unchanged++;
    }
  }
}

// Summary
console.log('');
const totalChanges = stats.added + stats.removed;

if (totalChanges > 0) {
  if (options.dryRun) {
    console.log('🔍 Dry run - no changes saved');
    console.log(`   Would add/update: ${stats.added} expressions`);
    console.log(`   Would remove: ${stats.removed} expressions`);
  } else {
    fs.writeFileSync(episodePath, JSON.stringify(episode, null, 2), 'utf8');
    console.log(`✅ Saved to ${episodePath}`);
    console.log(`   Added/updated: ${stats.added} expressions`);
    console.log(`   Removed: ${stats.removed} expressions`);
  }
} else {
  console.log('✨ No changes needed');
}

console.log(`   Unchanged: ${stats.unchanged} lines`);
