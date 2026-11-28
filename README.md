# tooon-shifts

[English](./README.en.md)

業務委託のスタッフの **シフト → 出勤の確認 → 月末に「時間 × 時給」で締める → スタッフの確認と提出 → 支払い** までを回す、オープンソースのアプリです。
シフト表とお金の記録は [Tooon](https://tooon.app) に置き、このアプリは画面だけを持ちます。

- シフト表は Tooon の表（データベース）に置きます。Tooon の画面からも見られ、直せます
- 出勤した時間を確かめて残す
- 月末に、出勤した時間を現場ごとにまとめて請求書作成依頼にする（税・端数は Tooon が計算）
- スタッフが稼働時間と金額を確かめて「この内容で提出」する画面（Tooon からメールは送りません）
- 締め直したときの理由が Tooon の変更の記録に残るので、「なぜこの金額か」をあとから説明できます

## 動かす

Node.js 20.18 以降。

```sh
git clone https://github.com/Tooon-Inc/tooon-shifts.git
cd tooon-shifts
npm install

# まずは Tooon につながずに、見本データで動かす
npm run demo            # http://localhost:3000

# Tooon につなぐ
cp .env.example .env    # TOOON_API_KEY を入れる
npm run dev             # 最初に「Tooon にシフト表をつくる」を押す
```

API キーは Tooon の「設定 → API」で作ります。スコープは `partners:read` `partners:write` `invoice_requests:read` `invoice_requests:write` `work:read` `work:write`。
本番のワークスペースで試すと本物のスタッフや請求ができるので、試すときは試し用のワークスペースのキーを使ってください。

承認・支払いを画面に反映するには、Webhook を `https://<このアプリ>/api/webhook` に登録し（`eventTypes: ["partner_invoice_request"]`）、`whsec_…` を `TOOON_WEBHOOK_SECRET` に入れます。

## 公開するとき

- **このアプリにはログインがありません。** スタッフの確認画面を含め、URL を知っていれば開けます。公開するときは、自社のログインの後ろに置いてください。とりあえずの鍵として `APP_BASIC_AUTH=user:password` を入れると Basic 認証がかかります
- キーはサーバーだけで使います。`NEXT_PUBLIC_` の付いた環境変数に入れないでください

## 中身

```
src/lib/tooon.ts         Tooon API を呼ぶところ（サーバーだけ）
src/lib/shift-table.ts   シフト表の項目と、Tooon の表の行の読み方・締めの集計
src/lib/demo.ts          見本データ（npm run demo のとき）
src/app/actions.ts       シフト・出勤・締め・提出（理由を Tooon に送る）
src/app/api/webhook      Webhook の受け口（署名を確かめる）
```

見た目の部品は [@tooon-inc/ui](https://github.com/Tooon-Inc/tooon-ui) です。
Tooon API は SDK [@tooon-inc/connect-sdk](https://www.npmjs.com/package/@tooon-inc/connect-sdk) で呼んでいます（`src/lib/api.ts`）。書き込みには「なぜ変えたか」を添えていて、Tooon の変更の記録に残ります。

## 今できないこと

- 打刻の受付（タイムカード）はありません。出勤した時間は、管理する人が確かめて入れます
- 雇用の給与・社会保険の計算は対象外です。業務委託のスタッフ向けです
- 請求の承認・支払いの実行は、Tooon の画面で人が行います（API にはありません）

## コントリビュート

Issue・Pull Request を歓迎します。キーや本物のスタッフ・個人の情報は書かないでください。

## License

[MIT](./LICENSE) © Tooon Inc.
