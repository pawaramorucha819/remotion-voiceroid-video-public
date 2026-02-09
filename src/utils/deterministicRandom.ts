/**
 * Deterministic Random（再現可能な乱数）
 * シード値から再現可能な乱数を生成
 */

/**
 * シード値から乱数を生成（線形合同法）
 * @param seed シード値
 * @returns 0-1の乱数
 */
function seededRandom(seed: number): number {
  // 線形合同法（Linear Congruential Generator）
  const a = 1664525;
  const c = 1013904223;
  const m = Math.pow(2, 32);
  seed = (a * seed + c) % m;
  return seed / m;
}

/**
 * 文字列シードを数値に変換
 * @param seedString シード文字列
 * @returns 数値シード
 */
function stringToSeed(seedString: string): number {
  let hash = 0;
  for (let i = 0; i < seedString.length; i++) {
    const char = seedString.charCodeAt(i);
    hash = (hash << 5) - hash + char;
    hash = hash & hash; // 32bit整数に変換
  }
  return Math.abs(hash);
}

/**
 * Deterministic Random Generator
 */
export class DeterministicRandom {
  private seed: number;
  private state: number;

  constructor(seedString: string) {
    this.seed = stringToSeed(seedString);
    this.state = this.seed;
  }

  /**
   * 0-1の乱数を生成
   */
  random(): number {
    this.state = seededRandom(this.state);
    return this.state;
  }

  /**
   * min-maxの範囲の乱数を生成
   */
  randomRange(min: number, max: number): number {
    return min + this.random() * (max - min);
  }

  /**
   * 整数の乱数を生成（min以上max未満）
   */
  randomInt(min: number, max: number): number {
    return Math.floor(this.randomRange(min, max));
  }

  /**
   * シードをリセット
   */
  reset(): void {
    this.state = this.seed;
  }
}
