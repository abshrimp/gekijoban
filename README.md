# 劇場版スロット

3つのリールで、架空の映画タイトルを作るスロットです。全588,528通り。回すと、約8秒の予告編が流れます。

公開先: https://gekijoban.ebii.net

- **1行目**: アニメ・漫画の作品名（144件）
- **2・3行目**: 映画の副題を前半（67件）と後半（61件）に分けたもの
- 各行を押すと、元作品の日本語版 Wikipedia が開きます
- 「Xでシェア」で、同じ結果を開ける短いリンク付きの投稿画面が開きます

## 構成

| ファイル | 内容 |
|---|---|
| `public/page.txt` | 画面の HTML・CSS・JavaScript（フォント埋め込み） |
| `worker.js` | 抽選、共有リンクの発行と読み取り、OGP 画像の合成 |
| `pools.json` | 抽選対象の一覧 |
| `public/数字-数字.bin` | OGP 画像の部品（生成済み） |
| `public/se.bin` | 予告編の効果音6つを1つにまとめたもの |
| `generate.py` | OGP 画像の部品を作り直すスクリプト |
| `check.mjs` | 抽選・共有・画像・不正な URL の自動テスト |

## ローカル開発

Node.js 24 を使います。

```sh
npm ci
printf 'RESULT_KEY=%s\n' "$(openssl rand -hex 32)" > .dev.vars  # 初回だけ。ローカル専用の鍵
npm run dev
```

変更したら `node check.mjs` でテストします。

## 公開

`main` に push すると、Cloudflare Workers Builds が検証と公開を自動で行います。

初めて設定するときの手順:

1. Cloudflare の Workers & Pages で、このリポジトリを接続します。`ebii.net` のゾーンを管理するアカウントを使います。
2. 次のとおり設定します。

   | 項目 | 値 |
   |---|---|
   | Worker 名 | `gekijoban-slot` |
   | 本番ブランチ | `main` |
   | ルート | リポジトリ直下 |
   | Build command | `node check.mjs` |
   | Deploy command | `npx wrangler deploy` |

3. Worker の Settings → Variables and Secrets に、Secret として `RESULT_KEY`（32文字以上）を登録します。ビルド変数ではありません。未設定だと HTTP 503 になります。鍵は `openssl rand -hex 32` で作れます。

> [!WARNING]
> `RESULT_KEY` は変更しないでください。共有リンクはこの鍵から作るため、変えると過去のリンクがすべて開けなくなります。

## 作品を追加する

1. `pools.json` の各リストの**末尾**に追加します。途中に入れたり並べ替えたりすると、過去の共有リンクの結果が変わります。上限は順に 256・128・128 件です。
2. `public/page.txt` の `pools` と `wiki` にも、同じ順番で追加します。`wiki` は Wikipedia の記事名で、表示名と同じなら `0` です。
3. フォントは使う文字だけを埋め込んでいます。新しい文字が増えるときは、`title.otf` と `page.txt` の埋め込みフォントに、その文字があるか確認します。
4. `python3 generate.py` で OGP 画像の部品を作り直します（Python と Pillow が必要）。
5. 画面とこのファイルにある「全588,528通り」を更新します。
6. `node check.mjs` でテストします。

## 仕様

### 共有リンク

- URL は `/` と英数字6文字です。
- 開くと、共有された結果を表示し、URL をトップ（`/`）に置き換えます。予告編は自動では流れません。
- 以前の `/r/` で始まる長いリンクも開けます。

### 予告編

作品名 → 副題の前半 → 後半 → 暗転 → 完成ロゴの順に進みます。`public/page.txt` の次の値で調整できます。

| 名前 | 内容 |
|---|---|
| `cuts` | カットの時刻（効果音も連動） |
| `filmLength` | 全体の長さ |
| `looks` | 配色と縁取り |
| `themeOf` | 配色の選び方（副題の元になった映画に合わせる） |

- 縦長の画面では、作品名、副題の前半、後半をそれぞれ1行に収めます（短い副題は全体で1行）。長いものは字の横幅を縮めます。
- 自動再生は、右上の「？」から切り替えられます。
- 端末で視差効果を減らす設定にしている場合、自動再生はせず、再生すると完成ロゴの静止画になります。
- WebGL2 が使えない環境では、文字だけの簡易表示になります。

### アクセス計測

Google タグ マネージャー（`GTM-PWZN53G5`）を読み込みます。抽選が成功するたびに、GA4 へ `slot_spin` イベントを送ります。

## 出典とライセンス

- 作品名と副題は、[メディア芸術データベース](https://github.com/mediaarts-db/dataset)と日本語版 Wikipedia をもとに選定・加工しました。
- 効果音は[効果音ラボ](https://soundeffect-lab.info/)の素材です。リールの回転音と停止音などは、ブラウザ上で合成しています。素材の再配布は禁止されているため、`se.bin` を取り出して配布しないでください。
- フォントは Noto Serif CJK JP のサブセットです。ライセンスは [OFL.txt](OFL.txt) を参照してください。

作成者: [@s__hrimp](https://x.com/s__hrimp)
