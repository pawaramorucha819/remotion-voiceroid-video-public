/**
 * テスト用の簡易PNG画像を作成するスクリプト
 * Node.jsの標準モジュールのみで最小限のPNGを生成
 */

const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

/**
 * 単色のPNG画像を生成
 * @param {number} width 幅
 * @param {number} height 高さ
 * @param {number[]} rgba [R, G, B, A] 各0-255
 * @returns {Buffer} PNGデータ
 */
function createSolidPNG(width, height, rgba) {
  // PNGシグネチャ
  const signature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

  // IHDRチャンク（画像ヘッダー）
  const ihdrData = Buffer.alloc(13);
  ihdrData.writeUInt32BE(width, 0);  // 幅
  ihdrData.writeUInt32BE(height, 4); // 高さ
  ihdrData.writeUInt8(8, 8);          // ビット深度
  ihdrData.writeUInt8(6, 9);          // カラータイプ (6 = RGBA)
  ihdrData.writeUInt8(0, 10);         // 圧縮方式
  ihdrData.writeUInt8(0, 11);         // フィルター方式
  ihdrData.writeUInt8(0, 12);         // インターレース方式
  const ihdr = createChunk('IHDR', ihdrData);

  // IDATチャンク（画像データ）
  const rawData = Buffer.alloc((width * 4 + 1) * height);
  for (let y = 0; y < height; y++) {
    const rowOffset = y * (width * 4 + 1);
    rawData[rowOffset] = 0; // フィルターなし
    for (let x = 0; x < width; x++) {
      const pixelOffset = rowOffset + 1 + x * 4;
      rawData[pixelOffset] = rgba[0];     // R
      rawData[pixelOffset + 1] = rgba[1]; // G
      rawData[pixelOffset + 2] = rgba[2]; // B
      rawData[pixelOffset + 3] = rgba[3]; // A
    }
  }
  const compressed = zlib.deflateSync(rawData);
  const idat = createChunk('IDAT', compressed);

  // IENDチャンク
  const iend = createChunk('IEND', Buffer.alloc(0));

  return Buffer.concat([signature, ihdr, idat, iend]);
}

/**
 * PNGチャンクを作成
 */
function createChunk(type, data) {
  const typeBuffer = Buffer.from(type, 'ascii');
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length, 0);

  const crcData = Buffer.concat([typeBuffer, data]);
  const crc = crc32(crcData);
  const crcBuffer = Buffer.alloc(4);
  crcBuffer.writeUInt32BE(crc >>> 0, 0);

  return Buffer.concat([length, typeBuffer, data, crcBuffer]);
}

/**
 * CRC32計算
 */
function crc32(data) {
  let crc = 0xffffffff;
  const table = getCRC32Table();
  for (let i = 0; i < data.length; i++) {
    crc = (crc >>> 8) ^ table[(crc ^ data[i]) & 0xff];
  }
  return crc ^ 0xffffffff;
}

let crcTable = null;
function getCRC32Table() {
  if (crcTable) return crcTable;
  crcTable = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let j = 0; j < 8; j++) {
      c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
    }
    crcTable[i] = c;
  }
  return crcTable;
}

// キャラクターごとの色定義
const characters = {
  aoi: {
    base: [232, 244, 248, 255],      // 薄い青
    eyes_open: [74, 144, 217, 255],  // 青
    eyes_blink: [74, 144, 217, 128], // 青（半透明）
    mouth_close: [200, 150, 150, 255], // ピンク
    mouth_open: [217, 74, 74, 255],  // 赤
  },
  akane: {
    base: [248, 232, 232, 255],      // 薄い赤
    eyes_open: [217, 74, 74, 255],   // 赤
    eyes_blink: [217, 74, 74, 128],  // 赤（半透明）
    mouth_close: [200, 150, 150, 255], // ピンク
    mouth_open: [74, 144, 217, 255], // 青
  },
};

// 各キャラクターの画像を生成
const size = 256;

for (const [charId, colors] of Object.entries(characters)) {
  const charDir = path.join('public', 'characters', charId);

  // ディレクトリ作成
  if (!fs.existsSync(charDir)) {
    fs.mkdirSync(charDir, { recursive: true });
  }

  // 各画像を生成
  const files = [
    ['base.png', colors.base],
    ['eyes_open.png', colors.eyes_open],
    ['eyes_blink.png', colors.eyes_blink],
    ['mouth_close.png', colors.mouth_close],
    ['mouth_open.png', colors.mouth_open],
  ];

  for (const [filename, rgba] of files) {
    const png = createSolidPNG(size, size, rgba);
    const filepath = path.join(charDir, filename);
    fs.writeFileSync(filepath, png);
    console.log(`✓ ${filepath}`);
  }
}

console.log('\nテスト用画像の生成が完了しました。');
console.log('次のステップ: episode.jsonにcharacters定義を追加してください。');
