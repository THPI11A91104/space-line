# SPACE LINE

未来創造展の予約・チェックインシステムです。
星とアバターを選ぶと、QRコード付きの記念ポスターを作れます。

公開先：https://spaceline-hal.pages.dev/

## 起動

Node.js 22 以降を使います。リポジトリのルートで実行してください。

```sh
npm --prefix SPACE_LINE ci
npm --prefix SPACE_LINE run db:init
npm --prefix SPACE_LINE start
```

ローカルの記録と本番の記録は別です。

## 主なファイル

- `SPACE_LINE/js/app.js`：入力と画面の切り替え
- `SPACE_LINE/js/qr-adapter.js`：QRコード（username と avatarId）
- `SPACE_LINE/js/planet-qr-poster.js`：ポスター画像
- `SPACE_LINE/js/poster-page.js`：画像の保存とボタン
- `SPACE_LINE/solar/solar.js`：太陽系の表示
- `SPACE_LINE/css/app.css`：画面のデザイン
- `cloudflare/worker.mjs`：チェックインの受付と共有
- `cloudflare/schema.sql`：D1 のテーブル

## 公開

`npm --prefix SPACE_LINE run build` で `dist` を作り、Cloudflare Pages にアップロードします。
本番の D1 は `spaceline-checkins`、バインディング名は `DB` です。
`dist` に開発用ファイルや参加者データは入りません。

同じブラウザーでは一度だけチェックインできます。保存済みの記録は再表示できます。
ブラウザーのデータを消した場合や別の端末では本人の記録を復元できません。
3D体験のリンクは `SPACE_LINE/index.html` の `space-line-3d-url` に設定します。

変更後の確認：`npm --prefix SPACE_LINE test`
素材の出典：[credits.html](SPACE_LINE/credits.html)
