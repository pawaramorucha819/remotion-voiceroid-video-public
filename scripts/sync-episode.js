#!/usr/bin/env node
/**
 * sync-episode.js - エピソードJSONを音声ファイルと同期するスクリプト
 *
 * 使い方:
 *   node scripts/sync-episode.js <episodeId> [options]
 *
 * オプション:
 *   --subtitles    字幕テキストを同期（.txtファイルから）
 *   --durations    音声の長さを同期（ffprobeで検出）
 *   --images       存在しない画像参照を削除
 *   --all          すべての同期を実行（デフォルト）
 *   --dry-run      変更をプレビューのみ（保存しない）
 *
 * 例:
 *   node scripts/sync-episode.js 005 --all
 *   node scripts/sync-episode.js SIer01 --subtitles --durations
 *   npm run sync-episode 005
 */

const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

// Parse arguments
const args = process.argv.slice(2);
const episodeId = args.find(a => !a.startsWith('--'));

if (!episodeId) {
  console.log('Usage: node scripts/sync-episode.js <episodeId> [--subtitles] [--durations] [--images] [--all] [--dry-run]');
  console.log('\nExamples:');
  console.log('  node scripts/sync-episode.js 005 --all');
  console.log('  node scripts/sync-episode.js SIer01 --subtitles --durations');
  console.log('  npm run sync-episode 005');
  process.exit(1);
}

const options = {
  subtitles: args.includes('--subtitles') || args.includes('--all') || (!args.some(a => a.startsWith('--') && a !== '--dry-run')),
  durations: args.includes('--durations') || args.includes('--all') || (!args.some(a => a.startsWith('--') && a !== '--dry-run')),
  images: args.includes('--images') || args.includes('--all') || (!args.some(a => a.startsWith('--') && a !== '--dry-run')),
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
console.log(`Options: subtitles=${options.subtitles}, durations=${options.durations}, images=${options.images}, dryRun=${options.dryRun}\n`);

// Load episode
const episode = JSON.parse(fs.readFileSync(episodePath, 'utf8'));

// Stats
const stats = {
  subtitlesUpdated: 0,
  durationsUpdated: 0,
  imagesRemoved: 0,
};

// ============================================
// 1. Sync subtitles from .txt files
// ============================================
if (options.subtitles) {
  console.log('📝 Syncing subtitles...');

  for (const line of episode.lines) {
    if (!line.audio) continue;

    // Get audio file path and construct txt path
    const audioFile = line.audio;
    const txtFile = audioFile.replace('.wav', '.txt');
    const txtPath = path.join('public', txtFile);

    if (fs.existsSync(txtPath)) {
      const newText = fs.readFileSync(txtPath, 'utf8').trim();
      if (line.text !== newText) {
        console.log(`  Line ${line.id}: Updated subtitle`);
        if (!options.dryRun) {
          line.text = newText;
        }
        stats.subtitlesUpdated++;
      }
    }
  }

  console.log(`  → ${stats.subtitlesUpdated} subtitles updated\n`);
}

// ============================================
// 2. Sync durations from audio files
// ============================================
if (options.durations) {
  console.log('⏱️  Syncing durations...');

  // Check if ffprobe is available
  let ffprobeAvailable = true;
  try {
    execSync('ffprobe -version', { stdio: 'pipe' });
  } catch {
    console.log('  ⚠️  ffprobe not found. Skipping duration sync.');
    ffprobeAvailable = false;
  }

  if (ffprobeAvailable) {
    for (const line of episode.lines) {
      if (!line.audio) continue;

      const audioPath = path.join('public', line.audio);

      if (fs.existsSync(audioPath)) {
        try {
          const result = execSync(
            `ffprobe -v error -show_entries format=duration -of default=noprint_wrappers=1:nokey=1 "${audioPath}"`,
            { encoding: 'utf8', stdio: ['pipe', 'pipe', 'pipe'] }
          );
          const actualDuration = parseFloat(result.trim());
          const roundedDuration = Math.round(actualDuration * 10) / 10;

          if (line.durationInSeconds !== roundedDuration) {
            console.log(`  Line ${line.id}: ${line.durationInSeconds}s → ${roundedDuration}s`);
            if (!options.dryRun) {
              line.durationInSeconds = roundedDuration;
            }
            stats.durationsUpdated++;
          }
        } catch (error) {
          console.log(`  Line ${line.id}: Error reading duration`);
        }
      }
    }
  }

  console.log(`  → ${stats.durationsUpdated} durations updated\n`);
}

// ============================================
// 3. Remove non-existent image references
// ============================================
if (options.images) {
  console.log('🖼️  Checking images...');

  // Check line images
  for (const line of episode.lines) {
    if (line.image) {
      const imagePath = path.join('public', line.image.src);
      if (!fs.existsSync(imagePath)) {
        console.log(`  Line ${line.id}: Removing missing image ${line.image.src}`);
        if (!options.dryRun) {
          delete line.image;
        }
        stats.imagesRemoved++;
      }
    }
  }

  // Check sceneImages
  if (episode.sceneImages) {
    const originalLength = episode.sceneImages.length;
    if (!options.dryRun) {
      episode.sceneImages = episode.sceneImages.filter(si => {
        const imagePath = path.join('public', si.src);
        const exists = fs.existsSync(imagePath);
        if (!exists) {
          console.log(`  SceneImage: Removing missing ${si.src}`);
          stats.imagesRemoved++;
        }
        return exists;
      });
    } else {
      for (const si of episode.sceneImages) {
        const imagePath = path.join('public', si.src);
        if (!fs.existsSync(imagePath)) {
          console.log(`  SceneImage: Would remove ${si.src}`);
          stats.imagesRemoved++;
        }
      }
    }
  }

  console.log(`  → ${stats.imagesRemoved} image references removed\n`);
}

// ============================================
// Save changes
// ============================================
const totalChanges = stats.subtitlesUpdated + stats.durationsUpdated + stats.imagesRemoved;

if (totalChanges > 0) {
  if (options.dryRun) {
    console.log('🔍 Dry run - no changes saved');
    console.log(`   Would update: ${stats.subtitlesUpdated} subtitles, ${stats.durationsUpdated} durations, remove ${stats.imagesRemoved} images`);
  } else {
    fs.writeFileSync(episodePath, JSON.stringify(episode, null, 2), 'utf8');
    console.log(`✅ Saved to ${episodePath}`);
    console.log(`   Updated: ${stats.subtitlesUpdated} subtitles, ${stats.durationsUpdated} durations, removed ${stats.imagesRemoved} images`);
  }
} else {
  console.log('✨ No changes needed - episode is already in sync');
}
