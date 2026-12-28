# 劇場版スロット

公開先 https://gekijoban.ebii.net

## Cloudflare Workers Builds

1. このディレクトリの中身を GitHub の main に push します。wrangler.toml がリポジトリ直下にあることを確認してください。旧版から移行する場合は .github/workflows/deploy.yml もリポジトリから削除します。
2. Cloudflare の Workers & Pages で Create application → GitHub から接続します。既存の gekijoban-slot がある場合はその Settings → Builds → Connect を使います。
3. Worker 名は gekijoban-slot、本番ブランチは main、ルートはリポジトリ直下、Build command は node check.mjs、Deploy command は npx wrangler deploy にします。ebii.net のゾーンを管理するアカウントを使います。
4. 初回のみ Worker の Settings → Variables and Secrets に Secret として RESULT_KEY を保存し Deploy します。ビルド変数には設定しません。未設定時は HTTP 503 になります。新規の鍵は Mac で openssl rand -hex 32 | tr -d '\n' | pbcopy でコピーできます。既存の鍵がある場合は変更しないでください。
5. 以降 main に push すると自動で検証と公開が行われます。

## ローカル開発

Node.js 24 で npm ci を実行します。node check.mjs で抽選・共有・画像・不正な URL をテストします。初回だけ printf 'RESULT_KEY=%s\n' "$(openssl rand -hex 32)" > .dev.vars を実行し npm run dev で確認します。これはローカル専用の鍵です。

ブラウザ用 HTML、CSS、JS は public/page.txt に含まれ、INITIAL_STATE は worker.js が差し替えます。pools.json の既存項目の順番は共有リンクの再現に必要です。OGP 素材は生成済みです。再生成には Python と Pillow で python3 generate.py を実行します。フォントのライセンスは OFL.txt を参照してください。

抽選時には効果音を含む予告編を再生します。共有 URL を開いたときは上映せず、共有された結果を表示した状態で URL をトップ（/）に置き換えます。予告編は再生ボタンで見られます。自動再生は右上の「？」から変更できます。端末で視差効果の軽減を指定している場合は手動再生になります。

予告編は約8秒で、作品名→副題の前半→後半→暗転→完成ロゴの順に進みます。カットの時刻は public/page.txt の cuts、全体の長さは filmLength、配色と縁取りは looks で変更できます（副題の元になった映画の雰囲気から themeOf が選びます）（効果音も cuts に連動します）。描画は WebGL2 です。使えない環境では文字だけの簡易表示、視差効果を軽減している場合は完成ロゴの静止画になります。

各行を押すと元作品の日本語版 Wikipedia が開きます。記事名は public/page.txt の wiki に pools と同じ順番で入っています（0 は表示名がそのまま記事名）。作品を追加するときは両方に追加してください。

共有 URL は「/」と英数字6文字です。RESULT_KEY から作るため、鍵を変えると過去のリンクは開けなくなります。以前の /r/ 形式も引き続き開けます。

Google タグ マネージャー（GTM-PWZN53G5）を読み込み、抽選が成功するたびに GA4 へ slot_spin イベントを送ります。
