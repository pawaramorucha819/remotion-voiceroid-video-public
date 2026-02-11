/**
 * 一般公開用ダミーキャラクター画像生成スクリプト
 * キャラクターのレイヤー構造（base/eyes/mouth）に合わせた
 * シンプルなプレースホルダー画像を生成する
 *
 * Usage: node scripts/generate-dummy-characters.js
 */

const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const WIDTH = 512;
const HEIGHT = 512;

// ========== PNG Encoder (pure Node.js) ==========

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

function crc32(data) {
  let crc = 0xffffffff;
  const table = getCRC32Table();
  for (let i = 0; i < data.length; i++) {
    crc = (crc >>> 8) ^ table[(crc ^ data[i]) & 0xff];
  }
  return crc ^ 0xffffffff;
}

function createChunk(type, data) {
  const typeBuffer = Buffer.from(type, 'ascii');
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length, 0);
  const crcData = Buffer.concat([typeBuffer, data]);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(crcData) >>> 0, 0);
  return Buffer.concat([length, typeBuffer, data, crcBuf]);
}

function createPng(pixels, width, height) {
  const signature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;  // bit depth
  ihdr[9] = 6;  // RGBA
  ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  const ihdrChunk = createChunk('IHDR', ihdr);

  const rawData = Buffer.alloc(height * (1 + width * 4));
  for (let y = 0; y < height; y++) {
    rawData[y * (1 + width * 4)] = 0; // filter: None
    pixels.copy(rawData, y * (1 + width * 4) + 1, y * width * 4, (y + 1) * width * 4);
  }
  const compressed = zlib.deflateSync(rawData);
  const idatChunk = createChunk('IDAT', compressed);
  const iendChunk = createChunk('IEND', Buffer.alloc(0));

  return Buffer.concat([signature, ihdrChunk, idatChunk, iendChunk]);
}

// ========== Drawing Helpers ==========

function createCanvas() {
  return Buffer.alloc(WIDTH * HEIGHT * 4, 0);
}

function setPixel(buf, x, y, r, g, b, a) {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  if (ix < 0 || ix >= WIDTH || iy < 0 || iy >= HEIGHT) return;
  const idx = (iy * WIDTH + ix) * 4;
  // Alpha compositing
  const srcA = a / 255;
  const dstA = buf[idx + 3] / 255;
  const outA = srcA + dstA * (1 - srcA);
  if (outA > 0) {
    buf[idx]     = Math.round((r * srcA + buf[idx]     * dstA * (1 - srcA)) / outA);
    buf[idx + 1] = Math.round((g * srcA + buf[idx + 1] * dstA * (1 - srcA)) / outA);
    buf[idx + 2] = Math.round((b * srcA + buf[idx + 2] * dstA * (1 - srcA)) / outA);
    buf[idx + 3] = Math.round(outA * 255);
  }
}

function fillEllipse(buf, cx, cy, rx, ry, color) {
  const [r, g, b, a] = color;
  const x0 = Math.max(0, Math.floor(cx - rx));
  const x1 = Math.min(WIDTH - 1, Math.ceil(cx + rx));
  const y0 = Math.max(0, Math.floor(cy - ry));
  const y1 = Math.min(HEIGHT - 1, Math.ceil(cy + ry));
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const dx = (x - cx) / rx;
      const dy = (y - cy) / ry;
      if (dx * dx + dy * dy <= 1) {
        setPixel(buf, x, y, r, g, b, a);
      }
    }
  }
}

function fillRect(buf, x0, y0, w, h, color) {
  const [r, g, b, a] = color;
  for (let y = Math.max(0, y0); y < Math.min(HEIGHT, y0 + h); y++) {
    for (let x = Math.max(0, x0); x < Math.min(WIDTH, x0 + w); x++) {
      setPixel(buf, x, y, r, g, b, a);
    }
  }
}

function fillRoundedRect(buf, x0, y0, w, h, radius, color) {
  const [r, g, b, a] = color;
  for (let y = Math.max(0, y0); y < Math.min(HEIGHT, y0 + h); y++) {
    for (let x = Math.max(0, x0); x < Math.min(WIDTH, x0 + w); x++) {
      const lx = x - x0;
      const ly = y - y0;
      let inside = true;
      if (lx < radius && ly < radius) {
        inside = (lx - radius) ** 2 + (ly - radius) ** 2 <= radius * radius;
      } else if (lx > w - radius && ly < radius) {
        inside = (lx - (w - radius)) ** 2 + (ly - radius) ** 2 <= radius * radius;
      } else if (lx < radius && ly > h - radius) {
        inside = (lx - radius) ** 2 + (ly - (h - radius)) ** 2 <= radius * radius;
      } else if (lx > w - radius && ly > h - radius) {
        inside = (lx - (w - radius)) ** 2 + (ly - (h - radius)) ** 2 <= radius * radius;
      }
      if (inside) setPixel(buf, x, y, r, g, b, a);
    }
  }
}

function drawThickLine(buf, x0, y0, x1, y1, thickness, color) {
  const dist = Math.sqrt((x1 - x0) ** 2 + (y1 - y0) ** 2);
  const steps = Math.max(1, Math.ceil(dist * 2));
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const cx = x0 + (x1 - x0) * t;
    const cy = y0 + (y1 - y0) * t;
    fillEllipse(buf, cx, cy, thickness / 2, thickness / 2, color);
  }
}

function drawArc(buf, cx, cy, rx, ry, startAngle, endAngle, thickness, color) {
  const steps = Math.max(20, Math.ceil(Math.abs(endAngle - startAngle) * Math.max(rx, ry)));
  for (let i = 0; i <= steps; i++) {
    const t = startAngle + ((endAngle - startAngle) * i) / steps;
    const px = cx + rx * Math.cos(t);
    const py = cy + ry * Math.sin(t);
    fillEllipse(buf, px, py, thickness / 2, thickness / 2, color);
  }
}

// ========== Color Themes ==========

const themes = {
  akane: {
    primary: [217, 74, 74, 255],
    light: [240, 150, 150, 255],
    dark: [150, 40, 40, 255],
    hair: [200, 80, 80, 255],
    hairDark: [160, 55, 55, 255],
    skin: [255, 224, 200, 255],
    white: [255, 255, 255, 255],
    black: [60, 40, 40, 255],
    lip: [200, 100, 100, 255],
    lipDark: [140, 60, 60, 255],
  },
  aoi: {
    primary: [74, 144, 217, 255],
    light: [150, 190, 240, 255],
    dark: [40, 80, 150, 255],
    hair: [80, 120, 200, 255],
    hairDark: [55, 85, 160, 255],
    skin: [255, 224, 200, 255],
    white: [255, 255, 255, 255],
    black: [40, 40, 60, 255],
    lip: [200, 100, 100, 255],
    lipDark: [140, 60, 60, 255],
  },
};

// ========== Drawing Functions ==========

function drawBase(t) {
  const buf = createCanvas();

  // Hair (back)
  fillEllipse(buf, 256, 140, 135, 145, t.hair);
  // Hair sides
  fillEllipse(buf, 145, 200, 35, 110, t.hair);
  fillEllipse(buf, 367, 200, 35, 110, t.hair);
  // Hair tips
  fillEllipse(buf, 140, 310, 20, 40, t.hairDark);
  fillEllipse(buf, 372, 310, 20, 40, t.hairDark);

  // Body / clothes
  fillEllipse(buf, 256, 500, 160, 200, t.primary);
  fillRect(buf, 96, 400, 320, 112, t.primary);

  // Collar detail
  fillEllipse(buf, 256, 340, 60, 20, t.white);
  // Ribbon / tie
  fillEllipse(buf, 256, 360, 14, 14, t.light);
  fillEllipse(buf, 248, 380, 8, 16, t.light);
  fillEllipse(buf, 264, 380, 8, 16, t.light);

  // Neck
  fillRect(buf, 232, 260, 48, 60, t.skin);

  // Face
  fillEllipse(buf, 256, 175, 102, 118, t.skin);

  // Ears
  fillEllipse(buf, 152, 185, 14, 20, t.skin);
  fillEllipse(buf, 360, 185, 14, 20, t.skin);

  // Hair (front bangs)
  fillEllipse(buf, 256, 85, 125, 62, t.hair);
  fillEllipse(buf, 196, 108, 65, 72, t.hair);
  fillEllipse(buf, 316, 108, 65, 72, t.hair);
  // Center parting highlight
  fillEllipse(buf, 256, 82, 10, 30, t.light);
  // Bang edge detail
  drawArc(buf, 210, 140, 50, 20, -0.3, 0.8, 3, t.hairDark);
  drawArc(buf, 302, 140, 50, 20, Math.PI - 0.8, Math.PI + 0.3, 3, t.hairDark);

  // Cheek blush
  fillEllipse(buf, 195, 220, 20, 12, [255, 180, 170, 80]);
  fillEllipse(buf, 317, 220, 20, 12, [255, 180, 170, 80]);

  // "DUMMY" label
  fillRoundedRect(buf, 156, 445, 200, 36, 10, [0, 0, 0, 100]);
  fillRoundedRect(buf, 164, 451, 184, 24, 6, t.light);

  return buf;
}

function drawEyesOpen(t) {
  const buf = createCanvas();
  // Eye whites
  fillEllipse(buf, 216, 185, 30, 24, t.white);
  fillEllipse(buf, 296, 185, 30, 24, t.white);
  // Iris
  fillEllipse(buf, 216, 187, 18, 20, t.primary);
  fillEllipse(buf, 296, 187, 18, 20, t.primary);
  // Pupil
  fillEllipse(buf, 216, 187, 9, 11, t.black);
  fillEllipse(buf, 296, 187, 9, 11, t.black);
  // Highlight
  fillEllipse(buf, 223, 179, 6, 6, [255, 255, 255, 210]);
  fillEllipse(buf, 303, 179, 6, 6, [255, 255, 255, 210]);
  fillEllipse(buf, 211, 193, 3, 3, [255, 255, 255, 150]);
  fillEllipse(buf, 291, 193, 3, 3, [255, 255, 255, 150]);
  // Eyelid/lash line
  drawArc(buf, 216, 162, 30, 8, 0.2, Math.PI - 0.2, 4, t.black);
  drawArc(buf, 296, 162, 30, 8, 0.2, Math.PI - 0.2, 4, t.black);
  // Lower lash
  drawArc(buf, 216, 207, 28, 5, Math.PI + 0.4, 2 * Math.PI - 0.4, 2, t.black);
  drawArc(buf, 296, 207, 28, 5, Math.PI + 0.4, 2 * Math.PI - 0.4, 2, t.black);
  return buf;
}

function drawEyesBlink(t) {
  const buf = createCanvas();
  // Closed eyes - gentle curved lines
  drawArc(buf, 216, 185, 28, 10, Math.PI + 0.2, 2 * Math.PI - 0.2, 4, t.black);
  drawArc(buf, 296, 185, 28, 10, Math.PI + 0.2, 2 * Math.PI - 0.2, 4, t.black);
  // Eyelash detail
  drawArc(buf, 216, 185, 30, 6, Math.PI + 0.3, 2 * Math.PI - 0.3, 2, t.black);
  drawArc(buf, 296, 185, 30, 6, Math.PI + 0.3, 2 * Math.PI - 0.3, 2, t.black);
  return buf;
}

function drawEyesHalf(t) {
  const buf = createCanvas();
  // Half-open eyes
  fillEllipse(buf, 216, 188, 28, 13, t.white);
  fillEllipse(buf, 296, 188, 28, 13, t.white);
  fillEllipse(buf, 216, 190, 16, 11, t.primary);
  fillEllipse(buf, 296, 190, 16, 11, t.primary);
  fillEllipse(buf, 216, 190, 8, 7, t.black);
  fillEllipse(buf, 296, 190, 8, 7, t.black);
  // Droopy eyelid
  drawArc(buf, 216, 176, 30, 6, 0.2, Math.PI - 0.2, 4, t.black);
  drawArc(buf, 296, 176, 30, 6, 0.2, Math.PI - 0.2, 4, t.black);
  return buf;
}

function drawMouthClose(t) {
  const buf = createCanvas();
  drawArc(buf, 256, 236, 18, 8, 0.15, Math.PI - 0.15, 3, t.lip);
  return buf;
}

function drawMouthOpen(t) {
  const buf = createCanvas();
  fillEllipse(buf, 256, 242, 20, 16, t.lipDark);
  // Teeth
  fillEllipse(buf, 256, 233, 15, 7, [255, 255, 255, 210]);
  // Lip outline
  drawArc(buf, 256, 242, 22, 18, 0, 2 * Math.PI, 3, t.lip);
  return buf;
}

function drawMouthSmall(t) {
  const buf = createCanvas();
  fillEllipse(buf, 256, 240, 12, 9, t.lipDark);
  drawArc(buf, 256, 240, 14, 11, 0, 2 * Math.PI, 2, t.lip);
  return buf;
}

// ---- Expression: Happy ----

function drawHappyEyesOpen(t) {
  const buf = createCanvas();
  // ^_^ style eyes
  drawArc(buf, 216, 190, 26, 18, Math.PI + 0.25, 2 * Math.PI - 0.25, 5, t.primary);
  drawArc(buf, 296, 190, 26, 18, Math.PI + 0.25, 2 * Math.PI - 0.25, 5, t.primary);
  drawArc(buf, 216, 187, 28, 10, 0.3, Math.PI - 0.3, 3, t.black);
  drawArc(buf, 296, 187, 28, 10, 0.3, Math.PI - 0.3, 3, t.black);
  return buf;
}

function drawHappyEyesBlink(t) {
  const buf = createCanvas();
  drawArc(buf, 216, 187, 28, 14, Math.PI + 0.15, 2 * Math.PI - 0.15, 5, t.primary);
  drawArc(buf, 296, 187, 28, 14, Math.PI + 0.15, 2 * Math.PI - 0.15, 5, t.primary);
  return buf;
}

function drawHappyMouthOpen(t) {
  const buf = createCanvas();
  // Big smile
  fillEllipse(buf, 256, 242, 26, 18, t.lipDark);
  fillRect(buf, 238, 228, 36, 10, [255, 255, 255, 220]);
  drawArc(buf, 256, 238, 28, 20, 0.08, Math.PI - 0.08, 3, t.lip);
  return buf;
}

function drawHappyMouthClose(t) {
  const buf = createCanvas();
  drawArc(buf, 256, 234, 26, 14, 0.08, Math.PI - 0.08, 4, t.lip);
  return buf;
}

// ---- Expression: Smug ----

function drawSmugEyesOpen(t) {
  const buf = createCanvas();
  // Left eye: narrowed
  fillEllipse(buf, 216, 188, 28, 15, t.white);
  fillEllipse(buf, 216, 189, 15, 13, t.primary);
  fillEllipse(buf, 216, 189, 8, 8, t.black);
  drawThickLine(buf, 186, 174, 248, 168, 4, t.black);
  // Right eye: wider
  fillEllipse(buf, 296, 185, 28, 22, t.white);
  fillEllipse(buf, 296, 187, 16, 18, t.primary);
  fillEllipse(buf, 296, 187, 8, 10, t.black);
  fillEllipse(buf, 302, 180, 5, 5, [255, 255, 255, 200]);
  drawThickLine(buf, 266, 162, 328, 166, 4, t.black);
  return buf;
}

function drawSmugEyesBlink(t) {
  const buf = createCanvas();
  drawArc(buf, 216, 185, 28, 7, Math.PI, 2 * Math.PI, 4, t.black);
  drawArc(buf, 296, 185, 28, 9, Math.PI, 2 * Math.PI, 4, t.black);
  return buf;
}

function drawSmugEyesHalf(t) {
  const buf = createCanvas();
  fillEllipse(buf, 216, 188, 28, 11, t.white);
  fillEllipse(buf, 216, 189, 14, 9, t.primary);
  drawThickLine(buf, 186, 178, 248, 174, 4, t.black);
  fillEllipse(buf, 296, 188, 28, 13, t.white);
  fillEllipse(buf, 296, 189, 14, 11, t.primary);
  drawThickLine(buf, 266, 176, 328, 178, 4, t.black);
  return buf;
}

// ---- Expression: Surprised ----

function drawSurprisedEyesOpen(t) {
  const buf = createCanvas();
  // Wide eyes
  fillEllipse(buf, 216, 182, 34, 30, t.white);
  fillEllipse(buf, 296, 182, 34, 30, t.white);
  // Small pupils
  fillEllipse(buf, 216, 184, 13, 15, t.primary);
  fillEllipse(buf, 296, 184, 13, 15, t.primary);
  fillEllipse(buf, 216, 184, 7, 9, t.black);
  fillEllipse(buf, 296, 184, 7, 9, t.black);
  // Large highlights
  fillEllipse(buf, 223, 177, 7, 7, [255, 255, 255, 230]);
  fillEllipse(buf, 303, 177, 7, 7, [255, 255, 255, 230]);
  // Raised eyebrows
  drawThickLine(buf, 186, 152, 248, 149, 4, t.black);
  drawThickLine(buf, 266, 149, 328, 152, 4, t.black);
  return buf;
}

function drawSurprisedEyesBlink(t) {
  const buf = createCanvas();
  drawArc(buf, 216, 182, 32, 12, Math.PI, 2 * Math.PI, 4, t.black);
  drawArc(buf, 296, 182, 32, 12, Math.PI, 2 * Math.PI, 4, t.black);
  drawThickLine(buf, 186, 152, 248, 149, 4, t.black);
  drawThickLine(buf, 266, 149, 328, 152, 4, t.black);
  return buf;
}

// ---- Expression: Thinking ----

function drawThinkingEyesOpen(t) {
  const buf = createCanvas();
  fillEllipse(buf, 216, 185, 28, 22, t.white);
  fillEllipse(buf, 296, 185, 28, 22, t.white);
  // Looking up-right
  fillEllipse(buf, 222, 178, 16, 18, t.primary);
  fillEllipse(buf, 302, 178, 16, 18, t.primary);
  fillEllipse(buf, 222, 178, 8, 10, t.black);
  fillEllipse(buf, 302, 178, 8, 10, t.black);
  fillEllipse(buf, 228, 172, 5, 5, [255, 255, 255, 200]);
  fillEllipse(buf, 308, 172, 5, 5, [255, 255, 255, 200]);
  // Furrowed brows
  drawThickLine(buf, 188, 166, 248, 158, 4, t.black);
  drawThickLine(buf, 266, 162, 326, 166, 4, t.black);
  return buf;
}

function drawThinkingEyesBlink(t) {
  const buf = createCanvas();
  drawArc(buf, 216, 185, 28, 9, Math.PI, 2 * Math.PI, 4, t.black);
  drawArc(buf, 296, 185, 28, 9, Math.PI, 2 * Math.PI, 4, t.black);
  drawThickLine(buf, 188, 166, 248, 158, 4, t.black);
  drawThickLine(buf, 266, 162, 326, 166, 4, t.black);
  return buf;
}

// ========== File generation map ==========

const commonImages = [
  { name: 'base.png',                  draw: drawBase },
  { name: 'eyes_open.png',             draw: drawEyesOpen },
  { name: 'eyes_blink.png',            draw: drawEyesBlink },
  { name: 'eyes_half.png',             draw: drawEyesHalf },
  { name: 'mouth_close.png',           draw: drawMouthClose },
  { name: 'mouth_open.png',            draw: drawMouthOpen },
  { name: 'mouth_small.png',           draw: drawMouthSmall },
  { name: 'happy_eyes_open.png',       draw: drawHappyEyesOpen },
  { name: 'happy_eyes_blink.png',      draw: drawHappyEyesBlink },
  { name: 'happy_mouth_open.png',      draw: drawHappyMouthOpen },
  { name: 'happy_mouth_close.png',     draw: drawHappyMouthClose },
  { name: 'smug_eyes_open.png',        draw: drawSmugEyesOpen },
  { name: 'smug_eyes_blink.png',       draw: drawSmugEyesBlink },
  { name: 'surprised_eyes_open.png',   draw: drawSurprisedEyesOpen },
  { name: 'surprised_eyes_blink.png',  draw: drawSurprisedEyesBlink },
  { name: 'thinking_eyes_open.png',    draw: drawThinkingEyesOpen },
  { name: 'thinking_eyes_blink.png',   draw: drawThinkingEyesBlink },
];

// aoi has an additional smug_eyes_half
const aoiExtra = [
  { name: 'smug_eyes_half.png', draw: drawSmugEyesHalf },
];

// ========== Main ==========

function generateCharacter(charId, theme, extraImages) {
  const charDir = path.join(__dirname, '..', 'public', 'characters', charId);
  if (!fs.existsSync(charDir)) {
    fs.mkdirSync(charDir, { recursive: true });
  }

  const allImages = [...commonImages, ...(extraImages || [])];
  for (const img of allImages) {
    const pixels = img.draw(theme);
    const pngData = createPng(pixels, WIDTH, HEIGHT);
    const filePath = path.join(charDir, img.name);
    fs.writeFileSync(filePath, pngData);
    console.log(`  ${charId}/${img.name} (${pngData.length} bytes)`);
  }
}

console.log('Generating dummy character images...\n');

console.log('=== akane ===');
generateCharacter('akane', themes.akane);

console.log('\n=== aoi ===');
generateCharacter('aoi', themes.aoi, aoiExtra);

console.log('\n=== speaker_a (blue) ===');
generateCharacter('speaker_a', themes.aoi, aoiExtra);

console.log('\n=== speaker_b (red) ===');
generateCharacter('speaker_b', themes.akane);

console.log('\nDone!');
