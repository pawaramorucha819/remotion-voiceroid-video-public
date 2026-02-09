# このプロジェクトの目的
このプロジェクトはChatGPTが提案した以下のRemotionプロジェクトを試すためのプロジェクトです。
実施してください。

# ChatGPTの回答
了解です。ここでは「**Markdown（企画/台本）＋VOICEROID音声（行ごとwav）→ Episode Spec(JSON) → Remotionで自動レンダリング**」を、**実際に動く形**に落とす手順を“上から順にやれば完成する”ようにまとめます。

---

## まず作るゴール（最小MVP）

* `content/episodes/001/episode.json`（動画の設計データ）
* `public/audio/001/*.wav`（茜/葵の音声wav）
* `npx remotion render ... --props=episode.json` で **mp4が出る**

※ Windowsでは `--props` に **JSON文字列直書きが崩れる**ので、**ファイルパス指定が必須**です。([Remotion][1])

---

## 手順1：Remotionプロジェクトを作る

1. Node.js を用意（RemotionはNode前提）
2. プロジェクト作成：

```bash
npx create-video@latest
```

（Remotion公式の新規作成手順）([Remotion][2])

3. プレビュー起動（どちらでもOK）

* `npx remotion studio`（CLIからStudio）([Remotion][3])
* もしくはテンプレにある `npm run dev`

---

## 手順2：フォルダ設計（運用が楽な形に固定）

プロジェクト直下にこれを作ります：

```
content/
  episodes/
    001/
      episode.json     ← Episode Spec（動画設計データ）
      script.md        ← 企画/台本Markdown（後で自動変換してもOK）
public/
  audio/
    001/
      001_aoi_001.wav
      001_akane_002.wav
      ...
  images/
    001/
      ...
out/
```

> ポイント：Remotionは `public/` を `staticFile()` で参照しやすいので、音声/画像はここに寄せるのが運用ラクです。

---

## 手順3：Episode Spec(JSON) を決める（＝あなたの動画DSLの実体）

まずは最小でこうします（後で増やせます）：

```json
{
  "meta": { "episodeId": "001", "title": "AIエージェント分業の基本" },
  "fps": 30,
  "resolution": { "width": 1920, "height": 1080 },
  "lines": [
    {
      "id": "001",
      "speaker": "aoi",
      "text": "今日はAIエージェントを分業させると何が嬉しいかを解説します。",
      "audio": "/audio/001/001_aoi_001.wav"
    },
    {
      "id": "002",
      "speaker": "akane",
      "text": "結論から言うと、品質とスピードが両立しやすくなるんや！",
      "audio": "/audio/001/001_akane_002.wav"
    }
  ]
}
```

---

## 手順4：Remotion側で「props(JSON)を受け取って再生」できるようにする

### 4-1) propsを受け取る（getInputProps）

Remotionは `--props` で渡したJSONを `getInputProps()` で取れます。([Remotion][4])

例：`src/Root.tsx`

```tsx
import React from "react";
import { getInputProps } from "remotion";
import { EpisodeVideo } from "./EpisodeVideo";

export const Root: React.FC = () => {
  const props = getInputProps(); // --props で渡したJSON
  return <EpisodeVideo episode={props} />;
};
```

### 4-2) Zodスキーマを付ける（Studio編集・型安全）

propsにZod schemaを付けると、Studioでprops編集や検証がしやすくなります。([Remotion][5])

（最初は後回しでもOK。運用が固まったら付けるのが吉）

---

## 手順5：音声の長さに合わせてシーン尺を自動決定する

Remotionは音声の長さを取得して、`durationInFrames` を決められます。
方法としては `@remotion/media-utils` の関数や `parseMedia()` 系があり、公式でも「音声尺に合わせる」スニペットがあります。([Remotion][6])

最小実装の考え方：

* 各wavの秒数 → `fps` を掛けてフレーム数にする
* `Series`（または `Sequence`）で行ごとに並べる

> 補足：`getAudioDurationInSeconds()` は「非推奨になりつつある」ので、将来的には `parseMedia()` 寄りにすると安心です（公式ドキュメント上でdeprecated表記あり）。([Remotion][7])

---

## 手順6：レンダリング（まずは手動でOK、ここが通れば勝ち）

レンダーコマンドはこれが基本形です：([Remotion][1])

```bash
npx remotion render <entry-point|serve-url>? <composition-id> <output-location> --props=./content/episodes/001/episode.json
```

例（entry point を指定するパターン）：

```bash
npx remotion render src/index.tsx Episode out/001.mp4 --props=./content/episodes/001/episode.json
```

* `--props` は **ファイルパス**にする（Windows対策）([Remotion][1])
* `composition-id`（例：`Episode`）はあなたの `Composition` のID

---

## 手順7：サムネも自動化（YouTube運用が楽になる）

Remotionは1枚絵の書き出し（still）もCLIでできます。([Remotion][8])

```bash
npx remotion still src/index.tsx Episode out/001_thumbnail.png --props=./content/episodes/001/episode.json
```

---

## 手順8：Markdown → Episode Spec(JSON) を自動生成する（AIエージェントの出番）

ここから“効率化”が本番です。最初は実装を頑張らず、**AIにJSONを吐かせる**のが最短です。

### 8-1) あなたの運用（おすすめ）

1. `script.md` に企画・章立て・セリフを雑に書く
2. Claude Code（編集長）に「VOICEROID掛け合い＋行単位分割＋音声ファイル命名」まで整形させる
3. Antigravityに「Episode Spec(JSON)だけ出して」と指示
4. CursorがRemotionテンプレを拡張（タイトル/箇条書き/図解など）

---

## 手順9：字幕を“行単位同期”でまず完成させる（手戻りが激減）

最初は「今しゃべってる行＝字幕表示」で十分強いです。
さらに高度化するなら、`@remotion/captions` を使って字幕データを扱う方向に拡張できます。([Remotion][9])

---

# ここまでのチェックリスト（この順に潰せば必ず進む）

* [ ] `npx create-video@latest` でプロジェクト作成 ([Remotion][2])
* [ ] `episode.json` を作る（手書きでOK）
* [ ] `public/audio/001/*.wav` を置く
* [ ] `getInputProps()` でpropsを受ける ([Remotion][4])
* [ ] `npx remotion render ... --props=episode.json` が通る ([Remotion][1])
* [ ] `npx remotion still ...` でサムネも出る ([Remotion][8])

---

## 次にこちらで作れる「叩き台」

あなたが次に作りやすいように、次の返信で **コピペ前提の雛形一式**を出せます（文章だけでOK）：

* Episode SpecのZodスキーマ（最低限）
* `EpisodeVideo` の最小実装（行ごと音声＋字幕同期）
* `Composition` 定義（ID/サイズ/fps/デフォprops）
* `render` / `still` を `package.json` scripts に固定する例

必要なら、そのまま貼れる形で出します。

[1]: https://www.remotion.dev/docs/cli/render "npx remotion render | Remotion | Make videos programmatically"
[2]: https://www.remotion.dev/docs/?utm_source=chatgpt.com "Creating a new project"
[3]: https://www.remotion.dev/docs/cli/studio?utm_source=chatgpt.com "npx remotion studio"
[4]: https://www.remotion.dev/docs/get-input-props?utm_source=chatgpt.com "getInputProps() | Remotion | Make videos programmatically"
[5]: https://www.remotion.dev/docs/composition?utm_source=chatgpt.com "<Composition> | Remotion | Make videos programmatically"
[6]: https://www.remotion.dev/docs/miscellaneous/snippets/align-duration?utm_source=chatgpt.com "How do I make the composition the same duration as my ..."
[7]: https://www.remotion.dev/docs/get-audio-duration-in-seconds?utm_source=chatgpt.com "getAudioDurationInSeconds() | Remotion | Make videos ..."
[8]: https://www.remotion.dev/docs/cli/still?utm_source=chatgpt.com "npx remotion still | Remotion | Make videos programmatically"
[9]: https://www.remotion.dev/docs/captions/?utm_source=chatgpt.com "@remotion/captions | Remotion | Make videos ..."
